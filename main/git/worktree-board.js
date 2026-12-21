import { createHash, randomUUID } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { lstat, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { runGit } from './exec.js';
import { limited } from './limited.js';
import { withEverythingStaged } from './stage.js';
import { stampFiles } from './undo-snapshot.js';
import { parseStatusV2 } from './status-parser.js';
import { buildStatusArgv, loadUntrackedDiff } from './worktree.js';
import { parseNumstat } from './numstat.js';
import { parseChangedFiles, validateFile, validateOid } from './commit.js';
import { buildDeleteBranchArgv, validateRefName } from './refs-ops.js';
import { buildCommitArgv, createCommit, gitReason, validateCommitMessage } from './commit-ops.js';
import { loadOperationState } from './operation-state.js';
import { finishFirst } from './operation-words.js';
import { AGENT_FOLDER, canonicalFolder, linkedCheckouts, loadWorktrees, pickWorktree, removeWorktree } from './worktrees.js';
import { ui, uiN } from '../../renderer/src/i18n/i18n.js';

/**
 * The Worktrees board: what each worktree of a repository holds — commits
 * ahead of the base branch, uncommitted files, when it last changed — and
 * the way an agent's work comes back: everything it changed since it forked,
 * one squashed commit on the base branch, then the worktree and its branch
 * removed. The base is the branch checked out in the main worktree.
 *
 * Every read here exits 0 on success, so a board refresh never leaves an
 * entry in the console that "Show output" could mistake for a failure.
 */

const PLAIN = ['--no-ext-diff', '--no-textconv', '--no-color', '--no-renames'];
// Hidden bookkeeping (never drawn, never watched): which commit a squash made
// and what the branch tip was then, so the board can say the work is in.
const SQUASH_REFS = 'refs/twig/squash';
const SQUASH_TIP_REFS = 'refs/twig/squash-tip';
const COMMIT_LIMIT = 500;
const STAT_LIMIT = 200;

const heads = name => `refs/heads/${validateRefName(name)}`;

// `where`: a folder, or a checkout with the options that go before the command
// (see `linkedCheckouts`: Git in an agent's worktree never reads its `.git` file).
async function read(where, log, argv, operation) {
  const [cwd, prefix] = typeof where === 'string' ? [where, []] : [where.path, where.git];
  const result = await runGit({ cwd, log, argv: [...prefix, ...argv], operation });
  if (result.code !== 0) throw new Error(ui`${operation} failed. See the command console.`);
  return result.stdout;
}

/** A listed worktree with how to run Git in it, `forged` when the `.git` file in its folder leads elsewhere. */
function withGit(entry, links) {
  if (entry.main) return { ...entry, git: [], forged: false };
  const link = links.get(canonicalFolder(entry.path));
  return { ...entry, git: link?.args ?? null, forged: !entry.prunable && !link?.intact };
}

/** `git status` of one worktree, counted: files, untracked, conflicts, and their paths. */
async function readChanges(folder, log) {
  const status = parseStatusV2(await read(folder, log, buildStatusArgv({ allUntracked: true }), 'Read worktree changes'));
  const entries = status.entries.filter(entry => entry.kind !== 'ignored');
  return {
    paths: entries.map(entry => entry.path),
    files: entries.length,
    untracked: entries.filter(entry => entry.kind === 'untracked').length,
    conflicts: entries.filter(entry => entry.kind === 'unmerged').length,
    staged: entries.filter(entry => entry.kind !== 'untracked' && entry.kind !== 'unmerged' && entry.indexStatus !== '.').length,
    unborn: status.branch.unborn
  };
}

/** Lines added and removed against HEAD, staged or not; untracked files have no counts. */
async function readLineTotals(folder, log, unborn) {
  if (unborn) return { insertions: 0, deletions: 0 };
  const counts = parseNumstat(await read(folder, log, ['diff', ...PLAIN, '--numstat', '-z', 'HEAD', '--'], 'Read worktree change sizes'));
  let insertions = 0;
  let deletions = 0;
  for (const count of counts.values()) { insertions += count.insertions ?? 0; deletions += count.deletions ?? 0; }
  return { insertions, deletions };
}

/** The newest modification time among the changed files, or null. */
async function lastEdit(folder, paths) {
  let newest = null;
  for (const file of paths.slice(0, STAT_LIMIT)) {
    try {
      const info = await lstat(path.join(folder, file));
      if (newest === null || info.mtimeMs > newest) newest = info.mtimeMs;
    } catch { /* deleted: no time to read */ }
  }
  return newest;
}

/** Commit times of several commits in one call. */
async function commitTimes(cwd, log, oids) {
  const wanted = [...new Set(oids.filter(Boolean))].map(validateOid);
  if (!wanted.length) return new Map();
  const output = await read(cwd, log, ['log', '--no-walk=unsorted', '--format=%H %ct', ...wanted, '--'], 'Read worktree commit times');
  return new Map(output.split('\n').filter(Boolean).map(line => { const [oid, time] = line.split(' '); return [oid, Number(time) * 1000]; }));
}

/** The squash records: branch name → { squash, tip }. */
async function readSquashRecords(cwd, log) {
  const output = await read(cwd, log, ['for-each-ref', '--format=%(refname)%00%(objectname)', SQUASH_REFS, SQUASH_TIP_REFS], 'Read squashed worktree branches');
  const records = new Map();
  for (const line of output.split('\n').filter(Boolean)) {
    const [ref, oid] = line.split('\0');
    const [prefix, field] = ref.startsWith(`${SQUASH_TIP_REFS}/`) ? [SQUASH_TIP_REFS, 'tip'] : [SQUASH_REFS, 'squash'];
    const branch = ref.slice(prefix.length + 1);
    records.set(branch, { ...records.get(branch), [field]: oid });
  }
  return records;
}

/** `%(ahead-behind)` came in Git 2.41. */
export function countsInOneRead(versionText) {
  const [, major = 0, minor = 0] = /(\d+)\.(\d+)/.exec(versionText) ?? [];
  return Number(major) > 2 || (Number(major) === 2 && Number(minor) >= 41);
}

let gitVersion = null;
function readGitVersion(cwd, log) {
  gitVersion ??= read(cwd, log, ['--version'], 'Read the Git version').catch(error => { gitVersion = null; throw error; });
  return gitVersion;
}

/**
 * How far each branch is from `base`: one `for-each-ref` for all of them, or
 * on an older Git one `rev-list` each. `together` overrides the version check.
 * @returns {Promise<Map<string, { ahead: number, behind: number }>>}
 */
export async function readDivergence({ cwd, log, base, branches, together = null }) {
  const counts = new Map();
  if (!branches.length) return counts;
  const operation = 'Read worktree branch divergence';
  if (together ?? countsInOneRead(await readGitVersion(cwd, log))) {
    const output = await read(cwd, log, ['for-each-ref', `--format=%(refname)%00%(ahead-behind:${heads(base)})`, ...branches.map(heads)], operation);
    for (const line of output.split('\n').filter(Boolean)) {
      const [ref, pair] = line.split('\0');
      const [ahead, behind] = pair.split(' ').map(Number);
      counts.set(ref.slice('refs/heads/'.length), { ahead, behind });
    }
    return counts;
  }
  await limited(branches, 3, async branch => {
    const [behind, ahead] = (await read(cwd, log, ['rev-list', '--left-right', '--count', `${heads(base)}...${heads(branch)}`, '--'], operation)).trim().split(/\s+/).map(Number);
    counts.set(branch, { ahead, behind });
  });
  return counts;
}

/**
 * Branches whose reflog says they never moved since they were made — a fresh
 * worktree's branch, with no commit of its own yet — out of `entries` (each
 * `{ branch, head }`). One `git log -g` for all of them; a branch without a
 * reflog is left out, so it reads as before (merged once nothing is ahead).
 * @returns {Promise<Set<string>>}
 */
export async function unmovedBranches(cwd, log, entries) {
  const unmoved = new Set();
  if (!entries.length) return unmoved;
  const output = await read(cwd, log, ['log', '-g', '--format=%gD%x00%H', ...entries.map(entry => heads(entry.branch)), '--'], 'Read whether worktree branches have commits');
  const seen = new Map();
  for (const line of output.split('\n').filter(Boolean)) {
    const [selector, oid] = line.split('\0');
    const name = selector.slice('refs/heads/'.length, selector.lastIndexOf('@{'));
    seen.set(name, (seen.get(name) ?? new Set()).add(oid));
  }
  for (const entry of entries) {
    const oids = seen.get(entry.branch);
    if (oids?.size === 1 && oids.has(entry.head)) unmoved.add(entry.branch);
  }
  return unmoved;
}

// A forge's squash or rebase merge leaves the branch's commits behind and its
// changes in the base. Read once per (base tip, branch tip): the answer cannot
// change until one of them moves, and the board reads every few seconds.
const forgeAnswers = new Map();
const PATCH_OPTIONS = ['--no-color', '--no-ext-diff', '--no-textconv', '--no-renames', '-U3', '--src-prefix=a/', '--dst-prefix=b/'];
/** How many of the base's newest commits a forge merge is looked for in. */
export const FORGE_LOOKBACK = 200;
/** A branch with more commits than this is not compared one commit at a time. */
const FORGE_COMMITS = 50;

/**
 * Whether the base already holds `tip`'s work, merged on a forge: 'merged'
 * when every commit of the branch has a commit with the same patch id among
 * the base's newest ones (a rebase merge), 'squashed' when the branch's whole
 * change since the fork point has one (a squash merge), else null. Patch ids
 * (`git patch-id --stable`) ignore line numbers and whitespace, so a base
 * that moved elsewhere in the same files still matches; a squash that had to
 * resolve conflicts does not. Writes nothing to the repository.
 */
async function mergedOnForge({ cwd, log, baseTip, tip, ahead }) {
  const key = `${cwd}\0${baseTip}\0${tip}`;
  if (forgeAnswers.has(key)) return forgeAnswers.get(key);
  let answer = null;
  try {
    const [base, branch] = [validateOid(baseTip), validateOid(tip)];
    const total = await read(cwd, log, ['diff', ...PATCH_OPTIONS, `${base}...${branch}`, '--'], 'Read a worktree branch as one change');
    const theirs = await read(cwd, log, ['log', '-p', '--no-merges', ...PATCH_OPTIONS, '--format=commit %H', `--max-count=${FORGE_LOOKBACK}`, base, '--not', branch, '--'], 'Read the newest commits of the base');
    const own = ahead > 1 && ahead <= FORGE_COMMITS
      ? await read(cwd, log, ['log', '-p', '--no-merges', ...PATCH_OPTIONS, '--format=commit %H', branch, '--not', base, '--'], 'Read the commits of a worktree branch') : '';
    const result = await runGit({ cwd, log, argv: ['patch-id', '--stable'], stdin: total + theirs + own, operation: 'Compare a worktree branch with the base' });
    if (result.code === 0) {
      const inBase = new Set(theirs.split('\n').filter(line => line.startsWith('commit ')).map(line => line.slice(7).trim()));
      const ids = result.stdout.split('\n').filter(Boolean).map(line => line.split(' '));
      const baseIds = new Set(ids.filter(([, oid]) => inBase.has(oid)).map(([id]) => id));
      const whole = ids.find(([, oid]) => /^0+$/.test(oid))?.[0];
      const ownIds = ahead === 1 ? (whole ? [whole] : []) : ids.filter(([, oid]) => !inBase.has(oid) && !/^0+$/.test(oid)).map(([id]) => id);
      if (ownIds.length === ahead && ownIds.every(id => baseIds.has(id))) answer = 'merged';
      else if (whole && baseIds.has(whole)) answer = 'squashed';
    }
  } catch { answer = null; }
  if (forgeAnswers.size >= 500) forgeAnswers.delete(forgeAnswers.keys().next().value);
  forgeAnswers.set(key, answer);
  return answer;
}

/**
 * Whether `branch`'s work is already in `base`: merged (nothing ahead),
 * squashed by 🌱 Twig at the tip it still has, or merged on a forge by squash
 * or rebase (`forge`). A branch in `unmoved` has nothing ahead because it has
 * no commit yet: `empty`, not merged. `baseTip` is the base's commit; without
 * it the forge is not asked.
 */
async function integration({ cwd, log, base, branch, tip, records, counts: { ahead, behind }, unmoved = new Set(), baseTip = null }) {
  if (ahead === 0) return unmoved.has(branch) ? { ahead, behind, integrated: null, empty: true } : { ahead, behind, integrated: 'merged' };
  const record = records.get(branch);
  if (record?.squash && record.tip === tip) {
    const missing = (await read(cwd, log, ['rev-list', '--count', record.squash, '--not', heads(base), '--'], 'Read whether a squashed branch is in the base')).trim();
    if (missing === '0') return { ahead, behind, integrated: 'squashed', squash: record.squash };
  }
  // Only a base that moved since the fork point can hold the branch's changes.
  if (behind > 0 && baseTip) {
    const forge = await mergedOnForge({ cwd, log, baseTip, tip, ahead });
    if (forge) return { ahead, behind, integrated: forge, forge: true };
  }
  return { ahead, behind, integrated: null };
}

/** True if `folder` is inside the main worktree's agent folder (`.claude/worktrees`). */
export function isAgentFolder(main, folder) {
  const relative = path.relative(path.join(main, AGENT_FOLDER), folder);
  return Boolean(relative) && !relative.startsWith('..') && !path.isAbsolute(relative);
}

const real = folder => { try { return realpathSync.native(folder); } catch { return path.resolve(folder); } };

/** A worktree's uncommitted work: what its card shows and the newest edit. */
async function readWork(entry, log) {
  const changes = await readChanges(entry, log);
  // Untracked files have no line counts, and a clean worktree nothing to diff.
  const lines = changes.files > changes.untracked ? await readLineTotals(entry, log, changes.unborn) : { insertions: 0, deletions: 0 };
  return { changes: { files: changes.files, untracked: changes.untracked, conflicts: changes.conflicts, staged: changes.staged, ...lines },
    edited: await lastEdit(entry.path, changes.paths) };
}

/**
 * Every worktree, described for the board. `pending` is the set of folders
 * with a commit proposal waiting, `agents` the agents connected over MCP with
 * the folder they work in — both from the MCP service — so a card can say so.
 *
 * A worktree's own status and diff are the costly part, so `known` keeps them
 * between reads. With `fresh` off (a branch moved, an agent connected) only
 * worktrees whose HEAD or branch moved are read again; with it on (the person
 * came back, Refresh) all of them are: an agent's edits touch no ref.
 * @param {{ cwd: string, log: object, pending?: Set<string>, agents?: Array<{ path: string, lastCallAt: ?string, connectedAt: string }>, known?: Map<string, object>, fresh?: boolean }} options
 */
export async function loadWorktreeBoard({ cwd, log, pending = new Set(), agents = [], known = new Map(), fresh = true }) {
  const waiting = new Set([...pending].map(real));
  const connected = new Map();
  for (const agent of agents) {
    const key = real(agent.path);
    const known = connected.get(key);
    connected.set(key, { count: (known?.count ?? 0) + 1, lastCallAt: known?.lastCallAt ?? agent.lastCallAt ?? null, connectedAt: known?.connectedAt ?? agent.connectedAt });
  }
  const links = await linkedCheckouts({ cwd, log });
  const list = (await loadWorktrees({ cwd, log })).map(entry => withGit(entry, links));
  const main = list[0];
  const base = main && !main.bare && main.branch ? main.branch : null;
  const records = await readSquashRecords(cwd, log);
  const times = await commitTimes(cwd, log, list.filter(entry => !entry.prunable && !entry.bare).map(entry => entry.head));
  const compared = entry => !entry.prunable && !entry.bare && !entry.main && base && entry.branch && entry.branch !== base;
  const divergence = await readDivergence({ cwd, log, base, branches: list.filter(compared).map(entry => entry.branch) });
  // Nothing ahead is either merged or not started yet: only those branches' reflogs are read.
  const unmoved = await unmovedBranches(cwd, log, list.filter(entry => compared(entry) && divergence.get(entry.branch)?.ahead === 0));
  const baseTip = base ? main.head : null;
  for (const folder of known.keys()) if (!list.some(entry => entry.path === folder)) known.delete(folder);
  const worktrees = await limited(list, 3, async entry => {
    const { git, ...shown } = entry;
    const card = { ...shown, agent: isAgentFolder(main.path, entry.path), proposal: waiting.has(real(entry.path)),
      connected: connected.get(real(entry.path)) ?? null,
      changes: null, ahead: null, behind: null, integrated: null, lastActivity: times.get(entry.head) ?? null };
    if (entry.prunable || entry.bare || !git) return card;
    const seen = known.get(entry.path);
    const work = !fresh && seen?.head === entry.head && seen.branch === entry.branch ? seen.work : await readWork(entry, log);
    known.set(entry.path, { head: entry.head, branch: entry.branch, work });
    card.changes = work.changes;
    if (work.edited !== null && (card.lastActivity === null || work.edited > card.lastActivity)) card.lastActivity = work.edited;
    const counts = compared(entry) ? divergence.get(entry.branch) : null;
    if (counts) Object.assign(card, await integration({ cwd, log, base, branch: entry.branch, tip: entry.head, records, counts, unmoved, baseTip }));
    return card;
  });
  return { base, main: main?.path ?? null, worktrees };
}

/** False when the `.git` folder here records no linked worktree. A `.git` file means this is one: Git is asked. */
async function mayHaveWorktrees(cwd) {
  const info = await lstat(path.join(cwd, '.git')).catch(() => null);
  if (!info?.isDirectory()) return true;
  return (await readdir(path.join(cwd, '.git', 'worktrees')).catch(() => [])).length > 0;
}

/**
 * The board, for the rows above the graph. The graph reads this on every
 * refresh and most repositories have no worktree, so those run no Git for it.
 * @param {Parameters<typeof loadWorktreeBoard>[0]} options
 */
export async function loadGraphWorktrees(options) {
  return await mayHaveWorktrees(options.cwd) ? loadWorktreeBoard(options) : { base: null, main: null, worktrees: [] };
}

/** The worktree the screen named, as Git lists it now, with the main one beside it. */
async function agentWorktree({ cwd, log, folder }) {
  const list = await loadWorktrees({ cwd, log });
  const listed = pickWorktree(list, folder);
  if (listed.main) throw new Error(ui`The main worktree is the base; review a worktree next to it.`);
  if (listed.bare || listed.prunable) throw new Error(ui`This worktree has no files to show.`);
  const entry = withGit(listed, await linkedCheckouts({ cwd, log }));
  if (!entry.git) throw new Error(ui`The .git file of this folder does not lead to its repository.`);
  return { entry, main: list[0], base: list[0].branch || null };
}

/** Where the worktree's branch left the base: the commit everything is compared with. */
async function forkPoint(checkout, log, base) {
  if (!base) return null;
  const result = await runGit({ cwd: checkout.path, log, argv: [...checkout.git, 'merge-base', heads(base), 'HEAD'], operation: 'Read where the worktree branch started' });
  return result.code === 0 ? result.stdout.trim() : null;
}

/**
 * Everything the worktree changed since its branch left the base: its commits
 * and what is not committed yet, as one list of files — what the agent did,
 * in one place. Untracked files are listed by name.
 * @param {{ cwd: string, log: object, folder: string }} options
 */
export async function loadWorktreeReview({ cwd, log, folder }) {
  const { entry, base } = await agentWorktree({ cwd, log, folder });
  const fork = await forkPoint(entry, log, base);
  const against = fork || (entry.head ? 'HEAD' : null);
  const status = parseStatusV2(await read(entry, log, buildStatusArgv({ allUntracked: true }), 'Read worktree changes'));
  const untracked = status.entries.filter(item => item.kind === 'untracked').map(item => item.path);
  const files = against ? parseChangedFiles(await read(entry, log, ['diff', ...PLAIN, '--name-status', '-z', against, '--'], 'Read what the worktree changed')) : [];
  const counts = against ? parseNumstat(await read(entry, log, ['diff', ...PLAIN, '--numstat', '-z', against, '--'], 'Read what the worktree changed, sizes')) : new Map();
  const commits = fork ? await readCommits(entry, log, `${fork}..HEAD`) : [];
  const uncommitted = status.entries.filter(item => item.kind !== 'ignored').length;
  const listed = new Set(files.map(item => item.path));
  return {
    folder: entry.path, branch: entry.branch, base, fork, commits, uncommitted,
    files: [
      ...files.map(file => ({ ...file, untracked: false, insertions: counts.get(file.path)?.insertions ?? null, deletions: counts.get(file.path)?.deletions ?? null, binary: Boolean(counts.get(file.path)?.binary) })),
      // An agent committing while this reads can leave a file in both answers; the diff is the later word.
      ...untracked.filter(file => !listed.has(file)).map(file => ({ path: file, status: 'A', untracked: true, insertions: null, deletions: null, binary: false }))
    ].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  };
}

/** One file's patch since the fork point, or an untracked file as an added one. */
export async function loadWorktreeFileDiff({ cwd, log, folder, path: file, untracked = false }) {
  validateFile(file);
  const { entry, base } = await agentWorktree({ cwd, log, folder });
  if (untracked) {
    const patch = await loadUntrackedDiff({ cwd: entry.path, log, path: file, git: entry.git });
    if (patch.directory) return { patch: '', note: ui`A folder Git lists as one entry.` };
    if (patch.tooLarge) return { patch: '', note: ui`${patch.size} bytes, too large to show.` };
    return { patch: patch.text, note: null };
  }
  const against = (await forkPoint(entry, log, base)) || 'HEAD';
  const patch = await read(entry, log, ['diff', ...PLAIN, '--src-prefix=a/', '--dst-prefix=b/', against, '--', `:(literal)${file}`], 'Read a worktree file diff');
  return { patch, note: null };
}

async function readCommits(where, log, range) {
  const output = await read(where, log, ['log', `--max-count=${COMMIT_LIMIT}`, '-z', '--format=%H%x1f%B', range, '--'], 'Read the worktree branch commits');
  return output.split('\0').filter(Boolean).map(record => {
    const [oid, message = ''] = record.split('\x1f');
    const text = message.replace(/\n+$/, '');
    return { oid: oid.trim(), subject: text.split('\n')[0], message: text };
  });
}

/**
 * The message a squash starts with: one commit's own message, or for several
 * the oldest subject, then each subject as a bullet, oldest first.
 * @param {Array<{ subject: string, message: string }>} commits newest first, as `git log` gives them
 */
export function squashMessage(commits) {
  if (!commits.length) return '';
  if (commits.length === 1) return commits[0].message;
  const oldest = [...commits].reverse();
  return `${oldest[0].subject}\n\n${oldest.map(commit => `* ${commit.subject}`).join('\n')}`;
}

/** The commands a squash runs, in the base worktree. Exported for the check and the dialog. */
export function squashCommands(branchOid) {
  return [['merge', '--squash', '--no-autostash', validateOid(branchOid)], buildCommitArgv()];
}

/**
 * What squashing the worktree's branch into the base would do, and why it
 * cannot be done now: no commits ahead, or the base worktree mid-operation,
 * with conflicts or with staged changes (they would go into the commit).
 * Uncommitted work in the agent's worktree is not part of a squash — it says so.
 */
export async function planSquash({ cwd, log, folder }) {
  const { entry, main, base } = await agentWorktree({ cwd, log, folder });
  const plan = { folder: entry.path, branch: entry.branch, base, basePath: main.path, branchOid: entry.head, baseOid: main.head,
    commits: [], message: '', commands: [], problem: null, warnings: [] };
  if (!entry.branch) return { ...plan, problem: ui`This worktree is not on a branch.` };
  if (!base) return { ...plan, problem: ui`The main worktree is not on a branch, so there is nothing to squash into.` };
  if (entry.branch === base) return { ...plan, problem: ui`This worktree is on ${base} itself.` };
  plan.commits = await readCommits(cwd, log, `${heads(base)}..${heads(entry.branch)}`);
  plan.message = squashMessage(plan.commits);
  plan.commands = squashCommands(entry.head);
  const own = await readChanges(entry, log);
  if (own.files) plan.warnings.push(uiN(own.files, '{n} file in this worktree is not committed and will not be included. Commit it first to bring it along.',
    '{n} files in this worktree are not committed and will not be included. Commit them first to bring them along.'));
  if (!plan.commits.length) return { ...plan, problem: ui`${entry.branch} has no commits that ${base} does not have.` };
  const operation = await loadOperationState({ cwd: main.path, log });
  if (operation.kind !== 'none') return { ...plan, problem: `${ui`${base} is in the middle of an operation.`} ${finishFirst(operation.kind)}` };
  const there = await readChanges(main.path, log);
  if (there.conflicts) return { ...plan, problem: ui`${base} has unresolved conflicts. Resolve them first.` };
  if (there.staged) return { ...plan, problem: ui`${base} has staged changes; they would go into the squashed commit. Commit or unstage them first.` };
  if (there.files) plan.warnings.push(ui`${base} has uncommitted files. Git stops if the squash would change any of them.`);
  return plan;
}

/**
 * Squashes the worktree's branch into the base: `git merge --squash` and one
 * `git commit` in the base worktree, with the person's message. The tips the
 * dialog showed must still be the tips. A conflict, a refusal or a failed
 * commit (a hook) puts the base back as it was with `git reset --merge`,
 * which keeps uncommitted work Git did not touch. `beforeCommit` is the pre-commit
 * automations: they see the squash staged, and the reason they give stops it the same way.
 * @param {{ cwd: string, log: object, folder: string, message: string, branchOid: string, baseOid: string,
 *   beforeCommit?: ?(basePath: string) => Promise<?string> }} options
 */
export async function squashWorktree({ cwd, log, folder, message, branchOid, baseOid, beforeCommit = null }) {
  validateOid(branchOid); validateOid(baseOid);
  const check = validateCommitMessage(message);
  if (!check.valid) throw new TypeError(check.error);
  if ((await agentWorktree({ cwd, log, folder })).entry.forged) throw new TypeError(ui`The .git file of this folder does not lead to its repository.`);
  const plan = await planSquash({ cwd, log, folder });
  if (plan.problem) return { ok: false, message: plan.problem };
  if (plan.branchOid !== branchOid || plan.baseOid !== baseOid) return { ok: false, moved: true, message: ui`${plan.branch} or ${plan.base} moved since you opened this. Review it again.` };
  const target = plan.basePath;
  const restore = () => runGit({ cwd: target, log, argv: ['reset', '--merge'], operation: 'Put the base back after a squash that did not finish' });
  const merged = await runGit({ cwd: target, log, argv: plan.commands[0], operation: `Squash ${plan.branch} into ${plan.base}` });
  if (merged.code !== 0) {
    const after = parseStatusV2(await read(target, log, buildStatusArgv(), 'Read the base after the squash'));
    const conflicts = after.entries.filter(entry => entry.kind === 'unmerged').map(entry => entry.path);
    await restore();
    if (conflicts.length) {
      return { ok: false, conflicts, message: ui`Squashing ${plan.branch} conflicts with ${plan.base} in ${conflicts.join(', ')}. Nothing changed. Merge or rebase it from the graph to resolve the conflicts.` };
    }
    return { ok: false, message: gitReason(merged) ? ui`Git refused the squash: ${gitReason(merged)}` : ui`Git refused the squash: see the command console.` };
  }
  try {
    const blocked = await beforeCommit?.(target);
    if (blocked) {
      await restore();
      return { ok: false, message: ui`Not committed, ${plan.base} is as it was: ${blocked}` };
    }
    await createCommit({ cwd: target, log, message });
  } catch (error) {
    await restore();
    return { ok: false, message: error.detail ? ui`Not committed, ${plan.base} is as it was: ${error.message}\n${error.detail}` : ui`Not committed, ${plan.base} is as it was: ${error.message}` };
  }
  const head = (await read(target, log, ['rev-parse', 'HEAD'], 'Read the squashed commit')).trim();
  await read(cwd, log, ['update-ref', '-m', `🌱 Twig: squashed ${plan.branch}`, `${SQUASH_REFS}/${plan.branch}`, head], 'Remember the squash');
  await read(cwd, log, ['update-ref', '-m', `🌱 Twig: squashed ${plan.branch}`, `${SQUASH_TIP_REFS}/${plan.branch}`, branchOid], 'Remember the squashed tip');
  return { ok: true, oid: head, branch: plan.branch, base: plan.base, basePath: target };
}

/** No ref is written: this commit only carries a snapshot to merge --squash. */
const APPLY_IDENTITY = {
  GIT_AUTHOR_NAME: '🌱 Twig', GIT_AUTHOR_EMAIL: 'twig@localhost',
  GIT_COMMITTER_NAME: '🌱 Twig', GIT_COMMITTER_EMAIL: 'twig@localhost'
};

/** Status, index entries and metadata catch edits, staging, new files and conflicts. */
async function worktreeFingerprint(entry, log) {
  const raw = await read(entry, log, buildStatusArgv({ allUntracked: true }), 'Read the worktree before apply');
  const index = await read(entry, log, ['ls-files', '--stage', '-z'], 'Read the worktree index before apply');
  const paths = parseStatusV2(raw).entries.map(item => item.path);
  const files = await stampFiles({ cwd: entry.path, paths });
  return createHash('sha256').update(raw).update(index).update(files).digest('hex');
}

/** These placeholders are outputs of the preceding commands, never shell substitutions. */
export function applyCommands(head, git = []) {
  return [['add', '--all'], ['write-tree'], ['commit-tree', '--no-gpg-sign', '<tree>', '-p', validateOid(head), '-F', '-'],
    ['merge', '--squash', '--no-autostash', '<snapshot>']].map((argv, index) => index < 3 ? [...git, ...argv] : argv);
}

export async function planApply({ cwd, log, folder }) {
  const { entry, main, base } = await agentWorktree({ cwd, log, folder });
  if (entry.forged) throw new TypeError(ui`The .git file of this folder does not lead to its repository.`);
  const plan = { folder: entry.path, branch: entry.branch, base, basePath: main.path, branchOid: entry.head, baseOid: main.head,
    fingerprint: await worktreeFingerprint(entry, log), files: [], commands: entry.head ? applyCommands(entry.head, entry.git) : [], problem: null, warnings: [] };
  if (!base) return { ...plan, problem: ui`The main worktree is not on a branch, so there is nothing to apply to.` };
  if (entry.branch === base) return { ...plan, problem: ui`This worktree is on ${base} itself.` };
  const review = await loadWorktreeReview({ cwd, log, folder });
  plan.files = review.files;
  const operation = await loadOperationState({ cwd: main.path, log });
  if (operation.kind !== 'none') return { ...plan, problem: `${ui`${base} is in the middle of an operation.`} ${finishFirst(operation.kind)}` };
  const there = await readChanges(main.path, log);
  if (there.conflicts) return { ...plan, problem: ui`${base} has unresolved conflicts. Resolve them first.` };
  if (there.staged) return { ...plan, problem: ui`${base} has staged changes. Commit or unstage them before applying a worktree.` };
  if (!plan.files.length) return { ...plan, problem: ui`This worktree has no changes to apply.` };
  if (there.files) plan.warnings.push(ui`${base} has uncommitted files. Git stops if apply would change any of them.`);
  return plan;
}

/** Commits, unstaged work and new files, staged in the base without moving its HEAD. */
export async function applyWorktree({ cwd, log, folder, branchOid, baseOid, fingerprint }) {
  validateOid(branchOid); validateOid(baseOid);
  if (typeof fingerprint !== 'string' || !/^[a-f0-9]{64}$/.test(fingerprint)) throw new TypeError('Invalid apply fingerprint');
  const plan = await planApply({ cwd, log, folder });
  const moved = () => ({ ok: false, moved: true, plan, message: ui`The worktree or its base changed. Review the new plan before applying.` });
  if (plan.branchOid !== branchOid || plan.baseOid !== baseOid || plan.fingerprint !== fingerprint) return moved();
  if (plan.problem) return { ok: false, message: plan.problem };
  const { entry } = await agentWorktree({ cwd, log, folder });
  let snapshot;
  try {
    snapshot = await withEverythingStaged({ cwd: entry.path, log, git: entry.git }, async env => {
      const run = async (argv, stdin = null) => {
        const result = await runGit({ cwd: entry.path, log, env: { ...env, ...APPLY_IDENTITY }, argv: [...entry.git, ...argv], stdin,
          operation: 'Snapshot the worktree for apply (temporary index, 🌱 Twig identity)' });
        if (result.code !== 0) throw new Error(gitReason(result));
        return result.stdout.trim();
      };
      const tree = await run(['write-tree']);
      return run(['commit-tree', '--no-gpg-sign', tree, '-p', branchOid, '-F', '-'], '🌱 Twig worktree apply snapshot\n');
    });
  } catch (error) { return { ok: false, message: ui`Could not snapshot the worktree: ${error.message}. Nothing changed.` }; }
  // Catch an agent writing while add read the files, and the base moving while the snapshot was made.
  const latest = await planApply({ cwd, log, folder });
  if (latest.branchOid !== branchOid || latest.baseOid !== baseOid || latest.fingerprint !== fingerprint) return { ...moved(), plan: latest };
  if (latest.problem) return { ok: false, message: latest.problem };
  const result = await runGit({ cwd: plan.basePath, log, argv: ['merge', '--squash', '--no-autostash', snapshot], operation: 'Apply the worktree to the base without committing' });
  if (result.code !== 0) {
    const after = parseStatusV2(await read(plan.basePath, log, buildStatusArgv(), 'Read the base after apply'));
    const conflicts = after.entries.filter(item => item.kind === 'unmerged').map(item => item.path);
    const restored = await runGit({ cwd: plan.basePath, log, argv: ['reset', '--merge'], operation: 'Put the base back after apply did not finish' });
    if (restored.code !== 0) throw new Error(ui`Git could not put the base back. Inspect the command console before continuing.`);
    return { ok: false, conflicts, message: conflicts.length
      ? ui`Applying the worktree conflicts in ${conflicts.join(', ')}. Nothing changed.`
      : ui`Git refused apply: ${gitReason(result)}. Nothing changed.` };
  }
  return { ok: true, branch: plan.branch, base: plan.base, basePath: plan.basePath };
}

/**
 * Removes a worktree whose work is in the base, and its branch with it. Git
 * refuses while the worktree has uncommitted files; the branch is deleted
 * with -D only because its changes are known to be in the base (merged,
 * squashed by 🌱 Twig at the same tip, merged on a forge) or because it has
 * no commit of its own.
 */
export async function finishWorktree({ cwd, log, folder }) {
  const { entry, base } = await agentWorktree({ cwd, log, folder });
  if (entry.forged) throw new TypeError(ui`The .git file of this folder does not lead to its repository.`);
  if (!entry.branch || !base) return { ok: false, message: ui`This worktree is not on a branch next to a base branch.` };
  const records = await readSquashRecords(cwd, log);
  const counts = (await readDivergence({ cwd, log, base, branches: [entry.branch] })).get(entry.branch);
  const unmoved = counts.ahead === 0 ? await unmovedBranches(cwd, log, [entry]) : new Set();
  const baseTip = (await read(cwd, log, ['rev-parse', '--verify', `${heads(base)}^{commit}`], 'Read the base branch')).trim();
  const state = await integration({ cwd, log, base, branch: entry.branch, tip: entry.head, records, counts, unmoved, baseTip });
  // A branch with no commit of its own loses nothing with its worktree either.
  if (!state.integrated && !state.empty) return { ok: false, message: ui`${entry.branch} has work that is not in ${base} yet. Squash it first, or remove only the worktree.` };
  const removed = await removeWorktree({ cwd, log, path: entry.path });
  if (!removed.ok) return removed;
  const deleted = await runGit({ cwd, log, argv: buildDeleteBranchArgv(entry.branch, true), operation: `Delete branch ${entry.branch}` });
  for (const prefix of [SQUASH_REFS, SQUASH_TIP_REFS]) {
    if (records.get(entry.branch)?.[prefix === SQUASH_REFS ? 'squash' : 'tip']) {
      await runGit({ cwd, log, argv: ['update-ref', '-d', `${prefix}/${entry.branch}`], operation: 'Forget the squash' });
    }
  }
  if (deleted.code !== 0) return { ok: false, path: entry.path, message: ui`The worktree is removed, but Git kept the branch: ${gitReason(deleted)}` };
  return { ok: true, path: entry.path, branch: entry.branch };
}

/**
 * Makes the main checkout ignore its agent worktrees, if nothing does yet:
 * `/.claude/worktrees/` goes into `.git/info/exclude`, a local file Git never
 * commits. Journaled like a command, as the .gitignore edit is.
 */
export async function excludeAgentFolder({ cwd, log }) {
  const probe = await read(cwd, log, ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory', '-z', '--', `${AGENT_FOLDER}/`], 'Read whether agent worktrees are ignored');
  if (probe.split('\0').some(item => item && `${AGENT_FOLDER}/`.startsWith(item.replace(/\/?$/, '/')))) return { added: false };
  const common = path.resolve(cwd, (await read(cwd, log, ['rev-parse', '--git-common-dir'], 'Read the repository folder')).trim());
  const file = path.join(common, 'info', 'exclude');
  const rule = `/${AGENT_FOLDER}/`;
  let content = '';
  try {
    const info = await lstat(file);
    if (!info.isFile() || info.size > 1024 * 1024) return { added: false, skipped: true };
    content = await readFile(file, 'utf8');
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (content.split(/\r?\n/).includes(rule)) return { added: false };
  const next = `${content}${content && !content.endsWith('\n') ? '\n' : ''}${rule}\n`;
  await journaled({ log, cwd, argv: ['append', '.git/info/exclude', rule], operation: 'Ignore agent worktrees', output: `${rule}\n`,
    run: async () => { await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, next); } });
  return { added: true, rule };
}

/** One journal entry for a write that is not a Git command, shaped like one so the console shows it. */
async function journaled({ log, cwd, argv, operation, output, run }) {
  const id = randomUUID();
  const startedAt = new Date().toISOString();
  const started = performance.now();
  await log.start({ id, executable: '🌱 Twig', argv, cwd, startedAt, operation });
  try {
    await run();
    await log.output(id, 'stdout', output);
    await log.finish(id, { code: 0, stdout: output, stderr: '', cancelled: false, ms: Math.round(performance.now() - started), startedAt });
  } catch (error) {
    await log.output(id, 'stderr', `${error.message}\n`);
    await log.finish(id, { code: 1, stdout: '', stderr: error.message, cancelled: false, ms: Math.round(performance.now() - started), startedAt });
    throw new Error(ui`Could not write .git/info/exclude. See the command console.`);
  }
}

const COMPARE_LIMIT = 1024 * 1024;
const summary = review => ({ folder: review.folder, branch: review.branch, fork: review.fork,
  commits: review.commits.length, uncommitted: review.uncommitted, files: review.files.length });

/**
 * Two worktrees side by side — two agents given the same task: every file
 * either one changed since its branch left the base, with each side's status
 * and line counts (null on a side that did not touch it).
 * @param {{ cwd: string, log: object, left: string, right: string }} options
 */
export async function compareWorktrees({ cwd, log, left, right }) {
  if (typeof left !== 'string' || typeof right !== 'string' || path.resolve(left) === path.resolve(right)) throw new TypeError(ui`Choose two different worktrees`);
  const [a, b] = await Promise.all([loadWorktreeReview({ cwd, log, folder: left }), loadWorktreeReview({ cwd, log, folder: right })]);
  const rows = new Map();
  for (const [side, review] of [['left', a], ['right', b]]) {
    for (const file of review.files) {
      const row = rows.get(file.path) ?? { path: file.path, left: null, right: null };
      row[side] = { status: file.status, untracked: file.untracked, insertions: file.insertions, deletions: file.deletions, binary: file.binary };
      rows.set(file.path, row);
    }
  }
  return { base: a.base, left: summary(a), right: summary(b),
    files: [...rows.values()].sort((x, y) => (x.path < y.path ? -1 : x.path > y.path ? 1 : 0)) };
}

/** One side of a comparison: the file on disk in that worktree, or null where it does not exist. */
async function compareSide(folder, file) {
  const full = path.join(folder, file);
  let info;
  try { info = await lstat(full); } catch (error) { if (error.code === 'ENOENT') return { path: null }; throw error; }
  if (!info.isFile()) return { note: ui`${file} is not a regular file in ${path.basename(folder)}.` };
  // A folder on the way could be a link leading out of the worktree.
  const [root, resolved] = [realpathSync.native(folder), realpathSync.native(full)];
  const relative = path.relative(root, resolved);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return { note: ui`${file} leads outside ${path.basename(folder)}.` };
  if (info.size > COMPARE_LIMIT) return { note: ui`${file} is larger than 1 MB in ${path.basename(folder)}.` };
  return { path: resolved };
}

/**
 * The same file in two worktrees, as one diff: − lines are the left one's,
 * + lines the right one's, uncommitted work included — `git diff --no-index`
 * on the two files on disk. Its header names absolute paths, so the patch
 * starts at the first hunk.
 */
export async function loadWorktreeCompareDiff({ cwd, log, left, right, path: file }) {
  validateFile(file);
  if (typeof left !== 'string' || typeof right !== 'string') throw new TypeError(ui`Choose two different worktrees`);
  const [a, b] = await Promise.all([agentWorktree({ cwd, log, folder: left }), agentWorktree({ cwd, log, folder: right })]);
  const sides = await Promise.all([compareSide(a.entry.path, file), compareSide(b.entry.path, file)]);
  const note = sides.find(side => side.note)?.note;
  if (note) return { patch: '', note, same: false };
  if (!sides[0].path && !sides[1].path) return { patch: '', note: ui`Neither worktree has this file now.`, same: false };
  const result = await runGit({ cwd, log, operation: 'Read a file compared across two worktrees',
    argv: ['diff', '--no-index', ...PLAIN, '--', sides[0].path ?? '/dev/null', sides[1].path ?? '/dev/null'] });
  // `--no-index` answers 1 when the files differ, which is the usual case here.
  if (result.code !== 0 && result.code !== 1) throw new Error(ui`Git could not compare the two files.`);
  if (result.code === 0) return { patch: '', note: null, same: true };
  const start = result.stdout.search(/^(?:@@ |Binary files )/m);
  const body = start < 0 ? '' : result.stdout.slice(start);
  return { patch: body, note: null, same: false, binary: body.startsWith('Binary files ') };
}

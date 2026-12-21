import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { CommandLog } from '../../main/command-log.js';
import { runGit } from '../../main/git/exec.js';
import { addWorktree, agentBranch, suggestWorktreePath, unlockWorktree } from '../../main/git/worktrees.js';
import { compareWorktrees, countsInOneRead, excludeAgentFolder, finishWorktree, isAgentFolder, loadGraphWorktrees, loadWorktreeBoard, loadWorktreeCompareDiff, loadWorktreeFileDiff,
  loadWorktreeReview, planApply, applyWorktree, planSquash, readDivergence, squashCommands, squashMessage, squashWorktree } from '../../main/git/worktree-board.js';
import { createBoardRefresh } from '../../renderer/src/features/tools/board-refresh.js';
import { UndoService } from '../../main/undo.js';
import { createToolContext } from '../../main/mcp/context.js';
import { checkoutRoot, commonDir } from '../../main/mcp/context.js';
import { boardBadges, changesLine, compareCell, compareChoices, connectedLine, finishCommands, finishable, launchCommand, progressLine, squashReason } from '../../renderer/src/features/tools/tools-view.js';
import { waitingLine } from '../../renderer/src/features/proposal/proposal-view.js';

const A = 'a'.repeat(40);

// --- when the board reads Git, on a fake clock -------------------------------------------------------
{
  let clock = 0;
  let timer = null;
  const reads = [];
  let finishRead = null;
  const gate = createBoardRefresh({ gap: 2500, now: () => clock,
    read: fresh => { reads.push(fresh); return new Promise(resolve => { finishRead = resolve; }); },
    later: (run, wait) => { timer = { run, at: clock + wait }; return timer; }, cancel: () => { timer = null; } });
  const settle = () => new Promise(resolve => setImmediate(resolve));
  const finish = async () => { finishRead(); await settle(); };
  const tick = async to => { clock = to; if (timer && timer.at <= clock) { const { run } = timer; timer = null; run(); } await settle(); };
  gate.request({ fresh: true, urgent: true }); await settle();
  assert.deepEqual(reads, [true], 'the screen opening reads at once');
  for (let i = 0; i < 30; i++) gate.request();
  gate.request({ fresh: true });
  await settle();
  assert.deepEqual(reads, [true], 'while one read runs, no other starts');
  clock = 100; await finish();
  assert.deepEqual(reads, [true], 'and what arrived waits out the gap');
  await tick(2000); assert.equal(reads.length, 1);
  await tick(2600);
  assert.deepEqual(reads, [true, true], 'thirty requests are one read, as fresh as the freshest of them');
  clock = 2700; await finish();
  gate.request(); await settle();
  assert.equal(reads.length, 2, 'a branch moving right after a read waits');
  gate.request({ fresh: true, urgent: true }); await settle();
  assert.deepEqual(reads, [true, true, true], 'Refresh does not');
  assert.equal(timer, null, 'and takes the waiting read with it');
  clock = 2800; await finish();
  gate.request(); gate.stop(); await tick(9000);
  assert.equal(reads.length, 3, 'nothing reads after the screen closes');
}

assert.equal(countsInOneRead('git version 2.41.0'), true);
assert.equal(countsInOneRead('git version 2.54.0'), true);
assert.equal(countsInOneRead('git version 2.40.1 (Apple Git-143)'), false, '%(ahead-behind) came in 2.41');
assert.equal(countsInOneRead('git version 3.0.0'), true);
assert.equal(countsInOneRead('nonsense'), false);

// --- words and commands, without Git ----------------------------------------------------------------
assert.equal(launchCommand('/r/app/.claude/worktrees/fix'), "cd '/r/app/.claude/worktrees/fix' && claude");
assert.equal(launchCommand("/r/it's"), "cd '/r/it'\\''s' && claude", 'a quote in the folder survives POSIX quoting');
assert.equal(launchCommand('C:\\work\\app', 'win32'), 'cd /d "C:\\work\\app" && claude');
assert.equal(changesLine({ files: 0 }), 'Nothing uncommitted');
assert.equal(changesLine({ files: 3, insertions: 12, deletions: 4, untracked: 1, conflicts: 0 }), '3 files not committed · +12 −4 (1 new)');
assert.equal(changesLine({ files: 1, insertions: 0, deletions: 0, untracked: 1, conflicts: 0 }), '1 file not committed (1 new)');
assert.equal(progressLine({ ahead: 2, behind: 1, integrated: null }, 'main'), '2 commits ahead of main · 1 behind');
assert.equal(progressLine({ ahead: 1, behind: 0, integrated: 'squashed' }, 'main'), 'Squashed into main');
assert.equal(progressLine({ ahead: 0, behind: 3, integrated: 'merged' }, 'main'), 'Merged into main');
assert.equal(progressLine({ main: true, ahead: null }, 'main'), '');
assert.equal(progressLine({ ahead: 0, behind: 2, integrated: null, empty: true }, 'main'), 'No commits yet', 'a fresh worktree is not merged work');
assert.deepEqual(boardBadges({ agent: true, ahead: 0, integrated: null, empty: true }), ['Agent'], 'and not Done');
assert.equal(progressLine({ ahead: 3, behind: 2, integrated: 'squashed', forge: true }, 'main'), 'Squashed into main');
assert.equal(finishable({ empty: true }), true); assert.equal(finishable({ integrated: 'merged' }), true); assert.equal(finishable({ ahead: 2 }), false);
assert.deepEqual(boardBadges({ agent: true, proposal: true, integrated: 'squashed' }), ['Agent', 'Commit proposed', 'Done']);
assert.match(squashReason({ main: true }, 'main'), /base/);
assert.match(squashReason({ branch: 'agent/x', ahead: 0 }, 'main'), /No commits ahead/);
assert.match(squashReason({ branch: 'agent/x', ahead: 2, integrated: 'squashed' }, 'main'), /already in main/);
assert.equal(squashReason({ branch: 'agent/x', ahead: 2 }, 'main'), undefined);
assert.deepEqual(finishCommands('/r/w', 'agent/x'), [['worktree', 'remove', '--', '/r/w'], ['branch', '-D', '--', 'agent/x']]);
assert.deepEqual(squashCommands(A), [['merge', '--squash', '--no-autostash', A], ['commit', '--file=-', '--cleanup=strip']]);
assert.throws(() => squashCommands('main'), TypeError, 'the squash names the tip by object id, never by a name Git could read as an option');
assert.equal(squashMessage([{ subject: 'feat: one', message: 'feat: one\n\nbody' }]), 'feat: one\n\nbody', 'one commit keeps its whole message');
assert.equal(squashMessage([{ subject: 'fix: two', message: 'fix: two' }, { subject: 'feat: one', message: 'feat: one' }]),
  'feat: one\n\n* feat: one\n* fix: two', 'several: the oldest subject, then every subject oldest first');
assert.equal(agentBranch('fix-login'), 'agent/fix-login');
assert.equal(isAgentFolder('/r/app', '/r/app/.claude/worktrees/x'), true);
assert.equal(isAgentFolder('/r/app', '/r/app-x'), false);
assert.deepEqual(boardBadges({ connected: { count: 1 } }), ['Agent connected']);
const ago = seconds => `${Math.round(Date.parse('2026-10-31T12:05:00Z') / 1000 - seconds)} s ago`;
assert.equal(connectedLine(null, ago), '');
assert.equal(connectedLine({ count: 1, lastCallAt: '2026-10-31T12:04:00Z' }, ago), 'Agent connected · last asked 60 s ago');
assert.equal(connectedLine({ count: 2, lastCallAt: null }, ago), '2 agents connected · has not asked anything yet');
assert.equal(compareCell(null), 'unchanged');
assert.equal(compareCell({ status: 'M', insertions: 3, deletions: 1 }), '+3 −1');
assert.equal(compareCell({ status: 'A', untracked: true }), 'new, not committed');
assert.equal(compareCell({ status: 'D', insertions: 0, deletions: 4 }), 'deleted');
assert.deepEqual(compareChoices([{ path: '/m', main: true }, { path: '/a' }, { path: '/b' }, { path: '/c', prunable: 'gone' }], '/a').map(entry => entry.path), ['/b']);
assert.equal(waitingLine(0), '');
assert.match(waitingLine(2), /^2 more proposals are waiting from other worktrees/);

// --- real Git -------------------------------------------------------------------------------------
const root = await realpath(await mkdtemp(path.join(os.tmpdir(), 'twig-board-')));
try {
  const log = new CommandLog(path.join(root, 'journal')); await log.load();
  const cwd = path.join(root, 'app');
  const git = async (argv, at = cwd) => { const result = await runGit({ cwd: at, log, argv }); assert.equal(result.code, 0, `git ${argv.join(' ')}: ${result.stderr}`); return result.stdout.trim(); };
  await runGit({ cwd: root, log, argv: ['init', '--initial-branch=main', cwd] });
  for (const [key, value] of [['user.name', 'Twig Check'], ['user.email', 'check@example.invalid'], ['commit.gpgsign', 'false'], ['core.hooksPath', '']]) await git(['config', key, value]);
  await writeFile(path.join(cwd, 'app.txt'), 'one\ntwo\nthree\n');
  await writeFile(path.join(cwd, 'shared.txt'), 'base\n');
  await git(['add', '.']); await git(['commit', '-m', 'start']);
  const start = await git(['rev-parse', 'HEAD']);

  // An agent worktree: .claude/worktrees/<name> on agent/<name>, and the main checkout ignores it.
  const folder = await suggestWorktreePath({ main: cwd, branch: agentBranch('fix-login'), agent: true });
  assert.equal(folder, path.join(cwd, '.claude', 'worktrees', 'fix-login'));
  assert.equal((await addWorktree({ cwd, log, path: folder, branch: 'agent/fix-login', create: true, startPoint: start })).ok, true, 'Git makes the leading folders itself');
  assert.deepEqual(await excludeAgentFolder({ cwd, log }), { added: true, rule: '/.claude/worktrees/' });
  assert.match(await readFile(path.join(cwd, '.git', 'info', 'exclude'), 'utf8'), /\n\/\.claude\/worktrees\/\n$/);
  assert.equal(await git(['status', '--porcelain']), '', 'the main checkout does not list the agent folder');
  assert.deepEqual(await excludeAgentFolder({ cwd, log }), { added: false }, 'and the rule is added once');
  assert.equal(await suggestWorktreePath({ main: cwd, branch: agentBranch('fix-login'), agent: true }), `${folder}-2`, 'a taken name is numbered');

  // Fresh, before the agent commits: nothing ahead, but not merged — its reflog only has "Created from".
  const started = (await loadWorktreeBoard({ cwd, log })).worktrees.find(entry => entry.path === folder);
  assert.deepEqual([started.ahead, started.integrated, started.empty, progressLine(started, 'main')], [0, null, true, 'No commits yet'], 'a fresh worktree is not "Merged into main"');
  assert.ok(!boardBadges(started).includes('Done'));

  // The agent works: two commits, then uncommitted edits and a new file.
  await writeFile(path.join(folder, 'app.txt'), 'one\nTWO\nthree\n'); await git(['commit', '-am', 'feat: shout two'], folder);
  await writeFile(path.join(folder, 'login.txt'), 'login\n'); await git(['add', '.'], folder); await git(['commit', '-m', 'feat: add login'], folder);
  await writeFile(path.join(folder, 'app.txt'), 'one\nTWO\nthree\nfour\n');
  await writeFile(path.join(folder, 'notes.md'), 'todo\n');
  // Meanwhile main moves on, elsewhere.
  await writeFile(path.join(cwd, 'readme.txt'), 'hello\n'); await git(['add', '.']); await git(['commit', '-m', 'docs: readme']);

  let board = await loadWorktreeBoard({ cwd, log, pending: new Set([folder]) });
  assert.equal(board.base, 'main');
  const mainCard = board.worktrees[0];
  assert.equal(mainCard.main, true); assert.equal(mainCard.ahead, null, 'the base is not compared with itself');
  let card = board.worktrees.find(entry => entry.path === folder);
  assert.deepEqual([card.agent, card.proposal, card.ahead, card.behind, card.integrated], [true, true, 2, 1, null]);
  assert.deepEqual(card.changes, { files: 2, untracked: 1, conflicts: 0, staged: 0, insertions: 1, deletions: 0 });
  assert.ok(card.lastActivity > Date.now() - 60_000, 'the last edit is now');
  assert.ok(!log.list().some(entry => entry.code !== 0 && entry.code !== null), 'a board read leaves nothing in the console that looks failed');

  // One for-each-ref counts every branch; an older Git counts one by one, to the same numbers.
  assert.deepEqual([...await readDivergence({ cwd, log, base: 'main', branches: ['agent/fix-login'], together: true })],
    [...await readDivergence({ cwd, log, base: 'main', branches: ['agent/fix-login'], together: false })]);
  assert.deepEqual((await readDivergence({ cwd, log, base: 'main', branches: ['agent/fix-login'] })).get('agent/fix-login'), { ahead: 2, behind: 1 });
  assert.equal((await readDivergence({ cwd, log, base: 'main', branches: [] })).size, 0);

  // What a read costs: three calls for the board, then status and a diff per
  // worktree with changes. A branch moving reads only the worktree it moved.
  const ran = async read => {
    const before = log.list().length;
    const result = await read();
    await log.settled?.();
    return { result, argv: log.list().slice(before).map(entry => entry.argv.slice(entry.argv.findIndex(word => /^(status|diff|rev-list|rev-parse|for-each-ref|worktree|log|merge-base)$/.test(word))).join(' ')) };
  };
  const known = new Map();
  const statusOf = run => run.argv.filter(line => line.startsWith('status')).length;
  const diffOf = run => run.argv.filter(line => line.startsWith('diff')).length;
  const first = await ran(() => loadWorktreeBoard({ cwd, log, known, fresh: false }));
  assert.equal(statusOf(first), 2, 'the first read reads every worktree');
  assert.equal(diffOf(first), 1, 'the clean main worktree needs no diff');
  assert.equal(first.argv.filter(line => line.startsWith('rev-list')).length, 0, 'and no branch is counted by itself');
  await writeFile(path.join(folder, 'late-edit.txt'), 'an agent edit touches no ref\n');
  const kept = await ran(() => loadWorktreeBoard({ cwd, log, known, fresh: false }));
  assert.equal(statusOf(kept), 0, 'nothing moved: no worktree is read');
  assert.equal(kept.result.worktrees.find(entry => entry.path === folder).changes.files, 2, 'and the card keeps what it said');
  const fresh = await ran(() => loadWorktreeBoard({ cwd, log, known, fresh: true }));
  assert.equal(statusOf(fresh), 2, 'coming back to the window or Refresh reads them all');
  assert.equal(fresh.result.worktrees.find(entry => entry.path === folder).changes.files, 3, 'and sees the edit no ref showed');
  await git(['commit', '--allow-empty', '-m', 'a commit on main'], cwd);
  // The rows above the graph are that board, and each checkout knows which one is its own.
  const graph = await loadGraphWorktrees({ cwd, log, fresh: true });
  assert.deepEqual(graph.worktrees.map(entry => [entry.path, entry.current]), [[cwd, true], [folder, false]]);
  assert.deepEqual((await loadGraphWorktrees({ cwd: folder, log, fresh: true })).worktrees.map(entry => entry.current), [false, true], 'from the linked checkout too');
  const throughLink = path.join(root, 'through-a-link');
  await symlink(cwd, throughLink);
  assert.equal((await loadGraphWorktrees({ cwd: throughLink, log, fresh: true })).worktrees[0].current, true, 'a repository opened through a symlink is still this one');
  // Most repositories have no linked worktree, and the graph asks on every refresh: not one Git for those.
  const single = path.join(root, 'single');
  await git(['init', '--initial-branch=main', single]);
  const entriesBefore = log.list().length;
  assert.deepEqual(await loadGraphWorktrees({ cwd: single, log, fresh: true }), { base: null, main: null, worktrees: [] });
  assert.equal(log.list().length, entriesBefore, 'no worktree, no Git');
  const moved = await ran(() => loadWorktreeBoard({ cwd, log, known, fresh: false }));
  assert.equal(statusOf(moved), 1, 'a branch that moved reads its worktree alone');
  assert.equal(moved.result.worktrees.find(entry => entry.path === folder).behind, 2, 'while every count is current');
  await git(['reset', '--hard', 'HEAD~1'], cwd);
  await rm(path.join(folder, 'late-edit.txt'));

  // Everything it changed since it left main: the commits and the uncommitted work, main's own commit not among them.
  const review = await loadWorktreeReview({ cwd, log, folder });
  assert.equal(review.fork, start);
  assert.deepEqual(review.commits.map(commit => commit.subject), ['feat: add login', 'feat: shout two']);
  assert.deepEqual(review.files.map(file => [file.path, file.status, file.untracked, file.insertions]),
    [['app.txt', 'M', false, 2], ['login.txt', 'A', false, 1], ['notes.md', 'A', true, null]]);
  assert.equal(review.uncommitted, 2);
  const patch = await loadWorktreeFileDiff({ cwd, log, folder, path: 'app.txt' });
  assert.match(patch.patch, /^-two$/m); assert.match(patch.patch, /^\+TWO$/m); assert.match(patch.patch, /^\+four$/m, 'committed and uncommitted in one diff');
  assert.match((await loadWorktreeFileDiff({ cwd, log, folder, path: 'notes.md', untracked: true })).patch, /^\+todo$/m);
  await assert.rejects(loadWorktreeReview({ cwd, log, folder: cwd }), /main worktree is the base/);
  await assert.rejects(loadWorktreeReview({ cwd, log, folder: path.join(root, 'elsewhere') }), TypeError, 'only a worktree Git lists');
  await assert.rejects(loadWorktreeFileDiff({ cwd, log, folder, path: '../app/app.txt' }), TypeError);

  // The squash plan: commits, message, the uncommitted work left out, the exact commands.
  let plan = await planSquash({ cwd, log, folder });
  assert.equal(plan.problem, null);
  assert.deepEqual(plan.commits.map(commit => commit.subject), ['feat: add login', 'feat: shout two']);
  assert.equal(plan.message, 'feat: shout two\n\n* feat: shout two\n* feat: add login');
  assert.deepEqual(plan.commands, squashCommands(plan.branchOid));
  assert.match(plan.warnings[0], /^2 files in this worktree are not committed and will not be included/);
  // Staged work in main would go into the commit: refused until it is committed or unstaged.
  await writeFile(path.join(cwd, 'staged.txt'), 'mine\n'); await git(['add', 'staged.txt']);
  assert.match((await planSquash({ cwd, log, folder })).problem, /main has staged changes/);
  await git(['rm', '--cached', '-q', 'staged.txt']);
  plan = await planSquash({ cwd, log, folder });
  assert.match(plan.warnings[1], /main has uncommitted files/, 'an untracked file in main is only a warning');
  // A tip that moved since the dialog opened is refused.
  assert.equal((await squashWorktree({ cwd, log, folder, message: 'x', branchOid: A, baseOid: plan.baseOid })).moved, true);

  // The squash, through Undo in the base worktree: one commit on main with the person's message.
  const undo = new UndoService({ directory: path.join(root, 'undo'), log }); await undo.load();
  const message = 'feat: login, louder\n\nSquashed from the agent.';
  const squashed = await undo.perform(cwd, 'worktree:commit', [], () => squashWorktree({ cwd, log, folder, message, branchOid: plan.branchOid, baseOid: plan.baseOid }));
  assert.equal(squashed.ok, true, squashed.message);
  assert.equal(await git(['log', '-1', '--format=%B']), message);
  assert.equal(await git(['rev-parse', 'HEAD^']), plan.baseOid, 'one commit, on top of main');
  assert.equal(await git(['show', 'HEAD:app.txt']), 'one\nTWO\nthree', 'the agent’s committed change, not its uncommitted line');
  assert.equal(await git(['show', 'HEAD:login.txt']), 'login');
  assert.equal(await readFile(path.join(cwd, 'staged.txt'), 'utf8'), 'mine\n', 'main’s own untracked work is untouched');
  await assert.rejects(stat(path.join(cwd, '.git', 'SQUASH_MSG')), /ENOENT/, 'the commit cleared the squash state');
  board = await loadWorktreeBoard({ cwd, log });
  card = board.worktrees.find(entry => entry.path === folder);
  assert.equal(card.integrated, 'squashed', 'the board knows the work is in main');
  assert.equal(squashReason(card, 'main'), 'Its work is already in main');
  // Undo takes the commit back; the board then says the work is not in.
  const state = await undo.inspect(cwd);
  assert.equal(state.undo, true, state.undoReason);
  assert.equal((await undo.move(cwd, 'undo', true)).ok, true);
  assert.equal(await git(['rev-parse', 'HEAD']), plan.baseOid);
  assert.equal((await loadWorktreeBoard({ cwd, log })).worktrees.find(entry => entry.path === folder).integrated, null);
  assert.match((await finishWorktree({ cwd, log, folder })).message, /not in main yet/, 'finishing is refused while the work is not in main');
  await git(['reset', '-q', '--hard']);
  await rm(path.join(cwd, 'staged.txt'));
  assert.equal((await squashWorktree({ cwd, log, folder, message, branchOid: plan.branchOid, baseOid: plan.baseOid })).ok, true, 'and squashed again');

  // A squash that conflicts leaves main exactly as it was.
  const second = path.join(cwd, '.claude', 'worktrees', 'clash');
  assert.equal((await addWorktree({ cwd, log, path: second, branch: 'agent/clash', create: true, startPoint: start })).ok, true);
  await writeFile(path.join(second, 'shared.txt'), 'agent\n'); await git(['commit', '-am', 'agent edits shared'], second);
  await writeFile(path.join(cwd, 'shared.txt'), 'person\n'); await git(['commit', '-am', 'person edits shared']);
  await writeFile(path.join(cwd, 'local.txt'), 'keep me\n');
  const before = await git(['rev-parse', 'HEAD']);
  const clashPlan = await planSquash({ cwd, log, folder: second });
  const clash = await squashWorktree({ cwd, log, folder: second, message: 'agent edits shared', branchOid: clashPlan.branchOid, baseOid: clashPlan.baseOid });
  assert.equal(clash.ok, false); assert.deepEqual(clash.conflicts, ['shared.txt']); assert.match(clash.message, /conflicts with main in shared\.txt\. Nothing changed/);
  assert.equal(await git(['rev-parse', 'HEAD']), before);
  assert.equal(await git(['status', '--porcelain']), '?? local.txt', 'no conflict left behind, the untracked file kept');
  assert.equal(await readFile(path.join(cwd, 'shared.txt'), 'utf8'), 'person\n');

  // A commit hook that refuses puts main back too.
  const third = path.join(cwd, '.claude', 'worktrees', 'hooked');
  await addWorktree({ cwd, log, path: third, branch: 'agent/hooked', create: true, startPoint: before });
  await writeFile(path.join(third, 'hooked.txt'), 'x\n'); await git(['add', '.'], third); await git(['commit', '-m', 'hooked'], third);
  await mkdir(path.join(root, 'hooks'), { recursive: true });
  await writeFile(path.join(root, 'hooks', 'pre-commit'), '#!/bin/sh\necho "no commits today" >&2\nexit 1\n', { mode: 0o755 });
  await git(['config', 'core.hooksPath', path.join(root, 'hooks')]);
  const hookPlan = await planSquash({ cwd, log, folder: third });
  // A pre-commit automation sees the squash staged, and stops it the same way a hook does.
  const baseBefore = (await runGit({ cwd, log, argv: ['rev-parse', 'HEAD'] })).stdout.trim();
  let seen = null;
  const stopped = await squashWorktree({ cwd, log, folder: third, message: 'checked', branchOid: hookPlan.branchOid, baseOid: hookPlan.baseOid, beforeCommit: async base => {
    seen = (await runGit({ cwd: base, log, argv: ['diff', '--cached', '--name-only'] })).stdout.trim();
    return 'scan → secrets: 1 possible secret';
  } });
  assert.equal(stopped.ok, false);
  assert.match(stopped.message, /as it was: scan → secrets/);
  assert.ok(seen, 'the checks saw the squash staged');
  assert.equal((await runGit({ cwd, log, argv: ['rev-parse', 'HEAD'] })).stdout.trim(), baseBefore, 'nothing was committed');
  assert.equal((await runGit({ cwd, log, argv: ['diff', '--cached', '--name-only'] })).stdout, '', 'and the base is as it was');
  const hooked = await squashWorktree({ cwd, log, folder: third, message: 'hooked', branchOid: hookPlan.branchOid, baseOid: hookPlan.baseOid });
  assert.equal(hooked.ok, false); assert.match(hooked.message, /Not committed, main is as it was[\s\S]*no commits today/);
  assert.equal(await git(['status', '--porcelain']), '?? local.txt');
  await git(['config', 'core.hooksPath', '']);

  // --- MCP: an agent in a worktree reads its own worktree ----------------------------------------
  const repositories = { snapshot: () => ({ repositories: [{ id: cwd, name: 'app', path: cwd, available: true }] }) };
  const ctx = createToolContext({ repositories, journal: log, getActiveId: () => cwd, getUiContext: () => null });
  assert.equal(checkoutRoot(path.join(folder, 'src', 'deep')), folder, 'a folder inside the worktree that does not exist yet still climbs to it');
  assert.equal(commonDir(folder), await realpath(path.join(cwd, '.git')));
  const inside = ctx.forClient({ cwd: folder }).repository();
  assert.deepEqual([inside.id, inside.path, inside.name, inside.implicit, inside.worktreeOf], [folder, folder, 'fix-login (worktree of app)', false, cwd]);
  await mkdir(path.join(folder, 'src'), { recursive: true });
  assert.equal(ctx.forClient({ cwd: path.join(folder, 'src') }).repository().path, folder, 'from a subfolder too');
  assert.equal(ctx.forClient({ cwd }).repository().path, cwd, 'the main checkout is still itself');
  assert.equal(ctx.forClient({ cwd: path.join(cwd, '.claude') }).repository().path, cwd, 'a plain folder of the main checkout is the main checkout');
  assert.equal(ctx.repository(path.join(folder, 'app.txt')).path, folder, 'a path inside the worktree names it');
  // A worktree next to the repository, nobody connected: still found through its .git file.
  const sibling = `${cwd}-side`;
  await addWorktree({ cwd, log, path: sibling, branch: 'side', create: true, startPoint: start });
  assert.equal(ctx.forClient({ cwd: sibling }).repository().path, sibling);
  // Through a symlinked folder, as macOS shows /var for /private/var.
  await symlink(folder, path.join(root, 'link'));
  assert.equal(ctx.forClient({ cwd: path.join(root, 'link') }).repository().path, folder);
  // A .git file that only names the repository's worktree folder is not that worktree.
  const forged = path.join(root, 'forged');
  await mkdir(forged);
  await writeFile(path.join(forged, '.git'), `gitdir: ${path.join(cwd, '.git', 'worktrees', 'fix-login')}\n`);
  const fallback = ctx.forClient({ cwd: forged }).repository();
  assert.equal(fallback.path, cwd); assert.equal(fallback.implicit, true, 'it falls back to the open repository, saying so');
  assert.match(fallback.note, /not a repository connected/);

  // --- two agents on the same task, side by side ---------------------------------------------------
  const other = path.join(cwd, '.claude', 'worktrees', 'fix-login-b');
  await addWorktree({ cwd, log, path: other, branch: 'agent/fix-login-b', create: true, startPoint: start });
  await writeFile(path.join(other, 'app.txt'), 'one\nTwo!\nthree\n'); await git(['commit', '-am', 'feat: a quieter two'], other);
  await writeFile(path.join(other, 'login.txt'), 'login\n');
  const compared = await compareWorktrees({ cwd, log, left: folder, right: other });
  assert.deepEqual([compared.left.commits, compared.right.commits, compared.right.uncommitted], [2, 1, 1]);
  assert.deepEqual(compared.files.map(row => [row.path, compareCell(row.left), compareCell(row.right)]), [
    ['app.txt', '+2 −1', '+1 −1'], ['login.txt', '+1 −0', 'new, not committed'], ['notes.md', 'new, not committed', 'unchanged']]);
  const both = await loadWorktreeCompareDiff({ cwd, log, left: folder, right: other, path: 'app.txt' });
  assert.match(both.patch, /^@@ /, 'the patch starts at the hunk, without absolute paths in a header');
  assert.match(both.patch, /^-TWO$/m); assert.match(both.patch, /^\+Two!$/m); assert.match(both.patch, /^-four$/m, 'the left one’s uncommitted line is in it');
  assert.equal((await loadWorktreeCompareDiff({ cwd, log, left: folder, right: other, path: 'login.txt' })).same, true, 'the same login.txt in both');
  assert.match((await loadWorktreeCompareDiff({ cwd, log, left: folder, right: other, path: 'notes.md' })).patch, /^-todo$/m, 'only the left one has notes.md');
  await symlink('/etc', path.join(other, 'etc-link'));
  assert.match((await loadWorktreeCompareDiff({ cwd, log, left: folder, right: other, path: 'etc-link/hosts' })).note ?? '', /leads outside|not a regular file/, 'a link out of the worktree is not followed');
  await rm(path.join(other, 'etc-link'));
  await assert.rejects(compareWorktrees({ cwd, log, left: folder, right: folder }), TypeError);
  await assert.rejects(loadWorktreeCompareDiff({ cwd, log, left: folder, right: cwd, path: 'app.txt' }), /main worktree is the base/);
  await assert.rejects(loadWorktreeCompareDiff({ cwd, log, left: folder, right: other, path: '../../app.txt' }), TypeError);
  // The board marks the worktrees an agent is connected from.
  board = await loadWorktreeBoard({ cwd, log, agents: [{ path: other, connectedAt: '2026-10-31T12:00:00Z', lastCallAt: '2026-10-31T12:01:00Z' }, { path: other, connectedAt: '2026-10-31T12:02:00Z', lastCallAt: null }] });
  assert.deepEqual(board.worktrees.find(entry => entry.path === other).connected, { count: 2, lastCallAt: '2026-10-31T12:01:00Z', connectedAt: '2026-10-31T12:00:00Z' });
  assert.equal(board.worktrees.find(entry => entry.path === folder).connected, null);
  await git(['worktree', 'remove', '--force', other]);

  // --- finishing: the worktree and its branch go, once the work is in main -----------------------
  await writeFile(path.join(folder, 'notes.md'), 'todo\n');
  const dirty = await finishWorktree({ cwd, log, folder });
  assert.equal(dirty.ok, false); assert.equal(dirty.dirty, true, 'Git refuses a worktree with uncommitted files');
  await rm(path.join(folder, 'notes.md')); await git(['checkout', '--', 'app.txt'], folder);
  const finished = await finishWorktree({ cwd, log, folder });
  assert.deepEqual(finished, { ok: true, path: folder, branch: 'agent/fix-login' });
  await assert.rejects(stat(folder), /ENOENT/);
  assert.equal((await runGit({ cwd, log, argv: ['rev-parse', '--verify', '--quiet', 'refs/heads/agent/fix-login'] })).code, 1, 'the branch is gone');
  assert.equal(await git(['for-each-ref', 'refs/twig/']), '', 'and so is the squash bookkeeping');
  // A branch with no commit of its own is not merged work; once it has one and main merges it, it is.
  assert.equal((await loadWorktreeBoard({ cwd, log })).worktrees.find(entry => entry.path === sibling).empty, true);
  await writeFile(path.join(sibling, 'side.txt'), 'side\n'); await git(['add', '.'], sibling); await git(['commit', '-m', 'feat: side'], sibling);
  await git(['merge', '-q', '--no-edit', 'side']);
  const merged = (await loadWorktreeBoard({ cwd, log })).worktrees.find(entry => entry.path === sibling);
  assert.deepEqual([merged.integrated, merged.empty], ['merged', undefined], 'a branch merged the ordinary way counts as done');
  assert.equal((await finishWorktree({ cwd, log, folder: sibling })).ok, true);

  // --- merged on a forge: squash, rebase, and only part of it --------------------------------------
  {
    const make = async (name, files) => {
      const place = path.join(root, `forge-${name}`);
      await git(['worktree', 'add', '-q', '-b', `agent/${name}`, place, 'main']);
      for (const [file, text] of files) { await writeFile(path.join(place, file), text); await git(['add', '.'], place); await git(['commit', '-q', '-m', `feat: ${file}`], place); }
      return place;
    };
    const squashed = await make('squashed', [['s1.txt', 's1\n'], ['s2.txt', 's2\n']]);
    const rebased = await make('rebased', [['r1.txt', 'r1\n'], ['r2.txt', 'r2\n']]);
    const partly = await make('partly', [['p1.txt', 'p1\n'], ['p2.txt', 'p2\n']]);
    const untouched = await make('untouched', [['u1.txt', 'u1\n']]);
    // main moves on first, then takes the branches the way a forge does: no merge commit, new commits.
    await writeFile(path.join(cwd, 'later.txt'), 'later\n'); await git(['add', '.']); await git(['commit', '-q', '-m', 'docs: later']);
    await git(['merge', '-q', '--squash', 'agent/squashed']); await git(['commit', '-q', '-m', 'feat: squashed (#1)']);
    const rebasedTip = await git(['rev-parse', 'agent/rebased']);
    await git(['cherry-pick', `${rebasedTip}~1`, rebasedTip]);
    await git(['cherry-pick', `${await git(['rev-parse', 'agent/partly'])}~1`]);
    const before = log.list().length;
    const cards = new Map((await loadWorktreeBoard({ cwd, log })).worktrees.map(entry => [entry.path, entry]));
    assert.deepEqual([cards.get(squashed).integrated, cards.get(squashed).forge], ['squashed', true], 'a squash merged on a forge is in main');
    assert.deepEqual([cards.get(rebased).integrated, cards.get(rebased).forge], ['merged', true], 'so is a rebase merge, every commit by its patch id');
    assert.equal(cards.get(partly).integrated, null, 'one commit of two is not the work in main');
    assert.equal(cards.get(untouched).integrated, null, 'and a branch main never took is not either');
    assert.equal(cards.get(squashed).ahead, 2, 'the branch keeps its own commits');
    const reads = log.list().slice(before);
    assert.ok(!reads.some(entry => entry.code !== 0 && entry.code !== null), 'the forge probes leave nothing that looks failed');
    assert.ok(reads.some(entry => entry.argv.includes('patch-id')), 'the forge was asked');
    const again = log.list().length;
    await loadWorktreeBoard({ cwd, log, known: new Map(), fresh: true });
    assert.ok(!log.list().slice(again).some(entry => /patch-id/.test(entry.argv.join(' '))), 'the answer is kept until the base or the branch moves');
    assert.equal((await finishWorktree({ cwd, log, folder: squashed })).ok, true, 'and the worktree and branch can be removed');
    assert.equal((await runGit({ cwd, log, argv: ['rev-parse', '--verify', '--quiet', 'refs/heads/agent/squashed'] })).code, 1);
    assert.equal((await finishWorktree({ cwd, log, folder: partly })).ok, false, 'a branch with work not in main keeps its branch');
    // A fresh branch can go with its worktree: it has no commit to lose.
    const empty = path.join(root, 'forge-empty');
    await git(['worktree', 'add', '-q', '-b', 'agent/empty', empty, 'main']);
    assert.equal((await finishWorktree({ cwd, log, folder: empty })).ok, true);
  }
  // Apply on real Git, including its inverse through the real UndoService.
  {
    const base = path.join(root, 'apply-base');
    const agent = path.join(root, 'apply-agent');
    const g = (argv, at = base) => git(argv, at);
    const put = (at, file, text) => writeFile(path.join(at, file), text);
    await g(['init', '--initial-branch=main', base], root);
    for (const [key, value] of [['user.name', 'Check'], ['user.email', 'check@localhost'], ['commit.gpgsign', 'false']]) await g(['config', key, value]);
    await put(base, 'shared', 'base\n'); await put(base, 'local', 'local\n');
    await g(['add', '.']); await g(['commit', '-m', 'start']);
    const initial = await g(['rev-parse', 'HEAD']);
    await g(['worktree', 'add', '-b', 'agent/apply', agent]);
    const options = { cwd: base, log, folder: agent };
    assert.match((await planApply(options)).problem, /no changes/);
    await put(agent, 'committed', 'committed\n'); await g(['add', '.'], agent); await g(['commit', '-m', 'agent commit'], agent);
    await put(agent, 'shared', 'agent staged\n'); await g(['add', 'shared'], agent);
    await put(agent, 'shared', 'agent final\n'); await put(agent, 'new', 'untracked\n');
    await put(base, 'local', 'local uncommitted\n'); await put(base, 'keep', 'keep untracked\n');
    const sourceIndex = path.resolve(agent, await g(['rev-parse', '--git-path', 'index'], agent));
    const beforeIndex = await readFile(sourceIndex);
    const beforeStatus = await g(['status', '--porcelain=v2', '-z'], agent);
    const beforeFiles = await Promise.all(['shared', 'new', 'committed'].map(file => readFile(path.join(agent, file))));
    let plan = await planApply(options);
    assert.equal(plan.problem, null); assert.equal(plan.files.length, 3); assert.match(plan.warnings.join(), /Git stops if apply/);
    const request = () => ({ branchOid: plan.branchOid, baseOid: plan.baseOid, fingerprint: plan.fingerprint });
    // Even an untracked destination with identical bytes must survive a refusal and Undo.
    await put(base, 'new', 'untracked\n');
    const collision = await applyWorktree({ ...options, ...request() });
    assert.equal(collision.ok, false, 'Git refuses to replace a base untracked file, even with identical content');
    assert.equal(await readFile(path.join(base, 'new'), 'utf8'), 'untracked\n');
    await rm(path.join(base, 'new'));
    const undo = new UndoService({ directory: path.join(root, 'apply-undo'), log }); await undo.load();
    let result = await undo.perform(base, 'worktrees:apply', [], () => applyWorktree({ ...options, ...request() }));
    assert.equal(result.ok, true, result.message);
    assert.equal(await g(['rev-parse', 'HEAD']), initial);
    assert.equal(await g(['diff', '--cached', '--name-only']), 'committed\nnew\nshared');
    assert.equal(await g(['show', ':shared']), 'agent final');
    assert.equal(await g(['diff', '--name-only']), 'local', 'unrelated uncommitted base work stays');
    assert.deepEqual(await readFile(sourceIndex), beforeIndex, 'the agent index is byte for byte unchanged');
    assert.equal(await g(['status', '--porcelain=v2', '-z'], agent), beforeStatus);
    assert.deepEqual(await Promise.all(['shared', 'new', 'committed'].map(file => readFile(path.join(agent, file)))), beforeFiles);
    assert.equal(await g(['for-each-ref', 'refs/twig/']), '', 'no discard or squash bookkeeping');
    const card = (await loadWorktreeBoard({ cwd: base, log, fresh: true })).worktrees.find(entry => entry.path === agent);
    assert.equal(card.integrated, null, 'staged work is not Done');
    assert.equal((await undo.inspect(base)).undo, true);
    assert.equal((await undo.move(base, 'undo', async () => { throw new Error('not destructive'); })).ok, true);
    assert.equal(await g(['diff', '--cached']), '');
    assert.equal(await readFile(path.join(base, 'keep'), 'utf8'), 'keep untracked\n');
    assert.equal(await readFile(path.join(base, 'local'), 'utf8'), 'local uncommitted\n');
    assert.equal((await undo.inspect(base)).redo, false); assert.match((await undo.inspect(base)).redoReason, /Apply was undone/);
    plan = await planApply(options);
    await put(agent, 'new', 'edited later\n');
    assert.equal((await applyWorktree({ ...options, ...request() })).moved, true, 'an untracked edit makes the plan stale');
    plan = await planApply(options);
    await g(['commit', '--allow-empty', '-m', 'agent moved'], agent);
    assert.equal((await applyWorktree({ ...options, ...request() })).moved, true, 'the source tip really moved');
    plan = await planApply(options);
    await g(['commit', '--allow-empty', '-m', 'base moved']);
    assert.equal((await applyWorktree({ ...options, ...request() })).moved, true, 'the base tip really moved');
    plan = await planApply(options);
    assert.equal((await applyWorktree({ ...options, ...request(), branchOid: A })).moved, true);
    assert.equal((await applyWorktree({ ...options, ...request(), baseOid: A })).moved, true);
    result = await undo.perform(base, 'worktrees:apply', [], () => applyWorktree({ ...options, ...request() }));
    assert.equal(result.ok, true, result.message);
    await put(base, 'keep', 'changed after apply\n');
    assert.equal((await undo.inspect(base)).undo, false, 'any later edit stops Undo');
    await g(['reset', '--merge']);
    await g(['add', 'local']); assert.match((await planApply(options)).problem, /staged changes/); await g(['reset']);
    await g(['checkout', '--detach']); assert.match((await planApply(options)).problem, /nothing to apply to/); await g(['checkout', 'main']);
    const same = path.join(root, 'apply-same'); await g(['worktree', 'add', '--force', same, 'main']);
    assert.match((await planApply({ ...options, folder: same })).problem, /on main itself/);
    await g(['worktree', 'remove', same]);
    await put(base, 'shared', 'base now\n'); await g(['add', 'shared']); await g(['commit', '-m', 'base conflicts']);
    plan = await planApply(options);
    result = await applyWorktree({ ...options, ...request() });
    assert.equal(result.ok, false); assert.deepEqual(result.conflicts, ['shared']); assert.match(result.message, /Nothing changed/);
    assert.equal(await g(['diff', '--cached']), ''); assert.equal(await readFile(path.join(base, 'shared'), 'utf8'), 'base now\n');
    assert.equal(await readFile(path.join(base, 'keep'), 'utf8'), 'changed after apply\n');
    // A Git refusal due to a local tracked edit also rolls back without losing that edit.
    await put(base, 'shared', 'base local edit\n'); plan = await planApply(options);
    result = await applyWorktree({ ...options, ...request() }); assert.equal(result.ok, false); assert.match(result.message, /Nothing changed/);
    assert.equal(await readFile(path.join(base, 'shared'), 'utf8'), 'base local edit\n');
    await g(['restore', 'shared']);
    const clash = await runGit({ cwd: base, log, argv: ['merge', 'agent/apply'] });
    // The agent commit itself does not touch shared: make a real conflicting commit on its branch.
    if (clash.code === 0) {
      await g(['reset', '--merge', 'HEAD~1']);
      await g(['add', 'shared'], agent); await g(['commit', '-m', 'conflicting shared'], agent);
      const merge = await runGit({ cwd: base, log, argv: ['merge', 'agent/apply'] }); assert.notEqual(merge.code, 0);
    }
    assert.match((await planApply(options)).problem, /middle of an operation/);
    await rm(path.join(base, '.git', 'MERGE_HEAD'));
    assert.match((await planApply(options)).problem, /unresolved conflicts/);
    await g(['reset', '--merge']);
    await g(['commit', '--allow-empty', '-m', 'before unlock']);
    // Record a real commit as the earlier chain. Unlock must end it even though captureState omits worktree locks.
    await undo.perform(base, 'worktree:commit', [], async () => { await g(['commit', '--allow-empty', '-m', 'undoable']); return { ok: true }; });
    assert.equal((await undo.inspect(base)).undo, true);
    await g(['worktree', 'lock', '--reason', 'portable disk', agent]);
    assert.equal((await undo.perform(base, 'worktrees:unlock', [], () => unlockWorktree(options))).ok, true);
    assert.match((await undo.inspect(base)).undoReason, /Unlocking.*ends/);
    assert.equal((await loadWorktreeBoard({ cwd: base, log })).worktrees.find(entry => entry.path === agent).locked, null);
    await assert.rejects(unlockWorktree({ ...options, folder: base }), TypeError);
    await assert.rejects(planApply({ ...options, folder: '/not-a-worktree' }), TypeError);
    const dotgit = await readFile(path.join(agent, '.git'));
    await writeFile(path.join(agent, '.git'), `gitdir: ${path.join(root, 'unrelated')}\n`);
    await assert.rejects(planApply(options), /does not lead/);
    await assert.rejects(unlockWorktree(options), /does not lead/);
    await writeFile(path.join(agent, '.git'), dotgit);
  }
} finally { await rm(root, { recursive: true, force: true }); }

console.log('Worktree board checks passed: words and commands, agent folder and its exclude rule, board counts and divergence, review since the fork point, squash and apply with Undo, staged commits + uncommitted + untracked, byte-preserved source, plan refusals and moved, conflict and hook roll back, unlock chain barrier, MCP worktree resolution and a forged .git file, two worktrees compared, connected agents, finish, a fresh worktree is not merged, squash and rebase merges done on a forge.');

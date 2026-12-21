// How many tokens an agent spends on the same question, asked through git in
// a shell and through 🌱 Twig's MCP tools. Not a check: it measures, prints a
// table and writes artifacts/mcp-tokens/ (every answer, as the agent got it,
// plus results.json), so a number on the site can be traced to its text.
//
//   node scripts/mcp-tokens.mjs            bytes only, no network
//   node scripts/mcp-tokens.mjs --o200k    local tokens in artifacts/mcp-tokens-o200k/
//   node scripts/mcp-tokens.mjs --count    + exact tokens: each text is sent to
//                                          Claude through `claude -p` and the
//                                          difference in input tokens against
//                                          an empty prompt is its size
//   --only=changes | --only=search         one of the two sets below
//   --o200k --only=sessions                replay the multi-step edits alone
//   --twig-only                            reproducible with just this repository
//
// Scenarios are real changes from this repository's own history: the parent
// commit is checked out in a throwaway clone and the change is put back as
// uncommitted work (modified files unstaged, new files untracked) — the state
// an agent finds when it is asked to commit it.
//
// Compare full and compact Git commands on the same revisions. Keep a
// commits-only question separate from one asking for the matching code.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CommandLog } from '../main/command-log.js';
import { CWD_META, INSTRUCTIONS, PROFILE_META, TOOLS } from '../main/mcp/protocol.mjs';
import { measureSessions } from './mcp-sessions.mjs';
import { shellWord } from '../main/mcp/file-patches.js';
import { createToolContext } from '../main/mcp/context.js';
import { createMcpSession } from '../main/mcp/session.js';
import { bindTools } from '../main/mcp/tools/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const COUNT = process.argv.includes('--count');
const LOCAL = process.argv.includes('--o200k');
const TWIG_ONLY = process.argv.includes('--twig-only');
if (COUNT && LOCAL) throw new Error('Choose either --count (Claude) or --o200k (local).');
const OUT = path.join(ROOT, 'artifacts', LOCAL ? 'mcp-tokens-o200k' : 'mcp-tokens');
const MODEL = 'claude-opus-5-5';
const ONLY = process.argv.find(arg => arg.startsWith('--only='))?.slice(7) ?? null;
if (ONLY !== null && !['changes', 'search', 'sessions'].includes(ONLY)) throw new Error('Unknown benchmark set.');
if (ONLY === 'sessions' && !LOCAL) throw new Error('Sessions require --o200k.');
const GARDEN = path.join(os.homedir(), 'projects/garden');

const SCENARIOS = [
  { id: 'small', commit: 'fdfdeb6', folder: 'main', label: 'Bug fix: 4 files, +80 −2' },
  { id: 'medium', commit: '5bb7b12', folder: 'renderer', label: 'Feature: 7 files, +154 −7' },
  { id: 'large', commit: '672a8b8', folder: 'main/mcp', label: 'Large feature: 28 files, +1048 −44' },
  // A new dependency: the same kind of change, with package-lock.json in it.
  // From another project of ours (a TypeScript game); skipped where it is absent.
  { id: 'dependency', repo: GARDEN, commit: 'dde8126', label: 'Feature + dependency: 14 files, +726 −41, 131 of them in package-lock.json' }
];

const SEARCHES = [
  {
    id: 'twig', commit: 'c61ac19', label: '🌱 Twig, 74 commits',
    queries: ['plainFs', 'readPreviousTag', 'validateRevision', 'undo.perform'],
    blames: [['main/mcp/tools/history.js', 90, 144], ['renderer/src/features/graph/HistoryWorkspace.jsx', 400, 460], ['main/git/history.js', null, null]]
  },
  { id: 'garden', repo: GARDEN, commit: '1e5b2ff', label: 'Ghost Garden, 107 commits', queries: ['requestAnimationFrame'], blames: [] }
];

const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, GIT_PAGER: 'cat', LC_ALL: 'C' } });

/** One shell call as the agent sees it: the command it wrote and what came back. */
const shell = (cwd, command, args) => ({ call: `Bash: ${command}`, text: git(cwd, args) });
const cat = (cwd, file) => ({ call: `Bash: cat -- ${shellWord(file)}`, text: execFileSync('cat', ['--', file], { cwd, encoding: 'utf8' }) });
const shortFormat = '%h %as %an %s';

const tmp = await mkdtemp(path.join(os.tmpdir(), 'twig-tokens-'));
const log = new CommandLog(tmp);
await log.load();
const repos = [];
const ctx = createToolContext({ repositories: { snapshot: () => ({ repositories: repos }) }, journal: log, getActiveId: () => repos[0]?.id ?? null, getUiContext: () => null });
let session = null;
let rpc = 1;
/** A session whose agent was started in `cwd`, as the stdio bridge reports it — so answers carry no `repository:` note. */
async function openSession(cwd, profile = 'full') {
  session?.close();
  session = createMcpSession({ version: 'measure', tools: bindTools(ctx) });
  await session.handle({ jsonrpc: '2.0', id: rpc++, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, _meta: { [CWD_META]: cwd, [PROFILE_META]: profile } } });
  return (await session.handle({ jsonrpc: '2.0', id: rpc++, method: 'tools/list' })).result.tools;
}
async function mcp(name, args = {}) {
  const response = await session.handle({ jsonrpc: '2.0', id: rpc++, method: 'tools/call', params: { name, arguments: args } });
  if (!response.result || response.result.isError) throw new Error(`${name}: ${JSON.stringify(response)}`);
  return { call: `mcp__twig__${name} ${JSON.stringify(args)}`, text: response.result.content[0].text };
}

async function search(query, diffs = true) {
  const calls = [];
  let cursor;
  do {
    const answer = await mcp('search_history', { query, ...(!diffs && { diffs }), ...(cursor && { cursor }) });
    calls.push(answer);
    cursor = /… more: search_history with cursor "(\d+)"\n$/.exec(answer.text)?.[1];
  } while (cursor);
  return calls;
}

// The same ranges and commit subjects as get_blame, in two shell calls.
function groupedBlame(cwd, range, file) {
  const argv = ['blame', '--porcelain', ...range, '--', file];
  const awk = '/^[0-9a-f]+ [0-9]/ && NF==4{print $3"-"$3+$4-1,substr($1,1,12)}';
  const text = execFileSync('awk', [awk], { input: git(cwd, argv), encoding: 'utf8' });
  const hashes = [...new Set(text.trimEnd().split('\n').filter(Boolean).map(line => line.split(' ')[1]))];
  const calls = [{ call: `Bash: git ${argv.join(' ')} | awk '${awk}'`, text }];
  if (hashes.length) calls.push(shell(cwd, `git show -s --abbrev=12 --format='${shortFormat}' ${hashes.join(' ')}`,
    ['show', '-s', '--abbrev=12', `--format=${shortFormat}`, ...hashes]));
  return calls;
}

/** What `grep -E -C<context> <pattern>` prints: matching lines with context, groups split by `--`. */
function grepContext(text, pattern, context = 3) {
  const lines = text.split('\n');
  if (lines.at(-1) === '') lines.pop();
  const keep = new Set();
  lines.forEach((line, index) => { if (pattern.test(line)) for (let i = Math.max(0, index - context); i <= Math.min(lines.length - 1, index + context); i++) keep.add(i); });
  const out = [];
  let last = -2;
  for (const index of [...keep].sort((a, b) => a - b)) {
    if (out.length && index !== last + 1) out.push('--');
    out.push(lines[index]);
    last = index;
  }
  return out.length ? `${out.join('\n')}\n` : '';
}

/** A clone of `source` checked out at `commit`, connected as the only repository, with a session started in it. */
async function checkout(id, source, commit) {
  const cwd = path.join(tmp, id);
  execFileSync('git', ['clone', '--quiet', '--no-hardlinks', source, cwd]);
  git(cwd, ['checkout', '--quiet', '--detach', commit]);
  repos.splice(0, repos.length, { id: cwd, name: id, path: cwd, available: true });
  await openSession(cwd);
  return cwd;
}

/** The path of a `## M +2 -1 path` file line (the new name of a rename), or null. */
function filePath(line) {
  const match = line.match(/^## \S (?:bin|\+\d+ -\d+) (.+)$/);
  if (!match) return null;
  const name = match[1].includes(' -> ') ? match[1].split(' -> ').pop() : match[1];
  return name.startsWith('"') ? JSON.parse(name) : name;
}

/** A command as a POSIX shell splits it — enough for the ones 🌱 Twig prints: bare words and single quotes. */
function shellWords(command) {
  const words = [];
  let word = null;
  for (let i = 0; i < command.length; i++) {
    const char = command[i];
    if (char === ' ') { if (word !== null) words.push(word); word = null; continue; }
    word ??= '';
    if (char === "'") { const end = command.indexOf("'", i + 1); word += command.slice(i + 1, end); i = end; }
    else if (char === '\\') word += command[++i];
    else word += char;
  }
  if (word !== null) words.push(word);
  return words;
}

/**
 * What an answer left out — a file that "did not fit", is too long, renamed
 * with edits or changed type — read the way the answer says: the git command
 * it prints, or the file itself when it is new. So the agent ends up knowing
 * as much as from the git output it is compared with.
 */
function readRest(cwd, text) {
  const calls = [];
  let file = null;
  for (const line of text.split('\n')) {
    file = filePath(line) ?? file;
    // A complete comparison includes generated files and lock files on both sides.
    const note = /^\((?:did not fit|lock or generated file|over \d+|\d+ bytes|type changed|renamed with edits)[^:]*: (.+)\)$/.exec(line);
    const all = /^Did not fit, all in one call: (.+)$/.exec(line);
    if (all) calls.push(shell(cwd, all[1], shellWords(all[1]).slice(1)));
    if (!note || !file) continue;
    if (note[1] === 'read the file itself') calls.push(cat(cwd, file));
    else calls.push(shell(cwd, note[1], shellWords(note[1]).slice(1)));
  }
  return calls;
}

const results = [];
const searches = [];
try {
  for (const scenario of ONLY && ONLY !== 'changes' ? [] : SCENARIOS) {
    if (TWIG_ONLY && scenario.repo) continue;
    const cwd = path.join(tmp, scenario.id);
    const source = scenario.repo ?? ROOT;
    if (!existsSync(path.join(source, '.git'))) { console.log(`${scenario.id}: ${source} is not here, skipped`); continue; }
    execFileSync('git', ['clone', '--quiet', '--no-hardlinks', source, cwd]);
    const full = git(cwd, ['rev-parse', scenario.commit]).trim();
    git(cwd, ['checkout', '--quiet', '--detach', `${full}^`]);
    git(cwd, ['switch', '--quiet', '-c', 'work']);
    // The change as uncommitted work: the index stays at the parent, the
    // working tree becomes the commit — modified files unstaged, new files untracked.
    git(cwd, ['restore', '--source', full, '--worktree', '--', '.']);
    repos.splice(0, repos.length, { id: cwd, name: scenario.id, path: cwd, available: true });
    await openSession(cwd);
    const untracked = git(cwd, ['ls-files', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean);
    const newFiles = untracked.map(file => cat(cwd, file));
    const shortStatus = shell(cwd, 'git status -sb -uall', ['status', '-sb', '-uall']);
    const history = shell(cwd, 'git log --oneline -10', ['log', '--oneline', '-10']);
    const changes = await mcp('list_changes', { diffs: true });
    const patches = [changes, ...readRest(cwd, changes.text)];

    const tasks = [
      {
        id: 'summary', title: 'What changed?',
        git: [shell(cwd, 'git status', ['status']), shell(cwd, 'git diff --stat', ['diff', '--stat'])],
        compact: [{ call: `${shortStatus.call} && git diff --numstat`, text: shortStatus.text + git(cwd, ['diff', '--numstat']) }],
        twig: [await mcp('list_changes')]
      },
      {
        // What the commit-push skill reads before it writes a message (git
        // status, diff --stat, diff, log --oneline -10). git diff leaves out new
        // files, so the agent also reads each of them — with cat, the cheapest way.
        id: 'commit', title: 'Read everything to write the commit message',
        git: [
          shell(cwd, 'git status', ['status']),
          shell(cwd, 'git diff --stat', ['diff', '--stat']),
          shell(cwd, 'git diff', ['diff']),
          history, ...newFiles
        ],
        compact: [shortStatus, shell(cwd, 'git diff --no-prefix', ['diff', '--no-prefix']), history, ...newFiles],
        // 🌱 Twig has no history tool: git log --oneline is as small as a list of commits gets.
        twig: [...patches, history]
      }
    ];

    // Read the original hash so the committer, timestamps and object ID are reproducible.
    const { commit, folder } = scenario;
    tasks.push({
      id: 'explain', title: 'Explain a commit',
      git: [shell(cwd, `git show ${commit}`, ['show', commit])],
      compact: [shell(cwd, `git show --no-prefix ${commit}`, ['show', '--no-prefix', commit])],
      twig: [await mcp('get_commit', { hash: commit })]
    });
    tasks[2].twig.push(...readRest(cwd, tasks[2].twig[0].text));
    if (folder) {
      const selected = await mcp('list_changes', { diffs: true, paths: [folder] });
      const added = untracked.filter(file => file.startsWith(`${folder}/`)).map(file => cat(cwd, file));
      tasks.push({
        id: 'selected', title: `Read only changes under ${folder}/`,
        git: [shell(cwd, `git diff -- ${folder}`, ['diff', '--', folder]), ...added],
        compact: [shell(cwd, `git diff --no-prefix -- ${folder}`, ['diff', '--no-prefix', '--', folder]), ...added],
        twig: [selected, ...readRest(cwd, selected.text)],
        // Only compare file scope here. The commit task also reads ten log subjects.
        ...(LOCAL && { wholeTree: patches })
      });
    }
    results.push({ ...scenario, repo: undefined, tasks });
  }

  for (const scenario of ONLY && ONLY !== 'search' ? [] : SEARCHES) {
    if (TWIG_ONLY && scenario.repo) continue;
    const source = scenario.repo ?? ROOT;
    if (!existsSync(path.join(source, '.git'))) { console.log(`${scenario.id}: ${source} is not here, skipped`); continue; }
    const cwd = await checkout(`search-${scenario.id}`, source, scenario.commit);
    const tasks = [];
    for (const query of scenario.queries) {
      const patch = git(cwd, ['log', `-S${query}`, '-p']);
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = `^(commit |diff --git )|${escaped}`;
      const focused = `^([0-9a-f]{7,} [0-9]{4}-|diff --git )|^[+-].*${escaped}`;
      const compactLog = `git log -S'${query}' --format='${shortFormat}'`;
      const args = ['log', `-S${query}`, `--format=${shortFormat}`];
      const headers = shell(cwd, compactLog, args);
      const expected = headers.text.trim().split('\n').filter(Boolean).map(line => line.slice(0, 7)).sort();
      const commits = expected.length;
      const summary = await search(query, false);
      const matches = await search(query);
      for (const calls of [summary, matches]) {
        const hashes = calls.flatMap(call => [...call.text.matchAll(/^([0-9a-f]{12}) \d{4}-/gm)].map(match => match[1].slice(0, 7)));
        if (hashes.sort().join() !== expected.join()) throw new Error(`Inconsistent search for ${query}`);
      }
      tasks.push({
        id: `search-${query}`, title: `When was ${query} added or removed?`, commits,
        git: [{ call: `Bash: git log -S'${query}' -p`, text: patch }],
        grep: [{ call: `Bash: git log -S'${query}' -p | grep -E -C3 '${pattern}'`, text: grepContext(patch, new RegExp(pattern)) }],
        compact: [{ call: `Bash: ${compactLog} -p | grep -E -C3 '${focused}'`, text: grepContext(git(cwd, [...args, '-p']), new RegExp(focused)) }],
        twig: matches
      }, {
        id: `commits-${query}`, title: `Which commits added or removed ${query}?`, commits,
        git: [shell(cwd, `git log -S'${query}'`, ['log', `-S${query}`])],
        compact: [headers], twig: summary
      });
    }
    for (const [file, start, end] of scenario.blames) {
      const range = start === null ? [] : ['-L', `${start},${end}`];
      const blame = git(cwd, ['blame', ...range, '--', file]);
      // Why: one `git log -1` per commit the blame names (a boundary ^hash is still a commit).
      const hashes = [...new Set(blame.split('\n').filter(Boolean).map(line => line.split(' ')[0].replace(/^\^/, '')))];
      tasks.push({
        id: `blame-${path.basename(file)}${start === null ? '' : `-${start}-${end}`}`,
        title: `Who changed ${file}${start === null ? '' : ` lines ${start}–${end}`} and why?`,
        commits: hashes.length,
        git: [shell(cwd, `git blame ${range.join(' ')}${range.length ? ' ' : ''}-- ${file}`, ['blame', ...range, '--', file]),
          ...hashes.map(hash => shell(cwd, `git log -1 ${hash}`, ['log', '-1', hash]))],
        compact: groupedBlame(cwd, range, file),
        twig: [await mcp('get_blame', { path: file, ...(start === null ? {} : { startLine: start, endLine: end }) })]
      });
    }
    searches.push({ ...scenario, repo: undefined, tasks });
  }

  const texts = [];
  const measure = (text, attributes = {}) => {
    const entry = { ...attributes, bytes: Buffer.byteLength(text), text };
    texts.push(entry);
    return entry;
  };
  const readTools = TOOLS.filter(tool => tool.annotations.readOnlyHint);
  const tools = measure(JSON.stringify(readTools), { count: readTools.length });
  const catalog = measure(JSON.stringify(TOOLS), { count: TOOLS.length });
  const instructions = measure(INSTRUCTIONS);
  const sides = task => ['git', 'grep', 'compact', 'twig', 'wholeTree'].filter(key => task[key]);
  for (const scenario of [...results, ...searches]) {
    for (const task of scenario.tasks) {
      for (const side of sides(task)) {
        const calls = task[side];
        task[side] = measure(calls.map(c => `${c.call}\n${c.text}`).join('\n'), { calls: calls.map(c => c.call) });
      }
    }
  }

  let sessions;
  if (LOCAL) {
    const { getEncoding } = await import('js-tiktoken');
    const encoding = getEncoding('o200k_base');
    for (const entry of texts) entry.tokens = encoding.encode(entry.text, [], []).length;
    if (!ONLY || ONLY === 'sessions') {
      const { commit } = SCENARIOS.find(item => item.id === 'large');
      sessions = await measureSessions({
        commit, checkout: id => checkout(id, ROOT, commit + '^'), git, shell, cat, openSession, mcp, readRest,
        out: OUT, tokens: text => encoding.encode(text, [], []).length
      });
    }
  }
  if (COUNT) {
    const tokensOf = text => {
      const out = execFileSync('claude', ['-p', '--setting-sources', '', '--system-prompt', 'Reply with the single word OK.', '--tools', '',
        '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence', '--output-format', 'json', '--model', MODEL],
      { input: text, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, cwd: tmp });
      const usage = JSON.parse(out).usage;
      return usage.input_tokens + usage.cache_creation_input_tokens + usage.cache_read_input_tokens;
    };
    const empty = tokensOf('.');
    for (const entry of texts) entry.tokens = tokensOf(entry.text) - empty;
  }

  // Model one client that loads the six read schemas and the shared instructions
  // once. A client may instead load all schemas or defer them until first use.
  const unit = COUNT || LOCAL ? 'tokens' : 'bytes';
  const readStartup = instructions[unit] + tools[unit];
  const fullStartup = instructions[unit] + catalog[unit];
  const strip = entry => Object.fromEntries(Object.entries(entry).filter(([key]) => key !== 'text'));
  const saved = (twig, other) => `${Math.round(100 - (twig / other) * 100)}%`;
  const rows = [];
  await mkdir(OUT, { recursive: true });
  for (const [prefix, scenarios] of [['', results], ['search-', searches]]) {
    if (!scenarios.length) continue;
    const written = new Set();
    for (const scenario of scenarios) {
      for (const task of scenario.tasks) {
        for (const side of sides(task)) {
          const file = `${prefix}${scenario.id}-${task.id}-${side}.txt`;
          await writeFile(path.join(OUT, file), task[side].text);
          written.add(file);
          task[side] = strip(task[side]);
        }
        task.firstWithReadTools = task.twig[unit] + readStartup;
        rows.push({
          scenario: scenario.id, task: task.id, git: task.git[unit],
          ...(task.grep ? { 'git+grep': task.grep[unit] } : {}),
          compact: task.compact[unit], twig: task.twig[unit], first: task.firstWithReadTools,
          ...(task.wholeTree && { wholeTree: task.wholeTree[unit] }),
          saved: saved(task.twig[unit], task.git[unit]), 'vs compact': saved(task.twig[unit], task.compact[unit]),
          calls: [task.git, task.compact, task.twig].map(side => side.calls.length).join(' / ')
        });
      }
    }
    // Only remove stale output from this set. Keep the other set and any unrelated files.
    for (const file of await readdir(OUT)) {
      if (file.startsWith('search-') === Boolean(prefix) && /-(git|grep|compact|twig|wholeTree)\.txt$/.test(file) && !written.has(file)) {
        await rm(path.join(OUT, file));
      }
    }
    const report = {
      measuredAt: new Date().toISOString(), model: COUNT ? MODEL : null, encoding: LOCAL ? 'o200k_base' : null, unit,
      git: git(ROOT, ['--version']).trim(), toolDefinitions: strip(tools),
      startup: { instructions: strip(instructions), allTools: strip(catalog), readStartup, fullStartup },
      scenarios
    };
    await writeFile(path.join(OUT, `${prefix}results.json`), JSON.stringify(report, null, 2));
  }
  await writeFile(path.join(OUT, 'tool-definitions.json'), tools.text);
  await writeFile(path.join(OUT, 'all-tools.json'), catalog.text);
  await writeFile(path.join(OUT, 'instructions.txt'), instructions.text);
  // The site builds from a reviewed copy of the numbers alone. Source text,
  // author names and local checkout paths stay in the ignored artifacts folder.
  if (LOCAL && !ONLY) {
    const snapshot = {
      date: new Date().toISOString().slice(0, 10), git: git(ROOT, ['--version']).trim(), encoding: 'o200k_base',
      revisions: Object.fromEntries([...results, ...searches].map(scenario => [scenario.id, scenario.commit])),
      instructions: instructions.tokens, readTools: tools.tokens, allTools: catalog.tokens,
      sessions,
      rows: rows.map(row => ({ scenario: row.scenario, task: row.task, git: row.git, compact: row.compact,
        twig: row.twig, wholeTree: row.wholeTree, calls: row.calls }))
    };
    await writeFile(path.join(OUT, 'benchmark.json'), JSON.stringify(snapshot, null, 2) + '\n');
  }
  console.table(rows);
  console.log(`${unit}. Calls: git / compact git / Twig. First: Twig + ${readStartup} (${tools.count} read schemas + instructions once).`);
  console.log(`Schemas: ${tools[unit]} read, ${catalog[unit]} all ${catalog.count}. Instructions: ${instructions[unit]}. All at startup: ${fullStartup}.`);
  console.log(`Texts: ${path.relative(ROOT, OUT)}/`);
} finally {
  await rm(tmp, { recursive: true, force: true });
}

// Local-only replay. All writes are deterministic edits in disposable clones.
// The focused Git client knows which file the edit touched. The cached one
// additionally has a copy of its previous contents before each edit.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { applyPatch } from 'diff';
import { INSTRUCTIONS } from '../main/mcp/protocol.mjs';

const protocol = 'main/mcp/protocol.mjs';
const proposal = 'main/mcp/commit-proposal.js';
const handler = 'main/mcp/tools/commit.js';
const edits = [
  [protocol, 'maximum: 20, default: 3', 'maximum: 20, default: 1'],
  [proposal, 'WAIT_MS = 45_000', 'WAIT_MS = 30_000'],
  [handler, 'the person has not answered', 'waiting for confirmation'],
  [proposal, 'PROPOSAL_TTL_MS = 30', 'PROPOSAL_TTL_MS = 15'],
  [protocol, 'maximum: 1000, default: 200', 'maximum: 1000, default: 100'],
  [proposal, 'MESSAGE_LIMIT = 100_000', 'MESSAGE_LIMIT = 80_000'],
  [protocol, 'maximum: 20, default: 1', 'maximum: 20, default: 2'],
  [handler, 'waiting for confirmation', 'the person has not answered'],
  [proposal, 'WAIT_MS = 30_000', 'WAIT_MS = 45_000'],
  [protocol, 'maximum: 1000, default: 100', 'maximum: 1000, default: 200']
];

const snapshot = text => {
  const id = /^snapshot (s\d+)/m.exec(text)?.[1];
  assert.ok(id, 'expected a new worktree snapshot');
  return id;
};
const joined = calls => calls.map(c => `${c.call}\n${c.text}`).join('\n');
const keys = ['git', 'focused', 'cached', 'twig'];

export async function measureSessions({ commit, checkout, git, shell, cat, openSession, mcp, readRest, tokens, out }) {
  const folder = path.join(out, 'sessions');
  await mkdir(folder, { recursive: true });
  const profiles = {};
  const scenarios = [];
  for (const profile of ['changes', 'review']) {
    const cwd = await checkout('session-' + profile);
    git(cwd, ['switch', '--quiet', '-c', 'work']);
    git(cwd, ['restore', '--source', commit, '--worktree', '--', '.']);
    if (profile === 'review') {
      await mkdir(path.join(cwd, 'locales'), { recursive: true });
      for (const [language, value] of [['es', 'Guardar'], ['fr', 'Enregistrer'], ['de', 'Speichern']]) {
        await writeFile(path.join(cwd, 'locales', language + '.json'), JSON.stringify({ Save: value }, null, 2) + '\n');
      }
    }
    for (const name of ['full', 'read', profile]) {
      const tools = await openSession(cwd, name);
      profiles[name] = tokens(JSON.stringify(tools)) + tokens(INSTRUCTIONS);
    }
    const steps = [];
    const trace = [];
    const request = (...args) => shell(cwd, 'git ' + args.join(' '), args);
    const untracked = git(cwd, ['ls-files', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean);
    const all = () => [request('diff', '--no-prefix', '-U1'), ...untracked.map(file => cat(cwd, file))];
    const summary = () => [{
      call: 'Bash: git status -sb -uall && git diff --numstat',
      text: git(cwd, ['status', '-sb', '-uall']) + git(cwd, ['diff', '--numstat'])
    }];
    const step = (task, twig, full, focused = full, cached = focused) => {
      const runs = { git: full, focused, cached, twig };
      const costs = Object.fromEntries(keys.map(key => [key, tokens(joined(runs[key]))]));
      steps.push({ task, ...costs, calls: keys.map(key => runs[key].length) });
      trace.push({ task, runs });
    };
    let since;
    if (profile === 'changes') {
      const first = await mcp('list_changes', { diffs: true, snapshot: true, contextLines: 1 });
      since = snapshot(first.text);
      step('initial-diffs', [first, ...readRest(cwd, first.text)], all());
    } else {
      const history = await mcp('get_commit', { hash: commit, outline: true });
      step('commit-outline', [history], [request('show', '--numstat', '--oneline', commit)]);
      const number = /main\/mcp\/commit-proposal\.js\n +#(\d+) /.exec(history.text)[1];
      const first = await mcp('get_commit', { hash: commit, hunks: snapshot(history.text) + ':' + number });
      const source = request('show', commit + ':' + proposal);
      const lines = source.text.split('\n').slice(0, 50);
      assert.ok(lines.every(line => first.text.includes('+' + line + '\n')));
      step('commit-hunk', [first], [source], [{ call: source.call + ' | head -n 50', text: lines.join('\n') + '\n' }]);
      const overview = await mcp('list_changes', { outline: true, contextLines: 1 });
      since = snapshot(overview.text);
      assert.match(overview.text, /translation keys .*×3/);
      step('worktree-outline', [overview], summary());
      const ref = /#(\d+) locales\/es\.json/.exec(overview.text)[1];
      const translation = await mcp('list_changes', { hunks: since + ':' + ref });
      assert.match(translation.text, /Guardar/);
      step('translation-hunk', [translation], [cat(cwd, 'locales/es.json')]);
      const newFile = /main\/mcp\/tools\/commit\.js\n +#(\d+) /.exec(overview.text)[1];
      step('worktree-hunk', [await mcp('list_changes', { hunks: since + ':' + newFile })], [cat(cwd, handler)]);
    }

    for (const [file, old, replacement] of edits.slice(0, profile === 'changes' ? 10 : 6)) {
      const target = path.join(cwd, file);
      const before = await readFile(target, 'utf8');
      const after = before.replace(old, replacement);
      assert.notEqual(before, after);
      await writeFile(path.join(cwd, '..', 'previous'), before);
      await writeFile(target, after);
      const delta = await mcp('list_changes', { since, contextLines: 1 });
      since = snapshot(delta.text);
      assert.equal(delta.text.match(/^## /gm)?.length, 1);
      assert.ok(delta.text.includes(' ' + file + '\n'));
      const patch = delta.text.slice(delta.text.indexOf('@@ '));
      assert.equal(applyPatch(before, patch), after, 'the delta must recover the exact edited file');
      const focused = untracked.includes(file) ? cat(cwd, file) : request('diff', '--no-prefix', '-U1', '--', file);
      const args = ['diff', '--no-index', '--no-prefix', '-U1', '--', '../previous', file];
      const comparison = spawnSync('git', args, { cwd, encoding: 'utf8' });
      assert.equal(comparison.status, 1, comparison.stderr);
      assert.equal(applyPatch(before, comparison.stdout), after);
      step('edit-' + path.basename(file), [delta], all(), [focused], [
        { call: 'Bash: git ' + args.join(' '), text: comparison.stdout }
      ]);
    }
    step('final-status', [await mcp('list_changes')], summary());
    assert.equal(steps.length, 12);
    const totals = Object.fromEntries(keys.map(key => [key, steps.reduce((sum, row) => sum + row[key], 0)]));
    totals.twig += profiles[profile];
    scenarios.push({ profile, steps, totals });
    await writeFile(path.join(folder, profile + '.json'), JSON.stringify(trace, null, 2));
    console.log('12 steps (Twig includes profile)', profile, totals);
  }
  const report = { commit, profiles, scenarios };
  await writeFile(path.join(folder, 'sessions.json'), JSON.stringify(report, null, 2) + '\n');
  return report;
}

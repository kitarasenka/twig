import assert from 'node:assert/strict';
import { applyPatch } from 'diff';
import { parseFilePatchV1 } from '../../main/git/diff-parser.js';
import { incrementalPatch } from '../../main/mcp/incremental.js';
import { toolsForProfile } from '../../main/mcp/protocol.mjs';
import { createSnapshots } from '../../main/mcp/snapshots.js';

const snapshot = answer => {
  const id = /^snapshot (s\d+)/m.exec(answer)?.[1];
  assert.ok(id, String(answer).slice(0, 300));
  return id;
};

export async function checkReview({ repository, call, sessionIn, other }) {
  assert.deepEqual(toolsForProfile('changes').map(t => t.name), ['list_changes']);
  assert.equal(toolsForProfile('read').length, 6);
  assert.equal(toolsForProfile('invalid'), null);
  const cache = createSnapshots();
  assert.throws(() => cache.save({}, ['x'.repeat(2100000)]), { code: 'OUTPUT_TOO_LARGE' });

  const { cwd, git, write, commit } = await repository('review');
  const first = await commit('base', {
    'api.js': 'export function original() {}\n', 'a.js': 'return oldName(x)\n', 'b.js': 'oldName(10)\n',
    'locales/es.json': '{\n  "Open": "A"\n}\n', 'locales/fr.json': '{\n  "Open": "B"\n}\n'
  });
  await write('a.js', 'return newName(x)\n');
  await write('b.js', 'newName(10)\n');
  await write('locales/es.json', '{\n  "Open": "Abrir"\n}\n');
  await write('locales/fr.json', '{\n  "Open": "Ouvrir"\n}\n');
  const api = 'import { start } from "./tool.js"\nexport class Reader {}\nexport function load() {}\n';
  await write('api.js', api);
  const scratch = Array.from({ length: 62 }, (_, i) => `row ${i}`).join('\n');
  await write('new.txt', scratch);
  const session = await sessionIn(cwd);
  const changes = args => call('list_changes', args, session);
  const show = args => call('get_commit', { hash: 'HEAD', ...args }, session);
  const error = async (answer, code = 'INVALID_ARGUMENT') => assert.equal((await answer).error?.code, code);
  const index = await git('ls-files', '--stage');
  const overview = await changes({ outline: true });
  const id = snapshot(overview);
  assert.match(overview, /rename oldName → newName ×2/);
  assert.match(overview, /translation keys "Open" ×2/);
  assert.match(overview, /import .*export class Reader.*export function load/);
  assert.doesNotMatch(overview, /Abrir|Ouvrir|row 15/);
  const locale = /#(\d+) locales\/es\.json/.exec(overview)[1];
  const slice = /new\.txt\n +#\d+ \+1\n +#(\d+) \+51/.exec(overview)[1];
  const read = await changes({ hunks: `${id}:${locale},${slice}` });
  assert.match(read, /Abrir/);
  assert.match(read, /@@ -0,0 \+51,12 @@/);
  assert.match(read, /row 61\n\\ No newline/);
  assert.doesNotMatch(read, /Ouvrir|row 49/);
  for (const range of ['0', '999', '2-1', '1,', '1-999999999', '-1']) await error(changes({ hunks: id + ':' + range }));
  await error(changes({ paths: ['api.js'], hunks: id + ':1' }));
  await error(changes({ since: id, outline: true }));
  await error(changes({ since: id, limit: 1 }));
  await error(changes({ since: id, paths: ['api.js'] }));
  await error(changes({ since: id, repository: other }), 'SNAPSHOT_EXPIRED');
  await error(call('list_changes', { hunks: id + ':1' }, await sessionIn(cwd)), 'SNAPSHOT_EXPIRED');
  await error(show({ hunks: id + ':1' }), 'SNAPSHOT_EXPIRED');
  assert.match(await changes({ since: id }), /no changes since snapshot/);
  await write('new.txt', scratch.replace('row 61', 'edited'));
  await write('api.js', api.replace('load', 'read'));
  const delta = await changes({ since: id, contextLines: 0 });
  assert.match(delta, /unstaged delta M \+1 -1 api.js/);
  assert.match(delta, /@@ -3 \+3 @@\n-export function load\(\) {}\n\+export function read/);
  assert.match(delta, /@@ -62 \+62 @@\n-row 61\n\\ No newline.*\n\+edited/);
  assert.doesNotMatch(delta, /locales|row 8|Reader/);
  assert.equal(await changes({ hunks: `${id}:${locale},${slice}` }), read, 'numbered hunks are frozen');
  assert.equal(await git('ls-files', '--stage'), index, 'no index changes from reads');
  await write('api.js', 'export function original() {}\n');
  const cleared = await changes({ since: snapshot(delta) });
  assert.match(cleared, /cleared unstaged api.js/);
  await git('add', 'a.js');
  const staged = await changes({ since: snapshot(cleared) });
  assert.match(staged, /cleared unstaged a\.js/);
  assert.match(staged, /staged current M .*a\.js/);
  await error(changes({ since: id }), 'SNAPSHOT_EXPIRED');
  await write('a.js', 'return another(x)\n');
  const both = await changes({ snapshot: true, diffs: true, paths: ['a.js'] });
  assert.match(both, /staged:[\s\S]+unstaged:/);
  await git('add', 'a.js');
  const moved = await changes({ since: snapshot(both), paths: ['a.js'] });
  assert.match(moved, /staged delta M/);
  assert.match(moved, /cleared unstaged a\.js/);
  await commit('apply', {});
  await error(changes({ since: snapshot(staged) }), 'SNAPSHOT_EXPIRED');
  const overviewCommit = await show({ outline: true, paths: ['locales'] });
  assert.match(overviewCommit, /translation keys "Open" ×2/);
  const hunks = snapshot(overviewCommit) + ':1-2';
  assert.match(await show({ hunks }), /Abrir[\s\S]*Ouvrir/);
  await error(show({ hash: first, hunks }), 'SNAPSHOT_EXPIRED');

  // Compare old and new after-images with a shared base. Each generated
  // delta must apply to the first version and recover the second verbatim.
  const base = Array.from({ length: 70 }, (_, i) => `line ${i}\n`).join('');
  await commit('windows', { 'rows.txt': base });
  const versions = [
    base, '', base.slice(0, -1), 'first\n' + base + 'last\n',
    base.replace('line 1\n', '').replace('line 55', 'fifty\nfive'),
    base.replace('line 28', 'edited').replace('line 52', 'nearby'),
    base.replace('line 28', 'two\nlines').replace('line 69\n', 'no newline')
  ];
  const variants = [];
  for (const version of versions) {
    await write('rows.txt', version);
    for (const context of [0, 3]) {
      const patch = parseFilePatchV1(await git('diff', '-U' + context, '--', 'rows.txt'));
      variants.push({ version, hunks: patch.hunks });
    }
  }
  for (const a of variants) for (const b of variants) {
    const delta = incrementalPatch(a.hunks, b.hunks, 1);
    assert.ok(delta);
    assert.equal(delta.text ? applyPatch(a.version, delta.text) : a.version, b.version, delta.text);
  }
}

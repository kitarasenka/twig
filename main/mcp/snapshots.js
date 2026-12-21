import { randomInt } from 'node:crypto';
import { McpError } from './errors.js';
import { changesSince } from './incremental.js';
import { numbered, outline } from './outline.js';
import { patchBudget } from './file-patches.js';
import { fileLine, hunkPatch, repositoryPreamble } from './serialize.js';

const LIMIT = 2 * 1024 * 1024;
const invalid = message => new McpError('INVALID_ARGUMENT', message);
const tooLarge = () => new McpError('OUTPUT_TOO_LARGE', 'Snapshot exceeds the memory limit. Narrow paths or reduce contextLines.');
const expired = () => new McpError('SNAPSHOT_EXPIRED', 'Snapshot unavailable for this repository, revision or connection. Request a fresh snapshot.');

// One bounded cache per connection. Store only parsed Git hunks and file
// metadata. Never put a repository's snapshots in shared process state.
export function createSnapshots() {
  const entries = new Map();
  let bytes = 0;
  return {
    save(scope, files) {
      let id;
      do { id = 's' + randomInt(100000000000, 1000000000000); } while (entries.has(id));
      const data = JSON.stringify({ scope, files });
      const size = Buffer.byteLength(data);
      if (size > LIMIT) throw tooLarge();
      while (entries.size >= 4 || bytes + size > LIMIT) {
        const oldest = entries.keys().next().value;
        bytes -= entries.get(oldest).size;
        entries.delete(oldest);
      }
      entries.set(id, { data, size });
      bytes += size;
      return id;
    },
    read(id, repo, commit) {
      const entry = entries.get(id);
      if (!entry) throw expired();
      const saved = JSON.parse(entry.data);
      if (saved.scope.path !== repo.path || saved.scope.repo !== repo.id || saved.scope.commit !== commit) throw expired();
      return saved;
    },
    clear() { entries.clear(); bytes = 0; }
  };
}

const capture = args => Boolean(args.snapshot || args.outline || args.since !== undefined);

export function reviewScope(ctx, args, repo, { commit = null, branch = null, complete }) {
  if (!capture(args)) return null;
  if (args.cursor !== undefined || !complete) throw invalid('Snapshots require a complete selection. Narrow paths or raise limit.');
  if (args.since !== undefined && args.outline) throw invalid('Use since for incremental patches or outline for a new overview.');
  const filters = JSON.stringify([args.paths, args.excludePaths].map(paths => paths ? [...new Set(paths)].sort() : []));
  const scope = { path: repo.path, repo: repo.id, commit, head: branch?.oid, branch: branch?.name, filters };
  let previous = null;
  if (args.since !== undefined) {
    const saved = ctx.snapshots.read(args.since, repo, commit);
    if (saved.scope.head !== scope.head || saved.scope.branch !== scope.branch) throw expired();
    if (saved.scope.filters !== filters) throw invalid('Use the same paths and excludePaths as the snapshot.');
    previous = saved.files;
  }
  return { scope, previous };
}

export function saveReview(ctx, args, review, page, head) {
  const budget = patchBudget(args.maxBytes, head, page);
  const files = page.map(file => {
    const { path, originalPath, letter, side, insertions, deletions, binary, patch } = file;
    return { path, originalPath, letter, side, insertions, deletions, binary,
      mode: patch?.mode, hunks: patch?.hunks ?? [], note: patch?.hunks.length ? null : file.note };
  });
  const id = ctx.snapshots.save(review.scope, files);
  const heading = `snapshot ${id}`;
  if (review.previous) {
    return `${heading} since ${args.since}\n${changesSince(review.previous, files, args.contextLines, args.maxBytes - Buffer.byteLength(head) - 80)}`;
  }
  if (args.outline) {
    return `${heading} · read hunks with "${id}:<numbers>"\n${outline(files, budget)}`.trimEnd();
  }
  return heading;
}

function selection(value, count) {
  const numbers = new Set();
  for (const range of value.split(',')) {
    if (!/^[1-9]\d{0,6}(?:-[1-9]\d{0,6})?$/.test(range)) throw invalid('Expected snapshot:1,3-5 in hunks.');
    const [start, end = start] = range.split('-').map(Number);
    if (start > end || end > count) throw invalid(`No such hunk range. This snapshot has ${count} hunks.`);
    if (end - start >= 100) throw invalid('Select up to 100 hunks.');
    for (let i = start; i <= end; i++) numbers.add(i);
    if (numbers.size > 100) throw invalid('Select up to 100 hunks.');
  }
  return numbers;
}

export function readHunks(ctx, args, repo, commit = null) {
  if (capture(args) || args.paths || args.excludePaths || args.cursor !== undefined) {
    throw invalid('Read hunks separately from filters, snapshots and cursors.');
  }
  const match = /^(s\d+):(.+)$/.exec(args.hunks);
  if (!match) throw invalid('Expected snapshot:1,3-5 in hunks.');
  const { files } = ctx.snapshots.read(match[1], repo, commit);
  const indexed = numbered(files);
  const wanted = selection(match[2], indexed.reduce((n, file) => n + file.hunks.length, 0));
  const lines = [repositoryPreamble(repo) + 'snapshot ' + match[1]];
  for (const file of indexed) {
    const hunks = file.hunks.filter(h => wanted.has(h.index));
    if (!hunks.length) continue;
    lines.push(`## ${file.side ? file.side + ' ' : ''}${fileLine(file)}`, ...hunks.map(h => hunkPatch(h).slice(0, -1)));
  }
  const text = lines.join('\n') + '\n';
  if (Buffer.byteLength(text) > args.maxBytes) throw new McpError('OUTPUT_TOO_LARGE', 'Select fewer hunks or increase maxBytes.');
  return text;
}

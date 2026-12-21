import { structuredPatch } from 'diff';
import { fileLine, hunkHeader, hunkPatch, quotePath } from './serialize.js';

// Two sets of Git hunks with the same base describe two versions of the
// file. Compare just their overlapping windows in base coordinates. This
// never opens a worktree path or saves a copy of a source file on disk.
function windows(previous, current) {
  const spans = [];
  for (const [side, hunks] of [previous, current].entries()) {
    for (const hunk of hunks) {
      const start = hunk.oldStart - (hunk.oldLines ? 1 : 0);
      spans.push({ side, start, end: start + hunk.oldLines, hunk });
    }
  }
  const groups = [];
  for (const span of spans.sort((a, b) => a.start - b.start)) {
    let group = groups.at(-1);
    if (!group || group.end < span.start) {
      group = { start: span.start, end: span.end, parts: [[], []] };
      groups.push(group);
    }
    group.parts[span.side].push(span);
    group.end = Math.max(group.end, span.end);
  }
  return groups;
}

const text = line => line.text + (line.noNewline ? '' : '\n');

function renderWindow({ start, parts }) {
  const base = [];
  for (const { start: offset, hunk } of parts.flat()) {
    let i = offset - start;
    for (const line of hunk.lines) {
      if (line.kind === 'add') continue;
      if (base[i] !== undefined && base[i] !== text(line)) return null;
      base[i++] = text(line);
    }
  }
  return parts.map(spans => {
    const result = [];
    let offset = 0;
    for (const span of spans) {
      result.push(...base.slice(offset, span.start - start));
      for (const line of span.hunk.lines) if (line.kind !== 'delete') result.push(text(line));
      offset = span.end - start;
    }
    return result.concat(base.slice(offset));
  });
}

/** Returns null when a full replacement is safer, including a changed base. */
export function incrementalPatch(previous, current, context) {
  const offsets = [0, 0];
  const result = { text: '', insertions: 0, deletions: 0 };
  for (const group of windows(previous, current)) {
    const versions = renderWindow(group);
    if (!versions) return null;
    const [oldText, newText] = versions.map(lines => lines.join(''));
    if (oldText !== newText) {
      const patch = structuredPatch('a', 'b', oldText, newText, '', '', { context, maxEditLength: 1000, timeout: 50 });
      if (!patch) return null;
      for (const hunk of patch.hunks) {
        // jsdiff uses one-based starts even for empty ranges. Git uses the
        // preceding line for an insertion or deletion without context.
        const oldStart = group.start + offsets[0] + hunk.oldStart - Number(!hunk.oldLines);
        const newStart = group.start + offsets[1] + hunk.newStart - Number(!hunk.newLines);
        result.text += hunkHeader({ ...hunk, oldStart, newStart }) + '\n' + hunk.lines.join('\n') + '\n';
        for (const line of hunk.lines) {
          if (line.startsWith('+')) result.insertions++;
          if (line.startsWith('-')) result.deletions++;
        }
      }
    }
    for (const [side, lines] of versions.entries()) offsets[side] += lines.length - (group.end - group.start);
  }
  return result;
}

const key = file => file.side + '\0' + file.path;
const label = file => `${file.side} ${quotePath(file.path)}`;
const unknown = file => file.binary || file.note || !file.hunks.length;
const unchanged = (a, b) => a && b && !unknown(a) && !unknown(b) && JSON.stringify(a) === JSON.stringify(b);

/** Staged changes are against HEAD, unstaged against the index, new files against empty. */
export function changesSince(previous, current, context, maxBytes) {
  const before = new Map(previous.map(file => [key(file), file]));
  const after = new Map(current.map(file => [key(file), file]));
  const lines = [];
  let remaining = maxBytes;
  for (const file of previous) {
    if (!after.has(key(file))) lines.push(`cleared ${label(file)}`);
  }
  for (const file of current) {
    const prior = before.get(key(file));
    const indexKey = 'staged\0' + file.path;
    const rebased = file.side === 'unstaged' && (before.has(indexKey) || after.has(indexKey))
      && !unchanged(before.get(indexKey), after.get(indexKey));
    if (!rebased && unchanged(prior, file)) continue;
    if (unknown(file)) {
      // A lock file or binary could change while keeping its counts. Never
      // interpret equal stats as proof that its contents have not changed.
      lines.push(`unverified ${file.side} ${fileLine(file)} (${file.note || (file.binary ? 'binary' : 'no text patch')})`);
      continue;
    }
    const comparable = !rebased && prior && !unknown(prior) && prior.letter === file.letter && prior.mode === file.mode;
    const delta = comparable && incrementalPatch(prior.hunks, file.hunks, context);
    if (delta && !delta.text) continue;
    const patch = delta ? delta.text : file.hunks.map(hunkPatch).join('');
    lines.push(`## ${file.side} ${delta ? 'delta' : 'current'} ${fileLine(delta ? { ...file, ...delta } : file)}`);
    const size = Buffer.byteLength(patch);
    if (size <= remaining) {
      remaining -= size;
      lines.push(patch.slice(0, -1));
    } else lines.push('(patch omitted, request this path or a larger maxBytes with the original since)');
  }
  return lines.length ? lines.join('\n') : 'no changes since snapshot';
}

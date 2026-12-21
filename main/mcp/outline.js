import { fileLine, quotePath } from './serialize.js';

// A new source file is normally one hunk. Split pure additions/deletions
// into independently readable slices, preserving their line numbers.
function slices(hunk) {
  if ((hunk.oldLines && hunk.newLines) || hunk.lines.length <= 50) return [hunk];
  const parts = [];
  for (let offset = 0; offset < hunk.lines.length; offset += 50) {
    const lines = hunk.lines.slice(offset, offset + 50);
    parts.push({ ...hunk, lines, ...(hunk.oldLines
      ? { oldStart: hunk.oldStart + offset, oldLines: lines.length }
      : { newStart: hunk.newStart + offset, newLines: lines.length }) });
  }
  return parts;
}

export function numbered(files) {
  let index = 0;
  return files.map(file => ({
    ...file, hunks: file.hunks.flatMap(slices).map(hunk => ({ ...hunk, index: ++index }))
  }));
}

const short = text => text.length > 96 ? text.slice(0, 95) + '…' : text;
const sign = line => line.kind === 'add' ? '+' : '-';

// Summarize actual declaration lines and the enclosing Git heading. No
// language tooling is run in the repository. Unknown syntax keeps its range.
function symbol(text) {
  const source = text.trim().slice(0, 512);
  if (/^(?:import\b|from\s+\S+\s+import\b|export\s*(?:\{|\*))/.test(source)) return short(source);
  const declaration = /^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function\s*\*?|class|interface|type|enum|def|fn|func|struct|const|let|var)\s+[\w$]+/.exec(source);
  if (declaration && (!/^(const|let|var)\b/.test(source) || /=>|=\s*(?:async\s+)?function\b/.test(source))) {
    return short(declaration[0]);
  }
  return null;
}

function describe(hunk) {
  const names = new Set();
  for (const line of hunk.lines) {
    if (line.kind === 'context') continue;
    const name = symbol(line.text);
    if (name) names.add(sign(line) + name);
  }
  const heading = hunk.heading && symbol(hunk.heading);
  const details = [...names].slice(0, 6);
  if (names.size > details.length) details.push(`…${names.size - details.length} more`);
  const at = hunk.newLines ? '+' + hunk.newStart : '-' + hunk.oldStart;
  return [`#${hunk.index} ${at}`, heading && '~' + heading, ...details].filter(Boolean).join(' ');
}

// Only classify a rename if every edited line is completely explained by
// the same identifier substitution. Mixed changes stay individual.
function rename(lines) {
  const removed = lines.filter(line => line.kind === 'delete');
  const added = lines.filter(line => line.kind === 'add');
  if (!removed.length || removed.length !== added.length) return null;
  let change;
  for (let i = 0; i < added.length; i++) {
    const before = removed[i].text.split(/(\b[A-Za-z_]\w*\b)/);
    const after = added[i].text.split(/(\b[A-Za-z_]\w*\b)/);
    if (before.length !== after.length) return null;
    for (let j = 0; j < before.length; j++) {
      if (before[j] === after[j]) continue;
      if (j % 2 === 0) return null;
      const pair = `${before[j]} → ${after[j]}`;
      if (change && pair !== change) return null;
      change = pair;
    }
  }
  return change;
}

function signature(file) {
  if (!file.hunks.length) {
    if (file.letter === 'R' && file.originalPath && file.insertions === 0 && file.deletions === 0) return ['renames', 'renamed files'];
    return null;
  }
  const lines = file.hunks.flatMap(hunk => hunk.lines.filter(line => line.kind !== 'context'));
  if (/(?:^|\/)(?:i18n|locales?|translations?)\/.*\.json$/i.test(file.path)) {
    const properties = lines.filter(line => !/^\s*[{}]\s*$/.test(line.text));
    const keys = properties.map(line => /^\s*("(?:[^"\\]|\\.)*")\s*:/.exec(line.text)?.[1]);
    if (keys.length && keys.every(Boolean)) {
      const edits = keys.map((key, i) => sign(properties[i]) + key).sort();
      return ['locales:' + JSON.stringify(edits), 'translation keys ' + short([...new Set(keys)].join(', '))];
    }
  }
  const pair = rename(lines);
  if (pair) return ['rename:' + pair, 'rename ' + short(pair)];
  return ['same:' + JSON.stringify(lines.map(line => [line.kind, line.text, line.noNewline])), 'same edits'];
}

function ref(file) {
  if (!file.hunks.length) return '';
  const start = file.hunks[0].index;
  return file.hunks.length === 1 ? `#${start} ` : `#${start}-${file.hunks.at(-1).index} `;
}

/** Groups retain each path and its own references. No translation stands in for another on read. */
export function outline(files, budget) {
  const groups = new Map();
  for (const file of numbered(files)) {
    const [key, label] = signature(file) || [];
    const id = key ? file.side + '\0' + key : file;
    if (!groups.has(id)) groups.set(id, { label, side: file.side, members: [] });
    groups.get(id).members.push(file);
  }
  const output = [];
  let omitted = false;
  for (const { label, side, members } of groups.values()) {
    const prefix = side ? side + ' ' : '';
    const grouped = members.length > 1;
    if (grouped) output.push(`${prefix}${label} ×${members.length}`);
    for (const [i, file] of members.entries()) {
      const header = grouped ? `  ${ref(file)}${file.originalPath ? fileLine(file) : quotePath(file.path)}` : prefix + fileLine(file);
      if (grouped && (i || label !== 'same edits')) { output.push(header); continue; }
      const description = file.hunks.map(describe).join('\n  ');
      const bytes = Buffer.byteLength(description);
      if (!description) output.push(header + (file.note ? ` (${file.note})` : ''));
      else if (bytes <= budget) {
        output.push(header, '  ' + description);
        budget -= bytes;
      } else {
        output.push(header + ' ' + ref(file).trim());
        omitted = true;
      }
    }
  }
  if (omitted) output.push('Some symbol labels omitted for space. Read their numbered hunks.');
  return output.join('\n');
}

import { validateFile } from '../git/commit.js';
import { McpError, checked } from './errors.js';

function selectors(values, key) {
  if (!values) return null;
  return new Set(values.map((value, i) => {
    const field = `${key}[${i}]`;
    const file = checked(validateFile, value, field);
    if (/^(?:[A-Za-z]:[\\/]|\\\\)/.test(file)) throw new McpError('INVALID_ARGUMENT', `${field} must be repository-relative`);
    const name = file.split('/').filter(part => part && part !== '.').join('/');
    if (!name) throw new McpError('INVALID_ARGUMENT', `${field} must name a file or folder`);
    return name;
  }));
}

// Match only names Git actually listed. A selector never becomes a Git pathspec.
function matches(set, file) {
  if (!file) return false;
  if (set.has(file)) return true;
  for (let i = file.indexOf('/'); i >= 0; i = file.indexOf('/', i + 1)) {
    if (set.has(file.slice(0, i))) return true;
  }
  return false;
}

/** Filter before paging or reading any patches. Either side of a rename can exclude it. */
export function fileFilter({ paths, excludePaths }) {
  const include = selectors(paths, 'paths');
  const exclude = selectors(excludePaths, 'excludePaths');
  if (!include && !exclude) return null;
  return ({ path, originalPath }) =>
    (!include || matches(include, path) || matches(include, originalPath))
    && !(exclude && (matches(exclude, path) || matches(exclude, originalPath)));
}

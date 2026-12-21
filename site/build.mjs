import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { formatDate, parseChangelog, pickRelease } from '../scripts/changelog.mjs';

const root = new URL('../', import.meta.url);
const source = new URL('./', import.meta.url);
const output = new URL('dist/', source);
const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
// Where the download buttons point. Default: a sibling downloads/ directory next
// to the page (self-hosting). Set TWIG_SITE_DOWNLOAD_BASE to an absolute https
// prefix — e.g. a GitHub Releases URL — when the installers live off-site, which
// is how the GitHub Pages workflow builds the page.
// Release date of pkg.version, formatted once here: the page carries no clock
// and no locale-dependent client code, so the string is baked in.
if (!/^\d{4}-\d{2}-\d{2}$/.test(pkg.releaseDate || '') || Number.isNaN(Date.parse(`${pkg.releaseDate}T00:00:00Z`))) {
  throw new Error(`package.json needs a YYYY-MM-DD releaseDate, got: ${pkg.releaseDate}`);
}
const released = formatDate(pkg.releaseDate);

// Patch notes come from CHANGELOG.md — the same text the GitHub release carries.
// The newest section must be this version, dated the same day, or the page would
// advertise a release that never happened.
const changelog = parseChangelog(await readFile(new URL('CHANGELOG.md', root), 'utf8'));
const current = pickRelease(changelog, pkg.version);
if (current.date !== released) throw new Error(`CHANGELOG.md dates ${pkg.version} as ${current.date}, package.json as ${released}`);
const previous = changelog.filter((entry) => entry.version !== pkg.version).slice(0, 3);
const releaseSection = [
  `<h2 id="whats-new-title">Что нового в ${escape(pkg.version)}</h2>`,
  `<p class="release-date">Выпуск от <time datetime="${escape(pkg.releaseDate)}">${escape(released)}</time></p>`,
  `<ul class="release-notes">${current.notes.map((note) => `<li>${escape(note)}</li>`).join('')}</ul>`,
  previous.length
    ? `<details class="release-history"><summary>Предыдущие выпуски</summary>${previous.map((entry) => `<h3>${escape(entry.version)} <small>${escape(entry.date)}</small></h3><ul class="release-notes">${entry.notes.map((note) => `<li>${escape(note)}</li>`).join('')}</ul>`).join('')}</details>`
    : '',
].join('\n');

const DEFAULT_DOWNLOAD_BASE = 'downloads/';
const rawBase = process.env.TWIG_SITE_DOWNLOAD_BASE?.trim() || DEFAULT_DOWNLOAD_BASE;
const downloadBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
if (downloadBase !== DEFAULT_DOWNLOAD_BASE && !/^https:\/\/[a-z0-9.-]+(?:\/[a-z0-9._~-]+)*\/$/i.test(downloadBase)) {
  throw new Error(`Unsafe site download base: ${downloadBase}`);
}
const formats = { dmg: 'dmg', nsis: 'exe', deb: 'deb', AppImage: 'AppImage' };
// electron-builder rewrites ${arch} per target: deb gets Debian names, AppImage
// the uname spelling. Raw x64 would produce dead links for both.
const archNames = { deb: { x64: 'amd64' }, AppImage: { x64: 'x86_64' } };
const platforms = { mac: 'macOS', win: 'Windows', linux: 'Linux' };
const downloads = [];
const cards = Object.entries(platforms).map(([platform, title]) => {
  const config = pkg.build[platform];
  const links = config.target.flatMap(({ target, arch }) => arch.map((architecture) => {
    const ext = formats[target];
    if (!ext) throw new Error(`Unsupported installer target: ${target}`);
    const template = config.artifactName;
    const archName = archNames[target]?.[architecture] || architecture;
    const filename = template.replace(/\$\{(version|arch|ext)\}/g, (_, key) => ({ version: pkg.version, arch: archName, ext })[key]);
    if (!/^[a-zA-Z0-9._-]+$/.test(filename)) throw new Error(`Unsafe or unresolved artifact name: ${filename}`);
    const href = `${downloadBase}${filename}`;
    downloads.push({ platform, arch: architecture, format: ext, filename, href });
    const macArch = architecture === 'arm64' ? 'Apple Silicon' : 'Intel';
    const label = platform === 'mac'
      ? macArch
      : target === 'deb' ? 'Debian / Ubuntu · x64'
      : target === 'AppImage' ? 'AppImage · x64'
      : 'Установщик · x64';
    return `<a class="download-link" href="${href}" download><span>${label}<small>.${ext}</small></span><span aria-hidden="true">↓</span></a>`;
  }));
  return `<article class="download-card"><span class="platform-label">DESKTOP / ${platform === 'mac' ? '01' : platform === 'win' ? '02' : '03'}</span><h3>${title}</h3>${links.join('')}</article>`;
}).join('\n');

await mkdir(new URL('assets/', output), { recursive: true });
// index.html is the landing; mcp.html is the page about 🌱 Twig as an MCP server;
// how-it-works.html carries the captioned demo video and the agent scenarios.
// All share the stylesheet, the script and the version placeholders.
const agentCard = (await readFile(new URL('partials/agent-card.html', source), 'utf8')).trim();
// Build the public figures from the numeric snapshot. The site build needs
// neither the source repositories nor the development-only tokenizer.
const benchmark = JSON.parse(await readFile(new URL('mcp-benchmark.json', source), 'utf8'));
const startup = benchmark.readTools + benchmark.instructions;
const formatTokens = value => value.toLocaleString('ru-RU', { useGrouping: 'always' });
const percent = value => value.toLocaleString('ru-RU', {
  style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero',
}).replace('-', '−');
const budget = (scenario, task) => benchmark.rows.find(row => row.scenario === scenario && row.task === task);
const history = budget('twig', 'search-undo.perform');
const commits = budget('twig', 'commits-undo.perform');
const selected = budget('large', 'selected');
const totals = Object.fromEntries(['git', 'compact', 'twig'].map(key =>
  [key, benchmark.rows.reduce((sum, row) => sum + row[key], 0)]));
const sessionTotal = totals.twig + startup;
const { profiles, scenarios } = benchmark.sessions;
const sessionMethods = [
  ['git', 'Git, все изменения после правки'],
  ['focused', 'Git, только известный файл'],
  ['cached', 'Git, сохранена прошлая версия файла'],
  ['twig', 'Twig с загрузкой профиля']
];
const sessionRows = sessionMethods.map(([key, title]) => {
  const cells = scenarios.map(({ totals }) => {
    const delta = (totals.twig - totals[key]) / totals[key];
    const comparison = key === 'twig' ? '' : `<small class="${delta < 0 ? 'less' : 'more'}">Twig ${percent(delta)}</small>`;
    return `<td><data value="${totals[key]}">${formatTokens(totals[key])}</data>${comparison}</td>`;
  });
  return `<tr><th scope="row">${title}</th>${cells.join('')}</tr>`;
}).join('');
const bases = ['compact', 'git'];
function difference(cost, base, key) {
  const delta = cost - base;
  const sign = delta < 0 ? '−' : '+';
  const change = Math.abs(delta);
  const amount = delta === 0 ? '0' : `${sign}${formatTokens(change)}`;
  const relative = percent(delta / base);
  return `<small data-against="${key}" class="${delta < 0 ? 'less' : delta > 0 ? 'more' : ''}">${amount} <span>(${relative})</span></small>`;
}

// The same formula applies to one request and to a set with a shared startup.
// Pre-render both comparisons so switching works offline, even without scripts.
function benchmarkCells(row) {
  const cell = (cost, showDifference) => {
    const changes = showDifference ? bases.map(key => difference(cost, row[key], key)).join('') : '';
    return `<td><data value="${cost}">${formatTokens(cost)}</data>${changes}</td>`;
  };
  return cell(row.git) + cell(row.compact) + cell(row.twig, true) + cell(row.twig + startup, true);
}
const wins = bases.map(key => {
  const count = benchmark.rows.filter(row => row.twig < row[key]).length;
  return `<span data-against="${key}">С загруженными инструментами Twig расходует меньше токенов в <strong>${count} из ${benchmark.rows.length}</strong> случаев.</span>`;
}).join('');
const samples = { small: '4 файла', medium: '7 файлов', large: '28 файлов', dependency: '14 файлов с lock-файлом' };
const folders = { small: 'main/', medium: 'renderer/', large: 'main/mcp/' };
const blameFiles = { 'history.js-90-144': 'mcp/tools/history.js, 90–144', 'HistoryWorkspace.jsx-400-460': 'HistoryWorkspace.jsx, 400–460', 'history.js': 'git/history.js целиком' };
const groups = {
  summary: ['Сводка изменений', 'list_changes объединяет статус файла, путь и число изменённых строк. Каждый путь выводится один раз для каждой стороны индекса.'],
  search: ['История со строками кода', 'search_history показывает участки вокруг совпадений. В коротком Git строки отбирает grep.'],
  commits: ['Только список коммитов', 'С diffs: false остаются хеши, даты, авторы и темы. Короткий git log в этих примерах занимает меньше места.'],
  blame: ['Авторство строк', 'get_blame объединяет соседние строки одного коммита и выводит его тему один раз. Короткий Git тоже группирует строки.'],
  selected: ['Только выбранная папка', 'Обе стороны читают одну и ту же папку. Параметр paths исключает остальные файлы до чтения патчей.'],
  commit: ['Все правки для сообщения коммита', 'Оба варианта включают новые файлы, полные диффы и темы десяти последних коммитов.'],
  explain: ['Коммит целиком', 'get_commit убирает повторяющиеся заголовки файлов. Все пропущенные патчи, включая lock-файлы, дочитаны.']
};
const benchmarkBody = Object.entries(groups).map(([kind, [title, note]]) => {
  const rows = benchmark.rows.filter(row => row.task.split('-')[0] === kind).map(row => {
    const query = row.task.slice(kind.length + 1);
    const label = kind === 'selected' ? folders[row.scenario] : samples[row.scenario] ?? blameFiles[query] ?? query;
    return `<tr><th scope="row">${escape(label)}</th>${benchmarkCells(row)}</tr>`;
  });
  return `<tbody><tr class="token-group"><th scope="rowgroup" colspan="5">${escape(title)}<small>${escape(note)}</small></th></tr>\n${rows.join('\n')}\n</tbody>`;
}).join('\n');
await copyFile(new URL('mcp-benchmark.json', source), new URL('mcp-benchmark.json', output));
for (const page of ['index.html', 'mcp.html', 'how-it-works.html']) {
  const template = await readFile(new URL(page, source), 'utf8');
  const html = template
    .replaceAll('{{version}}', escape(pkg.version))
    .replaceAll('{{released}}', `<time datetime="${escape(pkg.releaseDate)}">${escape(released)}</time>`)
    .replace('{{downloads}}', cards)
    .replace('{{whatsnew}}', releaseSection)
    .replace('{{benchmark}}', benchmarkBody)
    .replace('{{benchmarkTotals}}', benchmarkCells(totals))
    .replace('{{benchmarkWins}}', wins)
    .replace('{{benchmarkDate}}', escape(formatDate(benchmark.date)))
    .replaceAll('{{benchmarkCount}}', String(benchmark.rows.length))
    .replace('{{sessionRows}}', sessionRows)
    .replace('{{changesStartup}}', formatTokens(profiles.changes))
    .replace('{{reviewStartup}}', formatTokens(profiles.review))
    .replace('{{compactTotal}}', formatTokens(totals.compact))
    .replace('{{sessionTotal}}', formatTokens(sessionTotal))
    .replace('{{sessionDelta}}', percent((sessionTotal - totals.compact) / totals.compact))
    .replace('{{historyCompact}}', formatTokens(history.compact))
    .replaceAll('{{historyTwig}}', formatTokens(history.twig))
    .replace('{{commitsTwig}}', formatTokens(commits.twig))
    .replace('{{folderTwig}}', formatTokens(selected.twig))
    .replace('{{wholeTree}}', formatTokens(selected.wholeTree))
    .replaceAll('{{readStartup}}', formatTokens(startup))
    .replaceAll('{{allStartup}}', formatTokens(benchmark.allTools + benchmark.instructions))
    .replace('{{agentcard}}', agentCard);
  if (/\{\{\w+\}\}/.test(html)) throw new Error(`Unresolved site template in ${page}`);
  await writeFile(new URL(page, output), html);
}
await writeFile(new URL('downloads.json', output), JSON.stringify({ version: pkg.version, releaseDate: pkg.releaseDate, downloads }, null, 2) + '\n');
await copyFile(new URL('style.css', source), new URL('style.css', output));
await copyFile(new URL('site.js', source), new URL('site.js', output));
const tokens = await readFile(new URL('renderer/src/ui/tokens.css', root), 'utf8');
await writeFile(new URL('tokens.css', output), tokens.replaceAll(":root[data-theme='light']", "[data-theme='light']"));
// Screenshots come from scripts/site-shots.mjs (the real app on the demo sandbox).
await mkdir(new URL('assets/shots/', output), { recursive: true });
for (const file of (await readdir(new URL('assets/shots/', source))).filter((name) => name.endsWith('.webp'))) {
  await copyFile(new URL(`assets/shots/${file}`, source), new URL(`assets/shots/${file}`, output));
}
// The demo video comes from artifacts/product-hunt/video (a recorded run of the real app with Claude Code).
await mkdir(new URL('assets/video/', output), { recursive: true });
for (const file of (await readdir(new URL('assets/video/', source))).filter((name) => /\.(mp4|webp)$/.test(name) && !name.includes('-play'))) {
  await copyFile(new URL(`assets/video/${file}`, source), new URL(`assets/video/${file}`, output));
}
await copyFile(new URL('renderer/public/twig-logo.png', root), new URL('assets/twig-small.png', output));
await copyFile(new URL('assets/twig.png', source), new URL('assets/twig.png', output));
for (const weight of [400, 500, 600, 700]) {
  for (const subset of ['latin', 'cyrillic']) {
    const filename = `fira-sans-${subset}-${weight}-normal.woff2`;
    await copyFile(new URL(`node_modules/@fontsource/fira-sans/files/${filename}`, root), new URL(`assets/${filename}`, output));
  }
}
await copyFile(new URL('node_modules/@fontsource/fira-sans/LICENSE', root), new URL('assets/FONT-LICENSE.txt', output));
console.log(`🌱 Twig ${pkg.version} (${released}): ${fileURLToPath(output)}\nDownload links point at ${downloadBase}\nInstallers expected (from release/):\n${downloads.map(({ filename }) => filename).join('\n')}`);

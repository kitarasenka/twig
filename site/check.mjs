import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { TOOLS } from '../main/mcp/protocol.mjs';

const base = 'http://127.0.0.1:5190';
const builtPage = new URL('dist/index.html', import.meta.url).href;
const builtHow = new URL('dist/how-it-works.html', import.meta.url).href;
const builtRoot = new URL('dist/', import.meta.url).href;
const artifacts = new URL('../artifacts/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('dist/downloads.json', import.meta.url), 'utf8'));
const benchmark = JSON.parse(await readFile(new URL('dist/mcp-benchmark.json', import.meta.url), 'utf8'));
const { profiles, scenarios } = benchmark.sessions;
assert.equal(profiles.read, benchmark.instructions + benchmark.readTools);
assert.equal(profiles.full, benchmark.instructions + benchmark.allTools);
const methods = ['git', 'focused', 'cached', 'twig'];
for (const { profile, steps, totals } of scenarios) {
  assert.equal(steps.length, 12);
  for (const method of methods) {
    const sum = steps.reduce((total, step) => total + step[method], 0);
    assert.equal(totals[method], sum + (method === 'twig' ? profiles[profile] : 0));
  }
}
// Download links may be a sibling downloads/ path or an absolute off-site URL
// (GitHub Releases). Resolve both against the page origin for matching.
const downloadUrl = ({ href }) => new URL(href, base + '/').href;
const isDownload = (url) => manifest.downloads.some((entry) => downloadUrl(entry) === url);
const browser = await chromium.launch({ headless: true, executablePath: process.env.TWIG_BROWSER_PATH || undefined });
const errors = [];
const external = [];
try {
  await mkdir(artifacts, { recursive: true });
  const context = await browser.newContext({ javaScriptEnabled: false, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', (request) => { if (!request.url().startsWith(base + '/') && !isDownload(request.url())) external.push(request.url()); });
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    await page.goto(base);
    await page.evaluate(() => globalThis.document.fonts.ready);
    if (width === 1440) await page.screenshot({ path: new URL('site-nojs-desktop.png', artifacts).pathname });
    assert.equal(await page.locator('h1').count(), 1);
    const overflow = await page.evaluate(() => [...globalThis.document.querySelectorAll('body *')].filter((element) => element.getBoundingClientRect().right > globalThis.innerWidth + 1).map((element) => element.className));
    assert.equal(await page.evaluate(() => globalThis.document.documentElement.scrollWidth > globalThis.innerWidth), false, `Overflow at ${width}px: ${overflow.join(', ')}`);
    assert.equal(await page.locator('.download-link').count(), manifest.downloads.length);
    await page.locator('.hero-actions .primary').click();
    assert.equal(new URL(page.url()).hash, '#download');
    await page.locator('.install-help summary').click();
    assert.equal(await page.locator('.install-help').getAttribute('open'), '');
    // Version and release date sit in the hero; the patch notes are their own
    // section, with older releases folded away.
    assert.match(await page.locator('.hero-copy > .eyebrow').innerText(), new RegExp(`v${manifest.version.replace(/\./g, '\\.')}`));
    assert.equal(await page.locator('.hero-copy > .eyebrow time').getAttribute('datetime'), manifest.releaseDate);
    assert.match(await page.locator('#whats-new-title').innerText(), new RegExp(manifest.version.replace(/\./g, '\\.')));
    assert.ok(await page.locator('#whats-new .release-notes li').count() > 0, 'The release lists what appeared in it');
    await page.locator('.release-history summary').click();
    assert.equal(await page.locator('.release-history').getAttribute('open'), '');
    // The background loop: muted, looping, local; its poster is served too.
    const loop = page.locator('.cinema-video');
    assert.deepEqual(await loop.evaluate((element) => [element.autoplay, element.muted, element.loop, element.playsInline]), [true, true, true, true]);
    for (const src of [await loop.getAttribute('poster'), ...await loop.locator('source').evaluateAll((sources) => sources.map((source) => source.getAttribute('src')))]) {
      assert.equal((await page.request.get(new URL(src, base + '/').href)).ok(), true, `${src} is served`);
    }
    for (const img of await page.locator('img').all()) {
      await img.scrollIntoViewIfNeeded();
      assert.equal(await img.evaluate((element) => element.complete && element.naturalWidth > 0), true);
    }
    await page.getByRole('link', { name: 'Наверх', exact: true }).click();
    await page.screenshot({ path: new URL(`site-nojs-${width}.png`, artifacts).pathname, fullPage: true });
  }
  await page.goto(base);
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').textContent(), 'К содержимому');
  await page.keyboard.press('Enter');
  assert.equal(new URL(page.url()).hash, '#main');
  await page.route((url) => isDownload(url.href), (route) => route.fulfill({ status: 200, contentType: 'application/octet-stream', body: 'Download link test fixture — not an installer.' }));
  for (const { href, filename } of manifest.downloads) {
    const pending = page.waitForEvent('download');
    await page.locator(`a[href="${href}"]`).click();
    const download = await pending;
    assert.equal(download.suggestedFilename(), filename);
    await download.cancel();
  }
  // how-it-works.html: the captioned demo video and the agent scenarios, linked
  // from the landing's navigation and its first screen. Without JS over HTTP.
  assert.equal(await page.locator('.cinema-final a[href="how-it-works.html"]').count(), 1, 'the first screen links to How it works');
  assert.equal(await page.locator('.cinema-step', { hasText: 'Агент предлагает коммит' }).locator('a[href="how-it-works.html"]').count(), 1, 'the proposal step has its How it works button');
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    await page.goto(`${base}/how-it-works.html`);
    await page.evaluate(() => globalThis.document.fonts.ready);
    assert.equal(await page.locator('h1').count(), 1);
    const overflow = await page.evaluate(() => [...globalThis.document.querySelectorAll('body *')].filter((element) => element.getBoundingClientRect().right > globalThis.innerWidth + 1).map((element) => element.className));
    assert.equal(await page.evaluate(() => globalThis.document.documentElement.scrollWidth > globalThis.innerWidth), false, `how-it-works.html overflow at ${width}px: ${overflow.join(', ')}`);
    // The demo video: local file, nothing loads or plays until asked.
    const video = page.locator('#demo video');
    assert.deepEqual(await video.evaluate((element) => [element.autoplay, element.preload, element.controls]), [false, 'none', true]);
    for (const src of [await video.getAttribute('poster'), await video.locator('source').getAttribute('src')]) {
      assert.equal((await page.request.get(new URL(src, base + '/').href)).ok(), true, `${src} is served`);
    }
    // Without JS every scenario is shown, one under another.
    assert.equal(await page.locator('.demo-panel:visible').count(), 3);
    assert.equal(await page.locator('.demo-tabs:visible').count(), 0);
    const brokenAnchors = await page.evaluate(() => [...globalThis.document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href').slice(1)).filter(id => id && !globalThis.document.getElementById(id)));
    assert.deepEqual(brokenAnchors, []);
    await page.screenshot({ path: new URL(`site-how-nojs-${width}.png`, artifacts).pathname, fullPage: true });
  }
  const interactive = await browser.newContext({ reducedMotion: 'reduce' });
  const demo = await interactive.newPage();
  demo.on('pageerror', error => errors.push(error.message));
  demo.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  demo.on('request', request => { if (!request.url().startsWith(builtRoot) && !isDownload(request.url())) external.push(request.url()); });
  for (const width of [375, 768, 1024, 1440]) {
    await demo.setViewportSize({ width, height: 960 });
    await demo.goto(builtHow);
    await demo.evaluate(() => globalThis.document.fonts.ready);
    assert.equal(await demo.locator('[role="tabpanel"]:visible').count(), 1, errors.join('\n'));
    const heights = [];
    for (const id of ['selection', 'search', 'commit']) {
      await demo.locator(`#tab-${id}`).click();
      assert.equal(await demo.locator(`#tab-${id}`).getAttribute('aria-selected'), 'true');
      assert.equal(await demo.locator(`#demo-${id}`).isVisible(), true);
      assert.equal(await demo.locator('[role="tabpanel"]:visible').count(), 1);
      heights.push((await demo.locator('.product-demo').boundingBox()).height);
      assert.equal(await demo.evaluate(() => globalThis.document.documentElement.scrollWidth > globalThis.innerWidth), false, `Interactive overflow at ${width}px / ${id}`);
      assert.equal(await demo.evaluate(() => globalThis.document.getAnimations().length), 0, 'Reduced motion disables all animations');
      if (width === 1440) await demo.screenshot({ path: new URL(`site-demo-${id}.png`, artifacts).pathname });
    }
    assert.ok(Math.max(...heights) - Math.min(...heights) < 2, `Tab switching shifts layout at ${width}px: ${heights}`);
    await demo.locator('#tab-selection').click();
    await demo.keyboard.press('ArrowRight');
    assert.equal(await demo.locator(':focus').getAttribute('id'), 'tab-search');
    await demo.keyboard.press('End');
    assert.equal(await demo.locator(':focus').getAttribute('id'), 'tab-commit');
    await demo.keyboard.press('ArrowRight');
    assert.equal(await demo.locator(':focus').getAttribute('id'), 'tab-selection');
    await demo.keyboard.press('ArrowLeft');
    assert.equal(await demo.locator(':focus').getAttribute('id'), 'tab-commit');
    await demo.keyboard.press('Home');
    await demo.keyboard.press('Tab');
    assert.equal(await demo.locator(':focus').getAttribute('id'), 'demo-selection');
    await demo.screenshot({ path: new URL(`site-how-${width}.png`, artifacts).pathname, fullPage: true });
    await demo.goto(builtPage);
    await demo.evaluate(() => globalThis.document.fonts.ready);
    assert.equal(await demo.evaluate(() => globalThis.document.documentElement.scrollWidth > globalThis.innerWidth), false, `Interactive overflow at ${width}px on the landing`);
    const brokenAnchors = await demo.evaluate(() => [...globalThis.document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href').slice(1)).filter(id => id && !globalThis.document.getElementById(id)));
    assert.deepEqual(brokenAnchors, []);
    await demo.locator('h1').click();
    await demo.evaluate(() => globalThis.scrollTo(0, 0));
    if (width === 375) await demo.screenshot({ path: new URL('site-mobile.png', artifacts).pathname });
    if (width === 1440) await demo.screenshot({ path: new URL('site-desktop.png', artifacts).pathname });
    await demo.screenshot({ path: new URL(`site-${width}.png`, artifacts).pathname, fullPage: true });
  }
  // Reduced motion: the first screen is a plain stack over the poster, the loop does not play.
  assert.deepEqual(await demo.evaluate(() => [globalThis.document.querySelector('.cinema').classList.contains('is-scrolly'), globalThis.document.querySelector('.cinema-video').paused]), [false, true]);
  assert.equal(await demo.locator('.cinema-toggle').isHidden(), true);
  await demo.emulateMedia({ reducedMotion: 'no-preference' });
  // With motion: the stage is pinned and the steps come in one at a time; at the end the buttons are on top.
  await demo.setViewportSize({ width: 1440, height: 960 });
  await demo.evaluate(() => globalThis.scrollTo(0, 0));
  await demo.waitForFunction(() => globalThis.document.querySelector('.cinema').classList.contains('is-scrolly'));
  assert.equal(await demo.locator('.cinema-toggle').isVisible(), true);
  await demo.waitForFunction(() => globalThis.getComputedStyle(globalThis.document.querySelector('.cinema-final')).opacity === '0');
  await demo.evaluate(() => { const section = globalThis.document.querySelector('.cinema'); globalThis.scrollTo(0, section.offsetTop + section.offsetHeight - globalThis.innerHeight); });
  await demo.waitForFunction(() => globalThis.getComputedStyle(globalThis.document.querySelector('.cinema-final')).opacity === '1');
  assert.equal(await demo.evaluate(() => globalThis.document.querySelector('.hero-copy').style.opacity), '0', 'the title has made way for the buttons');
  await demo.locator('.cinema-final .primary').click();
  assert.equal(new URL(demo.url()).hash, '#download');
  await demo.locator('#features').scrollIntoViewIfNeeded();
  await demo.waitForFunction(() => !!globalThis.document.querySelector('#features .is-revealed'));
  await demo.goto(builtHow);
  await demo.locator('#tab-search').click();
  assert.ok(await demo.locator('#demo-search').evaluate(element => element.getAnimations({ subtree: true }).length > 0), 'Selected scenario animates');
  await demo.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await demo.evaluate(() => globalThis.document.getAnimations().length), 0, 'Changing motion preference stops animations');
  // mcp.html: the page about 🌱 Twig as an MCP server, linked from the main
  // page's navigation and its teaser section. Without JS over HTTP, and with
  // JS from the built file (site.js must not assume the main page's tabs).
  await page.goto(base);
  assert.equal(await page.locator('#mcp .agent-card').count(), 1, 'the main page carries the MCP teaser');
  const setup = benchmark.readTools + benchmark.instructions;
  const sums = ['git', 'compact', 'twig'].map(key => benchmark.rows.reduce((sum, row) => sum + row[key], 0));
  const session = sums[2] + setup;
  const overview = (await page.locator('#why .section-heading > p').innerText()).replace(/\s/g, '').replace('−', '-').replaceAll(',', '.');
  assert.ok(overview.includes(String(sums[1])) && overview.includes(String(session)));
  assert.ok(overview.includes(`${Number((100 * (session - sums[1]) / sums[1]).toFixed(1))}%`));
  await page.locator('#mcp a[href="mcp.html"]').click();
  assert.equal(new URL(page.url()).pathname, '/mcp.html');
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    await page.goto(`${base}/mcp.html`);
    await page.evaluate(() => globalThis.document.fonts.ready);
    assert.equal(await page.locator('h1').count(), 1);
    const overflow = await page.evaluate(() => [...globalThis.document.querySelectorAll('body *')].filter((element) => element.getBoundingClientRect().right > globalThis.innerWidth + 1).map((element) => element.className));
    assert.equal(await page.evaluate(() => globalThis.document.documentElement.scrollWidth > globalThis.innerWidth), false, `mcp.html overflow at ${width}px: ${overflow.join(', ')}`);
    assert.match(await page.locator('.hero-copy > .eyebrow').innerText(), new RegExp(`v${manifest.version.replace(/\./g, '\\.')}`));
    assert.deepEqual(await page.locator('.tool-grid article > code').allInnerTexts(), TOOLS.map((tool) => tool.name), 'every tool of the catalog is listed, and nothing else');
    const longRuns = await page.locator('#session-results data').evaluateAll(cells => cells.map(cell => Number(cell.textContent.replace(/\s/g, ''))));
    assert.deepEqual(longRuns, methods.flatMap(key => scenarios.map(({ totals }) => totals[key])));
    const savings = await page.locator('#session-results small').evaluateAll(cells =>
      cells.map(cell => cell.innerText.replace(/\s/g, '').replace('−', '-').replace(',', '.')));
    assert.deepEqual(savings, methods.slice(0, 3).flatMap(key => scenarios.map(({ totals }) => {
      const difference = Number((100 * (totals.twig - totals[key]) / totals[key]).toFixed(1));
      return `Twig${difference > 0 ? '+' : ''}${difference}%`;
    })));
    assert.ok(await page.locator('#session-results').evaluate(table => table.scrollWidth <= table.parentElement.clientWidth + 1));
    if (width === 375 || width === 1440) {
      await page.locator('#sessions').screenshot({ path: new URL(`site-mcp-sessions-${width}.png`, artifacts).pathname });
    }
    const measured = await page.locator('#benchmark tbody tr:not(.token-group)').evaluateAll(rows =>
      rows.map(row => [...row.querySelectorAll('td data')].map(cell => Number(cell.textContent.replace(/\s/g, '')))));
    const expected = benchmark.rows.map(row => [row.git, row.compact, row.twig, row.twig + setup]);
    assert.deepEqual(measured.sort(), expected.sort(), 'every scenario includes compact Git and the first Twig request');
    const totals = await page.locator('#benchmark tfoot data').evaluateAll(cells => cells.map(cell => Number(cell.value)));
    assert.deepEqual(totals, [...sums, session], 'the session loads the schemas just once');
    for (const key of ['compact', 'git']) {
      if (key === 'git') await page.locator('#base-compact').press('ArrowRight');
      assert.ok(await page.locator(`#base-${key}`).isChecked());
      const wins = benchmark.rows.filter(row => row.twig < row[key]).length;
      assert.equal(await page.locator('.benchmark-controls strong:visible').innerText(), `${wins} из ${benchmark.rows.length}`);
      const differences = await page.locator('#benchmark td small:visible').evaluateAll(cells =>
        cells.map(cell => [cell.dataset.against, cell.innerText.replace(/\s/g, '').replaceAll('−', '-').replace(',', '.')]));
      const expectedDifferences = [...measured, totals].flatMap(row => row.slice(2).map(cost => {
        const base = row[key === 'git' ? 0 : 1];
        const delta = cost - base;
        const sign = delta > 0 ? '+' : '';
        return [key, `${sign}${delta}(${sign}${Number((100 * delta / base).toFixed(1))}%)`];
      }));
      assert.deepEqual(differences.sort(), expectedDifferences.sort(), `cost and percentage vs ${key} at ${width}px`);
    }
    await page.locator('#base-git').press('ArrowLeft');
    assert.ok(await page.locator('#benchmark').evaluate(table =>
      table.scrollWidth <= table.parentElement.clientWidth && table.querySelector('th[scope="row"]').clientWidth > 100
      && [...table.querySelectorAll('td')].every(cell => cell.scrollWidth <= cell.clientWidth + 1)),
    'benchmark numbers and row labels fit');
    if (width === 375 || width === 1440) {
      await page.locator('.benchmark-panel').evaluate(panel => panel.scrollIntoView());
      await page.screenshot({ path: new URL(`site-mcp-benchmark-${width === 375 ? 'mobile' : 'desktop'}.png`, artifacts).pathname });
    }
    for (const img of await page.locator('img').all()) {
      await img.scrollIntoViewIfNeeded();
      assert.equal(await img.evaluate((element) => element.complete && element.naturalWidth > 0), true);
    }
    await page.screenshot({ path: new URL(`site-mcp-nojs-${width}.png`, artifacts).pathname, fullPage: true });
  }
  const brokenMcpAnchors = await page.evaluate(() => [...globalThis.document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href').slice(1)).filter(id => id && !globalThis.document.getElementById(id)));
  assert.deepEqual(brokenMcpAnchors, []);
  await page.locator('.mcp-cta a.primary').click();
  assert.equal(new URL(page.url()).pathname, '/index.html');
  assert.equal(new URL(page.url()).hash, '#download', 'the call to action lands on the downloads');
  for (const width of [375, 1440]) {
    await demo.setViewportSize({ width, height: 960 });
    await demo.goto(new URL('dist/mcp.html', import.meta.url).href);
    await demo.evaluate(() => globalThis.document.fonts.ready);
    await demo.locator('#tools').scrollIntoViewIfNeeded();
    assert.equal(await demo.evaluate(() => globalThis.document.documentElement.scrollWidth > globalThis.innerWidth), false, `mcp.html interactive overflow at ${width}px`);
    await demo.evaluate(() => globalThis.scrollTo(0, 0));
    await demo.screenshot({ path: new URL(`site-mcp-${width}.png`, artifacts).pathname, fullPage: true });
  }
  const scriptResponse = await page.request.get(base + '/site.js');
  if (!/javascript/.test(scriptResponse.headers()['content-type'] || '')) console.warn('Preview server needs a restart to serve site.js. Interactive checks use the built file directly.');
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(`Site checks passed: 375/768/1024/1440px without JS over HTTP and with JS from built HTML, no overflow, local assets, anchors, keyboard tabs, version and release notes, stable demo height, motion preferences, FAQ, ${manifest.downloads.length} download links; mcp.html and how-it-works.html at the same widths, their anchors and links. Installer responses are test fixtures.`);
} finally {
  await browser.close();
}

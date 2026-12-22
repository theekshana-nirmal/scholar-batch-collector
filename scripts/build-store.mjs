// Takes real screenshots of the panel with made-up data, then lays out the store and share images.
// Run: node scripts/build-store.mjs   (needs Playwright with Chromium). No web page is opened.
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { draft, makeRun } from './store/sample.mjs';
import { css } from './brand/tokens.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ext = join(root, 'extension'), shots = join(root, 'docs/screenshots'), store = join(root, 'docs/store');
mkdirSync(store, { recursive: true });

// ---------- 1. the panel, 500 x 900 at double size ----------
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'libroo-')), {
  channel: 'chromium', headless: true, deviceScaleFactor: 2, viewport: { width: 500, height: 900 }, reducedMotion: 'reduce',
  args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext]
});
await ctx.route(/^https?:/, r => r.abort());
const worker = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
const results = p => p.click('#tab-results');
const PANELS = {
  searches: [{ draft }],
  progress: [{ draft, run: makeRun({ done: 5, nextAt: Date.now() + 26000 }) }],
  results: [{ draft, run: makeRun() }, results],
  datasets: [{ draft, run: makeRun() }, async p => { await results(p); await p.click('#view-datasets'); }],
  filters: [{ draft, run: makeRun() }, async p => { await results(p); await p.click('#toggleFilters'); await p.fill('#fFrom', '2024'); await p.check('#fPdf'); }],
  dark: [{ draft, run: makeRun() }, results, 'dark']
};
for (const [name, [state, act, scheme]] of Object.entries(PANELS)) {
  const page = await ctx.newPage();
  await page.emulateMedia({ colorScheme: scheme || 'light', reducedMotion: 'reduce' });
  if (state.run && state.run.nextAt) state.run.nextAt = Date.now() + 26000;
  await worker.evaluate(async s => { await chrome.storage.local.clear(); await chrome.storage.local.set(s); }, state);
  await page.goto(`chrome-extension://${worker.url().split('/')[2]}/sidepanel.html`);
  await page.evaluate(() => document.fonts.ready);
  if (act) await act(page);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.mouse.move(0, 0);
  await page.screenshot({ path: join(shots, `panel-${name}.png`) });
  await page.close();
}
await ctx.close();

// ---------- 2. the pictures ----------
const data = f => `data:${f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.png') ? 'image/png' : 'font/woff2'};base64,` + readFileSync(join(root, f)).toString('base64');
const otter = (name, style) => `<img src="${data(`docs/branding/libroo/libroo-${name}.svg`)}" style="position:absolute;${style}">`;
const panel = (name, style) => `<img class="panel" src="${data(`docs/screenshots/panel-${name}.png`)}" style="${style}">`;
const text = (style, title, body = '', extra = '') => `<div class="text" style="${style}"><h1>${title}</h1>${body && `<p>${body}</p>`}${extra}</div>`;
const chips = list => `<div class="chips">${list.map(c => `<span>${c}</span>`).join('')}</div>`;
const lockup = (dark, style) => `<img src="${data(`docs/branding/libroo/libroo-lockup${dark ? '-dark' : ''}.svg`)}" style="position:absolute;${style}">`;
const ground = (color, style) => `<div style="position:absolute;background:var(--${color});${style}"></div>`;

const STYLE = css('extension/fonts').replace(/url\("([^"]+)"\)/g, (_, f) => `url("${data(f)}")`) + `
  * { box-sizing: border-box; margin: 0; }
  body { position: relative; overflow: hidden; height: 100vh; background: var(--page); color: var(--ink); font-family: var(--sans); }
  h1 { font: 800 60px/1.08 var(--display); letter-spacing: -.01em; text-wrap: balance; }
  p { margin-top: 22px; color: var(--ink-2); font-size: 25px; line-height: 1.45; text-wrap: pretty; }
  .text { position: absolute; }
  .panel { position: absolute; border: 2px solid var(--control); border-radius: 22px; box-shadow: var(--shadow); }
  .chips { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px; }
  .chips span { padding: 10px 22px; border: 2px solid var(--control); border-radius: var(--r-ctl); background: var(--surface); font-weight: 700; font-size: 22px; }`;

const floor = ground('soft', 'left:0;right:0;bottom:0;height:150px');
const PICTURES = {
  'docs/store/screenshot-1.png': [1280, 800, floor + lockup(false, 'left:64px;top:52px;height:92px') +
    text('left:72px;top:190px;width:560px', 'All your searches, in one tidy list', 'For papers and datasets. Free and open source.') +
    otter('full', 'left:290px;bottom:24px;width:390px') + panel('results', 'right:72px;top:64px;width:480px')],
  'docs/store/screenshot-2.png': [1280, 800, ground('soft', 'right:0;top:0;bottom:0;width:640px') +
    text('left:72px;top:210px;width:500px', 'Add your searches, one per line', 'Type them, or import a list. Choose papers, datasets or both.', chips(['CSV', 'Excel', 'TXT'])) +
    panel('searches', 'right:98px;top:40px;width:400px')],
  'docs/store/screenshot-3.png': [1280, 800, floor + panel('progress', 'left:96px;top:40px;width:400px') +
    text('left:590px;top:130px;width:610px', 'One page at a time, with a calm pause', 'Pause, resume or stop when you like. If Google shows a check, Libroo stops and asks you.') +
    otter('waiting', 'left:690px;bottom:24px;width:370px')],
  'docs/store/screenshot-4.png': [1280, 800, ground('body', 'left:0;top:0;bottom:0;width:640px') +
    text('left:72px;top:210px;width:500px', 'Filter first, then save the matches', 'By year, venue, format, license and more.', chips(['XLSX', 'CSV', 'JSON'])) +
    panel('filters', 'right:98px;top:40px;width:400px')],
  'docs/store/screenshot-5.png': [1280, 800, floor + panel('dark', 'left:96px;top:40px;width:400px') + lockup(true, 'left:586px;top:92px;height:84px') +
    text('left:590px;top:230px;width:600px', 'Your searches stay in your browser', 'No account, no server, no analytics. And a dark mode for late reading.') +
    otter('success', 'left:760px;bottom:24px;width:320px'), 'dark'],
  'docs/store/promo-small.png': [440, 280, ground('body', 'inset:0') + otter('full', 'left:4px;bottom:34px;width:222px') +
    text('left:232px;top:58px;width:200px', '<span style="font-size:54px">Libroo</span>', '<span style="display:block;margin-top:-16px;font-size:19px;font-weight:600;line-height:1.3;color:var(--ink)">Research Collector</span>' + '<span style="display:block;margin-top:18px;font-size:19px;font-weight:700;line-height:1.3;color:var(--ink)">Papers and datasets,<br>one tidy list</span>')],
  'docs/store/promo-large.png': [1400, 560, ground('soft', 'left:0;right:0;bottom:0;height:110px') + lockup(false, 'left:72px;top:48px;height:92px') +
    text('left:80px;top:178px;width:530px', 'All your searches, in one tidy list', 'Papers and datasets, collected one page<br>at a time.') +
    otter('full', 'left:640px;bottom:14px;width:370px') + panel('results', 'right:80px;top:52px;width:360px')],
  'docs/og-image.png': [1200, 630, ground('soft', 'left:0;right:0;bottom:0;height:120px') + lockup(false, 'left:56px;top:48px;height:92px') +
    text('left:64px;top:182px;width:480px', '<span style="font-size:56px">All your searches, in one tidy list</span>', 'Free and open source, for Chrome and Edge.') +
    otter('full', 'left:490px;bottom:14px;width:350px') + panel('results', 'right:56px;top:56px;width:350px')],
  'docs/branding/social-preview.png': [1280, 640, ground('soft', 'left:0;right:0;bottom:0;height:120px') + lockup(false, 'left:72px;top:60px;height:100px') +
    text('left:80px;top:206px;width:520px', 'All your searches, in one tidy list', 'Free and open source, by theenix.') +
    otter('full', 'left:545px;bottom:14px;width:360px') + panel('results', 'right:72px;top:60px;width:350px')]
};
const browser = await chromium.launch();
await Promise.all(Object.entries(PICTURES).map(async ([file, [width, height, body, scheme]]) => {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: scheme || 'light' });
  await page.setContent(`<style>${STYLE}</style><body>${body}</body>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(root, file) });
}));
await browser.close();
console.log('Panel screenshots and store images written.');

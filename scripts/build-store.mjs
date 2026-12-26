// Takes real screenshots of the panel with made-up data, then lays out the store and share images.
// Run: node scripts/build-store.mjs   (needs Playwright with Chromium). No web page is opened.
// Then: python scripts/webp.py   (the website shows WebP copies of the panel screenshots).
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { draft, makeRun, queries } from './store/sample.mjs';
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
  check: [{ draft, run: makeRun({ done: 5, status: 'paused', problem: 'CAPTCHA / unusual traffic check' }) }],
  datasets: [{ draft, run: makeRun() }, async p => { await results(p); await p.click('#view-datasets'); }],
  filters: [{ draft, run: makeRun() }, async p => { await results(p); await p.click('#toggleFilters'); await p.fill('#fFrom', '2024'); await p.check('#fPdf'); }]
};
for (const [name, [state, act]] of Object.entries(PANELS)) {
  const page = await ctx.newPage();
  await page.emulateMedia({ reducedMotion: 'reduce' });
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
const lockup = style => `<img src="${data('docs/branding/libroo/libroo-lockup.svg')}" style="position:absolute;${style}">`;
const ground = (color, style) => `<div style="position:absolute;background:var(--${color});${style}"></div>`;

// ----- posters: a headline, the real panel and a few drawn research cards -----
const sprite = `<div hidden>${readFileSync(join(root, 'docs/branding/libroo/icons.svg'), 'utf8')}</div>`;
const icon = (name, size = 28) => `<svg width="${size}" height="${size}" style="flex:none"><use href="#i-${name}"/></svg>`;
const box = (style, body, cls = 'card') => `<div class="${cls}" style="${style}">${body}</div>`;
const head = (style, html, size = 66) => box(style, `<h1 style="font-size:${size}px">${html}</h1>`, 'text head');
const mark = word => `<em>${word}</em>`;
const path = (d, width, height, arrow = true) => `<svg style="position:absolute;left:0;top:0" width="${width}" height="${height}" fill="none" stroke="var(--action-edge)" stroke-width="5" stroke-linecap="round">`
  + `<defs><marker id="tip" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M1 1L8 5L1 9" stroke="var(--action-edge)" stroke-width="2.4"/></marker></defs>`
  + d.map(p => `<path d="${p}" stroke-dasharray="2 14" ${arrow ? 'marker-end="url(#tip)"' : ''}/>`).join('') + '</svg>';
const chip = (style, query, source) => box(style, `${icon('search', 26)}<b>${query}</b><span>${source}</span>`, 'query');
const doc = (style, label, color) => box(style, `<i></i>${icon('paper', 52)}<b style="background:var(--${color})">${label}</b>`, 'card doc');
const scrap = (style, kind, a, b) => box(style, `<p>${icon(kind, 30)}${kind === 'paper' ? 'Paper' : 'Dataset'}</p><i style="width:${a}%"></i><i style="width:${b}%"></i>`, 'card scrap');

// Spreadsheet with the export's own column names, filled from the sample run.
const found = [...new Map(makeRun().results.filter(r => r.source === 'scholar').map(r => [r.title, r])).values()];
const sheet = (style, rows) => box(style, `<table><tr><th>title</th><th>year</th><th>cited_by</th></tr>${found.slice(0, rows).map(r =>
  `<tr><td>${r.title}</td><td>${r.year}</td><td>${r.cited_by}</td></tr>`).join('')}</table><p><b>Papers</b><span>Datasets</span></p>`, 'card sheet');
const tags = (style, list) => box(style, list.map(t => `<span>${t}</span>`).join(''), 'tags');

const STYLE = css('extension/fonts').replace(/url\("([^"]+)"\)/g, (_, f) => `url("${data(f)}")`) + `
  * { box-sizing: border-box; margin: 0; }
  body { position: relative; overflow: hidden; height: 100vh; background: var(--page); color: var(--ink); font-family: var(--sans); }
  h1 { font: 800 60px/1.08 var(--display); letter-spacing: -.01em; text-wrap: balance; }
  .head h1 { font-weight: 900; line-height: 1.1; }
  h1 em { font-style: normal; white-space: nowrap; background: linear-gradient(transparent 62%, var(--sun) 62% 94%, transparent 94%); }
  p { margin-top: 22px; color: var(--ink-2); font-size: 25px; line-height: 1.45; text-wrap: pretty; }
  .text, .card, .query, .tags, .panel { position: absolute; }
  .panel { border: 2px solid var(--control); border-radius: 22px; box-shadow: var(--shadow); background: var(--surface); }
  .card { background: var(--surface); border: 3px solid var(--ink); border-radius: 20px; box-shadow: 0 10px 0 rgb(30 41 59 / .12); }
  .query { display: flex; align-items: center; gap: 12px; padding: 14px 16px 14px 20px; background: var(--surface); border: 3px solid var(--ink); border-radius: 999px; box-shadow: 0 7px 0 rgb(30 41 59 / .12); font-size: 22px; white-space: nowrap; }
  .query span { padding: 4px 14px; border-radius: 999px; background: var(--sun-soft); color: var(--sun-ink); font-size: 18px; font-weight: 700; }
  .doc { width: 138px; height: 170px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; color: var(--violet); }
  .doc i { position: absolute; right: -3px; top: -3px; width: 40px; height: 40px; background: var(--soft); border: 3px solid var(--ink); border-radius: 0 18px 0 12px; }
  .doc b { padding: 5px 16px; border-radius: 10px; color: var(--ink); font: 900 27px var(--display); }
  .scrap { width: 250px; padding: 20px 22px 24px; }
  .scrap p { display: flex; align-items: center; gap: 8px; margin: 0 0 6px; color: var(--violet); font-weight: 800; font-size: 22px; }
  .scrap i { display: block; height: 14px; margin-top: 12px; border-radius: 7px; background: var(--line); }
  .sheet { overflow: hidden; }
  .sheet table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 19px; }
  .sheet th, .sheet td { padding: 15px 14px; border-right: 2px solid var(--line); border-bottom: 2px solid var(--line); text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sheet th { background: var(--action); border-color: var(--ink); font-weight: 800; }
  .sheet th:nth-child(2) { width: 88px; } .sheet th:nth-child(3) { width: 118px; }
  .sheet p { display: flex; gap: 8px; margin: 0; padding: 10px 14px; background: var(--soft); font-size: 19px; }
  .sheet p > * { padding: 4px 16px; border-radius: 8px; } .sheet p b { background: var(--surface); color: var(--ink); }
  .tags { display: flex; gap: 14px; }
  .tags span { padding: 12px 24px; border: 3px solid var(--ink); border-radius: 14px; background: var(--sun); font: 900 26px var(--display); }`;

const blob = (color, style) => ground(color, `border-radius:50%;${style}`);
const PICTURES = {
  'docs/store/screenshot-1.png': [1280, 800, blob('soft', 'width:900px;height:900px;right:-240px;top:-60px') +
    lockup('left:64px;top:44px;height:76px') +
    head('left:68px;top:166px;width:660px', `Turn your research list into one ${mark('tidy')} collection`) +
    path(['M470 476 C640 470 660 400 790 390', 'M530 576 C660 580 690 500 790 480', 'M596 668 C680 660 700 600 790 586'], 1280, 800) +
    chip('left:68px;top:446px;transform:rotate(-2deg)', queries[0], 'Scholar') +
    chip('left:110px;top:546px;transform:rotate(1.5deg)', queries[3], 'Dataset Search') +
    chip('left:60px;top:646px;transform:rotate(-1deg)', queries[4], 'Scholar') +
    panel('results', 'right:56px;top:52px;width:430px') + otter('welcome', 'left:612px;bottom:8px;width:168px')],
  'docs/store/screenshot-2.png': [1280, 800, ground('soft', 'right:0;top:0;bottom:0;width:600px;border-radius:64px 0 0 64px') +
    head('left:72px;top:100px;width:590px', `Type your searches, or ${mark('import')} them`) +
    path(['M545 520 C640 500 640 390 735 380'], 1280, 800) +
    doc('left:80px;top:420px;transform:rotate(-9deg)', 'CSV', 'sun') + doc('left:232px;top:398px', 'Excel', 'body') + doc('left:384px;top:424px;transform:rotate(9deg)', 'TXT', 'soft') +
    panel('searches', 'right:70px;top:44px;width:470px') + otter('searching', 'left:210px;bottom:10px;width:230px')],
  'docs/store/screenshot-3.png': [1280, 800, ground('soft', 'left:0;right:0;bottom:0;height:250px') +
    head('left:72px;top:64px;width:1140px', `Export to ${mark('Excel')} or CSV`, 72) +
    scrap('left:66px;top:232px;transform:rotate(-10deg)', 'paper', 92, 60) + scrap('left:190px;top:348px;transform:rotate(8deg)', 'dataset', 70, 88) +
    scrap('left:54px;top:496px;transform:rotate(5deg)', 'paper', 84, 46) + scrap('left:222px;top:586px;transform:rotate(-7deg)', 'paper', 58, 78) +
    path(['M470 440 C500 400 520 400 556 420'], 1280, 800) +
    sheet('left:576px;top:214px;width:640px', 6) +
    tags('left:578px;top:690px', ['XLSX', 'CSV', 'JSON']) + otter('success', 'right:52px;bottom:8px;width:170px')],
  'docs/store/screenshot-4.png': [1280, 800, ground('body', 'left:0;top:0;bottom:0;width:600px;border-radius:0 64px 64px 0') +
    head('left:72px;top:120px;width:480px', `A fresh, ${mark('clear')} look`, 76) +
    box('left:72px;top:330px;width:440px', '<p style="margin:0;font-size:32px;color:var(--ink)">Plain messages when Libroo needs you.</p>', 'text') +
    panel('progress', 'left:520px;top:110px;width:390px;transform:rotate(-3deg)') +
    panel('check', 'right:52px;top:48px;width:420px') + otter('needs-you', 'left:130px;bottom:16px;width:290px')],
  'docs/store/screenshot-5.png': [1280, 800, blob('soft', 'width:760px;height:760px;right:-200px;bottom:-330px') +
    head('left:72px;top:132px;width:520px', `No account.<br>No server.<br>${mark('No tracking.')}`, 70) +
    box('left:640px;top:76px;width:568px;height:330px;overflow:hidden', `<div style="display:flex;gap:10px;padding:18px 22px;background:var(--action);border-bottom:3px solid var(--ink)">${'<i style="width:18px;height:18px;border-radius:50%;background:var(--surface);border:3px solid var(--ink)"></i>'.repeat(3)}<b style="margin-left:12px;font-size:20px;line-height:18px">Your browser</b></div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:18px;padding-top:36px;color:var(--violet)">${icon('shield', 92)}<b style="color:var(--ink);font:900 32px var(--display)">Your list and results stay here</b></div>`) +
    path(['M800 414 L800 508', 'M1091 414 L1091 508'], 1280, 800) +
    box('left:640px;top:528px;width:320px;height:220px;padding:28px 18px;text-align:center', '<b style="display:block;font:900 27px/1.25 var(--display)">Google Scholar &amp;<br>Dataset Search</b><p style="margin-top:14px;font-size:21px">Your searches go here,<br>one page at a time</p>') +
    box('left:974px;top:528px;width:234px;height:220px;padding:28px 18px;text-align:center;border-style:dashed', '<b style="font:900 27px var(--display)">PDF sites</b><p style="margin-top:14px;font-size:21px">Only if you ask for PDFs and allow it</p>') +
    otter('ready', 'left:170px;bottom:18px;width:300px')],
  'docs/store/promo-small.png': [440, 280, ground('body', 'inset:0') + blob('soft', 'width:300px;height:300px;left:-70px;top:40px') +
    otter('welcome', 'left:6px;bottom:14px;width:180px') +
    box('left:190px;top:40px;width:240px', '<h1 style="font-size:68px">Libroo</h1><p style="margin-top:12px;color:var(--ink);font:800 30px/1.2 var(--display)">Papers &amp; datasets, <span style="background:var(--sun);border-radius:6px;padding:0 6px">exported</span></p>', 'text')],
  'docs/store/promo-large.png': [1400, 560, ground('soft', 'left:0;right:0;bottom:0;height:190px') +
    head('left:72px;top:64px;width:1040px', `Research list in, ${mark('spreadsheet')} out`, 60) + lockup('right:56px;top:62px;height:72px') +
    chip('left:72px;top:226px;transform:rotate(-3deg)', queries[0], 'Scholar') + chip('left:96px;top:328px;transform:rotate(2deg)', queries[3], 'Dataset Search') +
    chip('left:66px;top:430px;transform:rotate(-1deg)', queries[4], 'Scholar') +
    path(['M622 252 C668 262 690 290 706 322', 'M654 362 L672 368', 'M604 456 C636 456 650 444 668 428'], 1400, 560) +
    path(['M862 316 C874 282 896 276 920 286'], 1400, 560) +
    otter('full', 'left:662px;bottom:12px;width:246px') + sheet('left:924px;top:196px;width:424px', 4)],
  'docs/og-image.png': [1200, 630, ground('soft', 'left:0;right:0;bottom:0;height:120px') + lockup('left:56px;top:48px;height:92px') +
    text('left:64px;top:182px;width:480px', '<span style="font-size:56px">All your searches, in one tidy list</span>', 'Free and open source, for Chrome and Edge.') +
    otter('full', 'left:490px;bottom:14px;width:350px') + panel('results', 'right:56px;top:56px;width:350px')],
  'docs/branding/social-preview.png': [1280, 640, ground('soft', 'left:0;right:0;bottom:0;height:120px') + lockup('left:72px;top:60px;height:100px') +
    text('left:80px;top:206px;width:520px', 'All your searches, in one tidy list', 'Free and open source, by theenix.') +
    otter('full', 'left:545px;bottom:14px;width:360px') + panel('results', 'right:72px;top:60px;width:350px')]
};
const browser = await chromium.launch();
await Promise.all(Object.entries(PICTURES).map(async ([file, [width, height, body]]) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>${STYLE}</style><body>${sprite}${body}</body>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(root, file) });
}));
await browser.close();
console.log('Panel screenshots and store images written.');

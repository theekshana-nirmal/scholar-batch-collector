// Writes every Libroo brand file from scripts/brand/. Never edit the generated files by hand.
// Run: node scripts/build-brand.mjs   (needs Playwright with Chromium for the PNG files)
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as otter from './brand/otter.mjs';
import { sprite } from './brand/icons.mjs';
import { css, light, dark, pairs, contrast } from './brand/tokens.mjs';
import { WORD, CREDIT } from './brand/wordmark.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const save = (path, data) => { const f = join(root, path); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, data); };

let bad = 0;
for (const [name, theme] of [['light', light], ['dark', dark]]) for (const [f, b, min] of pairs) {
  const c = contrast(theme[f], theme[b]);
  if (c < min) { bad++; console.error(`${name}: ${f} on ${b} is ${c.toFixed(2)}, needs ${min}`); }
}
if (bad) process.exit(1);

save('extension/tokens.css', css('fonts'));
save('docs/tokens.css', css('../extension/fonts'));

const kit = 'docs/branding/libroo/';
for (const name of Object.keys(otter.MOODS)) save(`${kit}libroo-${name}.svg`, otter.moodSvg(name));
save(kit + 'libroo-head.svg', otter.headSvg());
save(kit + 'libroo-icon.svg', otter.iconSvg());
save(kit + 'libroo-icon-small.svg', otter.iconSmallSvg());
save(kit + 'libroo-icon-16.svg', otter.icon16Svg());
save(kit + 'libroo-mono.svg', otter.monoSvg());
save(kit + 'libroo-lockup.svg', otter.lockupSvg(WORD, CREDIT, false));
save(kit + 'libroo-lockup-dark.svg', otter.lockupSvg(WORD, CREDIT, true));
save(kit + 'icons.svg', sprite());
save('docs/icons/favicon.svg', otter.icon16Svg());
for (const name of ['welcome', 'searching', 'needs-you', 'success', 'confused']) save(`extension/images/libroo-${name}.svg`, otter.moodSvg(name));
save('extension/images/libroo-head.svg', otter.headSvg());

// PNG files, one browser page per picture.
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
async function png(svg, size, width = size) {
  const page = await browser.newPage({ viewport: { width, height: size } });
  await page.setContent(`<style>body{margin:0;display:grid;place-items:center;height:100vh}svg{width:100%;height:100%}</style>${svg}`);
  const data = await page.screenshot({ omitBackground: true });
  await page.close();
  return data;
}
const small = await png(otter.iconSmallSvg(), 32), mid = await png(otter.iconSmallSvg(), 48), tiny = await png(otter.icon16Svg(), 16);
save('extension/icons/icon16.png', tiny);
save('extension/icons/icon32.png', small);
save('extension/icons/icon48.png', mid);
save('extension/icons/icon128.png', await png(otter.iconSvg(), 128));
save('docs/icons/favicon-48.png', mid);
save('docs/icons/favicon-96.png', await png(otter.iconSmallSvg(), 96));
save('docs/icons/favicon-192.png', await png(otter.iconSvg(), 192));
save(kit + 'libroo-icon-512.png', await png(otter.iconSvg(), 512));
await browser.close();

// favicon.ico: a small header, then the PNG files.
const parts = [[16, tiny], [32, small], [48, mid]];
const headBytes = Buffer.alloc(6 + 16 * parts.length);
headBytes.writeUInt16LE(1, 2); headBytes.writeUInt16LE(parts.length, 4);
let offset = headBytes.length;
parts.forEach(([size, data], i) => {
  const at = 6 + 16 * i;
  headBytes[at] = size; headBytes[at + 1] = size;
  headBytes.writeUInt16LE(1, at + 4); headBytes.writeUInt16LE(32, at + 6);
  headBytes.writeUInt32LE(data.length, at + 8); headBytes.writeUInt32LE(offset, at + 12);
  offset += data.length;
});
save('favicon.ico', Buffer.concat([headBytes, ...parts.map(p => p[1])]));
console.log('Libroo brand files written.');

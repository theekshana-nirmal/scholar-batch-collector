// Every colour, size and timing. `use` pairs are measured on each build: text 4.5, marks and edges 3.
export const light = {
  page: '#FAF8FF', surface: '#FFFFFF', soft: '#EEEAFF', body: '#C9BFFF', action: '#AB9CFF', 'action-edge': '#7E6BDB', 'on-action': '#1E293B',
  ink: '#1E293B', 'ink-2': '#45496B', muted: '#5E6285', violet: '#5443B8', line: '#DCD5F7', control: '#8A7FC4',
  sun: '#FFD166', 'sun-soft': '#FFF4D6', 'sun-ink': '#6B4A00', coral: '#FF6B6B', 'coral-soft': '#FFECEC', 'coral-ink': '#A82828'
};
export const dark = {
  page: '#191A2E', surface: '#23243D', soft: '#30304F', body: '#C9BFFF', action: '#AB9CFF', 'action-edge': '#7563CC', 'on-action': '#1E293B',
  ink: '#F5F2FF', 'ink-2': '#D5D0EC', muted: '#B0ABD0', violet: '#C9BFFF', line: '#41416A', control: '#8984BD',
  sun: '#FFD166', 'sun-soft': '#443A20', 'sun-ink': '#FFDD94', coral: '#FF8A8A', 'coral-soft': '#4A2833', 'coral-ink': '#FFB0B0'
};
export const pairs = [
  ...['page', 'surface', 'soft'].flatMap(b => ['ink', 'ink-2', 'muted', 'violet'].map(f => [f, b, 4.5])),
  ['on-action', 'action', 4.5], ['on-action', 'body', 4.5], ['sun-ink', 'sun-soft', 4.5], ['coral-ink', 'coral-soft', 4.5], ['coral-ink', 'surface', 4.5], ['coral-ink', 'page', 4.5],
  ['control', 'page', 3], ['control', 'surface', 3], ['control', 'soft', 3], ['action-edge', 'page', 3], ['action-edge', 'surface', 3]
];
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const vars = (o, pad) => Object.entries(o).map(([k, v]) => `${pad}--${k}: ${v};`).join('\n');
export const css = (fonts) => `/* Libroo design tokens. Written by scripts/build-brand.mjs: change them there. */
@font-face { font-family: "Nunito"; src: url("${fonts}/nunito-latin.woff2") format("woff2"); font-weight: 200 1000; font-display: swap; }
@font-face { font-family: "Plus Jakarta Sans"; src: url("${fonts}/plus-jakarta-sans-latin.woff2") format("woff2"); font-weight: 200 800; font-display: swap; }
:root {
  color-scheme: light dark;
${vars(light, '  ')}
  --display: "Nunito", "Segoe UI", system-ui, sans-serif;
  --sans: "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif;
  --mono: Consolas, "Cascadia Mono", ui-monospace, Menlo, monospace;
  --s-1: 4px; --s-2: 8px; --s-3: 12px; --s-4: 16px; --s-5: 24px; --s-6: 32px; --s-7: 48px; --s-8: 64px;
  --r-ctl: 10px;    /* buttons and inputs */
  --r-card: 16px;   /* cards and panels */
  --r-pill: 999px;  /* chips and badges */
  --edge: 3px;      /* solid bottom edge of the main button */
  --focus: 3px solid var(--violet);
  --shadow: 0 1px 2px rgb(30 41 59 / .06), 0 8px 24px rgb(30 41 59 / .08);
  --quick: .15s; --calm: .35s;
}
@media (prefers-color-scheme: dark) {
  :root {
${vars(dark, '    ')}
    --shadow: 0 1px 2px rgb(0 0 0 / .3), 0 8px 24px rgb(0 0 0 / .35);
  }
}
`;

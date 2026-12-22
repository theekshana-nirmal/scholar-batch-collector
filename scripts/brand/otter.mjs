// Libroo, drawn from one set of parts. A mood is a pose (where the head, eyes, mouth and hands go),
// never a new drawing. Origin (0,0) is the middle of the head.

export const C = {
  ink: '#1E293B', body: '#C9BFFF', deep: '#AB9CFF', soft: '#EEEAFF', paper: '#FAF8FF',
  sun: '#FFD166', white: '#FFFFFF'
};
const W = 4.5;              // the one outline weight
const RIM = 9;              // pale rim, so the dark outline survives on dark backgrounds
const BONE = 36;            // both halves of an arm keep this length
const ARM = 25;             // arm thickness without its outline

const HEAD = 'M-64 8C-64-34-38-62 0-62C38-62 64-34 64 8C64 37 36 51 0 51C-36 51-64 37-64 8Z';
const BODY = 'M-38 38C-55 62-62 98-62 128C-62 158-44 170 0 170C44 170 62 158 62 128C62 98 55 62 38 38Z';
const TAIL = 'M44 128C76 130 88 112 94 96C98 86 111 89 111 101C111 136 84 166 40 164Z';
const WHISK_R = 'M47 15L74 11M46 23L71 28';
const WHISKERS = 'M-47 15L-74 11M-46 23L-71 28' + WHISK_R;

const r1 = n => Math.round(n * 10) / 10;
const line = (d, extra = '') => `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="${W}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
const shape = (d, fill) => `<path d="${d}" fill="${fill}" stroke="${C.ink}" stroke-width="${W}" stroke-linejoin="round"/>`;

// ---------- face ----------
const EYES = {
  open: (x, g) => `<ellipse cx="${x + g[0]}" cy="${-5 + g[1]}" rx="6.5" ry="8" fill="${C.ink}"/><circle cx="${x + g[0] + 2}" cy="${-8 + g[1]}" r="2.3" fill="${C.white}"/>`,
  happy: x => line(`M${x - 8}-3Q${x}-13 ${x + 8}-3`),
  rest: x => line(`M${x - 8}-6Q${x} 2 ${x + 8}-6`),
  squint: x => line(`M${x + 7}-11L${x - 6}-5L${x + 7} 1`)
};
const MOUTHS = {
  smile: line('M0 17V21M-18 21Q-17 31-9 31Q0 31 0 21Q0 31 9 31Q17 31 18 21'),
  open: `<path d="M-13 23Q0 27 13 23Q12 42 0 42Q-12 42-13 23Z" fill="${C.ink}" stroke="${C.ink}" stroke-width="${W}" stroke-linejoin="round"/><path d="M-6.500 38Q0 32 6.500 38Q0 42-6.500 38Z" fill="${C.deep}"/>` + line('M0 17V24'),
  flat: line('M0 17V22M-9 29H9'),
  frown: line('M0 17V21M-10 32Q0 23 10 32'),
  wobble: line('M0 17V21M-12 30Q-6 24 0 29Q6 34 12 28')
};
const BROWS = {
  none: '',
  up: line('M-41-37Q-31-43-22-38M22-38Q31-43 41-37'),
  worried: line('M-42-31Q-33-38-24-40M24-40Q33-38 42-31')
};

function head(p, id) {
  const eyes = p.eyes || ['open', 'open'], g = p.gaze || [3, 0];
  return `<g transform="translate(${p.at[0]} ${p.at[1]}) rotate(${p.tilt})">` +
    [-1, 1].map(s => `<circle cx="${s * 53}" cy="-39" r="15" fill="${C.body}" stroke="${C.ink}" stroke-width="${W}"/><circle cx="${s * 52}" cy="-38" r="7.500" fill="${C.deep}"/>`).join('') +
    `<clipPath id="${id}"><path d="${HEAD}"/></clipPath><path d="${HEAD}" fill="${C.body}"/>` +
    `<ellipse cy="36" rx="64" ry="30" fill="${C.soft}" clip-path="url(#${id})"/>` +
    line(HEAD) + line(p.halfWhiskers ? WHISK_R : WHISKERS) +
    [-31, 31].map(x => `<circle cx="${x}" cy="-6" r="20" fill="${C.paper}" stroke="${C.ink}" stroke-width="${W}"/>`).join('') +
    line('M-11-9Q0-16 11-9M-51-9L-62-11M51-9L62-11') +
    EYES[eyes[0]](-31, g) + EYES[eyes[1]](31, g) +
    BROWS[p.brows || 'none'] +
    `<path d="M-10 7Q-10 2 0 2Q10 2 10 7Q9 16 0 17Q-9 16-10 7Z" fill="${C.ink}"/>` +
    MOUTHS[p.mouth || 'smile'] + '</g>';
}

// ---------- arms: two bones of fixed length, so no pose can stretch one ----------
function armPath(side, hand, bend) {
  const s = [side * 38, 78];
  let dx = hand[0] - s[0], dy = hand[1] - s[1], d = Math.hypot(dx, dy);
  if (d > BONE * 2 + 0.01) throw new Error(`Hand out of reach: ${hand} (${r1(d)})`);
  const h = Math.sqrt(Math.max(0, BONE * BONE - d * d / 4));
  const e = [(s[0] + hand[0]) / 2 + bend * h * dy / d, (s[1] + hand[1]) / 2 - bend * h * dx / d];
  const at = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const p = at(s, e, 0.15), q = at(e, hand, 0.85), f = v => v.map(r1).join(' ');
  const l = Math.hypot(e[0] - s[0], e[1] - s[1]), n = [(s[1] - e[1]) / l, (e[0] - s[0]) / l], o = (ARM + W) / 2;
  return { d: `M${f(s)}L${f(p)}Q${f(e)} ${f(q)}L${f(hand)}`, ends: [1, -1].map(k => [s[0] + k * o * n[0], s[1] + k * o * n[1]].map(r1)) };
}
const arm = a => {
  const { d, ends } = armPath(...a), [x, y] = a[1];
  return `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="${ARM + 2 * W}" stroke-linejoin="round"/><path d="M${x} ${y}h.1" stroke="${C.ink}" stroke-width="${ARM + 2 * W}" stroke-linecap="round"/>` +
    ends.map(c => `<circle cx="${c[0]}" cy="${c[1]}" r="${W / 2}" fill="${C.ink}"/>`).join('') +
    `<path d="${d}" fill="none" stroke="${C.body}" stroke-width="${ARM}" stroke-linecap="round" stroke-linejoin="round"/>`;
};

// ---------- props ----------
const g = (x, y, rot, s) => `<g transform="translate(${x} ${y}) rotate(${rot})">${s}</g>`;
const PAGE = 'M-19-29Q-23-29-23-25V25Q-23 29-19 29H19Q23 29 23 25V-16L10-29Z';
export const props = {
  page: (x, y, rot, mark = 'lines') => g(x, y, rot, shape(PAGE, C.white) + line('M10-29V-20Q10-16 14-16H23') +
    (mark === 'tick' ? `<path d="M-11 6L-3 14L12-4" fill="none" stroke="${C.ink}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M-11 6L-3 14L12-4" fill="none" stroke="${C.sun}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`
      : `<path d="M-12-6H6M-12 5H12M-12 16H4" stroke="${C.deep}" stroke-width="5" stroke-linecap="round"/>`)),
  // The glass sits at (0,0); its handle points down.
  glass: (x, y, rot, eye = '', end = 80) => g(x, y, rot,
    `<path d="M0 30V${end}" stroke="${C.ink}" stroke-width="17" stroke-linecap="round"/><path d="M0 40V${end}" stroke="${C.sun}" stroke-width="8" stroke-linecap="round"/>` +
    `<circle r="25" fill="${C.paper}" stroke="${C.ink}" stroke-width="${6 + 2 * W}"/><circle r="25" fill="none" stroke="${C.deep}" stroke-width="6"/>` +
    (eye || `<path d="M-12-4Q-10-12-3-13" fill="none" stroke="${C.body}" stroke-width="5" stroke-linecap="round"/>`)),
  mug: (x, y) => g(x, y, 0, shape('M-38-18H38Q37 21 13 21H-13Q-37 21-38-18Z', C.sun) + line('M-7-28Q-11-33-7-38M7-28Q3-33 7-38')),
  question: (x, y, rot) => g(x, y, rot, [[C.ink, 16], [C.sun, 7.5]].map(([c, w]) => `<path d="M-11-14Q-10-26 1-26Q13-26 13-15Q13-7 5-3Q1 0 1 7M1 20V20.100" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')),
  bang: (x, y, rot) => g(x, y, rot, [[C.ink, 18], [C.sun, 9]].map(([c, w]) => `<path d="M0-24V2M0 20V20.100" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`).join('')),
  ticks: (x, y, rot) => g(x, y, rot, line('M-12 0L-16-8M0-4V-14M12 0L16-8'))
};

// ---------- moods ----------
// arms: [side, hand, bend]. back = behind the body, front = over the body, over = over the head too.
const P = (o) => Object.assign({ at: [0, 0], tilt: 0, back: [], front: [], over: [], held: '', heldBack: '', heldOver: '', extra: '' }, o);
export const MOODS = {
  full: P({ back: [[-1, [-93, 98], -1]], heldBack: props.glass(-117, 41, -23), front: [[1, [25, 126], 1]], held: props.page(-1, 105, 8) }),
  ready: P({ front: [[-1, [-60, 134], -1], [1, [60, 134], 1]] }),
  welcome: P({ tilt: -4, mouth: 'open', front: [[-1, [-60, 134], -1]], back: [[1, [99, 44], 1]], extra: props.ticks(122, 14, 40) }),
  searching: P({ halfWhiskers: true, eyes: ['open', 'squint'], mouth: 'flat', front: [[1, [60, 134], 1]], over: [[-1, [-72, 45], 1]],
    heldOver: props.glass(-33, -5, 38, `<g transform="rotate(-38)"><ellipse rx="10.500" ry="12.500" fill="${C.ink}"/><circle cx="4" cy="-5" r="3.600" fill="${C.white}"/></g>`, 64) }),
  working: P({ gaze: [1, 4], held: g(0, 93, 9, shape('M-19-29H19Q23-29 23-25V29H-23V-25Q-23-29-19-29Z', C.white)) + props.page(-1, 104, -5), front: [[-1, [-32, 130], -1], [1, [32, 131], 1]] }),
  waiting: P({ eyes: ['rest', 'rest'], held: props.mug(0, 108), front: [[-1, [-31, 116], -1], [1, [31, 116], 1]] }),
  'needs-you': P({ gaze: [3, -1], brows: 'up', mouth: 'flat', front: [[-1, [-60, 134], -1]], back: [[1, [98, 46], 1]], extra: props.bang(110, -14, 8) }),
  success: P({ at: [0, -3], eyes: ['happy', 'happy'], mouth: 'open', back: [[-1, [-100, 56], -1], [1, [101, 60], 1]], heldBack: props.page(108, 25, 9, 'tick') }),
  confused: P({ halfWhiskers: true, at: [4, 2], tilt: 9, brows: 'worried', mouth: 'wobble', gaze: [4, -2], front: [[1, [60, 134], 1]], over: [[-1, [-70, 18], 1]], extra: props.question(96, -50, 12) }),
  sorry: P({ at: [0, 9], tilt: -3, brows: 'worried', mouth: 'frown', gaze: [0, 4], front: [[-1, [-15, 118], -1], [1, [15, 118], 1]] })
};

const plainStroke = s => s.replace(/<clipPath.*?<\/clipPath>/g, '').replace(/ clip-path="[^"]*"/g, '');
// The rim is the same drawing in one pale colour with a thicker line.
function rim(s) {
  return '<g>' + plainStroke(s).replace(/fill="#[0-9A-F]{6}"/g, `fill="${C.paper}"`)
    .replace(/stroke="#[0-9A-F]{6}"/g, `stroke="${C.paper}"`)
    .replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${r1(Number(w) + RIM)}"`)
    .replace(/<ellipse cy="36"[^>]*>/g, '') + '</g>';
}

export function figure(name) {
  const p = MOODS[name];
  return shape(TAIL, C.body) + p.heldBack + p.back.map(arm).join('') +
    `<path d="${BODY}" fill="${C.body}"/><ellipse cy="116" rx="39" ry="47" fill="${C.soft}"/>` + line(BODY) +
    [-36, 36].map(x => `<ellipse cx="${x}" cy="170" rx="24" ry="10.500" fill="${C.body}" stroke="${C.ink}" stroke-width="${W}"/>`).join('') +
    p.held + p.front.map(arm).join('') + head(p, 'h-' + name) + p.heldOver + p.over.map(arm).join('') + p.extra;
}

const doc = (vb, title, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="${title}">${body.replace(/(\.\d)0+(?=\D)/g, '$1')}</svg>\n`;

export function moodSvg(name) {
  const f = figure(name);
  return doc('-160 -92 320 284', 'Libroo the otter: ' + name.replace('-', ' '), rim(f) + f);
}
const face = (p = {}) => head(P(p), 'h');
export function headSvg() { const f = face(); return doc('-86 -72 172 134', 'Libroo', rim(f) + f); }
export function iconSvg() {
  // 128 px store icon: 96 px of art inside a 16 px clear margin, as the store asks.
  return doc('0 0 128 128', 'Libroo', `<rect x="8" y="8" width="112" height="112" rx="28" fill="${C.deep}"/><g transform="translate(64 68) scale(.64)">${face()}</g>`);
}
export function iconSmallSvg() {   // 32 and 48 px: no whiskers, a bolder line
  const s = face().replace(line(WHISKERS), '').replace(/stroke-width="4.5"/g, 'stroke-width="7.5"');
  return doc('-74 -68 148 128', 'Libroo', s);
}
export function icon16Svg() {      // drawn for the 16 px grid: head, ears, glasses, nose
  const o = `stroke="${C.ink}" stroke-width="1"`;
  return doc('0 0 16 16', 'Libroo', `<circle cx="2.700" cy="4" r="1.900" fill="${C.deep}" ${o}/><circle cx="13.300" cy="4" r="1.900" fill="${C.deep}" ${o}/>` +
    `<path d="M.8 9C.8 4.600 3.800 1.700 8 1.700S15.200 4.600 15.200 9C15.200 12.600 12 14.300 8 14.300S.8 12.600.8 9Z" fill="${C.body}" ${o}/>` +
    `<path d="M2.200 11.200Q8 8.600 13.800 11.200Q12 13.800 8 13.800T2.200 11.200Z" fill="${C.soft}"/><path d="M6.900 7.400H9.100" stroke="${C.ink}" stroke-width="1"/>` +
    [4.6, 11.4].map(x => `<circle cx="${x}" cy="7.500" r="2.400" fill="${C.white}" stroke="${C.ink}" stroke-width="1"/><circle cx="${x}" cy="7.500" r=".9" fill="${C.ink}"/>`).join('') +
    `<ellipse cx="8" cy="11.300" rx="1.500" ry="1" fill="${C.ink}"/>`);
}
export function monoSvg() {        // one colour: dark shapes, clear gaps
  const s = `<g fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="${HEAD}"/><path d="M-61-25A15 15 0 1 1-41-49M61-25A15 15 0 1 0 41-49"/><circle cx="-31" cy="-6" r="20"/><circle cx="31" cy="-6" r="20"/><path d="M-11-9Q0-16 11-9M-51-9L-62-11M51-9L62-11M-18 23Q-17 32-9 32Q0 32 0 22Q0 32 9 32Q17 32 18 23"/></g><g fill="currentColor"><circle cx="-28" cy="-5" r="7"/><circle cx="34" cy="-5" r="7"/><ellipse cy="9" rx="10" ry="7.500"/></g>`;
  return doc('-76 -70 152 130', 'Libroo', s);
}
export function lockupSvg(word, credit, dark) {
  const text = dark ? C.paper : C.ink, f = face();
  return doc('0 0 470 134', 'Libroo by theenix', `<g transform="translate(86 72)">${rim(f)}${f}</g><g fill="${text}"><path transform="translate(182 84)" d="${word}"/><path transform="translate(186 116)" d="${credit}"/></g>`);
}

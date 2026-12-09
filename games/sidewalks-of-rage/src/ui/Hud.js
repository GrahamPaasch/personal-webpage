// The in-game HUD (spec 007 D1, D6, D11; contract: specs/007-v3-curve-heroes-skill/client-contracts.md "src/ui/Hud.js").
//
//   const hud = new Hud(scene, { touch });    builds every HUD object (setScrollFactor(0), depth 2000+)
//   hud.update(view, now)                     every frame; a texture is redrawn only when what it shows changed
//   hud.toast(text, color, ms) · hud.feed(text, color) · hud.banner({ winner, route, headline, sub })
//   hud.setTitleVisible(bool)
//
// Layout at 960x540. Chrome is pixel art on the 3 px art grid; lettering is a pixel font at 2 px per font pixel.
//   top centre   THE CURVE, the headline: a live epidemic chart of the last minute, scrolling. Its height is `curve`.
//                The area under the line is teal below the dashed capacity line and orange above it. The ceiling is
//                Team Rogan's goal (his face sits there, top right), the floor Team Fauci's (bottom left). The side
//                gutters hold each team's errand pips, filling toward that team's goal; the x-axis strip is the street
//                minimap (fighters, errand props, the camera window, the bandwagon tinted by its rider). A rotating
//                exponential-growth caption (or a toast) hangs underneath. The stakes badge sits inside the chart.
//   bottom left  the player card (top left on touch layouts, away from the thumbs): portrait, name, HP pips, guard,
//                special meter with the special's name, status chips above it, the contextual hint on top.
//   top right    the kill feed: max 4 lines, fading (below the MUTE / PICK chips on touch layouts).
//   centre       the round-end tabloid front page; the title card while spectating.
// Words come from src/content/satire.js. Strings it does not have yet live in DEFAULT_STR below; a SATIRE.hud block
// with the same keys overrides them.
import { buildPortrait } from '../art/sprites.js';
import { SATIRE, TYPE_INFO, pick } from '../content/satire.js';
import { LEAD } from '../shared/roster.js';

const VW = 960;
const VH = 540;
const A = 3;            // one art pixel = 3 screen px (PIXEL)
const DEPTH = 2000;

// ------------------------------------------------------------------ palette (anchors from client-contracts.md)
const INK = '#14101c';
const PAPER = '#f4e9c9';
const TEXT = '#fff6dc';
const GOLD = '#ffd23f';
const DANGER = '#ff4d5a';
const MUTED = '#b3a9cc';
const GUARD = '#8fb4ff'; // the BLOCK button's blue
const TEAM = {
  fauci: { main: '#2ec4c6', dark: '#156e7a', light: '#a8f0ea', deep: '#10262e', hex: 0x2ec4c6 },
  rogan: { main: '#f0842c', dark: '#9c4a12', light: '#ffc27a', deep: '#2c1912', hex: 0xf0842c }
};
const UI = { body: '#1b1526', hi: '#4b3f66', lo: '#2a2139', slot: '#2e2540', sep: '#0e0b15' };
const PLOT = {
  hiBg: '#1f1420', loBg: '#101b25', hiGrid: '#2c1c2b', loGrid: '#182835',
  hot: '#9c4a12', hotMid: '#b8581a', hotEdge: '#dc6f22', hotLine: '#ffc27a',
  cool: '#156e7a', coolMid: '#18808a', coolEdge: '#1f9ba0', coolLine: '#a8f0ea', coolDeep: '#115e69',
  cap: '#bdb093', capText: '#b5aa8f', label: '#6e6390'
};
const MAP = { walk: '#2b2438', street: '#17121f', curb: '#241d30', view: '#2a2340', edge: '#8d82ad' };

// ------------------------------------------------------------------ words
const up = (s) => String(s ?? '').toUpperCase();
const DEFAULT_STR = {
  capacity: up(SATIRE.curve?.capacity || 'Capacity'),
  chart: up(SATIRE.curve?.label || 'Cases'),
  stakes: 'EXPONENTIAL GROWTH',
  key: 'K',
  touchKey: 'SPEC',
  ready: 'READY',
  dead: up(SATIRE.respawn?.title || 'Respawning'),
  back: 'BACK IN',
  hint: {
    errand: 'STAND STILL: RUN THE ERRAND',
    errandBusy: "RUNNING THE ERRAND. DON'T GET HIT!",
    wagon: up(SATIRE.wagonHud?.idle || 'Stand still: ride the bandwagon'),
    'wagon-hero': up(SATIRE.wagonHud?.heroNo || 'Runners only'),
    promote: 'GET PROMOTED TO HERO',
    held: 'GRABBED! MASH ANY BUTTON!',
    boxed: 'QUARANTINED: MASH TO BREAK OUT',
    horse: 'HORSE MODE: NO CONTROL. WAIT IT OUT'
  },
  status: {
    slow: 'SLOWED', haste: 'HASTE', dmgUp: 'DAMAGE UP', dmgDown: 'DAMAGE DOWN', shield: 'SHIELDED', silence: 'MUFFLED',
    hijack: 'HIJACKED', horse: 'HORSE MODE', quarantine: 'QUARANTINED', flat: 'FLATTENED', regen: 'REGENERATING',
    armor: 'ARMORED', meterFreeze: 'ACCOUNT FROZEN', gof: 'GAIN OF FUNCTION', hedged: 'HEDGED: PENDING PEER REVIEW',
    certain: 'CERTAIN: 100%'
  },
  masthead: 'THE DAILY DOUBLING',
  edition: 'LATE EDITION · STILL TWO WEEKS IN · FREE',
  joinTouch: 'TAP TO START ARGUING',
  live: 'LIVE NOW: {humans} HUMANS + {bots} BOTS',
  liveOne: 'LIVE NOW: 1 HUMAN + {bots} BOTS'
};
function merge(base, over) {
  if (!over || typeof over !== 'object') return base;
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] ? merge(base[k], v) : v;
  return out;
}
const STR = merge(DEFAULT_STR, SATIRE.hud);
const CAPTIONS = SATIRE.curve?.captions || {};
const caption = (cat) => up(pick(CAPTIONS[cat] && CAPTIONS[cat].length ? CAPTIONS[cat] : CAPTIONS.mid || ['']));

// ------------------------------------------------------------------ pixel fonts
// Glyph rows top to bottom, '#' = on. SMALL is a 3x5 caps face (M, N, W widened for legibility), BIG a 5x7 caps face
// with tabular digits. Both are proportional: a glyph advances its own width plus one.
const SMALL_T = {
  A: '.#./#.#/###/#.#/#.#', B: '##./#.#/##./#.#/##.', C: '.##/#../#../#../.##', D: '##./#.#/#.#/#.#/##.',
  E: '###/#../##./#../###', F: '###/#../##./#../#..', G: '.##/#../#.#/#.#/.##', H: '#.#/#.#/###/#.#/#.#',
  I: '###/.#./.#./.#./###', J: '..#/..#/..#/#.#/.#.', K: '#.#/#.#/##./#.#/#.#', L: '#../#../#../#../###',
  M: '#...#/##.##/#.#.#/#...#/#...#', N: '#..#/##.#/#.##/#..#/#..#', O: '.#./#.#/#.#/#.#/.#.',
  P: '##./#.#/##./#../#..', Q: '.#./#.#/#.#/##./.##', R: '##./#.#/##./#.#/#.#', S: '.##/#../.#./..#/##.',
  T: '###/.#./.#./.#./.#.', U: '#.#/#.#/#.#/#.#/###', V: '#.#/#.#/#.#/#.#/.#.', W: '#...#/#...#/#.#.#/##.##/#...#',
  X: '#.#/#.#/.#./#.#/#.#', Y: '#.#/#.#/.#./.#./.#.', Z: '###/..#/.#./#../###',
  0: '###/#.#/#.#/#.#/###', 1: '.#./##./.#./.#./###', 2: '##./..#/.#./#../###', 3: '##./..#/.#./..#/##.',
  4: '#.#/#.#/###/..#/..#', 5: '###/#../##./..#/##.', 6: '.##/#../###/#.#/###', 7: '###/..#/.#./.#./.#.',
  8: '###/#.#/###/#.#/###', 9: '###/#.#/###/..#/##.',
  '.': ['.', '.', '.', '.', '#'], ',': ['..', '..', '..', '.#', '#.'], '!': ['#', '#', '#', '.', '#'],
  '?': '##./..#/.#./.../.#.', ':': ['.', '#', '.', '#', '.'], ';': ['..', '.#', '..', '.#', '#.'],
  "'": ['#', '#', '.', '.', '.'], '"': '#.#/#.#/.../.../...', '-': '.../.../###/.../...', '+': '.../.#./###/.#./...',
  '*': '#.#/.#./#.#/.../...', '/': '..#/..#/.#./#../#..', '&': '.#../#.#./.#../#.##/.##.', '%': '#.#/..#/.#./#../#.#',
  '$': '.##/##./.#./.##/##.', '#': '#.#/###/#.#/###/#.#', '(': ['.#', '#.', '#.', '#.', '.#'], ')': ['#.', '.#', '.#', '.#', '#.'],
  '<': '..#/.#./#../.#./..#', '>': '#../.#./..#/.#./#..', '=': '.../###/.../###/...', '_': '.../.../.../.../###',
  '·': ['.', '.', '#', '.', '.'], '×': '.../#.#/.#./#.#/...', '▶': '#../##./###/##./#..'
};
const BIG_T = {
  A: '.###./#...#/#...#/#####/#...#/#...#/#...#', B: '####./#...#/#...#/####./#...#/#...#/####.',
  C: '.###./#...#/#..../#..../#..../#...#/.###.', D: '####./#...#/#...#/#...#/#...#/#...#/####.',
  E: '#####/#..../#..../####./#..../#..../#####', F: '#####/#..../#..../####./#..../#..../#....',
  G: '.###./#...#/#..../#.###/#...#/#...#/.####', H: '#...#/#...#/#...#/#####/#...#/#...#/#...#',
  I: '###/.#./.#./.#./.#./.#./###', J: '..###/...#./...#./...#./...#./#..#./.##..',
  K: '#...#/#..#./#.#../##.../#.#../#..#./#...#', L: '#..../#..../#..../#..../#..../#..../#####',
  M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', N: '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#',
  O: '.###./#...#/#...#/#...#/#...#/#...#/.###.', P: '####./#...#/#...#/####./#..../#..../#....',
  Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', R: '####./#...#/#...#/####./#.#../#..#./#...#',
  S: '.####/#..../#..../.###./....#/....#/####.', T: '#####/..#../..#../..#../..#../..#../..#..',
  U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.', V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
  W: '#...#/#...#/#...#/#.#.#/#.#.#/#.#.#/.#.#.', X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./..#../..#../..#../..#..', Z: '#####/....#/...#./..#../.#.../#..../#####',
  0: '.###./#...#/#..##/#.#.#/##..#/#...#/.###.', 1: '..#../.##../..#../..#../..#../..#../.###.',
  2: '.###./#...#/....#/...#./..#../.#.../#####', 3: '####./....#/....#/.###./....#/....#/####.',
  4: '...#./..##./.#.#./#..#./#####/...#./...#.', 5: '#####/#..../####./....#/....#/#...#/.###.',
  6: '.###./#..../#..../####./#...#/#...#/.###.', 7: '#####/....#/...#./..#../.#.../.#.../.#...',
  8: '.###./#...#/#...#/.###./#...#/#...#/.###.', 9: '.###./#...#/#...#/.####/....#/....#/.###.',
  '.': ['.', '.', '.', '.', '.', '.', '#'], ',': ['..', '..', '..', '..', '..', '.#', '#.'],
  '!': ['#', '#', '#', '#', '#', '.', '#'], '?': '.###./#...#/....#/...#./..#../...../..#..',
  ':': ['.', '.', '#', '.', '.', '#', '.'], ';': ['..', '..', '.#', '..', '..', '.#', '#.'],
  "'": ['#', '#', '.', '.', '.', '.', '.'], '"': '#.#/#.#/.../.../.../.../...',
  '-': '..../..../..../####/..../..../....', '+': '...../..#../..#../#####/..#../..#../.....',
  '*': '#.#/.#./#.#/.../.../.../...', '/': '....#/....#/...#./..#../.#.../#..../#....',
  '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#', '%': '##..#/##.#./...#./..#../.#.../.#.##/#..##',
  '$': '..#../.####/#.#../.###./..#.#/####./..#..', '#': '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.',
  '(': '..#/.#./#../#../#../.#./..#', ')': '#../.#./..#/..#/..#/.#./#..',
  '<': '...#/..#./.#../#.../.#../..#./...#', '>': '#.../.#../..#./...#/..#./.#../#...',
  '=': '..../..../####/..../####/..../....', '_': '...../...../...../...../...../...../#####',
  '·': ['.', '.', '.', '#', '.', '.', '.'], '×': '...../...../#...#/.#.#./..#../.#.#./#...#',
  '▶': '#.../##../###./####/###./##../#...'
};
function compileFont(h, space, table) {
  const g = {};
  for (const [ch, def] of Object.entries(table)) {
    const rows = Array.isArray(def) ? def : def.split('/');
    const px = [];
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x += 1) if (r[x] === '#') px.push(x, y); });
    g[ch] = { w: Math.max(...rows.map((r) => r.length)), px };
  }
  g[' '] = { w: space, px: [] };
  return { h, g };
}
const SMALL = compileFont(5, 2, SMALL_T);
const BIG = compileFont(7, 3, BIG_T);
const norm = (s) => up(s).replace(/[’‘`]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...');

// Width in screen px. o: { f: SMALL | BIG, s: px per font px, bold }
function textW(str, o = {}) {
  const f = o.f || SMALL; const b = o.bold ? 1 : 0;
  let w = 0;
  for (const ch of norm(str)) w += (f.g[ch] || f.g[' ']).w + b + 1;
  return w ? (w - 1) * (o.s || 2) : 0;
}
// Pixel text. o: { f, s, c: fill, c2 + split: fill of the rows from `split` down (two-tone), ol: outline colour (null =
// none, default ink), sh: drop-shadow colour (one font px lower), bold, align: 'left' | 'center' | 'right' }.
// The outline and shadow take one font px around the glyphs. Returns the text width.
function text(ctx, str, x, y, o = {}) {
  const f = o.f || SMALL; const s = o.s || 2; const b = o.bold ? 1 : 0;
  const t = norm(str);
  const w = textW(t, o);
  let x0 = x;
  if (o.align === 'center') x0 = x - Math.floor(w / 2);
  else if (o.align === 'right') x0 = x - w;
  x0 = Math.round(x0);
  const y0 = Math.round(y);
  const pts = [];
  let cx = 0;
  for (const ch of t) {
    const gl = f.g[ch] || f.g[' '];
    for (let i = 0; i < gl.px.length; i += 2) {
      pts.push(cx + gl.px[i], gl.px[i + 1]);
      if (b) pts.push(cx + gl.px[i] + 1, gl.px[i + 1]);
    }
    cx += gl.w + b + 1;
  }
  const ol = o.ol === undefined ? INK : o.ol;
  if (o.sh) { ctx.fillStyle = o.sh; for (let i = 0; i < pts.length; i += 2) ctx.fillRect(x0 + (pts[i] - 1) * s, y0 + pts[i + 1] * s, 3 * s, 3 * s); }
  if (ol) { ctx.fillStyle = ol; for (let i = 0; i < pts.length; i += 2) ctx.fillRect(x0 + (pts[i] - 1) * s, y0 + (pts[i + 1] - 1) * s, 3 * s, 3 * s); }
  ctx.fillStyle = o.c || TEXT;
  for (let i = 0; i < pts.length; i += 2) if (!o.c2 || pts[i + 1] < o.split) ctx.fillRect(x0 + pts[i] * s, y0 + pts[i + 1] * s, s, s);
  if (o.c2) { ctx.fillStyle = o.c2; for (let i = 0; i < pts.length; i += 2) if (pts[i + 1] >= o.split) ctx.fillRect(x0 + pts[i] * s, y0 + pts[i + 1] * s, s, s); }
  return w;
}
// Shorten to fit maxW, ending in a period ("PROF. HORSEP.").
function squeeze(str, maxW, o) {
  let s = norm(str);
  if (textW(s, o) <= maxW) return s;
  while (s.length > 1 && textW(`${s}.`, o) > maxW) s = s.slice(0, -1).trimEnd();
  return `${s}.`;
}
// Greedy word wrap into lines no wider than maxW.
function wrap(str, maxW, o) {
  const lines = [];
  let cur = '';
  for (const word of norm(str).split(/\s+/).filter(Boolean)) {
    const t = cur ? `${cur} ${word}` : word;
    if (!cur || textW(t, o) <= maxW) cur = t; else { lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ------------------------------------------------------------------ drawing helpers
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d = 0) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? d : Number(v));
// rectangle in art px
function R(ctx, x, y, w, h, c) { if (w <= 0 || h <= 0) return; ctx.fillStyle = c; ctx.fillRect(x * A, y * A, w * A, h * A); }
// A chunky panel in art px: ink outline with cut corners, a lit rim (top/left) and a shaded rim (bottom/right).
function panel(ctx, x, y, w, h, o = {}) {
  R(ctx, x + 1, y, w - 2, h, INK);
  R(ctx, x, y + 1, w, h - 2, INK);
  R(ctx, x + 1, y + 1, w - 2, h - 2, o.hi || UI.hi);
  R(ctx, x + 2, y + h - 2, w - 3, 1, o.lo || UI.lo);
  R(ctx, x + w - 2, y + 2, 1, h - 3, o.lo || UI.lo);
  R(ctx, x + 2, y + 2, w - 4, h - 4, o.body || UI.body);
}
// a translucent backing plate with cut corners (screen px), for text over the busy street
function plate(ctx, x, y, w, h, c = 'rgba(20, 16, 28, 0.72)') {
  ctx.fillStyle = c;
  ctx.fillRect(x + 2, y, w - 4, h);
  ctx.fillRect(x, y + 2, 2, h - 4);
  ctx.fillRect(x + w - 2, y + 2, 2, h - 4);
}
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}
// 5x5 art-px icons: '.' = clear, other letters index the palette.
const ICONS = {
  slow: { r: ['aaaaa', '.bbb.', '..b..', '.aba.', 'aaaaa'], p: { a: '#ffc27a', b: PAPER } },
  haste: { r: ['..aa.', '.aa..', 'aaaaa', '..aa.', '.aa..'], p: { a: GOLD } },
  dmgUp: { r: ['..a..', '.aaa.', 'aaaaa', '..a..', '..a..'], p: { a: DANGER } },
  dmgDown: { r: ['..a..', '..a..', 'aaaaa', '.aaa.', '..a..'], p: { a: GUARD } },
  shield: { r: ['aaaaa', 'abbba', 'abbba', '.aba.', '..a..'], p: { a: '#a8f0ea', b: '#2ec4c6' } },
  silence: { r: ['c...c', 'aaaaa', 'abbba', 'aaaaa', 'c...c'], p: { a: PAPER, b: '#8fd8e8', c: '#9a90b8' } },
  hijack: { r: ['....a', '....a', '..a.a', '..a.a', 'a.a.a'], p: { a: '#8be28b' } },
  horse: { r: ['aa.aa', 'a...a', 'b...b', 'a...a', '.aaa.'], p: { a: '#c0c8d8', b: '#6f7890' } },
  quarantine: { r: ['..a..', '.aaa.', 'aaaaa', '.aba.', '.aba.'], p: { a: PAPER, b: '#156e7a' } },
  flat: { r: ['.....', '.....', 'aaaaa', 'bbbbb', '.....'], p: { a: '#ffc27a', b: '#9c4a12' } },
  regen: { r: ['..a..', '..a..', 'aaaaa', '..a..', '..a..'], p: { a: '#8be28b' } },
  armor: { r: ['.aaa.', 'aaaaa', 'a.a.a', 'aaaaa', 'a...a'], p: { a: '#c0c8d8' } },
  meterFreeze: { r: ['a.a.a', '.aaa.', 'aa.aa', '.aaa.', 'a.a.a'], p: { a: '#a8e4ff' } },
  gof: { r: ['.aaa.', '..a..', '.aba.', 'abbba', 'abbba'], p: { a: '#c0c8d8', b: '#8be28b' } },
  hedged: { r: ['..aa.', '.aaaa', 'aaaaa', 'aaaaa', '.....'], p: { a: '#d8d4e8' } },
  certain: { r: ['....a', '...aa', 'a.aa.', 'aaa..', '.a...'], p: { a: GOLD } },
  unknown: { r: ['.aaa.', '...a.', '..a..', '.....', '..a..'], p: { a: TEXT } }
};
const BUFFS = new Set(['haste', 'dmgUp', 'shield', 'regen', 'armor', 'gof', 'certain']);
const ROUTE_ICONS = {
  curve: { r: ['......o', '.....o.', '....o..', '..tt...', 'tt.....'], p: { t: '#2ec4c6', o: '#f0842c' } },
  errands: { r: ['tt.oo', '.....', 'tt.oo', '.....', 'tt.oo'], p: { t: '#2ec4c6', o: '#f0842c' } },
  wagon: { r: ['.gggg.', 'gggggg', 'g.gg.g', '.p..p.'], p: { g: GOLD, p: PAPER } }
};
function icon(ctx, ic, x, y) {
  ic.r.forEach((row, j) => { for (let i = 0; i < row.length; i += 1) if (row[i] !== '.') R(ctx, x + i, y + j, 1, 1, ic.p[row[i]]); });
}

// Portraits: buildPortrait(key) is a 32x32 head-and-shoulders canvas; the HUD crops the head.
const CROP = { x: 4, y: 1, w: 24, h: 24 };
const portraits = new Map();
function portrait(key, grey = false) {
  const id = `${key}|${grey ? 1 : 0}`;
  if (portraits.has(id)) return portraits.get(id);
  let out = null;
  try {
    const src = grey ? portrait(key, false) : buildPortrait(key);
    if (src && grey) {
      const { c, ctx } = makeCanvas(src.width, src.height);
      ctx.drawImage(src, 0, 0);
      const img = ctx.getImageData(0, 0, src.width, src.height);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) { const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) * 0.55 + 18; d[i] = l; d[i + 1] = l; d[i + 2] = l + 10; }
      ctx.putImageData(img, 0, 0);
      out = c;
    } else out = src;
  } catch (e) { out = null; }
  portraits.set(id, out);
  return out;
}

// One HUD texture: a canvas the size of what it shows, displayed 1:1 at integer screen coordinates.
let UID = 0;
class Layer {
  constructor(scene, w, h, depth) {
    UID += 1;
    this.key = `__hud${UID}`;
    this.w = w; this.h = h;
    this.tex = scene.textures.createCanvas(this.key, w, h);
    this.ctx = this.tex.context;
    this.ctx.imageSmoothingEnabled = false;
    this.img = scene.add.image(0, 0, this.key).setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
    this.sig = undefined;
  }
  // redraw only when the signature changed; returns true when it did
  draw(sig, paint) {
    if (sig === this.sig) return false;
    this.sig = sig;
    this.ctx.clearRect(0, 0, this.w, this.h);
    paint(this.ctx);
    this.tex.refresh();
    return true;
  }
  at(x, y) { const X = Math.round(x); const Y = Math.round(y); if (this.img.x !== X || this.img.y !== Y) this.img.setPosition(X, Y); return this; }
  show(on) { if (this.img.visible !== on) this.img.setVisible(on); return this; }
  alpha(a) { const v = clamp(a, 0, 1); if (this.img.alpha !== v) this.img.setAlpha(v); return this; }
  destroy() { this.img.destroy(); this.tex.destroy(); }
}

// ------------------------------------------------------------------ geometry (screen px unless noted)
// The chart panel is 122 x 32 art px: frame 2 | Fauci gutter 10 | sep 1 | plot 96 | sep 1 | Rogan gutter 10 | frame 2,
// and rows frame 2 | plot 21 | sep 1 | minimap 6 | frame 2.
const CHART = { x: 297, y: 6, w: 122, h: 32 };
const PLOT_W = 96;
const PLOT_H = 21;                // odd, so 50 sits exactly on a row
const CAP_ROW = 10;               // the capacity line (curve 50)
const HEAD = PLOT_W - 2;          // column of the live value (one column of room for the marker)
const SAMPLE_MS = 625;            // one column per 0.625 s: the plot shows the last ~60 s
const PLOT_X = CHART.x + 13 * A;  // 336
const PLOT_Y = CHART.y + 2 * A;   // 12
const MAP_X = CHART.x + 2 * A;    // 303
const MAP_Y = CHART.y + 24 * A;   // 78
const MAP_W = 118;                // art px
const CHART_BOTTOM = CHART.y + CHART.h * A; // 102
const CARD_W = 97;                // art px (89 on touch layouts, where the card shares the top edge with the chart)
const CARD_W_TOUCH = 89;
const CARD_H = 28;
const FEED_MAX = 4;
const FEED_MS = 5200;
const FEED_CANVAS = 420;
const FEED_W = VW - 6 - (CHART.x + CHART.w * A + 6); // what fits between the chart and the right edge
const FEED_VERBS = (SATIRE.feedVerbs || []).map(up).sort((a, b) => b.length - a.length);
const BANNER_MS = 4300;

export default class Hud {
  constructor(scene, { touch = false } = {}) {
    this.scene = scene;
    this.touch = Boolean(touch);
    this.layers = [];
    const L = (w, h, d) => { const l = new Layer(scene, w, h, DEPTH + d); this.layers.push(l); return l; };

    // title card (lowest: it dims the street, never the chart)
    this.dim = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH);
    this.dim.fillStyle(0x14101c, 0.42).fillRect(0, 0, VW, VH);
    this.logoL = L(520, 52, 40);
    this.titleL = L(560, 200, 40);
    this.joinL = L(560, 22, 41);
    this.titleOn = false;
    this.titleA = 0;

    // the chart
    this.frameL = L(CHART.w * A, CHART.h * A, 10).at(CHART.x, CHART.y);
    this.frameL.draw('static', (ctx) => this.paintFrame(ctx));
    this.plotL = L(PLOT_W * A, PLOT_H * A, 11).at(PLOT_X, PLOT_Y);
    this.gutL = L(10 * A, PLOT_H * A, 11).at(CHART.x + 2 * A, PLOT_Y);
    this.gutR = L(10 * A, PLOT_H * A, 11).at(CHART.x + 110 * A, PLOT_Y);
    this.mapL = L(MAP_W * A, 6 * A, 11).at(MAP_X, MAP_Y);
    this.ringL = L((PLOT_W + 2) * A, (PLOT_H + 2) * A, 12).at(PLOT_X - A, PLOT_Y - A).alpha(0);
    this.capL = L(640, 18, 12).at(VW / 2 - 320, CHART_BOTTOM + 3);
    this.toastL = L(720, 22, 13).at(VW / 2 - 360, CHART_BOTTOM + 1).show(false);

    // the player card
    this.cardW = this.touch ? CARD_W_TOUCH : CARD_W;
    this.infoW = (this.cardW - 30) * A; // the name / special column, screen px
    this.cardL = L(this.cardW * A, CARD_H * A, 20);
    this.barsL = L(this.infoW, 54, 21);
    this.chipsL = L(300, 27, 20);
    this.chipTextL = L(300, 16, 20);
    this.hintL = L(520, 30, 20);

    // kill feed, connection line, banner
    this.feedL = [];
    for (let i = 0; i < FEED_MAX; i += 1) this.feedL.push(L(420, 16, 30).show(false));
    this.statusL = L(640, 16, 30);
    this.bannerL = L(456, 198, 60).show(false);

    // state
    this.now = 0;
    this.hist = [];
    this.samples = 0;
    this.nextSample = null;
    this.cur = 50;
    this.lastTot = 0;
    this.resetNext = false;
    this.swing = [];
    this.pulseAt = -Infinity;
    this.pulseDir = 0;
    this.stakes = 1;
    this.stakesFlash = -Infinity;
    this.capCat = '';
    this.capAt = -Infinity;
    this.capText = '';
    this.mapAt = -Infinity;
    this.toastS = null;
    this.feeds = [];
    this.bannerS = null;
    this.bannerUntil = -Infinity;
    this.trailHp = 100;
    this.lastHp = 100;
    this.trailHold = -Infinity;
    this.meterFullAt = null;
    this.statusSet = new Set();
    this.chipLabel = null;
    this.hintY = null;
    this.setTitleVisible(false);
  }

  // ================================================================ public API
  update(view, now) {
    if (!view) return;
    const dt = this.started ? clamp(now - this.now, 0, 100) : 16;
    this.started = true;
    this.now = now;
    this.view = view;
    this.updateChart(view, now);
    this.updateCard(view.me || null, now, dt);
    this.updateFeed(now);
    this.updateToast(now);
    this.updateBanner(now);
    this.updateTitle(view, now);
    this.updateStatusLine(view, now);
  }

  // Timed things are stamped with the clock update() is driven by, on the next update (born: null until then).
  toast(msg, color = TEXT, ms = 2200) {
    const t = norm(msg);
    this.toastS = { text: t, color, ms: Math.max(600, num(ms, 2200)), born: null };
    this.toastL.sig = undefined;
    this.toastL.draw('t', (ctx) => {
      const w = textW(t);
      const x = 360 - Math.floor(w / 2);
      plate(ctx, x - 8, 1, w + 16, 18, 'rgba(20, 16, 28, 0.82)');
      text(ctx, t, x, 5, { c: color });
    });
  }

  feed(str, color = TEXT) {
    let layer = this.feedL.find((l) => !this.feeds.some((f) => f.layer === l));
    if (!layer) layer = this.feeds.pop().layer;
    const line = { text: norm(str), color, born: null, layer, y: null };
    this.feeds.unshift(line);
    layer.sig = undefined;
    layer.draw('line', (ctx) => this.paintFeedLine(ctx, line));
    layer.show(false);
  }

  banner({ winner, route, headline, sub } = {}) {
    const w = winner === 'rogan' ? 'rogan' : 'fauci';
    this.bannerS = { winner: w, born: null };
    this.bannerUntil = Infinity; // the chart keeps the final curve while the front page is up, then starts the new round
    this.resetNext = true;
    this.bannerL.sig = undefined;
    this.bannerL.draw('b', (ctx) => this.paintBanner(ctx, w, route || 'curve', headline || '', sub || ''));
    this.bannerL.show(false);
  }

  setTitleVisible(on) {
    this.titleOn = Boolean(on);
  }

  destroy() {
    for (const l of this.layers) l.destroy();
    this.dim.destroy();
    this.layers = [];
  }

  // ================================================================ the chart
  paintFrame(ctx) {
    panel(ctx, 0, 0, CHART.w, CHART.h);
    R(ctx, 2, 2, 10, PLOT_H, TEAM.fauci.deep);
    R(ctx, 110, 2, 10, PLOT_H, TEAM.rogan.deep);
    R(ctx, 12, 2, 1, PLOT_H, UI.sep);
    R(ctx, 109, 2, 1, PLOT_H, UI.sep);
    R(ctx, 2, 23, CHART.w - 4, 1, UI.sep);
  }

  updateChart(view, now) {
    const v = clamp(num(view.curve, 50), 0, 100);
    const er = view.errands || {};
    const ef = Math.max(0, num(er.fauci));
    const eg = Math.max(0, num(er.rogan));
    const goal = Math.max(1, Math.round(num(view.goal, 15)));
    const tot = ef + eg;
    if (tot < this.lastTot) this.resetNext = true; // errands went back down: a new round
    this.lastTot = tot;

    // history: frozen while the round-end front page is up
    if (now >= this.bannerUntil) {
      if (this.resetNext) { this.resetNext = false; this.hist.length = 0; this.swing.length = 0; this.nextSample = now + SAMPLE_MS; this.capAt = -Infinity; }
      if (this.nextSample === null) this.nextSample = now + SAMPLE_MS;
      // a new round starts as a flat line at the current value (never an empty chart)
      if (this.hist.length === 0) for (let i = 0; i < HEAD - 1; i += 1) this.hist.push(v);
      if (now >= this.nextSample) {
        this.hist.push(v);
        if (this.hist.length > HEAD) this.hist.shift();
        this.samples += 1;
        this.nextSample = Math.max(this.nextSample + SAMPLE_MS, now + SAMPLE_MS * 0.5);
      }
      this.cur = v;
      // a hard swing (5+ points within ~1.2 s) pulses the plot's rim in the swing's colour
      if (!this.swing.length || now - this.swing[this.swing.length - 1].t >= 100) { this.swing.push({ t: now, v }); if (this.swing.length > 14) this.swing.shift(); }
      const old = this.swing.find((p) => now - p.t <= 1250) || this.swing[0];
      const d = v - old.v;
      if (Math.abs(d) >= 5 && now - this.pulseAt > 900) { this.pulseAt = now; this.pulseDir = d > 0 ? 1 : -1; this.swing.length = 0; this.swing.push({ t: now, v }); }
    }

    // stakes ("exponential growth")
    const st = Math.max(1, Math.round(num(view.stakes, 1)));
    if (st > this.stakes && this.stakes >= 1 && st >= 2) this.stakesFlash = now + 1500;
    this.stakes = st;

    const pulse = now - this.pulseAt < 650;
    const flash = now < this.stakesFlash ? Math.floor(now / 150) % 2 : 0;
    const headRow = Math.round(((100 - this.cur) / 100) * (PLOT_H - 1));
    this.plotL.draw(`${this.samples}|${headRow}|${this.hist.length}|${st}|${flash}|${pulse ? Math.floor(now / 110) % 2 : -1}`, (ctx) => this.paintPlot(ctx, pulse ? Math.floor(now / 110) % 2 : -1, flash));

    // the pulse ring
    const age = now - this.pulseAt;
    if (age < 650) {
      this.ringL.draw(this.pulseDir > 0 ? 'rogan' : 'fauci', (ctx) => {
        const c = this.pulseDir > 0 ? TEAM.rogan.main : TEAM.fauci.main;
        R(ctx, 0, 0, PLOT_W + 2, 1, c); R(ctx, 0, PLOT_H + 1, PLOT_W + 2, 1, c);
        R(ctx, 0, 0, 1, PLOT_H + 2, c); R(ctx, PLOT_W + 1, 0, 1, PLOT_H + 2, c);
      });
      this.ringL.alpha([1, 0.75, 0.5, 0.25][Math.min(3, Math.floor(age / 163))]);
    } else this.ringL.alpha(0);

    // errand pips (+ the faces on their goal lines)
    const blinkF = goal - ef <= 3 ? Math.floor(now / 380) % 2 : 0;
    const blinkR = goal - eg <= 3 ? Math.floor(now / 380) % 2 : 0;
    // a face hops when the curve is within reach of its goal line
    const hop = Math.floor(now / 320) % 2;
    const hopF = this.cur <= 15 ? hop : 0;
    const hopR = this.cur >= 85 ? hop : 0;
    this.gutL.draw(`${ef}|${goal}|${blinkF}|${hopF}`, (ctx) => this.paintGutter(ctx, 'fauci', ef, goal, blinkF, hopF));
    this.gutR.draw(`${eg}|${goal}|${blinkR}|${hopR}`, (ctx) => this.paintGutter(ctx, 'rogan', eg, goal, blinkR, hopR));

    // minimap, at most ~15 times a second
    if (now - this.mapAt >= 66) {
      this.mapAt = now;
      const m = this.mapModel(view, now);
      this.mapL.draw(m.sig, (ctx) => this.paintMap(ctx, m));
    }

    // caption: a new one every ~8 s, sooner when the curve changes mood
    const cat = this.mood(this.cur);
    if ((cat !== this.capCat && now - this.capAt > 2500) || now - this.capAt > 8000) {
      this.capCat = cat;
      this.capAt = now;
      this.capText = caption(cat);
    }
    const capColor = cat === 'spike' || cat === 'rising' ? TEAM.rogan.light : cat === 'flat' || cat === 'falling' ? TEAM.fauci.light : PAPER;
    this.capL.draw(`${this.capText}|${capColor}`, (ctx) => text(ctx, this.capText, 320, 3, { c: capColor, align: 'center' }));
  }

  // which caption list fits the curve now (with a little hysteresis so it doesn't flicker)
  mood(v) {
    const prev = this.capCat;
    if (v >= 80 || (prev === 'spike' && v >= 74)) return 'spike';
    if (v <= 20 || (prev === 'flat' && v <= 26)) return 'flat';
    const h = this.hist;
    if (h.length >= 8) {
      const d = v - h[h.length - 8];
      if (d >= 7) return 'rising';
      if (d <= -7) return 'falling';
    }
    return 'mid';
  }

  paintPlot(ctx, pulsePhase, flash) {
    const W = PLOT_W; const H = PLOT_H; const CAP = CAP_ROW;
    const row = (v) => Math.round(((100 - clamp(v, 0, 100)) / 100) * (H - 1));
    R(ctx, 0, 0, W, CAP, PLOT.hiBg);
    R(ctx, 0, CAP, W, H - CAP, PLOT.loBg);
    // the time grid scrolls with the history
    const off = this.samples % 12;
    for (let c = HEAD - off; c >= 0; c -= 12) for (let y = 1; y < H - 1; y += 2) R(ctx, c, y, 1, 1, y < CAP ? PLOT.hiGrid : PLOT.loGrid);
    const pts = this.hist.slice(-HEAD);
    pts.push(this.cur);
    const first = HEAD - (pts.length - 1);
    const ys = pts.map(row);
    // the area under the curve: teal below capacity, orange above it; a lit edge, a softer second row, a deeper floor
    for (let i = 0; i < pts.length; i += 1) {
      const c = first + i; const top = ys[i] + 1;
      if (top >= H) continue;
      if (top < CAP) R(ctx, c, top, 1, CAP - top, PLOT.hot);
      const t2 = Math.max(top, CAP);
      R(ctx, c, t2, 1, H - t2, PLOT.cool);
      if (H - 3 >= t2) R(ctx, c, H - 3, 1, 3, PLOT.coolDeep);
      R(ctx, c, top, 1, 1, top < CAP ? PLOT.hotEdge : PLOT.coolEdge);
      if (top + 1 < H - 1) R(ctx, c, top + 1, 1, 1, top + 1 < CAP ? PLOT.hotMid : PLOT.coolMid);
    }
    // goal lines over the area: the ceiling is Team Rogan's, the floor Team Fauci's
    for (let c = 0; c < W; c += 2) { R(ctx, c, 0, 1, 1, TEAM.rogan.dark); R(ctx, c, H - 1, 1, 1, TEAM.fauci.main); }
    // the capacity line, labelled on the line like a contour (left, over the oldest data)
    const capW = textW(STR.capacity);
    const gap0 = 2; const gap1 = Math.ceil((capW + 16) / A);
    for (let c = 0; c < W; c += 4) if (c + 1 < gap0 || c > gap1) R(ctx, c, CAP, 2, 1, c > HEAD - 2 ? PLOT.label : PLOT.cap);
    // the line; a steep step is split between two columns so it reads as a line, not a staircase
    const seg = (c, a, b) => { if (c < 0) return; for (let y = Math.min(a, b); y <= Math.max(a, b); y += 1) R(ctx, c, y, 1, 1, y < CAP ? PLOT.hotLine : PLOT.coolLine); };
    for (let i = 0; i < pts.length; i += 1) {
      const c = first + i; const y = ys[i];
      const yp = i ? ys[i - 1] : y;
      if (Math.abs(y - yp) <= 1) seg(c, y, y);
      else {
        const mid = Math.round((y + yp) / 2);
        if (y > yp) { seg(c - 1, yp, mid - 1); seg(c, mid, y); } else { seg(c - 1, mid + 1, yp); seg(c, y, mid); }
      }
    }
    text(ctx, STR.capacity, gap0 * A + 8, CAP * A - 3, { c: PLOT.capText });
    // the live value: a small diamond that flickers in the swing's colour when the curve lurches
    const hy = ys[ys.length - 1];
    R(ctx, HEAD - 1, hy, 3, 1, INK);
    R(ctx, HEAD, hy - 1, 1, 3, INK);
    const lit = pulsePhase === 1 ? (this.pulseDir > 0 ? TEAM.rogan.main : TEAM.fauci.main) : TEXT;
    R(ctx, HEAD, hy, 1, 1, lit);

    // the stakes badge, labelled as what it is (top left: it is the y-axis multiplier)
    if (this.stakes >= 2) {
      const w1 = text(ctx, `×${this.stakes}`, 6, 3, { f: BIG, c: flash ? TEXT : GOLD });
      text(ctx, STR.stakes, 6 + w1 + 6, 7, { c: flash ? TEXT : '#cfae55' });
    }
  }

  paintGutter(ctx, fac, count, goal, blink, hop) {
    const T = TEAM[fac];
    R(ctx, 0, 0, 10, PLOT_H, T.deep);
    // pips: three columns of little bars, filling toward the team's goal line (Fauci down, Rogan up)
    let cols = 3;
    let rows = Math.ceil(goal / cols);
    while (rows * 2 - 1 > 10 && cols < 8) { cols += 1; rows = Math.ceil(goal / cols); }
    const pw = cols <= 3 ? 2 : 1;
    const bw = cols * (pw + 1) - 1;
    const x0 = Math.floor((10 - bw) / 2);
    const top = fac === 'fauci' ? 1 : PLOT_H - 1 - (rows * 2 - 1);
    for (let i = 0; i < goal; i += 1) {
      const r = Math.floor(i / cols); const c = i % cols;
      const y = top + (fac === 'fauci' ? r : rows - 1 - r) * 2;
      const x = x0 + c * (pw + 1);
      if (i < count) { R(ctx, x, y, pw, 1, T.main); R(ctx, x, y, 1, 1, T.light); } else R(ctx, x, y, pw, 1, i === count && blink ? T.dark : UI.slot);
    }
    // the face on its goal line
    const face = portrait(LEAD[fac] || fac);
    const fy = (fac === 'fauci' ? PLOT_H - 9 : 1) * A - hop * A;
    if (face) ctx.drawImage(face, CROP.x, CROP.y, CROP.w, CROP.h, A, fy, CROP.w, CROP.h);
  }

  mapModel(view, now) {
    const width = Math.max(1, num(view.width, 3840));
    const X = (wx) => clamp(Math.round((num(wx) / width) * (MAP_W - 1)), 0, MAP_W - 1);
    const base = view.base || { fauci: 330, rogan: 3510 };
    const wg = view.wagon || {};
    const rider = wg.rider === 'fauci' || wg.rider === 'rogan' ? wg.rider : null;
    const m = {
      cam0: X(num(view.camX)), cam1: X(num(view.camX) + VW), bf: X(base.fauci), br: X(base.rogan), mid: X(width / 2),
      wx: X(num(wg.x, width / 2)), rider, locked: Boolean(wg.locked), roll: rider ? Math.floor(now / 160) % 2 : 0, near: 0,
      props: (view.props || []).map((p) => [X(p.x), p.faction === 'rogan' ? 1 : 0, p.ready ? 1 : 0]),
      dots: [], me: null
    };
    for (const d of view.dots || []) {
      const e = [X(d.x), d.faction === 'rogan' ? 1 : 0, d.hero ? 1 : 0];
      if (d.me) m.me = e; else m.dots.push(e);
    }
    m.dots.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    // a ridden wagon close to the enemy door: that door blinks in the rider's colour
    const dest = rider === 'fauci' ? m.br : rider === 'rogan' ? m.bf : null;
    if (dest !== null && Math.abs(m.wx - dest) <= 12) m.near = 1 + (Math.floor(now / 250) % 2);
    m.sig = JSON.stringify([m.cam0, m.cam1, m.bf, m.br, m.wx, rider, m.locked, m.roll, m.near, m.props, m.dots, m.me]);
    return m;
  }

  paintMap(ctx, m) {
    const W = MAP_W;
    R(ctx, 0, 0, W, 1, MAP.walk);
    R(ctx, 0, 1, W, 4, MAP.street);
    R(ctx, 0, 5, W, 1, MAP.curb);
    // the camera window
    R(ctx, m.cam0, 0, m.cam1 - m.cam0 + 1, 6, MAP.view);
    R(ctx, m.cam0, 0, 1, 6, MAP.edge);
    R(ctx, m.cam1, 0, 1, 6, MAP.edge);
    // HQ doors at the two ends
    R(ctx, m.bf, 0, 1, 6, TEAM.fauci.main);
    R(ctx, m.br, 0, 1, 6, TEAM.rogan.main);
    if (m.near === 2) { const d = m.rider === 'fauci' ? m.br : m.bf; R(ctx, d - 1, 0, 3, 6, TEAM[m.rider].light); }
    // errand props on the sidewalk row
    for (const [x, r, ready] of m.props) { const T = r ? TEAM.rogan : TEAM.fauci; R(ctx, x - 1, 0, 2, 1, ready ? T.light : T.dark); }
    // the bandwagon race: from the start (mid-street) to the wagon, in the colour of whoever it favours
    const lead = m.wx > m.mid ? TEAM.fauci : m.wx < m.mid ? TEAM.rogan : null;
    if (lead) R(ctx, Math.min(m.mid, m.wx), 5, Math.abs(m.wx - m.mid) + 1, 1, m.rider ? lead.main : lead.dark);
    R(ctx, m.mid, 5, 1, 1, GOLD);
    // fighters (heroes are taller than runners)
    for (const [x, r, hero] of m.dots) R(ctx, x, hero ? 2 : 3, 1, hero ? 2 : 1, r ? TEAM.rogan.main : TEAM.fauci.main);
    // the bandwagon, tinted by its rider; it leaves a little trail while it rolls
    const wc = m.locked ? '#6b6280' : m.rider ? TEAM[m.rider].main : PAPER;
    const x = m.wx;
    if (m.rider) { const back = m.rider === 'fauci' ? -1 : 1; R(ctx, x + back * (3 + m.roll), 3, 1, 1, TEAM[m.rider].light); }
    R(ctx, x - 1, 1, 3, 1, wc);
    R(ctx, x - 2, 2, 5, 2, wc);
    R(ctx, x - 1, 2, 1, 1, m.locked ? '#4a4258' : INK);
    R(ctx, x + 1, 2, 1, 1, m.locked ? '#4a4258' : INK);
    R(ctx, x - 1, 4, 1, 1, INK);
    R(ctx, x + 1, 4, 1, 1, INK);
    // me, on top: a gold post
    if (m.me) { R(ctx, m.me[0], 1, 1, 4, GOLD); R(ctx, m.me[0], 0, 1, 1, TEXT); }
  }

  // ================================================================ the player card
  updateCard(me, now, dt) {
    const on = Boolean(me);
    for (const l of [this.cardL, this.barsL, this.chipsL, this.chipTextL, this.hintL]) l.show(on);
    if (!on) { this.statusSet.clear(); this.chipLabel = null; return; }
    const info = TYPE_INFO[me.type] || {};
    const fac = me.faction === 'rogan' ? 'rogan' : 'fauci';
    const alive = me.alive !== false;
    const cx = 6;
    const cy = this.touch ? 6 : VH - 6 - CARD_H * A;
    this.cardL.at(cx, cy);
    this.barsL.at(cx + 84, cy + 27);
    this.cardL.draw(`${me.type}|${fac}|${alive}`, (ctx) => this.paintCard(ctx, me.type, fac, info, alive));

    // bars: HP (with a damage trail), guard, special meter (shimmers when ready)
    const hp = clamp(num(me.hp, 100), 0, 100);
    if (hp >= this.trailHp || !alive) this.trailHp = hp;
    else if (hp < this.lastHp) this.trailHold = now + 320;
    if (now > this.trailHold && this.trailHp > hp) this.trailHp = Math.max(hp, this.trailHp - dt * 0.09);
    this.lastHp = hp;
    const guard = clamp(num(me.guard, 100), 0, 100);
    const meter = clamp(num(me.meter, 0), 0, 100);
    const full = alive && meter >= 100;
    if (full && this.meterFullAt === null) this.meterFullAt = now;
    if (!full) this.meterFullAt = null;
    const low = alive && hp <= 25;
    const shine = full ? Math.floor(((now - this.meterFullAt) % 1400) / 56) : -1;
    const intro = full && now - this.meterFullAt < 700 ? Math.floor((now - this.meterFullAt) / 117) % 2 : 0;
    const sec = alive ? 0 : Math.max(0, Math.ceil(num(me.respawnIn) / 1000));
    const q = (v, n) => Math.round((v / 100) * n);
    this.barsL.draw([me.type, alive, q(hp, 50), q(this.trailHp, 50), q(guard, 59), q(meter, 59), shine, intro, low ? Math.floor(now / 260) % 2 : -1, sec, this.touch].join('|'),
      (ctx) => this.paintBars(ctx, { info, fac, alive, hp, trail: this.trailHp, guard, meter, full, shine, intro, low: low ? Math.floor(now / 260) % 2 : -1, sec }));

    // status chips (a new status also shows its name for a moment)
    const sts = (alive && Array.isArray(me.statuses) ? me.statuses : []).filter(Boolean);
    for (const s of sts) if (!this.statusSet.has(s)) this.chipLabel = { s, until: now + 2600 };
    this.statusSet = new Set(sts);
    if (this.chipLabel && (!this.statusSet.has(this.chipLabel.s) || now > this.chipLabel.until)) this.chipLabel = null;
    const chipsY = this.touch ? cy + CARD_H * A + 3 : cy - 30;
    this.chipsL.at(cx, chipsY);
    this.chipsL.draw(sts.join(','), (ctx) => sts.slice(0, 9).forEach((s, i) => this.paintChip(ctx, s, i * 10, 0)));
    const lab = this.chipLabel;
    this.chipTextL.at(cx + Math.min(9, sts.length) * 30 + 3, chipsY + 6);
    this.chipTextL.draw(lab ? `${lab.s}` : '', (ctx) => { if (lab) text(ctx, STR.status[lab.s] || up(lab.s), 2, 2, { c: BUFFS.has(lab.s) ? GOLD : '#ff8a93' }); });
    this.chipTextL.alpha(lab ? clamp((lab.until - now) / 400, 0, 1) : 0);

    // contextual hint (+ the errand channel bar)
    const use = alive && me.useProgress !== null && me.useProgress !== undefined ? clamp(num(me.useProgress), 0, 100) : null;
    const hint = alive ? (use !== null && (!me.hint || me.hint === 'errand') ? 'errandBusy' : me.hint || null) : null;
    const hy = this.touch ? chipsY + (sts.length ? 30 : 0) : (sts.length ? chipsY : cy) - 30;
    this.hintY = this.hintY === null ? hy : this.hintY + clamp(hy - this.hintY, -4, 4);
    this.hintL.at(cx, this.hintY);
    this.hintL.draw(`${hint}|${use === null ? -1 : Math.round(use / 2)}|${fac}`, (ctx) => this.paintHint(ctx, hint, use, fac));
  }

  paintCard(ctx, type, fac, info, alive) {
    const T = TEAM[fac];
    panel(ctx, 0, 0, this.cardW, CARD_H, { body: 'rgba(27, 21, 38, 0.94)' });
    // portrait: the head at 3x on a halftone of the team colour
    R(ctx, 2, 2, 24, 24, alive ? T.dark : '#2a2533');
    for (let y = 2; y < 26; y += 2) for (let x = 2 + (y % 4 === 2 ? 0 : 1); x < 26; x += 2) R(ctx, x, y, 1, 1, alive ? T.deep : '#221e2b');
    const pic = portrait(type, !alive);
    if (pic) ctx.drawImage(pic, CROP.x, CROP.y, CROP.w, CROP.h, 2 * A, 2 * A, CROP.w * A, CROP.h * A);
    R(ctx, 26, 2, 1, 24, INK);
    R(ctx, 2, 25, 24, 1, alive ? T.main : '#4a4258');
    // name: the big face when it fits, the small one when it doesn't
    const name = up(info.name || type);
    const maxW = this.infoW;
    if (textW(name, { f: BIG }) <= maxW) text(ctx, name, 28 * A, 9, { f: BIG, c: alive ? T.light : MUTED });
    else text(ctx, squeeze(name, maxW), 28 * A, 12, { c: alive ? T.light : MUTED });
  }

  paintBars(ctx, b) {
    if (!b.alive) {
      text(ctx, STR.dead, 0, 4, { c: MUTED });
      const w = text(ctx, STR.back, 0, 30, { c: PAPER });
      text(ctx, String(b.sec), w + 8, 24, { f: BIG, s: 3, c: GOLD });
      return;
    }
    const BW = 59; // art px: HP, guard and meter bars share this width
    // HP pips: ten chunky pips of 10 HP; the bit just lost lingers white for a moment
    for (let i = 0; i < 10; i += 1) {
      const x = i * 6;
      const fill = clamp(Math.round((b.hp - i * 10) / 2), 0, 5);
      const trail = clamp(Math.round((b.trail - i * 10) / 2), 0, 5);
      R(ctx, x, 1, 5, 3, UI.slot);
      if (trail > fill) R(ctx, x + fill, 1, trail - fill, 3, TEXT);
      if (fill) {
        const red = b.low >= 0;
        R(ctx, x, 1, fill, 3, red ? (b.low ? DANGER : '#c22f3d') : GOLD);
        R(ctx, x, 1, fill, 1, red ? '#ff8a93' : '#ffe98a');
        R(ctx, x, 3, fill, 1, red ? '#8e1e2a' : '#c9961c');
      }
    }
    // guard
    R(ctx, 0, 5, BW, 1, UI.slot);
    R(ctx, 0, 5, Math.round((b.guard / 100) * BW), 1, b.guard < 30 ? '#ff8a93' : GUARD);
    // special: its name above the meter; when it is ready the meter turns gold, shimmers and shows its button
    const T = TEAM[b.fac];
    text(ctx, squeeze(up(b.info.special || ''), this.infoW), 0, 24, { c: b.full ? (b.intro ? TEXT : GOLD) : MUTED });
    if (b.full) {
      const key = this.touch ? STR.touchKey : STR.key;
      const kw = textW(key) + 8;
      const kx = Math.min(BW * A + 6, this.infoW - kw);
      const bw = Math.min(BW, Math.floor((kx - 4) / A));
      R(ctx, 0, 13, bw, 2, GOLD);
      R(ctx, 0, 13, bw, 1, '#ffe98a');
      if (b.shine >= 0 && b.shine * 3 < bw) R(ctx, b.shine * 3, 13, 2, 2, TEXT);
      plate(ctx, kx, 34, kw, 16, this.touch ? DANGER : PAPER);
      text(ctx, key, kx + 4, 37, { c: this.touch ? TEXT : INK, ol: null });
    } else {
      const w = Math.round((b.meter / 100) * BW);
      R(ctx, 0, 13, BW, 2, UI.slot);
      R(ctx, 0, 13, w, 2, T.main);
      R(ctx, 0, 13, w, 1, T.light);
    }
  }

  paintChip(ctx, s, x, y) {
    const ic = ICONS[s] || ICONS.unknown;
    R(ctx, x + 1, y, 7, 9, INK);
    R(ctx, x, y + 1, 9, 7, INK);
    R(ctx, x + 1, y + 1, 7, 7, BUFFS.has(s) ? '#7a6420' : '#6e2230');
    R(ctx, x + 2, y + 2, 5, 5, '#1b1526');
    icon(ctx, ic, x + 2, y + 2);
  }

  paintHint(ctx, hint, use, fac) {
    if (!hint) return;
    const msg = STR.hint[hint] || '';
    if (!msg) return;
    const key = this.touch ? STR.touchKey : STR.key;
    const urgent = hint === 'held' || hint === 'boxed' || hint === 'horse';
    const c = urgent ? '#ff8a93' : hint === 'wagon-hero' ? MUTED : GOLD;
    let x = 4;
    const kw = hint === 'promote' ? textW(key) + 8 : 0;
    const w = textW(msg) + (kw ? kw + 6 : 0) + textW('▶') + 6;
    plate(ctx, 0, 0, w + 10, use !== null ? 30 : 18);
    x += text(ctx, '▶', x, 4, { c }) + 6;
    if (kw) { plate(ctx, x - 2, 1, kw, 16, this.touch ? DANGER : PAPER); text(ctx, key, x + 2, 4, { c: this.touch ? TEXT : INK, ol: null }); x += kw + 4; }
    text(ctx, msg, x, 4, { c });
    if (use !== null) {
      const bw = Math.max(60, w - 6);
      ctx.fillStyle = UI.slot; ctx.fillRect(4, 20, bw, 6);
      ctx.fillStyle = TEAM[fac].main; ctx.fillRect(4, 20, Math.round((use / 100) * bw / 3) * 3, 6);
      ctx.fillStyle = TEAM[fac].light; ctx.fillRect(4, 20, Math.round((use / 100) * bw / 3) * 3, 3);
    }
  }

  // ================================================================ kill feed, toast, status line
  // "<ATTACKER> <verb> <VICTIM>": names in team colours, the verb muted. A line has to fit between the chart and the
  // screen edge, so long ones lose the verb (an arrow instead), then the victim's and attacker's titles, then letters.
  paintFeedLine(ctx, line) {
    const maxW = FEED_W - 12;
    const t = line.text;
    const foe = line.color === TEAM.fauci.main ? TEAM.rogan.main : line.color === TEAM.rogan.main ? TEAM.fauci.main : TEXT;
    let segs = null;
    for (const v of FEED_VERBS) {
      const i = t.indexOf(` ${v} `);
      if (i <= 0) continue;
      let a = t.slice(0, i); let verb = v; let b = t.slice(i + v.length + 2);
      const width = () => textW(`${a} ${verb} ${b}`);
      if (width() > maxW) verb = '▶';
      if (width() > maxW) b = b.replace(/^[A-Z]{2,5}\. /, '');
      if (width() > maxW) a = a.replace(/^[A-Z]{2,5}\. /, '');
      const room = maxW - textW(` ${verb} `);
      if (width() > maxW) { const half = Math.floor(room / 2); if (textW(a) > half && textW(b) > half) { a = squeeze(a, half); b = squeeze(b, room - textW(a)); } else if (textW(a) > textW(b)) a = squeeze(a, room - textW(b)); else b = squeeze(b, room - textW(a)); }
      segs = [[a, line.color], [verb, MUTED], [b, foe]];
      break;
    }
    if (!segs) segs = [[squeeze(t, maxW), line.color]];
    const full = segs.map((s) => s[0]).join(' ');
    const w = textW(full);
    const x0 = FEED_CANVAS - 6 - w;
    plate(ctx, x0 - 6, 0, w + 12, 16, 'rgba(20, 16, 28, 0.62)');
    let prefix = '';
    segs.forEach(([s, c], i) => {
      if (i) prefix += ' ';
      text(ctx, s, i ? x0 + textW(prefix) + 2 : x0, 3, { c });
      prefix += s;
    });
  }

  updateFeed(now) {
    const top = this.touch ? 42 : 6;
    this.feeds = this.feeds.filter((f) => {
      if (f.born === null) f.born = now;
      if (now - f.born > FEED_MS) { f.layer.show(false); return false; }
      return true;
    });
    this.feeds.forEach((f, i) => {
      const ty = top + i * 17;
      f.y = f.y === null ? ty : f.y + clamp(ty - f.y, -3, 3);
      const age = now - f.born;
      const slide = age < 140 ? Math.round((1 - age / 140) * 4) * 3 : 0;
      f.layer.show(true).at(VW - FEED_CANVAS - 6 + slide, f.y).alpha(age > FEED_MS - 600 ? (FEED_MS - age) / 600 : age < 140 ? 0.5 + age / 280 : 1);
    });
  }

  updateToast(now) {
    const t = this.toastS;
    if (t && t.born === null) t.born = now;
    if (!t || now >= t.born + t.ms) {
      this.toastS = null;
      this.toastL.show(false);
      this.capL.alpha(1);
      return;
    }
    const age = now - t.born;
    const left = t.born + t.ms - now;
    const a = age < 120 ? age / 120 : left < 260 ? left / 260 : 1;
    this.toastL.show(true).alpha(a).at(VW / 2 - 360, CHART_BOTTOM + 2 + (age < 120 ? -3 : 0));
    this.capL.alpha(1 - a);
  }

  updateStatusLine(view, now) {
    const mode = view.mode || 'online';
    const msg = up(view.status || '');
    this.statusL.show(Boolean(msg));
    if (!msg) return;
    const blink = mode === 'connecting' ? Math.floor(now / 450) % 2 : 1;
    const c = mode === 'offline' ? '#ff8a93' : mode === 'connecting' ? GOLD : MUTED;
    this.statusL.at(VW / 2 - 320, this.titleOn ? 474 : VH - 22);
    this.statusL.draw(`${msg}|${mode}|${blink}`, (ctx) => {
      const w = textW(msg) + 14;
      const x = 320 - Math.floor(w / 2);
      plate(ctx, x - 6, 0, w + 12, 16);
      if (blink) { ctx.fillStyle = c; ctx.fillRect(x, 5, 6, 6); }
      text(ctx, msg, x + 14, 3, { c: mode === 'online' ? MUTED : PAPER });
    });
  }

  // ================================================================ round-end front page
  paintBanner(ctx, winner, route, headline, sub) {
    const T = TEAM[winner];
    ctx.fillStyle = 'rgba(14, 10, 20, 0.55)';
    ctx.fillRect(6, 6, 450, 192);
    // the paper (art px: 150 x 64)
    R(ctx, 0, 0, 150, 64, INK);
    R(ctx, 1, 1, 148, 62, PAPER);
    R(ctx, 1, 61, 148, 2, '#e3d3a7');
    // masthead: a red top in the tabloid tradition
    R(ctx, 2, 2, 146, 11, DANGER);
    R(ctx, 2, 12, 146, 1, '#b8303c');
    text(ctx, STR.masthead, 225, 9, { f: BIG, s: 3, bold: true, c: TEXT, align: 'center', sh: '#8e1e2a' });
    // edition line between two rules
    R(ctx, 2, 14, 146, 1, INK);
    text(ctx, STR.edition, 225, 49, { c: '#3a3150', ol: null, align: 'center' });
    R(ctx, 2, 20, 146, 1, INK);
    // the photo: the winning team's face on a halftone of its colour
    R(ctx, 3, 22, 38, 38, INK);
    R(ctx, 4, 23, 36, 36, T.light);
    for (let y = 23; y < 59; y += 2) for (let x = 4 + (y % 4 === 1 ? 0 : 1); x < 40; x += 2) R(ctx, x, y, 1, 1, T.main);
    const pic = portrait(LEAD[winner] || winner);
    if (pic) ctx.drawImage(pic, 0, 0, 32, 32, 6 * A, 27 * A, 96, 96);
    R(ctx, 4, 55, 36, 4, INK);
    text(ctx, (SATIRE.factions?.[winner]?.name || winner), 22 * A, 55 * A + 1, { c: T.light, ol: null, align: 'center' });
    // headline + sub
    const hx = 44 * A;
    const hw = (150 - 47) * A;
    // tabloid type: as big as fits in three lines
    let H = { f: BIG, s: 3, bold: true };
    let lines = wrap(headline, hw, H);
    if (lines.length > 3 || lines.some((l) => textW(l, H) > hw)) { H = { f: BIG, s: 2, bold: true }; lines = wrap(headline, hw, H).slice(0, 3); }
    let y = 23 * A + 2;
    for (const l of lines) { text(ctx, squeeze(l, hw, H), hx, y, { ...H, c: INK, ol: null }); y += H.s * 7 + H.s + 3; }
    y += 2;
    R(ctx, 44, Math.ceil(y / A), 103, 1, INK);
    y = (Math.ceil(y / A) + 2) * A;
    const icn = ROUTE_ICONS[route] || ROUTE_ICONS.curve;
    for (const l of wrap(sub, hw - 30, {}).slice(0, 3)) { text(ctx, l, hx, y, { c: '#3a3150', ol: null }); y += 14; }
    // route stamp, bottom right
    R(ctx, 139, 52, 9, 8, T.main);
    R(ctx, 140, 53, 7, 6, PAPER);
    icon(ctx, { r: icn.r, p: { ...icn.p, g: T.dark, p: INK } }, 140 + Math.floor((7 - icn.r[0].length) / 2), 53 + Math.floor((6 - icn.r.length) / 2));
  }

  updateBanner(now) {
    const b = this.bannerS;
    if (!b) return;
    if (b.born === null) { b.born = now; this.bannerUntil = now + BANNER_MS; this.bannerL.show(true); }
    const t = now - b.born;
    if (t > BANNER_MS) { this.bannerS = null; this.bannerL.show(false); return; }
    const from = b.winner === 'rogan' ? 1 : -1;
    const cx = VW / 2 - 228;
    let off = 0;
    if (t < 360) { const k = t / 360; const e = 1 - Math.pow(1 - k, 3); off = (1 - e) * 720 - Math.sin(k * Math.PI) * 18; }
    else if (t > BANNER_MS - 380) { const k = (t - (BANNER_MS - 380)) / 380; off = -k * k * 720; }
    this.bannerL.at(Math.round((cx + from * off) / A) * A, 162);
  }

  // ================================================================ the title card (spectating)
  updateTitle(view, now) {
    const target = this.titleOn ? 1 : 0;
    this.titleA += clamp(target - this.titleA, -0.08, 0.08);
    const a = this.titleA;
    const on = a > 0.01;
    this.dim.setVisible(on).setAlpha(a);
    for (const l of [this.logoL, this.titleL, this.joinL]) l.show(on);
    if (!on) return;
    this.logoL.at(VW / 2 - 260, 132).alpha(a);
    this.logoL.draw('logo', (ctx) => {
      text(ctx, SATIRE.title || 'SIDEWALKS OF RAGE', 260, 8, { f: BIG, s: 4, bold: true, c: '#ffe98a', c2: GOLD, split: 4, sh: DANGER, align: 'center' });
    });
    const c = view.counts || {};
    const humans = num(c.fauciPlayers) + num(c.roganPlayers);
    const bots = num(c.fauciBots) + num(c.roganBots);
    const goal = Math.max(1, Math.round(num(view.goal, 15)));
    this.titleL.at(VW / 2 - 280, 184).alpha(a);
    this.titleL.draw(`${humans}|${bots}|${goal}`, (ctx) => this.paintTitle(ctx, humans, bots, goal));
    const blink = Math.floor(now / 560) % 2;
    this.joinL.at(VW / 2 - 280, 364).alpha(a * (blink ? 1 : 0.45));
    this.joinL.draw(`${this.touch}`, (ctx) => text(ctx, this.touch ? STR.joinTouch : up(SATIRE.titleText?.joinPrompt || 'Press any key'), 280, 4, { f: BIG, c: GOLD, align: 'center', sh: INK }));
  }

  paintTitle(ctx, humans, bots, goal) {
    const tt = SATIRE.titleText || {};
    text(ctx, SATIRE.tagline || '', 280, 2, { c: PAPER, align: 'center' });
    // the three ways to win (the errand line quotes the live goal, so the screen never lies after a balance pass)
    const rows = (tt.howToWin || []).slice(0, 3).map((r) => (/errand/i.test(r) ? String(r).replace(/\b\d+\b/, String(goal)) : r));
    const keys = ['curve', 'errands', 'wagon'];
    const bw = Math.max(...rows.map((r) => textW(r)), 200) + 18 * A;
    const bx = Math.round((560 - bw) / 2 / A);
    const by = 8;
    const bh = 4 + rows.length * 8;
    panel(ctx, bx, by, Math.round(bw / A), bh, { body: 'rgba(27, 21, 38, 0.9)' });
    rows.forEach((r, i) => {
      const ic = ROUTE_ICONS[keys[i]];
      icon(ctx, ic, bx + 3 + Math.floor((7 - ic.r[0].length) / 2), by + 3 + i * 8 + Math.floor((5 - ic.r.length) / 2) + 1);
      text(ctx, r, (bx + 13) * A, (by + 3 + i * 8) * A + 5, { c: TEXT });
    });
    const y = (by + bh) * A + 10;
    text(ctx, tt.spectating || '', 280, y, { c: MUTED, align: 'center' });
    if (humans + bots > 0) {
      const live = (humans === 1 ? STR.liveOne : STR.live).replace('{humans}', humans).replace('{bots}', bots);
      text(ctx, live, 280, y + 16, { c: MUTED, align: 'center' });
    }
  }
}

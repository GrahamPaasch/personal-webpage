// Character rig: "bobblehead brawler" sprites drawn entirely in code.
// A hand-pixelled 3/4-view head (bitmap rows, several expressions) sits on a body that is posed from joint
// angles / IK targets and rasterised as shaded, tapered limbs with real hands and shoes. Everything is drawn
// facing RIGHT into one sheet; the game mirrors with flipX at draw time. Nothing here is ever bitmap-rotated
// except the head by exactly 90 degrees for the lying frames.
// Pure typed-array rendering (no DOM) so the same code runs in the browser and in Node tooling.
// Authoring guide: specs/007-v3-curve-heroes-skill/character-kit.md
import { OUTLINE } from './pixel.js';

export const FW = 112, FH = 88, AX = 48, AY = 82, COLS = 8;
export const FRAMES = [
  'idle0', 'idle1', 'idle2', 'idle3', 'walk0', 'walk1', 'walk2', 'walk3', 'walk4', 'walk5',
  'l1w', 'l1s', 'l2w', 'l2s', 'l3w', 'l3s', 'lr', 'sw0', 'sw1', 'ss0', 'ss1', 'sh0', 'sh1', 'sr',
  'block0', 'block1', 'dodge', 'hurt0', 'hurt1', 'stun0', 'stun1', 'held0', 'held1', 'fall', 'down', 'getup',
  'jump', 'jk', 'use0', 'use1', 'ride0', 'ride1', 'win0', 'win1', 'ko'
];
export const FI = Object.fromEntries(FRAMES.map((n, i) => [n, i]));

// The frame each frame follows in play: secondary motion (head bob, coat tails, tie, neckwear) trails it.
const PREV = {
  idle0: 'idle3', idle1: 'idle0', idle2: 'idle1', idle3: 'idle2',
  walk0: 'walk5', walk1: 'walk0', walk2: 'walk1', walk3: 'walk2', walk4: 'walk3', walk5: 'walk4',
  l1w: 'idle0', l1s: 'l1w', l2w: 'l1s', l2s: 'l2w', l3w: 'l2s', l3s: 'l3w', lr: 'l3s',
  sw0: 'idle0', sw1: 'sw0', ss0: 'sw1', ss1: 'ss0', sh0: 'ss1', sh1: 'sh0', sr: 'ss1',
  block0: 'idle0', block1: 'block0', dodge: 'idle0', hurt0: 'idle0', hurt1: 'idle0',
  stun0: 'stun1', stun1: 'stun0', held0: 'held1', held1: 'held0', fall: 'hurt0', down: 'down', getup: 'down',
  jump: 'idle0', jk: 'jump', use0: 'idle0', use1: 'use0', ride0: 'ride1', ride1: 'ride0',
  win0: 'win1', win1: 'win0', ko: 'ko'
};

const RAD = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dirv = (a) => [Math.sin(a * RAD), Math.cos(a * RAD)]; // 0 = down, 90 = forward, 180 = up, -90 = back
const LX = -0.55, LY = -0.83; // unit vector pointing at the light (upper left)
const HI = 0.42, LO = -0.3;   // lit thresholds for the highlight / shade tones
const GROUND = AY - 1;        // pixel row of the lowest sole pixel (the outline lands on AY)

// ---------------------------------------------------------------------------------------------- colour
const colCache = new Map();
export function rgba(hex) { // '#rrggbb' -> packed little-endian RGBA with full alpha
  let v = colCache.get(hex);
  if (v !== undefined) return v;
  let h = String(hex).replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16) || 0;
  v = (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
  colCache.set(hex, v);
  return v;
}
function toHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}
function fromHsl(h, s, l) {
  h = ((h % 360) + 360) % 360; s = clamp(s, 0, 1); l = clamp(l, 0, 1);
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}
const hueToward = (h, target, amt) => { const d = ((target - h + 540) % 360) - 180; return h + Math.sign(d) * Math.min(Math.abs(d), amt); };
// One base colour -> the 4-tone material ramp [deep, shade, base, light]: shadows go darker AND cooler, the
// highlight goes lighter and warmer. Pass four hexes instead of one string when you want to hand-pick.
export function ramp(base) {
  const [h, s, l] = toHsl(base);
  const grey = s < 0.06;
  return [
    fromHsl(grey ? 250 : hueToward(h, 255, 24), grey ? 0.16 : s * 1.1 + 0.05, l * 0.46),
    fromHsl(grey ? 245 : hueToward(h, 255, 12), grey ? 0.1 : s * 1.06 + 0.03, l * 0.72),
    base,
    fromHsl(grey ? 50 : hueToward(h, 48, 10), grey ? 0.08 : s * 0.9, Math.min(0.97, l * 1.18 + 0.07))
  ];
}
const GREY = ['#3b3d4d', '#6a6e80', '#9a9fae', '#c9cdd6'];
function materials(pal = {}) {
  const M = {};
  const res = (v, depth) => {
    if (Array.isArray(v)) return (v.length === 4 ? v : ramp(v[Math.min(v.length - 1, 1)])).map(rgba);
    if (typeof v === 'string' && v[0] === '#') return ramp(v).map(rgba);
    if (typeof v === 'string' && pal[v] && depth < 4) return res(pal[v], depth + 1);
    return GREY.map(rgba);
  };
  for (const k of Object.keys(pal)) M[k] = res(pal[k], 0);
  M.skin ||= GREY.map(rgba);
  M.top ||= ramp('#7b8194').map(rgba);
  M.pants ||= ramp('#565b6e').map(rgba);
  M.shoes ||= ramp('#33354a').map(rgba);
  M.shirt ||= ['#8f9bb8', '#c3cee0', '#eef2f7', '#ffffff'].map(rgba);
  return M;
}
const warned = new Set();
const warn = (msg) => { if (!warned.has(msg)) { warned.add(msg); console.warn(`[rig] ${msg}`); } };
function colorRef(v, M) { // '#hex' or 'material.tone' (tone 0..3 = deep, shade, base, light)
  if (v[0] === '#') return rgba(v);
  const [m, t] = v.split('.');
  if (!M[m]) { warn(`unknown material "${m}"`); return rgba('#ff00ff'); }
  return M[m][clamp(Number(t ?? 2), 0, 3)];
}

const rampCache = new Map();
function matRef(v, M) { // material name, '#hex' (auto ramp) or four hexes -> packed 4-tone ramp
  if (Array.isArray(v)) return (v.length === 4 ? v : ramp(v[0])).map(rgba);
  if (typeof v === 'string' && v[0] === '#') { let r = rampCache.get(v); if (!r) { r = ramp(v).map(rgba); rampCache.set(v, r); } return r; }
  if (v && M[v]) return M[v];
  if (v) warn(`unknown material "${v}"`);
  return M.top;
}

// ---------------------------------------------------------------------------------------------- builds
// All lengths in art px. hip/waist/chest/sh = [back, front] half-widths of the torso at four heights.
const BUILDS = {
  std: { thigh: 7.5, shin: 6.5, foot: 10, torso: 14, neck: 1.5, up: 6.5, fore: 6, hip: [5, 5], waist: [4.6, 5], chest: [6, 6.4], sh: [6.4, 5.4], cap: 2, arm: [2.8, 2.3, 2.1], leg: [3.2, 2.6, 2.2], hand: 2.7, hipSep: 1.5, headFwd: 1 },
  small: { thigh: 5.5, shin: 5, foot: 9, torso: 10, neck: 1.5, up: 5.5, fore: 5, hip: [4.6, 4.6], waist: [4.4, 4.6], chest: [5, 5.2], sh: [5.2, 4.4], cap: 2, arm: [2.6, 2.2, 2], leg: [2.9, 2.4, 2.1], hand: 2.6, hipSep: 1.4, headFwd: 1 },
  wide: { thigh: 7.5, shin: 6.5, foot: 11, torso: 15, neck: 0, up: 7, fore: 6.5, hip: [6.2, 6.2], waist: [7, 7.6], chest: [9.4, 9], sh: [10.4, 8.6], cap: 3, arm: [3.9, 3.2, 2.8], leg: [3.8, 3.1, 2.6], hand: 3.2, hipSep: 2.2, headFwd: 1 },
  tall: { thigh: 8.5, shin: 7.5, foot: 10, torso: 15, neck: 2, up: 7, fore: 6.5, hip: [5, 5], waist: [4.6, 5], chest: [6, 6.4], sh: [6.6, 5.6], cap: 2, arm: [2.8, 2.3, 2.1], leg: [3.2, 2.6, 2.2], hand: 2.7, hipSep: 1.5, headFwd: 1 },
  runner: { thigh: 6.5, shin: 6, foot: 9, torso: 11, neck: 1.5, up: 5.5, fore: 5.5, hip: [4.2, 4.2], waist: [3.8, 4.2], chest: [4.8, 5], sh: [5, 4.2], cap: 2, arm: [2.4, 2, 1.8], leg: [2.8, 2.3, 2], hand: 2.4, hipSep: 1.3, headFwd: 1 }
};
function buildOf(spec) {
  const B = { ...(BUILDS[spec.build] || BUILDS.std), ...(spec.body || {}) };
  B.ls = (B.thigh + B.shin) / 14;                 // leg scale for foot targets
  B.stand = B.thigh + B.shin + 3 - 0.7;           // hip height when standing (drop 0)
  B.st = [[0, B.hip[0], B.hip[1]], [0.45, B.waist[0], B.waist[1]], [0.8, B.chest[0], B.chest[1]], [1, B.sh[0], B.sh[1]]];
  return B;
}

// ---------------------------------------------------------------------------------------------- frame buffers
const NPX = FW * FH;
const col = new Uint32Array(NPX); // the frame being built
const grp = new Uint8Array(NPX);  // which body group owns each pixel (for selective inner lines)
const lay = new Uint32Array(NPX); // the part being rasterised
const tix = new Int32Array(NPX);
const solid = new Uint8Array(NPX); // figure + outline, frozen before the effects go on
let tn = 0;
const G = { FARARM: 1, COATBACK: 2, FARLEG: 3, NEARLEG: 4, TORSO: 5, NECK: 6, HEAD: 7, PROP: 8, NEARARM: 9, OVER: 10, EXTRA: 11, WEAR: 12, SKIRT: 13, CORD: 14, PROP2: 15 };
const OUT = rgba(OUTLINE);

function put(x, y, c) {
  if (x < 0 || y < 0 || x >= FW || y >= FH) return;
  const i = y * FW + x;
  if (lay[i] === 0) { tix[tn] = i; tn += 1; }
  lay[i] = c;
}
function sepAt(j, g, sep) { if (lay[j] === 0 && col[j] !== 0 && grp[j] !== g) col[j] = sep; }
// Stamp the current part onto the frame. `sep` draws the selective inner line: a 1px dark rim on whatever
// other body group this part overlaps (never on its own group, never outside the silhouette). `sep` is one
// colour, or a function (part pixel colour -> rim colour) so a part made of several materials (a sleeved arm
// with a bare hand) rims each stretch in its own deep tone.
function commit(g, sep) {
  if (sep) {
    const fn = typeof sep === 'function' ? sep : null;
    for (let k = 0; k < tn; k += 1) {
      const i = tix[k], x = i % FW, s = fn ? fn(lay[i]) : sep;
      if (x > 0) sepAt(i - 1, g, s);
      if (x < FW - 1) sepAt(i + 1, g, s);
      if (i >= FW) sepAt(i - FW, g, s);
      if (i < NPX - FW) sepAt(i + FW, g, s);
    }
  }
  for (let k = 0; k < tn; k += 1) { const i = tix[k]; col[i] = lay[i]; grp[i] = g; lay[i] = 0; }
  tn = 0;
}
const tone3 = (lit) => (lit > HI ? 3 : lit < LO ? 1 : 2);

// Tapered capsule from A (radius ra) to B (radius rb), shaded as a cylinder lit from the upper left.
// zones = [[tStart, ramp, forcedTone?], ...]; dk = far-side limb (one tone darker); mark(t, x, y) = decal.
function seg(ax, ay, ra, bx, by, rb, zones, dk, mark) {
  const rm = Math.max(ra, rb) + 1;
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - rm)), x1 = Math.min(FW - 1, Math.ceil(Math.max(ax, bx) + rm));
  const y0 = Math.max(0, Math.floor(Math.min(ay, by) - rm)), y1 = Math.min(FH - 1, Math.ceil(Math.max(ay, by) + rm));
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, nz = zones.length;
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      let t = L2 > 1e-6 ? ((x - ax) * dx + (y - ay) * dy) / L2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = x - (ax + dx * t), ey = y - (ay + dy * t), r = ra + (rb - ra) * t;
      if (ex * ex + ey * ey > r * r) continue;
      let z = zones[0];
      for (let k = 1; k < nz; k += 1) if (t >= zones[k][0]) z = zones[k];
      let tone = z[2] != null ? z[2] : tone3((ex * LX + ey * LY) / r);
      if (dk && tone > 0) tone -= 1;
      let c = z[1][tone];
      if (mark) { const m = mark(t, x, y, ex, ey, tone); if (m) c = m; }
      put(x, y, c);
    }
  }
}
// Shaded superellipse (p = 2 is an ellipse, higher p is boxier): fists, cups, hoods.
function blob(cx, cy, rx, ry, rmp, dk, p = 2) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y += 1) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
      const ex = (x - cx) / rx, ey = (y - cy) / ry;
      if (Math.abs(ex) ** p + Math.abs(ey) ** p > 1) continue;
      let tone = tone3(ex * LX + ey * LY);
      if (dk && tone > 0) tone -= 1;
      put(x, y, rmp[tone]);
    }
  }
}
// Convex quad a-b-c-d (any winding); fn(x, y) returns the colour.
function quad(a, b, c, d, fn) {
  const P = [a, b, c, d];
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0], d[0]))), x1 = Math.min(FW - 1, Math.ceil(Math.max(a[0], b[0], c[0], d[0])));
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1], d[1]))), y1 = Math.min(FH - 1, Math.ceil(Math.max(a[1], b[1], c[1], d[1])));
  const sg = ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) >= 0 ? 1 : -1;
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      let ok = true;
      for (let k = 0; k < 4 && ok; k += 1) {
        const p = P[k], q = P[(k + 1) % 4];
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        if ((((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) * sg) / len < -0.5) ok = false;
      }
      if (ok) put(x, y, fn(x, y));
    }
  }
}
const distLine = (x, y, p, q) => Math.abs((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1);
// Flexible strip (scarf, whip, chain, tape, lasso) through `pts`: smoothed (Catmull-Rom) unless `taut`, radius
// r0 -> r1, shaded like a limb. A second ramp paints a pattern every `every` px: 'band' (blocks along the
// length), 'stripe' (thin cross lines) or 'dot' (screen-space polka dots).
function strand(pts, r0, r1, mat, mat2, pat, every, dk, taut) {
  let Q = pts;
  if (!taut && pts.length > 2) {
    Q = [];
    for (let i = 0; i < pts.length - 1; i += 1) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2));
      for (let k = 0; k < n; k += 1) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        Q.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3)));
      }
    }
    Q.push(pts[pts.length - 1]);
  }
  const L = [0];
  for (let i = 1; i < Q.length; i += 1) L.push(L[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
  const total = L[L.length - 1] || 1, ev = every || 4;
  for (let i = 1; i < Q.length; i += 1) {
    const a = Q[i - 1], b = Q[i], s0 = L[i - 1], ds = L[i] - s0;
    const mark = !mat2 ? null : (t, x, y, ex, ey, tone) => {
      const sl = s0 + t * ds;
      const on = pat === 'dot' ? (x % ev === 0 && y % ev === 0) : pat === 'stripe' ? (sl % ev) < 1 : Math.floor(sl / ev) % 2 === 1;
      return on ? mat2[tone] : 0;
    };
    seg(a[0], a[1], r0 + (r1 - r0) * (s0 / total), b[0], b[1], r0 + (r1 - r0) * (L[i] / total), [[0, mat]], dk, mark);
  }
}

// ---------------------------------------------------------------------------------------------- heads
// A face is rows of palette characters ('.' or ' ' = transparent). Expressions other than the base are
// usually patches: { on: 'neutral', put: [[x, y, 'row', 'row', ...], ...] } where ' ' keeps the base pixel.
function compileHead(head, M) {
  const pal = { k: OUT, w: rgba('#ffffff') };
  for (const [ch, v] of Object.entries(head.pal || {})) pal[ch] = colorRef(v, M);
  const faces = {};
  const parse = (rows, name) => {
    const h = rows.length, w = Math.max(...rows.map((r) => r.length));
    const px = new Uint32Array(w * h);
    rows.forEach((r, y) => {
      if (r.length !== w) warn(`head "${name}" row ${y} is ${r.length} wide, expected ${w}`);
      for (let x = 0; x < r.length; x += 1) {
        const ch = r[x];
        if (ch === '.' || ch === ' ') continue;
        if (pal[ch] === undefined) { warn(`head "${name}" uses unknown palette char "${ch}"`); continue; }
        px[y * w + x] = pal[ch];
      }
    });
    return { w, h, px };
  };
  const src = head.faces || {};
  for (const [name, f] of Object.entries(src)) if (Array.isArray(f)) faces[name] = parse(f, name);
  for (const [name, f] of Object.entries(src)) {
    if (Array.isArray(f)) continue;
    const base = faces[f.on || 'neutral'];
    if (!base) { warn(`head "${name}" patches unknown face "${f.on}"`); continue; }
    const px = base.px.slice();
    for (const [x0, y0, ...rows] of f.put || []) {
      rows.forEach((r, j) => {
        for (let i = 0; i < r.length; i += 1) {
          const ch = r[i], x = x0 + i, y = y0 + j;
          if (ch === ' ' || x < 0 || y < 0 || x >= base.w || y >= base.h) continue;
          if (ch !== '.' && pal[ch] === undefined) { warn(`head "${name}" uses unknown palette char "${ch}"`); continue; }
          px[y * base.w + x] = ch === '.' ? 0 : pal[ch];
        }
      });
    }
    faces[name] = { w: base.w, h: base.h, px };
  }
  const n = faces.neutral || Object.values(faces)[0];
  let minX = n.w, maxX = 0;
  for (let y = 0; y < n.h; y += 1) for (let x = 0; x < n.w; x += 1) if (n.px[y * n.w + x]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  return { faces, anchor: head.anchor || [Math.floor(n.w / 2), n.h - 2], centre: head.centre || [Math.floor(n.w / 2), Math.floor(n.h / 2)], minX, maxX };
}
const FACE_FALLBACK = { blink: 'neutral', effort: 'neutral', hurt: 'effort', dizzy: 'hurt', grin: 'neutral', special: 'effort', back: 'neutral' };
function faceOf(H, name) {
  let n = name || 'neutral';
  for (let i = 0; i < 4 && !H.faces[n]; i += 1) n = FACE_FALLBACK[n] || 'neutral';
  return H.faces[n] || H.faces.neutral;
}
// rot: 0, 90 (counter-clockwise: lying on the back, crown to the left) or -90. shear: px the crown leans forward.
function drawHead(F, H, hx, hy, rot, shear) {
  const [ax, ay] = H.anchor;
  for (let by = 0; by < F.h; by += 1) {
    const sh = shear ? Math.round(shear * (1 - by / (F.h - 1))) : 0;
    for (let bx = 0; bx < F.w; bx += 1) {
      const c = F.px[by * F.w + bx];
      if (!c) continue;
      const dx = bx - ax + sh, dy = by - ay;
      if (rot === 90) put(hx + dy, hy - dx, c);
      else if (rot === -90) put(hx - dy, hy + dx, c);
      else put(hx + dx, hy + dy, c);
    }
  }
}

// ---------------------------------------------------------------------------------------------- props
// Parts live on the prop's own axis: u runs from the gripping hand (0) toward the business end, v is across
// (+v is the lit side: up when the prop points forward). Rect [u0, u1, v0, v1, colour, when?],
// { ring: [u, v, rOuter, rInner], c, when? } or { disc: [u, v, r], c, when? }. `when` is a pose state flag
// ('pushed') or its negation ('!pushed'). Later parts draw over earlier ones.
// More shapes (object form, all take c, when?, clip?: [u0, u1, v0, v1]): { oval: [u, v, ru, rv] },
// { taper: [u0, u1, halfW0, halfW1], v?: centre } (cones, flares, blades), { poly: [[u, v], ...] } (convex),
// { rect: [u0, u1, v0, v1] }. Colours are '#hex' or 'material.tone'.
function compileProp(prop, M) {
  if (!prop) return null;
  const cref = (v) => (typeof v === 'string' ? colorRef(v, M || {}) : rgba('#ff00ff'));
  const parts = (prop.parts || []).map((p) => {
    if (Array.isArray(p)) return { t: 0, a: p[0], b: p[1], c: p[2], d: p[3], col: cref(p[4]), when: p[5] || null };
    const o = { col: cref(p.c), when: p.when || null, clip: p.clip || null };
    if (p.ring) return { t: 1, a: p.ring[0], b: p.ring[1], c: p.ring[2], d: p.ring[3], ...o };
    if (p.disc) return { t: 2, a: p.disc[0], b: p.disc[1], c: p.disc[2], d: 0, ...o };
    if (p.oval) return { t: 3, a: p.oval[0], b: p.oval[1], c: p.oval[2], d: p.oval[3], ...o };
    if (p.taper) return { t: 4, a: p.taper[0], b: p.taper[1], c: p.taper[2], d: p.taper[3], v: p.v || 0, ...o };
    if (p.poly) return { t: 5, pts: p.poly, ...o };
    if (p.rect) return { t: 0, a: p.rect[0], b: p.rect[1], c: p.rect[2], d: p.rect[3], ...o };
    warn(`unknown prop part ${JSON.stringify(p).slice(0, 60)}`);
    return null;
  }).filter(Boolean);
  let lo = 0, hi = 0, wide = 0;
  for (const p of parts) {
    if (p.t === 0) { lo = Math.min(lo, p.a); hi = Math.max(hi, p.b); wide = Math.max(wide, Math.abs(p.c), Math.abs(p.d)); }
    else if (p.t === 3) { lo = Math.min(lo, p.a - p.c); hi = Math.max(hi, p.a + p.c); wide = Math.max(wide, Math.abs(p.b) + p.d); }
    else if (p.t === 4) { lo = Math.min(lo, p.a); hi = Math.max(hi, p.b); wide = Math.max(wide, Math.abs(p.v) + Math.max(p.c, p.d)); }
    else if (p.t === 5) { for (const q of p.pts) { lo = Math.min(lo, q[0]); hi = Math.max(hi, q[0]); wide = Math.max(wide, Math.abs(q[1])); } }
    else { lo = Math.min(lo, p.a - p.c); hi = Math.max(hi, p.a + p.c); wide = Math.max(wide, Math.abs(p.b) + p.c); }
  }
  return { parts, lo, hi, wide, carry: prop.carry ?? 120, tip: prop.tip ?? hi, hand: prop.hand === 'b' ? 'f' : 'n', sway: prop.sway || 0 };
}
function inPoly(pts, u, v) { // convex, either winding; 0.3 px of slack so thin shapes do not break up
  let sg = 0;
  for (let k = 0; k < pts.length; k += 1) {
    const p = pts[k], q = pts[(k + 1) % pts.length];
    const cr = ((q[0] - p[0]) * (v - p[1]) - (q[1] - p[1]) * (u - p[0])) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1);
    if (cr > 0.3) { if (sg < 0) return false; sg = 1; } else if (cr < -0.3) { if (sg > 0) return false; sg = -1; }
  }
  return true;
}
function drawProp(prop, ox, oy, ang, state) {
  const [ux, uy] = dirv(ang), vx = uy, vy = -ux;
  const ends = [[prop.lo, -prop.wide], [prop.lo, prop.wide], [prop.hi, -prop.wide], [prop.hi, prop.wide]].map(([u, v]) => [ox + ux * u + vx * v, oy + uy * u + vy * v]);
  const x0 = Math.max(0, Math.floor(Math.min(...ends.map((e) => e[0])) - 1)), x1 = Math.min(FW - 1, Math.ceil(Math.max(...ends.map((e) => e[0])) + 1));
  const y0 = Math.max(0, Math.floor(Math.min(...ends.map((e) => e[1])) - 1)), y1 = Math.min(FH - 1, Math.ceil(Math.max(...ends.map((e) => e[1])) + 1));
  const act = prop.parts.filter((p) => !p.when || (p.when[0] === '!' ? !state.includes(p.when.slice(1)) : state.includes(p.when)));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const u = (x - ox) * ux + (y - oy) * uy, v = (x - ox) * vx + (y - oy) * vy;
      for (let k = act.length - 1; k >= 0; k -= 1) {
        const p = act[k];
        let hit;
        if (p.t === 0) hit = u >= p.a - 0.01 && u <= p.b + 0.01 && v >= p.c - 0.01 && v <= p.d + 0.01;
        else if (p.t === 3) hit = ((u - p.a) / p.c) ** 2 + ((v - p.b) / p.d) ** 2 <= 1;
        else if (p.t === 4) hit = u >= p.a - 0.01 && u <= p.b + 0.01 && Math.abs(v - p.v) <= p.c + (p.d - p.c) * ((u - p.a) / ((p.b - p.a) || 1)) + 0.01;
        else if (p.t === 5) hit = inPoly(p.pts, u, v);
        else { const d2 = (u - p.a) ** 2 + (v - p.b) ** 2; hit = d2 <= p.c * p.c && d2 >= p.d * p.d; }
        if (hit && p.clip) hit = u >= p.clip[0] - 0.01 && u <= p.clip[1] + 0.01 && v >= p.clip[2] - 0.01 && v <= p.clip[3] + 0.01;
        if (hit) { put(x, y, p.col); break; }
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------- skeleton
function ik(S, T, l1, l2, pick) {
  let dx = T[0] - S[0], dy = T[1] - S[1], d = Math.hypot(dx, dy) || 1e-3;
  const max = l1 + l2 - 0.05, min = Math.abs(l1 - l2) + 0.05;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; }
  if (d < min) { dx *= min / d; dy *= min / d; d = min; }
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), base = Math.atan2(dy, dx);
  const e1 = [S[0] + Math.cos(base + a) * l1, S[1] + Math.sin(base + a) * l1];
  const e2 = [S[0] + Math.cos(base - a) * l1, S[1] + Math.sin(base - a) * l1];
  return { mid: pick(e1, e2), end: [S[0] + dx, S[1] + dy] };
}
const rnd = (p) => [Math.round(p[0]), Math.round(p[1])];

function solve(P, C, lag, mot) {
  const B = C.B, K = { short: [] };
  const toe = B.foot - 3.4;
  const footLow = (a) => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD); return Math.max(-3.4 * c + 3 * s, toe * c + 3 * s, -2.6 * c - 1.5 * s, 2.2 * c - 1.5 * s); };
  const autoFoot = (shin) => (Math.abs(shin) <= 25 ? 90 : clamp(shin + 80, -90, 180));
  const fkN = Array.isArray(P.fl), fkF = Array.isArray(P.bl);
  const hipX = AX + (P.x || 0);
  let hipY;
  const st = P.stretch || {}; // smear frames: the striking limb is drawn longer ({ fl, bl, fa, ba } factors)
  const fkLeg = (hx, hy, a, fa, z = 1) => {
    const k = [hx + Math.sin(a[0] * RAD) * B.thigh * z, hy + Math.cos(a[0] * RAD) * B.thigh * z];
    return { h: [hx, hy], k, a: [k[0] + Math.sin(a[1] * RAD) * B.shin * z, k[1] + Math.cos(a[1] * RAD) * B.shin * z], fa: fa ?? autoFoot(a[1]) };
  };
  let n, f;
  if (fkN && fkF) {
    n = fkLeg(-B.hipSep, 0, P.fl, P.ff, st.fl); f = fkLeg(B.hipSep, 0, P.bl, P.bf, st.bl);
    hipY = P.hy != null ? GROUND - P.hy : GROUND - Math.max(n.a[1] + footLow(n.fa), f.a[1] + footLow(f.fa)) - (P.lift || 0);
    for (const L of [n, f]) for (const key of ['h', 'k', 'a']) L[key] = [L[key][0] + hipX, L[key][1] + hipY];
  } else {
    hipY = GROUND - (B.stand - (P.drop || 0)) - (P.lift || 0);
    const mk = (side, a, fa, z = 1) => {
      const h = [hipX + side * B.hipSep, hipY];
      if (Array.isArray(a)) return fkLeg(h[0], h[1], a, fa, z);
      const ang = fa ?? 90;
      const T = [AX + (a.x || 0) * B.ls, GROUND - footLow(ang) - (a.y || 0) * B.ls - (P.lift || 0)];
      const r = ik(h, T, B.thigh * z, B.shin * z, (e1, e2) => ((a.knee || 1) * (e1[0] - e2[0]) >= 0 ? e1 : e2));
      return { h, k: r.mid, a: r.end, fa: ang };
    };
    n = mk(-1, P.fl, P.ff, st.fl); f = mk(1, P.bl, P.bf, st.bl);
  }
  for (const L of [n, f]) { L.h = rnd(L.h); L.k = rnd(L.k); L.a = rnd(L.a); }
  K.legN = n; K.legF = f;

  const R = [Math.round(hipX), Math.round(hipY)];
  const la = (P.lean || 0) * RAD, ua = la + (P.bend || 0) * RAD;
  const U0 = [Math.sin(la), -Math.cos(la)], U1 = [Math.sin(ua), -Math.cos(ua)];
  const X0 = [-U0[1], U0[0]], X1 = [-U1[1], U1[0]];
  const T0 = B.torso * 0.45, T1 = B.torso * 0.55 + (P.breath || 0);
  const W = [R[0] + U0[0] * T0, R[1] + U0[1] * T0];
  const N = rnd([W[0] + U1[0] * T1, W[1] + U1[1] * T1]);
  Object.assign(K, { R, W, N, U0, U1, X0, X1, T0, T1 });
  const a0 = B.arm[0], sb = B.sh[0] - a0 + 0.6, sf = B.sh[1] - a0 * 0.8, sd = a0 - 1.2;
  K.shN = rnd([N[0] - X1[0] * sb - U1[0] * sd, N[1] - X1[1] * sb - U1[1] * sd]);
  K.shF = rnd([N[0] + X1[0] * sf - U1[0] * sd, N[1] + X1[1] * sf - U1[1] * sd]);

  // head: the bitmap anchor sits on top of the neck; it never rotates (except the exact 90 for lying frames)
  const H = C.head, hd = P.head || [0, 0], nk = B.cap * 0.5 + B.neck, rot = P.hrot || 0;
  let hx = N[0] + U1[0] * nk + X1[0] * B.headFwd + hd[0] + (lag ? lag.hx : 0);
  let hy = N[1] + U1[1] * nk + X1[1] * B.headFwd - hd[1] + (lag ? lag.hy : 0);
  if (P.lie && rot) hy = GROUND - (rot === 90 ? H.anchor[0] - H.minX : H.maxX - H.anchor[0]) - hd[1];
  hx = Math.round(hx); hy = Math.round(hy);
  const cx = H.centre[0] - H.anchor[0], cy = H.centre[1] - H.anchor[1];
  K.headA = [hx, hy];
  K.head = rot === 90 ? [hx + cy, hy - cx] : rot === -90 ? [hx - cy, hy + cx] : [hx + cx, hy + cy];
  K.neckB = [N[0] + X1[0] * B.headFwd * 0.5, N[1] + X1[1] * B.headFwd * 0.5];

  // arms: [upper, fore] angles, or { at: 'point', dx, dy, bend } to reach a named point (dx forward, dy up)
  const handOff = B.hand * 0.55;
  const pt = (name) => {
    if (Array.isArray(name)) return [AX + name[0], GROUND - name[1]];
    if (name.startsWith('prop:')) { const u = Number(name.slice(5)); return K.prop ? [K.prop.o[0] + K.prop.d[0] * u, K.prop.o[1] + K.prop.d[1] * u] : K.N; }
    if (name.startsWith('prop2:')) { const u = Number(name.slice(6)); return K.prop2 ? [K.prop2.o[0] + K.prop2.d[0] * u, K.prop2.o[1] + K.prop2.d[1] * u] : K.N; }
    switch (name) {
      case 'hip': return R;
      case 'waist': return W;
      case 'chest': return [W[0] + U1[0] * T1 * 0.55, W[1] + U1[1] * T1 * 0.55];
      case 'neck': return N;
      case 'head': return K.head;
      case 'face': return [K.head[0] + 6, K.head[1] + 1];
      case 'shN': return K.shN;
      case 'shF': return K.shF;
      case 'fknee': return n.k;
      case 'bknee': return f.k;
      case 'ffoot': return n.a;
      case 'bfoot': return f.a;
      case 'fhand': return K.armN ? K.armN.hand : K.shN;
      case 'bhand': return K.armF ? K.armF.hand : K.shF;
      case 'tip': return K.prop ? K.prop.tip : K.N;
      case 'tip2': return K.prop2 ? K.prop2.tip : K.N;
      default: warn(`unknown point "${name}"`); return N;
    }
  };
  K.pt = pt;
  // a point spec as poses write it: 'name' | ['name', dx (forward), dy (up)] | [x (forward of the feet), y (above the ground)]
  K.at = (q) => { if (Array.isArray(q) && typeof q[0] === 'string') { const p = pt(q[0]); return [p[0] + (q[1] || 0), p[1] - (q[2] || 0)]; } return pt(q); };
  // which hand holds (or is) a point an arm may reach for: 'n' | 'f' | null (a body point, always there)
  const handF = !!(C.prop && C.prop.hand === 'f');
  const owner = (name) => (typeof name !== 'string' ? null : name === 'fhand' ? 'n' : name === 'bhand' ? 'f'
    : /^(prop:|tip$)/.test(name) ? (handF ? 'f' : 'n') : /^(prop2:|tip2$)/.test(name) ? (handF ? 'n' : 'f') : null);
  const arm = (S, a, z = 1, side = 'n') => {
    let E, Wr, ang;
    const up = B.up * z, fore = B.fore * z;
    if (Array.isArray(a)) {
      const d1 = dirv(a[0]), d2 = dirv(a[1]);
      E = [S[0] + d1[0] * up, S[1] + d1[1] * up];
      Wr = [E[0] + d2[0] * fore, E[1] + d2[1] * fore];
      ang = a[1];
    } else {
      const own = owner(a.at), what = /^(prop2:|tip2$)/.test(a.at) ? 'prop2' : own && /^(prop:|tip$)/.test(a.at) ? 'prop' : null;
      if (own && !(what ? K[what] : a.at === 'fhand' ? K.armN : K.armF)) { // check tool: the target is not there (yet)
        const pv = what === 'prop2' ? P.prop2 : P.prop;
        const why = what && !C[what] ? `there is no ${what}` : what && (pv === null || pv === false) ? `${what === 'prop' ? 'the prop' : 'prop2'} is hidden in this pose`
          : own === side ? 'it is in this same hand' : 'both hands reach for each other';
        K.short.push(`the ${side === 'n' ? 'near' : 'far'} hand aims at "${a.at}" but ${why}: it goes to the ${what ? 'neck' : 'shoulder'} instead`);
      }
      const p = pt(a.at || 'chest');
      const T = [p[0] + (a.dx || 0), p[1] - (a.dy || 0)];
      const pick = a.bend === 'up' ? (e1, e2) => (e1[1] < e2[1] ? e1 : e2)
        : a.bend === 'fwd' ? (e1, e2) => (e1[0] > e2[0] ? e1 : e2)
          : a.bend === 'back' ? (e1, e2) => (e1[0] < e2[0] ? e1 : e2)
            : (e1, e2) => (e1[1] - 0.6 * e1[0] >= e2[1] - 0.6 * e2[0] ? e1 : e2);
      const r = ik(S, T, up, fore + handOff, pick);
      const gap = Math.hypot(T[0] - S[0], T[1] - S[1]) - (up + fore + handOff);
      if (gap > 1.5 && typeof a.at === 'string' && /^(prop|tip|fhand|bhand)/.test(a.at)) { // check tool: a grip that cannot be reached
        const two = /^(prop2:|tip2$)/.test(a.at), q = two ? K.prop2 : /^(prop:|tip$)/.test(a.at) ? K.prop : null, qd = two ? C.prop2 : C.prop;
        const hu = q ? (r.end[0] - q.o[0]) * q.d[0] + (r.end[1] - q.o[1]) * q.d[1] : 0, hv = q ? Math.abs((r.end[0] - q.o[0]) * q.d[1] - (r.end[1] - q.o[1]) * q.d[0]) : 99;
        if (!q || hv > 3 || hu < qd.lo - 1 || hu > qd.hi + 1) K.short.push(`the ${side === 'n' ? 'near' : 'far'} hand cannot reach "${a.at}" (${gap.toFixed(1)}px short) and is not on the prop`);
      }
      E = r.mid;
      const dx = r.end[0] - E[0], dy = r.end[1] - E[1], len = Math.hypot(dx, dy) || 1;
      Wr = [E[0] + (dx / len) * fore, E[1] + (dy / len) * fore];
      ang = Math.atan2(dx, dy) / RAD;
    }
    const d = dirv(ang);
    if (P.lie) { // lying down: arms rest on the ground instead of sinking into it
      E = [E[0], Math.min(E[1], GROUND - B.arm[1])]; Wr = [Wr[0], Math.min(Wr[1], GROUND - B.arm[2])];
      return { S: [S[0], Math.min(S[1], Math.round(GROUND - B.arm[0]))], E: rnd(E), W: rnd(Wr), hand: rnd([Wr[0] + d[0] * handOff, Math.min(Wr[1] + d[1] * handOff, GROUND - B.hand + 0.5)]), ang };
    }
    return { S, E: rnd(E), W: rnd(Wr), hand: rnd([Wr[0] + d[0] * handOff, Wr[1] + d[1] * handOff]), ang };
  };
  const propAt = (def, A, pv) => {
    if (!def || pv === null || pv === false) return undefined;
    // no angle in the pose: the carry angle, plus a pendulum swing that trails the motion for dangling props
    let ang = typeof pv === 'number' ? pv : def.carry + (mot && def.sway ? clamp(-mot.mx * def.sway, -60, 60) : 0);
    const room = GROUND - 1 - A.hand[1]; // a long prop rests its tip on the ground instead of sinking into it
    if (!P.lie && Math.cos(ang * RAD) * def.tip > room) ang = (Math.sin(ang * RAD) < 0 ? -1 : 1) * Math.acos(clamp(room / def.tip, -1, 1)) / RAD;
    const d = dirv(ang);
    return { o: A.hand, ang, d, tip: [A.hand[0] + d[0] * def.tip, A.hand[1] + d[1] * def.tip] };
  };
  const fa = P.fa || [0, 10], ba = P.ba || [8, 24];
  // A hand may reach for the other side (the other hand, or the prop that hand holds), so the side that is reached
  // for is solved first. Default: the prop's hand first (two-handed grips reach for 'prop:u'); prop2 rides in the
  // other hand. When both hands reach for each other one of them falls short (the check tool says which).
  const reach = (a, s) => !Array.isArray(a) && owner(a.at) === s;
  let farFirst = handF;
  if (reach(fa, 'f') && !reach(ba, 'n')) farFirst = true;
  else if (reach(ba, 'n') && !reach(fa, 'f')) farFirst = false;
  const near = () => { K.armN = arm(K.shN, fa, st.fa, 'n'); if (handF) K.prop2 = propAt(C.prop2, K.armN, P.prop2); else K.prop = propAt(C.prop, K.armN, P.prop); };
  const far = () => { K.armF = arm(K.shF, ba, st.ba, 'f'); if (handF) K.prop = propAt(C.prop, K.armF, P.prop); else K.prop2 = propAt(C.prop2, K.armF, P.prop2); };
  if (farFirst) { far(); near(); } else { near(); far(); }
  return K;
}

// ---------------------------------------------------------------------------------------------- body parts
// side: 'n' (near arm) | 'f' (far arm), which picks the glove; far: drawn one tone darker (behind the body)
function drawArm(A, C, far, side) {
  const { B, O, M } = C, skin = M.skin, slv = M[O.sleeveMat] || M.top, kind = O.sleeve;
  const zu = kind === 'none' ? [[0, skin]] : kind === 'short' ? [[0, slv], [0.62, slv, far ? 0 : 1], [0.74, skin]] : [[0, slv]];
  const zf = kind === 'long' ? [[0, slv], [0.8, slv, far ? 0 : 1]] : [[0, skin]];
  const tat = O.tattoo && kind !== 'long' ? O.tattoo : null;
  seg(A.S[0], A.S[1], B.arm[0], A.E[0], A.E[1], B.arm[1], zu, far);
  seg(A.E[0], A.E[1], B.arm[1], A.W[0], A.W[1], B.arm[2], zf, far, tat ? (t, x, y) => (t > 0.16 && t < 0.86 && ((x + 2 * y) % 3 === 0) ? tat[far ? 0 : 1] : 0) : null);
  const gl = C.glove[side];
  if (gl && C.glove.cuff > 0) { // the glove's cuff over the end of the forearm: flared, a dark band at its open end
    const k = 1 - C.glove.cuff, c0 = [A.E[0] + (A.W[0] - A.E[0]) * k, A.E[1] + (A.W[1] - A.E[1]) * k];
    const band = clamp(1.1 / (Math.hypot(A.W[0] - c0[0], A.W[1] - c0[1]) || 1), 0.08, 0.5);
    seg(c0[0], c0[1], B.arm[1] + (B.arm[2] - B.arm[1]) * k + 0.6, A.W[0], A.W[1], B.arm[2] + 0.3, [[0, gl, far ? 0 : 1], [band, gl]], far);
  }
}
// kind: fist (default) | 'open' | 'point' (index finger out along the forearm) | { point: angle } (finger at that
// angle: 180 = raised). A gloved hand is drawn in the glove material at the glove's size.
function drawHand(A, kind, C, far, side) {
  const gl = C.glove[side], skin = gl || C.M.skin, r = gl ? C.glove.r : C.B.hand, [hx, hy] = A.hand, [dx, dy] = dirv(A.ang);
  if (kind === 'open') {
    seg(hx - dx, hy - dy, r * 0.8, hx + dx * 2.4, hy + dy * 2.4, r * 0.62, [[0, skin]], far);
    put(Math.round(hx + dy * r * 0.95), Math.round(hy - dx * r * 0.95), skin[far ? 1 : 2]); // thumb
    return;
  }
  blob(hx, hy, r, r, skin, far, 2.7);
  const pa = kind === 'point' ? A.ang : kind && typeof kind === 'object' && typeof kind.point === 'number' ? kind.point : null;
  if (pa !== null) { // a 1px index finger from inside the fist to ~2.5px past its edge
    const [ux, uy] = dirv(pa);
    seg(hx + ux * (r - 1.2), hy + uy * (r - 1.2), 0.75, hx + ux * (r + 2.5), hy + uy * (r + 2.5), 0.7, [[0, skin]], far);
    return;
  }
  // finger crease on the leading edge of the fist
  const cx = hx + dx * (r - 1.6), cy = hy + dy * (r - 1.6);
  put(Math.round(cx - dy * 0.6), Math.round(cy + dx * 0.6), skin[far ? 0 : 1]);
  put(Math.round(cx - dy * 1.6), Math.round(cy + dx * 1.6), skin[far ? 0 : 1]);
}
function drawShoe(L, C, far) {
  const { B, O, M } = C, mat = M[O.shoes.mat] || M.shoes, sole = O.shoes.sole ? rgba(O.shoes.sole) : mat[0];
  const [ax, ay] = L.a, [ux, uy] = dirv(L.fa), vx = -uy, vy = ux, heel = -3.4, toe = B.foot - 3.4, R = B.foot + 2, pump = O.shoes.kind === 'heel';
  for (let y = ay - R; y <= ay + R; y += 1) {
    for (let x = ax - R; x <= ax + R; x += 1) {
      const a = (x - ax) * ux + (y - ay) * uy, b = (x - ax) * vx + (y - ay) * vy;
      if (b < -1.5 || b > 3.5) continue;
      if (pump) { // court shoe: low cut (the instep shows), pointed toe, spike heel with daylight under the arch
        const ok = b < -0.5 ? false : b < 0.5 ? a <= heel + 1.7 : b < 1.5 ? (a <= heel + 2.6 || (a >= 1.9 && a <= toe - 1.5)) : b < 2.5 ? a <= toe + 0.01 : (a <= heel + 1.2 || (a >= 1.6 && a <= toe - 0.4));
        if (!ok || a < heel - 0.01) continue;
        put(x, y, b > 2.5 ? (far ? mat[0] : sole) : mat[Math.max(0, (b >= 0.5 && b < 1.5 && a > 2.6 ? 3 : a < heel + 1.6 ? 1 : 2) - (far ? 1 : 0))]);
        continue;
      }
      const lo = heel + (b < -0.5 ? 0.9 : 0), hi = b < -0.5 ? 2.2 : b < 0.5 ? 3.5 : b < 1.5 ? toe - 1.3 : toe;
      if (a < lo - 0.01 || a > hi + 0.01) continue;
      let c;
      if (b > 2.5) c = far ? mat[0] : sole;
      else {
        let tone = b < 1.5 && b >= 0.5 && a > 2.6 ? 3 : a < heel + 1.6 || b > 1.5 ? 1 : 2;
        if (far && tone > 0) tone -= 1;
        c = mat[tone];
      }
      put(x, y, c);
    }
  }
}
function drawLeg(L, C, far) {
  const { B, O, M } = C, skin = M[O.legs.hose] || M.skin, mat = M[O.legs.mat] || M.pants, kind = O.legs.kind;
  let zt = kind === 'shorts' ? [[0, mat], [0.66, mat, far ? 0 : 1], [0.78, skin]] : kind === 'bare' ? [[0, skin]] : [[0, mat]];
  let zs = kind === 'pants' ? [[0, mat]] : O.legs.sock ? [[0, skin], [0.7, M[O.legs.sock] || M.shirt]] : [[0, skin]];
  if (kind === 'skirt') { // the cloth follows each thigh down to the hem (the panel between the legs is drawHem)
    const h = O.legs.len / B.thigh, h2 = (O.legs.len - B.thigh) / B.shin;
    zt = h >= 1 ? [[0, mat]] : [[0, mat], [Math.max(0.05, h - 0.14), mat, far ? 0 : 1], [h, skin]];
    if (h2 > 0.08) zs = [[0, mat], [Math.max(0.02, h2 - 0.14), mat, far ? 0 : 1], [Math.min(0.95, h2), skin]];
  }
  if (kind === 'pants') drawShoe(L, C, far);
  seg(L.h[0], L.h[1], B.leg[0], L.k[0], L.k[1], B.leg[1], zt, far);
  seg(L.k[0], L.k[1], B.leg[1], L.a[0], L.a[1], B.leg[2], zs, far);
  if (kind !== 'pants') drawShoe(L, C, far);
}

function halfW(st, u, out) {
  let i = 0;
  while (i < 2 && u > st[i + 1][0]) i += 1;
  const a = st[i], b = st[i + 1], t = clamp((u - a[0]) / (b[0] - a[0]), 0, 1);
  out[0] = a[1] + (b[1] - a[1]) * t; out[1] = a[2] + (b[2] - a[2]) * t;
}
// Torso: two spine segments (hip -> waist -> shoulder line) with a width profile, painted in torso space:
// s = px across (back -, front +), uy = px below the shoulder line.
function drawTorso(K, C, P) {
  const { B, O, M } = C, back = !!P.back;
  const { R, W, U0, U1, X0, X1, T0, T1 } = K, cap = B.cap, T = B.torso;
  const top = M[O.top.mat] || M.top, shirt = M[O.top.shirt] || M.shirt, skin = M.skin, kind = O.top.kind;
  const coat = O.coat ? M[O.coat.mat] || M.top : null, open = O.coat ? O.coat.open : 0;
  const far = (K.T0 + T1) + cap + 12;
  const x0 = Math.max(0, Math.floor(Math.min(R[0], W[0]) - far)), x1 = Math.min(FW - 1, Math.ceil(Math.max(R[0], W[0]) + far));
  const y0 = Math.max(0, Math.floor(Math.min(R[1], W[1]) - far)), y1 = Math.min(FH - 1, Math.ceil(Math.max(R[1], W[1]) + far));
  const XL0 = X0[0] * LX + X0[1] * LY, XL1 = X1[0] * LX + X1[1] * LY, UL1 = U1[0] * LX + U1[1] * LY;
  const hw = [0, 0], decals = back ? null : O.decals;
  const inner = (uy, s, sc, tone, hf) => {
    if (kind === 'suit' && !back) {
      const hv = 2.3 - uy * 0.42, d = Math.abs(s - sc);
      if (hv > 0 && d <= hv) return shirt[Math.max(1, tone)];
      if (hv > -0.8 && d <= hv + 1) return top[Math.max(0, tone - 1)];
      return top[tone];
    }
    if (kind === 'bare') {
      if (!back && uy > T * 0.36 && uy < T * 0.36 + 1 && s > -1 && s < hf - 1.5) return skin[1];
      return skin[tone];
    }
    if (kind === 'tank' && !back && uy < 2.2 && (s < -hf * 0.2 || s > hf * 0.75)) return skin[tone];
    if (O.top.pec && !back && uy >= T * 0.38 && uy < T * 0.38 + 1 && s > 0 && s < hf - 2) return top[Math.max(0, tone - 1)];
    if (kind === 'hoodie' && !back && uy > T * 0.62 && uy < T * 0.62 + 1 && s > -2 && s < hf - 1) return top[Math.max(0, tone - 1)];
    return top[tone];
  };
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const t1 = (x - W[0]) * U1[0] + (y - W[1]) * U1[1], s1 = (x - W[0]) * X1[0] + (y - W[1]) * X1[1];
      let u, s, e = 0, xl = XL1;
      if (t1 >= 0 && t1 <= T1 + cap) { u = 0.45 + 0.55 * Math.min(1, t1 / T1); s = s1; if (t1 > T1) e = (t1 - T1) / cap; } else if (t1 < 0) {
        const t0 = (x - R[0]) * U0[0] + (y - R[1]) * U0[1];
        if (t0 >= -1 && t0 <= T0 + 0.5) { u = 0.45 * clamp(t0 / T0, 0, 1); s = (x - R[0]) * X0[0] + (y - R[1]) * X0[1]; xl = XL0; } else if (t1 >= -1.6) { u = 0.45; s = s1; } else continue;
      } else continue;
      halfW(B.st, u, hw);
      let hb = hw[0], hf = hw[1];
      if (e > 0) { const k = Math.sqrt(Math.max(0, 1 - e * e)); hb *= k; hf *= k; }
      if (s < -hb - 0.01 || s > hf + 0.01) continue;
      const sn = s >= 0 ? s / (hf || 1) : s / (hb || 1);
      const tone = tone3(sn * xl * (1 - e * 0.6) + e * UL1 * 0.9);
      const uy = e > 0 ? -e * cap : (1 - u) * T;
      let c;
      if (coat) {
        const so = hf - 1.2 - open - (uy < 3 ? (3 - uy) * 0.5 : 0);
        if (back || s < so) c = back && Math.abs(s) < 0.5 && uy > 2 ? coat[1] : coat[tone];
        else if (s > hf - 1.2 && uy > 1) c = coat[1];
        else c = inner(uy, s, (so + hf - 1.2) / 2 + 0.2, Math.max(1, tone), hf);
      } else c = inner(uy, s, hf * 0.34, tone, hf);
      if (decals) for (const d of decals) if (s >= d.s - 0.01 && s < d.s + d.w - 0.01 && uy >= d.uy - 0.01 && uy < d.uy + d.h - 0.01) c = d.col;
      if (O.belt && u < 0.07) c = O.belt;
      put(x, y, c);
    }
  }
}
// Long coat / jacket skirt / dress: a panel hanging from the hip line. `tails` = [back, front] angles.
function skirtPts(K, C, P, mot, farPanel) {
  const { B, O } = C, { R, X0, U0 } = K, len = O.coat.len;
  const thN = Math.atan2(K.legN.k[0] - K.legN.h[0], K.legN.k[1] - K.legN.h[1]) / RAD;
  const thF = Math.atan2(K.legF.k[0] - K.legF.h[0], K.legF.k[1] - K.legF.h[1]) / RAD;
  let tb, tf;
  if (P.tails) [tb, tf] = P.tails;
  else {
    const swing = clamp(-mot.mx * 6, -34, 34), billow = clamp(mot.my * 5, -8, 16);
    tb = Math.min(-5, Math.min(thN, thF) * 0.75 - 3) + swing - billow;
    tf = Math.max(3, Math.max(thN, thF) * 0.6) + swing * 0.7 + billow * 0.6;
  }
  const hb = B.hip[0], hf = B.hip[1];
  const sF = farPanel ? hf + 0.6 : hf - 1.2 - O.coat.open;
  const a = [R[0] - X0[0] * (hb + 0.4) + U0[0] * 1.5, R[1] - X0[1] * (hb + 0.4) + U0[1] * 1.5];
  const b = [R[0] + X0[0] * sF + U0[0] * 1.5, R[1] + X0[1] * sF + U0[1] * 1.5];
  const db = dirv(tb), df = dirv(farPanel ? tf + 5 : tf), l2 = farPanel ? len - 1 : len;
  const d = [a[0] + db[0] * (l2 + 1.5), a[1] + db[1] * (l2 + 1.5)], c = [b[0] + df[0] * (l2 + 1.5), b[1] + df[1] * (l2 + 1.5)];
  return [a, b, c, d];
}
function drawSkirt(K, C, P, mot, farPanel) {
  const [a, b, c, d] = skirtPts(K, C, P, mot, farPanel), mat = C.M[C.O.coat.mat] || C.M.top, back = !!P.back;
  if (farPanel) { quad(a, b, c, d, () => mat[1]); return; }
  quad(a, b, c, d, (x, y) => {
    const dB = distLine(x, y, a, d), dF = distLine(x, y, b, c), v = dB / (dB + dF + 1e-6), dT = distLine(x, y, a, b);
    if (back) return Math.abs(v - 0.5) < 0.07 && dT > 2 ? mat[1] : v < 0.16 ? mat[3] : v > 0.84 ? mat[1] : mat[2];
    if (dF < 1.1) return mat[1];
    if (v > 0.42 && v < 0.42 + 1.1 / (dB + dF + 1e-6) && dT > 3.5) return mat[1]; // vent fold
    return v < 0.16 ? mat[3] : mat[2];
  });
}
// Skirt / dress hem (legs.kind 'skirt'): one panel from the hip line to the hem, spanning both thighs.
// Pose `hem` = [back, front] edge angles when the automatic ones (follow the thighs + flare) will not do.
function drawHem(K, C, P, mot) {
  const { B, O, M } = C, { R, X0, U0 } = K, mat = M[O.legs.mat] || M.pants, l2 = O.legs.len + 1.5;
  const thN = Math.atan2(K.legN.k[0] - K.legN.h[0], K.legN.k[1] - K.legN.h[1]) / RAD;
  const thF = Math.atan2(K.legF.k[0] - K.legF.h[0], K.legF.k[1] - K.legF.h[1]) / RAD;
  let tb, tf;
  if (P.hem) [tb, tf] = P.hem;
  else { const fl = O.legs.flare ?? 4, sw = clamp(-mot.mx * 2.5, -12, 12); tb = Math.min(thN, thF) - fl + sw; tf = Math.max(thN, thF) + fl + sw * 0.5; }
  const hb = B.hip[0] + 0.2, hf = B.hip[1] + 0.2;
  const a = [R[0] - X0[0] * hb + U0[0] * 1.5, R[1] - X0[1] * hb + U0[1] * 1.5], b = [R[0] + X0[0] * hf + U0[0] * 1.5, R[1] + X0[1] * hf + U0[1] * 1.5];
  const db = dirv(tb), df = dirv(tf), d = [a[0] + db[0] * l2, a[1] + db[1] * l2], c = [b[0] + df[0] * l2, b[1] + df[1] * l2];
  quad(a, b, c, d, (x, y) => {
    const dB = distLine(x, y, a, d), dF = distLine(x, y, b, c), v = dB / (dB + dF + 1e-6);
    if (distLine(x, y, d, c) < 0.9) return mat[1];
    return v < 0.2 ? mat[3] : v > 0.82 ? mat[1] : mat[2];
  });
}
function drawNeckwear(K, C, P, mot, phase) {
  const { O, M } = C, w = O.neckwear;
  if (!w || P.wear === false || (phase === 'under' && w.kind !== 'scarf')) return;
  const { N, U1, X1 } = K, mat = M[w.mat] || M.top;
  const lx = clamp(-Math.round(mot.mx * 0.5), -1, 1), ly = clamp(-Math.round(mot.my * 0.5), -1, 1);
  const at = (s, t) => [Math.round(N[0] + X1[0] * s + U1[0] * t) + lx, Math.round(N[1] + X1[1] * s + U1[1] * t) + ly];
  if (w.kind === 'headphones') { // cans resting round the neck: near cup over the jaw corner, far cup peeking out
    const spread = w.spread ?? C.B.sh[0] * 0.62, r = w.r ?? 2.8, band = M[w.band] || ramp('#34363f').map(rgba);
    const up = w.up ?? 1.5, n = at(-spread, up), f = at(spread + 3, up - 3);
    if (P.back) {
      if (phase !== 'front') return;
      seg(n[0], n[1] - 1, 1.3, f[0] - 1, f[1] - 1, 1.3, [[0, band]], false);
      blob(n[0], n[1], r * 0.8, r, mat, false); blob(f[0] - 1, f[1], r * 0.8, r, mat, true);
      commit(G.WEAR, band[0]);
    } else if (phase === 'behind') {
      seg(n[0] + 1, n[1] - r, 1.1, n[0] + 4, n[1] - r - 2, 1.1, [[0, band]], true);
      blob(f[0], f[1], r * 0.75, r, mat, true);
      commit(G.WEAR, band[0]);
    } else {
      blob(n[0] + 1, n[1], r, r + 0.4, band, false);
      blob(n[0], n[1], r - 0.3, r + 0.2, mat, false);
      commit(G.WEAR, mat[0]);
    }
  } else if (w.kind === 'scarf') {
    // wrapped round the neck; `drape` (px) spreads it over the shoulders like a shawl collar. Ends: `len` hangs
    // down the chest, `len2` a second front end, `back` an end thrown over the shoulder that streams behind.
    const r = w.r ?? 1.7, m2 = w.mat2 ? matRef(w.mat2, M) : null, dr = w.drape || 0;
    const sway = clamp(-mot.mx * 7, -50, 50) + (P.lean || 0) * 0.3, lift = clamp(mot.my * 4, -20, 30);
    const tail = (s0, len, r0, bias, dk) => { // a hanging end: two-joint curve that trails the motion
      const d1 = dirv(sway * 0.6 + bias), d2 = dirv(sway * 1.3 + bias * 1.6 - lift * Math.sign(bias || 1)), h = len / 2, m = [s0[0] + d1[0] * h, s0[1] + d1[1] * h];
      strand([s0, m, [m[0] + d2[0] * h, m[1] + d2[1] * h]], r0, r0 * 0.75, mat, m2, w.pat, w.every, dk, false);
    };
    if (phase === 'under') { // behind the whole figure
      if (w.back && !P.back && !P.lie) { tail(at(-(dr || 2.2) - 0.6, -0.4), w.back, r * 0.85, -12, true); commit(G.WEAR, mat[0]); }
      return;
    }
    if (phase !== 'front') return;
    const a = at(dr ? -dr - 1 : -3.2, dr ? 0 : 0.6), b = at(dr ? dr + 1.4 : 4, dr ? -0.8 : 0.2);
    if (dr) strand([a, at(0.4, 1.4), b], r, r, mat, m2, w.pat, w.every, false, false);
    else strand([a, b], r, r, mat, m2, w.pat, w.every, false, true);
    if (P.lie) { /* the ends lie under the body */ } else if (!P.back) {
      const s0 = at(dr ? dr + 0.4 : 2.5, dr ? -1.2 : -0.5);
      if (w.len2) tail(at(dr ? dr - 1.6 : 0.8, dr ? -1 : -0.6), w.len2, r * 0.8, -5, false);
      if ((w.len ?? 8) > 0) tail(s0, w.len ?? 8, r * 0.9, 4, false);
      if (w.knot) blob(s0[0], s0[1] - 0.5, w.knot, w.knot, m2 || mat, false);
    } else if (w.back) tail(at(-1, -0.6), w.back, r * 0.85, 0, false);
    commit(G.WEAR, mat[0]);
  }
}
function drawTie(K, C, P, mot) {
  const { B, O, M } = C, tie = O.tie;
  if (!tie || P.back) return;
  const { N, U1, X1 } = K, mat = M[tie.mat] || M.top, hf = B.sh[1];
  const sc = O.coat ? (hf - 1.2 - O.coat.open / 2) + 0.2 : hf * 0.34;
  const cx = N[0] + X1[0] * sc - U1[0] * 1.2, cy = N[1] + X1[1] * sc - U1[1] * 1.2;
  // hangs along the chest when upright, dangles with gravity when bent over, and trails motion
  const lean = (P.lean || 0) + (P.bend || 0), g = clamp(lean / 50, 0, 0.8);
  let dx = -U1[0] * (1 - g), dy = -U1[1] * (1 - g) + g;
  const sw = clamp(-mot.mx * 5, -40, 40) * RAD;
  [dx, dy] = [dx * Math.cos(sw) + dy * Math.sin(sw), -dx * Math.sin(sw) + dy * Math.cos(sw)];
  const l = Math.hypot(dx, dy) || 1, len = tie.len ?? 7, w = tie.w ?? 1.1;
  seg(cx, cy, w, cx + (dx / l) * len, cy + (dy / l) * len, w - 0.25, [[0, mat, 3], [0.2, mat, 2], [0.75, mat, 1]], false);
}

// Pose `cords`: flexible things in the hands. Each item is a strip through points
// { pts: [pt, pt, ...], w, w1, mat, mat2, pat, every, taut, knot, knotMat, behind }, a dangling one
// { from: pt, hang: len, ... } that trails the motion, or a loop { loop: pt, r: [rx, ry], ... } (lasso).
function drawCords(list, K, C, mot, behind) {
  let last = null;
  for (const c of list) {
    if (!!c.behind !== behind) continue;
    const mat = matRef(c.mat || c.c || '#d8d8e0', C.M), mat2 = c.mat2 ? matRef(c.mat2, C.M) : null, r0 = c.w ?? 1.4, r1 = c.w1 ?? r0;
    let pts;
    if (c.loop) {
      const o = K.at(c.loop), [rx, ry] = c.r || [6, 3];
      pts = [];
      for (let i = 0; i <= 20; i += 1) pts.push([o[0] + Math.cos((i / 20) * 2 * Math.PI) * rx, o[1] + Math.sin((i / 20) * 2 * Math.PI) * ry]);
      strand(pts, r0, r0, mat, mat2, c.pat, c.every, false, true);
    } else {
      if (c.hang != null) {
        const o = K.at(c.from || 'fhand'), sw = clamp(-mot.mx * 8, -60, 60) + (c.bias || 0), d1 = dirv(sw * 0.5), d2 = dirv(sw * 1.2), h = c.hang / 2;
        pts = [o, [o[0] + d1[0] * h, o[1] + d1[1] * h], [o[0] + (d1[0] + d2[0]) * h, Math.min(GROUND - 1, o[1] + (d1[1] + d2[1]) * h)]];
      } else pts = (c.pts || []).map(K.at);
      if (pts.length < 2) { warn('a cord needs pts (2 or more points), from + hang, or loop + r'); continue; }
      strand(pts, r0, r1, mat, mat2, c.pat, c.every, false, !!c.taut);
      if (c.knot) { const e = pts[pts.length - 1]; blob(e[0], e[1], c.knot, c.knot, matRef(c.knotMat || c.mat2 || c.mat || '#d8d8e0', C.M), false); }
    }
    last = mat;
  }
  if (tn) commit(G.CORD, last ? last[0] : OUT);
}

// ---------------------------------------------------------------------------------------------- FX (after the outline)
let fxBehind = false; // smears and speed lines only show outside the silhouette
function fxPut(x, y, c, a) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= FW || y >= FH) return;
  const i = y * FW + x, d = col[i];
  if (fxBehind && solid[i]) return;
  if (d >>> 24 === 0 || a >= 1) { col[i] = ((c & 0xffffff) | (Math.round(clamp(a, 0, 1) * 255) << 24)) >>> 0; return; }
  const mix = (sh) => Math.round(((d >>> sh) & 255) * (1 - a) + ((c >>> sh) & 255) * a) << sh;
  col[i] = ((d & 0xff000000) | mix(16) | mix(8) | mix(0)) >>> 0;
}
const WHITE = rgba('#ffffff');
function drawFx(list, K, edge) {
  for (const f of list) {
    const p = f.at ? (Array.isArray(f.at) && typeof f.at[0] === 'string' ? (() => { const q = K.pt(f.at[0]); return [q[0] + (f.at[1] || 0), q[1] - (f.at[2] || 0)]; })() : K.pt(f.at)) : K.N;
    const c1 = f.c ? rgba(f.c) : WHITE, c2 = f.c2 ? rgba(f.c2) : c1;
    fxBehind = !f.over && (f.k === 'arc' || f.k === 'streak' || f.k === 'lines');
    if (f.k === 'arc') { // crescent smear: sweeps a0 -> a1 around `at`, thickest at the leading end
      const span = f.a1 - f.a0, sg = Math.sign(span) || 1, r = f.r, w = f.w || 4;
      for (let y = Math.floor(p[1] - r - 1); y <= p[1] + r + 1; y += 1) {
        for (let x = Math.floor(p[0] - r - 1); x <= p[0] + r + 1; x += 1) {
          const dx = x - p[0], dy = (y - p[1]) / (f.sy || 1), d = Math.hypot(dx, dy);
          if (d > r || d < r - w) continue;
          const rel = ((((Math.atan2(dx, dy) / RAD - f.a0) * sg) % 360) + 360) % 360;
          if (rel > Math.abs(span)) continue;
          const fr = rel / Math.abs(span), th = Math.max(0.9, w * fr ** 0.8);
          if (d < r - th) continue;
          fxPut(x, y, d > r - Math.max(1, th * 0.55) ? c1 : c2, fr < 0.3 ? 0.5 : fr < 0.55 ? 0.8 : 1);
        }
      }
    } else if (f.k === 'streak') { // wedge trailing behind a thrust that travels toward `ang`
      const [ux, uy] = dirv(f.ang ?? 90), len = f.len || 10, w = f.w || 3;
      for (let q = 0; q <= len; q += 0.5) {
        const hwid = (w / 2) * (1 - q / len);
        for (let v = -hwid; v <= hwid; v += 0.5) fxPut(p[0] - ux * q + uy * v, p[1] - uy * q - ux * v, Math.abs(v) > hwid - 0.8 && hwid > 1 ? c2 : c1, q > len * 0.6 ? 0.55 : 1);
      }
    } else if (f.k === 'lines') { // speed lines parallel to `ang`, trailing behind `at`
      const [ux, uy] = dirv(f.ang ?? 90), n = f.n || 3, gap = f.gap || 4, len = f.len || 9;
      for (let i = 0; i < n; i += 1) {
        const off = (i - (n - 1) / 2) * gap, l = len * (i % 2 ? 0.65 : 1), st = i % 2 ? 3 : 0;
        for (let q = st; q <= st + l; q += 0.5) fxPut(p[0] - ux * q + uy * off, p[1] - uy * q - ux * off, i % 2 ? c2 : c1, q > st + l * 0.6 ? 0.45 : 0.9);
      }
    } else if (f.k === 'blur') { // dash blur: streaks pulled off the trailing edge of the silhouette
      const len = f.len || 10, pat = [1, 0.45, 0, 0.8, 0.3, 0, 0.6];
      for (let y = 0; y < FH; y += 1) {
        const e = edge[y], l = Math.round(len * pat[y % pat.length]);
        if (e < 0 || !l) continue;
        const src = col[y * FW + Math.min(FW - 1, e + 1)] & 0xffffff;
        for (let q = 1; q <= l; q += 1) fxPut(e - q, y, q < 3 ? src : WHITE, q > l * 0.6 ? 0.35 : 0.7);
      }
    } else if (f.k === 'glint') { // four-point sparkle
      const r = f.r || 2;
      fxPut(p[0], p[1], c1, 1);
      for (let q = 1; q <= r; q += 1) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) fxPut(p[0] + dx * q, p[1] + dy * q, c1, q === r ? 0.6 : 1);
    } else if (f.k === 'drop') { // droplets leaving `at` along `ang`
      const [ux, uy] = dirv(f.ang ?? 90), n = f.n || 3;
      for (let i = 0; i < n; i += 1) {
        const q = 2 + i * 2.6, v = (i % 2 ? 1 : -1) * (i * 0.9);
        const x = p[0] + ux * q + uy * v, y = p[1] + uy * q - ux * v + i * 0.6;
        fxPut(x, y, c1, 1); if (i === 0) { fxPut(x + 1, y, c1, 1); fxPut(x, y + 1, c2, 1); }
      }
    } else if (f.k === 'dust') { // little puffs on the ground
      const d = f.dir || -1;
      for (const [dx, dy, w] of [[2, 0, 3], [6, -1, 2], [9, 0, 2], [5, -3, 1]]) for (let q = 0; q < w; q += 1) { fxPut(p[0] + d * (dx + q), GROUND + dy, c1, 0.8); if (w > 2) fxPut(p[0] + d * (dx + q), GROUND + dy - 1, c1, 0.5); }
    } else if (f.k === 'waves') { // sound / signal: n concentric arcs opening toward `ang` (megaphone, shout, phone)
      const n = f.n || 3, gap = f.gap || 4, r0 = f.r || 4, half = (f.spread ?? 70) / 2, a0 = f.ang ?? 90;
      for (let i = 0; i < n; i += 1) {
        const r = r0 + i * gap, steps = Math.max(6, Math.ceil(r * half * RAD * 2.2));
        for (let q = 0; q <= steps; q += 1) { const d = dirv(a0 - half + (2 * half * q) / steps); fxPut(p[0] + d[0] * r, p[1] + d[1] * r, i % 2 ? c2 : c1, i === n - 1 ? 0.55 : 0.95); }
      }
    } else if (f.k === 'glow') { // soft halo behind the figure (screens, lamps, auras)
      const r = f.r || 6;
      fxBehind = !f.over;
      for (let y = -r; y <= r; y += 1) for (let x = -r; x <= r; x += 1) { const d = Math.hypot(x, y) / r; if (d <= 1) fxPut(p[0] + x, p[1] + y, c1, d < 0.45 ? 0.75 : d < 0.75 ? 0.45 : 0.22); }
    } else warn(`unknown fx kind "${f.k}"`);
  }
}

// ---------------------------------------------------------------------------------------------- frame
function renderFrame(C, P, Pp) {
  col.fill(0); grp.fill(0);
  const { B, O, M } = C;
  let lag = null;
  const mot = { mx: P.vx || 0, my: -(P.vy || 0) };
  if (Pp && Pp !== P && !P.lie) {
    const a = solve(P, C, null), b = solve(Pp, C, null);
    const mx = clamp(a.N[0] - b.N[0], -8, 8), my = clamp(a.N[1] - b.N[1], -8, 8);
    lag = { hx: clamp(-Math.round(mx * 0.25), -1, 1), hy: clamp(-Math.round(my), -2, 2) };
    mot.mx += mx; mot.my += my;
  }
  const K = solve(P, C, lag, mot);
  const skin = M.skin, over = P.over || '', state = P.pstate ? [].concat(P.pstate) : [];
  const propBehind = C.prop && C.prop.hand === 'f';
  const propNow = () => { if (K.prop) { drawProp(C.prop, K.prop.o[0], K.prop.o[1], K.prop.ang, state); commit(G.PROP, OUT); } };
  const prop2Now = () => { if (K.prop2) { drawProp(C.prop2, K.prop2.o[0], K.prop2.o[1], K.prop2.ang, state); commit(G.PROP2, OUT); } };
  const cords = P.cords || null;

  drawNeckwear(K, C, P, mot, 'under');
  if (cords) drawCords(cords, K, C, mot, true);
  // far arm (one tone darker), unless the pose asks for it in front of the body
  if (propBehind) propNow();
  if (!propBehind && !over) prop2Now(); // the far hand's own prop sits in its grip
  if (over !== 'ba') { drawArm(K.armF, C, true, 'f'); drawHand(K.armF, P.bh, C, true, 'f'); commit(G.FARARM, C.armRim); }
  if (O.coat) { drawSkirt(K, C, P, mot, true); commit(G.COATBACK, (M[O.coat.mat] || M.top)[0]); }
  const legMat = M[O.legs.mat] || M.pants;
  drawLeg(K.legF, C, true); commit(G.FARLEG, legMat[0]);
  drawLeg(K.legN, C, false);
  seg(K.legN.h[0], K.legN.h[1], B.leg[0] + 0.2, K.legF.h[0], K.legF.h[1], B.leg[0] + 0.2, [[0, O.legs.kind === 'bare' ? skin : legMat]], false);
  commit(G.NEARLEG, legMat[0]);
  if (O.legs.kind === 'skirt') { drawHem(K, C, P, mot); commit(G.SKIRT, legMat[0]); }
  if (O.hood) { blob(K.N[0] - K.X1[0] * 3, K.N[1] - 2, 4.2, 3.4, M[O.top.mat] || M.top, false); commit(G.TORSO, 0); }
  drawTorso(K, C, P);
  if (O.coat) drawSkirt(K, C, P, mot, false);
  drawTie(K, C, P, mot);
  const torsoMat = O.coat ? M[O.coat.mat] || M.top : O.top.kind === 'bare' ? skin : M[O.top.mat] || M.top;
  commit(G.TORSO, torsoMat[0]);
  if (C.spec.extra) { C.spec.extra(API, K, P, 'body'); if (tn) commit(G.EXTRA, OUT); }
  // neck, neckwear behind the jaw, head
  seg(K.neckB[0], K.neckB[1], 2.1, K.headA[0], K.headA[1], 2.1, [[0, skin]], true);
  commit(G.NECK, skin[0]);
  if (!propBehind && P.under) propNow(); // prop passes behind the head (drawn back past the ear)
  drawNeckwear(K, C, P, mot, 'behind');
  drawHead(faceOf(C.head, P.face), C.head, K.headA[0], K.headA[1], P.hrot || 0, P.shear || 0);
  commit(G.HEAD, OUT);
  drawNeckwear(K, C, P, mot, 'front');
  if (P.device) { // generic hand-held gadget for the "use" frames
    const [hx, hy] = K.armF.hand, body = rgba('#23263a'), scr = rgba('#8fe6ff');
    for (let y = -4; y <= 1; y += 1) for (let x = -1; x <= 1; x += 1) put(hx + x, hy + y, x === -1 && y > -4 && y < 1 ? scr : body);
    commit(G.PROP, OUT);
  }
  if (!propBehind && !P.under) propNow();
  if (cords) drawCords(cords, K, C, mot, false); // under the near arm so the fists close over them
  if (propBehind) prop2Now();
  drawArm(K.armN, C, false, 'n'); drawHand(K.armN, P.fh, C, false, 'n');
  commit(G.NEARARM, C.nearRim);
  if (over && !propBehind) prop2Now();
  if (over === 'ba') { drawArm(K.armF, C, false, 'f'); drawHand(K.armF, P.bh, C, false, 'f'); commit(G.OVER, C.armRim); }
  if (over === 'bh') { drawHand(K.armF, P.bh, C, false, 'f'); commit(G.OVER, C.armRim); }
  if (C.spec.extra) { C.spec.extra(API, K, P, 'front'); if (tn) commit(G.EXTRA, OUT); }

  // a lying body is flat against the street: nothing sinks below the ground line (wide backs used to)
  if (P.lie) for (let i = (GROUND + 1) * FW; i < NPX; i += 1) { col[i] = 0; grp[i] = 0; }
  // 1px silhouette outline, then the airy effect pixels
  let top = FH;
  const edge = new Int16Array(FH).fill(-1);
  for (let i = 0; i < NPX; i += 1) {
    if (col[i] !== 0) continue;
    const x = i % FW;
    if ((x > 0 && grp[i - 1]) || (x < FW - 1 && grp[i + 1]) || (i >= FW && grp[i - FW]) || (i < NPX - FW && grp[i + FW])) col[i] = OUT;
  }
  for (let i = 0; i < NPX; i += 1) solid[i] = col[i] ? 1 : 0;
  for (let y = 0; y < FH; y += 1) {
    for (let x = 0; x < FW; x += 1) if (col[y * FW + x]) { if (top === FH) top = y; edge[y] = x; break; }
  }
  if (P.fx) drawFx(P.fx, K, edge);
  return { head: K.head.slice(), hand: K.armN.hand.slice(), top, K };
}
// Tiny drawing API handed to a character's optional `extra(g, K, pose, phase)` hook.
const API = {
  px: (x, y, hex) => put(Math.round(x), Math.round(y), rgba(hex)),
  rect: (x, y, w, h, hex) => { const c = rgba(hex); for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) put(Math.round(x) + i, Math.round(y) + j, c); },
  limb: (ax, ay, ra, bx, by, rb, rampHex, dk) => seg(ax, ay, ra, bx, by, rb, [[0, rampHex.map(rgba)]], dk),
  ball: (x, y, rx, ry, rampHex, dk) => blob(x, y, rx, ry, rampHex.map(rgba), dk)
};

// ---------------------------------------------------------------------------------------------- poses
// Pose fields (all optional): x (hip shift forward), drop (hips lower, knees bend), lift (airborne), hy (explicit
// hip height for lying / sitting), lean, bend (upper-spine curl), breath, fl / bl (near / far leg: { x, y, knee }
// foot target or [thigh, shin] angles), ff / bf (foot angle, 90 = flat), fa / ba (near / far arm: [upper, fore]
// angles or { at, dx, dy, bend }), fh / bh (hand: fist, 'open', 'point' or { point: angle }), head [fwd, up], face,
// shear, hrot, lie, prop (angle or null), pstate, over ('bh' far hand / 'ba' far arm drawn in front), back, vx / vy,
// tails, device, fx.
const STANCE = { fl: { x: -5 }, bl: { x: 6 } };
const WALK = [
  { fl: { x: 7 }, ff: 104, bl: { x: -7, y: 0.3 }, bf: 62, drop: 1.6 },
  { fl: { x: 1.5 }, bl: { x: -1.5, y: 4 }, bf: 52, drop: 0 },
  { fl: { x: -4 }, bl: { x: 5, y: 2.4 }, bf: 98, drop: 0.5 },
  { fl: { x: -7, y: 0.3 }, ff: 62, bl: { x: 7 }, bf: 104, drop: 1.6 },
  { fl: { x: -1.5, y: 4 }, ff: 52, bl: { x: 1.5 }, drop: 0 },
  { fl: { x: 5, y: 2.4 }, ff: 98, bl: { x: -4 }, drop: 0.5 }
];
const SWING = [{ fa: [-24, -6], ba: [30, 52] }, { fa: [-10, 6], ba: [14, 34] }, { fa: [10, 28], ba: [-4, 14] }, { fa: [28, 52], ba: [-22, -4] }, { fa: [12, 32], ba: [-8, 8] }, { fa: [-8, 10], ba: [12, 30] }];
const BREATH = [{ drop: 1 }, { drop: 1, breath: 1 }, { drop: 0, breath: 1 }, { drop: 0, face: 'blink' }];

function genericPoses() {
  const Gp = {};
  const guard = { fa: [20, 160], ba: [44, 152] };
  BREATH.forEach((b, i) => { Gp[`idle${i}`] = { ...STANCE, ...guard, lean: 3, ...b, drop: b.drop + 1 }; });
  WALK.forEach((w, i) => { Gp[`walk${i}`] = { ...w, ...guard, lean: 5, vx: 1.5, drop: w.drop + 0.5 }; });
  // light chain: jab (lead hand), cross (rear hand), low kick
  Gp.l1w = { ...STANCE, drop: 2, lean: -2, x: -1, fa: [16, 162], ba: [24, 142], face: 'effort' };
  Gp.l1s = { fl: { x: -5 }, bl: { x: 8 }, drop: 2.5, lean: 8, x: 2, fa: [24, 158], ba: [86, 92], stretch: { ba: 1.25 }, face: 'effort', vx: 2, fx: [{ k: 'lines', at: ['bhand', -4, 0], ang: 92, n: 2, len: 10, gap: 8 }] };
  Gp.l2w = { fl: { x: -5 }, bl: { x: 7 }, drop: 2.5, lean: -6, x: -1, fa: [-50, 116], ba: [42, 150], face: 'effort' };
  Gp.l2s = { fl: { x: -6, y: 0.4 }, ff: 68, bl: { x: 9 }, drop: 3.5, lean: 16, x: 4, fa: [84, 94], ba: [30, 166], stretch: { fa: 1.25 }, face: 'effort', vx: 3, fx: [{ k: 'lines', at: ['fhand', -4, 0], ang: 93, n: 3, len: 12, gap: 5 }] };
  Gp.l3w = { fl: [28, -72], bl: { x: 5 }, drop: 1.5, lean: -6, fa: [-34, 50], ba: [42, 150], face: 'effort' };
  Gp.l3s = { fl: [70, 60], ff: 150, bl: { x: 4 }, drop: 1.5, lean: -15, x: 1, fa: [-48, -8], ba: [52, 150], stretch: { fl: 1.2 }, face: 'effort', fx: [{ k: 'arc', at: 'hip', r: 22, a0: 6, a1: 62, w: 5 }] };
  Gp.lr = { fl: { x: -4 }, bl: { x: 7 }, drop: 3, lean: 6, fa: [32, 140], ba: [50, 138] };
  // default special: rising uppercut
  Gp.sw0 = { fl: { x: -6 }, bl: { x: 7 }, drop: 4, lean: 12, fa: [-30, 40], ba: [42, 140], face: 'effort' };
  Gp.sw1 = { fl: { x: -6 }, bl: { x: 7 }, drop: 5.5, lean: 18, x: -1, fa: [-56, 16], ba: [52, 130], face: 'special' };
  Gp.ss0 = { fl: { x: -4, y: 0.5 }, ff: 64, bl: { x: 8 }, drop: 0.5, lean: -4, x: 3, fa: [128, 172], ba: [-20, 30], face: 'special', vy: 3, fx: [{ k: 'arc', at: 'shN', r: 15, a0: 40, a1: 168, w: 5 }] };
  Gp.ss1 = { fl: { x: -3 }, ff: 60, bl: { x: 6 }, bf: 70, lift: 5, lean: -8, x: 4, fa: [166, 182], ba: [-30, 8], face: 'special', vy: 2, fx: [{ k: 'lines', at: ['hip', 0, -4], ang: 180, n: 3, len: 8, gap: 5 }] };
  Gp.sr = { fl: { x: -5 }, bl: { x: 8 }, drop: 4, lean: 10, fa: [60, 100], ba: [20, 60], fx: [{ k: 'dust', at: 'bfoot', dir: 1 }] };
  // generic reactions and utility frames
  Gp.block0 = { fl: { x: -6 }, bl: { x: 6 }, drop: 3, lean: -3, x: -1, fa: [40, 172], ba: [60, 168], face: 'effort', prop: 168, over: 'ba' };
  Gp.block1 = { fl: { x: -7 }, bl: { x: 5 }, drop: 4, lean: -9, x: -3, fa: [34, 166], ba: [52, 160], face: 'blink', head: [-1, -1], prop: 160, over: 'ba', vx: -2 };
  Gp.dodge = { fl: { x: -11, y: 0.3 }, ff: 58, bl: { x: 9 }, drop: 6.5, lean: 38, x: 2, fa: [-62, -38], ba: [-44, -20], face: 'effort', head: [0, -1], prop: 78, vx: 5, fx: [{ k: 'blur', len: 12 }] };
  Gp.hurt0 = { fl: { x: -7 }, bl: { x: 4 }, drop: 1, lean: -17, x: -2, fa: [-36, 34], ba: [72, 134], fh: 'open', bh: 'open', face: 'hurt', head: [-2, 0], shear: -2, prop: 118, vx: -3 };
  Gp.hurt1 = { fl: { x: -6 }, bl: { x: 5 }, drop: 3.5, lean: 16, bend: 28, x: -3, fa: { at: 'waist', dx: 5, dy: 1 }, ba: { at: 'waist', dx: 7, dy: 3 }, face: 'hurt', head: [1, -1], prop: 55, vx: -2 };
  Gp.stun0 = { fl: { x: -5 }, bl: { x: 5 }, drop: 2.5, lean: -7, x: -1, fa: [6, -4], ba: [10, 4], fh: 'open', bh: 'open', face: 'dizzy', head: [-1, 0], prop: 8 };
  Gp.stun1 = { fl: { x: -5 }, bl: { x: 5 }, drop: 2, lean: 7, x: 1, fa: [-8, 4], ba: [-2, 10], fh: 'open', bh: 'open', face: 'dizzy', head: [1, -1], prop: -4 };
  Gp.held0 = { fl: [26, -32], bl: [-20, -42], lift: 4, lean: -4, fa: [-4, 8], ba: [6, 14], face: 'hurt', prop: 18 };
  Gp.held1 = { fl: [-22, -46], bl: [30, -24], lift: 5, lean: 4, fa: [2, 12], ba: [-4, 8], face: 'effort', head: [1, 0], prop: 26 };
  Gp.fall = { fl: [74, 28], bl: [52, 6], lift: 7, lean: -52, x: -2, fa: [104, 142], ba: [84, 124], fh: 'open', bh: 'open', face: 'hurt', head: [-1, 1], prop: 150, vx: -5, vy: 2, tails: [30, 62] };
  Gp.down = { hy: 4, x: 9, lean: -86, fl: [112, 66], bl: [92, 86], bf: 180, fa: [72, 100], ba: [116, 64], bh: 'open', face: 'hurt', hrot: 90, lie: true, prop: 92, tails: [80, 92] };
  Gp.getup = { fl: [4, -88], ff: -90, bl: [82, 2], lean: 22, bend: 8, x: -2, fa: { at: 'bknee', dx: 0, dy: 3 }, ba: [30, 60], face: 'effort', head: [0, 0], prop: 150 };
  Gp.jump = { fl: [56, -34], bl: [14, -74], lift: 5, lean: 8, fa: [-42, -12], ba: [122, 144], face: 'effort', prop: 140, vy: 3 };
  Gp.jk = { fl: [88, 94], ff: 152, bl: [36, -98], lift: 6, lean: -22, x: 1, fa: [-52, -22], ba: [128, 104], stretch: { fl: 1.2 }, face: 'effort', prop: 200, vx: 4, fx: [{ k: 'lines', at: ['ffoot', -6, 0], ang: 92, n: 3, len: 13, gap: 5 }] };
  Gp.use0 = { ...STANCE, drop: 1, lean: 4, bend: 8, fa: { at: 'chest', dx: 7, dy: -1 }, ba: { at: 'chest', dx: 9, dy: -2 }, face: 'blink', head: [1, -1], device: true, prop: null, prop2: null };
  Gp.use1 = { ...Gp.use0, fa: { at: 'chest', dx: 6, dy: 1 }, head: [1, -2] };
  Gp.ride0 = { fl: [84, 4], bl: [78, 8], lean: -3, x: -5, fa: [38, 80], ba: [44, 86], prop: 150 };
  Gp.ride1 = { fl: [84, 4], bl: [78, 8], lean: 2, x: -5, fa: [46, 98], ba: [52, 102], head: [0, 1], face: 'effort', prop: 144 };
  Gp.win0 = { ...STANCE, drop: 1.5, lean: -4, fa: [204, 176], ba: [150, 172], face: 'grin', prop: 186 };
  Gp.win1 = { fl: { x: -5 }, ff: 66, bl: { x: 6 }, bf: 70, lift: 3, lean: -6, fa: [196, 184], ba: [160, 180], face: 'grin', prop: 180, vy: 2 };
  Gp.ko = { hy: 4, x: 9, lean: -88, fl: [84, 96], ff: 180, bl: [98, 84], bf: 180, fa: [78, 96], ba: [100, 86], fh: 'open', bh: 'open', face: 'dizzy', hrot: 90, lie: true, prop: 92, tails: [84, 94] };
  return Gp;
}
// Styles re-dress idle / walk / the light chain / the default special for a way of fighting.
const STYLES = {
  fists: () => ({}),
  // empty-handed civilian: arms hang and swing (runners, bystanders)
  plain: () => {
    const S = {}, arms = { fa: [-4, 14], ba: [12, 34] };
    BREATH.forEach((b, i) => { S[`idle${i}`] = { ...STANCE, ...arms, ...b }; });
    WALK.forEach((w, i) => { S[`walk${i}`] = { ...w, ...SWING[i], lean: 4, vx: 1.5 }; });
    return S;
  },
  // long two-handed prop carried like a lance; every attack travels along the prop's own axis
  thrust: () => {
    const S = {}, two = { ba: { at: 'prop:9' }, over: 'bh' };
    // carried upright against the near shoulder like a pike: the body and face stay readable
    const carry = { fa: { at: 'waist', dx: -6, dy: 0 }, under: true };
    BREATH.forEach((b, i) => { S[`idle${i}`] = { ...STANCE, ...carry, ba: [10, 30], ...b, prop: [187, 187, 188, 188][i] }; });
    WALK.forEach((w, i) => { S[`walk${i}`] = { ...w, ...carry, ba: SWING[i].ba, lean: 4, vx: 1.5, prop: [186, 188, 190, 187, 189, 191][i] }; });
    const lines = (u) => [{ k: 'lines', at: `prop:${u}`, ang: 90, n: 3, len: 11, gap: 5 }];
    S.l1w = { ...STANCE, drop: 1.5, lean: -6, x: -2, fa: { at: 'chest', dx: -6, dy: -2 }, ...two, prop: 90, face: 'effort' };
    S.l1s = { fl: { x: -5 }, bl: { x: 9 }, drop: 2.5, lean: 10, x: 3, fa: { at: 'chest', dx: 8, dy: -2 }, ba: { at: 'prop:10' }, over: 'bh', prop: 90, face: 'effort', vx: 3, fx: lines(2) };
    S.l2w = { ...STANCE, drop: 2.5, lean: -3, x: -1, fa: { at: 'hip', dx: -6, dy: 4 }, ...two, prop: 100, face: 'effort' };
    S.l2s = { fl: { x: -6 }, bl: { x: 9 }, drop: 4, lean: 13, x: 3, fa: { at: 'hip', dx: 9, dy: 2 }, ba: { at: 'prop:10' }, over: 'bh', prop: 100, face: 'effort', vx: 3, fx: [{ k: 'lines', at: 'prop:2', ang: 100, n: 3, len: 11, gap: 5 }] };
    S.l3w = { fl: { x: -6 }, bl: { x: 6 }, drop: 2, lean: -9, x: -3, fa: { at: 'neck', dx: -7, dy: 0 }, ...two, prop: 84, face: 'effort' };
    S.l3s = { fl: { x: -8, y: 0.3 }, ff: 66, bl: { x: 10 }, drop: 3.5, lean: 16, x: 5, fa: { at: 'neck', dx: 9, dy: 0 }, ba: { at: 'prop:11' }, over: 'bh', prop: 84, face: 'effort', vx: 4, fx: [{ k: 'lines', at: 'prop:2', ang: 84, n: 3, len: 13, gap: 5 }] };
    S.lr = { fl: { x: -5 }, bl: { x: 8 }, drop: 3, lean: 6, x: 1, fa: { at: 'hip', dx: 2, dy: 2 }, ...two, prop: 102 };
    S.sw0 = { ...STANCE, drop: 2, lean: -8, x: -2, fa: { at: 'chest', dx: -7, dy: 0 }, ...two, prop: 92, face: 'effort' };
    S.sw1 = { fl: { x: -7 }, bl: { x: 6 }, drop: 3.5, lean: -14, x: -4, fa: { at: 'chest', dx: -9, dy: 1 }, ...two, prop: 90, face: 'special' };
    S.ss0 = { fl: { x: -11, y: 0.3 }, ff: 60, bl: { x: 12 }, drop: 5, lean: 28, x: 6, fa: { at: 'chest', dx: 11, dy: -1 }, ba: { at: 'prop:10' }, over: 'bh', prop: 90, face: 'special', vx: 6, fx: [{ k: 'blur', len: 9 }, { k: 'lines', at: 'prop:0', ang: 90, n: 3, len: 14, gap: 5 }] };
    S.ss1 = { ...S.ss0, drop: 5.5, x: 7, fx: [{ k: 'dust', at: 'bfoot', dir: -1 }] };
    S.sr = { fl: { x: -6 }, bl: { x: 10 }, drop: 3.5, lean: 12, x: 4, fa: { at: 'hip', dx: 5, dy: 0 }, ...two, prop: 70 };
    S.jump = { fa: { at: 'chest', dx: 5, dy: 0 }, ...two, prop: 100 };
    S.block0 = { fl: { x: -6 }, bl: { x: 6 }, drop: 3, lean: -3, x: -1, fa: { at: 'chest', dx: 3, dy: -4 }, ba: { at: 'prop:12' }, over: 'bh', prop: 158, face: 'effort' };
    S.block1 = { fl: { x: -7 }, bl: { x: 5 }, drop: 4, lean: -9, x: -3, fa: { at: 'chest', dx: 2, dy: -3 }, ba: { at: 'prop:12' }, over: 'bh', prop: 150, face: 'blink', head: [-1, -1], vx: -2 };
    return S;
  },
  // one-handed prop in the near hand: chop, backhand, big overhead
  swing: () => {
    const S = {}, hold = { fa: [14, 122], ba: [20, 60] };
    BREATH.forEach((b, i) => { S[`idle${i}`] = { ...STANCE, ...hold, ...b, prop: [150, 150, 153, 151][i] }; });
    WALK.forEach((w, i) => { S[`walk${i}`] = { ...w, fa: [10 + (i % 3) * 3, 120], ba: SWING[i].ba, lean: 4, vx: 1.5, prop: 148 + (i % 3) * 3 }; });
    S.l1w = { ...STANCE, drop: 1.5, lean: -6, x: -1, fa: [196, 168], ba: [40, 96], prop: 214, face: 'effort' };
    S.l1s = { fl: { x: -5 }, bl: { x: 8 }, drop: 3, lean: 12, x: 3, fa: [76, 100], ba: [-10, 30], prop: 104, face: 'effort', vx: 2, fx: [{ k: 'arc', at: 'shN', r: 20, a0: 205, a1: 104, w: 5 }] };
    S.l2w = { ...STANCE, drop: 2, lean: 4, fa: [56, 176], ba: [30, 70], prop: 248, face: 'effort' };
    S.l2s = { fl: { x: -5 }, bl: { x: 9 }, drop: 3, lean: 10, x: 3, fa: [80, 88], ba: [-20, 20], prop: 82, face: 'effort', vx: 2, fx: [{ k: 'arc', at: 'shN', r: 20, a0: 170, a1: 84, w: 4, sy: 0.6 }] };
    S.l3w = { fl: { x: -6 }, bl: { x: 6 }, drop: 1, lean: -12, x: -2, fa: [206, 190], ba: [170, 196], over: 'ba', prop: 228, face: 'effort' };
    S.l3s = { fl: { x: -8, y: 0.3 }, ff: 66, bl: { x: 10 }, drop: 5, lean: 24, x: 5, fa: [70, 78], ba: [60, 70], prop: 76, face: 'effort', vx: 3, fx: [{ k: 'arc', at: 'shN', r: 22, a0: 215, a1: 76, w: 6 }, { k: 'dust', at: 'tip', dir: 1 }] };
    S.lr = { fl: { x: -5 }, bl: { x: 8 }, drop: 3, lean: 8, fa: [44, 96], ba: [10, 40], prop: 110 };
    S.sw0 = { ...S.l3w, drop: 2.5, lean: -14 };
    S.sw1 = { ...S.l3w, drop: 3.5, lean: -18, x: -3, face: 'special' };
    S.ss0 = { ...S.l3s, face: 'special' };
    S.ss1 = { ...S.l3s, drop: 5.5, face: 'special', fx: [{ k: 'dust', at: 'tip', dir: 1 }] };
    S.sr = { ...S.lr, drop: 4 };
    return S;
  },
  // small item in the near hand (cone, phone, flask, megaphone, ball, tray): shown off at chest height at its
  // carry angle; the free far hand jabs, the item pokes straight out, then comes down overhead
  hold: () => {
    const S = {}, show = { fa: [28, 114] }, lines = (h) => [{ k: 'lines', at: [h, -4, 0], ang: 92, n: 2, len: 10, gap: 7 }];
    BREATH.forEach((b, i) => { S[`idle${i}`] = { ...STANCE, ...show, ba: [10, 30], ...b }; });
    WALK.forEach((w, i) => { S[`walk${i}`] = { ...w, fa: [24 + (i % 3) * 3, 112], ba: SWING[i].ba, lean: 4, vx: 1.5 }; });
    S.l1w = { ...STANCE, drop: 2, lean: -2, x: -1, ...show, ba: [24, 142], face: 'effort' };
    S.l1s = { fl: { x: -5 }, bl: { x: 8 }, drop: 2.5, lean: 8, x: 2, ...show, ba: [86, 92], stretch: { ba: 1.25 }, face: 'effort', vx: 2, fx: lines('bhand') };
    S.l2w = { fl: { x: -5 }, bl: { x: 7 }, drop: 2.5, lean: -6, x: -1, fa: [-44, 104], ba: [42, 150], prop: 100, face: 'effort' };
    S.l2s = { fl: { x: -6, y: 0.4 }, ff: 68, bl: { x: 9 }, drop: 3.5, lean: 16, x: 4, fa: [84, 92], ba: [30, 150], stretch: { fa: 1.2 }, prop: 92, face: 'effort', vx: 3, fx: lines('fhand') };
    S.l3w = { fl: { x: -6 }, bl: { x: 6 }, drop: 1, lean: -12, x: -2, fa: [206, 190], ba: [40, 96], prop: 228, face: 'effort' };
    S.l3s = { fl: { x: -8, y: 0.3 }, ff: 66, bl: { x: 10 }, drop: 5, lean: 24, x: 5, fa: [70, 78], ba: [-10, 30], prop: 76, face: 'effort', vx: 3, fx: [{ k: 'arc', at: 'shN', r: 18, a0: 215, a1: 76, w: 5 }] };
    S.lr = { fl: { x: -5 }, bl: { x: 8 }, drop: 3, lean: 8, fa: [44, 96], ba: [10, 40], prop: 110 };
    S.sw0 = { ...S.l3w, drop: 2.5, lean: -14 };
    S.sw1 = { ...S.l3w, drop: 3.5, lean: -18, x: -3, face: 'special' };
    S.ss0 = { ...S.l3s, face: 'special' };
    // grounded follow-through: lift 0 so it does not inherit the generic uppercut's hop (a spec's own lift wins)
    S.ss1 = { ...S.l3s, drop: 5.5, lift: 0, face: 'special', fx: [{ k: 'dust', at: 'ffoot', dir: 1 }] };
    S.sr = { ...S.lr, drop: 4 };
    return S;
  },
  // long prop swung with both hands (driver, hockey stick, staff): shouldered, then sweep / rising swing / smash
  bat: () => {
    const S = {}, two = { ba: { at: 'prop:3' }, over: 'bh' };
    const rest = { fa: { at: 'chest', dx: 3, dy: -4 }, ...two, under: true }; // sloped back over the near shoulder, behind the head
    BREATH.forEach((b, i) => { S[`idle${i}`] = { ...STANCE, ...rest, ...b, prop: [214, 214, 216, 215][i] }; });
    WALK.forEach((w, i) => { S[`walk${i}`] = { ...w, ...rest, lean: 4, vx: 1.5, prop: 212 + (i % 3) * 3 }; });
    S.l1w = { ...STANCE, drop: 2, lean: -8, x: -2, fa: { at: 'shN', dx: 0, dy: 1 }, ...two, prop: 252, under: true, face: 'effort' };
    S.l1s = { fl: { x: -5 }, bl: { x: 9 }, drop: 3, lean: 12, x: 3, fa: { at: 'chest', dx: 10, dy: 0 }, ...two, prop: 96, face: 'effort', vx: 3, fx: [{ k: 'arc', at: 'chest', r: 25, a0: 235, a1: 96, w: 5 }] };
    S.l2w = { ...STANCE, drop: 2.5, lean: 8, x: -1, fa: { at: 'hip', dx: 0, dy: 3 }, ...two, prop: -64, face: 'effort' };
    S.l2s = { fl: { x: -5 }, bl: { x: 9 }, drop: 2, lean: -5, x: 3, fa: { at: 'chest', dx: 9, dy: 4 }, ...two, prop: 132, face: 'effort', vx: 2, fx: [{ k: 'arc', at: 'chest', r: 25, a0: -30, a1: 130, w: 5 }] };
    S.l3w = { fl: { x: -6 }, bl: { x: 6 }, drop: 1, lean: -10, x: -2, fa: { at: 'head', dx: 0, dy: 10 }, ...two, prop: 238, face: 'effort' };
    S.l3s = { fl: { x: -8, y: 0.3 }, ff: 66, bl: { x: 10 }, drop: 5, lean: 24, x: 5, fa: { at: 'hip', dx: 11, dy: 4 }, ...two, prop: 72, face: 'effort', vx: 3, fx: [{ k: 'arc', at: 'chest', r: 27, a0: 230, a1: 74, w: 6 }, { k: 'dust', at: 'tip', dir: 1 }] };
    S.lr = { fl: { x: -5 }, bl: { x: 8 }, drop: 3, lean: 8, fa: { at: 'hip', dx: 7, dy: 3 }, ...two, prop: 98 };
    S.sw0 = { ...S.l3w, drop: 2.5, lean: -14 };
    S.sw1 = { ...S.l3w, drop: 3.5, lean: -18, x: -3, face: 'special' };
    S.ss0 = { ...S.l3s, face: 'special' };
    S.ss1 = { ...S.l3s, drop: 5.5, face: 'special', fx: [{ k: 'dust', at: 'tip', dir: 1 }] };
    S.sr = { ...S.lr, drop: 4 };
    S.jump = { fa: { at: 'chest', dx: 4, dy: 0 }, ...two, prop: 205 };
    S.block0 = { fl: { x: -6 }, bl: { x: 6 }, drop: 3, lean: -3, x: -1, fa: { at: 'chest', dx: 4, dy: -4 }, ba: { at: 'prop:11' }, over: 'bh', prop: 162, face: 'effort' };
    S.block1 = { fl: { x: -7 }, bl: { x: 5 }, drop: 4, lean: -9, x: -3, fa: { at: 'chest', dx: 3, dy: -3 }, ba: { at: 'prop:11' }, over: 'bh', prop: 154, face: 'blink', head: [-1, -1], vx: -2 };
    return S;
  }
};
// Pose groups a character may override in one go (merged before the single frames): all, idle, walk, light.
const GROUPS = { idle: ['idle0', 'idle1', 'idle2', 'idle3'], walk: ['walk0', 'walk1', 'walk2', 'walk3', 'walk4', 'walk5'], light: ['l1w', 'l1s', 'l2w', 'l2s', 'l3w', 'l3s', 'lr'] };
const POSE_KEYS = new Set(['x', 'drop', 'lift', 'hy', 'lean', 'bend', 'breath', 'fl', 'bl', 'ff', 'bf', 'fa', 'ba', 'fh', 'bh', 'head', 'face', 'shear', 'hrot', 'lie', 'prop', 'prop2', 'pstate', 'over', 'under', 'back', 'vx', 'vy', 'tails', 'hem', 'device', 'fx', 'stretch', 'cords', 'wear']);
function posesOf(spec) {
  const out = genericPoses(), style = (STYLES[spec.style] || STYLES.fists)(), own = spec.poses || {}, tag = spec.name || 'character';
  if (spec.style && !STYLES[spec.style]) warn(`${tag}: unknown style "${spec.style}" (using fists)`);
  for (const [k, v] of Object.entries(style)) out[k] = { ...out[k], ...v };
  if (own.all) for (const n of FRAMES) out[n] = { ...out[n], ...own.all };
  for (const [g, names] of Object.entries(GROUPS)) if (own[g]) for (const n of names) out[n] = { ...out[n], ...own[g] };
  for (const n of FRAMES) if (own[n]) out[n] = { ...out[n], ...own[n] };
  for (const n of ['sh0', 'sh1']) if (!own[n]) out[n] = out.ss1; // the special's hold frames default to ss1
  for (const [k, v] of Object.entries(own)) { // typos would otherwise fail silently
    if (FI[k] === undefined && k !== 'all' && !GROUPS[k]) warn(`${tag}: poses.${k} is not a frame or a group`);
    else for (const f of Object.keys(v || {})) if (!POSE_KEYS.has(f)) warn(`${tag}: poses.${k}.${f} is not a pose field`);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------- compile + render
const MANNEQUIN_HEAD = {
  anchor: [8, 17],
  pal: { o: 'skin.0', d: 'skin.1', s: 'skin.2', S: 'skin.3' },
  faces: {
    neutral: [
      '.....dssssss......',
      '...dssSSSSSsss....',
      '..dsSSSSSSSsssss..',
      '.dsSSSSSSSsssssss.',
      '.dsSSSSSSsssssssss',
      'ddsSSSsssssssssss.',
      'ddssssssssssssssss',
      'ddsssssssooosssoo.',
      'ddssosssssssssssss',
      'dddsoossskksssskss',
      '.ddsosssskksssskss',
      '.ddsssssssssssssSs',
      '.dddssssssssssdss.',
      '..ddssssssssssss..',
      '..dddssssoooooss..',
      '...ddssssssssss...',
      '....dddssssssd....',
      '......dddddd......',
      '........dd........'
    ],
    blink: { on: 'neutral', put: [[9, 9, 'ss   ss', 'oo   oo']] },
    effort: { on: 'neutral', put: [[9, 7, 'sooss o', 'ssso o ', 'kks  ks', 'sss  ss'], [8, 14, 'ooooooo', 'swwwwws']] },
    hurt: { on: 'neutral', put: [[9, 9, 'ks   ks', 'sk   sk'], [9, 13, 'soooos', 'sokkos', 'soooos']] },
    dizzy: { on: 'neutral', put: [[9, 9, 'ks   ks', 'sk   sk'], [9, 14, 'oooooo', 'ssSSss']] },
    grin: { on: 'neutral', put: [[9, 9, 'kk   ks', 'ss   ss'], [8, 13, 'ossssso', 'owwwwwo', 'soooooS']] }
  }
};
export const MANNEQUIN = {
  name: 'MANNEQUIN', build: 'std', style: 'fists',
  pal: { skin: ['#4a4d60', '#7d8296', '#a9aebd', '#d4d8e0'], top: ['#3a3d50', '#5f6478', '#858a9c', '#b0b5c2'], pants: ['#2c2e3e', '#474a5c', '#62667a', '#878b9c'], shoes: ['#1e1f2c', '#30323f', '#454858', '#6b6f80'] },
  outfit: { top: { kind: 'tee', sleeve: 'short' } },
  head: MANNEQUIN_HEAD
};

function compile(spec) {
  const M = materials(spec.pal), o = spec.outfit || {};
  const O = {
    top: { kind: 'tee', mat: 'top', sleeve: { suit: 'long', hoodie: 'long', tank: 'none', bare: 'none' }[(o.top || {}).kind] || 'short', ...(o.top || {}) },
    legs: { kind: 'pants', mat: 'pants', ...(o.legs || {}) },
    shoes: { mat: 'shoes', ...(o.shoes || {}) },
    coat: o.coat ? { mat: 'coat', len: 10, open: 4, ...o.coat } : null,
    tie: o.tie || null, neckwear: o.neckwear || null, hood: !!o.hood,
    gloves: o.gloves ? { mat: 'gloves', on: 'both', cuff: 0, ...o.gloves } : null,
    belt: o.belt ? rgba(o.belt) : 0,
    tattoo: o.tattoo ? ramp(o.tattoo).map(rgba).slice(1, 3) : null,
    decals: (o.decals || []).map((d) => ({ s: d.at[0], uy: d.at[1], w: d.w || 1, h: d.h || 1, col: colorRef(d.c, M) }))
  };
  const vest = O.coat && O.coat.sleeves === false; // sleeveless coat: the top's own sleeves show
  O.sleeve = O.coat && !vest ? 'long' : O.top.sleeve;
  O.sleeveMat = O.coat && !vest ? O.coat.mat : O.top.sleeveMat || O.top.mat;
  if (O.tattoo) O.tattoo = [O.tattoo[0], O.tattoo[1]];
  const B = buildOf(spec);
  if (O.legs.kind === 'skirt') O.legs.len ??= Math.round(B.thigh * 0.85 * 2) / 2;
  const tag = spec.name || 'character';
  if (spec.build && !BUILDS[spec.build]) warn(`${tag}: unknown build "${spec.build}"`);
  for (const [where, m] of [['top.mat', O.top.mat], ['top.shirt', O.top.shirt], ['top.sleeveMat', O.top.sleeveMat], ['legs.mat', O.legs.mat], ['legs.hose', O.legs.hose], ['legs.sock', O.legs.sock], ['shoes.mat', O.shoes.mat], ['coat.mat', O.coat && o.coat.mat], ['tie.mat', O.tie && O.tie.mat], ['neckwear.mat', O.neckwear && O.neckwear.mat], ['neckwear.band', O.neckwear && O.neckwear.band], ['gloves.mat', O.gloves && O.gloves.mat]]) {
    if (m && !M[m]) warn(`${tag}: outfit ${where} names the material "${m}" but pal has no such key`);
  }
  if (spec.prop2 && spec.prop && spec.prop.hand === 'b') warn(`${tag}: prop2 goes in the near hand because prop.hand is 'b'`);
  // gloves: { mat, on: 'both' | 'near' | 'far', cuff (0..0.9 of the forearm, from the wrist up), r (fist radius) }
  const gv = O.gloves, gm = gv ? M[gv.mat] || M.top : null;
  if (gv && !['both', 'near', 'far'].includes(gv.on)) warn(`${tag}: outfit gloves.on is "${gv.on}" (use both | near | far)`);
  const glove = { n: gv && gv.on !== 'far' ? gm : null, f: gv && gv.on !== 'near' ? gm : null, r: gv ? gv.r ?? B.hand + 0.3 : B.hand, cuff: gv ? clamp(gv.cuff || 0, 0, 0.9) : 0 };
  // contact lines of the far arm: each pixel rims what it overlaps in the deep tone of its own material, so a
  // sleeve crossing a jacket gets a fold-coloured line (not a skin-coloured seam) and the bare hand keeps skin.0
  const skin = M.skin, slv = M[O.sleeveMat] || M.top, rim = new Map();
  for (const c of slv) rim.set(c, slv[0]);
  if (gm) for (const c of gm) rim.set(c, gm[0]);
  if (O.tattoo) for (const c of O.tattoo) rim.set(c, skin[0]);
  for (const c of skin) rim.set(c, skin[0]); // set last: a colour shared with the skin keeps the skin line
  const armRim = (c) => rim.get(c) ?? skin[0];
  // the near arm keeps one line colour (its sleeve's, or the skin's when bare); only a glove gets its own
  const nearSep = (O.sleeve === 'none' ? skin : slv)[0], gset = glove.n ? new Set(glove.n) : null;
  const nearRim = gset ? (c) => (gset.has(c) ? glove.n[0] : nearSep) : nearSep;
  return { spec, B, M, O, glove, armRim, nearRim, head: compileHead(spec.head || MANNEQUIN_HEAD, M), prop: compileProp(spec.prop, M), prop2: compileProp(spec.prop2, M), poses: posesOf(spec) };
}

// Whole sheet for one character spec: { w, h, data (Uint32 RGBA), meta: { head, hand, top } }.
// opts.check (tools only): leave the FX off and return `issues` = [[frame, message], ...] (clipping, hands that
// fall short of the prop they should grip, loose specks).
export function renderSheet(spec, opts = {}) {
  const C = compile(spec), rows = Math.ceil(FRAMES.length / COLS), W = FW * COLS, H = FH * rows;
  const data = new Uint32Array(W * H), meta = { head: [], hand: [], top: [] }, issues = [];
  FRAMES.forEach((name, i) => {
    const P0 = C.poses[name], m = renderFrame(C, opts.check ? { ...P0, fx: null } : P0, C.poses[PREV[name]]);
    if (opts.check) {
      for (const sh of m.K.short) issues.push([name, sh]);
      for (const sp of specks()) issues.push([name, sp]);
    }
    const ox = (i % COLS) * FW, oy = Math.floor(i / COLS) * FH;
    let cut = false; // the figure (not its airy FX) must stay inside the cell
    for (let x = 0; x < FW && !cut; x += 1) cut = !!(solid[x] || solid[(FH - 1) * FW + x]);
    for (let y = 0; y < FH && !cut; y += 1) cut = !!(solid[y * FW] || solid[y * FW + FW - 1]);
    if (cut) { warn(`${spec.name || 'character'}: frame "${name}" touches the edge of its ${FW}x${FH} cell: the art is being clipped`); issues.push([name, 'touches the edge of its cell: the art is being clipped']); }
    for (let y = 0; y < FH; y += 1) data.set(col.subarray(y * FW, (y + 1) * FW), (oy + y) * W + ox);
    meta.head.push(m.head); meta.hand.push(m.hand); meta.top.push(m.top);
  });
  return opts.check ? { w: W, h: H, data, meta, issues } : { w: W, h: H, data, meta };
}
// Separate pieces of the frame just rendered (FX off), smallest first: anything under 12 px is probably a stray.
function specks() {
  const seen = new Uint8Array(NPX), out = [], stack = [];
  for (let i0 = 0; i0 < NPX; i0 += 1) {
    if (!solid[i0] || seen[i0]) continue;
    let n = 0, sx = 0, sy = 0;
    stack.push(i0); seen[i0] = 1;
    while (stack.length) {
      const i = stack.pop(), x = i % FW, y = (i - x) / FW;
      n += 1; sx += x; sy += y;
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        const xx = x + dx, yy = y + dy, j = yy * FW + xx;
        if (xx >= 0 && yy >= 0 && xx < FW && yy < FH && solid[j] && !seen[j]) { seen[j] = 1; stack.push(j); }
      }
    }
    if (n < 12) out.push(`a loose ${n}px speck near x ${Math.round(sx / n)}, y ${Math.round(sy / n)}`);
  }
  return out;
}
// 32x32 head-and-shoulders crop of a relaxed standing pose (any expression).
export function renderPortrait(spec, face = 'neutral') {
  const C = compile(spec), S = 32;
  const m = renderFrame(C, { fl: { x: -4 }, bl: { x: 5 }, fa: [-8, 8], ba: [6, 22], prop: null, face }, null);
  const x0 = clamp(m.head[0] - S / 2 + 1, 0, FW - S), y0 = clamp(m.top - 2, 0, FH - S);
  const data = new Uint32Array(S * S);
  for (let y = 0; y < S; y += 1) data.set(col.subarray((y0 + y) * FW + x0, (y0 + y) * FW + x0 + S), y * S);
  return { w: S, h: S, data };
}
export const faceNames = (spec) => Object.keys((spec.head || MANNEQUIN_HEAD).faces);
export function toCanvas(img) {
  const c = document.createElement('canvas');
  c.width = img.w; c.height = img.h;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.data.buffer), img.w, img.h), 0, 0);
  return c;
}

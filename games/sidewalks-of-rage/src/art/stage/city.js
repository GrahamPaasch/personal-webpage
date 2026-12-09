// PACKAGE P1 "CITY": everything behind the storefront row. Owner: one artist, this file only.
//   paintFar(ctx, env)   far skyline    f 0.16   canvas 474 x 180
//   paintMid(ctx, env)   mid blocks     f 0.34   canvas 647 x 180
//   paintRear(ctx, env)  rear row       f 0.62   canvas 916 x 180
//
// How it is painted: each layer is rendered by a small software rasteriser into two pixel buffers
// (S = local colour, which the framework then hazes; X = emissive detail, composited in env.post so
// lit windows, boards and lettering stay crisp). Light is summed in float buffers with the same
// falloffs as lighting.js (see "software light") and mounted as additive sprites. Typed-array writes
// keep three dense layers inside the paint budget, and nothing here reads a canvas back.
//
// Where things go: the HUD hides y < 22 and the storefront row (its roofs and rooftop signs) hides
// most of y > 34, so every gag keeps its eye-catching part in y 22-40, and each one is placed with
// toLayerX() so it lines up with a gap in the row (the lot, the cross streets, the one-storey shops)
// when that gap is in the middle of the screen.
//
// Display objects (counted against the city budget of 14), 13 used, all sprites. No env.glow / env.flick:
// the framework crops those with a full-canvas read-back that stalls on every pending canvas operation,
// so this file sums its light in float buffers and mounts it as additive sprites (see flushLight):
//   far   aviation beacons (one additive sprite, each beacon on its own phase), the jumbotron's news
//         crawl (2 sprites, see TICKER)
//   mid   live curve chart, video-call active speaker, 5G mast fire, the cheering pair, steady light
//   rear  pot banger + clapping neighbour, balcony guitarist, drone, TV flicker, steady light
import { pixelText } from '../pixel.js';
import { makeCanvas, rng, hash2, bayer4, clamp, smooth } from './kit.js';
import * as P from './palette.js';
import { LAYERS, SLOTS, toLayerX, slot } from './layout.js';

// Words that belong to this file's own set dressing (the joke LISTS come from env.T, see picks()).
const WORDS = {
  news: 'NEWS', clock: '7:00', live: 'LIVE', curve: 'THE CURVE', // jumbotron
  cell: '5G', // the plate bolted to the burning mast
  lease: 'FOR LEASE', // office tower banner, used when the posters list has no "LEASE" line
  thanks: 'THANK YOU' // the 7 pm cheer bedsheet
};
const INK = '#14101c';

// ====================================================================================== raster kit
const _u = new Map();
// '#rrggbb' -> packed little-endian RGBA (opaque)
function U(hex) {
  let v = _u.get(hex);
  if (v === undefined) { const n = parseInt(hex.slice(1), 16); v = (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >>> 16)) >>> 0; _u.set(hex, v); }
  return v;
}
const cu = (c) => (typeof c === 'number' ? c : U(c));
function mixU(a, b, t) { // fast sRGB lerp of two packed colours
  const ar = a & 255; const ag = (a >>> 8) & 255; const ab = (a >>> 16) & 255;
  return (0xff000000 | (Math.round(ab + (((b >>> 16) & 255) - ab) * t) << 16) | (Math.round(ag + (((b >>> 8) & 255) - ag) * t) << 8) | Math.round(ar + ((b & 255) - ar) * t)) >>> 0;
}
const _mx = new Map();
function mix(a, b, t) { // memoised perceptual mix (palette.js OKLab)
  const q = Math.round(clamp(t) * 48); const k = a + b + q;
  let v = _mx.get(k);
  if (v === undefined) { v = q === 0 ? a : q === 48 ? b : P.mix(a, b, q / 48); _mx.set(k, v); }
  return v;
}

// regional light, cached per 1/64 of the street (palette.js does the OKLab math each call)
const memoT = (fn) => { const c = new Map(); return (t) => { const k = Math.round(clamp(t) * 64); let v = c.get(k); if (v === undefined) { v = fn(k / 64); c.set(k, v); } return v; }; };
const KEY = memoT(P.keyAt); const HAZE = memoT(P.horizonAt); const AMB = memoT(P.ambientAt); const WIN = memoT(P.windowAt);

function surf(w, h) { const img = new ImageData(w, h); return { w, h, img, d: new Uint32Array(img.data.buffer) }; }
function toCanvas(s) { const { c, ctx } = makeCanvas(s.w, s.h); ctx.putImageData(s.img, 0, 0); return c; }
function px(s, x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < s.w && y < s.h) s.d[y * s.w + x] = cu(c); }
function rect(s, x, y, w, h, c) {
  let x0 = Math.round(x); let y0 = Math.round(y); let x1 = x0 + Math.round(w); let y1 = y0 + Math.round(h);
  if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 > s.w) x1 = s.w; if (y1 > s.h) y1 = s.h;
  if (x1 <= x0 || y1 <= y0) return;
  const v = cu(c); const d = s.d; const W = s.w;
  for (let j = y0; j < y1; j += 1) d.fill(v, j * W + x0, j * W + x1);
}
const hl = (s, x, y, w, c) => rect(s, x, y, w, 1, c);
const vl = (s, x, y, h, c) => rect(s, x, y, 1, h, c);
const clear = (s, x, y, w, h) => rect(s, x, y, w, h, 0);
// first painted row at or below y in column x (where a leg or a cable lands); y + 40 if none
function roofBelow(s, x, y) { x = Math.round(x); for (let yy = Math.round(y); yy < Math.min(s.h, y + 40); yy += 1) if (s.d[yy * s.w + x] >>> 24) return yy; return Math.min(s.h, y + 40); }
const frameRect = (s, x, y, w, h, c) => { hl(s, x, y, w, c); hl(s, x, y + h - 1, w, c); vl(s, x, y, h, c); vl(s, x + w - 1, y, h, c); };
// Bresenham line; `dash` > 0 skips every dash-th pixel (thin cables, guy wires)
function line(s, x0, y0, x1, y1, c, dash = 0) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const v = cu(c); const dx = Math.abs(x1 - x0); const dy = -Math.abs(y1 - y0); const sx = x0 < x1 ? 1 : -1; const sy = y0 < y1 ? 1 : -1;
  let e = dx + dy; let n = 0;
  for (;;) {
    if (!dash || (n % dash) !== dash - 1) px(s, x0, y0, v);
    n += 1;
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x0 += sx; }
    if (e2 <= dx) { e += dx; y0 += sy; }
  }
}
// blend a colour over what is painted (only where something is painted unless `any`)
function blend(s, x, y, c, a, any = false) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= s.w || y >= s.h) return;
  const i = y * s.w + x; const o = s.d[i];
  if (o >>> 24 === 0) { if (any) s.d[i] = cu(c); return; }
  s.d[i] = mixU(o, cu(c), a);
}
// two-colour ordered dither: amount 0 = all a, 1 = all b
function dither(s, x, y, w, h, a, b, amount) {
  const A = cu(a); const B = cu(b);
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) px(s, x + i, y + j, bayer4(x + i, y + j) < amount ? B : A);
}
// vertical tone ramp with ordered dither (colours dark -> light or any order), only over painted pixels if `only`
function vramp(s, x, y, w, h, cols, only = false) {
  const n = cols.length - 1; const C = cols.map(cu);
  for (let j = 0; j < h; j += 1) {
    const yy = y + j; if (yy < 0 || yy >= s.h) continue;
    const f = (j / Math.max(1, h - 1)) * n;
    for (let i = 0; i < w; i += 1) {
      const xx = x + i; if (xx < 0 || xx >= s.w) continue;
      if (only && s.d[yy * s.w + xx] >>> 24 === 0) continue;
      let k = Math.floor(f + bayer4(xx, yy) - 0.25); if (k < 0) k = 0; if (k > n) k = n;
      s.d[yy * s.w + xx] = C[k];
    }
  }
}
// filled ellipse (integer spans)
function disc(s, cx, cy, rx, ry, c) {
  for (let j = -ry; j <= ry; j += 1) {
    const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / ((ry + 0.5) * (ry + 0.5)))));
    rect(s, cx - span, cy + j, span * 2 + 1, 1, c);
  }
}
// a tiny bitmap: rows of characters, `pal` maps a character to a colour ('.' / ' ' = skip)
function bitmap(s, x, y, rows, pal, flip = false) {
  for (let j = 0; j < rows.length; j += 1) {
    const r = rows[j];
    for (let i = 0; i < r.length; i += 1) {
      const ch = r[i]; if (ch === '.' || ch === ' ') continue;
      const c = pal[ch]; if (c === undefined) continue;
      px(s, flip ? x + r.length - 1 - i : x + i, y + j, c);
    }
  }
}
// copy a surface into a canvas strip frame
function surfToFrames(list) {
  const fw = list[0].w; const fh = list[0].h;
  const all = surf(fw * list.length, fh);
  list.forEach((f, k) => { for (let j = 0; j < fh; j += 1) all.d.set(f.d.subarray(j * fw, (j + 1) * fw), j * all.w + k * fw); });
  return { canvas: toCanvas(all), fw, fh };
}

// ---- software light. lighting.js draws light with canvas gradients; every gradient fill is GPU work
// that the framework's crop read-back then has to wait for, so this file sums its light in float
// buffers instead and hands the framework one finished canvas per layer (or per light sprite).
// Same model as the canvas 'lighter' mode: premultiplied colour adds up; alpha = the brightest channel.
function lightBuf(w, h) { return { w, h, r: new Float32Array(w * h), g: new Float32Array(w * h), b: new Float32Array(w * h), any: false, x0: w, y0: h, x1: -1, y1: -1 }; }
const _rgb = new Map();
const rgbOf = (hex) => { let v = _rgb.get(hex); if (!v) { v = P.hex2rgb(hex); _rgb.set(hex, v); } return v; };
function lAdd(B, x, y, rgb, a) {
  if (a <= 0.002 || x < 0 || y < 0 || x >= B.w || y >= B.h) return;
  const i = y * B.w + x; B.r[i] += rgb[0] * a; B.g[i] += rgb[1] * a; B.b[i] += rgb[2] * a; B.any = true;
  if (x < B.x0) B.x0 = x; if (x > B.x1) B.x1 = x; if (y < B.y0) B.y0 = y; if (y > B.y1) B.y1 = y;
}
// round halo (as L.glow): power = falloff exponent, core = radius share at full strength, squash = ry/rx
function lGlow(B, cx, cy, r, color, a = 1, o = {}) {
  const power = o.power ?? 2; const core = o.core || 0; const sq = o.squash ?? 1; const rgb = rgbOf(color);
  const X0 = Math.round(cx); const Y0 = Math.round(cy); const R = Math.ceil(r); const RY = Math.ceil(r * sq);
  for (let j = -RY; j <= RY; j += 1) {
    for (let i = -R; i <= R; i += 1) {
      const d = Math.sqrt(i * i + (j / sq) * (j / sq)) / r; if (d >= 1) continue;
      lAdd(B, X0 + i, Y0 + j, rgb, a * (d <= core ? 1 : Math.pow(1 - (d - core) / (1 - core), power)));
    }
  }
}
// halo hugging a rectangle (as L.bar): `a` on the rect, fading out over `bleed` px with rounded corners
function lBar(B, x, y, w, h, color, a = 0.5, bleed = 4, power = 2) {
  const rgb = rgbOf(color);
  for (let j = -bleed; j < h + bleed; j += 1) {
    for (let i = -bleed; i < w + bleed; i += 1) {
      const dx = i < 0 ? -i : i >= w ? i - w + 1 : 0; const dy = j < 0 ? -j : j >= h ? j - h + 1 : 0;
      const d = Math.max(dx, dy) + Math.min(dx, dy) * 0.45; if (d > bleed) continue;
      lAdd(B, x + i, y + j, rgb, a * Math.pow(1 - d / (bleed + 1), power));
    }
  }
}
// cone of light from a point (as L.cone): dir 0 = right, 90 = down, 270 = up
function lCone(B, x, y, dirDeg, spreadDeg, len, color, a = 0.4, hold = 0.2) {
  const rgb = rgbOf(color); const dir = (dirDeg * Math.PI) / 180; const half = (spreadDeg * Math.PI) / 360; const L0 = Math.ceil(len);
  for (let j = -L0; j <= L0; j += 1) {
    for (let i = -L0; i <= L0; i += 1) {
      const vx = Math.floor(x) + i + 0.5 - x; const vy = Math.floor(y) + j + 0.5 - y; const d = Math.sqrt(vx * vx + vy * vy) / len;
      if (d >= 1) continue;
      let da = Math.atan2(vy, vx) - dir; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da)));
      if (da >= half) continue;
      const fa = 1 - smooth(half * 0.45, half, da); const fr = d < hold ? 1 - 0.3 * (d / hold) : 0.7 * (1 - (d - hold) / (1 - hold));
      lAdd(B, Math.floor(x) + i, Math.floor(y) + j, rgb, a * fa * fr);
    }
  }
}
// light falling out of an opening onto what is below it (as L.spill)
function lSpill(B, x, y, w, len, color, a = 0.3, spread = 0.45) {
  const rgb = rgbOf(color);
  for (let j = 0; j < len; j += 1) {
    const u = j / len; const f = u < 0.4 ? 1 - 0.55 * (u / 0.4) : 0.45 * (1 - (u - 0.4) / 0.6);
    for (let i = Math.floor(x - j * spread); i < Math.ceil(x + w + j * spread); i += 1) lAdd(B, i, y + j, rgb, a * f);
  }
}
// the buffer (or a box of it) as a canvas whose premultiplied colour is the summed light
function lightCanvas(B, x0 = 0, y0 = 0, w = B.w, h = B.h) {
  const s = surf(w, h);
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const k = (y0 + j) * B.w + x0 + i; const r = B.r[k]; const g = B.g[k]; const b = B.b[k];
      const m = r > g ? (r > b ? r : b) : (g > b ? g : b); if (m < 0.5) continue;
      const A = m > 255 ? 255 : m; const sc = 255 / A;
      s.d[j * w + i] = ((Math.round(A) << 24) | (Math.min(255, Math.round(b * sc)) << 16) | (Math.min(255, Math.round(g * sc)) << 8) | Math.min(255, Math.round(r * sc))) >>> 0;
    }
  }
  return toCanvas(s);
}
// A layer's steady light, cropped here to where there is any, mounted as one static additive sprite.
// (env.glow would do the same, but the framework crops it with a full-canvas read-back, and that
// read-back stalls on every pending canvas operation: tens of ms per layer in the headless preview.)
// Dropped on quality 'low' exactly like env.glow.
function flushLight(env, B, id) {
  if (!B.any) return;
  const { x0, y0, x1, y1 } = B;
  env.sprite({ id, frames: lightCanvas(B, x0, y0, x1 - x0 + 1, y1 - y0 + 1), x: x0, y: y0, blend: 'add', quality: 'high', order: 0 });
}

// 3x5 font as bit masks, recorded from pixel.js through a stand-in context (no canvas, no read-back)
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,!?-\'&%$:()/#+"';
let FONT = null;
function font() {
  if (FONT) return FONT;
  FONT = {};
  for (const ch of CHARS) {
    let m = 0;
    pixelText({ fillStyle: '', fillRect(x, y) { m |= 1 << (y * 3 + x); } }, ch, 0, 0, '#ffffff');
    FONT[ch] = m;
  }
  return FONT;
}
const textW = (str, scale = 1) => Math.max(0, String(str).length * 4 * scale - scale);
// o: { scale }
function text(s, str, x, y, c, o = {}) {
  const F = font(); const v = cu(c); const sc = o.scale || 1; let cx = Math.round(x); y = Math.round(y);
  for (const ch of String(str).toUpperCase()) {
    const m = F[ch] || 0;
    for (let b = 0; b < 15; b += 1) if (m & (1 << b)) rect(s, cx + (b % 3) * sc, y + Math.floor(b / 3) * sc, sc, sc, v);
    cx += 4 * sc;
  }
}
const textC = (s, str, cx, y, c, o) => text(s, str, Math.round(cx - textW(str, (o && o.scale) || 1) / 2), y, c, o);
// Split a line into two balanced lines (or keep one when it is short).
function split2(line, max = 15) {
  const words = String(line).split(/\s+/).filter(Boolean);
  if (line.length <= max || words.length < 2) return [line];
  let best = null;
  for (let i = 1; i < words.length; i += 1) {
    const a = words.slice(0, i).join(' '); const b = words.slice(i).join(' ');
    const score = Math.max(a.length, b.length);
    if (!best || score < best.score) best = { a, b, score };
  }
  return [best.a, best.b];
}

// East-facing silhouette edges catch the first light: every painted pixel whose right-hand neighbour is
// empty is pulled toward the key colour (colAt / amtAt vary west -> east).
function rimEast(s, colAt, amtAt, y0 = 0, y1 = s.h) {
  const { w, d } = s;
  for (let x = 0; x < w; x += 1) {
    const a = amtAt(x); if (a <= 0) continue; const k = U(colAt(x));
    for (let y = y0; y < y1; y += 1) {
      const i = y * w + x;
      if (d[i] >>> 24 && (x === w - 1 || d[i + 1] >>> 24 === 0)) d[i] = mixU(d[i], k, a);
    }
  }
}
// Sky-facing roof edges: painted pixels with nothing above them get a faint sky sheen (it rained).
function rimTop(s, colAt, amtAt, y0 = 0, y1 = s.h) {
  const { w, d } = s;
  for (let x = 0; x < w; x += 1) {
    const a = amtAt(x); if (a <= 0) continue; const k = U(colAt(x));
    for (let y = Math.max(1, y0); y < y1; y += 1) {
      const i = y * w + x;
      if (d[i] >>> 24 && d[i - w] >>> 24 === 0) d[i] = mixU(d[i], k, a);
    }
  }
}
// Steam / smoke: a dissolving dithered plume that rises and leans west on the wind.
// o: { len, rise, lean, r0, r1, lit, shade, density, seed }
function plume(s, x, y, o) {
  const n = o.len; const lit = cu(o.lit); const sh = cu(o.shade);
  for (let i = 0; i < n; i += 1) {
    const u = i / n; const cx = x - o.lean * Math.pow(u, 1.25) * n; const cy = y - o.rise * Math.sqrt(u) * n;
    const r = o.r0 + (o.r1 - o.r0) * u; const dens = (o.density ?? 1) * (1 - u) * (1 - u * 0.4);
    for (let j = -Math.ceil(r); j <= Math.ceil(r); j += 1) {
      for (let k = -Math.ceil(r); k <= Math.ceil(r); k += 1) {
        const dd = (k * k + j * j) / (r * r + 0.01); if (dd > 1) continue;
        const X0 = Math.round(cx + k); const Y0 = Math.round(cy + j);
        const keep = dens * (1 - dd * 0.7) * (0.55 + 0.45 * hash2(X0, Y0, o.seed || 3));
        if (keep < bayer4(X0, Y0) + 0.08) continue;
        px(s, X0, Y0, j < -r * 0.2 || k > r * 0.35 ? lit : sh);
      }
    }
  }
}

// ====================================================================================== shared plan
const F_FAR = LAYERS.far.f; const F_MID = LAYERS.mid.f; const F_REAR = LAYERS.rear.f;
const gapX = (id) => { const s = slot(id); return s.x + s.w / 2; };
const atMid = (id) => Math.round(toLayerX(gapX(id), F_MID));
const atRear = (id) => Math.round(toLayerX(gapX(id), F_REAR));

// The jumbotron stands on the mid blocks behind the lot. Its news crawl is two FAR-layer sprites that
// show through a hole cut in the mid canvas (the far layer is drawn behind the mid one, and the mid
// blocks are opaque around the hole), with the parallax difference added back in tick(). That gives a
// smoothly scrolling crawl with no mask: the part of a frame outside the hole hides behind the NEWS
// and clock boxes, which are wider than one page step.
const JUMBO = (() => {
  const w = 82; const x = atMid('lot') - 41; const y = 22;
  return { x, y, w, h: 31, hole: { x: x + 19, y: y + 1, w: 44, h: 7 }, chart: { x: x + 3, y: y + 18, w: 76, h: 11 } };
})();
const TICKER = { step: 16, speed: 15, maxW: 4096 }; // page step (px), crawl speed (art px/s), texture width cap

// Billboard / sign lines from the shared joke list. Lines the sky's banner plane flies and lines other
// packages paint as their own gag are skipped; each slot prefers a theme and falls back to any line.
const PICKS = new WeakMap();
function picks(T) {
  if (PICKS.has(T)) return PICKS.get(T);
  const sky = new Set(T.skyBanners(6));
  const elsewhere = /SEED OIL|NO NOTES|UDDERLY|TRUST THE SCIENCE/;
  const pool = T.data.billboards.filter((l) => !sky.has(l.slice(0, 38)) && !elsewhere.test(l));
  const used = new Set();
  const take = (prefs, i) => { // first unused line matching the earliest preference, else any unused line
    let l = null;
    for (const re of prefs) { l = pool.find((q) => !used.has(q) && re.test(q)); if (l) break; }
    if (!l) l = pool.find((q) => !used.has(q)) || T.billboard(i);
    used.add(l); return l;
  };
  const out = {
    A: take([/GUIDANCE/, /MASK/, /FEET/, /PLEXI/], 12), // mid, west: Team Fauci's pitch
    B: take([/LILY/, /EXPONENTIAL/, /CHESS|RICE/], 16), // mid, by the office tower: exponential growth
    C: take([/CODE BRO/, /RESEARCH/, /POWDER/], 5), // mid, east: Team Rogan's pitch
    D: take([/DOUBLING/, /LOG|EXPONENTIAL/, /CURVE/], 18), // mid, far east: exponential growth again
    count: take([/^(DAY|WEEK) [\d,]+ OF /], 2), // rear rooftop counter board
    mural: take([/VET/, /PLUNGE|COLD/, /POWDER/], 1) // rear painted wall ad (an old vet's sign)
  };
  const lease = T.data.posters.find((p) => /LEASE/.test(p));
  out.lease = lease || WORDS.lease;
  PICKS.set(T, out);
  return out;
}

// ====================================================================================== FAR
// The downtown skyline, three depths deep. West: orderly glass and a dome. Middle: a suspension
// bridge and a clock tower. East: older stone, stacks, a wheel and a broadcast mast against the dawn.
function farTower(S, o) {
  const { x, w, top, base, face, side, hi, sideW } = o;
  const prof = o.profile || (() => 0);
  for (let y = top; y < base; y += 1) {
    const ins = prof(y - top); const x0 = x + ins; const ww = w - ins * 2;
    if (ww <= 0) continue;
    rect(S, x0, y, ww, 1, face);
    if (sideW && ww > sideW + 1) rect(S, x0 + ww - sideW, y, sideW, 1, side);
  }
  // roof lines catch the sky wherever the silhouette steps
  let prev = -1;
  for (let y = top; y < Math.min(base, top + 40); y += 1) {
    const ins = prof(y - top);
    if (ins !== prev) { const x0 = x + ins; const ww = w - ins * 2; if (ww > 0) rect(S, x0, y, ww - (sideW && ww > sideW + 1 ? sideW : 0), 1, hi); prev = ins; }
  }
}

export function paintFar(ctx, env) {
  const { W, H } = env; const S = surf(W, H); const X = surf(W, H);
  const r = rng(4711);
  const T = (x) => clamp(x / (W - 1));
  const beacons = [];
  // local colour of a far wall: deep ambient shade pushed toward the horizon colour with distance
  const faceAt = (t, row, v = 0) => mix(mix(AMB(t), HAZE(t), [0.5, 0.26, 0.1][row]), '#ffffff', v);
  const sideAt = (t, row) => mix(faceAt(t, row), KEY(t), 0.1 + 0.42 * smooth(0.25, 0.95, t) + (row === 2 ? 0.06 : 0));
  const litAt = (t, row) => mix(WIN(t), HAZE(t), [0.5, 0.25, 0.12][row]);

  // ---- generic tower with a silhouette profile, a facade style and a few lit windows
  function tower(o) {
    const t = T(o.x + o.w / 2); const row = o.row;
    const face = faceAt(t, row, o.v || 0); const side = sideAt(t, row); const hi = mix(face, KEY(t), 0.22);
    const sideW = o.w >= 9 ? 2 : 1; const base = o.base || 112;
    farTower(S, { x: o.x, w: o.w, top: o.top, base, face, side, hi, sideW, profile: o.profile });
    const dark = mix(face, AMB(t), 0.4); const pale = mix(face, HAZE(t), 0.22);
    const prof = o.profile || (() => 0);
    const seed = o.x * 7 + o.top;
    for (let y = o.top + 2; y < base; y += 1) { // facade texture: floor bands, ribs, or a glass curtain reflecting the sky
      const ins = prof(y - o.top); const x0 = o.x + ins + 1; const x1 = o.x + o.w - ins - sideW - 1;
      if (x1 <= x0) continue;
      if (o.style === 'bands' && (y - o.top) % 3 === 0) rect(S, x0, y, x1 - x0, 1, dark);
      else if (o.style === 'ribs') { for (let xx = x0 + ((o.x) & 1); xx < x1; xx += 2) px(S, xx, y, dark); } else if (o.style === 'glass' && (y - o.top) % 2 === 0) rect(S, x0, y, x1 - x0, 1, (y - o.top) % 4 === 0 ? pale : dark);
      else if (o.style === 'grid' && (y - o.top) % 3 !== 0) { for (let xx = x0; xx < x1; xx += 2) px(S, xx, y, dark); }
    }
    // lit windows: whole floors left on, a stair core, a few lonely singles
    const lit = U(litAt(t, row)); const litDim = U(mix(litAt(t, row), face, 0.45));
    const density = o.lit ?? 0.5;
    for (let y = o.top + 3; y < Math.min(base - 4, 96); y += 3) {
      const ins = prof(y - o.top); const x0 = o.x + ins + 1; const x1 = o.x + o.w - ins - sideW - 1;
      if (x1 - x0 < 2) continue;
      const floorOn = hash2(y, seed, 3) < 0.13 * density * 2;
      for (let xx = x0; xx < x1; xx += 2) {
        const h = hash2(xx, y, seed);
        if (floorOn ? h < 0.7 : h < 0.045 * density * 2) px(X, xx, y, h < 0.3 ? litDim : lit);
      }
    }
    if (o.core) { const cx = o.x + Math.floor(o.w * 0.3); for (let y = o.top + 4; y < Math.min(base - 4, 92); y += 3) if (hash2(cx, y, seed) < 0.75) px(X, cx, y, litDim); }
    return { face, side, hi, t };
  }
  const antenna = (x, y, h, row, beacon = true) => {
    const t = T(x); vl(S, x, y - h, h, faceAt(t, row, 0.04));
    if (beacon) beacons.push([x, y - h]);
  };
  const tanks = (x, y, row) => { const t = T(x); const c = faceAt(t, row); rect(S, x, y - 3, 3, 3, c); px(S, x + 1, y - 4, c); px(S, x + 2, y - 2, sideAt(t, row)); };

  // ---- row 0: ghosts, the far side of downtown
  const ghosts = [[14, 20, 46], [58, 13, 34], [96, 16, 50], [136, 22, 58], [204, 18, 54], [238, 12, 44], [286, 20, 52], [338, 15, 40], [372, 24, 56], [416, 14, 46], [446, 20, 52]];
  for (const [x, w, top] of ghosts) {
    const stepped = hash2(x, 1, 9) < 0.5;
    tower({ x, w, top, row: 0, style: hash2(x, 2, 9) < 0.5 ? 'bands' : 'plain', lit: 0.25, profile: stepped ? (d) => (d < 5 ? 3 : d < 11 ? 1 : 0) : null });
    if (hash2(x, 3, 9) < 0.5) antenna(x + Math.floor(w / 2), top, 6, 0, false);
  }

  // ---- the suspension bridge (row 0/1): two portal towers, main cables, hangers, a lit deck
  {
    const deckY = 64; const tA = 180; const tB = 266; const topY = 34; const endA = 140; const endB = 306;
    const tb = T((tA + tB) / 2); const steel = faceAt(tb, 0, 0.02); const steelHi = sideAt(tb, 0);
    const cableY = (x) => {
      if (x < tA) return topY + 1 + (deckY - 3 - topY) * Math.pow((tA - x) / (tA - endA), 1.35);
      if (x > tB) return topY + 1 + (deckY - 3 - topY) * Math.pow((x - tB) / (endB - tB), 1.35);
      const u = (x - tA) / (tB - tA); return topY + 1 + (deckY - 6 - topY) * (1 - Math.pow(2 * u - 1, 2));
    };
    for (let x = endA; x <= endB; x += 1) {
      const cy = Math.round(cableY(x));
      px(S, x, cy, steel); if (x > endA && Math.round(cableY(x - 1)) !== cy) px(S, x, Math.round(cableY(x - 1)), steel);
      if ((x - tA) % 4 === 0 && x > endA + 6 && x < endB - 6) for (let y = cy + 1; y < deckY; y += 2) px(S, x, y, steel); // hangers
    }
    rect(S, endA - 6, deckY, endB - endA + 12, 2, steel); hl(S, endA - 6, deckY, endB - endA + 12, steelHi);
    for (let x = endA - 4; x < endB + 6; x += 4) { px(S, x, deckY + 2, steel); px(S, x + 1, deckY + 3, steel); px(S, x + 2, deckY + 2, steel); } // truss
    for (const tx of [tA, tB]) {
      rect(S, tx - 3, topY, 2, 80, steel); rect(S, tx + 2, topY, 2, 80, steel); vl(S, tx + 3, topY, 80, steelHi);
      rect(S, tx - 4, topY - 1, 9, 2, steel); hl(S, tx - 4, topY - 1, 9, steelHi);
      for (const by of [topY + 6, topY + 14, topY + 23]) rect(S, tx - 1, by, 3, 1, steel);
      for (let y = topY + 7; y < topY + 13; y += 1) px(S, tx - 1 + ((y - topY) % 3), y, steel); // cross bracing
      beacons.push([tx, topY - 2]);
    }
    const lamp = U(mix(WIN(tb), HAZE(tb), 0.35));
    for (let x = endA; x < endB; x += 5) px(X, x + (hash2(x, 1, 5) < 0.3 ? 1 : 0), deckY - 1, lamp);
  }

  // ---- row 1: the main skyline (hand-placed, west -> east)
  const step3 = (d) => (d < 6 ? 3 : d < 14 ? 2 : d < 24 ? 1 : 0);
  const step2 = (d) => (d < 5 ? 2 : d < 12 ? 1 : 0);
  const pyramid = (n) => (d) => Math.max(0, n - d);
  const main = [
    // west: the institutional quarter
    { x: 2, w: 13, top: 54, style: 'grid' }, { x: 18, w: 10, top: 42, style: 'glass', ant: 5 }, { x: 31, w: 15, top: 50, style: 'bands', tank: 1 },
    { x: 48, w: 12, top: 29, style: 'glass', profile: step3, ant: 9, core: 1, lit: 0.8 }, { x: 62, w: 8, top: 44, style: 'ribs' }, { x: 72, w: 8, top: 44, style: 'ribs' },
    { x: 84, w: 13, top: 37, style: 'glass', ant: 6, lit: 0.9 }, { x: 99, w: 9, top: 52, style: 'grid' },
    { x: 134, w: 11, top: 45, style: 'bands', ant: 4 }, { x: 147, w: 14, top: 55, style: 'grid', tank: 1 },
    // middle: lower, mixed
    { x: 163, w: 10, top: 49, style: 'ribs', profile: step2 }, { x: 196, w: 13, top: 57, style: 'grid' }, { x: 240, w: 12, top: 50, style: 'bands', profile: step2, tank: 1 },
    { x: 254, w: 9, top: 58, style: 'plain' }, { x: 282, w: 12, top: 47, style: 'grid', ant: 4 },
    // east: old stone, setbacks and crowns
    { x: 298, w: 14, top: 43, style: 'ribs', profile: step3 }, { x: 314, w: 11, top: 31, style: 'ribs', profile: (d) => (d < 4 ? 4 : d < 9 ? 3 : d < 16 ? 2 : d < 26 ? 1 : 0), ant: 8, core: 1 },
    { x: 327, w: 15, top: 51, style: 'bands', tank: 1 }, { x: 398, w: 13, top: 41, style: 'ribs', profile: pyramid(4), ant: 5 },
    { x: 430, w: 15, top: 47, style: 'grid', profile: step2, tank: 1 }, { x: 448, w: 11, top: 38, style: 'ribs', profile: step3, ant: 6 }, { x: 461, w: 13, top: 52, style: 'bands' }
  ];
  for (const b of main) {
    tower({ ...b, row: 1 });
    if (b.ant) antenna(b.x + Math.floor(b.w / 2), b.top, b.ant, 1, b.ant >= 5);
    if (b.tank) tanks(b.x + 2 + Math.floor(hash2(b.x, 4, 4) * (b.w - 7)), b.top, 1);
  }
  rect(S, 70, 52, 2, 2, faceAt(T(70), 1)); // skybridge between the twin slabs

  // the dome of the west (row 1): colonnaded drum, ribbed dome, lantern, flag
  {
    const cx = 121; const t = T(cx); const c = faceAt(t, 1, 0.03); const hi = sideAt(t, 1); const dk = mix(c, AMB(t), 0.35);
    rect(S, cx - 12, 62, 25, 50, c); hl(S, cx - 12, 62, 25, mix(c, KEY(t), 0.2)); rect(S, cx + 11, 63, 2, 49, hi);
    rect(S, cx - 7, 55, 15, 7, c); for (let xx = cx - 6; xx < cx + 7; xx += 2) vl(S, xx, 56, 5, dk); // drum colonnade
    hl(S, cx - 8, 54, 17, mix(c, KEY(t), 0.25));
    for (let j = 0; j < 7; j += 1) { const half = Math.round(7 * Math.sqrt(1 - (j / 7) * (j / 7))); rect(S, cx - half, 53 - j, half * 2 + 1, 1, c); px(S, cx + half, 53 - j, hi); if (half > 2) px(S, cx - 2, 53 - j, dk); }
    rect(S, cx - 1, 43, 3, 4, c); px(S, cx + 1, 44, hi); vl(S, cx, 38, 5, c); rect(S, cx + 1, 38, 3, 2, mix(c, KEY(t), 0.3));
    for (let xx = cx - 10; xx < cx + 10; xx += 3) px(X, xx, 66, U(litAt(t, 1))); // lit portico
    for (let xx = cx - 5; xx < cx + 6; xx += 2) px(X, xx, 58, U(mix(litAt(t, 1), c, 0.4)));
  }
  // the clock tower of the middle (row 1): the street's neutral landmark
  {
    const cx = 222; const t = T(cx); const c = faceAt(t, 1, 0.02); const hi = sideAt(t, 1);
    rect(S, cx - 4, 46, 9, 66, c); rect(S, cx + 3, 46, 2, 66, hi);
    for (let j = 0; j < 6; j += 1) rect(S, cx - 4 + j, 45 - j, 9 - j * 2, 1, j ? c : mix(c, KEY(t), 0.2));
    vl(S, cx, 34, 6, c); rect(S, cx - 5, 46, 11, 1, mix(c, KEY(t), 0.25)); rect(S, cx - 5, 56, 11, 1, mix(c, AMB(t), 0.3));
    const face = mix(P.LIGHT.winNeutral, HAZE(t), 0.2);
    for (let j = -3; j <= 3; j += 1) for (let i = -3; i <= 3; i += 1) { const d = Math.hypot(i, j); if (d > 2.4 && d < 3.6) blend(S, cx + i, 51 + j, face, 0.35); } // the lit face's halo
    disc(X, cx, 51, 2, 2, face); px(X, cx, 51, U(INK)); px(X, cx, 50, U(INK)); px(X, cx + 1, 51, U(INK));
    beacons.push([cx, 33]);
  }
  // east: twin stacks, steam leaning west on the wind, lit from the dawn side
  for (const [sx, top] of [[352, 44], [360, 48]]) {
    const t = T(sx); const c = faceAt(t, 1, 0.02);
    for (let y = top; y < 112; y += 1) { const half = 1 + Math.floor((y - top) / 26); rect(S, sx - half, y, half * 2 + 1, 1, c); px(S, sx + half, y, sideAt(t, 1)); }
    rect(S, sx - 1, top + 3, 3, 2, mix(c, '#c8643a', 0.45)); rect(S, sx - 1, top + 9, 3, 2, mix(c, '#c8643a', 0.45));
    plume(S, sx, top - 2, { len: 30, rise: 0.32, lean: 1.0, r0: 1.2, r1: 4.2, lit: mix(HAZE(t), KEY(t), 0.5), shade: mix(HAZE(t), AMB(t), 0.35), density: 0.95, seed: sx });
    beacons.push([sx, top]);
  }
  // east: the observation wheel
  {
    const cx = 380; const cy = 60; const R = 15; const t = T(cx); const c = faceAt(t, 0, 0.0); const c1 = faceAt(t, 1);
    for (let a = 0; a < 96; a += 1) { const an = (a / 96) * Math.PI * 2; px(S, Math.round(cx + Math.cos(an) * R), Math.round(cy + Math.sin(an) * R), c1); }
    for (let k = 0; k < 8; k += 1) { const an = (k / 8) * Math.PI * 2 + 0.2; line(S, cx, cy, cx + Math.cos(an) * R, cy + Math.sin(an) * R, c, 2); }
    for (let k = 0; k < 16; k += 1) { const an = (k / 16) * Math.PI * 2 + 0.2; const gx = Math.round(cx + Math.cos(an) * R); const gy = Math.round(cy + Math.sin(an) * R); px(S, gx, gy + 1, c1); if (k % 2 === 0) px(X, gx, gy, U(mix(k % 4 ? P.NEON.amber : P.NEON.pink, HAZE(t), 0.3))); }
    line(S, cx, cy, cx - 7, 112, c1); line(S, cx, cy, cx + 7, 112, c1); rect(S, cx - 1, cy - 1, 3, 3, c1);
  }
  // east: the broadcast mast, lattice and guy wires, three stacked beacons
  {
    const mx = 422; const top = 23; const t = T(mx); const c = faceAt(t, 1, 0.02); const hi = sideAt(t, 1);
    for (let y = top; y < 112; y += 1) {
      const half = y < top + 10 ? 0 : 1 + Math.floor((y - top) / 34);
      if (half === 0) px(S, mx, y, c); else { px(S, mx - half, y, c); px(S, mx + half, y, hi); if ((y & 1) === 0) px(S, mx - half + 1 + ((y >> 1) % Math.max(1, half * 2 - 1)), y, c); }
    }
    line(S, mx, top + 12, mx - 26, 100, c, 3); line(S, mx, top + 12, mx + 22, 96, c, 3); line(S, mx, top + 34, mx - 14, 100, c, 3);
    rect(S, mx - 2, top + 16, 5, 1, c); rect(S, mx - 2, top + 30, 5, 1, c);
    beacons.push([mx, top], [mx, top + 16], [mx, top + 30]);
  }

  // ---- cranes on the skyline
  const crane = (x, top, jibL, jibR, row) => {
    const t = T(x); const c = faceAt(t, row, 0.03);
    for (let y = top; y < 112; y += 1) { px(S, x, y, c); if ((y & 1) === 0) px(S, x + 1, y, c); }
    hl(S, x - jibL, top + 2, jibL + jibR, c); line(S, x, top, x - jibL + 2, top + 2, c, 2); line(S, x, top, x + jibR - 2, top + 2, c, 2);
    rect(S, x + jibR - 4, top + 3, 3, 2, c); vl(S, x - jibL + 5, top + 3, 7, c); px(S, x - jibL + 5, top + 10, sideAt(t, row));
    beacons.push([x, top - 1]);
  };
  crane(112, 40, 18, 7, 1); crane(274, 41, 7, 20, 1); crane(344, 36, 16, 6, 0);

  // ---- row 2: the near edge of downtown, lower and darker, hiding the bases
  let x = -4;
  while (x < W) {
    const w = 7 + Math.floor(r() * 12); const t = T(x + w / 2);
    const env2 = 70 - 10 * Math.exp(-Math.pow((x - 60) / 46, 2)) - 8 * Math.exp(-Math.pow((x - 330) / 40, 2)) - 5 * Math.exp(-Math.pow((x - 440) / 30, 2));
    const top = Math.round(env2 + (r() - 0.5) * 14);
    if (r() < 0.12) { x += 4; continue; }
    const style = ['grid', 'bands', 'ribs', 'plain', 'grid'][Math.floor(r() * 5)];
    tower({ x, w, top, row: 2, style, lit: 0.6, profile: r() < 0.25 ? step2 : null });
    if (r() < 0.3) tanks(x + 1 + Math.floor(r() * Math.max(1, w - 5)), top, 2);
    if (r() < 0.22) antenna(x + 1 + Math.floor(r() * (w - 2)), top, 3 + Math.floor(r() * 3), 2, false);
    if (r() < 0.18) { const c = faceAt(t, 2); rect(S, x + 1, top - 2, Math.max(3, w - 6), 2, c); } // penthouse / plant room
    x += w + (r() < 0.3 ? 1 : 0);
  }
  rect(S, 0, 112, W, H - 112, faceAt(0.5, 2));

  // first light along every east-facing edge, strongest toward the Studio
  rimEast(S, (xx) => KEY(T(xx)), (xx) => 0.16 + 0.5 * smooth(0.2, 1, T(xx)), 0, 112);

  // ---- aviation beacons: one additive sprite, every beacon on its own phase (sharp flash, slow fade)
  for (const [bx, by] of beacons) px(X, bx, by, U('#ff8a8e'));
  {
    const n = 6; const LV = [1, 0.5, 0.26, 0.13, 0.06, 0.03];
    const x0 = Math.min(...beacons.map((b) => b[0])) - 6; const y0 = Math.min(...beacons.map((b) => b[1])) - 6;
    const fw = Math.max(...beacons.map((b) => b[0])) + 7 - x0; const fh = Math.max(...beacons.map((b) => b[1])) + 7 - y0;
    const B = lightBuf(fw * n, fh);
    beacons.forEach(([bx, by]) => {
      const ph = Math.floor(hash2(bx, by, 7) * n);
      for (let k = 0; k < n; k += 1) {
        const lv = LV[(k - ph + n) % n];
        lGlow(B, bx - x0 + k * fw, by - y0, 5, P.NEON.red, 0.85 * lv, { power: 2.2 });
        if (lv > 0.4) lAdd(B, bx - x0 + k * fw, by - y0, rgbOf('#ffd0d0'), 0.8);
      }
    });
    env.sprite({ id: 'beacons', frames: { canvas: lightCanvas(B), fw, fh }, x: x0, y: y0, fps: n / 1.7, blend: 'add', quality: 'high', order: 0 });
  }

  ctx.putImageData(S.img, 0, 0);
  env.post((c) => c.drawImage(toCanvas(X), 0, 0));
  addTicker(env);
}

// ---- the jumbotron's news crawl (far-hosted, see JUMBO). Every ticker line, one long loop.
function addTicker(env) {
  const hole = JUMBO.hole; const P_ = TICKER.step; const FW = hole.w + P_ + 2; const H = hole.h;
  const perSprite = Math.floor(TICKER.maxW / FW);
  const GAP = 20; // between headlines: a red diamond in 20 px of dark
  const lenOf = (ls) => ls.reduce((a, l) => a + textW(l) + 1 + GAP, 0);
  const lines = env.T.data.ticker.slice();
  while (lines.length > 1 && Math.ceil(lenOf(lines) / P_) > perSprite * 2) lines.pop();
  const Lpx = lenOf(lines);
  const strip = surf(Lpx, H);
  const bg = '#0c0a14'; const ink = '#ffcf6e'; const red = '#ff4d5a';
  rect(strip, 0, 0, Lpx, H, bg);
  let cx = 0;
  for (const l of lines) {
    const colon = l.indexOf(':'); // "BREAKING:" style lead-ins in red
    if (colon > 0 && colon < 12) { text(strip, l.slice(0, colon + 1), cx, 1, red); text(strip, l.slice(colon + 1), cx + (colon + 1) * 4, 1, ink); } else text(strip, l, cx, 1, ink);
    cx += textW(l) + 1;
    const dx = cx + GAP / 2 - 1; px(strip, dx, 2, red); rect(strip, dx - 1, 3, 3, 1, red); px(strip, dx, 4, red);
    cx += GAP;
  }
  const N = Math.ceil(Lpx / P_); const NA = Math.min(perSprite, Math.ceil(N / 2)); const NB = N - NA;
  const build = (k0, n) => {
    const out = surf(FW * n, H);
    for (let k = 0; k < n; k += 1) {
      const start = (k0 + k) * P_ - 1;
      for (let j = 0; j < H; j += 1) for (let i = 0; i < FW; i += 1) out.d[j * out.w + k * FW + i] = strip.d[j * Lpx + ((((start + i) % Lpx) + Lpx) % Lpx)];
    }
    return { canvas: toCanvas(out), fw: FW, fh: H };
  };
  const DF = F_MID - F_FAR;
  const tick = (k0, n) => (s, c) => {
    const ph = (((c.time / 1000) * TICKER.speed) % Lpx + Lpx) % Lpx; const k = Math.floor(ph / P_);
    if (k < k0 || k >= k0 + n) { s.visible = false; return; }
    s.frame = k - k0; s.x = hole.x - (ph - k * P_) - 1 - c.scroll * DF;
  };
  env.sprite({ id: 'tickerA', frames: build(0, NA), x: hole.x - 1, y: hole.y, order: 5, tick: tick(0, NA) });
  if (NB > 0) env.sprite({ id: 'tickerB', frames: build(NA, NB), x: hole.x - 1, y: hole.y, order: 5, tick: tick(NA, NB) });
}

// ====================================================================================== MID
// Big blocks one district back: low roofs (so the sky and the far skyline breathe) and five tall set
// pieces that carry the gags: four rooftop billboards, the jumbotron, a video-call office tower and a
// 5G mast on fire. Storeys are 6 px, windows 2 x 3.
const MAT = { stone: P.R.stone, glass: P.R.glass, sand: P.R.sand, brick: P.R.brick, dusk: P.R.dusk, metal: P.R.metal };
const OFFICE = { x: atMid('streetW') - 18, w: 40, top: 23 };
// The 5G mast stands behind Plexi Palace: the gap in the row with open sky over its roof at the Institute
// end. It is off screen for the whole east half (x > 1380), and its fire only shows while a one-storey
// shop, the lot or a cross street is in front of it: over a two-storey roof a lone flame would read as
// that shop being on fire (see mast5g's tick).
const MAST = { x: atMid('plexi') - 13, roof: 43, top: 29 };
const OPEN_IN_FRONT = (wx) => { const q = SLOTS.find((z) => wx >= z.x && wx < z.x + z.w); return !!q && (q.kind === 'lot' || q.kind === 'street' || (q.kind === 'shop' && q.storeys === 1)); };
const MID_BOARDS = [ // left edge of the face, which pick, colour scheme (legs find the roof below)
  { x: 52, top: 25, key: 'A', scheme: 'fauci' },
  { x: 185, top: 23, key: 'B', scheme: 'paper' },
  { x: atMid('bro') - 28, top: 26, key: 'C', scheme: 'night' },
  { x: atMid('bro') + 40, top: 23, key: 'D', scheme: 'alert' }
];
// [x, w, top, material, facade, rooftop clutter...]
const MID_BLOCKS = [
  [-2, 24, 44, 'stone', 'ribbon', ['ac', 6], ['ant', 16, 7]], [22, 18, 36, 'glass', 'curtain', ['ant', 9, 6]], [40, 26, 48, 'stone', 'punched', ['tank', 8]],
  [66, 16, 40, 'glass', 'curtain'], [82, 38, 51, 'stone', 'ribbon', ['ac', 4], ['ac', 22]], [120, 16, 50, 'stone', 'punched'],
  [MAST.x - 26, 48, MAST.roof, 'stone', 'punched', ['ac', 38]],
  [178, 12, 46, 'dusk', 'punched', ['ant', 5, 5]], [188, 64, 51, 'sand', 'punched'], [290, 8, 53, 'dusk', 'punched'],
  [JUMBO.x - 4, JUMBO.w + 8, 57, 'sand', 'punched'], [JUMBO.x + JUMBO.w + 4, 8, 50, 'dusk', 'punched'],
  [JUMBO.x + JUMBO.w + 2, 32, 47, 'brick', 'punched', ['tank', 9]], [JUMBO.x + JUMBO.w + 34, 34, 50, 'brick', 'warehouse', ['ant', 14, 7], ['ac', 24]],
  [atMid('bro') - 32, 66, 53, 'brick', 'punched'], [atMid('bro') + 34, 68, 51, 'brick', 'warehouse'],
  [atMid('bro') + 102, 26, 42, 'brick', 'punched', ['tank', 8], ['ant', 20, 6]], [atMid('bro') + 128, 60, 50, 'brick', 'warehouse', ['stack', 12, 22], ['ac', 34]]
];

function midTones(t, matKey, k = 2) {
  const m = MAT[matKey] || P.R.dusk;
  const face = mix(P.lean(m[Math.min(k, m.length - 1)], t, 0.3), AMB(t), 0.22);
  return {
    face, t,
    dark: mix(face, '#0a0810', 0.42), deep: mix(face, '#0a0810', 0.62),
    lite: mix(face, KEY(t), 0.16), cap: mix(face, KEY(t), 0.34),
    flank: mix(face, KEY(t), 0.08 + 0.36 * smooth(0.2, 1, t))
  };
}
// lit window colour: the regional interior light, some cooler (screens), some dimmer (lamps)
function litColor(t, h) {
  if (h < 0.12) return mix(P.LIGHT.tv, '#28254c', 0.2);
  return mix(WIN(t), '#28254c', 0.12 + 0.38 * hash2(Math.round(h * 977), 5, 1));
}

function midBlock(S, X, T, b) {
  const [x, w, top, matKey, style, ...extras] = b;
  const t = T(x + w / 2); const c = midTones(t, matKey, matKey === 'glass' ? 2 : 1);
  rect(S, x, top, w, 180 - top, c.face);
  const seed = x * 13 + top; const litP = 0.16 + 0.12 * (1 - Math.abs(t - 0.5) * 2); // the middle stayed home: more lights on
  if (style === 'curtain') {
    vramp(S, x + 1, top + 2, w - 3, 64, [mix(c.face, HAZE(t), 0.28), c.face, c.dark], true);
    for (let xx = x + 2; xx < x + w - 2; xx += 3) vl(S, xx, top + 2, 110 - top, c.deep);
    for (let y = top + 6; y < 112; y += 6) hl(S, x + 1, y, w - 3, c.lite);
    for (let y = top + 3; y < 100; y += 6) for (let xx = x + 3; xx < x + w - 3; xx += 3) if (hash2(xx, y, seed) < litP * 0.55) rect(X, xx, y, 2, 3, litColor(t, hash2(xx, y, seed + 1)));
  } else if (style === 'ribbon') {
    for (let y = top + 3; y < 112; y += 6) {
      rect(S, x + 1, y, w - 3, 2, c.deep);
      for (let xx = x + 2; xx < x + w - 2; xx += 3) px(S, xx, y, c.dark);
      if (hash2(y, seed, 2) < litP * 1.4) { const a = x + 2 + Math.floor(hash2(y, seed, 3) * (w - 8)); const n = 3 + Math.floor(hash2(y, seed, 4) * (w / 2)); rect(X, a, y, Math.min(n, x + w - 3 - a), 2, litColor(t, hash2(y, seed, 5))); }
    }
  } else if (style === 'warehouse') {
    for (let y = top + 4; y < 112; y += 8) {
      for (let xx = x + 2; xx < x + w - 4; xx += 6) {
        rect(S, xx, y + 1, 3, 4, c.deep); px(S, xx + 1, y, c.deep); hl(S, xx, y + 5, 3, c.lite);
        if (hash2(xx, y, seed) < litP) { rect(X, xx, y + 1, 3, 4, litColor(t, hash2(xx, y, seed + 2))); px(X, xx + 1, y, mix(WIN(t), '#28254c', 0.4)); }
      }
    }
  } else { // punched
    for (let y = top + 3; y < 112; y += 6) {
      for (let xx = x + 2; xx < x + w - 3; xx += 4) {
        rect(S, xx, y, 2, 3, c.deep); hl(S, xx, y + 3, 2, c.lite);
        if (hash2(xx, y, seed) < litP) rect(X, xx, y, 2, 3, litColor(t, hash2(xx, y, seed + 2)));
      }
    }
  }
  // parapet cap + cornice shadow, east flank
  hl(S, x, top, w, c.cap); hl(S, x, top + 1, w, c.dark);
  rect(S, x + w - 2, top + 1, 2, 180 - top, c.flank);
  for (const e of extras) midProp(S, X, e[0], x + e[1], top, t, e[2]);
}
// mid-scale rooftop clutter
function midProp(S, X, kind, x, roof, t, h = 6) {
  const c = midTones(t, 'metal', 1); const wood = mix(P.lean(P.R.wood[2], t, 0.3), AMB(t), 0.25);
  if (kind === 'tank') { // water tank on stilts
    vl(S, x, roof - 3, 3, c.dark); vl(S, x + 4, roof - 3, 3, c.dark); hl(S, x, roof - 2, 5, c.dark);
    rect(S, x, roof - 8, 5, 5, wood); hl(S, x, roof - 6, 5, mix(wood, INK, 0.3)); px(S, x + 4, roof - 8, mix(wood, KEY(t), 0.3));
    hl(S, x + 1, roof - 9, 3, wood); px(S, x + 2, roof - 10, wood);
  } else if (kind === 'ac') {
    rect(S, x, roof - 2, 4, 2, c.face); hl(S, x, roof - 2, 4, c.lite); px(S, x + 1, roof - 1, c.deep);
  } else if (kind === 'ant') {
    vl(S, x, roof - h, h, c.face); hl(S, x - 1, roof - h + 2, 3, c.face); hl(S, x - 2, roof - h + 4, 5, c.face);
  } else if (kind === 'stack') { // brick chimney stack with a red band
    const br = midTones(t, 'brick', 1);
    rect(S, x, roof - h, 3, h, br.face); hl(S, x - 1, roof - h, 5, br.cap); hl(S, x, roof - h + 3, 3, mix(br.face, '#c8643a', 0.4));
    plume(S, x + 1, roof - h - 2, { len: 16, rise: 0.4, lean: 1.1, r0: 1, r1: 3, lit: mix(HAZE(t), KEY(t), 0.4), shade: mix(HAZE(t), AMB(t), 0.45), density: 0.8, seed: 7 });
  }
}

// ---- a rooftop billboard: steel legs, catwalk, floodlights, a printed face (crisp, in X)
const SCHEMES = {
  fauci: { face: '#eef4ec', head: P.R.teal[4], ink: '#173c46', accent: P.R.teal[3] },
  paper: { face: '#f4e9c9', head: P.NEON.yellow, ink: '#2a2236', accent: '#4f9a5c' },
  night: { face: '#1c1424', head: P.R.ember[4], ink: '#ffd49a', accent: P.R.ember[4] },
  alert: { face: '#f7f1e6', head: P.NEON.red, ink: '#2a1a26', accent: P.NEON.red }
};
function billboard(S, X, T, env, o, copy, LB) {
  const lines = split2(copy, 15).map((l) => (l.length > 17 ? l.slice(0, 17).trimEnd() : l));
  const tw = Math.max(...lines.map((l) => textW(l)));
  const w = tw + 8; const h = lines.length > 1 ? 18 : 12; const x = o.x; const top = (o.top ?? 23) + (lines.length > 1 ? 0 : 4);
  const t = T(x + w / 2); const sc = SCHEMES[o.scheme] || SCHEMES.paper;
  const steel = midTones(t, 'metal', 1);
  // legs + bracing down to the roof, catwalk with a rail
  const bottom = top + h; const legs = [x + 4, x + w - 6];
  if (w > 50) legs.splice(1, 0, x + Math.round(w / 2) - 1);
  const feet = legs.map((lx) => roofBelow(S, lx, bottom + 2));
  legs.forEach((lx, i) => { rect(S, lx, bottom + 1, 2, feet[i] - bottom - 1, steel.dark); px(S, lx + 1, bottom + 1, steel.lite); });
  for (let i = 0; i + 1 < legs.length; i += 1) { const yb = Math.round((bottom + Math.min(feet[i], feet[i + 1])) / 2); hl(S, legs[i] + 2, yb, legs[i + 1] - legs[i] - 2, steel.dark); }
  hl(S, x - 2, bottom + 1, w + 4, steel.face); hl(S, x - 2, bottom + 2, w + 4, steel.dark);
  for (let xx = x - 2; xx < x + w + 2; xx += 3) px(S, xx, bottom, steel.dark);
  // the frame (S) and the printed face (X), floodlit from below: brighter toward the catwalk
  frameRect(S, x - 1, top - 1, w + 2, h + 2, steel.deep);
  // a district back from the storefront signs: hazier and dimmer than they are, still readable
  const haze = HAZE(t); const fc = mix(mix(sc.face, haze, 0.2), AMB(t), 0.14);
  vramp(X, x, top, w, h, [mix(fc, '#1a1626', sc.face === SCHEMES.night.face ? 0 : 0.2), fc, mix(fc, '#ffffff', 0.05)]);
  rect(X, x, top, w, 2, mix(sc.head, haze, 0.2)); hl(X, x, top + 2, w, mix(sc.head, '#14101c', 0.5));
  const ink = mix(sc.ink, haze, 0.14);
  lines.forEach((l, i) => textC(X, l, x + w / 2, top + 5 + i * 7, ink));
  // floodlights on arms over the catwalk, aimed up at the face
  const lamps = w > 50 ? [x + 6, x + Math.round(w / 2), x + w - 7] : [x + 6, x + w - 7];
  for (const lx of lamps) {
    vl(S, lx, bottom + 1, 2, steel.dark); px(X, lx, bottom + 1, '#fff2c8');
    lCone(LB, lx + 0.5, bottom + 1, 270, 70, h + 3, P.LIGHT.lampNeutral, 0.24, 0.25);
  }
  lBar(LB, x, top, w, h, P.LIGHT.lampNeutral, 0.06, 3);
  return { x, w, top, h };
}

// ---- the jumbotron (see JUMBO): crawl on top, "THE CURVE" live below
function jumbotron(S, X, T, env, LB) {
  const { x, y, w, h, hole, chart } = JUMBO; const t = T(x + w / 2);
  const steel = midTones(t, 'metal', 1);
  const panel = '#0c0a16'; const bez = '#1d1a2c';
  // truss down to the roof below, catwalk
  const legs = [x + 6, x + 39, x + w - 8]; const feet = legs.map((lx) => roofBelow(S, lx, y + h));
  legs.forEach((lx, i) => { rect(S, lx, y + h, 2, feet[i] - y - h, steel.dark); px(S, lx + 1, y + h, steel.lite); });
  line(S, x + 7, y + h + 1, x + 39, Math.min(feet[0], feet[1]) - 1, steel.dark, 3); line(S, x + 40, y + h + 1, x + w - 8, Math.min(feet[1], feet[2]) - 1, steel.dark, 3);
  // housing
  rect(S, x, y, w, h, bez); hl(S, x, y, w, steel.lite); vl(S, x + w - 1, y, h, steel.face); hl(S, x, y + h - 1, w, steel.deep);
  // ticker row: NEWS box | crawl hole | clock box
  rect(X, x + 1, hole.y, 17, hole.h, mix('#c8283a', HAZE(t), 0.16)); hl(X, x + 1, hole.y, 17, mix('#ff5a64', HAZE(t), 0.16));
  text(X, WORDS.news, x + 2, hole.y + 1, '#fff6dc');
  rect(X, x + 64, hole.y, 16, hole.h, '#161222'); text(X, WORDS.clock, x + 65, hole.y + 1, '#ffcf6e');
  vl(S, x + 18, hole.y, hole.h, steel.deep); vl(S, x + 63, hole.y, hole.h, steel.deep);
  hl(S, x + 1, hole.y + hole.h, w - 2, steel.deep);
  // screen: LIVE tag, title, the chart (a sprite, below)
  const sy = hole.y + hole.h + 1; const sh = y + h - 1 - sy;
  vramp(X, x + 1, sy, w - 2, sh, ['#1a2348', '#121a36', panel]);
  rect(X, x + 3, sy + 1, 17, 7, mix('#e8283c', HAZE(t), 0.16)); text(X, WORDS.live, x + 4, sy + 2, '#fff6dc');
  text(X, WORDS.curve, x + 23, sy + 2, '#dfe8ff');
  // light: the screen lights its surroundings, the crawl adds amber
  lBar(LB, x, y, w, h, '#9ab8ff', 0.16, 6);
  lBar(LB, hole.x, hole.y, hole.w, hole.h, P.NEON.amber, 0.12, 3);
  lSpill(LB, x + 4, y + h, w - 8, 10, '#9ab8ff', 0.1);
  // the chart sprite: the hump of THE CURVE follows the round state (0 flattened .. 100 exponential)
  const levels = 8; const frames = [];
  for (let k = 0; k < levels; k += 1) frames.push(curveFrame(chart.w, chart.h, k / (levels - 1)));
  env.sprite({
    id: 'curve', frames: surfToFrames(frames), x: chart.x, y: chart.y, order: 4,
    tick: (s, c) => { const cv = c.state && Number.isFinite(c.state.curve) ? c.state.curve : 50; s.frame = clamp(Math.round((cv / 100) * (levels - 1)), 0, levels - 1); }
  });
}
function curveFrame(w, h, k) {
  const s = surf(w, h);
  vramp(s, 0, 0, w, h, ['#121a36', '#0e1430', '#0c0a16']);
  for (let xx = 6; xx < w; xx += 10) for (let y = 0; y < h - 1; y += 2) px(s, xx, y, '#1e2a52'); // grid
  hl(s, 0, h - 1, w, '#3a4a7a'); // axis
  const cap = h - 5; // "healthcare capacity": the dashed line the hump must stay under
  const peak = 2.5 + k * (h + 4); const sig = 15 - k * 10; const mu = w * (0.46 - k * 0.12);
  const hot = '#ff5a5a'; const okc = '#5ff0d0';
  for (let xx = 0; xx < w; xx += 1) {
    const v = peak * Math.exp(-Math.pow((xx - mu) / sig, 2) / 2); const top = Math.round(h - 1 - v);
    for (let y = Math.max(0, top); y < h - 1; y += 1) {
      const over = y < cap; const base = over ? '#7a2034' : '#1a5a5a';
      if (((xx + y) & 1) === 0 || y > h - 3) px(s, xx, y, base);
    }
    if (top >= 0) px(s, xx, top, top < cap ? hot : okc); else if (xx % 3 === 0) px(s, xx, 0, hot); // off the chart
  }
  for (let xx = 0; xx < w; xx += 4) { px(s, xx, cap, '#f4e9c9'); px(s, xx + 1, cap, '#f4e9c9'); }
  return s;
}

// ---- the video-call office tower: empty offices (everyone works from home), except the windows
// that light up as one giant call; the active-speaker frame hops from tile to tile.
const TILE = { w: 8, h: 6, cols: 4, rows: 3 };
function officeTower(S, X, T, env, lease, LB) {
  const o = OFFICE; const t = T(o.x + o.w / 2); const c = midTones(t, 'glass', 2);
  const { x, w, top } = o;
  rect(S, x, top, w, 180 - top, c.face);
  vramp(S, x + 1, top + 3, w - 3, 80, [mix(c.face, HAZE(t), 0.3), c.face, c.dark], true);
  for (let xx = x + 3; xx < x + w - 2; xx += 4) vl(S, xx, top + 3, 110 - top, c.deep);
  for (let y = top + 8; y < 112; y += 6) hl(S, x + 1, y, w - 3, c.lite);
  rect(S, x - 1, top, w + 2, 2, c.cap); hl(S, x - 1, top + 2, w + 2, c.deep); // crown
  rect(S, x + w - 2, top + 3, 2, 180 - top, c.flank);
  vl(S, x + 10, top - 6, 6, c.dark); vl(S, x + 30, top - 4, 4, c.dark); // roof masts (beacons are under the HUD)
  // the call: 4 x 3 tiles
  const gx = x + Math.floor((w - (TILE.cols * TILE.w + 1)) / 2); const gy = top + 4;
  const gw = TILE.cols * TILE.w + 1; const gh = TILE.rows * TILE.h + 1;
  rect(X, gx, gy, gw, gh, '#0e0c18');
  const r = rng(77);
  const bgs = ['#e2c08a', '#86b4d8', '#7a9a62', 'beach', '#d89a9a', 'shelf', '#c8a8e0', '#efe4cc', '#8ac8b4', '#e8b070', '#a0a8c8', '#d8d0a0'];
  const hair = ['#2a1e1a', '#6a4a2a', '#d8b060', '#8a8a92', '#c86a3a', '#1a1a2a', '#f0e0c0'];
  const skin = ['#f0c8a0', '#d8a070', '#a86a48', '#7a4a30', '#f8d8b8', '#c08860'];
  const shirt = ['#3a5a9a', '#c83a3a', '#e8e8f0', '#3a8a5a', '#8a5aa8', '#30303c', '#e0a030'];
  for (let k = 0; k < TILE.cols * TILE.rows; k += 1) {
    const tx = gx + 1 + (k % TILE.cols) * TILE.w; const ty = gy + 1 + Math.floor(k / TILE.cols) * TILE.h; const tw = TILE.w - 1; const th = TILE.h - 1;
    const bg = bgs[k % bgs.length];
    if (bg === 'beach') { rect(X, tx, ty, tw, 3, '#7fd3f0'); rect(X, tx, ty + 3, tw, 2, '#f0d890'); px(X, tx + 5, ty, '#fff2a0'); } else if (bg === 'shelf') { rect(X, tx, ty, tw, th, '#5a4030'); for (let i = 0; i < tw; i += 1) px(X, tx + i, ty + 1, ['#c84a3a', '#3a7ac8', '#e8c84a', '#4aa86a'][i % 4]); hl(X, tx, ty + 2, tw, '#3a2820'); } else rect(X, tx, ty, tw, th, bg);
    if (k === 3) { rect(X, tx, ty, tw, th, '#24222e'); disc(X, tx + 3, ty + 2, 1, 1, '#6a6878'); continue; } // camera off
    if (k === 1) { // camera pointed at the ceiling: one lamp, no face
      rect(X, tx, ty, tw, th, '#e8e0cc'); hl(X, tx, ty, tw, '#d8ceb8'); vl(X, tx + 3, ty, 2, '#6a6458'); rect(X, tx + 2, ty + 2, 3, 1, '#fff6c8'); px(X, tx + 3, ty + 3, '#fffbe0'); continue;
    }
    const hc = hair[Math.floor(r() * hair.length)]; const sk = skin[Math.floor(r() * skin.length)]; const sh = shirt[Math.floor(r() * shirt.length)];
    const hx = tx + 2 + (k === 6 ? 1 : 0); // k 6: frozen mid-sentence, slid off centre
    hl(X, hx, ty + 1, 3, hc); rect(X, hx, ty + 2, 3, 1, sk); px(X, hx, ty + 2, hc);
    rect(X, tx + 1, ty + 3, 5, 2, sh); px(X, hx + 1, ty + 3, sk);
    if (k === 6) { px(X, tx, ty + 2, sk); px(X, tx + 1, ty + 2, hc); }
    if (k === 11) px(X, tx + tw - 1, ty + th - 1, '#ff3a4a'); // muted
  }
  // FOR LEASE banner under the call
  const bw = textW(lease) + 4; const bx = x + Math.floor((w - bw) / 2); const by = gy + gh + 3;
  rect(X, bx, by, bw, 7, mix('#b8283a', HAZE(t), 0.12)); hl(X, bx, by, bw, mix('#e84a5a', HAZE(t), 0.1));
  text(X, lease, bx + 2, by + 1, mix('#fff6dc', HAZE(t), 0.1));
  px(S, bx - 1, by, c.deep); px(S, bx + bw, by, c.deep);
  // the call lights the glass around it
  lBar(LB, gx, gy, gw, gh, '#c8d8ff', 0.14, 4);
  // active speaker: a green frame that hops between tiles
  const frames = [];
  for (let k = 0; k < TILE.cols * TILE.rows; k += 1) {
    const f = surf(gw, gh);
    frameRect(f, (k % TILE.cols) * TILE.w, Math.floor(k / TILE.cols) * TILE.h, TILE.w + 1, TILE.h + 1, '#7dff8a');
    frames.push(f);
  }
  env.sprite({
    id: 'speaker', frames: surfToFrames(frames), x: gx, y: gy, order: 4,
    tick: (s, c) => { const slotN = Math.floor(c.time / 2300); const h = hash2(slotN, 3, 77); s.frame = h < 0.3 ? 1 : Math.floor(hash2(slotN, 5, 79) * TILE.cols * TILE.rows); }
  });
}

// ---- the 5G mast on a roof, on fire at the top; two tiny fans cheer it on, one films it
function mast5g(S, X, T, env) {
  const { x, roof, top } = MAST; const t = T(x);
  const steel = midTones(t, 'metal', 2); const lite = mix(steel.face, KEY(t), 0.3);
  for (let y = top + 3; y < roof; y += 1) { // tapering lattice
    const half = 1 + Math.floor((y - top - 3) / 8);
    px(S, x - half, y, steel.face); px(S, x + half, y, lite);
    if ((y - top) % 4 === 0) hl(S, x - half, y, half * 2 + 1, steel.face);
    if ((y - top) % 4 === 2) px(S, x, y, steel.face);
  }
  hl(S, x - 4, top + 2, 9, steel.face); hl(S, x - 4, top + 3, 9, steel.dark); // head frame
  for (const dx of [-4, 0, 4]) rect(S, x + dx, top - 2, 1, 5, mix('#c8ccd8', HAZE(t), 0.3)); // antenna panels, scorched
  px(S, x - 4, top - 2, '#3a2a2a'); px(S, x + 4, top - 1, '#3a2a2a');
  // the 5G plate bolted high on the mast (it has to read over the two-storey roofs), cabinet at the foot
  rect(S, x + 1, top + 5, 11, 8, steel.dark);
  rect(X, x + 2, top + 6, 9, 6, mix('#e8ecf4', HAZE(t), 0.15)); text(X, WORDS.cell, x + 3, top + 6, mix('#203a8a', HAZE(t), 0.1));
  const cx = x + 5; rect(S, cx, roof - 5, 8, 5, steel.face); hl(S, cx, roof - 5, 8, lite); px(S, cx + 2, roof - 3, steel.dark);
  // the fire (sprite): small, warm, flickering; smoke leans west
  const fireFrames = [];
  for (let k = 0; k < 4; k += 1) fireFrames.push(fireFrame(k));
  const shift = 1 - F_MID; // the storefront row slides past this layer at (1 - f) of the camera speed
  env.sprite({
    id: 'mastFire', frames: surfToFrames(fireFrames), x: x - 8, y: top - 13, fps: 9, order: 6,
    tick: (sp, c) => { if (!OPEN_IN_FRONT(x + shift * c.scroll)) sp.visible = false; }
  });
  // the cheering pair (sprite) on the roof, facing the mast
  const fans = [];
  for (let k = 0; k < 3; k += 1) fans.push(fanFrame(k));
  env.sprite({ id: 'fans', frames: surfToFrames(fans), x: x - 20, y: roof - 8, fps: 4, seq: [0, 1, 0, 2], order: 6 });
}
function fireFrame(k) {
  const s = surf(14, 14); const r = rng(31 + k * 7);
  const fx = 8; const fy = 13; // base of the flames (the mast head) in frame coords
  const halo = U('#ff9a3c');
  for (let j = 0; j < 14; j += 1) {
    for (let i = 0; i < 14; i += 1) {
      const d = Math.hypot(i - fx, (j - fy + 3) * 1.2) / 7; if (d >= 1) continue;
      if (bayer4(i, j) < (1 - d) * (k % 2 ? 0.5 : 0.42)) s.d[j * 14 + i] = (halo & 0x00ffffff | (Math.round(60 * (1 - d)) << 24)) >>> 0;
    }
  }
  const shapes = [[3, 5, 2], [3, 6, 1], [2, 5, 3], [3, 4, 2]][k];
  const [halfW, hgt, lean] = shapes;
  for (let j = 0; j < hgt + 2; j += 1) {
    const u = j / (hgt + 1); const half = Math.max(0, Math.round(halfW * (1 - u * u)));
    const cxx = fx + Math.round(-lean * u * 0.8 + (r() - 0.5));
    for (let i = -half; i <= half; i += 1) {
      const edge = Math.abs(i) === half;
      px(s, cxx + i, fy - j, j < 2 && !edge ? '#fff2b0' : edge || u > 0.6 ? '#ff6a2a' : '#ffb347');
    }
  }
  for (let i = 0; i < 3; i += 1) { // embers + smoke wisps drifting west
    const ex = fx - 2 - Math.floor(r() * 4) - k; const ey = fy - hgt - 2 - Math.floor(r() * 4);
    px(s, ex, ey, i ? '#4a3a44' : '#ff8a3a');
  }
  for (let j = 0; j < 3; j += 1) { const sx = fx - 3 - j * 2 - ((k + j) & 1); const sy = fy - hgt - 3 - j * 2; rect(s, sx, sy, 2, 2, j ? '#3a3040' : '#463a48'); if ((k + j) % 2) px(s, sx - 1, sy + 1, '#2e2634'); }
  return s;
}
function fanFrame(k) {
  const s = surf(14, 10); const body = '#1e1626'; const rim = mix(P.R.ember[4], body, 0.35); const phone = '#e0f4ff';
  // fan 1 (left): both arms up on beats, pumping
  const up = k !== 1;
  bitmap(s, 0, 0, up ? ['a...a', 'a.h.a', '.aba.', '..b..', '..b..', '.b.b.', '.l.l.', '.l.l.'] : ['.....', '..h..', 'a.b.a', '.aba.', '..b..', '.b.b.', '.l.l.', '.l.l.'], { a: body, h: rim, b: body, l: body }, false);
  // fan 2 (right): films it on a phone held high, other arm cheering
  const wave = k === 2;
  bitmap(s, 7, 0, [wave ? 'a..p.' : '...p.', wave ? '.a.a.' : 'a..a.', '.aha.', '..b..', '..b..', '.b.b.', '.l.l.', '.l.l.'], { a: body, h: rim, b: body, l: body, p: phone });
  px(s, 2, 1, rim); px(s, 9, 2, rim);
  return s;
}

export function paintMid(ctx, env) {
  const { W, H } = env; const S = surf(W, H); const X = surf(W, H);
  const T = (x) => clamp(x / (W - 1));
  const pk = picks(env.T); const LB = lightBuf(W, H);
  for (const b of MID_BLOCKS) midBlock(S, X, T, b);
  officeTower(S, X, T, env, pk.lease, LB);
  jumbotron(S, X, T, env, LB);
  mast5g(S, X, T, env);
  for (const o of MID_BOARDS) billboard(S, X, T, env, o, pk[o.key], LB);
  flushLight(env, LB, 'midLight');
  rimEast(S, (x) => KEY(T(x)), (x) => 0.12 + 0.42 * smooth(0.25, 1, T(x)), 0, 120);
  rimTop(S, (x) => HAZE(T(x)), () => 0.22, 0, 120);
  // the crawl window (see JUMBO): nothing of this layer may cover it
  clear(S, JUMBO.hole.x, JUMBO.hole.y, JUMBO.hole.w, JUMBO.hole.h);
  clear(X, JUMBO.hole.x, JUMBO.hole.y, JUMBO.hole.w, JUMBO.hole.h);
  ctx.putImageData(S.img, 0, 0);
  env.post((c) => c.drawImage(toCanvas(X), 0, 0));
}

// ====================================================================================== REAR
// Rooftops right behind the storefront row: walk-ups, a lab annex, lofts and a gym, with tanks, AC
// units, antennas and dishes, and the neighbours' 2020: pots at 7 pm, a balcony concert, a drone on a
// toilet-roll run, rainbow drawings and a ring light in the windows. Storeys are 11 px, windows 4 x 5.
// Rooflines stay low (y 44-56) so the mid layer's set pieces read over them; only the 7 pm block
// stands tall. Facades are dark and quiet (few lit windows): this row is lit only by its own windows
// and by the dawn on its east edges.
const REAR = (() => {
  const lot = atRear('lot');
  return {
    lab: { x: atRear('plexi') - 38, w: 70, top: 47 },
    guitar: { x: atRear('mask') - 26, w: 52, top: 30 },
    pots: { x: atRear('tp') - 48, w: 80, top: 21 },
    walkup: { x: lot - 40, w: 80, top: 52 },
    counter: { x: atRear('streetE') - 38 },
    loft: { x: atRear('rawmilk') - 26, w: 70, top: 46 },
    gym: { x: atRear('bro') - 46, w: 92, top: 45 }
  };
})();
const endOf = (o) => o.x + o.w;
// [x, w, top, material, facade, rooftop clutter...]
const REAR_BLOCKS = [
  [-4, 44, 47, 'stone', 'office', ['ac', 8], ['ac', 22]], [40, 34, 42, 'stone', 'office', ['dish', 10]], [74, 42, 50, 'stone', 'office', ['tank', 14]],
  [116, REAR.lab.x - 116, 45, 'stone', 'apt', ['ant', 10, 10]],
  [endOf(REAR.lab), REAR.guitar.x - endOf(REAR.lab), 55, 'glass', 'atrium', ['dish', 12]],
  [endOf(REAR.guitar), REAR.pots.x - endOf(REAR.guitar), 50, 'sand', 'apt', ['tank', 9], ['bulk', 24]],
  [endOf(REAR.pots), REAR.walkup.x - endOf(REAR.pots), 56, 'dusk', 'apt', ['vent', 8]],
  [endOf(REAR.walkup), REAR.loft.x - endOf(REAR.walkup), 54, 'sand', 'apt'],
  [endOf(REAR.loft), REAR.gym.x - endOf(REAR.loft), 52, 'brick', 'saw'],
  [endOf(REAR.gym), 44, 48, 'brick', 'loft', ['tank', 20]], [endOf(REAR.gym) + 44, 60, 43, 'brick', 'loft', ['ant', 30, 12]], [endOf(REAR.gym) + 104, 60, 50, 'brick', 'saw']
];

function rearTones(t, matKey, k = 1) {
  const m = MAT[matKey] || P.R.dusk;
  const face = mix(P.lean(m[Math.min(k, m.length - 1)], t, 0.25), AMB(t), 0.3);
  return {
    face, t,
    win: mix(face, '#0a0810', 0.24), // unlit glass: barely darker than the wall from here
    dark: mix(face, '#0a0810', 0.36), deep: mix(face, '#0a0810', 0.56),
    lite: mix(face, KEY(t), 0.12), cap: mix(face, KEY(t), 0.26),
    sky: mix(face, HAZE(t), 0.32), // a pane catching the sky
    course: mix(face, '#0a0810', 0.09)
  };
}
// coping, a dentil cornice and its shadow
function cornice(S, x, w, top, c) {
  hl(S, x - 1, top, w + 2, c.cap); hl(S, x - 1, top + 1, w + 2, c.lite); hl(S, x, top + 2, w, c.dark);
  for (let xx = x; xx < x + w; xx += 2) px(S, xx, top + 3, c.lite);
  hl(S, x, top + 4, w, c.dark);
}
// one punched window, 4 x 5; lit ones get a sill and something inside
function rearWindow(S, X, x, y, c, lit, t, h, deco) {
  if (!lit) { rect(S, x, y, 4, 5, c.win); if (h > 0.6) px(S, x + 3, y, c.sky); return; }
  hl(S, x - 1, y + 5, 6, c.lite);
  const col = litColor(t, h); const dim = mix(col, '#28254c', 0.38);
  rect(X, x, y, 4, 5, col); hl(X, x, y, 4, dim);
  if (deco === 'curtain') { vl(X, x, y, 5, dim); vl(X, x + 3, y, 5, dim); } else if (deco === 'blind') { for (let j = 0; j < 5; j += 2) hl(X, x, y + j, 4, dim); } else if (deco === 'plant') { px(X, x, y + 4, '#3a8a4a'); px(X, x + 1, y + 3, '#4aa85a'); px(X, x + 1, y + 4, '#3a8a4a'); } else if (deco === 'rainbow') { hl(X, x, y + 1, 4, '#ff5a5a'); px(X, x, y + 2, '#ffd23f'); px(X, x + 3, y + 2, '#ffd23f'); px(X, x + 1, y + 2, '#5ac85a'); px(X, x + 2, y + 2, '#5ac85a'); px(X, x, y + 3, '#5a8aff'); px(X, x + 3, y + 3, '#5a8aff'); } else if (deco === 'bear') { px(X, x, y + 1, '#8a5a3a'); px(X, x + 2, y + 1, '#8a5a3a'); rect(X, x, y + 2, 3, 2, '#a86a40'); px(X, x + 1, y + 2, '#2a1a14'); rect(X, x, y + 4, 3, 1, '#8a5a3a'); } else if (deco === 'ring') { rect(X, x, y, 4, 5, '#3a3450'); frameRect(X, x, y, 4, 4, '#ffffff'); rect(X, x + 1, y + 2, 2, 3, '#1e1828'); } else if (deco === 'tp') { for (let i = 0; i < 2; i += 1) for (let j = 0; j < 2; j += 1) rect(X, x + i * 2, y + 1 + j * 2, 2, 2, '#f4f0e8'); px(X, x, y + 1, '#c8c4bc'); } else if (deco === 'person') { px(X, x + 1, y + 1, '#1e1828'); px(X, x + 2, y + 1, '#1e1828'); rect(X, x + 1, y + 2, 2, 3, '#1e1828'); }
}
function rearBlock(S, X, T, b, opt = {}) {
  const [x, w, top, matKey, style, ...extras] = b;
  if (w <= 0) return;
  const t = T(x + w / 2); const c = rearTones(t, matKey, matKey === 'glass' ? 2 : 1);
  rect(S, x, top, w, 180 - top, c.face);
  const seed = x * 7 + top; const litP = opt.lit ?? (0.13 + 0.1 * (1 - Math.abs(t - 0.5) * 2));
  const skip = (xx, yy) => opt.skip && xx + 6 > opt.skip[0] && xx < opt.skip[2] && yy + 7 > opt.skip[1] && yy < opt.skip[3];
  if (matKey === 'brick' || matKey === 'sand') for (let y = top + 7; y < 112; y += 4) hl(S, x, y, w, c.course);
  if (style === 'office') {
    for (let y = top + 6; y < 112; y += 8) { rect(S, x + 1, y, w - 3, 3, c.win); for (let xx = x + 3; xx < x + w - 2; xx += 5) vl(S, xx, y, 3, c.dark); hl(S, x + 1, y + 3, w - 3, c.lite); if (hash2(y, seed, 2) < litP * 1.6) { const a = x + 2 + Math.floor(hash2(y, seed, 3) * (w - 12)); rect(X, a, y, Math.min(6 + Math.floor(hash2(y, seed, 4) * 14), x + w - 3 - a), 3, litColor(t, hash2(y, seed, 5))); } }
  } else if (style === 'atrium') {
    rect(S, x + 1, top + 2, w - 3, 110 - top, c.win); rect(S, x + 1, top + 2, w - 3, 6, c.sky); dither(S, x + 1, top + 8, w - 3, 4, c.sky, c.win, 0.5);
    for (let xx = x + 3; xx < x + w - 2; xx += 5) vl(S, xx, top + 2, 110 - top, c.dark);
    for (let y = top + 11; y < 112; y += 9) hl(S, x + 1, y, w - 3, c.lite);
    for (let y = top + 12; y < 100; y += 9) for (let xx = x + 4; xx < x + w - 3; xx += 5) if (hash2(xx, y, seed) < 0.12) rect(X, xx, y, 4, 8, mix(P.LIGHT.winCool, '#28254c', 0.3));
  } else if (style === 'saw') { // sawtooth factory roof: the north lights catch the sky
    clear(S, x, top, w, 6);
    for (let xx = 0; xx < w; xx += 1) { const ph = xx % 10; const hgt = ph < 7 ? Math.round(ph * 0.8) : 6; const yy = top + 6 - hgt; rect(S, x + xx, yy, 1, top + 6 - yy, ph >= 7 ? c.sky : c.face); if (ph < 7) px(S, x + xx, yy, c.cap); }
    for (let y = top + 11; y < 112; y += 11) for (let xx = x + 3; xx < x + w - 6; xx += 8) { rect(S, xx, y, 5, 6, c.win); if (hash2(xx, y, seed) < litP) rect(X, xx, y + 1, 5, 5, litColor(t, hash2(xx, y, seed + 1))); }
  } else { // apt / loft: punched windows
    const big = style === 'loft';
    for (let y = top + 7; y < 112; y += 11) {
      for (let xx = x + 3; xx < x + w - 6; xx += big ? 9 : 8) {
        if (skip(xx, y)) continue;
        const h = hash2(xx, y, seed); const lit = h < litP;
        if (big) { rect(S, xx, y + 1, 6, 6, c.win); hl(S, xx + 1, y, 4, c.win); hl(S, xx, y + 7, 6, lit ? c.lite : c.course); if (lit) { rect(X, xx + 1, y + 1, 4, 6, litColor(t, h)); hl(X, xx + 1, y + 3, 4, mix(litColor(t, h), '#28254c', 0.4)); } } else rearWindow(S, X, xx, y, c, lit, t, h, ['curtain', 'blind', null, 'plant', null][Math.floor(hash2(xx, y, seed + 9) * 5)]);
      }
    }
  }
  if (style !== 'saw') cornice(S, x, w, top, c);
  for (const e of extras) rearProp(S, X, e[0], x + e[1], top, t, e[2]);
  return c;
}
// rear-scale rooftop clutter
function rearProp(S, X, kind, x, roof, t, h = 8) {
  const m = rearTones(t, 'metal', 2); const wood = mix(P.lean(P.R.wood[3], t, 0.3), AMB(t), 0.28);
  if (kind === 'tank') { // timber water tank on a steel stand
    const w = 9; const legH = 6; const bodyH = 9;
    for (const lx of [x, x + 4, x + 8]) vl(S, lx, roof - legH, legH, m.dark);
    hl(S, x, roof - 3, 9, m.dark);
    const by = roof - legH - bodyH;
    rect(S, x - 1, by, w + 2, bodyH, wood);
    for (let yy = by + 2; yy < by + bodyH; yy += 3) hl(S, x - 1, yy, w + 2, mix(wood, INK, 0.35));
    vl(S, x + w, by, bodyH, mix(wood, KEY(t), 0.3));
    hl(S, x - 1, by - 1, w + 2, mix(wood, INK, 0.2)); hl(S, x, by - 2, w, m.face); hl(S, x + 2, by - 3, w - 4, m.face); px(S, x + 4, by - 4, m.face);
  } else if (kind === 'ac') { // rooftop condenser: box, fan grille
    rect(S, x, roof - 5, 8, 5, m.face); hl(S, x, roof - 5, 8, m.cap); disc(S, x + 3, roof - 3, 1, 1, m.deep); px(S, x + 3, roof - 3, m.dark);
  } else if (kind === 'ant') { // TV antenna
    vl(S, x, roof - h, h, m.face);
    for (let k = 0; k < 3; k += 1) hl(S, x - 3 + k, roof - h + 1 + k * 2, 7 - k * 2, m.face);
  } else if (kind === 'dish') { // satellite dish (they all face the same way)
    vl(S, x + 2, roof - 3, 3, m.dark); rect(S, x, roof - 7, 2, 5, m.cap); rect(S, x + 2, roof - 8, 1, 7, m.face); px(S, x + 4, roof - 6, m.face); line(S, x + 2, roof - 5, x + 4, roof - 6, m.dark);
  } else if (kind === 'vent') {
    vl(S, x, roof - 4, 4, m.face); hl(S, x - 1, roof - 5, 3, m.cap);
  } else if (kind === 'bulk') { // stair bulkhead with a door
    const c = rearTones(t, 'dusk', 2); rect(S, x, roof - 8, 10, 8, c.face); hl(S, x - 1, roof - 9, 12, c.cap); rect(S, x + 3, roof - 6, 3, 6, c.deep); px(S, x + 5, roof - 3, c.lite);
  }
}
// a top-floor balcony, its door lit behind it; solid front, or bars when `bars` (someone shows through)
function balcony(S, X, x, y, w, c, t, LB, bars = false) {
  const dx = x + Math.floor(w / 2) - 2;
  rect(X, dx, y - 9, 5, 9, mix(WIN(t), '#28254c', 0.15)); hl(X, dx, y - 9, 5, mix(WIN(t), '#28254c', 0.5));
  lGlow(LB, x + w / 2, y - 5, 10, WIN(t), 0.16);
  const rail = railColor(c, t);
  if (bars) { hl(S, x, y - 4, w, rail.top); for (let xx = x; xx < x + w; xx += 2) vl(S, xx, y - 3, 3, rail.bar); } else {
    rect(S, x, y - 4, w, 4, rail.bar); hl(S, x, y - 4, w, rail.top);
    for (let xx = x + 1; xx < x + w - 1; xx += 2) px(S, xx, y - 2, mix(rail.bar, '#0a0810', 0.25));
  }
  hl(S, x - 1, y, w + 2, c.cap); hl(S, x - 1, y + 1, w + 2, c.deep); // slab + its shadow
  return y;
}
const railColor = (c, t) => { const bar = mix(c.face, '#0a0810', 0.3); return { bar, top: mix(bar, KEY(t), 0.35) }; };
function apartment(S, X, T, o, opts) {
  const { x, w, top } = o; const t = T(x + w / 2); const c = rearTones(t, opts.mat || 'sand', 1); const seed = x + top;
  rect(S, x, top, w, 180 - top, c.face);
  for (let y = top + 7; y < 112; y += 4) hl(S, x, y, w, c.course);
  cornice(S, x, w, top, c);
  const litP = opts.lit ?? 0.26;
  for (let y = top + (opts.first ?? 18); y < 112; y += 11) {
    hl(S, x, y - 3, w, c.lite); // string course
    for (let xx = x + 4; xx < x + w - 5; xx += 8) {
      const h = hash2(xx, y, seed); const key = `${xx - x},${y - top}`;
      const deco = opts.deco && opts.deco[key];
      rearWindow(S, X, xx, y, c, deco ? true : h < litP, t, h, deco || ['curtain', 'blind', null, 'plant', 'person'][Math.floor(hash2(xx, y, seed + 9) * 5)]);
      if (h > 0.84 && y < 100) { const m = rearTones(t, 'metal', 3); rect(S, xx, y + 6, 4, 2, m.face); px(S, xx + 3, y + 7, m.deep); } // window AC unit
    }
  }
  return c;
}

export function paintRear(ctx, env) {
  const { W, H } = env; const S = surf(W, H); const X = surf(W, H);
  const T = (x) => clamp(x / (W - 1));
  const pk = picks(env.T); const glow = lightBuf(W, H);
  for (const b of REAR_BLOCKS) rearBlock(S, X, T, b);

  // ---- the lab annex (west): white concrete, ribbon windows in cool light, a rooftop air plant
  {
    const { x, w, top } = REAR.lab; const t = T(x + w / 2); const c = rearTones(t, 'stone', 3);
    rect(S, x, top, w, 180 - top, c.face);
    for (let y = top + 7; y < 112; y += 9) { rect(S, x + 2, y, w - 5, 3, c.win); for (let xx = x + 4; xx < x + w - 3; xx += 6) vl(S, xx, y, 3, c.dark); if (hash2(y, x, 3) < 0.6) rect(X, x + 3 + Math.floor(hash2(y, x, 4) * 20), y, 8 + Math.floor(hash2(y, x, 5) * 22), 3, mix(P.LIGHT.winCool, '#28254c', 0.25 + hash2(y, x, 6) * 0.3)); hl(S, x + 2, y + 3, w - 5, c.lite); }
    cornice(S, x, w, top, c);
    const m = rearTones(t, 'metal', 2);
    rect(S, x + 8, top - 7, 22, 7, m.face); hl(S, x + 8, top - 7, 22, m.cap); for (const fx of [x + 13, x + 23]) { disc(S, fx, top - 4, 2, 2, m.deep); px(S, fx, top - 4, m.dark); }
    rect(S, x + 30, top - 4, 10, 2, m.face); hl(S, x + 30, top - 4, 10, m.cap);
    for (const sx of [x + 45, x + 51]) { rect(S, sx, top - 12, 2, 12, m.face); hl(S, sx - 1, top - 13, 4, m.cap); }
    rearProp(S, X, 'dish', x + 59, top, t);
  }

  // ---- the guitarist's building: a balcony concert on the top floor, string lights
  {
    const o = REAR.guitar; const t = T(o.x + o.w / 2);
    const c = apartment(S, X, T, o, { mat: 'sand' });
    const by = o.top + 15; const bx = o.x + 6; const bw = 20;
    balcony(S, X, bx, by, bw, c, t, glow, true);
    balcony(S, X, o.x + o.w - 25, by, 18, c, t, glow);
    for (let xx = bx; xx < bx + bw; xx += 3) { const sag = Math.round(Math.sin(((xx - bx) / bw) * Math.PI) * 2); px(X, xx, by - 9 + sag, ['#ffd27a', '#ff8ab0', '#9af0ff'][(xx / 3) % 3 | 0]); lGlow(glow, xx, by - 9 + sag, 3, '#ffd27a', 0.2); }
    rearProp(S, X, 'ant', o.x + 40, o.top, t, 12);
    const rail = railColor(c, t);
    const fr = []; for (let k = 0; k < 4; k += 1) fr.push(guitarFrame(k, rail));
    env.sprite({ id: 'guitar', frames: surfToFrames(fr), x: bx, y: by - 14, fps: 5, order: 5 });
  }

  // ---- the pot banger's building: the 7 pm cheer (pots, a clapping neighbour, a bedsheet)
  {
    const o = REAR.pots; const t = T(o.x + o.w / 2);
    const c = apartment(S, X, T, o, { mat: 'dusk' });
    const by = o.top + 15; const bw = 18; const xs = [o.x + 5, o.x + 31, o.x + 57];
    for (const bx of xs) balcony(S, X, bx, by, bw, c, t, glow);
    // THANK YOU bedsheet tied over the middle balcony's front
    const words = WORDS.thanks; const sw = textW(words) + 6; const sx = xs[1] + Math.round(bw / 2 - sw / 2); const sy = by - 5;
    for (let i = 0; i < sw; i += 1) { const sag = i === 0 || i === sw - 1 ? 0 : Math.round(Math.sin((i / (sw - 1)) * Math.PI) * 1.2); rect(X, sx + i, sy, 1, 8 + sag, i % 7 === 3 ? '#ddd2bc' : '#efe7d6'); }
    hl(X, sx, sy, sw, '#fbf6ea');
    text(X, words, sx + 3, sy + 2, '#d02a3c');
    rearProp(S, X, 'ant', o.x + o.w - 16, o.top, t, 10);
    // one strip, two people: the pot banger on the west balcony, the clapper on the east one
    const fr = []; for (let k = 0; k < 3; k += 1) fr.push(potsFrame(k));
    env.sprite({ id: 'pots', frames: surfToFrames(fr), x: xs[0] + 4, y: by - 14, fps: 6, seq: [0, 1, 0, 2], order: 5 });
  }

  // ---- behind the lot: a walk-up with a fire escape and windows full of 2020; its roof stays low
  // so the jumbotron shows over it
  {
    const o = REAR.walkup; const t = T(o.x + o.w / 2);
    const deco = { '4,7': 'rainbow', '20,18': 'bear', '44,7': 'ring', '60,29': 'tp', '36,40': 'rainbow', '12,29': 'plant' };
    const c = apartment(S, X, T, o, { mat: 'brick', deco, first: 7, lit: 0.16 });
    const m = rearTones(t, 'metal', 2);
    const fx = o.x + o.w - 30; // fire escape: landings, rails, stairs, the drop ladder
    for (let y = o.top + 13; y < 108; y += 11) {
      hl(S, fx, y, 24, m.lite); hl(S, fx, y + 1, 24, m.dark); hl(S, fx, y - 3, 24, m.face);
      for (let xx = fx; xx <= fx + 23; xx += 4) vl(S, xx, y - 2, 2, m.dark);
      if (y + 11 < 108) line(S, fx + 4, y + 2, fx + 16, y + 10, m.face);
    }
    for (const lx of [fx + 2, fx + 5]) vl(S, lx, 101, 11, m.dark);
    for (let y = 102; y < 112; y += 2) hl(S, fx + 2, y, 4, m.dark);
    // rooftop: a clothesline of washable masks
    vl(S, o.x + 6, o.top - 8, 8, m.dark); vl(S, o.x + 30, o.top - 8, 8, m.dark);
    const sagY = (xx) => o.top - 7 + Math.round(Math.sin(((xx - o.x - 7) / 23) * Math.PI) * 1.4);
    for (let xx = o.x + 7; xx < o.x + 30; xx += 1) px(S, xx, sagY(xx), m.face);
    for (const [mx, col] of [[o.x + 10, '#8ac8f0'], [o.x + 16, '#f4f0e8'], [o.x + 22, '#f08aa0']]) { const yy = sagY(mx) + 1; rect(X, mx, yy, 3, 2, mix(col, HAZE(t), 0.12)); px(X, mx - 1, yy, mix(col, '#808090', 0.5)); px(X, mx + 3, yy, mix(col, '#808090', 0.5)); }
    rearProp(S, X, 'vent', o.x + 44, o.top, t); rearProp(S, X, 'vent', o.x + 49, o.top, t); rearProp(S, X, 'ac', o.x + 58, o.top, t);
    void c;
  }

  // ---- the rooftop counter board by the east cross street
  {
    const o = REAR.counter; const t = T(o.x + 20);
    const line1 = pk.count; const m = /^(DAY|WEEK) ([\d,]+) OF (.+)$/.exec(line1);
    const steel = rearTones(t, 'metal', 1);
    const rows = m ? [`${m[1]} ${m[2]}`, `OF ${m[3]}`] : split2(line1, 13);
    const numW = m ? textW(`${m[1]} `) + 1 + [...m[2]].reduce((a, ch) => a + (ch === ',' ? 2 : 6), 0) : 0;
    const w = Math.max(numW, ...rows.map((r) => textW(r))) + 8; const x = o.x; const top = 33; const h = 15;
    for (const lx of [x + 3, x + w - 5]) rect(S, lx, top + h, 2, roofBelow(S, lx, top + h) - top - h, steel.dark);
    hl(S, x + 3, top + h + 4, w - 6, steel.dark);
    frameRect(S, x - 1, top - 1, w + 2, h + 2, steel.deep);
    rect(X, x, top, w, h, mix('#24402e', HAZE(t), 0.08)); frameRect(X, x + 1, top + 1, w - 2, h - 2, '#e8dcbc');
    if (m) {
      const word = `${m[1]} `; text(X, word, x + 4, top + 3, '#f4e9c9');
      let nx = x + 4 + textW(word) + 1;
      for (const ch of m[2]) { if (ch === ',') { px(X, nx, top + 7, '#f4e9c9'); px(X, nx - 1, top + 8, '#f4e9c9'); nx += 2; continue; } rect(X, nx, top + 2, 5, 7, '#f7f1e6'); hl(X, nx, top + 5, 5, '#c8c0b0'); text(X, ch, nx + 1, top + 3, '#14101c'); nx += 6; }
      text(X, rows[1], x + 4, top + 9, '#f4e9c9');
    } else rows.forEach((r, i) => text(X, r, x + 4, top + 3 + i * 6, '#f4e9c9'));
    lBar(glow, x, top, w, h, P.LIGHT.lampNeutral, 0.08, 3);
    lGlow(glow, x + w / 2, top + h + 2, 8, P.LIGHT.lampNeutral, 0.18);
  }

  // ---- the loft (east): a rooftop barrel sauna puffing away, a cold-plunge tub, string lights
  {
    const o = REAR.loft; const t = T(o.x + o.w / 2);
    rearBlock(S, X, T, [o.x, o.w, o.top, 'brick', 'loft']);
    const wood = mix(P.lean(P.R.wood[3], t, 0.3), AMB(t), 0.2); const m = rearTones(t, 'metal', 2);
    const sx = o.x + 10; const sy = o.top - 8; // barrel sauna lying on its side
    rect(S, sx + 1, sy, 18, 8, wood); hl(S, sx + 2, sy - 1, 16, mix(wood, KEY(t), 0.35)); hl(S, sx + 2, sy + 8, 16, mix(wood, INK, 0.3));
    vl(S, sx, sy + 1, 6, wood); vl(S, sx + 19, sy + 1, 6, mix(wood, KEY(t), 0.2));
    for (const hx of [sx + 4, sx + 15]) vl(S, hx, sy - 1, 9, mix(wood, INK, 0.4));
    rect(X, sx + 8, sy + 2, 3, 4, mix(P.LIGHT.winWarm, '#ff8a3a', 0.3)); lGlow(glow, sx + 9, sy + 4, 7, P.LIGHT.winWarm, 0.25);
    rect(S, sx + 14, sy - 6, 2, 5, m.face); hl(S, sx + 13, sy - 7, 4, m.cap);
    plume(S, sx + 15, sy - 9, { len: 14, rise: 0.5, lean: 0.9, r0: 0.8, r1: 2.6, lit: mix(HAZE(t), '#ffffff', 0.25), shade: mix(HAZE(t), AMB(t), 0.3), density: 0.85, seed: 41 });
    const tx = o.x + 36; rect(S, tx, o.top - 4, 12, 4, m.face); hl(S, tx, o.top - 4, 12, m.cap); hl(S, tx + 1, o.top - 3, 10, mix('#bfefff', HAZE(t), 0.3)); // plunge tub
    plume(S, tx + 6, o.top - 6, { len: 7, rise: 0.4, lean: 0.6, r0: 0.6, r1: 1.6, lit: mix('#e8fbff', HAZE(t), 0.35), shade: mix('#bfefff', HAZE(t), 0.5), density: 0.7, seed: 43 });
    vl(S, o.x + 2, o.top - 12, 12, m.dark); vl(S, o.x + o.w - 4, o.top - 12, 12, m.dark);
    for (let xx = o.x + 3; xx < o.x + o.w - 4; xx += 4) { const sag = Math.round(Math.sin(((xx - o.x) / (o.w - 6)) * Math.PI) * 2); px(X, xx, o.top - 11 + sag, '#ffd27a'); lGlow(glow, xx, o.top - 11 + sag, 3, '#ffb866', 0.14); }
  }

  // ---- the gym (east): an old painted wall ad from the joke list, a big tank
  {
    const o = REAR.gym; const t = T(o.x + o.w / 2);
    const rows = split2(pk.mural, 13); const tw = Math.max(...rows.map((r) => textW(r)));
    const mw = tw + 23; const mx = o.x + 5; const my = o.top + 7; const mh = rows.length * 7 + 5;
    const c = rearBlock(S, X, T, [o.x, o.w, o.top, 'brick', 'loft', ['tank', o.w - 20]], { skip: [mx, my, mx + mw, my + mh] });
    const paint = mix(c.face, '#efe2c0', 0.6); const ground = mix(c.face, '#3a6a5a', 0.35);
    rect(S, mx, my, mw, mh, ground); frameRect(S, mx + 1, my + 1, mw - 2, mh - 2, paint);
    rows.forEach((r, i) => text(S, r, mx + 18, my + 4 + i * 7, paint));
    for (let j = my + 2; j < my + mh - 2; j += 1) for (let i = mx + 2; i < mx + mw - 2; i += 1) if (hash2(i >> 1, j, 5) < 0.1) blend(S, i, j, ground, 0.55); // weathered paint
    bitmap(S, mx + 5, my + 3, ['.ppppp.', 'pp...pp', 'p.....p', 'p.....p', 'pp...pp', '.p...p.'], { p: paint }); // a horseshoe
    px(S, mx + 5, my + 5, ground); px(S, mx + 11, my + 5, ground);
  }

  // ---- the drone on a toilet-roll run over the middle of the street
  {
    const fr = []; for (let k = 0; k < 4; k += 1) fr.push(droneFrame(k));
    env.sprite({ id: 'drone', frames: surfToFrames(fr), x: atRear('mask') + 30, y: 24, fps: 10, order: 7, path: { x1: atRear('rawmilk') + 20, speed: 9, wait: [3, 9], pingpong: true }, bob: { ay: 1, period: 1.7 } });
  }

  // ---- TV light flickering in a few windows: one additive sprite, each set on its own channel
  {
    const spots = [[REAR.pots.x + 44, REAR.pots.top + 29], [REAR.walkup.x + 28, REAR.walkup.top + 18], [REAR.guitar.x + 36, REAR.guitar.top + 29]];
    for (const [x, y] of spots) rect(X, x, y, 4, 5, mix(P.LIGHT.tv, '#1d1b3a', 0.45));
    const n = 6; const x0 = Math.min(...spots.map((q) => q[0])) - 4; const y0 = Math.min(...spots.map((q) => q[1])) - 4;
    const fw = Math.max(...spots.map((q) => q[0])) + 9 - x0; const fh = Math.max(...spots.map((q) => q[1])) + 10 - y0;
    const B = lightBuf(fw * n, fh);
    spots.forEach(([x, y], j) => {
      for (let k = 0; k < n; k += 1) { const lv = 0.35 + 0.65 * hash2(k, j, 91); lBar(B, x - x0 + k * fw, y - y0, 4, 5, P.LIGHT.tv, 0.75 * lv, 3); }
    });
    env.sprite({ id: 'tv', frames: { canvas: lightCanvas(B), fw, fh }, x: x0, y: y0, fps: 4, seq: [0, 1, 2, 3, 4, 5, 2, 4], blend: 'add', quality: 'high', order: 0 });
  }

  rimEast(S, (x) => KEY(T(x)), (x) => 0.12 + 0.42 * smooth(0.25, 1, T(x)), 0, 120);
  rimTop(S, (x) => HAZE(T(x)), () => 0.2, 0, 120);
  flushLight(env, glow, 'rearLight');
  ctx.putImageData(S.img, 0, 0);
  env.post((c) => c.drawImage(toCanvas(X), 0, 0));
}

// ---- rear sprites (people are 8-9 px tall; only what shows over a balcony front is drawn)
const PEOPLE = { skin: '#e0b088', skin2: '#a8704a', hair: '#3a2a22', hair2: '#c89048', shirt: '#4a78c8', shirt2: '#c8584a', pot: '#9aa0b0', potDk: '#565a6c', spoon: '#c8884a', guitar: '#c8743a', guitarDk: '#5a2c18', note: '#fff2c8' };
function potsFrame(k) {
  // the pot banger on the west balcony; 52 px east, the clapper. Rows end just above the balcony front.
  const s = surf(64, 10); const p = PEOPLE;
  const pal = { h: p.hair, f: p.skin, s: p.shirt, a: p.skin, P: p.pot, D: p.potDk, o: p.spoon, '*': '#fff6a0' };
  const banger = [
    ['........o.', '.......o..', 'PPPPP..o..', 'DDDDD.a...', '..a...a...', '..a...a...', '..ahhha...', '..afffa...', '..sssss...', '.sssssss..'],
    ['..........', '.....*....', 'PPPPPoo...', 'DDDDD.a...', '..a...a...', '..a...a...', '..ahhha...', '..afffa...', '..sssss...', '.sssssss..'],
    ['.......o..', '.......o..', 'PPPPP..o..', 'DDDDD..a..', '..a...a...', '..a...a...', '..ahhha...', '..afffa...', '..sssss...', '.sssssss..']
  ][k];
  bitmap(s, 0, 0, banger, pal);
  px(s, 0, 2, p.potDk); px(s, 4, 2, p.potDk); // the handles
  const pal2 = { h: p.hair2, f: p.skin2, s: p.shirt2, a: p.skin2, '*': '#fff6a0' };
  const clapper = k === 1
    ? ['........', '........', '....*...', '....aa..', '...a..a.', '..a...a.', '..ahhha.', '...fff..', '..sssss.', '.sssssss']
    : ['........', '........', '........', '.a.....a', '.a.....a', '..a...a.', '..ahhha.', '...fff..', '..sssss.', '.sssssss'];
  bitmap(s, 54, 0, clapper, pal2);
  return s;
}
function guitarFrame(k, rail) {
  // a balcony concert: strumming, notes drifting up; the balcony bars are redrawn over the player
  const s = surf(20, 14); const p = PEOPLE;
  const pal = { h: p.hair, f: p.skin, s: '#3a8a6a', S: '#2a6a50', a: p.skin, g: p.guitar, G: p.guitarDk, n: '#d8c8a0', N: '#8a7a5a', l: '#2a2838' };
  const strum = k % 2 === 1;
  const rows = [
    '....................', '....................', '....................', '....................',
    '........hhh.........', '........fff.........', '........ss..........',
    '.NnnnGssssss........',
    '......ggGgSs' + (strum ? '.a' : 'a.') + '......',
    '.....gggggS.........',
    '......gggg..........',
    '........ll..........', '........ll..........', '........ll..........'
  ];
  bitmap(s, 0, 0, rows, pal);
  const ny = 5 - Math.round(k * 1.5); const nx = 13 + k; // a note drifting up and east
  px(s, nx, ny, p.note); px(s, nx + 1, ny, p.note); vl(s, nx + 1, ny - 2, 2, p.note);
  if (k >= 2) { px(s, nx + 4, ny + 3, p.note); vl(s, nx + 4, ny + 1, 2, p.note); }
  // the balcony's top rail and bars in front of the player (same as the base's)
  hl(s, 0, 10, 20, rail.top); for (let xx = 0; xx < 20; xx += 2) vl(s, xx, 11, 3, rail.bar);
  return s;
}
function droneFrame(k) {
  const s = surf(13, 12); const body = '#2a2838'; const arm = '#4a4858'; const roll = '#f4f0e8';
  const longR = k % 2 === 0;
  hl(s, longR ? 0 : 1, 0, longR ? 4 : 2, '#9a98a8'); hl(s, longR ? 9 : 10, 0, longR ? 4 : 2, '#9a98a8');
  hl(s, 2, 1, 9, arm); rect(s, 4, 2, 5, 2, body); px(s, 6, 2, '#5a5870');
  px(s, 1, 1, k < 2 ? '#ff4d5a' : '#6a2a30'); px(s, 11, 1, k < 2 ? '#3a5a3a' : '#6fe08a');
  vl(s, 6, 4, 2, '#a8a4b0');
  rect(s, 5, 6, 4, 3, roll); px(s, 5, 6, '#d8d4cc'); px(s, 6, 7, '#8a8680'); hl(s, 5, 8, 4, '#d8d4cc'); // the roll, end on
  const tail = [[8, 9], [9, 10], [9, 11]]; const tail2 = [[8, 9], [8, 10], [9, 11]]; // a sheet flapping in the wind
  for (const [tx, ty] of (k < 2 ? tail : tail2)) px(s, tx, ty, roll);
  return s;
}

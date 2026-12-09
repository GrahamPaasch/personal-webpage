// Lighting helpers for the stage. Two halves:
//  1. BAKED light: functions that paint light into a 2D canvas (normally `env.glow`, the additive
//     overlay of a layer, or a flicker-group canvas from `env.flick(kind)`). Zero runtime cost.
//  2. RUNTIME flicker: pure functions of time that the stage uses to animate the alpha of whole
//     overlay canvases (one display object per flicker group, however many lamps are in it).
// Model (see stage-bible.md, "Lighting"): light is ADDED on top of finished local colour. The base
// canvas of a layer must already read correctly with every overlay switched off (quality 'low').
import { pixelText } from '../pixel.js';
import { makeCanvas, hash2, vnoise } from './kit.js';
import { hex2rgb, mix, clamp, smooth } from './palette.js';

const col = (hex, a) => { const [r, g, b] = hex2rgb(hex); return `rgba(${r},${g},${b},${clamp(a)})`; };
const begin = (ctx, o) => { ctx.save(); ctx.globalCompositeOperation = (o && o.op) || 'lighter'; };

// ------------------------------------------------------------------------------------ baked light
// Round halo. power = falloff exponent (2 = soft lamp, 3+ = tight), core = 0..1 radius at full
// strength, squash = ry/rx, steps = quantise into that many crisp rings (0 = smooth, the default).
export function glow(ctx, x, y, r, color, a = 1, o = {}) {
  const power = o.power ?? 2; const steps = o.steps || 0; const squash = o.squash ?? 1; const core = o.core || 0;
  const fall = (t) => (t <= core ? 1 : Math.pow(1 - (t - core) / (1 - core), power));
  begin(ctx, o);
  ctx.translate(Math.round(x) + 0.5, Math.round(y) + 0.5);
  ctx.scale(1, squash);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  if (steps) {
    for (let i = 0; i < steps; i += 1) {
      const al = a * fall((i + 0.5) / steps);
      g.addColorStop(i / steps, col(color, al));
      g.addColorStop((i + 1) / steps - 0.0005, col(color, al));
    }
    g.addColorStop(1, col(color, 0));
  } else {
    for (let i = 0; i <= 12; i += 1) g.addColorStop(i / 12, col(color, a * fall(i / 12)));
  }
  ctx.fillStyle = g;
  ctx.fillRect(-r - 1, -r - 1, r * 2 + 2, r * 2 + 2);
  ctx.restore();
}

// Elliptical pool of light lying on the ground (rx wide, ry tall).
export const pool = (ctx, x, y, rx, ry, color, a = 0.3, o = {}) => glow(ctx, x, y, rx, color, a, { power: 1.6, ...o, squash: ry / rx });

// Cone of light from a point. dirDeg: 0 = right, 90 = straight down, 180 = left (canvas angles).
// Built from nested cones so the edge is soft. hold = fraction of the length at near-full strength.
export function cone(ctx, x, y, dirDeg, spreadDeg, len, color, a = 0.4, o = {}) {
  const layers = o.layers || 3; const hold = o.hold ?? 0.2;
  const dir = (dirDeg * Math.PI) / 180; const half = (spreadDeg * Math.PI) / 360;
  begin(ctx, o);
  for (let k = 0; k < layers; k += 1) {
    const sp = half * (1 - (0.45 * k) / Math.max(1, layers - 1));
    const g = ctx.createRadialGradient(x, y, 0, x, y, len);
    g.addColorStop(0, col(color, a / layers));
    g.addColorStop(hold, col(color, (a / layers) * 0.7));
    g.addColorStop(1, col(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, len, dir - sp, dir + sp); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// Straight shaft / beam: a trapezoid from width w0 at (x0,y0) to width w1 at (x1,y1), fading a0 -> a1.
export function shaft(ctx, x0, y0, w0, x1, y1, w1, color, a0 = 0.35, a1 = 0, o = {}) {
  begin(ctx, o);
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, col(color, a0)); g.addColorStop(1, col(color, a1));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x0 - w0 / 2, y0); ctx.lineTo(x0 + w0 / 2, y0); ctx.lineTo(x1 + w1 / 2, y1); ctx.lineTo(x1 - w1 / 2, y1);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Halo hugging a rectangle (lit sign box, tube, window): `a` at the rect, fading out over `bleed` px.
export function bar(ctx, x, y, w, h, color, a = 0.5, bleed = 4, o = {}) {
  const T = (d) => a * Math.pow(1 - d / (bleed + 1), o.power ?? 2);
  begin(ctx, o);
  for (let i = 0; i <= bleed; i += 1) {
    ctx.fillStyle = col(color, T(i) - T(i + 1));
    const c = i >> 1; // knock the corners off the larger rings
    ctx.fillRect(x - i, y - i + c, w + i * 2, h + i * 2 - c * 2);
    if (c) ctx.fillRect(x - i + c, y - i, w + i * 2 - c * 2, h + i * 2);
  }
  ctx.restore();
}

// Light spilling out of a door or shop window onto the ground below it: starts as wide as the
// opening (x..x+w at y) and fans out over `len` px. skew shifts the far end sideways (px per px).
export function spill(ctx, x, y, w, len, color, a = 0.3, o = {}) {
  const spread = o.spread ?? 0.45; const skew = o.skew || 0;
  begin(ctx, o);
  const g = ctx.createLinearGradient(0, y, 0, y + len);
  g.addColorStop(0, col(color, a)); g.addColorStop(0.4, col(color, a * 0.45)); g.addColorStop(1, col(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w, y);
  ctx.lineTo(x + w + len * (spread + skew), y + len); ctx.lineTo(x - len * (spread - skew), y + len);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Reflection of a light on WET ground: a broken vertical streak of single-pixel rows that thins
// and fades downward. Only use where the ground is wet (gutter, puddles, rain sheen under a lamp).
export function streak(ctx, x, y, w, len, color, a = 0.4, o = {}) {
  const seed = o.seed || 0; const [r, g, b] = hex2rgb(color);
  begin(ctx, o);
  for (let j = 0; j < len; j += 1) {
    const t = j / len; const h = hash2(j, Math.round(x), seed);
    if (h > 0.86 - t * 0.4) continue; // gaps, more of them further from the light
    const al = a * Math.pow(1 - t, o.power ?? 1.4) * (0.6 + 0.4 * hash2(j, 7, seed));
    const ww = Math.max(1, Math.round(w * (1 - 0.4 * t) + (h - 0.4) * 2));
    const xo = Math.round((hash2(j, 3, seed) - 0.5) * 2);
    ctx.fillStyle = `rgba(${r},${g},${b},${al})`;
    ctx.fillRect(Math.round(x - ww / 2) + xo, Math.round(y) + j, ww, 1);
  }
  ctx.restore();
}

// Soft halo behind pixel text (used for neon and lit lettering). Draw into a glow / flicker canvas.
export function haloText(ctx, text, x, y, color, scale = 1, a = 0.5, bleed = 3, o = {}) {
  const w = String(text).length * 4 * scale + 2; const h = 5 * scale + 2;
  const { c: tmp, ctx: t } = makeCanvas(w, h);
  pixelText(t, text, 1, 1, color, scale);
  begin(ctx, o);
  for (let dy = -bleed; dy <= bleed; dy += 1) {
    for (let dx = -bleed; dx <= bleed; dx += 1) {
      const d = Math.hypot(dx, dy) / (bleed + 1);
      if (d >= 1) continue;
      ctx.globalAlpha = (a * (1 - d) * (1 - d)) / (bleed * 1.2);
      ctx.drawImage(tmp, x - 1 + dx, y - 1 + dy);
    }
  }
  ctx.restore();
}
// Neon lettering: a hot near-white core on the base canvas + a coloured halo on the glow canvas.
// Pass a flicker-group ctx as glowCtx to make the sign buzz; the core stays lit on quality 'low'.
export function neonText(ctx, glowCtx, text, x, y, color, o = {}) {
  const scale = o.scale || 1;
  if (o.back !== false) pixelText(ctx, text, x, y + scale, mix(color, '#14101c', 0.55), scale); // tube shadow on the backing
  pixelText(ctx, text, x, y, o.core || mix(color, '#ffffff', 0.5), scale);
  if (glowCtx) {
    haloText(glowCtx, text, x, y, color, scale, o.halo ?? 0.55, o.bleed ?? 3);
    pixelText(glowCtx, text, x, y, col(color, 0.35), scale);
  }
}

// A lit window pane: warm/cool gradient fill on the base canvas + a tight halo on the glow canvas.
export function litWindow(ctx, glowCtx, x, y, w, h, color, o = {}) {
  const a = o.a ?? 1; const dim = mix(color, '#1d1b3a', o.falloff ?? 0.45);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, o.flip ? color : dim); g.addColorStop(1, o.flip ? dim : color);
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.restore();
  if (glowCtx) bar(glowCtx, x, y, w, h, color, (o.halo ?? 0.22) * a, o.bleed ?? 3);
}

// Street-lamp light in one call: hot core, wide halo, faint downward cone. Returns nothing.
export function lampLight(ctx, x, y, color, r = 22, a = 1, o = {}) {
  glow(ctx, x, y, r * 0.28, '#ffffff', 0.55 * a, { power: 2.5 });
  glow(ctx, x, y, r * 0.55, color, 0.6 * a, { power: 2 });
  glow(ctx, x, y, r, color, 0.3 * a, { power: 1.7, steps: o.steps || 0 });
  if (o.cone !== false) cone(ctx, x, y, 90, o.spread ?? 62, o.len ?? 70, color, 0.2 * a, { hold: 0.12 });
}

// Rim light: tint the edge pixels of everything already painted that face direction (dx, dy),
// i.e. opaque pixels whose neighbour at (x+dx, y+dy) is empty. amountAt(x) lets it vary west->east.
export function rimLight(ctx, w, h, dx, dy, colorAt, a = 0.6, o = {}) {
  const img = ctx.getImageData(0, 0, w, h); const d = img.data;
  const src = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) src[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  const y0 = o.y0 ?? 0; const y1 = o.y1 ?? h; const depth = o.depth || 1;
  for (let x = 0; x < w; x += 1) {
    const hex = typeof colorAt === 'function' ? colorAt(x) : colorAt;
    const amt = typeof a === 'function' ? a(x) : a;
    if (amt <= 0) continue;
    const [r, g, b] = hex2rgb(hex);
    for (let y = y0; y < y1; y += 1) {
      if (!src[y * w + x]) continue;
      let k = 0;
      for (let s = 1; s <= depth; s += 1) {
        const nx = x + dx * s; const ny = y + dy * s;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || !src[ny * w + nx]) { k = 1 - (s - 1) / depth; break; }
      }
      if (!k) continue;
      const i = (y * w + x) * 4; const m = amt * k;
      d[i] += (r - d[i]) * m; d[i + 1] += (g - d[i + 1]) * m; d[i + 2] += (b - d[i + 2]) * m;
    }
  }
  ctx.putImageData(img, 0, 0);
}

// Aerial perspective: pull everything already painted toward the haze colour, strongest at the
// base (yBase) and thinning toward the roofs (yTop). colorAt(x) -> hex varies west -> east.
export function aerial(ctx, w, h, colorAt, amount, o = {}) {
  const top = o.amountTop ?? amount * 0.4; const yTop = o.yTop ?? 30; const yBase = o.yBase ?? 110;
  const { c: tmp, ctx: t } = makeCanvas(w, h);
  const g = t.createLinearGradient(0, 0, w, 0);
  for (let i = 0; i <= 12; i += 1) g.addColorStop(i / 12, colorAt((i / 12) * (w - 1)));
  t.fillStyle = g; t.fillRect(0, 0, w, h);
  t.globalCompositeOperation = 'destination-in';
  const m = t.createLinearGradient(0, yTop, 0, yBase);
  m.addColorStop(0, `rgba(0,0,0,${top})`); m.addColorStop(1, `rgba(0,0,0,${amount})`);
  t.fillStyle = m; t.fillRect(0, 0, w, h);
  ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.drawImage(tmp, 0, 0); ctx.restore();
}

// Darken (or tint) a region of what is already painted with a gradient: a0 at the start edge,
// a1 at the end edge. dir: 'down' | 'up' | 'right' | 'left'. For contact shadows, eaves, alleys.
export function shade(ctx, x, y, w, h, color, a0, a1 = 0, dir = 'down') {
  const g = dir === 'down' ? ctx.createLinearGradient(0, y, 0, y + h)
    : dir === 'up' ? ctx.createLinearGradient(0, y + h, 0, y)
      : dir === 'right' ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(x + w, 0, x, 0);
  g.addColorStop(0, col(color, a0)); g.addColorStop(1, col(color, a1));
  ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.restore();
}

// ------------------------------------------------------------------------------------ flicker
// alpha multiplier = FLICKER[kind](timeMs, seed). Stateless and deterministic.
const step = (t, ms, seed) => hash2(Math.floor(t / ms), seed, 91);
export const FLICKER = {
  steady: () => 1,
  // street lamp: slow breathing, never distracting
  lamp: (t, s) => 0.95 + 0.05 * Math.sin(t * 0.0019 + s * 1.7),
  // dying lamp: fine for ~6 s, then a 0.8 s stutter
  lampBad: (t, s) => {
    const ph = ((t + s * 1900) % 6800) / 6800;
    if (ph > 0.12) return 0.97 + 0.03 * Math.sin(t * 0.004);
    return step(t, 60, s) > 0.42 ? 1 : 0.18;
  },
  // healthy neon: a barely visible buzz
  neon: (t, s) => 0.93 + 0.07 * step(t, 85, s),
  // tired neon: buzz + a dropout burst every ~9 s
  neonBad: (t, s) => {
    const ph = ((t + s * 2300) % 9000) / 9000;
    if (ph < 0.05) return step(t, 45, s) > 0.5 ? 1 : 0.08;
    if (ph < 0.09) return 0.08;
    return 0.92 + 0.08 * step(t, 85, s);
  },
  // fluorescent tube behind a shop window: steady with a rare double blink
  tube: (t, s) => {
    const ph = ((t + s * 3100) % 11000);
    return (ph < 70 || (ph > 150 && ph < 210)) ? 0.35 : 0.97 + 0.03 * step(t, 120, s);
  },
  // fire, grill, candle: smooth noise around 0.8
  fire: (t, s) => 0.66 + 0.34 * vnoise(t * 0.009, s * 3.3, 5),
  // aviation beacon on a tower: sharp on, slow decay, 1.7 s period
  beacon: (t, s) => { const p = ((t / 1700) + s * 0.37) % 1; return p < 0.06 ? 1 : Math.max(0.06, 1 - (p - 0.06) * 3.4); },
  // a television behind a curtain: stepped random levels
  tv: (t, s) => 0.4 + 0.6 * step(t, 240 + (s % 3) * 70, s),
  // the ON AIR sign: slow confident breathing
  onair: (t, s) => 0.8 + 0.2 * (0.5 + 0.5 * Math.sin(t * 0.004 + s)),
  // generic slow pulse 0..1
  pulse: (t, s) => 0.5 + 0.5 * Math.sin(t * 0.003 + s * 2.1),
  // marquee chaser halves: seed 0 and seed 1 alternate
  chase: (t, s) => ((Math.floor(t / 260) + s) % 2 ? 1 : 0.35),
  // rotating emergency beacon (two seeds = red/blue in antiphase)
  alarm: (t, s) => Math.pow(Math.max(0, Math.sin(t * 0.011 + s * Math.PI)), 2),
  // sheet lightning inside a distant cloud: a double flash every 7-16 s
  lightning: (t, s) => {
    const slot = Math.floor(t / 7000 + s * 0.5); const off = hash2(slot, s, 17) * 5200;
    const dt = (t + s * 3500) % 7000 - off;
    if (dt < 0 || dt > 520 || hash2(slot, s, 23) < 0.25) return 0;
    return dt < 90 ? 1 : dt < 170 ? 0.15 : dt < 260 ? 0.8 : Math.max(0, 0.5 - (dt - 260) / 520);
  }
};

// State gates: scale a light by the round state. curve 0 = flattened (calm), 100 = exponential (alarm).
export const GATE = {
  always: () => 1,
  alarm: (st) => smooth(62, 96, st.curve),
  calm: (st) => 1 - smooth(8, 42, st.curve),
  tense: (st) => smooth(35, 80, st.curve)
};

// Animates the alpha of display objects from the patterns above. One rig per stage.
export function createLightRig() {
  let items = [];
  return {
    add(obj, kind = 'steady', seed = 0, base = 1, gate = null) {
      items.push({ obj, fn: FLICKER[kind] || FLICKER.steady, seed, base, gate: typeof gate === 'string' ? GATE[gate] : gate });
      return obj;
    },
    update(t, state) {
      for (let i = 0; i < items.length; i += 1) {
        const it = items[i];
        let a = it.base * it.fn(t, it.seed);
        if (it.gate) a *= it.gate(state);
        it.obj.alpha = a;
      }
    },
    remove(obj) { items = items.filter((it) => it.obj !== obj); },
    get count() { return items.length; },
    clear() { items = []; }
  };
}

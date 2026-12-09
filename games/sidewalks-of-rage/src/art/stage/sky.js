// SKY + ATMOSPHERE package (owner: environment art director). Reference quality for the stage.
// Blue hour before sunrise, just after rain. Moon and the last stars over the west, first light
// in the east; broken cloud lit from below; haze between every city layer; drizzle and wind.
//
// Everything here is painted once into canvases (paint*), then mounted as Phaser objects
// (mountSky) that drift, twinkle, breathe and react to the round state.
import Phaser from 'phaser';
import { px, blob, pixelText, pixelTextWidth } from '../pixel.js';
import { makeCanvas, rng, fbm, vnoise, hash2, bayer4, bayer8, clamp, lerp, smooth } from './kit.js';
import { skyRgb, hex2rgb, mix, horizonAt, hexInt } from './palette.js';
import { glow } from './lighting.js';
import { LAYERS, VIEW_W, VIEW_H, TRAVEL, PX, layerW, tOf } from './layout.js';

const K = 'stg:sky:';
// The sun is still below the horizon, behind the Studio. Position in sky-gradient canvas px.
export const SUN = { x: 500, y: 118 };
const CLOUD_H = 124; // cloud canvases only cover the rows clouds can occupy

// ------------------------------------------------------------------------------------ gradient
// Three hand-picked columns (west teal, middle violet, east ember) blended across the canvas in
// OKLab, cut into 3px bands with an ordered dither between them. Around the sun the bands bulge
// upward, so the band edges read as arcs of light rather than flat stripes.
export function paintSkyGradient() {
  const W = layerW(LAYERS.sky.f); const H = VIEW_H;
  const { c, ctx } = makeCanvas(W, H);
  const img = ctx.createImageData(W, H); const d = img.data;
  const bh = 3; const NB = 64;
  const lut = new Uint8Array(NB * 3); const have = new Uint8Array(NB);
  for (let x = 0; x < W; x += 1) {
    const u = x / (W - 1);
    have.fill(0);
    for (let y = 0; y < H; y += 1) {
      const dx = (x - SUN.x) / 240; const dy = (y - SUN.y) / 108;
      const dE = Math.sqrt(dx * dx + dy * dy);
      const s = y * (116 / SUN.y) + (dE < 1 ? Math.pow(1 - dE, 1.7) * 54 : 0);
      const band = clamp(Math.floor(s / bh + (bayer8(x, y) - 0.5) * 0.92), 0, NB - 1);
      if (!have[band]) {
        const rgb = skyRgb(u, Math.min(180, (band + 0.5) * bh));
        lut[band * 3] = rgb[0]; lut[band * 3 + 1] = rgb[1]; lut[band * 3 + 2] = rgb[2]; have[band] = 1;
      }
      const i = (y * W + x) * 4;
      d[i] = lut[band * 3]; d[i + 1] = lut[band * 3 + 1]; d[i + 2] = lut[band * 3 + 2]; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// ------------------------------------------------------------------------------------ stars + moon
// Returns { steady, twinkle }: two canvases on the near-static celestial layer (f = 0.03).
export function paintStars() {
  const W = layerW(LAYERS.stars.f); const H = 100;
  const a = makeCanvas(W, H); const b = makeCanvas(W, H);
  const r = rng(1205);
  const tints = ['#e6ecff', '#e6ecff', '#cfeee0', '#ffe9d6', '#bcd0ff'];
  for (let i = 0; i < 190; i += 1) {
    const x = Math.floor(r() * W); const y = Math.floor(Math.pow(r(), 1.7) * 84);
    const fade = Math.pow(1 - y / 90, 0.9) * (1 - 0.55 * smooth(0.5, 1, x / W));
    const mag = r(); const tint = tints[Math.floor(r() * tints.length)];
    const tw = mag > 0.62 && r() < 0.6; // the brighter ones twinkle
    const ctx = tw ? b.ctx : a.ctx;
    ctx.globalAlpha = clamp((0.25 + mag * 0.75) * fade);
    px(ctx, x, y, tint);
    if (mag > 0.86) { // a few cross-shaped sparklers
      ctx.globalAlpha = clamp(0.34 * fade);
      px(ctx, x - 1, y, tint); px(ctx, x + 1, y, tint); px(ctx, x, y - 1, tint); px(ctx, x, y + 1, tint);
      if (mag > 0.96) { ctx.globalAlpha = clamp(0.16 * fade); px(ctx, x - 2, y, tint); px(ctx, x + 2, y, tint); px(ctx, x, y - 2, tint); px(ctx, x, y + 2, tint); }
    }
  }
  a.ctx.globalAlpha = 1; b.ctx.globalAlpha = 1;
  // The setting moon: almost full, low in the west, with a mint halo. Hard pixel disc, soft light.
  const mx = 58; const my = 41; const ctx = a.ctx;
  glow(ctx, mx, my, 34, '#8fd8cc', 0.16, { power: 1.5, op: 'source-over' });
  glow(ctx, mx, my, 17, '#c8f4e4', 0.3, { power: 1.8, op: 'source-over' });
  ctx.globalCompositeOperation = 'destination-out'; blob(ctx, mx, my, 9, 9, '#000'); ctx.globalCompositeOperation = 'source-over';
  blob(ctx, mx, my, 9, 9, '#9fc6c2'); // shaded limb (west side)
  blob(ctx, mx + 1, my, 8, 9, '#d9efe2');
  blob(ctx, mx + 2, my - 1, 6, 7, '#f1fbee');
  for (const [cx, cy, rx, ry, col] of [[-3, -3, 2, 1, '#b9d8cf'], [2, 3, 2, 2, '#c3e0d4'], [4, -4, 1, 1, '#c3e0d4'], [-2, 4, 1, 1, '#a9cbc4'], [-5, 1, 1, 2, '#8fb5b4'], [1, -1, 1, 0, '#cfe8dc']]) {
    blob(ctx, mx + cx, my + cy, rx, ry, col);
  }
  return { steady: a.c, twinkle: b.c };
}

// ------------------------------------------------------------------------------------ clouds
// A cloud layer is a union of soft lumps (spheres for cumulus, flat ellipsoids for stratus bars)
// kept as a height field WITH surface normals. It is shaded like a relief under the low sun
// (below and to the east): every lobe gets a lit lower-right crescent, bellies glow, crowns fall
// into shade. The same tone map is then coloured twice, with a COOL ramp (storm side) and a WARM
// ramp (dawn side); the stage cross-fades the two across the screen.
function makeField(W, H) {
  const n = W * H;
  return { W, H, h: new Float32Array(n), e: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n), nz: new Float32Array(n), bd: new Float32Array(n) };
}
// One lump: centre (cx, cy), radii rx / ry, cut flat at y = base. zb pushes it toward the viewer so
// small lobes can sit in front of big ones. Wraps around in x (tileable).
function stamp(F, cx, cy, rx, ry, base, zb = 0) {
  const { W, H } = F; const rz = Math.min(rx, ry);
  const y0 = Math.max(0, Math.floor(cy - ry)); const y1 = Math.min(H - 1, Math.floor(base), Math.ceil(cy + ry));
  for (let y = y0; y <= y1; y += 1) {
    const dy = (y - cy) / ry;
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
      const dx = (x - cx) / rx; const d2 = dx * dx + dy * dy;
      if (d2 >= 1) continue;
      const v = Math.sqrt(1 - d2); const hh = v * rz + zb;
      const i = y * W + (((x % W) + W) % W);
      if (hh > F.h[i]) { F.h[i] = hh; F.e[i] = Math.max(F.e[i], v * rz); F.nx[i] = dx; F.ny[i] = dy; F.nz[i] = v; F.bd[i] = base - y; }
      else if (v * rz > F.e[i]) F.e[i] = v * rz;
    }
  }
}
// Cumulus: a heap of spheres. A row of big ones on a flat base, then smaller lobes piled up
// toward the middle, each pushed a little toward the viewer so the body reads as cauliflower,
// not as pleats. c = { x, base, w, h, skew }.
function heap(F, r, c) {
  const left = c.x - c.w / 2;
  for (let x = left; x < left + c.w;) {
    const env = Math.pow(Math.sin(Math.PI * clamp((x - left) / c.w, 0.03, 0.97)), 0.6);
    const rad = Math.max(2.4, c.h * 0.36 * env * (0.75 + r() * 0.5));
    stamp(F, x, c.base - rad * 0.45, rad, rad, c.base + (r() < 0.3 ? 1 : 0), r() * rad * 0.3);
    x += rad * (0.7 + r() * 0.5);
  }
  const levels = Math.max(1, Math.round(c.h / 8));
  for (let lv = 1; lv <= levels; lv += 1) {
    const k = lv / (levels + 1); const span = c.w * (1 - k) * 0.8;
    const count = Math.max(2, Math.round(span / (c.h * 0.2)));
    for (let i = 0; i < count; i += 1) {
      const rad = Math.max(2.2, c.h * lerp(0.3, 0.15, k) * (0.7 + r() * 0.6));
      stamp(F, c.x + (c.skew || 0) * k * c.w + (r() - 0.5) * span, c.base - c.h * k * 0.95 - rad * 0.2 + (r() - 0.5) * 3, rad, rad, c.base, rad * (0.5 + r() * 1.2));
    }
  }
  for (let i = 0; i < c.w / 9; i += 1) { // ragged skirt: scraps hanging along the base
    const rad = 1.6 + r() * 2.2;
    stamp(F, left - c.w * 0.05 + r() * c.w * 1.1, c.base - rad * 0.3, rad, rad, c.base + (r() < 0.4 ? 1 : 0), rad);
  }
}
// Stratus: a lens of flat ellipsoids sharing one flat underside. b = { x, y (underside), len, th }.
function bar(F, r, b) {
  const n = Math.max(3, Math.round(b.len / (b.th * 3)));
  for (let i = 0; i < n; i += 1) {
    const u = i / (n - 1); const body = Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * u)), 0.8);
    const rx = (b.len / n) * (1.1 + r() * 0.7); const ry = Math.max(0.8, b.th * body * (0.8 + r() * 0.4));
    stamp(F, b.x + (u - 0.5) * b.len, b.y - ry * 0.3 + (r() - 0.5) * 0.6, rx, ry, b.y, r() * ry * 0.4);
  }
}

// Field -> tone map (-1 = empty, 0 = darkest .. tones-1 = brightest).
function shadeField(F, o) {
  const { W, H } = F; const N = o.tones;
  const tone = new Int8Array(W * H).fill(-1); const cover = new Uint8Array(W * H);
  const period = Math.round(W / o.edgeScale);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const i = y * W + x;
      if (F.h[i] > 0 && F.e[i] + (fbm(x / o.edgeScale, y / (o.edgeScale * 0.7), o.seed, 3, period) - 0.5) * o.rag > o.thr) cover[i] = 1;
    }
  }
  const len = Math.hypot(o.light[0], o.light[1], o.light[2]);
  const lx = o.light[0] / len; const ly = o.light[1] / len; const lz = o.light[2] / len;
  const mp = Math.round(W / 11);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const i = y * W + x;
      if (!cover[i]) continue;
      const bd = F.bd[i];
      let v = o.base + o.lobe * (F.nx[i] * lx + F.ny[i] * ly + F.nz[i] * lz);
      v += o.belly * Math.exp(-bd / o.bellyFall) * (1 + (fbm(x / 19, 0.5, o.seed + 5, 2, Math.round(W / 19)) - 0.5) * (o.bellyVar || 0)); // bellies glow, unevenly
      v -= o.crown * smooth(o.crown0, o.crown1, bd); // crowns fall into shade
      v += (fbm(x / 11, y / 5, o.seed + 77, 2, mp) - 0.5) * o.mottle;
      const below = y < H - 1 && cover[i + W]; const above = y > 0 && cover[i - W];
      const west = cover[y * W + ((x - 1 + W) % W)];
      if (!below) v += o.rimBelow; // the hot under-edge
      else if (!above || !west) v += o.rimAbove; // a thread of silver lining against the sky
      tone[i] = clamp(Math.floor(v * N + (bayer4(x, y) - 0.5) * o.dither), 0, N - 1);
    }
  }
  return tone;
}

// Tone map -> canvas. rampAt(y) returns an array of [r,g,b] for that row (lets colour vary with height).
function colorize(tone, W, H, rampAt) {
  const { c, ctx } = makeCanvas(W, H);
  const img = ctx.createImageData(W, H); const d = img.data;
  for (let y = 0; y < H; y += 1) {
    const ramp = rampAt(y);
    for (let x = 0; x < W; x += 1) {
      const t = tone[y * W + x];
      if (t < 0) continue;
      const i = (y * W + x) * 4; const col = ramp[t];
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
const rgbRamp = (hexes) => hexes.map(hex2rgb);
const blendRamps = (a, b, t) => a.map((hex, i) => hex2rgb(mix(hex, b[i], t)));

// Near layer: the broken remains of the storm. Heaped cumulus with flat, glowing bellies.
export function paintCloudsNear() {
  const W = LAYERS.cloudNear.tile; const H = CLOUD_H;
  const F = makeField(W, H); const r = rng(311);
  for (const c of [
    { x: 92, base: 50, w: 150, h: 44, skew: 0.08 }, { x: 345, base: 39, w: 112, h: 28, skew: -0.06 }, { x: 492, base: 57, w: 150, h: 38, skew: 0.1 },
    { x: 612, base: 31, w: 54, h: 13 }, { x: 236, base: 25, w: 46, h: 10 }, { x: 250, base: 64, w: 58, h: 12 }, { x: 420, base: 18, w: 36, h: 8 }
  ]) heap(F, r, c);
  const tone = shadeField(F, { seed: 41, thr: 0.9, rag: 1.2, edgeScale: 8, light: [0.55, 0.62, 0.56], base: 0.3, lobe: 0.34, belly: 0.32, bellyFall: 5, bellyVar: 0.9, crown: 0.24, crown0: 6, crown1: 30, mottle: 0.05, rimBelow: 0.06, rimAbove: 0.07, tones: 8, dither: 0.5 });
  const cool = rgbRamp(['#0c1630', '#11243f', '#183852', '#234f66', '#37707f', '#589696', '#8cc0b2', '#c4e8d2']);
  const warm = rgbRamp(['#2e1f4c', '#472b63', '#6d3c78', '#9b4d7e', '#cf6676', '#f08a66', '#ffb768', '#ffe09c']);
  return { W, H, cool: colorize(tone, W, H, () => cool), warm: colorize(tone, W, H, () => warm) };
}

// Far layer: long stratus bars stacking up toward the horizon (thinner and closer together with
// distance), plus a few delicate bars high up.
export function paintCloudsFar() {
  const W = LAYERS.cloudFar.tile; const H = CLOUD_H;
  const F = makeField(W, H); const r = rng(733);
  // [underside y, thickness, how many]: sparse fat lenses high up, thin crowded ones at the horizon
  for (const [y, th, count] of [[40, 4.6, 2], [52, 4.2, 2], [63, 3.6, 3], [73, 3.2, 3], [82, 2.8, 3], [90, 2.4, 4], [97, 2, 4], [103, 1.7, 5], [108, 1.4, 5]]) {
    for (let j = 0; j < count; j += 1) bar(F, r, { x: r() * W, y: Math.round(y + (r() - 0.5) * 5), len: lerp(40, 100, r()) * (0.6 + th / 8), th: th * (0.75 + r() * 0.5) });
  }
  for (let k = 0; k < 3; k += 1) bar(F, r, { x: r() * W, y: Math.round(12 + r() * 16), len: 36 + r() * 40, th: 1.7 });
  const tone = shadeField(F, { seed: 53, thr: 0.45, rag: 0.5, edgeScale: 8, light: [0.3, 0.75, 0.59], base: 0.46, lobe: 0.3, belly: 0.3, bellyFall: 2.2, bellyVar: 0.6, crown: 0.2, crown0: 1.5, crown1: 6, mottle: 0.05, rimBelow: 0.08, rimAbove: 0, tones: 5, dither: 0.4 });
  const coolHi = ['#1b4666', '#2b6680', '#458a96', '#6aaca8', '#9cd0bc']; const coolLo = ['#2a6074', '#3f8088', '#5ea09c', '#84bcae', '#b4dcc8'];
  const warmHi = ['#6a3a7c', '#a04e80', '#d86878', '#f8906a', '#ffc27c']; const warmLo = ['#a65478', '#e07466', '#ffa260', '#ffcf7c', '#fff0b4'];
  const mk = (hi, lo) => { const rows = []; for (let y = 0; y < H; y += 1) rows.push(blendRamps(hi, lo, smooth(44, 108, y))); return (y) => rows[y]; };
  return { W, H, cool: colorize(tone, W, H, mk(coolHi, coolLo)), warm: colorize(tone, W, H, mk(warmHi, warmLo)) };
}

// A cloud tile repeated across a non-drifting layer canvas of factor f (one ramp).
export function spreadClouds(layer, f, ramp, shift = 0) {
  const W = layerW(f); const { c, ctx } = makeCanvas(W, layer.H);
  for (let x = -shift; x < W; x += layer.W) ctx.drawImage(layer[ramp], x, 0);
  return c;
}
// For quality 'low': one static picture of a cloud layer with the cool -> warm change baked in.
export function bakeStaticClouds(layer, f, shift = 0) {
  const c = spreadClouds(layer, f, 'cool', shift); const warm = spreadClouds(layer, f, 'warm', shift);
  const W = c.width; const wctx = warm.getContext('2d');
  wctx.globalCompositeOperation = 'destination-in';
  const g = wctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.35, 'rgba(0,0,0,0.12)'); g.addColorStop(1, 'rgba(0,0,0,1)');
  wctx.fillStyle = g; wctx.fillRect(0, 0, W, layer.H);
  c.getContext('2d').drawImage(warm, 0, 0);
  return c;
}

// ------------------------------------------------------------------------------------ light
// Soft bloom around the hidden sun (SCREEN blend). White: tinted at runtime by the round state.
export function paintSunBloom() {
  const W = 300; const H = 150; const { c, ctx } = makeCanvas(W, H);
  glow(ctx, W / 2, H - 4, 150, '#ffffff', 0.34, { power: 2.2, squash: 0.62, op: 'source-over' });
  glow(ctx, W / 2, H - 4, 70, '#ffffff', 0.4, { power: 2, squash: 0.6, op: 'lighter' });
  return c;
}
export const BLOOM = { w: 300, h: 150 };

// Crepuscular rays fanning from the hidden sun. Two different fans are cross-faded at runtime.
export const RAYS = { w: 430, h: 132, sx: 300, sy: 130 }; // sun position inside the ray canvas
export function paintRays(seed) {
  const { w: W, h: H, sx, sy } = RAYS; const { c, ctx } = makeCanvas(W, H);
  const img = ctx.createImageData(W, H); const d = img.data;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const dx = x - sx; const dy = sy - y; const dist = Math.hypot(dx, dy);
      if (dy <= 0) continue;
      const ang = Math.atan2(dy, dx); // 0 = toward the east horizon, PI = toward the west
      const n = fbm(ang * 3.4, 0.3, seed, 2) * 0.8 + vnoise(ang * 11, 1.7, seed + 3) * 0.2;
      const beam = smooth(0.36, 0.7, n);
      const edge = smooth(0, 90, x) * smooth(0, 70, W - 1 - x); // never a visible canvas edge
      const fall = Math.exp(-dist / 210) * smooth(8, 60, dist) * smooth(0.04, 0.3, ang) * smooth(0.04, 0.34, Math.PI - ang);
      let a = beam * fall * edge * 0.4;
      a = Math.floor(a * 16 + bayer4(x, y)) / 16; // a little stepping keeps it on the pixel grid
      if (a <= 0) continue;
      const i = (y * W + x) * 4;
      d[i] = 255; d[i + 1] = 226; d[i + 2] = 178; d[i + 3] = Math.round(255 * clamp(a));
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Sheet lightning: the inside of a storm cloud lighting up. Additive, shown only in the west.
export function paintLightning() {
  const W = 150; const H = 70; const { c, ctx } = makeCanvas(W, H);
  const img = ctx.createImageData(W, H); const d = img.data;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const dx = (x - W / 2) / (W / 2); const dy = (y - H / 2) / (H / 2);
      const n = fbm(x / 22, y / 13, 811, 4);
      const a = clamp((1 - dx * dx - dy * dy) * 1.3) * smooth(0.36, 0.7, n);
      if (a <= 0.02) continue;
      const i = (y * W + x) * 4;
      d[i] = 190; d[i + 1] = 235; d[i + 2] = 255; d[i + 3] = Math.round(255 * clamp(a * 0.85));
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// ------------------------------------------------------------------------------------ haze + mist
// Vertical alpha profile, 2 px wide, stretched across the screen and tinted west -> east at runtime.
export function paintHazeBand(yTop, yFull, aMax) {
  const { c, ctx } = makeCanvas(2, VIEW_H);
  for (let y = 0; y < VIEW_H; y += 1) {
    const a = aMax * Math.pow(smooth(yTop, yFull, y), 1.3);
    if (a > 0.004) { ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(0, y, 2, 1); }
  }
  return c;
}
// Tileable drifting mist: soft horizontal wisps, white, tinted at runtime.
export const MIST = { w: 512, h: 56 };
export function paintMist(seed) {
  const { w: W, h: H } = MIST; const { c, ctx } = makeCanvas(W, H);
  const img = ctx.createImageData(W, H); const d = img.data;
  for (let y = 0; y < H; y += 1) {
    const env = Math.sin((Math.PI * (y + 0.5)) / H);
    for (let x = 0; x < W; x += 1) {
      const n = fbm(x / 64, y / 9, seed, 4, W / 64);
      let a = smooth(0.42, 0.8, n) * env * 0.9;
      a = Math.floor(a * 8 + bayer4(x, y)) / 8;
      if (a <= 0) continue;
      const i = (y * W + x) * 4;
      d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = Math.round(255 * clamp(a));
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
// Corner vignette (normal blend, in front of the play field, under the HUD).
export function paintVignette() {
  const W = VIEW_W; const H = VIEW_H; const { c, ctx } = makeCanvas(W, H);
  const img = ctx.createImageData(W, H); const d = img.data;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const dx = (x - W / 2 + 0.5) / (W / 2); const dy = (y - H / 2 + 0.5) / (H / 2);
      let a = smooth(0.62, 1.38, Math.hypot(dx * 0.92, dy * 0.8)) * 0.42;
      a = Math.floor(a * 24 + bayer4(x, y)) / 24;
      const i = (y * W + x) * 4;
      d[i] = 13; d[i + 1] = 10; d[i + 2] = 28; d[i + 3] = Math.round(255 * a);
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
// Red pressure at the edges of the frame when the curve goes exponential (additive, pulsing).
export function paintAlarmEdge() {
  const W = VIEW_W; const H = VIEW_H; const { c, ctx } = makeCanvas(W, H);
  const img = ctx.createImageData(W, H); const d = img.data;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const ex = Math.min(x, W - 1 - x) / (W / 2); const ey = Math.min(y, H - 1 - y) / (H / 2);
      const a = Math.pow(1 - smooth(0, 0.42, Math.min(ex, ey * 0.8)), 2) * 0.5;
      const i = (y * W + x) * 4;
      d[i] = 255; d[i + 1] = 60; d[i + 2] = 72; d[i + 3] = Math.round(255 * a);
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// ------------------------------------------------------------------------------------ sky life
// Banner plane: a little prop plane towing a joke. It flies WEST (right to left), so the banner
// trails to its right and reads normally. Returns a 2-frame strip (the banner ripples).
export function paintBannerPlane(text) {
  const tw = pixelTextWidth(text); const bw = tw + 9; const W = 22 + 14 + bw + 4; const H = 15;
  const { c, ctx } = makeCanvas(W * 2, H);
  for (let f = 0; f < 2; f += 1) {
    const ox = f * W;
    // plane (nose at the left), lit from the east (its tail side)
    px(ctx, ox + 3, 6, '#3d4259', 15, 3); px(ctx, ox + 2, 7, '#3d4259'); px(ctx, ox + 5, 5, '#565c72', 9, 1);
    px(ctx, ox + 16, 3, '#565c72', 3, 4); px(ctx, ox + 17, 2, '#7a8194', 2, 1); // tail fin
    px(ctx, ox + 7, 8, '#2a2d44', 7, 2); px(ctx, ox + 8, 4, '#2a2d44', 5, 1); // wings (far + near)
    px(ctx, ox + 5, 6, '#9fe8e0', 2, 1); // cockpit glint
    px(ctx, ox + 1, f ? 5 : 7, '#a8afbd', 1, f ? 5 : 1); px(ctx, ox + 18, 6, '#ffbf6b', 1, 1); // propeller blur, dawn glint
    px(ctx, ox + 10, 9, '#ff4d5a'); // belly beacon
    // tow line
    for (let i = 0; i < 14; i += 1) px(ctx, ox + 19 + i, 7 + Math.round(Math.sin((i / 13) * Math.PI) * 1.2), '#7a8194');
    // banner, column by column so it ripples
    const bx = ox + 33;
    for (let i = 0; i < bw; i += 1) {
      const wob = Math.round(Math.sin(i / 7 + f * Math.PI) * 1.1);
      px(ctx, bx + i, 2 + wob, '#e9dcc0', 1, 10);
      px(ctx, bx + i, 2 + wob, '#fff3d6', 1, 1); px(ctx, bx + i, 11 + wob, '#b9a590', 1, 1);
      if (i === 0 || i === bw - 1) px(ctx, bx + i, 2 + wob, '#8a7f78', 1, 10);
    }
    // lettering follows the same ripple
    const tmp = makeCanvas(tw + 1, 5);
    pixelText(tmp.ctx, text, 0, 0, '#28254c');
    for (let i = 0; i < tw; i += 1) {
      const wob = Math.round(Math.sin((i + 4) / 7 + f * Math.PI) * 1.1);
      ctx.drawImage(tmp.c, i, 0, 1, 5, bx + 4 + i, 5 + wob, 1, 5);
    }
    px(ctx, bx + bw, 4, '#e9dcc0', 2, 2); px(ctx, bx + bw, 9, '#e9dcc0', 3, 2); // swallow tails
  }
  return { canvas: c, fw: W, fh: H };
}
// A loose flock, 3 wing phases. Dark against the dawn.
export function paintBirds() {
  const W = 44; const H = 18; const { c, ctx } = makeCanvas(W * 3, H);
  const birds = [[4, 9], [11, 6], [13, 12], [20, 4], [22, 9], [29, 7], [31, 13], [38, 10], [17, 15]];
  for (let f = 0; f < 3; f += 1) {
    birds.forEach(([x, y], i) => {
      const ph = (f + i) % 3; const ox = f * W + x; const col = '#201c3c';
      if (ph === 0) { px(ctx, ox - 1, y - 1, col); px(ctx, ox, y, col); px(ctx, ox + 1, y - 1, col); } // wings up
      else if (ph === 1) { px(ctx, ox - 1, y, col, 3, 1); } // glide
      else { px(ctx, ox - 1, y + 1, col); px(ctx, ox, y, col); px(ctx, ox + 1, y + 1, col); } // wings down
    });
  }
  return { canvas: c, fw: W, fh: H };
}
// High jet catching the first sun: a bright bead with a short contrail. 2 frames (beacon on/off).
export function paintJet() {
  const W = 46; const H = 12; const { c, ctx } = makeCanvas(W * 2, H);
  for (let f = 0; f < 2; f += 1) {
    const ox = f * W;
    for (let i = 0; i < 40; i += 1) { // contrail rises slightly toward the head (left)
      const a = Math.pow(1 - i / 40, 1.6) * 0.8;
      if (hash2(i, 2, 61) < 0.12 + (i / 40) * 0.5) continue;
      ctx.globalAlpha = a; px(ctx, ox + 4 + i, 3 + Math.round(i * 0.14), i < 12 ? '#ffe0b0' : '#ff9c7a');
    }
    ctx.globalAlpha = 1;
    px(ctx, ox + 2, 3, '#fff6dc', 2, 1); px(ctx, ox + 1, 3, f ? '#ff4d5a' : '#fff6dc');
  }
  return { canvas: c, fw: W, fh: H };
}
// Particles: a slanted raindrop, and wind litter (surgical mask, leaf, receipt, another mask).
export function paintRainDrop() {
  const { c, ctx } = makeCanvas(2, 6);
  px(ctx, 1, 0, 'rgba(210,240,250,0.5)', 1, 3); px(ctx, 0, 3, 'rgba(210,240,250,0.95)', 1, 3);
  return c;
}
export function paintLitter() {
  const { c, ctx } = makeCanvas(24, 4);
  px(ctx, 1, 1, '#8fc9d8', 4, 2); px(ctx, 0, 1, '#d9eef2'); px(ctx, 5, 2, '#d9eef2'); px(ctx, 2, 1, '#b9e2ea', 2, 1); // mask, face up
  px(ctx, 7, 1, '#a8552a', 2, 2); px(ctx, 9, 2, '#743214'); // leaf
  px(ctx, 13, 0, '#cfc6b4', 2, 4); px(ctx, 13, 1, '#8a7f78', 2, 1); // receipt
  px(ctx, 19, 1, '#7fb6c8', 3, 2); px(ctx, 18, 2, '#d9eef2'); px(ctx, 22, 1, '#d9eef2'); // mask, folded
  return c;
}

// ------------------------------------------------------------------------------------ bank + mount
// Paint everything once. `text` = the accessor from text.js. Returns canvases keyed by name
// (the stage caches this per game).
export function paintSkyBank(text) {
  return {
    grad: paintSkyGradient(), stars: paintStars(), cloudFar: paintCloudsFar(), cloudNear: paintCloudsNear(),
    bloom: paintSunBloom(), rays: [paintRays(7), paintRays(29)], lightning: paintLightning(),
    haze1: paintHazeBand(76, 112, 0.5), haze2: paintHazeBand(86, 114, 0.3), mist: paintMist(15),
    vignette: paintVignette(), alarm: paintAlarmEdge(),
    banners: text.skyBanners(6).map((line) => paintBannerPlane(line)), birds: paintBirds(), jet: paintJet(),
    rain: paintRainDrop(), litter: paintLitter()
  };
}

const ADD = Phaser.BlendModes.ADD; const SCREEN = Phaser.BlendModes.SCREEN;
const tex = (scene, key, canvas) => { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas); return key; };
function strip(scene, key, sheet) {
  if (!scene.textures.exists(key)) {
    const t = scene.textures.addCanvas(key, sheet.canvas);
    for (let i = 0; i * sheet.fw < sheet.canvas.width; i += 1) t.add(i, 0, i * sheet.fw, 0, sheet.fw, sheet.fh);
  }
  return key;
}
const lerpInt = (a, b, t) => {
  const r = ((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = ((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = (a & 255) + (((b & 255) - (a & 255)) * t);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
};
// horizon colour LUT (west -> east) as ints, so per-frame tinting allocates nothing
const HORIZON = []; for (let i = 0; i <= 32; i += 1) HORIZON.push(hexInt(horizonAt(i / 32)));
const horizonInt = (t) => { const f = clamp(t) * 32; const i = Math.min(31, Math.floor(f)); return lerpInt(HORIZON[i], HORIZON[i + 1], f - i); };

// Mount the sky + atmosphere on a scene. `bank` from paintSkyBank. Returns { update, destroy, animated }.
export function mountSky(scene, bank, quality) {
  const high = quality !== 'low';
  const objs = []; const add = (o) => { objs.push(o); return o; };
  const img = (key, depth, f = 0) => add(scene.add.image(0, 0, key).setOrigin(0).setScale(PX).setScrollFactor(f, 0).setDepth(depth));
  let animated = 0;

  // -- gradient, stars, moon
  img(tex(scene, `${K}grad`, bank.grad), LAYERS.sky.depth, LAYERS.sky.f);
  const starsA = img(tex(scene, `${K}starsA`, bank.stars.steady), LAYERS.stars.depth, LAYERS.stars.f);
  const starsB = img(tex(scene, `${K}starsB`, bank.stars.twinkle), LAYERS.stars.depth + 0.1, LAYERS.stars.f);
  animated += 1;

  // -- sun bloom (high): follows the gradient's hot spot
  let bloom = null;
  if (high) {
    bloom = add(scene.add.image(SUN.x * PX, (SUN.y + 4) * PX, tex(scene, `${K}bloom`, bank.bloom)).setOrigin(0.5, 1).setScale(PX)
      .setScrollFactor(LAYERS.sky.f, 0).setDepth(LAYERS.sky.depth + 3).setBlendMode(SCREEN));
    animated += 1;
  }

  // -- clouds. High: two drifting, wrapping tiles per ramp, warm cross-faded over cool across the
  //    screen. Low: one static picture per layer.
  //    The far bars do not drift (too distant to see it): one cool + one warm picture, the warm
  //    one faded in by camera position.
  const cloudLayers = []; let farWarm = null;
  const FAR = LAYERS.cloudFar; const NEAR = LAYERS.cloudNear; const farW = layerW(FAR.f);
  if (high) {
    if (!scene.textures.exists(`${K}cloudFar:cool`)) {
      scene.textures.addCanvas(`${K}cloudFar:cool`, spreadClouds(bank.cloudFar, FAR.f, 'cool', 130));
      scene.textures.addCanvas(`${K}cloudFar:warm`, spreadClouds(bank.cloudFar, FAR.f, 'warm', 130));
    }
    img(`${K}cloudFar:cool`, FAR.depth, FAR.f);
    farWarm = img(`${K}cloudFar:warm`, FAR.depth + 0.1, FAR.f);
    const cool = [0, 1].map(() => img(tex(scene, `${K}cloudNear:cool`, bank.cloudNear.cool), NEAR.depth));
    const warm = [0, 1].map(() => img(tex(scene, `${K}cloudNear:warm`, bank.cloudNear.warm), NEAR.depth + 0.1));
    cloudLayers.push({ L: NEAR, W: bank.cloudNear.W, H: bank.cloudNear.H, cool, warm, phase: 40 });
    animated += 5;
  } else {
    for (const id of ['cloudFar', 'cloudNear']) {
      const key = `${K}${id}:static`;
      if (!scene.textures.exists(key)) scene.textures.addCanvas(key, bakeStaticClouds(bank[id], LAYERS[id].f, id === 'cloudFar' ? 130 : 40));
      img(key, LAYERS[id].depth, LAYERS[id].f);
    }
  }

  // -- sheet lightning inside the storm (high, west only)
  let lightning = null;
  if (high) {
    lightning = add(scene.add.image(0, 0, tex(scene, `${K}lightning`, bank.lightning)).setOrigin(0.5).setScale(PX)
      .setScrollFactor(0).setDepth(LAYERS.cloudNear.depth + 0.5).setBlendMode(ADD).setAlpha(0));
    animated += 1;
  }

  // -- sky life: jet (behind the clouds), banner plane + birds (in front of them)
  const jet = add(scene.add.image(0, 0, strip(scene, `${K}jet`, bank.jet), 0).setOrigin(0).setScale(PX).setScrollFactor(0).setDepth(LAYERS.stars.depth + 0.5));
  const birds = add(scene.add.image(0, 0, strip(scene, `${K}birds`, bank.birds), 0).setOrigin(0).setScale(PX).setScrollFactor(0).setDepth(LAYERS.cloudNear.depth + 2));
  const bannerKeys = bank.banners.map((b, i) => strip(scene, `${K}banner${i}`, b));
  const banner = bannerKeys.length
    ? add(scene.add.image(0, 0, bannerKeys[0], 0).setOrigin(0).setScale(PX).setScrollFactor(0).setDepth(LAYERS.cloudNear.depth + 1.5))
    : null;
  animated += banner ? 3 : 2;

  // -- depth haze: a tinted band in front of the far skyline and one in front of the mid blocks
  const band = (key, canvas, depth) => add(scene.add.image(0, 0, tex(scene, key, canvas)).setOrigin(0).setScale((VIEW_W * PX) / 2, PX).setScrollFactor(0).setDepth(depth));
  const haze1 = band(`${K}haze1`, bank.haze1, LAYERS.far.depth + 4);
  const haze2 = band(`${K}haze2`, bank.haze2, LAYERS.mid.depth + 4);

  // -- god rays (high): two fans breathing in antiphase, in front of the mid blocks
  const rays = [];
  if (high) {
    bank.rays.forEach((canvas, i) => {
      rays.push(add(scene.add.image((SUN.x - RAYS.sx) * PX, (SUN.y - RAYS.sy) * PX, tex(scene, `${K}rays${i}`, canvas)).setOrigin(0).setScale(PX)
        .setScrollFactor(LAYERS.sky.f, 0).setDepth(LAYERS.mid.depth + 2).setBlendMode(SCREEN)));
    });
    animated += 2;
  }

  // -- drifting mist between the mid blocks and the rear row (high)
  const mist = [];
  if (high) {
    for (let i = 0; i < 2; i += 1) mist.push(add(scene.add.image(0, 66 * PX, tex(scene, `${K}mist`, bank.mist)).setOrigin(0).setScale(PX).setScrollFactor(0).setDepth(LAYERS.mid.depth + 5)));
    animated += 2;
  }

  // -- in front of the play field: vignette, alarm pressure, rain (high only)
  let alarmEdge = null; let rain = null; let litter = null;
  if (high) {
    add(scene.add.image(0, 0, tex(scene, `${K}vignette`, bank.vignette)).setOrigin(0).setScale(PX).setScrollFactor(0).setDepth(1790));
    alarmEdge = add(scene.add.image(0, 0, tex(scene, `${K}alarm`, bank.alarm)).setOrigin(0).setScale(PX).setScrollFactor(0).setDepth(1785).setBlendMode(ADD).setAlpha(0));
    animated += 1;
    rain = add(scene.add.particles(0, 0, tex(scene, `${K}rain`, bank.rain), {
      x: { min: -40, max: VIEW_W * PX + 160 }, y: -20, lifespan: { min: 560, max: 720 },
      speedX: { min: -190, max: -140 }, speedY: { min: 800, max: 960 }, scale: PX,
      alpha: { min: 0.16, max: 0.42 }, frequency: 40, quantity: 1, maxAliveParticles: 90
    }).setScrollFactor(0).setDepth(1750));
    const lk = `${K}litter`;
    if (!scene.textures.exists(lk)) { const t = scene.textures.addCanvas(lk, bank.litter); for (let i = 0; i < 4; i += 1) t.add(i, 0, i * 6, 0, 6, 4); }
    litter = add(scene.add.particles(0, 0, lk, {
      frame: [0, 1, 2, 3, 0], lifespan: { min: 5200, max: 7600 }, speedX: { min: -230, max: -130 }, speedY: { min: -9, max: 9 },
      scale: PX, alpha: { start: 0.85, end: 0.6 }, emitting: false, maxAliveParticles: 12
    }).setDepth(1)); // a ground decal: under every fighter
  }

  // ---- runtime state
  let driftNear = 0; let driftMist = 0;
  let alarm = 0; let tense = 0; let litterClock = 0; let rainOn = true;
  const fly = { jet: { x: 340, y: 30, wait: 6 }, birds: { x: -60, y: 46, wait: 3, frame: 0, clock: 0 }, banner: { x: 400, wait: 9, idx: 0, clock: 0 } };

  function placeClouds(layer, off, warmL, warmR) {
    const { W, H, cool, warm } = layer;
    const k = Math.floor(off / W);
    for (let j = 0; j < 2; j += 1) {
      const sx = (k + j) * W - off; // screen art x of this tile's left edge
      const v0 = Math.max(0, Math.floor(-sx)); const v1 = Math.min(W, Math.ceil(VIEW_W - sx));
      const on = v1 > v0;
      cool[j].setVisible(on); warm[j].setVisible(on);
      if (!on) continue;
      const X = Math.round(sx * PX);
      cool[j].x = X; warm[j].x = X;
      warm[j].setCrop(v0, 0, v1 - v0, H);
      const aL = clamp(warmL + (warmR - warmL) * ((sx + v0) / VIEW_W));
      const aR = clamp(warmL + (warmR - warmL) * ((sx + v1) / VIEW_W));
      warm[j].setAlpha(aL, aR, aL, aR);
    }
  }

  function update(time, delta, cam, state) {
    const dt = Math.min(100, delta) / 1000;
    const scroll = cam.scrollX / PX; const t = clamp(scroll / TRAVEL);
    const curve = state && Number.isFinite(state.curve) ? state.curve : 50;
    const k = 1 - Math.exp(-dt * 1.6); // ease toward the round state: the weather never snaps
    alarm += (smooth(62, 96, curve) - alarm) * k;
    tense += (smooth(30, 85, curve) - tense) * k;
    const wind = 1 + tense * 1.8;

    // stars fade toward the dawn; the brighter set twinkles
    const starA = 1 - 0.6 * smooth(0.3, 1, t);
    starsA.alpha = 0.55 + 0.45 * starA; // the moon lives on this canvas: never fade it out
    starsB.alpha = starA * (0.55 + 0.45 * Math.sin(time * 0.0031)) * (0.8 + 0.2 * Math.sin(time * 0.0113 + 1.3));

    if (bloom) {
      bloom.alpha = (0.72 + 0.1 * Math.sin(time * 0.0009)) * (0.85 + 0.15 * alarm);
      bloom.setTint(lerpInt(0xffd9a0, 0xff6a4a, alarm * 0.8));
    }

    // clouds: warm share rises toward the east edge of the screen and toward the east end of the street
    const warmL = 0.9 * smooth(0.12, 1, t); const warmR = clamp(0.14 + smooth(0, 0.8, t));
    driftNear += dt * NEAR.drift * wind;
    for (const layer of cloudLayers) placeClouds(layer, scroll * layer.L.f + layer.phase + driftNear, warmL, warmR);
    if (farWarm) { // linear in screen x, extended to the corners of the (slightly wider) canvas
      const slope = (warmR - warmL) / VIEW_W; const x0 = scroll * FAR.f;
      const aL = clamp(warmL - slope * x0); const aR = clamp(warmL + slope * (farW - x0));
      farWarm.setAlpha(aL, aR, aL, aR);
    }

    if (lightning) {
      const west = 1 - smooth(0.2, 0.7, t);
      const a = lightningAt(time) * west * (0.45 + 0.55 * tense);
      lightning.alpha = a;
      if (a > 0) { lightning.x = Math.round((70 - scroll * 0.11 + lightningSpot(time, 31) * 120) * PX); lightning.y = Math.round((34 + lightningSpot(time, 47) * 14) * PX); }
    }

    // jet: slow, high, east to west
    fly.jet.wait -= dt;
    if (fly.jet.wait <= 0) {
      fly.jet.x -= dt * 7; fly.jet.y += dt * 0.25;
      if (fly.jet.x < -50) { fly.jet.x = 330; fly.jet.y = 26 + hash2(Math.floor(time), 3, 4) * 12; fly.jet.wait = 22 + hash2(Math.floor(time), 5, 6) * 30; }
    }
    jet.setPosition(Math.round(fly.jet.x * PX), Math.round(fly.jet.y * PX)).setFrame((time % 1400) < 160 ? 1 : 0).setVisible(fly.jet.wait <= 0);
    jet.alpha = 0.5 + 0.5 * smooth(0.1, 0.9, t);

    // birds: west to east, a lazy sine path; they flush more often when the street is tense
    const B = fly.birds; B.wait -= dt * (1 + tense);
    if (B.wait <= 0) {
      B.x += dt * 24; B.clock += dt * 7;
      if (B.x > 340) { B.x = -50; B.y = 38 + hash2(Math.floor(time), 9, 2) * 22; B.wait = 14 + hash2(Math.floor(time), 1, 8) * 20; }
    }
    birds.setPosition(Math.round(B.x * PX), Math.round((B.y + Math.sin(B.x * 0.045) * 3) * PX)).setFrame(Math.floor(B.clock) % 3).setVisible(B.wait <= 0);

    // banner plane: one joke per pass, cycling through T.skyBanners() (billboard lines)
    if (banner) {
      const P = fly.banner; P.wait -= dt;
      if (P.wait <= 0) {
        P.x -= dt * 15; P.clock += dt * 3;
        if (P.x < -bank.banners[P.idx].fw - 10) { P.x = 330; P.wait = 26; P.idx = (P.idx + 1) % bannerKeys.length; banner.setTexture(bannerKeys[P.idx], 0); }
      }
      banner.setPosition(Math.round(P.x * PX), Math.round((27 + Math.sin(P.x * 0.03) * 1.5) * PX)).setFrame(Math.floor(P.clock) % 2).setVisible(P.wait <= 0);
    }

    // haze bands take the horizon colour under each edge of the screen
    const cL = horizonInt(tOf(scroll * LAYERS.far.f, LAYERS.far.f)); const cR = horizonInt(tOf(scroll * LAYERS.far.f + VIEW_W, LAYERS.far.f));
    const mL = horizonInt(tOf(scroll * LAYERS.mid.f, LAYERS.mid.f)); const mR = horizonInt(tOf(scroll * LAYERS.mid.f + VIEW_W, LAYERS.mid.f));
    haze1.setTint(cL, cR, cL, cR); haze2.setTint(mL, mR, mL, mR);
    haze2.alpha = 0.85 + 0.15 * tense;

    if (rays.length) {
      const breathe = 0.5 + 0.5 * Math.sin(time * 0.00042);
      const east = 0.35 + 0.65 * smooth(0.1, 0.9, t);
      rays[0].alpha = (0.35 + 0.65 * breathe) * east; rays[1].alpha = (1 - 0.65 * breathe) * east;
      const tint = lerpInt(0xffffff, 0xff8a7a, alarm * 0.7);
      rays[0].setTint(tint); rays[1].setTint(tint);
    }

    if (mist.length) {
      driftMist += dt * 3.2 * wind;
      const off = scroll * 0.46 + driftMist; const kk = Math.floor(off / MIST.w);
      for (let j = 0; j < 2; j += 1) {
        mist[j].x = Math.round(((kk + j) * MIST.w - off) * PX);
        mist[j].setTint(mL, mR, mL, mR);
        mist[j].alpha = 0.26 + 0.1 * Math.sin(time * 0.0006 + j);
      }
    }

    if (alarmEdge) alarmEdge.alpha = alarm * (0.35 + 0.3 * Math.pow(Math.max(0, Math.sin(time * 0.0052)), 2));

    if (rain) {
      // drizzle hangs over the west end; a spiking curve drags the weather back across the street
      const amount = clamp((1 - smooth(0.22, 0.72, t)) * (0.5 + 0.5 * tense) + alarm * 0.55);
      if (amount < 0.04) { if (rainOn) { rain.stop(); rainOn = false; } } else {
        if (!rainOn) { rain.start(); rainOn = true; }
        rain.frequency = lerp(110, 14, amount);
      }
    }
    if (litter) {
      litterClock -= dt * wind;
      if (litterClock <= 0) {
        litterClock = 1.1 + hash2(Math.floor(time), 4, 4) * 2.4;
        litter.emitParticleAt(cam.scrollX + VIEW_W * PX + 30, 432 + hash2(Math.floor(time), 7, 1) * 96, 1);
      }
    }
  }

  return {
    update,
    animated,
    destroy() { for (const o of objs) o.destroy(); objs.length = 0; }
  };
}

// lightning timing lives here (not in lighting.js) because position and brightness must agree
function lightningAt(time) {
  const slot = Math.floor(time / 6500); const start = hash2(slot, 1, 17) * 5200; const dt = (time % 6500) - start;
  if (dt < 0 || dt > 560 || hash2(slot, 2, 23) < 0.3) return 0;
  return dt < 80 ? 0.9 : dt < 150 ? 0.12 : dt < 230 ? 0.7 : Math.max(0, 0.45 - (dt - 230) / 700);
}
const lightningSpot = (time, salt) => hash2(Math.floor(time / 6500), 3, salt);


// Small shared helpers for stage painters: seeded randomness, tileable noise, ordered dither,
// pixel-buffer access. Shared, read-only for the four painting packages.
import { makeCanvas } from '../pixel.js';
import { clamp, lerp, smooth } from './palette.js';

export { clamp, lerp, smooth, makeCanvas };

// Deterministic PRNG (mulberry32). Always seed it: the street must be identical on every load.
export function rng(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
export const irange = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));

// Integer lattice hash -> 0..1
export function hash2(x, y, seed = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Value noise 0..1. `px` > 0 makes it tile every `px` lattice cells along x.
export function vnoise(x, y, seed = 0, px = 0) {
  const xi = Math.floor(x); const yi = Math.floor(y);
  const fx = x - xi; const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx); const sy = fy * fy * (3 - 2 * fy);
  let x0 = xi; let x1 = xi + 1;
  if (px) { x0 = ((x0 % px) + px) % px; x1 = ((x1 % px) + px) % px; }
  const a = hash2(x0, yi, seed); const b = hash2(x1, yi, seed);
  const c = hash2(x0, yi + 1, seed); const d = hash2(x1, yi + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
export function fbm(x, y, seed = 0, oct = 4, px = 0) {
  let amp = 0.5; let sum = 0; let norm = 0;
  for (let o = 0; o < oct; o += 1) {
    sum += amp * vnoise(x, y, seed + o * 131, px);
    norm += amp; x *= 2; y *= 2; px *= 2; amp *= 0.5;
  }
  return sum / norm;
}

// Ordered dither thresholds in (0,1): the pixel-art way to blend two tones.
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer4 = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const B8 = new Uint8Array(64);
for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) B8[y * 8 + x] = 4 * B4[(y >> 1) * 4 + (x >> 1)] + [0, 2, 3, 1][(y & 1) * 2 + (x & 1)];
export const bayer8 = (x, y) => (B8[(y & 7) * 8 + (x & 7)] + 0.5) / 64;

// Fill a rect with two colours mixed by an ordered-dither amount (0 = all a, 1 = all b).
export function ditherRect(ctx, x, y, w, h, a, b, amount) {
  ctx.fillStyle = a; ctx.fillRect(x, y, w, h);
  if (amount <= 0) return;
  ctx.fillStyle = b;
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) if (bayer4(x + i, y + j) < amount) ctx.fillRect(x + i, y + j, 1, 1);
}
// Vertical dithered gradient through a list of colours (top -> bottom), `spread` = dither softness.
export function ditherVGradient(ctx, x, y, w, h, colors, spread = 1) {
  const n = colors.length;
  for (let j = 0; j < h; j += 1) {
    const f = (j / Math.max(1, h - 1)) * (n - 1);
    for (let i = 0; i < w; i += 1) {
      const k = clamp(Math.floor(f + (bayer4(x + i, y + j) - 0.5) * spread + 0.5), 0, n - 1);
      ctx.fillStyle = colors[k]; ctx.fillRect(x + i, y + j, 1, 1);
    }
  }
}

// Run fn(data, w, h) on a canvas' RGBA bytes and write the result back.
export function withPixels(ctx, w, h, fn) {
  const img = ctx.getImageData(0, 0, w, h);
  fn(img.data, w, h);
  ctx.putImageData(img, 0, 0);
}
// Bounding box of non-transparent pixels, or null if the canvas is empty.
export function contentBox(canvas) {
  const w = canvas.width; const h = canvas.height;
  const d = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w; let y0 = h; let x1 = -1; let y1 = -1;
  for (let y = 0; y < h; y += 1) {
    const row = y * w * 4;
    for (let x = 0; x < w; x += 1) {
      if (d[row + x * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
export function cropCanvas(canvas, box) {
  const { c, ctx } = makeCanvas(box.w, box.h);
  ctx.drawImage(canvas, -box.x, -box.y);
  return c;
}

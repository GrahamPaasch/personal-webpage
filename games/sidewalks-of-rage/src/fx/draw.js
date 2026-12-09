// Crisp rasterisers for the effect art. Everything is integer art pixels with hard edges: canvas paths would
// anti-alias, so lines, polygons and ellipses are plotted by hand. Builds on the toolkit in src/art/pixel.js.
import { makeCanvas, px, blob, thick, outline, pixelText, pixelTextWidth } from '../art/pixel.js';

export { makeCanvas, px, blob, thick, outline, pixelText, pixelTextWidth };

// Palette anchors (client-contracts.md) plus the effect-only colours.
export const C = {
  ink: '#14101c', paper: '#f4e9c9', text: '#fff6dc', gold: '#ffd23f', goldDark: '#c8861a', goldLight: '#fff2a8',
  danger: '#ff4d5a', dangerDark: '#a81c36', white: '#ffffff', cream: '#d6cdb0',
  guard: '#8fb4ff', guardDark: '#3f63c8', guardLight: '#dbe8ff', ice: '#b8dcff', iceDark: '#5f93d8', iceLight: '#eef7ff',
  chip: '#5dff8a', chipDark: '#1c8a46', chipDeep: '#0f4a2c', chipLight: '#d4ffe0',
  dust: '#d9cfc0', dustDark: '#9c9082', dustLight: '#f3ece0',
  sun: '#ffe27a', sunDark: '#e8a93a', sand: '#f1d9a0',
  fauci: { main: '#2ec4c6', dark: '#156e7a', light: '#a8f0ea' },
  rogan: { main: '#f0842c', dark: '#9c4a12', light: '#ffc27a' }
};
export const HEX = (s) => parseInt(s.slice(1), 16);
export const TEAM_HEX = {
  fauci: { main: 0x2ec4c6, dark: 0x156e7a, light: 0xa8f0ea },
  rogan: { main: 0xf0842c, dark: 0x9c4a12, light: 0xffc27a }
};
export const OTHER = { fauci: 'rogan', rogan: 'fauci' };

// 1 px line (Bresenham).
export function line(ctx, x0, y0, x1, y1, color) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  ctx.fillStyle = color;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

// Filled polygon (flat [x0, y0, x1, y1, ...], pixel-centre sampling, even-odd).
export function poly(ctx, pts, color) {
  ctx.fillStyle = color;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (let i = 1; i < pts.length; i += 2) { y0 = Math.min(y0, pts[i]); y1 = Math.max(y1, pts[i]); }
  const n = pts.length / 2;
  const xs = [];
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y += 1) {
    const sy = y + 0.5;
    xs.length = 0;
    for (let i = 0; i < n; i += 1) {
      const ax = pts[i * 2]; const ay = pts[i * 2 + 1];
      const bx = pts[((i + 1) % n) * 2]; const by = pts[((i + 1) % n) * 2 + 1];
      if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.ceil(xs[k] - 0.5);
      const b = Math.ceil(xs[k + 1] - 0.5) - 1;
      if (b >= a) ctx.fillRect(a, y, b - a + 1, 1);
    }
  }
}

// Ellipse outline `t` px thick, optionally only where keep(angle 0..1, turn fraction) is true.
export function ring(ctx, cx, cy, rx, ry, color, t = 1, keep = null) {
  ctx.fillStyle = color;
  const half = (r, ryy, j) => (Math.abs(j) > ryy ? -1 : Math.round(r * Math.sqrt(Math.max(0, 1 - (j * j) / ((ryy + 0.5) * (ryy + 0.5))))));
  for (let j = -ry; j <= ry; j += 1) {
    const wo = half(rx, ry, j);
    const wi = rx - t >= 0 && ry - t >= 0 ? half(rx - t, ry - t, j) : -1;
    for (let x = wi < 0 ? -wo : wi + 1; x <= wo; x += 1) {
      for (const s of (wi < 0 ? [1] : [-1, 1])) {
        const xx = x * s;
        if (keep) { let a = Math.atan2(j / Math.max(1, ry), xx / Math.max(1, rx)) / (Math.PI * 2); if (a < 0) a += 1; if (!keep(a)) continue; }
        ctx.fillRect(cx + xx, cy + j, 1, 1);
      }
    }
  }
}

// n-pointed star / comic burst polygon points. jit = 0..1 radius wobble (seeded) for a hand-drawn edge.
export function burstPts(cx, cy, n, rox, roy, rix, riy, rot = 0, jit = 0, seed = 1) {
  const pts = [];
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < n * 2; i += 1) {
    const a = rot + (i / (n * 2)) * Math.PI * 2;
    const out = i % 2 === 0;
    const k = 1 + (jit ? (rnd() - 0.5) * 2 * jit * (out ? 1 : 0.5) : 0);
    pts.push(cx + Math.cos(a) * (out ? rox : rix) * k, cy + Math.sin(a) * (out ? roy : riy) * k);
  }
  return pts;
}
export function star(ctx, cx, cy, n, ro, ri, rot, color) { poly(ctx, burstPts(cx, cy, n, ro, ro, ri, ri, rot), color); }

// Diamond (rhombus) with integer half-sizes: row spans, so thin ones stay symmetrical.
export function diamond(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  for (let j = -ry; j <= ry; j += 1) {
    const w = Math.round(rx * (1 - Math.abs(j) / (ry + 0.5)));
    ctx.fillRect(cx - w, cy + j, w * 2 + 1, 1);
  }
}
export function diamondRing(ctx, cx, cy, rx, ry, color, t = 1) {
  ctx.fillStyle = color;
  for (let j = -ry; j <= ry; j += 1) {
    const w = Math.round(rx * (1 - Math.abs(j) / (ry + 0.5)));
    const inner = Math.abs(j) > ry - t ? -1 : Math.round((rx - t) * (1 - Math.abs(j) / (ry - t + 0.5))) - 1;
    if (inner < 0) ctx.fillRect(cx - w, cy + j, w * 2 + 1, 1);
    else { ctx.fillRect(cx - w, cy + j, w - inner, 1); ctx.fillRect(cx + inner + 1, cy + j, w - inner, 1); }
  }
}

// Plus / four-point twinkle: arms of length r, 1 px wide, brighter core pixel.
export function twinkle(ctx, cx, cy, r, color, core = null) {
  ctx.fillStyle = color;
  ctx.fillRect(cx - r, cy, r * 2 + 1, 1);
  ctx.fillRect(cx, cy - r, 1, r * 2 + 1);
  if (core) { ctx.fillStyle = core; ctx.fillRect(cx, cy, 1, 1); }
}

// Radial strokes from radius r0 to r1 (n of them), 1 px or w px wide.
export function rays(ctx, cx, cy, n, r0, r1, rot, color, w = 1, sy = 1) {
  for (let i = 0; i < n; i += 1) {
    const a = rot + (i / n) * Math.PI * 2;
    const x0 = cx + Math.cos(a) * r0; const y0 = cy + Math.sin(a) * r0 * sy;
    const x1 = cx + Math.cos(a) * r1; const y1 = cy + Math.sin(a) * r1 * sy;
    if (w <= 1) line(ctx, x0, y0, x1, y1, color); else thick(ctx, x0, y0, x1, y1, w, color);
  }
}

// Erase (punch transparent holes).
export function erase(ctx, x, y, w = 1, h = 1) { ctx.clearRect(Math.round(x), Math.round(y), w, h); }
export function eraseDisc(ctx, cx, cy, rx, ry) {
  for (let j = -ry; j <= ry; j += 1) {
    const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / ((ry + 0.5) * (ry + 0.5)))));
    ctx.clearRect(cx - span, cy + j, span * 2 + 1, 1);
  }
}

// Rows of '.'-and-letters ASCII art: each letter is looked up in `pal`. Handy for small hand-pixelled icons.
export function stamp(ctx, x, y, rows, pal) {
  for (let j = 0; j < rows.length; j += 1) {
    const row = rows[j];
    for (let i = 0; i < row.length; i += 1) {
      const c = pal[row[i]];
      if (c) { ctx.fillStyle = c; ctx.fillRect(x + i, y + j, 1, 1); }
    }
  }
}

// Recolour every opaque pixel (used for white "flash" variants and silhouettes).
export function fillOpaque(ctx, w, h, color) {
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
}

// Deterministic little RNG for painters (art must not change between reloads).
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

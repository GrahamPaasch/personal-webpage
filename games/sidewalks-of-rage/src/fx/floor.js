// Marks on the street (telegraph rings, lanes, spirals, sunny circles), re-plotted every frame into one Graphics
// object as ART-pixel rectangles, so they sit on the same 3x grid as the pixel art but can shrink, fill and
// rotate freely without a texture per radius. All inputs are world px; everything is snapped to the art grid.
import { PIXEL } from '../shared/tuning.js';

const P = PIXEL;
const TAU = Math.PI * 2;
const N_TAB = 720;
const COS = new Float32Array(N_TAB + 1);
const SIN = new Float32Array(N_TAB + 1);
for (let i = 0; i <= N_TAB; i += 1) { COS[i] = Math.cos((i / N_TAB) * TAU); SIN[i] = Math.sin((i / N_TAB) * TAU); }
const snap = (v) => Math.round(v / P);

export default class Floor {
  constructor(scene, depth) {
    this.g = scene.add.graphics().setDepth(depth);
    this.used = false;
  }

  begin() { if (this.used) { this.g.clear(); this.used = false; } }
  ink(color, alpha = 1) { this.g.fillStyle(color, alpha); this.used = true; return this; }
  destroy() { this.g.destroy(); }

  // one art-pixel block at art coords
  dot(ax, ay, w = 1, h = 1) { this.g.fillRect(ax * P, ay * P, w * P, h * P); }
  rect(x, y, w, h) { this.g.fillRect(snap(x) * P, snap(y) * P, Math.max(1, snap(w)) * P, Math.max(1, snap(h)) * P); }

  // filled ellipse (row spans). f0..f1 (0..1) keeps only that slice of rows, bottom-up: a "filling" telegraph.
  disc(cx, cy, rx, ry, f0 = 0, f1 = 1) {
    const ax = snap(cx); const ay = snap(cy); const arx = Math.max(1, snap(rx)); const ary = Math.max(1, snap(ry));
    const jLo = Math.round(ary - 2 * ary * f1);
    const jHi = Math.round(ary - 2 * ary * f0);
    for (let j = Math.max(-ary, jLo); j <= Math.min(ary, jHi); j += 1) {
      const w = Math.round(arx * Math.sqrt(Math.max(0, 1 - (j * j) / ((ary + 0.5) * (ary + 0.5)))));
      this.g.fillRect((ax - w) * P, (ay + j) * P, (w * 2 + 1) * P, P);
    }
  }

  // ellipse outline t art px thick (row spans: 2 rects per row)
  ring(cx, cy, rx, ry, t = 1) {
    const ax = snap(cx); const ay = snap(cy); const arx = Math.max(1, snap(rx)); const ary = Math.max(1, snap(ry));
    const irx = arx - t; const iry = ary - t;
    for (let j = -ary; j <= ary; j += 1) {
      const wo = Math.round(arx * Math.sqrt(Math.max(0, 1 - (j * j) / ((ary + 0.5) * (ary + 0.5)))));
      if (irx < 1 || iry < 1 || Math.abs(j) > iry) { this.g.fillRect((ax - wo) * P, (ay + j) * P, (wo * 2 + 1) * P, P); continue; }
      const wi = Math.round(irx * Math.sqrt(Math.max(0, 1 - (j * j) / ((iry + 0.5) * (iry + 0.5)))));
      const n = wo - wi;
      if (n <= 0) continue;
      this.g.fillRect((ax - wo) * P, (ay + j) * P, n * P, P);
      this.g.fillRect((ax + wi + 1) * P, (ay + j) * P, n * P, P);
    }
  }

  // dashed ellipse: `dashes` dashes around, each `duty` (0..1) of its slot, rotated by phase (turns). a0..a1 = arc (turns).
  dashes(cx, cy, rx, ry, dashes, duty = 0.5, phase = 0, t = 1, a0 = 0, a1 = 1) {
    const ax = snap(cx); const ay = snap(cy); const arx = snap(rx); const ary = snap(ry);
    const n = Math.max(24, Math.min(N_TAB, Math.ceil(Math.max(arx, ary) * 6.4)));
    let lx = 1e9; let ly = 1e9;
    for (let k = 0; k < n; k += 1) {
      const u = k / n;
      if (u < a0 || u > a1) continue;
      let d = (u + phase) * dashes;
      d -= Math.floor(d);
      if (d > duty) continue;
      const ti = Math.round(u * N_TAB);
      const x = ax + Math.round(COS[ti] * arx);
      const y = ay + Math.round(SIN[ti] * ary);
      if (x === lx && y === ly) continue;
      lx = x; ly = y;
      this.g.fillRect(x * P, y * P, P, t * P);
    }
  }

  // Archimedean spiral out to (rx, ry) with `turns` turns; `upTo` 0..1 = how much of it is drawn (grows outward).
  spiral(cx, cy, rx, ry, turns, upTo = 1, rot = 0, t = 1) {
    const ax = snap(cx); const ay = snap(cy); const arx = snap(rx); const ary = snap(ry);
    const n = Math.ceil(turns * Math.max(arx, ary) * 4.2);
    const m = Math.floor(n * upTo);
    let lx = 1e9; let ly = 1e9;
    for (let k = 4; k < m; k += 1) {
      const u = k / n;
      let a = (u * turns + rot) % 1; if (a < 0) a += 1;
      const ti = Math.round(a * N_TAB);
      const x = ax + Math.round(COS[ti] * arx * u);
      const y = ay + Math.round(SIN[ti] * ary * u);
      if (x === lx && y === ly) continue;
      lx = x; ly = y;
      this.g.fillRect(x * P, y * P, P, t * P);
    }
  }

  // straight line in art px (Bresenham over world endpoints)
  line(x0, y0, x1, y1, t = 1) {
    let ax = snap(x0); let ay = snap(y0); const bx = snap(x1); const by = snap(y1);
    const dx = Math.abs(bx - ax); const dy = -Math.abs(by - ay);
    const sx = ax < bx ? 1 : -1; const sy = ay < by ? 1 : -1;
    let err = dx + dy;
    for (let guard = 0; guard < 2000; guard += 1) {
      this.g.fillRect(ax * P, ay * P, P, t * P);
      if (ax === bx && ay === by) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; ax += sx; }
      if (e2 <= dx) { err += dx; ay += sy; }
    }
  }

  // dotted line: `on` art px drawn, `off` skipped, marching by `phase` px
  dline(x0, y0, x1, y1, on = 1, off = 1, phase = 0, t = 1) {
    let ax = snap(x0); let ay = snap(y0); const bx = snap(x1); const by = snap(y1);
    const dx = Math.abs(bx - ax); const dy = -Math.abs(by - ay);
    const sx = ax < bx ? 1 : -1; const sy = ay < by ? 1 : -1;
    let err = dx + dy;
    const per = on + off;
    for (let k = 0; k < 2000; k += 1) {
      if ((((k + phase) % per) + per) % per < on) this.g.fillRect(ax * P, ay * P, t * P, t * P);
      if (ax === bx && ay === by) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; ax += sx; }
      if (e2 <= dx) { err += dx; ay += sy; }
    }
  }

  // trapezoid between two vertical edges (x0: y ± h0, x1: y ± h1), filled up to fraction f along x (column spans).
  wedge(x0, y, h0, x1, h1, f = 1, step = 1) {
    const a0 = snap(x0); const a1 = snap(x1); const ay = snap(y);
    const n = Math.abs(a1 - a0);
    const dir = a1 > a0 ? 1 : -1;
    const m = Math.floor(n * f);
    for (let i = 0; i <= m; i += step) {
      const u = n ? i / n : 0;
      const h = Math.round((h0 + (h1 - h0) * u) / P);
      this.g.fillRect((a0 + dir * i) * P, (ay - h) * P, P, (h * 2 + 1) * P);
    }
  }
}

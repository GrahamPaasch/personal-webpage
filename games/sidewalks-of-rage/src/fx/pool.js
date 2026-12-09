// Pooled display objects. Every sprite the effects ever show is created once, up front, from the one effects atlas
// (no per-hit textures, no per-hit game objects) and recycled:
//   Pool       a fixed set of Images; take() returns null when it is dry, so a busy moment drops effects instead
//              of allocating.
//   Anims      one-shot or looping frame sequences with optional motion, stepped fade, and a fighter to follow.
//   Particles  1-2 art-px bits with velocity, gravity and a hard cap on how many live at once.
// Positions are world px; moving things step on the 3 px art grid so they never smear between pixels.
import { PIXEL } from '../shared/tuning.js';

const P = PIXEL;
export const snap = (v) => Math.round(v / P) * P;

export class Pool {
  constructor(scene, key, frame, n) {
    this.key = key;
    this.n = n;
    this.free = [];
    this.all = [];
    for (let i = 0; i < n; i += 1) {
      const im = scene.add.image(-999, -999, key, frame).setScale(P).setVisible(false);
      this.free.push(im);
      this.all.push(im);
    }
  }

  take(frame, depth) {
    const im = this.free.pop();
    if (!im) return null;
    im.setFrame(frame);
    im.setVisible(true).setAlpha(1).setFlip(false, false).setScale(P).setDepth(depth);
    if (im.isTinted) im.clearTint();
    return im;
  }

  give(im) {
    if (!im) return;
    im.setVisible(false);
    if (im.isTinted) im.clearTint();
    this.free.push(im);
  }

  get used() { return this.n - this.free.length; }
  destroy() { for (const im of this.all) im.destroy(); this.all.length = 0; this.free.length = 0; }
}

// Stepped fade (pixel art fades in hard steps, not smooth ramps): k = 1..0 -> 1, .66, .33, 0
const stepFade = (k) => (k >= 0.75 ? 1 : k >= 0.5 ? 0.66 : k > 0.2 ? 0.33 : 0.15);

// spec: {
//   frames: [frame names], ms: per-frame ms (number) or [ms per frame], loop: false | true, life: ms (loops / holds),
//   x, y (world), depth, flip (bool), tint (0xrrggbb), alpha (0..1), scale (art scale, default PIXEL),
//   vx, vy (px/s), ay (px/s²), fade: ms before the end where the stepped fade starts,
//   follow: fighter record ({ x, y, z, hx, hy }), at: 'head' | 'feet' | 'body' (anchor on the record),
//   dx, dy (world px offset from the anchor; dx is mirrored when mirror = true and the record faces left),
//   snap: false to skip art-grid snapping (default true), delay: ms before it appears
// }
export class Anims {
  constructor(pool) {
    this.pool = pool;
    this.list = [];
  }

  play(spec, now) {
    const frames = spec.frames;
    if (!frames || !frames.length) return null;
    const im = this.pool.take(frames[0], spec.depth ?? 1500);
    if (!im) return null;
    const ms = spec.ms ?? 50;
    const ends = [];
    let t = 0;
    for (let i = 0; i < frames.length; i += 1) { t += Array.isArray(ms) ? (ms[i] ?? ms[ms.length - 1]) : ms; ends.push(t); }
    const a = {
      im, frames, ends, total: t, loop: !!spec.loop, life: spec.life ?? t, t0: now + (spec.delay || 0), cur: 0,
      x: spec.x ?? 0, y: spec.y ?? 0, vx: spec.vx || 0, vy: spec.vy || 0, ay: spec.ay || 0, alpha: spec.alpha ?? 1,
      fade: spec.fade || 0, follow: spec.follow || null, at: spec.at || 'feet', dx: spec.dx || 0, dy: spec.dy || 0,
      mirror: !!spec.mirror, snap: spec.snap !== false, depthOff: spec.depthOff ?? null, onEnd: spec.onEnd || null,
      pending: !!spec.delay
    };
    if (spec.flip) im.setFlipX(true);
    if (spec.tint !== undefined && spec.tint !== null) im.setTint(spec.tint);
    if (spec.scale && spec.scale !== P) im.setScale(spec.scale);
    im.setAlpha(a.alpha);
    if (spec.delay) im.setVisible(false);
    this.place(a, now);
    this.list.push(a);
    return a;
  }

  place(a, now) {
    const age = Math.max(0, now - a.t0) / 1000;
    let x = a.x + a.vx * age;
    let y = a.y + a.vy * age + 0.5 * a.ay * age * age;
    const r = a.follow;
    if (r) {
      const flip = a.mirror && r.facing < 0;
      if (a.at === 'head') { x += r.hx; y += r.hy; } else if (a.at === 'body') { x += r.x; y += r.y - r.z - 25 * P; } else { x += r.x; y += r.y - r.z; }
      x += flip ? -a.dx : a.dx;
      y += a.dy;
      if (a.mirror) a.im.setFlipX(flip);
      if (a.depthOff !== null) a.im.setDepth(r.depth + a.depthOff);
    }
    a.im.setPosition(a.snap ? snap(x) : Math.round(x), a.snap ? snap(y) : Math.round(y));
  }

  update(now) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i -= 1) {
      const a = L[i];
      const age = now - a.t0;
      if (age < 0) continue;
      if (a.pending) { a.pending = false; a.im.setVisible(true); }
      if (age >= a.life || (a.follow && a.follow.gone)) { this.kill(i); continue; }
      let idx;
      if (a.loop) {
        const t = age % a.total;
        idx = 0;
        while (idx < a.ends.length - 1 && t >= a.ends[idx]) idx += 1;
      } else {
        idx = 0;
        while (idx < a.ends.length - 1 && age >= a.ends[idx]) idx += 1;
      }
      if (idx !== a.cur) { a.cur = idx; a.im.setFrame(a.frames[idx]); }
      if (a.fade) {
        const left = a.life - age;
        a.im.setAlpha(left < a.fade ? a.alpha * stepFade(left / a.fade) : a.alpha);
      }
      this.place(a, now);
    }
  }

  kill(i) {
    const a = this.list[i];
    const last = this.list.pop();
    if (i < this.list.length) this.list[i] = last;
    this.pool.give(a.im);
    if (a.onEnd) a.onEnd(a);
  }

  stop(a) {
    const i = this.list.indexOf(a);
    if (i >= 0) this.kill(i);
  }

  clear() { while (this.list.length) this.kill(this.list.length - 1); }
}

// 1-2 px bits. spec: { x, y, vx, vy, g (px/s²), life (ms), tint, big (2 px), depth, drag (0..1 per second) }
export class Particles {
  constructor(pool, frames, cap) {
    this.pool = pool;
    this.frames = frames; // [p1, p2]
    this.cap = cap;
    this.list = [];
  }

  room() { return this.cap - this.list.length; }

  emit(spec, now) {
    if (this.list.length >= this.cap) return null;
    const im = this.pool.take(spec.big ? this.frames[1] : this.frames[0], spec.depth ?? 1500);
    if (!im) return null;
    if (spec.tint !== undefined) im.setTint(spec.tint);
    im.setAlpha(spec.alpha ?? 1);
    const p = { im, x: spec.x, y: spec.y, vx: spec.vx || 0, vy: spec.vy || 0, g: spec.g ?? 900, t0: now, life: spec.life || 300, drag: spec.drag ?? 0, alpha: spec.alpha ?? 1, floor: spec.floor ?? Infinity };
    im.setPosition(snap(p.x), snap(p.y));
    this.list.push(p);
    return p;
  }

  update(now, dt) {
    const s = Math.min(0.05, dt / 1000);
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i -= 1) {
      const p = L[i];
      const age = now - p.t0;
      if (age >= p.life) { this.pool.give(p.im); const last = L.pop(); if (i < L.length) L[i] = last; continue; }
      if (p.drag) { const k = Math.max(0, 1 - p.drag * s); p.vx *= k; p.vy *= k; }
      p.vy += p.g * s;
      p.x += p.vx * s;
      p.y += p.vy * s;
      if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; }
      const k = 1 - age / p.life;
      p.im.setAlpha(p.alpha * (k > 0.4 ? 1 : 0.5));
      p.im.setPosition(snap(p.x), snap(p.y));
    }
  }

  clear() { for (const p of this.list) this.pool.give(p.im); this.list.length = 0; }
}

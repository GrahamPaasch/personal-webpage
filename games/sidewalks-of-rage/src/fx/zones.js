// Zones (ground markers and areas) and projectiles. GameScene hands over the raw snapshot lists every frame; timing
// is kept locally from first sight (armAt / endAt) so telegraphs fill smoothly between 20 Hz snapshots, and chips
// are extrapolated along their flight.
//   floor marks (rings, discs, dashes) are plotted into the shared floor Graphics (depth 1-3, under the team rings);
//   standing things (umbrella, falling house, descending stamp, diving falcon, caveat words) are pooled sprites.
// Zone kinds are matched by NAME (roster.js ZONE_KINDS); an unknown kind draws as the generic `mark`.
import { PIXEL, STAGE } from '../shared/tuning.js';
import { snap } from './pool.js';
import { TEAM_HEX, OTHER } from './draw.js';

const P = PIXEL;
const EY = 0.55;                 // sim.js ELLIPSE_Y: areas are ellipses on the floor, y radius = r * EY
const INK = 0x14101c; const WHITE = 0xffffff; const GOLD = 0xffd23f; const DANGER = 0xff4d5a;
const SUN = 0xffe27a; const SUN_DARK = 0xe8a93a; const SAND = 0xf1d9a0;
const FOG = 0x9fb3c8; const FOG_DEEP = 0x6f86a3; const FOG_LIGHT = 0xdde7f2;
const CLOUD = 0xa8c79a; const CLOUD_DARK = 0x6f8f62;
// where caveat words rise from, as fractions of the zone's radii (spread so neighbours never overlap)
const CAVEAT_SLOTS = [[-0.5, -0.3], [0.38, -0.42], [-0.08, 0.05], [0.45, 0.22], [-0.42, 0.35], [0.05, -0.62]];
const fadeStep = (k) => (k >= 0.99 ? 1 : k > 0.66 ? 0.75 : k > 0.33 ? 0.5 : k > 0 ? 0.25 : 0);

export default class ZoneFx {
  constructor(fx) {
    this.fx = fx;
    this.map = new Map();
    this.projs = new Map();
    this.tick = 0;
    this.ptick = 0;
    this.ptk = 0;
  }

  // ------------------------------------------------------------------ zones
  sync(list, now) {
    this.tick += 1;
    if (Array.isArray(list)) {
      for (const q of list) {
        if (!q) continue;
        let z = this.map.get(q.id);
        if (!z) {
          z = { id: q.id, t0: now, armAt: now + (q.armMs || 0), endAt: now + (q.msLeft || 0), arm0: q.armMs || 0, life0: q.msLeft || 0, pieces: new Map(), gone: false, goneAt: 0, boomAt: 0, dispelAt: 0, next: {}, words: [], wordN: 0 };
          this.map.set(q.id, z);
        }
        z.kind = q.kind; z.x = q.x; z.y = q.y; z.r = q.r || 60; z.hurts = q.hurts; z.caster = OTHER[q.hurts] || 'fauci';
        const armAt = now + (q.armMs || 0);
        if (q.armMs > 0 && Math.abs(armAt - z.armAt) > 90) z.armAt = armAt;
        const endAt = now + (q.msLeft || 0);
        if (Math.abs(endAt - z.endAt) > 90) z.endAt = endAt;
        z.seen = this.tick;
        z.gone = false;
      }
    }
    for (const z of this.map.values()) if (z.seen !== this.tick && !z.gone) { z.gone = true; z.goneAt = now; }
  }

  find(x, y, kind, maxD = 160) {
    let best = null; let bd = maxD;
    for (const z of this.map.values()) {
      if (kind && z.kind !== kind) continue;
      const d = Math.hypot(z.x - x, (z.y - y) * 1.6);
      if (d < bd) { bd = d; best = z; }
    }
    return best;
  }

  draw(now, fl, air) {
    for (const z of this.map.values()) {
      // a dropped bungalow outlives its zone a little: it stands, then (if it caught nobody) falls apart
      const exitMs = z.boomAt && z.kind === 'housemark' ? (z.boomN ? 160 : 440) : 240;
      const out = z.gone ? Math.min(1, (now - z.goneAt) / exitMs) : 0;
      if (z.gone && out >= 1) { this.free(z); this.map.delete(z.id); continue; }
      const fn = DRAW[z.kind] || DRAW.mark;
      if (this.fx.inView(z.x, z.r + 140)) fn(this, z, now, fl, air, 1 - out);
      this.sweep(z);
    }
  }

  // immediate-mode sprite bookkeeping (see status.js)
  piece(z, key, frame, x, y, depth, alpha = 1, flip = false, tint) {
    let im = z.pieces.get(key);
    if (!im) {
      im = this.fx.zonePool.take(frame, depth);
      if (!im) return null;
      z.pieces.set(key, im);
    } else if (im.frame.name !== frame) im.setFrame(frame);
    im.__t = this.tick;
    if (im.alpha !== alpha) im.setAlpha(alpha);
    if (im.flipX !== flip) im.setFlipX(flip);
    if (tint !== undefined && im.tintTopLeft !== tint) im.setTint(tint);
    im.setPosition(x, y);
    if (im.depth !== depth) im.setDepth(depth);
    return im;
  }

  sweep(z) {
    for (const [key, im] of z.pieces) if (im.__t !== this.tick) { z.pieces.delete(key); this.fx.zonePool.give(im); }
  }

  free(z) {
    for (const im of z.pieces.values()) this.fx.zonePool.give(im);
    z.pieces.clear();
  }

  // the cloud is blown away by a certainty charge: words and puffs scatter along the charge, the fog clears fast
  dispel(z, dir, now) {
    const fx = this.fx;
    z.dispelAt = now;
    const S = fx.art.S;
    for (const w of z.words) {
      const k = Math.max(0, now - w.t0) / 1000;
      const sd = w.key.length + (w.x | 0);
      fx.anims.play({ frames: [w.frame], ms: 420, x: w.x + w.vx * k, y: w.y + w.vy * k, vx: dir * (260 + (sd % 5) * 40), vy: -40 - (sd % 3) * 30, ay: 300, depth: 1420, alpha: 0.9, fade: 280 }, now);
    }
    z.words.length = 0;
    const rx = z.r; const ry = z.r * EY;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      fx.anims.play({ frames: S.puff, ms: [60, 70, 80, 90], x: z.x + Math.cos(a) * rx * 0.6, y: z.y + Math.sin(a) * ry * 0.6, vx: dir * 160 + Math.cos(a) * 70, vy: Math.sin(a) * 30, depth: z.y + 1, tint: FOG_LIGHT, alpha: 0.85 }, now);
    }
    for (let i = 0; i < 4; i += 1) {
      fx.anims.play({ frames: [fx.art.W.caveatStar], ms: 360, x: z.x + (i - 1.5) * 30, y: z.y - 30 - i * 12, vx: dir * (200 + i * 60), vy: -90 + i * 25, ay: 260, depth: 1421, fade: 200 }, now);
    }
  }

  // ------------------------------------------------------------------ projectiles
  syncProj(list, now) {
    this.ptick += 1;
    if (Array.isArray(list)) {
      for (const q of list) {
        if (!q) continue;
        let p = this.projs.get(q.id);
        if (!p) {
          p = { id: q.id, kind: q.kind, x: q.x, y: q.y, z: q.z ?? 42, rx: q.x, rt: now, vx: (q.dir < 0 ? -1 : 1) * 560, dx: q.x, hist: [], pieces: new Map(), t0: now };
          this.projs.set(q.id, p);
        }
        if (q.x !== p.rx) {
          const dt = now - p.rt;
          if (dt > 8) { const v = ((q.x - p.rx) / dt) * 1000; if (Math.abs(v) < 2000) p.vx = p.vx * 0.5 + v * 0.5; }
          p.rx = q.x; p.rt = now;
        }
        p.x = q.x; p.y = q.y; p.z = q.z ?? 42; p.dir = q.dir < 0 ? -1 : 1; p.kind = q.kind;
        p.seen = this.ptick;
      }
    }
    for (const p of this.projs.values()) {
      if (p.seen === this.ptick) continue;
      // gone (hit something or timed out): a small digital fizzle where it was last drawn
      this.fx.anims.play({ frames: this.fx.art.S.twkSeq, ms: 40, x: p.dx, y: p.y - p.z, depth: 1430, tint: 0x5dff8a }, now);
      for (const im of p.pieces.values()) this.fx.zonePool.give(im);
      this.projs.delete(p.id);
    }
  }

  drawProj(now, fl) {
    const W = this.fx.art.W;
    for (const p of this.projs.values()) {
      // extrapolate from the last report (snapshots are 20 Hz, a chip covers ~30 px between them)
      const ahead = Math.min(80, now - p.rt) / 1000;
      const target = p.rx + p.vx * ahead;
      p.dx += (target - p.dx) * 0.6;
      const x = p.dx; const y = p.y - p.z;
      const blink = Math.floor((now - p.t0) / 90) % 2;
      const flip = p.dir < 0;
      const D = p.y + 0.6;
      this.ppiece(p, 'c', W.chip[blink], snap(x), snap(y), D + 0.02, 1, flip);
      this.ppiece(p, 'g', W.chipGlow, snap(x), snap(y), D + 0.01, blink ? 0.9 : 0.45, flip);
      const grown = Math.min(1, (now - p.t0) / 90);
      for (let i = 0; i < 3; i += 1) {
        this.ppiece(p, `t${i}`, W.chipTrail[i], snap(x - p.dir * (6 + i * 5) * P * grown), snap(y + (i === 1 ? P : 0)), D - 0.01 * i, 0.85 - i * 0.2, flip);
      }
      fl.ink(INK, 0.3).disc(x, p.y + P, 5 * P, 1.5 * P);
      for (const im of p.pieces.values()) if (im.__pt !== this.ptk) im.setVisible(false); else im.setVisible(true);
    }
    this.ptk += 1;
  }

  ppiece(p, key, frame, x, y, depth, alpha, flip) {
    let im = p.pieces.get(key);
    if (!im) {
      im = this.fx.zonePool.take(frame, depth);
      if (!im) return null;
      p.pieces.set(key, im);
    } else if (im.frame.name !== frame) im.setFrame(frame);
    im.__pt = this.ptk;
    im.setPosition(x, y).setDepth(depth).setAlpha(alpha).setFlipX(flip);
    return im;
  }

  clear() {
    for (const z of this.map.values()) this.free(z);
    this.map.clear();
    for (const p of this.projs.values()) for (const im of p.pieces.values()) this.fx.zonePool.give(im);
    this.projs.clear();
  }
}

// ------------------------------------------------------------------------------------------------ per-kind drawing
// (zf: the ZoneFx, z: the zone record, fl: floor Graphics under the fighters, air: Graphics over them, a: 0..1 exit fade)
const armState = (z, now) => {
  const left = Math.max(0, z.armAt - now);
  const p = z.arm0 > 0 ? Math.min(1, 1 - left / z.arm0) : 1;
  return { left, p };
};
const intro = (z, now, ms = 160) => Math.min(1, (now - z.t0) / ms);
// the stepped alpha a zone fades with at the end of its life
const lifeFade = (z, now, a, ms = 360) => {
  const left = z.endAt - now;
  const k = left < ms ? Math.max(0, left / ms) : 1;
  return fadeStep(Math.min(a, k));
};

function ticks(fl, x, y, rx, ry, len) {
  for (const s of [-1, 1]) {
    fl.rect(x + s * rx - (s > 0 ? 0 : len), y - P / 2, len, P);
    fl.rect(x - P / 2, y + s * ry - (s > 0 ? 0 : len * 0.6), P, len * 0.6);
  }
}

const DRAW = {
  // generic target: a ring that fills in as it arms, crosshair ticks, a white blink just before it goes off
  mark(zf, z, now, fl, air, a) {
    if (z.boomAt) return;
    const T = TEAM_HEX[z.caster];
    const { left, p } = armState(z, now);
    const k = 0.7 + 0.3 * intro(z, now);
    const rx = z.r * k; const ry = z.r * EY * k;
    const al = fadeStep(a);
    fl.ink(T.dark, 0.25 * al).disc(z.x, z.y, rx * p, ry * p);
    fl.ink(T.main, 0.95 * al).ring(z.x, z.y, rx, ry, 1);
    fl.ink(T.light, 0.6 * al).dashes(z.x, z.y, rx - 3 * P, ry - 2 * P, 14, 0.5, now / 3000, 1);
    fl.ink(T.light, al);
    ticks(fl, z.x, z.y, rx + P, ry + P, 3 * P);
    if (left > 0 && left < 170 && Math.floor(now / 45) % 2) fl.ink(WHITE, 0.9 * al).ring(z.x, z.y, rx, ry, 1);
  },

  // FALCON STRIKE: a dashed target, the falcon's shadow circling in tighter and tighter, then the stoop
  skymark(zf, z, now, fl, air, a) {
    if (z.boomAt) return;
    const W = zf.fx.art.W;
    const T = TEAM_HEX[z.caster];
    const { left, p } = armState(z, now);
    const rx = z.r * (0.75 + 0.25 * intro(z, now)); const ry = rx * EY;
    const al = fadeStep(a);
    fl.ink(INK, 0.16 * al).disc(z.x, z.y, rx * (0.35 + 0.65 * p), ry * (0.35 + 0.65 * p));
    fl.ink(T.main, 0.95 * al).dashes(z.x, z.y, rx, ry, 18, 0.55, now / 2600, 1);
    fl.ink(T.light, 0.9 * al);
    ticks(fl, z.x, z.y, rx * 0.35, ry * 0.35, 2 * P);
    // the shadow: circles, radius shrinking as the falcon commits
    const turn = ((now - z.t0) / 650) * Math.PI * 2;
    const rr = rx * 0.8 * (1 - p * 0.85);
    const sx = z.x + Math.cos(turn) * rr; const sy = z.y + Math.sin(turn) * rr * EY;
    const flip = -Math.sin(turn) < 0;
    zf.piece(z, 'sh', W.falconShadow[Math.floor(now / 110) % 2], snap(sx), snap(sy), 3.2, 0.5 * al, flip);
    // the stoop: drops in from high up over the last moments
    if (left > 0 && left < 230) {
      const k = 1 - left / 230;
      const side = z.id % 2 ? 1 : -1;
      const dx = (1 - k) * 200 * side; const dy = (1 - k) * 330;
      zf.piece(z, 'dv', W.falconDive, snap(z.x - dx), snap(z.y - 6 * P - dy), 1440, al, side > 0);
    }
  },

  // STAY-AT-HOME ORDER: a dotted house outline stands where the bungalow will land; its shadow darkens as it falls
  housemark(zf, z, now, fl, air, a) {
    const fx = zf.fx;
    const T = TEAM_HEX[z.caster];
    const Ts = fx.art.T;
    const { left, p } = armState(z, now);
    const al = fadeStep(a);
    if (z.boomAt) {
      // landed: it bridges the moment until the victim's quarantine overlay takes over, or, if it caught no one,
      // it sits for a beat and then collapses (the boom event throws the planks)
      const since = now - z.boomAt;
      if (since > (z.boomN ? 140 : 420)) return;
      zf.piece(z, 'hb', Ts.houseBack, snap(z.x), snap(z.y), z.y - 0.4, 1);
      zf.piece(z, 'hf', Ts.houseFront[0], snap(z.x), snap(z.y), z.y + 0.4, 1);
      return;
    }
    const rx = z.r; const ry = z.r * EY;
    const sh = 1.5 - 0.5 * p;
    fl.ink(INK, (0.1 + 0.3 * p) * al).disc(z.x, z.y, rx * 0.9 * sh, ry * 0.8 * sh);
    fl.ink(T.main, 0.9 * al).dashes(z.x, z.y, rx, ry, 20, 0.5, -now / 3000, 1);
    // the standing outline (art px): walls 38 wide x 44 tall, gable 18 tall, drawn dotted, marching
    const ph = Math.floor(now / 90);
    const x0 = z.x - 19 * P; const x1 = z.x + 19 * P; const yb = z.y; const yw = z.y - 44 * P; const yr = z.y - 62 * P;
    air.ink(T.light, 0.85 * al);
    air.dline(x0, yb, x0, yw, 2, 2, ph); air.dline(x1, yb, x1, yw, 2, 2, ph);
    air.dline(x0 - 3 * P, yw, z.x, yr, 2, 2, ph); air.dline(z.x, yr, x1 + 3 * P, yw, 2, 2, ph);
    air.dline(x0 - 3 * P, yw, x1 + 3 * P, yw, 2, 2, ph);
    air.dline(x0, yb, x1, yb, 2, 2, ph);
    // the drop
    if (left > 0 && left < 150) {
      const k = left / 150;
      const y = snap(z.y - k * k * 330);
      zf.piece(z, 'hb', Ts.houseBack, snap(z.x), y, z.y - 0.4, al);
      zf.piece(z, 'hf', Ts.houseFront[0], snap(z.x), y, z.y + 0.4, al);
    }
  },

  // EMERGENCIES ACT: the stamp's shadow sharpens on the street while the stamp comes down out of the sky
  freezemark(zf, z, now, fl, air, a) {
    if (z.boomAt) return;
    const W = zf.fx.art.W;
    const { left, p } = armState(z, now);
    const al = fadeStep(a);
    const rx = z.r; const ry = z.r * EY;
    fl.ink(DANGER, 0.9 * al).dashes(z.x, z.y, rx, ry, 16, 0.5, now / 2400, 1);
    // shadow: a rounded slab, wide and faint while the stamp is high, tight and dark as it lands
    const w = (13 + (1 - p) * 9) * P; const h = (4 + (1 - p) * 2) * P;
    fl.ink(INK, (0.12 + 0.3 * p) * al).disc(z.x, z.y, w, h);
    fl.ink(DANGER, (0.2 + 0.3 * p) * al).ring(z.x, z.y, w, h, 1);
    const hgt = (1 - p) * (1 - p) * 260 + 6 * P;
    zf.piece(z, 'st', W.stamp, snap(z.x), snap(z.y - hgt), 1440, al);
  },

  // UPDATED GUIDANCE: floor-tape ring and a sticker under every fighter inside, both teams
  sixfeet(zf, z, now, fl, air, a) {
    const fx = zf.fx;
    const W = fx.art.W;
    const k = 0.6 + 0.4 * intro(z, now, 220);
    const rx = z.r * k; const ry = z.r * EY * k;
    const al = lifeFade(z, now, fadeStep(a));
    if (!al) return;
    fl.ink(GOLD, 0.95 * al).dashes(z.x, z.y, rx, ry, 28, 0.5, now / 9000, 1);
    fl.ink(INK, 0.6 * al).dashes(z.x, z.y, rx, ry, 28, 0.5, now / 9000 + 0.5 / 28, 1);
    fl.ink(GOLD, 0.12 * al).disc(z.x, z.y, rx, ry);
    zf.piece(z, 'lb', W.sixLabel, snap(z.x), snap(Math.min(z.y + ry + 5 * P, STAGE.FLOOR_BOTTOM + 3 * P)), 5, al);
    let i = 0;
    for (const r of fx.fighters.values()) {
      if (!r.alive || r.gone) continue;
      const dx = (r.x - z.x) / z.r; const dy = (r.y - z.y) / (z.r * EY);
      if (dx * dx + dy * dy > 1) continue;
      zf.piece(z, `s${i}`, W.sticker, snap(r.x), snap(r.y + P), 3.5, al);
      i += 1;
      if (i > 12) break;
    }
  },

  // DON'T FAUCI MY FLORIDA: a sunny circle and a beach umbrella that opens, then folds when the zone ends
  buff(zf, z, now, fl, air, a) {
    const fx = zf.fx;
    const W = fx.art.W;
    const S = fx.art.S;
    const age = now - z.t0;
    const left = z.endAt - now;
    const k = 0.55 + 0.45 * intro(z, now, 240);
    const rx = z.r * k; const ry = z.r * EY * k;
    const al = lifeFade(z, now, fadeStep(a), 300);
    fl.ink(SUN, 0.16 * al).disc(z.x, z.y, rx, ry);
    fl.ink(SUN, 0.1 * al).disc(z.x, z.y, rx * 0.62, ry * 0.62);
    fl.ink(SUN, 0.95 * al).dashes(z.x, z.y, rx, ry, 30, 0.6, now / 7000, 1);
    fl.ink(SUN_DARK, 0.6 * al).dashes(z.x, z.y, rx + P, ry + P, 30, 0.25, now / 7000 + 0.3 / 30, 1);
    // sand specks (fixed per zone)
    fl.ink(SAND, 0.55 * al);
    for (let i = 0; i < 14; i += 1) {
      const u = ((z.id * 97 + i * 61) % 100) / 100; const v = ((z.id * 31 + i * 43) % 100) / 100;
      const ang = u * Math.PI * 2; const d = 0.25 + v * 0.65;
      fl.rect(z.x + Math.cos(ang) * rx * d, z.y + Math.sin(ang) * ry * d, P, P);
    }
    const fr = age < 90 || left < 140 ? 0 : age < 180 || left < 280 ? 1 : 2;
    zf.piece(z, 'um', W.umbrella[fr], snap(z.x), snap(z.y), z.y, al);
    if (al >= 1 && now > (z.next.tw || 0)) {
      z.next.tw = now + 420;
      const ang = ((now / 420) * 2.4) % (Math.PI * 2);
      fx.anims.play({ frames: S.twkSeq, ms: 50, x: z.x + Math.cos(ang) * rx * 0.7, y: z.y + Math.sin(ang) * ry * 0.7 - 6 * P, depth: z.y + 1, tint: SUN }, now);
    }
  },

  // a lingering gas cloud (tick damage): a sickly disc with puffs rolling up out of it
  cloud(zf, z, now, fl, air, a) {
    const fx = zf.fx;
    const k = 0.6 + 0.4 * intro(z, now, 220);
    const rx = z.r * k; const ry = z.r * EY * k;
    const al = lifeFade(z, now, fadeStep(a));
    fl.ink(CLOUD, 0.22 * al).disc(z.x, z.y, rx, ry);
    fl.ink(CLOUD_DARK, 0.7 * al).dashes(z.x, z.y, rx, ry, 22, 0.45, now / 5000, 1);
    if (al >= 1 && now > (z.next.pf || 0)) {
      z.next.pf = now + 230;
      const n = (z.next.pn = ((z.next.pn || 0) + 1) % 7);
      const ang = n * 2.3; const d = 0.2 + (n % 3) * 0.25;
      fx.anims.play({ frames: fx.art.S.puff, ms: [90, 110, 130, 150], x: z.x + Math.cos(ang) * rx * d, y: z.y + Math.sin(ang) * ry * d, vy: -30, depth: z.y + 1, tint: CLOUD, alpha: 0.8 }, now);
    }
  },

  // EXPRESS UNCERTAINTY: a calm grey-blue fog bank with caveats rising out of it. Reads as "stay out", never shouts:
  // a soft filled disc, a ring of slow cloudlets marking the edge, at most three words and two asterisks at a time.
  caveat(zf, z, now, fl, air, a) {
    const fx = zf.fx;
    const W = fx.art.W;
    const disp = z.dispelAt ? Math.min(1, (now - z.dispelAt) / 240) : 0;
    const k = (0.6 + 0.4 * intro(z, now, 320)) * (1 + disp * 0.4);
    const rx = z.r * k; const ry = z.r * EY * k;
    const al = Math.min(lifeFade(z, now, fadeStep(a), 500), fadeStep(1 - disp));
    if (!al) return;
    fl.ink(FOG, 0.3 * al).disc(z.x, z.y, rx, ry);
    fl.ink(FOG_LIGHT, 0.16 * al).disc(z.x - rx * 0.15, z.y - ry * 0.12, rx * 0.66, ry * 0.6);
    fl.ink(FOG_DEEP, 0.16 * al).disc(z.x + rx * 0.22, z.y + ry * 0.2, rx * 0.45, ry * 0.42);
    fl.ink(FOG_LIGHT, 0.85 * al).dashes(z.x, z.y, rx, ry, 30, 0.5, now / 14000, 1);
    fl.ink(FOG_DEEP, 0.7 * al).dashes(z.x, z.y, rx + P, ry + P, 30, 0.5, now / 14000, 1);
    // cloudlets drifting slowly round the rim (their own feet depth: the front ones veil fighters' feet)
    const n = 8;
    for (let i = 0; i < n; i += 1) {
      const ang = ((i + 0.5) / n + now / 60000 + z.id * 0.13) * Math.PI * 2;
      const px0 = z.x + Math.cos(ang) * rx * 0.96;
      const py0 = z.y + Math.sin(ang) * ry * 0.96;
      const bob = Math.floor((now + i * 400) / 900) % 2 ? P : 0;
      zf.piece(z, `c${i}`, W.fogPuff[(i + Math.floor(now / 1400)) % 2], snap(px0), snap(py0) - bob, py0 + 0.2, 0.62 * al, i % 2 === 0);
    }
    if (z.dispelAt) return;
    // caveats: three words + two asterisks at most; words never repeat back to back; each from its own slot
    const L = z.words;
    for (let i = L.length - 1; i >= 0; i -= 1) if (now - L[i].t0 > L[i].life) L.splice(i, 1);
    let nW = 0;
    for (const w of L) if (!w.star) nW += 1;
    const nS = L.length - nW;
    const words = W.caveatWords;
    if (now > (z.next.w || 0) && nW < 3) {
      z.next.w = now + 820;
      const n2 = (z.wordN = (z.wordN || 0) + 1);
      const slot = CAVEAT_SLOTS[(n2 * 2 + z.id) % CAVEAT_SLOTS.length];
      const fy = z.y + slot[1] * ry;
      L.push({ star: false, frame: words[(z.id + n2) % words.length], x: z.x + slot[0] * rx, fy, y: fy - 12 * P, vx: (n2 % 2 ? 1 : -1) * 3, vy: -10, t0: now, life: 2600, key: `w${n2}` });
    }
    if (now > (z.next.s || 0) && nS < 2) {
      z.next.s = now + 1150;
      const n3 = (z.starN = (z.starN || 0) + 1);
      const slot = CAVEAT_SLOTS[(n3 * 2 + z.id + 1) % CAVEAT_SLOTS.length];
      const fy = z.y + slot[1] * ry * 0.8;
      L.push({ star: true, frame: W.caveatStar, x: z.x + slot[0] * rx * 0.7 + 8 * P, fy, y: fy - 8 * P, vx: (n3 % 2 ? 1 : -1) * 5, vy: -16, t0: now, life: 1700, key: `s${n3}` });
    }
    for (let i = 0; i < L.length; i += 1) {
      const w = L[i];
      const t = now - w.t0;
      const f = t < 260 ? 0.33 : t < 420 ? 0.66 : t > w.life - 300 ? 0.33 : t > w.life - 600 ? 0.66 : 1;
      const s2 = t / 1000;
      zf.piece(z, w.key, w.frame, snap(w.x + w.vx * s2), snap(w.y + w.vy * s2), w.fy + 0.3, (w.star ? 0.9 : 0.95) * f * al);
    }
  }
};

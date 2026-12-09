// Status overlays: what a fighter WEARS while a status is on, re-placed every frame from the last syncFighter().
// Immediate mode over pooled sprites: each frame every visible piece is "touched" (created from the pool the first
// time); whatever was not touched this frame goes back to the pool. Statuses are looked up by NAME in roster.js
// STATUSES (new names are appended there; never rely on an index).
//
// Placement: `crown` pieces (card, hedged thought-cloud, 100% badge, antenna, snail) stack above the head, nudged to
// the back of it so they clear the HP bar and name tag; face pieces (masks, horse head) sit on the head; body pieces
// (shield, house, ice block, glow) on the feet. Depth: in front of / behind that fighter only (feet y +- a hair), so a
// fighter standing in front still covers them.
import { PIXEL } from '../shared/tuning.js';
import { STATUSES, ST } from '../shared/roster.js';
import { snap } from './pool.js';

const P = PIXEL;
const bit = (name) => { const i = STATUSES.indexOf(name); return i >= 0 ? 2 ** i : 0; };
export const SBIT = {};
for (const n of ['slow', 'haste', 'dmgUp', 'dmgDown', 'shield', 'silence', 'hijack', 'horse', 'quarantine', 'flat', 'regen', 'armor', 'meterFreeze', 'gof', 'hedged', 'certain']) SBIT[n] = bit(n);
export const has = (r, name) => (SBIT[name] ? (r.mask & SBIT[name]) !== 0 : false);

const HEAD_R = 12;           // art px: the bobblehead's radius
const GLOW = { armor: 0xffd23f, certain: 0xffe27a };
const SAND = 0xf1d9a0; const GREEN = 0x7dffa0; const GOLD = 0xffd23f;

export default class StatusFx {
  constructor(fx) {
    this.fx = fx;
    this.tick = 0;
  }

  // one fighter, one frame
  draw(r, now) {
    const fx = this.fx;
    const T = fx.art.T;
    const S = fx.art.S;
    if (!r.alive || r.state === ST.DEAD || r.state === ST.KO) { r.certOn = false; return; }
    const fl = r.facing < 0;
    const sgn = fl ? -1 : 1;
    const ph = (r.id * 137) % 1000;                     // per-fighter phase so a crowd doesn't animate in lockstep
    const loop = (frames, ms) => frames[Math.floor((now + ph) / ms) % frames.length];
    const feetX = r.x; const feetY = r.y - r.z;
    const hx = r.hx; const hy = r.hy;
    const D = r.depth;
    const on = (n) => has(r, n);
    const started = (n) => { if (!r.since[n]) r.since[n] = now; return now - r.since[n]; };
    const pop = (n) => (started(n) < 90 ? -P : 0);     // a one-pixel hop when a status lands

    // ---------------------------------------------------------------- body / floor pieces
    if (on('quarantine')) {
      // (the bungalow's fall is the housemark zone's job; the overlay simply stands where it landed)
      const shake = now < r.boxShakeUntil ? (Math.floor(now / 40) % 2 ? P : -P) : 0;
      const y0 = r.y + (started('quarantine') < 70 ? P : 0);
      this.piece(r, 'qb', T.houseBack, snap(feetX) + shake, snap(y0), D - 0.4);
      this.piece(r, 'qf', loop([T.houseFront[0], T.houseFront[0], T.houseFront[0], T.houseFront[1], T.houseFront[2]], 220), snap(feetX) + shake, snap(y0), D + 0.4);
    }
    if (on('meterFreeze') && r.state === ST.STUN) {
      this.piece(r, 'ice', loop(T.iceBlock, 380), snap(feetX), snap(feetY + P), D + 0.35, false, 0.9);
    } else if (r.state === ST.STUN) {
      // three stars orbiting the crown; the ones on the far side of the orbit go behind the head
      const base = Math.floor(hy - (HEAD_R - 1) * P);
      for (let i = 0; i < 3; i += 1) {
        const a = ((now + ph) / 720) * Math.PI * 2 + (i * Math.PI * 2) / 3;
        const front = Math.sin(a) > 0;
        const sx = hx + Math.cos(a) * 13 * P;
        const sy = base + Math.sin(a) * 3 * P;
        this.piece(r, `st${i}`, front ? T.star : T.starBack, snap(sx), snap(sy), front ? D + 0.45 : D - 0.3);
      }
    }
    if (on('shield')) {
      this.piece(r, 'sh', loop([T.shield[0], T.shield[1], T.shield[2], T.shield[0], T.shield[0]], 160), snap(feetX + sgn * 13 * P), snap(feetY - 24 * P), D + 0.38, fl, 0.9);
    }
    if (on('armor') || on('certain')) this.glow(r, on('certain') ? GLOW.certain : GLOW.armor, now);

    // ---------------------------------------------------------------- face pieces
    if (on('horse')) {
      const neigh = Math.floor((now + ph) / 260) % 6 === 5 ? 1 : 0;
      this.piece(r, 'hs', T.horse[neigh], Math.round(hx), Math.round(hy) + pop('horse'), D + 0.42, fl);
    } else if (on('silence')) {
      this.piece(r, 'mk', loop(T.mask, 520), Math.round(hx), Math.round(hy) + pop('silence'), D + 0.42, fl);
    }

    // ---------------------------------------------------------------- beside the head
    if (on('dmgUp')) this.piece(r, 'up', loop(T.flex, 260), Math.round(hx + sgn * 15 * P), Math.round(hy - 4 * P) + pop('dmgUp'), D + 0.44, fl);
    if (on('dmgDown')) this.piece(r, 'dn', T.droop, Math.round(hx + sgn * 15 * P), Math.round(hy - 2 * P) + (Math.floor((now + ph) / 300) % 2 ? P : 0), D + 0.44);

    // ---------------------------------------------------------------- the crown: stacked above the head
    let top = Math.min(hy - (on('horse') ? 21 : HEAD_R + 1) * P, feetY - 40 * P) - 5 * P;
    const cx = Math.round(hx - sgn * 4 * P);
    const crown = (key, frame, h, dx = 0, mirror = false, name = null) => {
      this.piece(r, key, frame, cx + dx, top + (name ? pop(name) : 0), D + 0.46, mirror && fl);
      top -= (h + 1) * P;
    };
    if (on('slow')) crown('sn', loop(T.snail, 330), 10, 0, true, 'slow');
    if (on('hijack')) crown('hj', loop(T.hijack, 190), 19, -4 * P, false, 'hijack');
    if (on('meterFreeze') && r.state !== ST.STUN) crown('cd', loop(T.card, 420), 17, 0, false, 'meterFreeze');
    if (on('hedged')) {
      // a grey thought-cloud with a hedge mark and a tiny hourglass; bubbles trail down to the head
      const bob = Math.floor((now + ph) / 520) % 2 ? P : 0;
      this.piece(r, 'hg', loop(T.hedge, 900), cx, top + bob + pop('hedged'), D + 0.46, false, 0.95);
      this.piece(r, 'hgg', loop(T.glass, 260), cx + 11 * P, top - 5 * P + bob, D + 0.47);
      top -= 18 * P;
    }
    // EXPRESS CERTAINTY: the badge rides the whole charge and lingers a beat; if the charge ends in a stumble or a
    // stagger (blocked / whiffed: "faceplant when they whiff") it cracks and falls off
    if (on('certain')) { r.certOff = 0; r.certOn = true; crown('ct', loop(T.cert, 140), 12, 0, false, 'certain'); }
    else if (r.certOn) {
      if (!r.certOff) r.certOff = now;
      const since = now - r.certOff;
      const flop = r.state === ST.STUN || r.state === ST.DOWN || (r.state === ST.RECOVER && since > 450);
      if (flop) {
        fx.anims.play({ frames: [T.certCrack], ms: 620, x: cx, y: top, vx: -sgn * 40, vy: -70, ay: 520, depth: D + 0.5, fade: 220 }, now);
        r.certOn = false;
      } else if (since < 650 && (r.state === ST.RECOVER || since < 260)) crown('ct', T.cert[0], 12);
      else r.certOn = false;
    }

    // ---------------------------------------------------------------- emitters (puffs, streaks, sparkles, plus signs)
    const moving = Math.abs(r.vx) > 40 || Math.abs(r.vy) > 30;
    const due = (n, ms) => { if (now < (r.next[n] || 0)) return false; r.next[n] = now + ms; return true; };
    if (on('slow') && moving && due('sand', 210)) {
      fx.anims.play({ frames: S.puff, ms: 70, x: feetX - Math.sign(r.vx || 1) * 6 * P, y: r.y + P, depth: D - 0.2, tint: SAND, alpha: 0.85 }, now);
    }
    if ((on('haste') || on('certain')) && moving && due('streak', on('certain') ? 55 : 85)) {
      const back = r.vx >= 0 ? -1 : 1;
      const yy = feetY - (8 + ((now / 7) % 30)) * P;
      fx.anims.play({ frames: S.streak, ms: [50, 50, 50], x: feetX + back * 10 * P, y: yy, vx: back * 90, depth: D - 0.25, flip: back > 0, tint: on('certain') ? GOLD : 0xffffff, alpha: 0.8 }, now);
    }
    if (on('flat') && due('flatpuff', moving ? 260 : 700)) {
      fx.anims.play({ frames: S.puff, ms: 70, x: feetX + (fx.rnd() < 0.5 ? -1 : 1) * 9 * P, y: r.y + P, depth: D - 0.2, alpha: 0.8 }, now);
    }
    if (on('regen') && due('regen', 480)) {
      const k = (r.next.regenN = ((r.next.regenN || 0) + 1) % 4);
      fx.anims.play({ frames: [T.plus[k % 2]], ms: 700, x: feetX + [-9, 7, -4, 10][k] * P, y: feetY - [20, 30, 36, 14][k] * P, vy: -36, depth: D + 0.3, fade: 260 }, now);
    }
    if (on('gof')) {
      if (r.stacks > r.lastStacks) {
        fx.anims.play({ frames: [T.upArrow], ms: 620, x: hx + sgn * 10 * P, y: hy - 6 * P, vy: -60, depth: D + 0.5, fade: 200 }, now);
        fx.anims.play({ frames: S.twkSeq, ms: 45, x: hx - sgn * 8 * P, y: hy, depth: D + 0.5, tint: 0xd6ff8a }, now);
      }
      if (due('gof', 340)) {
        const k = (r.next.gofN = ((r.next.gofN || 0) + 1) % 5);
        fx.anims.play({ frames: S.twkSeq, ms: 55, x: feetX + [-12, 11, -6, 14, 2][k] * P, y: feetY - [12, 26, 40, 8, 48][k] * P, depth: D + 0.3, tint: k % 2 ? 0xd6ff8a : GOLD }, now);
      }
    }
    r.lastStacks = r.stacks;
  }

  // Floor marks under fighters (flat dust ring, six-feet stickers are the zone's job). Called with the floor graphics.
  drawFloor(fl, r, now) {
    if (!r.alive || !has(r, 'flat')) return;
    // FLATTENED: a ring of kicked-up dust round the pancake (GameScene squashes the sprite itself)
    const k = Math.floor(now / 200) % 2;
    fl.ink(0x9c9082, 0.5).disc(r.x, r.y + P, 17 * P, 4 * P);
    fl.ink(0xf3ece0, 0.95).dashes(r.x, r.y + P, 20 * P, 5 * P, 14, 0.6, k * 0.035, 1);
    fl.ink(0xd9cfc0, 0.9).dashes(r.x, r.y, 23 * P, 6 * P, 10, 0.35, 0.5 - k * 0.05, 1);
  }

  // An outline glow. With the fighter's own sprite (GameScene may pass `sprite` in syncFighter) it is a crisp 1-art-px
  // rim: four copies of the current frame, solid-tinted, one art pixel out in each direction, behind the sprite.
  // Without it, a dashed rim around a generic bobblehead silhouette.
  glow(r, color, now) {
    const spr = r.sprite;
    const pulse = Math.floor(now / 120) % 3;
    if (spr && spr.frame && spr.visible) {
      const offs = [[P, 0], [-P, 0], [0, P], [0, -P]];
      for (let i = 0; i < 4; i += 1) {
        const im = this.ghost(r, `gl${i}`, spr);
        if (!im) break;
        im.setPosition(spr.x + offs[i][0], spr.y + offs[i][1]).setDepth(spr.depth - 0.05).setTintFill(color).setAlpha(pulse === 2 ? 0.6 : 0.95);
      }
      return;
    }
    const T = this.fx.art.T;
    this.piece(r, 'gh', T.armorHead[pulse === 2 ? 1 : 0], Math.round(r.hx), Math.round(r.hy), r.depth - 0.3, false, 0.9);
    this.piece(r, 'gb', T.armorBody[pulse === 2 ? 1 : 0], snap(r.x), snap(r.y - r.z + P), r.depth - 0.31, false, 0.9);
  }

  // ------------------------------------------------------------------ immediate-mode sprite bookkeeping
  piece(r, key, frame, x, y, depth, flip = false, alpha = 1, tint) {
    let im = r.pieces.get(key);
    if (!im) {
      im = this.fx.ovPool.take(frame, depth);
      if (!im) return null;
      r.pieces.set(key, im);
    } else if (im.frame.name !== frame) im.setFrame(frame);
    im.__t = this.tick;
    if (im.flipX !== flip) im.setFlipX(flip);
    if (im.alpha !== alpha) im.setAlpha(alpha);
    if (tint !== undefined && im.tintTopLeft !== tint) im.setTint(tint);
    im.setPosition(x, y);
    if (im.depth !== depth) im.setDepth(depth);
    return im;
  }

  // a copy of the fighter's own sprite frame (outline glow); comes from the ghost pool
  ghost(r, key, spr) {
    let im = r.pieces.get(key);
    if (!im) {
      im = this.fx.ghostPool.take(this.fx.art.S.p1, spr.depth);
      if (!im) return null;
      im.__ghost = true;
      r.pieces.set(key, im);
    }
    im.__t = this.tick;
    if (im.texture.key !== spr.texture.key || im.frame.name !== spr.frame.name) im.setTexture(spr.texture.key, spr.frame.name);
    im.setOrigin(spr.originX, spr.originY).setFlip(spr.flipX, false).setScale(spr.scaleX, spr.scaleY);
    return im;
  }

  // return every piece this fighter did not touch this frame
  sweep(r) {
    for (const [key, im] of r.pieces) {
      if (im.__t === this.tick) continue;
      r.pieces.delete(key);
      if (im.__ghost) { im.__ghost = false; im.setTexture(this.fx.art.key, this.fx.art.S.p1); this.fx.ghostPool.give(im); } else this.fx.ovPool.give(im);
    }
    for (const n of Object.keys(r.since)) if (!has(r, n) || !r.alive) delete r.since[n];
  }

  releaseAll(r) {
    this.tick += 1;
    this.sweep(r);
  }
}

export { HEAD_R };

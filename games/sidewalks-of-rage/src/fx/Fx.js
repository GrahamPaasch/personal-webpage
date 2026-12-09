// World-space effects (contract: specs/007-v3-curve-heroes-skill/client-contracts.md, "src/fx/Fx.js").
// GameScene tells it what happened; it owns every display object and its lifetime.
//
// Hit-feel rules (owner feedback): no full-sprite white blobs; sparks are small, crisp, 2-4 frames of pixel shapes
// sized by hit weight; block / parry / counter / back / guard break / grab / KO each have their own shape; damage
// numbers are small pixel digits, merged per victim, capped; anything that does not involve the local player
// (`mine` false) is one size smaller and dimmer, and a crowded moment sheds bystander particles first.
// Budget: every sprite comes from pools built at construction (one atlas texture, one batch); particles are capped.
//
// Depths: floor marks 2 (under GameScene's team rings at 4), floor sprites 3-5, status overlays at the fighter's
// own depth (feet y) +- a hair, standing zone furniture at its feet y, sparks / numbers / callouts 1400-1599.
//
// Optional extras GameScene may pass (all backwards compatible):
//   hit({ ..., victim: id, toMe: bool })   exact per-victim merging; red numbers for damage the local player takes
//   ko({ ..., victim: id, mine: bool })    bystander KOs get a compact burst
//   syncFighter(id, { ..., sprite })       the fighter's Phaser sprite: true 1-art-px outline glows and afterimages
import { PIXEL, STAGE, STATUS_FX } from '../shared/tuning.js';
import { HF, ST } from '../shared/roster.js';
import { SPECIALS } from '../shared/specials.js';
import { buildArt } from './art.js';
import TextFx, { CLS } from './text.js';
import Floor from './floor.js';
import { Pool, Anims, Particles } from './pool.js';
import StatusFx, { has } from './status.js';
import ZoneFx from './zones.js';
import { TEAM_HEX } from './draw.js';

const P = PIXEL;
const EY = 0.55;
let UID = 0;

export const DEPTH = { FLOOR: 2, STICKER: 3.5, AIR: 1405, SPARK: 1450, ACCENT: 1470, MINE: 1480 };
const MAX_PARTICLES = 48;
const WHITE = 0xffffff; const GOLD = 0xffd23f; const GOLD_L = 0xfff2a8; const DANGER = 0xff4d5a;
const GUARD = 0x8fb4ff; const GUARD_L = 0xdbe8ff; const DUST = 0xd9cfc0; const DUST_L = 0xf3ece0; const ICE = 0xb8dcff;
const CHIP = 0x5dff8a; const FOG_L = 0xdde7f2;
const team = (f) => (f === 'rogan' ? 'rogan' : 'fauci');
const SLOW_WIND = (STATUS_FX && STATUS_FX.HEDGED_WINDUP) || 1.5;

export default class Fx {
  constructor(scene) {
    this.scene = scene;
    this.uid = ++UID;
    this.now = 0;
    this.seed = 12345;
    this.art = buildArt(scene);
    const key = this.art.key;
    const S = this.art.S;
    this.floor = new Floor(scene, DEPTH.FLOOR);
    this.air = new Floor(scene, DEPTH.AIR);
    this.pool = new Pool(scene, key, S.p1, 150);        // one-shot effects
    this.partPool = new Pool(scene, key, S.p1, MAX_PARTICLES);
    this.ovPool = new Pool(scene, key, S.p1, 120);      // status overlays
    this.zonePool = new Pool(scene, key, S.p1, 100);    // zone furniture, projectiles
    this.ghostPool = new Pool(scene, key, S.p1, 28);    // copies of fighter frames (outline glows, afterimages)
    this.anims = new Anims(this.pool);
    this.parts = new Particles(this.partPool, [S.p1, S.p2], MAX_PARTICLES);
    this.fighters = new Map();
    this.status = new StatusFx(this);
    this.zones = new ZoneFx(this);
    this.text = new TextFx(this);
    this.rings = [];       // expanding floor rings (slams, area bursts)
    this.ghosts = [];      // afterimages
    this.recent = [];      // spark timestamps: how busy the street is right now
  }

  // ------------------------------------------------------------------ hits
  hit(o = {}) {
    const now = this.now;
    const S = this.art.S;
    const f = o.flags | 0;
    const mine = Boolean(o.mine);
    const dir = o.dir < 0 ? -1 : 1;
    const fac = team(o.faction);
    const TH = TEAM_HEX[fac];
    const rec = this.victim(o.victim, o.x, o.y);
    const z = rec ? rec.z : Math.max(0, o.z || 0);
    const ground = o.y - z;
    const hy = rec ? rec.hy : ground - 38 * P;
    const cx = o.x - dir * (5 + this.rnd() * 3) * P;
    const cy = ground + (hy - ground) * 0.58 + (this.rnd() - 0.5) * 5 * P;
    const dmg = Math.max(0, Number(o.dmg) || 0);
    const load = this.load(now);
    const crowd = load > 5;
    const far = !mine && this.offCentre(o.x) > 420;
    const a = mine ? 1 : crowd || far ? 0.55 : 0.75;
    const D = mine ? DEPTH.MINE : DEPTH.SPARK;
    const flip = dir < 0;
    const play = (frames, ms, x = cx, y = cy, extra = {}) => this.anims.play({ frames, ms, x, y, depth: D, flip, alpha: a, ...extra }, now);
    const bits = (n) => (mine ? n : crowd || far ? 0 : Math.ceil(n / 2));
    this.recent.push(now);

    if (f & HF.PARRY) {
      play(S.parry, [70, 50, 45, 45, 40], o.x - dir * 8 * P, cy, { flip: false });
      this.spray(o.x - dir * 8 * P, cy, bits(4), [WHITE, GUARD], -dir, 150, D);
      return;
    }
    if (f & HF.GUARD_BREAK) {
      play(S.guardBreak, [70, 55, 55, 60, 70], o.x - dir * 6 * P, cy, { flip: false });
      this.spray(o.x - dir * 6 * P, cy, bits(6), [GUARD, GUARD_L, DANGER], 0, 170, D);
    } else if (f & HF.BLOCKED) {
      play(S.block, [50, 45, 45, 40], o.x - dir * 9 * P, cy);
      this.spray(o.x - dir * 11 * P, cy, bits(3), [GUARD_L, WHITE], -dir, 130, D);
      return; // chip damage shows on the HP bar; a number here would only add clutter
    } else if (f & HF.GRAB) {
      if (dmg >= 6) play(S.light[fac], [55, 40, 40, 35]); else play(S.squeeze[fac], [70, 80], o.x, cy, { flip: false });
    } else if (f & HF.PROJECTILE) {
      play(S.proj, [50, 45, 45, 45]);
      this.spray(cx, cy, bits(3), [CHIP, WHITE], dir, 120, D);
    } else {
      const heavy = (f & (HF.HEAVY | HF.KO)) || dmg >= 13;
      let tier = dmg <= 3 && !heavy ? 0 : heavy ? 2 : 1;
      if (!mine && tier > 0 && !(f & HF.KO)) tier -= 1;
      if (tier === 2) {
        play(S.heavy[fac], [mine ? 90 : 60, 45, 45, 45]);
        this.spray(cx, cy, bits(5), [TH.light, WHITE, TH.main], dir, 190, D);
      } else if (tier === 1) {
        play(S.light[fac], [55, 40, 40, 35]);
        this.spray(cx, cy, bits(2), [TH.light, WHITE], dir, 140, D);
      } else play(S.tiny[fac], [45, 40, 40]);
    }

    // one accent at most, in priority order
    if (f & HF.KO) {
      this.anims.play({ frames: S.shock, ms: [45, 50, 55, 70], x: cx, y: cy, depth: D - 1, alpha: mine ? 1 : 0.7 }, now);
      this.spray(cx, cy, mine ? 6 : 3, [TH.main, TH.light, WHITE], dir, 240, D);
    } else if (f & HF.COUNTER) {
      this.anims.play({ frames: S.counter, ms: [50, 45, 45, 50], x: cx, y: cy, depth: D - 1, alpha: a }, now);
      const bx = rec ? rec.hx : o.x;
      const by = (rec ? rec.hy : hy) - 15 * P;
      this.anims.play({ frames: S.bang, ms: [70, 480], x: bx, y: by, vy: -18, depth: D + 2, alpha: mine ? 1 : 0.8, fade: 160, follow: null }, now);
    } else if ((f & HF.BACK) && !(f & HF.BLOCKED)) {
      this.anims.play({ frames: S.back[fac], ms: [50, 50, 60], x: o.x, y: cy, depth: D - 1, flip, alpha: a }, now);
    }

    // the number
    if (dmg > 0 && !(f & HF.BLOCKED)) {
      const toMe = Boolean(o.toMe);
      const cls = mine ? (toMe ? CLS.TO_ME : CLS.BY_ME) : CLS.OTHER;
      const key = rec ? `f${rec.id}` : `b${Math.round(o.x / 64)}:${Math.round(o.y / 40)}`;
      this.text.number(key, cls, dmg, o.x + dir * 16 * P, hy - 3 * P, rec, dir);
    }
  }

  // ------------------------------------------------------------------ KO word
  ko(o = {}) {
    const rec = this.victim(o.victim, o.x, o.y);
    const who = rec ? rec.id : Math.round(o.x);
    const hy = rec ? rec.hy : o.y - 38 * P;
    const small = o.mine === false;
    this.text.ko(who, o.x, hy - (small ? 18 : 22) * P, team(o.faction), String(o.word || 'KO'), small);
  }

  callout(x, y, text, color) { this.text.callout(x, y, text, color); }

  // ------------------------------------------------------------------ specials: wind-up aura + telegraph
  special(o = {}) {
    const now = this.now;
    const S = this.art.S;
    const fac = team(o.faction);
    const TH = TEAM_HEX[fac];
    const facing = o.facing < 0 ? -1 : 1;
    const rec = this.findFighter(o.x, o.y, o.type);
    this.anims.play({ frames: S.aura[fac], ms: [60, 90, 120], x: o.x, y: o.y + P, depth: DEPTH.STICKER }, now);
    for (let i = 0; i < 5; i += 1) {
      this.parts.emit({ x: o.x + (i - 2) * 6 * P + (this.rnd() - 0.5) * 2 * P, y: o.y - (4 + this.rnd() * 10) * P, vx: 0, vy: -(110 + this.rnd() * 90), g: 0, life: 260 + i * 40, tint: i % 2 ? TH.light : WHITE, big: i === 2, depth: (rec ? rec.depth : o.y) + 0.5 }, now);
    }
    if (rec) rec.sp = { type: o.type, sp: SPECIALS[o.type] || null, t0: now, facing, x: o.x, y: o.y, fac, fired: false, sawWind: false, prog: 0 };
  }

  // per-frame telegraph while the wind-up runs; the release flourish when it turns into the active phase
  drawSpecial(r, now, dt) {
    const q = r.sp;
    if (!q) return;
    const sp = q.sp;
    const age = now - q.t0;
    const wind = (sp ? sp.windup : 400) * (q.slow ? SLOW_WIND : 1);
    const st = r.state;
    // wind-up progress the way the sim counts it: a HEDGED fighter winds up STATUS_FX.HEDGED_WINDUP times slower
    if (has(r, 'hedged')) q.slow = true;
    q.prog += dt / Math.max(1, (sp ? sp.windup : 400) * (has(r, 'hedged') ? SLOW_WIND : 1));
    if (st === ST.WINDUP) q.sawWind = true;
    const released = q.sawWind && st !== ST.WINDUP;
    // knocked out of it (hit during the wind-up, grabbed, dodging...): the telegraph goes away at once
    const broken = st !== ST.WINDUP && st !== ST.STRIKE && st !== ST.RECOVER && (q.sawWind || (st !== ST.IDLE && st !== ST.WALK));
    if (!r.alive || broken || age > wind + 1600 || (!q.sawWind && age > wind + 150)) { r.sp = null; return; }
    if (released) { if (!q.fired) { q.fired = true; this.release(r, q, now); } if (age > wind + 120) r.sp = null; return; }
    if (!sp) return;
    const TH = TEAM_HEX[q.fac];
    const p = Math.min(1, q.prog);
    const fl = this.floor;
    const blink = Math.floor(now / 70) % 2;
    const x = r.x; const y = r.y; const dir = r.facing < 0 ? -1 : 1;
    if (sp.kind === 'strike' && sp.ko) {
      // SAFE & EFFECTIVE*: the instant-KO lane, loud and red
      const len = (sp.lunge || 0) + (sp.reach || 120);
      const h = (sp.depth || 26) * 1.4;
      fl.ink(DANGER, 0.18).wedge(x + dir * 10 * P, y, h, x + dir * len, h, p);
      fl.ink(DANGER, blink ? 0.95 : 0.6).dline(x + dir * 10 * P, y - h, x + dir * len, y - h, 3, 2, Math.floor(now / 50) * dir);
      fl.dline(x + dir * 10 * P, y + h, x + dir * len, y + h, 3, 2, Math.floor(now / 50) * dir);
    } else if (sp.kind === 'dash') {
      // a committed straight line: chevrons marching down the lane (gold for a certainty charge)
      const len = ((sp.dashSpeed || 800) * (sp.active || 400)) / 1000 + (sp.reach || 60);
      const col = sp.certain ? GOLD : TH.light;
      fl.ink(col, 0.14).wedge(x + dir * 8 * P, y, 9 * P, x + dir * len, 9 * P, 1);
      const n = Math.floor(len / (16 * P));
      for (let i = 0; i < n; i += 1) {
        const k = (i + ((now / 90) % 1)) / n;
        if (k > p * 1.2) continue;
        const cx = x + dir * (12 * P + k * (len - 12 * P));
        fl.ink(col, 0.85).line(cx - dir * 3 * P, y - 5 * P, cx, y, 1);
        fl.line(cx, y, cx - dir * 3 * P, y + 5 * P, 1);
      }
    } else if (sp.kind === 'cone') {
      const range = sp.range || 220; const h = sp.depth || 60;
      fl.ink(TH.main, 0.2).wedge(x + dir * 12 * P, y, 12, x + dir * range, h, p);
      fl.ink(TH.light, 0.8).dline(x + dir * 12 * P, y - 12, x + dir * range, y - h, 2, 2, Math.floor(now / 60));
      fl.dline(x + dir * 12 * P, y + 12, x + dir * range, y + h, 2, 2, Math.floor(now / 60));
    } else if (sp.kind === 'slam') {
      const lx = x + dir * (sp.leap || 160); const rr = sp.radius || 110;
      fl.ink(TH.main, 0.9).dashes(lx, y, rr, rr * EY, 16, 0.5, now / 2000, 1);
      fl.ink(TH.dark, 0.2).disc(lx, y, rr * p, rr * EY * p);
    } else if (sp.kind === 'area') {
      const rr = sp.radius || (sp.zone && sp.zone.radius) || 0;
      if (rr > 0) {
        if (sp.gaze) {
          // MASS FORMATION: the spiral spreads out to the edge as the wind-up runs
          fl.ink(TH.light, 0.95).spiral(x, y, rr, rr * EY, 3, p, -now / 1400, 1);
          fl.ink(TH.main, 0.9).spiral(x, y + P, rr, rr * EY, 3, p, -now / 1400, 1);
          fl.ink(TH.main, 0.6).dashes(x, y, rr, rr * EY, 24, 0.4, now / 3000, 1);
        } else {
          fl.ink(TH.main, sp.zone ? 0.5 : 0.85).dashes(x, y, rr, rr * EY, 22, 0.5, now / 2600, 1);
          if (!sp.zone) fl.ink(TH.dark, 0.16).disc(x, y, rr * p, rr * EY * p);
        }
      }
      if (sp.zone && sp.zone.k === 'caveat' && Math.floor(age / 260) !== Math.floor((age - dt) / 260)) {
        // "Well... it's complicated": hedge marks puff off him while he winds up
        this.anims.play({ frames: [this.art.W.caveatStar], ms: 520, x: x + (this.rnd() - 0.5) * 20 * P, y: r.hy - 8 * P, vy: -40, depth: r.depth + 0.5, fade: 200, alpha: 0.9 }, now);
      }
    }
  }

  release(r, q, now) {
    const sp = q.sp;
    if (!sp) return;
    const W = this.art.W;
    const TH = TEAM_HEX[q.fac];
    const x = r.x; const y = r.y; const dir = r.facing < 0 ? -1 : 1;
    if (sp.kind === 'area' && sp.radius > 0) {
      this.ring(x, y, sp.radius * 0.25, sp.radius, 300, TH.light, 2);
      this.ring(x, y, sp.radius * 0.15, sp.radius * 0.8, 260, WHITE, 1);
      let pieces = null;
      if (r.type === 'biden') pieces = [W.miniMask];
      else if (r.type === 'musk') pieces = W.capsBits;
      else if (r.type === 'walensky') pieces = [W.pushArrow];
      if (pieces) {
        const n = 8;
        for (let i = 0; i < n; i += 1) {
          const ang = (i / n) * Math.PI * 2 + 0.2;
          const v = 260 + (i % 3) * 40;
          const arrow = pieces[0] === W.pushArrow;
          this.anims.play({ frames: [pieces[i % pieces.length]], ms: 420, x: x + Math.cos(ang) * 10 * P, y: y - 14 * P + Math.sin(ang) * 6 * P, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v * EY - (arrow ? 0 : 60), ay: arrow ? 0 : 420, depth: y + 1, flip: arrow && Math.cos(ang) < 0, fade: 160, tint: r.type === 'musk' ? (i % 2 ? WHITE : TH.light) : undefined }, now);
        }
      }
    } else if (sp.kind === 'cone') {
      const waves = W.wave;
      for (let i = 0; i < 3; i += 1) this.anims.play({ frames: [waves[i]], ms: 260, delay: i * 80, x: x + dir * 18 * P, y: r.hy + 2 * P, vx: dir * 520, depth: DEPTH.SPARK, flip: dir < 0, fade: 120 }, now);
    } else if (sp.kind === 'dash') {
      this.ring(x, y, 10, 70, 200, sp.certain ? GOLD : TH.light, 1);
    } else if (sp.kind === 'area' && sp.self) {
      // a self buff (GAIN OF FUNCTION): arrows and sparkles off the top
      for (let i = 0; i < 3; i += 1) this.anims.play({ frames: [this.art.T.upArrow], ms: 560, delay: i * 90, x: x + (i - 1) * 9 * P, y: r.hy - 10 * P, vy: -70, depth: r.depth + 0.5, fade: 180 }, now);
    }
  }

  // ------------------------------------------------------------------ one-shot events
  event(kind, d = {}) {
    const now = this.now;
    const S = this.art.S;
    const W = this.art.W;
    const fac = team(d.faction);
    const TH = TEAM_HEX[fac];
    const x = Number(d.x) || 0; const y = Number(d.y) || 0;
    const rec = kind === 'boxhit' && d.id !== undefined ? this.fighters.get(d.id) : d.id !== undefined && this.fighters.has(d.id) ? this.fighters.get(d.id) : this.findFighter(x, y);
    const body = rec ? rec.y - rec.z - 24 * P : y - 24 * P;
    switch (kind) {
      case 'slam': {
        const r = d.r || 110;
        this.ring(x, y, r * 0.2, r, 320, DUST_L, 2);
        this.ring(x, y, r * 0.1, r * 0.75, 260, TH.light, 1);
        this.anims.play({ frames: W.curve, ms: [70, 70, 80, 320], x, y: y + P, depth: y + 1, fade: 220 }, now);
        for (let i = 0; i < 8; i += 1) {
          const ang = (i / 8) * Math.PI * 2;
          this.anims.play({ frames: S.puff, ms: [60, 70, 80, 90], x: x + Math.cos(ang) * r * 0.75, y: y + Math.sin(ang) * r * EY * 0.75, vx: Math.cos(ang) * 60, depth: y + Math.sin(ang) * r * EY * 0.75 + 1 }, now);
        }
        this.spray(x, y - 4 * P, 5, [DUST, DUST_L], 0, 200, y + 2, -1);
        break;
      }
      case 'boom': this.boom(d, now); break;
      case 'counter': {
        this.anims.play({ frames: S.counter, ms: [50, 45, 45, 50], x, y: body, depth: DEPTH.ACCENT }, now);
        if (rec) this.anims.play({ frames: S.bang, ms: [70, 480], x: rec.hx, y: rec.hy - 15 * P, vy: -18, depth: DEPTH.ACCENT + 1, fade: 160 }, now);
        this.spray(x, body, 4, [GOLD, GOLD_L], 0, 170, DEPTH.ACCENT);
        break;
      }
      case 'grab':
        this.anims.play({ frames: S.grab[fac], ms: [60, 50, 50, 90], x, y: body, depth: DEPTH.ACCENT }, now);
        break;
      case 'throw': {
        const dir = d.facing < 0 ? -1 : 1;
        this.anims.play({ frames: S.swoosh[fac], ms: [50, 55, 70], x, y: body + 4 * P, flip: dir < 0, depth: DEPTH.SPARK }, now);
        break;
      }
      case 'tech':
        this.anims.play({ frames: S.gshock, ms: [50, 60, 70], x, y: y + P, depth: DEPTH.STICKER }, now);
        for (const s of [-1, 1]) this.anims.play({ frames: S.puff, ms: [50, 60, 70, 80], x: x + s * 10 * P, y: y + P, vx: s * 90, depth: y + 0.5, flip: s < 0 }, now);
        this.anims.play({ frames: S.twkSeq, ms: 40, x, y: body, depth: DEPTH.SPARK, tint: TH.light }, now);
        break;
      case 'dodge': {
        const dir = d.facing < 0 ? -1 : 1;
        if (!this.afterimage(rec, TH.main, 0.34)) this.anims.play({ frames: W.ghost, ms: [60, 60, 70], x, y: y + P, depth: y - 1, tint: TH.main, alpha: 0.3, flip: dir < 0 }, now);
        this.anims.play({ frames: S.puff, ms: [50, 60, 70, 80], x: x - dir * 4 * P, y: y + P, depth: y + 0.5 }, now);
        for (let i = 0; i < 2; i += 1) this.anims.play({ frames: S.streak, ms: [50, 50, 50], x: x - dir * 8 * P, y: y - (14 + i * 14) * P, vx: -dir * 120, flip: dir > 0, depth: y + 0.4, alpha: 0.8 }, now);
        break;
      }
      case 'promote': {
        this.anims.play({ frames: S.pillar, ms: [90, 90, 120], x, y: y + P, depth: y + 0.6, tint: TH.light, alpha: 0.6 }, now);
        const badge = fac === 'fauci' ? W.verified : W.onAir;
        const hy = rec ? rec.hy : y - 38 * P;
        this.anims.play({ frames: [badge[0], badge[1], badge[0], badge[1], badge[0], badge[1]], ms: [80, 200, 200, 200, 200, 300], x, y: hy - 22 * P, vy: -8, depth: DEPTH.ACCENT, fade: 200 }, now);
        for (let i = 0; i < 4; i += 1) this.anims.play({ frames: S.twkSeq, ms: 50, delay: i * 70, x: x + (i - 1.5) * 9 * P, y: y - (10 + i * 9) * P, vy: -40, depth: DEPTH.SPARK, tint: i % 2 ? GOLD : TH.light }, now);
        break;
      }
      case 'errand': {
        const hy = rec ? rec.hy : y - 38 * P;
        this.anims.play({ frames: [W.plusOne[fac]], ms: 900, x, y: hy - 18 * P, vy: -42, depth: DEPTH.ACCENT, fade: 300 }, now);
        for (let i = 0; i < 3; i += 1) this.anims.play({ frames: S.twkSeq, ms: 45, delay: i * 60, x: x + (i - 1) * 11 * P, y: hy - (8 + (i % 2) * 6) * P, depth: DEPTH.SPARK, tint: i % 2 ? WHITE : TH.light }, now);
        break;
      }
      case 'mount':
        this.anims.play({ frames: S.gshock, ms: [50, 60, 70], x, y: y + P, depth: DEPTH.STICKER }, now);
        for (let i = 0; i < 3; i += 1) this.anims.play({ frames: [S.note[i % 2]], ms: 800, delay: i * 140, x: x + (i - 1) * 12 * P, y: y - 44 * P, vx: (i - 1) * 18, vy: -50, depth: DEPTH.SPARK, tint: i === 1 ? WHITE : TH.light, fade: 260 }, now);
        break;
      case 'dismount':
        this.anims.play({ frames: S.gshock, ms: [50, 60, 70], x, y: y + P, depth: DEPTH.STICKER }, now);
        for (const s of [-1, 1]) this.anims.play({ frames: S.puff, ms: [60, 70, 80, 90], x: x + s * 9 * P, y: y + P, vx: s * 70, depth: y + 0.5 }, now);
        this.spray(x, y - 10 * P, 3, [DUST, DUST_L], 0, 160, y + 1);
        break;
      case 'spawn':
        this.anims.play({ frames: S.pillar, ms: [80, 90, 130], x, y: y + P, depth: y + 0.6, tint: TH.light, alpha: 0.6 }, now);
        this.anims.play({ frames: S.gshock, ms: [60, 70, 80], x, y: y + P, depth: DEPTH.STICKER }, now);
        for (let i = 0; i < 3; i += 1) this.anims.play({ frames: S.twkSeq, ms: 45, delay: 60 + i * 60, x: x + (i - 1) * 12 * P, y: y - (12 + i * 10) * P, depth: DEPTH.SPARK, tint: TH.light }, now);
        break;
      case 'boxhit': {
        if (rec) rec.boxShakeUntil = now + 170;
        const bx = rec ? rec.x : x; const by = rec ? rec.y : y;
        for (let i = 0; i < 2; i += 1) {
          const s = this.rnd() < 0.5 ? -1 : 1;
          this.anims.play({ frames: [W.plank[i % 3]], ms: 420, x: bx + s * 16 * P, y: by - (20 + this.rnd() * 20) * P, vx: s * (120 + this.rnd() * 80), vy: -160, ay: 900, depth: by + 1, tint: 0xd2613c, fade: 140 }, now);
        }
        this.anims.play({ frames: S.tiny.fauci, ms: [40, 40, 40], x: bx + (this.rnd() - 0.5) * 20 * P, y: by - 30 * P, depth: DEPTH.SPARK }, now);
        break;
      }
      case 'dispel':
      case 'debunk': {
        // a certainty charge blew a caveat cloud away (GameScene adds the "NUANCE: DEBUNKED" callout).
        // data: { x, y } plus, when known, zone (or z: the zone id) and id (the charger) / dir
        const zid = d.zone ?? d.z;
        const z = (zid !== undefined && this.zones.map.get(zid)) || this.zones.find(x, y, 'caveat', 320);
        let dir = d.dir < 0 ? -1 : d.dir > 0 ? 1 : 0;
        const charger = d.id !== undefined ? this.fighters.get(d.id) : null;
        if (!dir && charger) dir = charger.facing < 0 ? -1 : 1;
        if (!dir) {
          let best = null; let bd = 400;
          for (const r of this.fighters.values()) if (r.alive && has(r, 'certain')) { const dd = Math.abs(r.x - x); if (dd < bd) { bd = dd; best = r; } }
          dir = best ? (best.facing < 0 ? -1 : 1) : 1;
        }
        const zx = z ? z.x : x; const zy = z ? z.y : y;
        if (z) this.zones.dispel(z, dir, now);
        else for (let i = 0; i < 5; i += 1) this.anims.play({ frames: S.puff, ms: [60, 70, 80, 90], x: x + (i - 2) * 14 * P, y: y + P, vx: dir * 180, depth: y + 1, tint: FOG_L }, now);
        this.ring(zx, zy, 20, (z ? z.r : 150) * 1.1, 280, GOLD, 2);
        this.anims.play({ frames: S.shock, ms: [40, 45, 50, 60], x: zx, y: zy - 26 * P, depth: DEPTH.ACCENT, tint: GOLD_L }, now);
        this.spray(zx, zy - 26 * P, 6, [GOLD, GOLD_L, WHITE], dir, 260, DEPTH.ACCENT);
        break;
      }
      default:
    }
  }

  // a ground marker went off
  boom(d, now) {
    const S = this.art.S;
    const W = this.art.W;
    const kind = d.kind || 'mark';
    const x = Number(d.x) || 0; const y = Number(d.y) || 0; const r = d.r || 70;
    const z = (d.zone !== undefined ? this.zones.map.get(d.zone) : null) || this.zones.find(x, y, kind, 120);
    if (z) { z.boomAt = now; z.boomN = d.n || 0; }
    const caster = z ? z.caster : 'fauci';
    const TH = TEAM_HEX[caster];
    if (kind === 'skymark') {
      this.anims.play({ frames: S.heavy[caster], ms: [70, 45, 45, 50], x, y: y - 8 * P, depth: DEPTH.ACCENT }, now);
      this.ring(x, y, r * 0.2, r, 280, DUST_L, 1);
      const side = z && z.id % 2 ? 1 : -1;
      this.anims.play({ frames: W.falconFly, ms: 90, loop: true, life: 640, x, y: y - 14 * P, vx: side * 260, vy: -330, depth: DEPTH.ACCENT + 1, flip: side < 0, fade: 200 }, now);
      for (let i = 0; i < 3; i += 1) this.anims.play({ frames: W.feather, ms: 160, loop: true, life: 900, x: x + (i - 1) * 8 * P, y: y - (16 + i * 5) * P, vx: (i - 1) * 30, vy: 20, depth: y + 2, fade: 300 }, now);
      for (const s of [-1, 1]) this.anims.play({ frames: S.puff, ms: [60, 70, 80, 90], x: x + s * 12 * P, y: y + P, vx: s * 80, depth: y + 0.5 }, now);
    } else if (kind === 'housemark') {
      this.ring(x, y, r * 0.5, r * 1.3, 300, DUST_L, 2);
      for (let i = 0; i < 6; i += 1) {
        const s = i % 2 ? 1 : -1;
        this.anims.play({ frames: S.puff, ms: [60, 70, 90, 110], x: x + s * (17 + (i >> 1) * 4) * P, y: y + ((i >> 1) - 1) * 2 * P, vx: s * (70 + i * 10), depth: y + 1 }, now);
      }
      if (!d.n) {
        // nobody home: the empty bungalow sits for a beat, then falls apart
        for (let i = 0; i < 5; i += 1) {
          const s = i % 2 ? 1 : -1;
          this.anims.play({ frames: [W.plank[i % 3]], ms: 520, delay: 420, x: x + s * (6 + i * 3) * P, y: y - (12 + i * 7) * P, vx: s * (90 + i * 30), vy: -200, ay: 900, depth: y + 1, tint: i % 2 ? 0xd2613c : 0xeef2f6, fade: 160 }, now);
          this.anims.play({ frames: S.puff, ms: [70, 80, 90, 110], delay: 420, x: x + (i - 2) * 9 * P, y: y + P, depth: y + 1 }, now);
        }
      }
    } else if (kind === 'freezemark') {
      this.anims.play({ frames: [W.stamp], ms: 260, x, y: y - P, vy: -90, depth: y + 1.5, fade: 120 }, now);
      this.anims.play({ frames: [W.stampMark], ms: 1300, x, y, depth: DEPTH.STICKER, fade: 500 }, now);
      this.ring(x, y, r * 0.3, r * 1.1, 260, ICE, 2);
      for (let i = 0; i < 6; i += 1) {
        const ang = -Math.PI / 2 + (i - 2.5) * 0.45;
        this.anims.play({ frames: [W.shard[i % 3]], ms: 460, x, y: y - 10 * P, vx: Math.cos(ang) * 230, vy: Math.sin(ang) * 260, ay: 900, depth: y + 2, fade: 150 }, now);
      }
    } else {
      this.anims.play({ frames: S.heavy[caster], ms: [60, 45, 45, 50], x, y: y - 6 * P, depth: DEPTH.ACCENT, alpha: 0.9 }, now);
      this.ring(x, y, r * 0.3, r, 260, TH.light, 2);
    }
  }

  // ------------------------------------------------------------------ fighters
  syncFighter(id, s = {}) {
    let r = this.fighters.get(id);
    if (!r) {
      r = { id, x: 0, y: 0, z: 0, hx: 0, hy: 0, facing: 1, state: 0, mask: 0, stacks: 0, lastStacks: 0, type: '', faction: 'fauci', alive: true, depth: 0, pieces: new Map(), since: {}, next: {}, vx: 0, vy: 0, px: undefined, py: undefined, fresh: true, stale: 0, sp: null, boxShakeUntil: 0, sprite: null, gone: false };
      this.fighters.set(id, r);
    }
    r.x = Number(s.x) || 0; r.y = Number(s.y) || 0; r.z = Math.max(0, Number(s.z) || 0);
    r.hx = Number.isFinite(s.headX) ? s.headX : r.x;
    r.hy = Number.isFinite(s.headY) ? s.headY : r.y - r.z - 38 * P;
    r.facing = s.facing < 0 ? -1 : 1;
    r.state = s.state | 0;
    r.mask = s.statusMask | 0;
    r.stacks = s.stacks | 0;
    if (s.type) r.type = s.type;
    r.faction = team(s.faction);
    r.alive = s.alive !== false && r.state !== ST.DEAD && r.state !== ST.KO;
    r.depth = r.state === ST.RIDE ? STAGE.WAGON_Y : r.y;
    r.sprite = s.sprite || null;
    r.fresh = true;
  }

  dropFighter(id) {
    const r = this.fighters.get(id);
    if (!r) return;
    r.gone = true;
    this.status.releaseAll(r);
    this.fighters.delete(id);
  }

  syncZones(list) { this.zones.sync(list, this.now); }
  syncProjectiles(list) { this.zones.syncProj(list, this.now); }

  // ------------------------------------------------------------------ frame
  update(now, delta) {
    const dt = Math.max(1, Math.min(100, delta || 16.7));
    this.now = now;
    this.floor.begin();
    this.air.begin();
    this.status.tick += 1;
    for (const r of this.fighters.values()) {
      r.stale = r.fresh ? 0 : r.stale + 1;
      r.fresh = false;
      if (r.px !== undefined) {
        const k = 1000 / dt;
        r.vx = r.vx * 0.5 + (r.x - r.px) * k * 0.5;
        r.vy = r.vy * 0.5 + (r.y - r.py) * k * 0.5;
      }
      r.px = r.x; r.py = r.y;
      if (r.stale < 8 && this.inView(r.x)) {
        this.status.draw(r, now);
        this.status.drawFloor(this.floor, r, now);
        this.drawSpecial(r, now, dt);
      }
      this.status.sweep(r);
    }
    this.zones.draw(now, this.floor, this.air);
    this.zones.drawProj(now, this.floor);
    this.drawRings(now);
    this.updateGhosts(now);
    this.anims.update(now);
    this.parts.update(now, dt);
    this.text.update(now, dt);
    while (this.recent.length && (now - this.recent[0] > 400 || this.recent.length > 32)) this.recent.shift();
  }

  // ------------------------------------------------------------------ helpers
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }

  // sparks in the last 250 ms (a pile-up sheds bystander detail)
  load(now) { let n = 0; for (let i = this.recent.length - 1; i >= 0 && now - this.recent[i] < 250; i -= 1) n += 1; return n; }

  offCentre(x) { const cam = this.scene.cameras && this.scene.cameras.main; return cam ? Math.abs(x - (cam.scrollX + cam.width / 2)) : 0; }

  // is world x (with a margin) inside the camera's view? Off-screen fighters and zones are not drawn at all.
  inView(x, pad = 120) {
    const cam = this.scene.cameras && this.scene.cameras.main;
    if (!cam) return true;
    return x > cam.scrollX - pad && x < cam.scrollX + cam.width + pad;
  }

  // the fighter a hit / KO landed on: by id when GameScene passes it, else the one standing exactly there
  victim(id, x, y) {
    if (id !== undefined && id !== null && this.fighters.has(id)) return this.fighters.get(id);
    return this.findFighter(x, y);
  }

  // nearest fighter standing at (x, y); with a type, a fighter of that type wins over a closer one of another type
  findFighter(x, y, type) {
    let best = null; let bd = 48; let typed = false;
    for (const r of this.fighters.values()) {
      if (r.stale > 8) continue;
      const d = Math.abs(r.x - x) + Math.abs(r.y - y) * 1.5;
      if (d >= 48) continue;
      const match = Boolean(type && r.type === type);
      if ((match && !typed) || (match === typed && d < bd)) { bd = d; best = r; typed = match; }
    }
    return best;
  }

  // n bits flung out of (x, y), biased toward dir (0 = all round); up < 0 flings them upward only
  spray(x, y, n, colors, dir, speed, depth, up = 0) {
    const now = this.now;
    for (let i = 0; i < n && this.parts.room() > 0; i += 1) {
      const base = dir ? (dir > 0 ? 0 : Math.PI) : this.rnd() * Math.PI * 2;
      const ang = dir ? base + (this.rnd() - 0.5) * 1.6 : up < 0 ? -Math.PI / 2 + (this.rnd() - 0.5) * 2.2 : base;
      const v = speed * (0.6 + this.rnd() * 0.6);
      this.parts.emit({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 60, g: 700, life: 170 + this.rnd() * 140, tint: colors[i % colors.length], big: i === 0 && n > 2, depth }, now);
    }
  }

  // an expanding floor ring
  ring(x, y, r0, r1, ms, color, t = 1) {
    if (this.rings.length > 12) this.rings.shift();
    this.rings.push({ x, y, r0, r1, ms, color, t, t0: this.now });
  }

  drawRings(now) {
    const fl = this.floor;
    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const q = this.rings[i];
      const k = (now - q.t0) / q.ms;
      if (k >= 1) { this.rings.splice(i, 1); continue; }
      const e = 1 - (1 - k) * (1 - k);
      const r = q.r0 + (q.r1 - q.r0) * e;
      const a = k < 0.5 ? 1 : k < 0.75 ? 0.6 : 0.3;
      if (k < 0.6) fl.ink(q.color, a).ring(q.x, q.y, r, r * EY, q.t);
      else fl.ink(q.color, a).dashes(q.x, q.y, r, r * EY, 20, 0.5, 0, 1);
    }
  }

  // a team-tinted copy of the fighter's current frame left behind (needs the sprite from syncFighter)
  afterimage(rec, color, alpha) {
    const spr = rec && rec.sprite;
    if (!spr || !spr.frame || !spr.visible) return false;
    const im = this.ghostPool.take(this.art.S.p1, spr.depth - 0.5);
    if (!im) return false;
    im.setTexture(spr.texture.key, spr.frame.name).setOrigin(spr.originX, spr.originY).setFlip(spr.flipX, false).setScale(spr.scaleX, spr.scaleY)
      .setPosition(spr.x, spr.y).setTintFill(color).setAlpha(alpha);
    this.ghosts.push({ im, t0: this.now, ms: 210, alpha });
    return true;
  }

  updateGhosts(now) {
    for (let i = this.ghosts.length - 1; i >= 0; i -= 1) {
      const g = this.ghosts[i];
      const k = (now - g.t0) / g.ms;
      if (k >= 1) { g.im.setTexture(this.art.key, this.art.S.p1); this.ghostPool.give(g.im); this.ghosts.splice(i, 1); continue; }
      g.im.setAlpha(g.alpha * (k < 0.4 ? 1 : k < 0.7 ? 0.6 : 0.3));
    }
  }

  // ------------------------------------------------------------------ harness / lifecycle
  reset() {
    this.anims.clear();
    this.parts.clear();
    this.zones.clear();
    for (const r of this.fighters.values()) { this.status.releaseAll(r); }
    this.fighters.clear();
    for (const g of this.ghosts) { g.im.setTexture(this.art.key, this.art.S.p1); this.ghostPool.give(g.im); }
    this.ghosts.length = 0;
    this.rings.length = 0;
    this.recent.length = 0;
    this.text.clear();
    this.floor.begin(); this.air.begin();
    this.seed = 12345;
  }

  stats() {
    return {
      anims: this.anims.list.length, particles: this.parts.list.length, numbers: this.text.live,
      pools: { fx: this.pool.used, part: this.partPool.used, ov: this.ovPool.used, zone: this.zonePool.used, ghost: this.ghostPool.used },
      fighters: this.fighters.size, zones: this.zones.map.size, projectiles: this.zones.projs.size, atlas: this.art.size
    };
  }

  destroy() {
    this.reset();
    for (const p of [this.pool, this.partPool, this.ovPool, this.zonePool, this.ghostPool]) p.destroy();
    this.floor.destroy(); this.air.destroy();
    this.text.destroy();
  }
}


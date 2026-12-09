// Effects harness: src/fx/Fx.js driven by scripted loops on real fighter sheets over the street. See fx.html for the
// query params. Not part of the production build (vite only bundles index.html).
//
// The harness stands in for GameScene: it places sprites exactly like GameScene.update (feet anchor, flip, flat /
// gain-of-function scaling, head position from the sheet meta), draws the same shadow + team ring + HP bar, and calls
// the Fx API the way GameScene does. Time is a demo clock: deterministic (fixed 60 Hz steps), loopable, freezable.
import Phaser from 'phaser';
import Fx from '../src/fx/Fx.js';
import { buildSheet, hasArt, FW, FH, AX, AY, COLS, FRAMES, FI } from '../src/art/sprites.js';
import { frameFor, facingTransform } from '../src/art/frames.js';
import { createStage } from '../src/art/stage/index.js';
import { PIXEL, STAGE } from '../src/shared/tuning.js';
import { ST, AK, HF, STATUSES, TYPES } from '../src/shared/roster.js';
import { SPECIALS } from '../src/shared/specials.js';

const P = PIXEL;
const q = new URLSearchParams(window.location.search);
const num = (k, d) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Number(q.get(k)) : d);
const OPT = {
  demo: q.get('demo') || 'hits', at: q.has('at') ? num('at', 0) : null, speed: num('speed', 1), labels: q.get('labels') !== '0',
  bg: q.get('bg') || 'street', x: num('x', 1560), w: num('w', 960), h: num('h', 540), n: num('n', 30), hud: q.get('hud') !== '0',
  mine: q.get('mine') || '1', spr: q.get('spr') !== '0', zone: q.get('zone') || '', fx: q.get('fx') || 'hit',
  flags: q.get('flags') || '', dmg: num('dmg', 9), status: q.get('status') || '', kind: q.get('kind') || '', type: q.get('type') || '',
  ev: q.get('ev') || ''
};
const SB = Object.fromEntries(STATUSES.map((s, i) => [s, 2 ** i]));
const sbit = (name) => SB[name] || 0;
const flagsOf = (s) => s.split(/[,|+ ]/).filter(Boolean).reduce((m, k) => m | (HF[k.toUpperCase()] || 0), 0);
const OTHER = { fauci: 'rogan', rogan: 'fauci' };
const TEAM = { fauci: 0x2ec4c6, rogan: 0xf0842c };

// ------------------------------------------------------------------------------------------------ demos
// Each demo builds fighters / zones / projectiles with the helpers and returns { period, at: [[ms, fn], ...] }.
// Times are ms within the loop; a cycle restarts everything that is timed.
const DEMOS = {
  // every kind of hit, side by side; mine=0 shows the bystander versions, mine=mix alternates
  hits(H) {
    const row = [
      ['LIGHT', { dmg: 6 }], ['HEAVY', { dmg: 16, flags: HF.HEAVY }], ['COUNTER', { dmg: 12, flags: HF.COUNTER | HF.HEAVY }],
      ['BACK', { dmg: 8, flags: HF.BACK }], ['BLOCK', { dmg: 2, flags: HF.BLOCKED, block: true }], ['PARRY', { dmg: 0, flags: HF.PARRY, block: true }],
      ['GUARD BREAK', { dmg: 3, flags: HF.BLOCKED | HF.GUARD_BREAK, block: true }], ['GRAB', { dmg: 3, flags: HF.GRAB, held: true }],
      ['CHIP SHOT', { dmg: 8, flags: HF.PROJECTILE | HF.SPECIAL }], ['KO', { dmg: 22, flags: HF.KO | HF.HEAVY, ko: true }]
    ];
    const at = [];
    const wide = OPT.w >= 1600;
    const cols = wide ? row.length : 5;
    const span = wide ? (OPT.w - 340) / (cols - 1) : 190;
    row.forEach(([label, h], i) => {
      const col = i % cols; const line = Math.floor(i / cols);
      const x = H.cx - (span * (cols - 1)) / 2 + col * span; const y = wide ? 470 : 410 + line * 100;
      const v = H.fighter({ type: i % 2 ? 'fauci' : 'rogan', x, y, facing: -1, label });
      const mine = OPT.mine === 'mix' ? i % 2 === 0 : OPT.mine !== '0';
      at.push([300, () => H.hitOn(v, { ...h, dir: 1, mine })]);
      if (!h.ko && !h.block) at.push([700, () => H.hitOn(v, { ...h, dir: 1, mine, dmg: h.dmg ? Math.max(1, h.dmg - 2) : 0 })]);
      if (h.held) for (const t of [500, 900]) at.push([t, () => H.hitOn(v, { ...h, dir: 1, mine })]);
    });
    return { period: 1500, at };
  },

  // damage numbers: a merged combo, the three colours, a crowd of bystander hits
  numbers(H) {
    const a = H.fighter({ type: 'rogan', x: H.cx - 300, y: 440, facing: -1, label: 'MY COMBO (GOLD)' });
    const b = H.fighter({ type: 'fauci', x: H.cx - 60, y: 440, facing: 1, label: 'HIT ON ME (RED)' });
    const c = H.fighter({ type: 'birx', x: H.cx + 170, y: 420, facing: -1, label: 'BYSTANDERS' });
    const d = H.fighter({ type: 'rogan', x: H.cx + 330, y: 470, facing: -1, label: '' });
    const at = [];
    [200, 330, 460, 590, 760].forEach((t, i) => at.push([t, () => H.hitOn(a, { dmg: i === 4 ? 16 : 6, flags: i === 4 ? HF.HEAVY : 0, dir: 1, mine: true })]));
    [260, 520].forEach((t) => at.push([t, () => H.hitOn(b, { dmg: 9, dir: -1, mine: true, toMe: true })]));
    [150, 250, 350, 450, 550, 650].forEach((t, i) => at.push([t, () => H.hitOn(i % 2 ? c : d, { dmg: 5 + (i % 3) * 4, flags: i === 3 ? HF.HEAVY : 0, dir: i % 2 ? 1 : -1, mine: false })]));
    return { period: 1800, at };
  },

  // every status overlay (two rows), the movers walk so streaks / puffs show
  statuses(H) {
    const list = OPT.status ? OPT.status.split(',') : ['silence', 'hijack', 'horse', 'quarantine', 'flat', 'stun', 'slow', 'haste', 'dmgUp', 'dmgDown', 'shield', 'regen', 'meterFreeze', 'ice', 'gof', 'armor', 'hedged', 'certain'];
    const wide = OPT.w >= 1600;
    const cols = wide ? list.length : Math.min(9, list.length);
    list.forEach((name, i) => {
      const col = i % cols; const line = Math.floor(i / cols);
      const span = Math.min(wide ? 200 : 108, (OPT.w - 120) / cols);
      const x = H.cx - ((cols - 1) * span) / 2 + col * span; const y = wide ? 480 : 395 + line * 125;
      const types = ['fauci', 'rogan', 'birx'];
      const f = H.fighter({ type: types[i % 3], x, y, facing: i % 2 ? -1 : 1, label: name.toUpperCase() });
      if (name === 'stun') f.state = ST.STUN;
      else if (name === 'ice') { f.state = ST.STUN; f.mask = sbit('meterFreeze'); } else f.mask = sbit(name);
      if (name === 'gof') { f.stacks = 3; f.stackPulse = true; }
      if (['slow', 'haste', 'flat', 'certain'].includes(name)) f.walk = 22;
      if (name === 'quarantine') f.state = ST.HELD;
    });
    return { period: 2400, at: [] };
  },

  // the zones: one at a time with zone=<kind>, or a 4 x 2 board of them
  zones(H) {
    const kinds = OPT.zone ? [OPT.zone] : ['skymark', 'housemark', 'freezemark', 'mark', 'caveat', 'buff', 'sixfeet', 'cloud'];
    const at = [];
    const one = kinds.length === 1;
    kinds.forEach((kind, i) => {
      const col = one ? 0 : i % 4; const line = one ? 0 : Math.floor(i / 4);
      const x = one ? H.cx : H.cx - 345 + col * 230; const y = one ? 450 : 395 + line * 110;
      const r = one ? { skymark: 84, housemark: 62, freezemark: 56, mark: 70, caveat: 170, buff: 190, sixfeet: 260, cloud: 140 }[kind] || 100 : { skymark: 84, housemark: 62, freezemark: 56, mark: 70 }[kind] || 100;
      const lob = ['skymark', 'housemark', 'freezemark', 'mark'].includes(kind);
      const hurts = i % 2 ? 'rogan' : 'fauci';
      if (lob) {
        const v = H.fighter({ type: hurts === 'fauci' ? 'fauci' : 'rogan', x: x + (one ? 0 : 0), y, facing: 1, label: one ? '' : kind.toUpperCase() });
        const flight = { skymark: 750, housemark: 650, freezemark: 600 }[kind] || 700;
        H.zone({ kind, x, y, r, t0: 150, arm: flight, life: 50, hurts, onBoom: () => {
          if (kind === 'housemark') { v.mask |= sbit('quarantine'); v.state = ST.HELD; v.until = 1300 + 150 + flight; v.clearMask = sbit('quarantine'); }
          else if (kind === 'freezemark') { v.mask |= sbit('meterFreeze'); v.state = ST.STUN; v.until = 1300 + 150 + flight; v.clearMask = sbit('meterFreeze'); }
          else H.hitOn(v, { dmg: 16, flags: HF.HEAVY | HF.SPECIAL, dir: 1, mine: true });
        } });
      } else {
        H.zone({ kind, x, y, r: one ? r : 100, t0: 100, arm: 0, life: 2900, hurts });
        if (one || kind === 'sixfeet') {
          const k = one ? r : 100;
          H.fighter({ type: 'rogan', x: x - k * 0.45, y: y - 10, facing: 1, label: one ? '' : kind.toUpperCase(), mask: kind === 'caveat' ? sbit('hedged') : kind === 'buff' ? sbit('slow') : 0 });
          if (one) H.fighter({ type: 'fauci', x: x + k * 0.4, y: y + 14, facing: -1, mask: kind === 'buff' ? sbit('haste') | sbit('regen') : 0 });
        } else H.label(x, y + 50, kind.toUpperCase());
      }
    });
    return { period: 3200, at };
  },

  // one-shot events
  events(H) {
    const list = OPT.ev ? OPT.ev.split(',') : ['slam', 'counter', 'grab', 'throw', 'tech', 'dodge', 'promote', 'errand', 'mount', 'dismount', 'spawn', 'boxhit', 'dispel'];
    const at = [];
    const wide = OPT.w >= 1600;
    list.forEach((ev, i) => {
      const cols = wide ? list.length : Math.min(7, list.length);
      const col = i % cols; const line = Math.floor(i / cols);
      const span = Math.min(260, (OPT.w - 140) / Math.max(1, cols - 1));
      const x = H.cx - ((cols - 1) * span) / 2 + col * span; const y = wide ? 470 : 400 + line * 120;
      const fac = i % 2 ? 'rogan' : 'fauci';
      const f = H.fighter({ type: fac === 'fauci' ? 'fauci' : 'rogan', x, y, facing: i % 2 ? -1 : 1, label: ev.toUpperCase() });
      if (ev === 'boxhit') { f.mask = sbit('quarantine'); f.state = ST.HELD; }
      if (ev === 'dispel') H.zone({ kind: 'caveat', x, y, r: 90, t0: 0, arm: 0, life: 4000, hurts: 'rogan', cycle: false });
      at.push([300, () => {
        const d = { x: f.x, y: f.y, faction: fac, facing: f.facing, r: 110, n: 3, id: f.id };
        if (ev === 'dodge') { f.x += f.facing * 50; f.state = ST.DODGE; f.until = 520; }
        if (ev === 'dispel') { H.fx.callout(f.x, f.y - 150, 'NUANCE: DEBUNKED', '#ffd23f'); H.zoneGone(f.x, f.y); }
        H.fx.event(ev, d);
      }]);
    });
    return { period: 1800, at };
  },

  // special wind-ups: aura + telegraph, then the release
  specials(H) {
    const list = OPT.type ? OPT.type.split(',') : ['fauci', 'rodgers', 'malone', 'jones', 'biden', 'musk', 'cuomo', 'walensky', 'hank', 'rand'];
    const at = [];
    const wide = OPT.w >= 1600;
    list.forEach((type, i) => {
      const cols = wide ? list.length : Math.min(5, list.length);
      const col = i % cols; const line = Math.floor(i / cols);
      const span = wide ? (OPT.w - 300) / Math.max(1, cols - 1) : 190;
      const x = H.cx - (span * (cols - 1)) / 2 - 60 + col * span; const y = wide ? 450 : 400 + line * 110;
      const fac = TYPES[type] ? TYPES[type].faction : 'fauci';
      const f = H.fighter({ type, x, y, facing: 1, label: type.toUpperCase() });
      f.special = type;
      at.push([200, () => H.special(f, type, fac)]);
    });
    return { period: 2400, at };
  },

  // spec D11: the caveat cloud, hedged fighters in it, a certainty charge that blows it away
  d11(H) {
    const x0 = H.cx - 60;
    const hank = H.fighter({ type: 'hank', x: x0 - 150, y: 430, facing: 1, label: 'HANK' });
    const a = H.fighter({ type: 'rogan', x: x0 + 10, y: 410, facing: -1, label: 'HEDGED' });
    const b = H.fighter({ type: 'birx', x: x0 + 60, y: 480, facing: -1, label: 'HEDGED', faction: 'rogan' });
    const rod = H.fighter({ type: 'rodgers', x: H.cx + 400, y: 450, facing: -1, label: 'RODGERS' });
    hank.special = 'hank'; rod.special = 'rodgers';
    let z = null;
    const at = [
      [100, () => H.special(hank, 'hank', 'fauci')],
      [500, () => { z = H.zone({ kind: 'caveat', x: x0 + 20, y: 450, r: 170, t0: 500, arm: 0, life: 4000, hurts: 'rogan' }); a.mask = sbit('hedged'); b.mask = sbit('hedged'); }],
      [2300, () => H.special(rod, 'rodgers', 'rogan')],
      [2560, () => { rod.mask = sbit('certain'); rod.dash = { from: rod.x, speed: -760, until: 3105 }; }],
      [2840, () => { H.fx.callout(x0 + 20, 450 - 150, 'NUANCE: DEBUNKED', '#ffd23f'); H.fx.event('dispel', { x: x0 + 20, y: 450 }); if (z) z.dead = true; a.mask = 0; b.mask = 0; }],
      [3110, () => { rod.mask = 0; rod.state = ST.RECOVER; rod.atk = AK.SPECIAL; rod.stateAt = 3110; rod.until = 4100; }]
    ];
    return { period: 4200, at, reset: () => { rod.x = H.cx + 400; a.mask = 0; b.mask = 0; rod.mask = 0; z = null; } };
  },

  // EXPRESS CERTAINTY ending in a whiff: the 100% badge cracks and falls off
  faceplant(H) {
    const rod = H.fighter({ type: 'rodgers', x: H.cx + 150, y: 450, facing: -1, label: 'RODGERS' });
    const at = [
      [100, () => { rod.mask = sbit('certain'); rod.dash = { speed: -760, until: 650 }; rod.atk = AK.SPECIAL; }],
      [655, () => { rod.mask = 0; rod.state = ST.RECOVER; rod.atk = AK.SPECIAL; rod.stateAt = 655; rod.until = 1700; }]
    ];
    return { period: 2000, at, reset: () => { rod.x = H.cx + 150; rod.mask = 0; } };
  },

  // a pile-up: n fighters, random hits / statuses / zones, for the budget (stats on screen)
  stress(H) {
    const n = OPT.n;
    const fs = [];
    for (let i = 0; i < n; i += 1) {
      const fac = i % 2 ? 'rogan' : 'fauci';
      const f = H.fighter({ type: ['fauci', 'rogan', 'birx'][i % 3], faction: fac, x: H.cx - 440 + ((i * 97) % 880), y: 370 + ((i * 53) % 150), facing: i % 2 ? -1 : 1, label: '' });
      f.walk = 10 + (i % 5) * 6;
      if (i % 4 === 0) f.mask = sbit(['slow', 'haste', 'silence', 'regen', 'hedged', 'dmgUp', 'shield', 'gof'][i % 8]);
      fs.push(f);
    }
    const at = [];
    for (let k = 0; k < 40; k += 1) {
      at.push([k * 40, () => {
        const v = fs[(k * 7) % fs.length];
        const fl = [0, HF.HEAVY, HF.BLOCKED, HF.COUNTER, 0, HF.BACK, 0, HF.PARRY][k % 8];
        H.hitOn(v, { dmg: fl === HF.PARRY ? 0 : 4 + (k % 9), flags: fl, dir: k % 2 ? 1 : -1, mine: k % 5 === 0, block: Boolean(fl & (HF.BLOCKED | HF.PARRY)) });
      }]);
    }
    H.zone({ kind: 'caveat', x: H.cx - 200, y: 450, r: 150, t0: 0, arm: 0, life: 1590, hurts: 'rogan' });
    H.zone({ kind: 'buff', x: H.cx + 220, y: 440, r: 160, t0: 0, arm: 0, life: 1590, hurts: 'fauci' });
    H.zone({ kind: 'skymark', x: H.cx, y: 470, r: 84, t0: 200, arm: 750, life: 50, hurts: 'fauci' });
    H.proj({ x0: H.cx - 400, y: 420, dir: 1, t0: 100, life: 1100 });
    return { period: 1600, at };
  },

  // one effect pinned: fx=hit (flags=, dmg=), fx=status (status=), fx=zone (kind=), fx=event (kind=), fx=special (type=)
  one(H) {
    const v = H.fighter({ type: OPT.type || 'rogan', x: OPT.fx === 'special' ? H.cx - 200 : H.cx, y: 450, facing: OPT.fx === 'special' ? 1 : -1, label: '' });
    const at = [];
    if (OPT.fx === 'hit') {
      const fl = flagsOf(OPT.flags);
      at.push([200, () => H.hitOn(v, { dmg: OPT.dmg, flags: fl, dir: 1, mine: OPT.mine !== '0', block: Boolean(fl & (HF.BLOCKED | HF.PARRY)), ko: Boolean(fl & HF.KO) })]);
    } else if (OPT.fx === 'status') {
      v.mask = OPT.status.split(',').reduce((m, s) => m | sbit(s), 0);
      if (OPT.status.includes('stun')) v.state = ST.STUN;
    } else if (OPT.fx === 'event') {
      at.push([200, () => H.fx.event(OPT.kind, { x: v.x, y: v.y, faction: 'fauci', facing: -1, r: 110, n: 1, id: v.id })]);
    } else if (OPT.fx === 'special') {
      v.special = OPT.type || 'fauci';
      at.push([200, () => H.special(v, v.special, v.faction)]);
    }
    return { period: 1200, at };
  },

  atlas() { return { period: 1000, at: [], atlas: true }; }
};

// ------------------------------------------------------------------------------------------------ the scene
class Harness extends Phaser.Scene {
  create() {
    const W = OPT.w; const Hh = OPT.h;
    const cam = this.cameras.main;
    if (OPT.bg === 'street') {
      this.stage = createStage(this, { quality: 'high' });
      cam.setBounds(0, 0, STAGE.WIDTH, STAGE.VIEW_H);
      cam.scrollX = Phaser.Math.Clamp(OPT.x, 0, STAGE.WIDTH - W);
    } else {
      cam.setBackgroundColor(OPT.bg === 'dark' ? '#2a2438' : '#8a8478');
      cam.scrollX = OPT.x;
      this.add.rectangle(OPT.x, 340, W, Hh - 340, OPT.bg === 'dark' ? 0x3a3448 : 0xa49a88).setOrigin(0).setDepth(-10);
    }
    this.cx = cam.scrollX + W / 2;
    this.sheets = {};
    this.ground = this.add.graphics().setDepth(4);
    this.over = this.add.graphics().setDepth(1600);
    this.fx = new Fx(this);
    this.labelsOn = OPT.labels;
    this.info = this.add.text(8, 6, '', { fontFamily: 'monospace', fontSize: '11px', color: '#fff6dc', backgroundColor: '#14101caa' }).setScrollFactor(0).setDepth(3000);
    this.info.setVisible(OPT.labels);
    this.build();
    this.clock = 0;
    this.paused = OPT.at !== null;
    if (OPT.at !== null) this.seek(OPT.at);
    this.input.keyboard.on('keydown-SPACE', () => { this.paused = !this.paused; });
    this.input.keyboard.on('keydown-RIGHT', () => { this.step(1000 / 60); });
    window.__fx = {
      seek: (ms) => { this.seek(ms); return this.fx.stats(); },
      stats: () => this.fx.stats(),
      play: () => { this.paused = false; },
      pause: () => { this.paused = true; },
      frames: () => this.fx.art.frames.length,
      fps: () => Math.round(this.game.loop.actualFps),
      fx: () => this.fx,
      fighters: () => this.fs.map((f) => ({ id: f.id, type: f.type, x: Math.round(f.x), state: f.state, mask: f.mask }))
    };
  }

  build() {
    for (const f of this.fs || []) { f.spr.destroy(); if (f.lbl) f.lbl.destroy(); }
    for (const l of this.lbls || []) l.destroy();
    this.fs = []; this.zs = []; this.ps = []; this.lbls = []; this.nextId = 1;
    const H = this.helpers();
    this.demo = (DEMOS[OPT.demo] || DEMOS.hits)(H);
    this.demo.at.sort((a, b) => a[0] - b[0]);
    if (this.demo.atlas) this.showAtlas();
  }

  helpers() {
    const scene = this;
    return {
      fx: this.fx,
      cx: this.cx,
      fighter: (o) => scene.addFighter(o),
      label: (x, y, t) => { if (scene.labelsOn) scene.lbls.push(scene.add.text(x, y, t, { fontFamily: 'monospace', fontSize: '10px', color: '#fff6dc', backgroundColor: '#14101c99' }).setOrigin(0.5, 0).setDepth(1990)); },
      zone: (o) => { const z = { id: scene.nextId++, cycle: true, ...o }; scene.zs.push(z); return z; },
      zoneGone: (x, y) => { for (const z of scene.zs) if (Math.abs(z.x - x) < 5 && Math.abs(z.y - y) < 5) z.dead = true; },
      proj: (o) => { scene.ps.push({ id: scene.nextId++, z: 42, speed: 560, ...o }); },
      hitOn: (v, h) => scene.hitOn(v, h),
      special: (f, type, fac) => scene.special(f, type, fac)
    };
  }

  sheet(type) {
    if (this.sheets[type]) return this.sheets[type];
    const key = `ch_${type}`;
    if (!this.textures.exists(key)) {
      const { canvas, meta } = buildSheet(type);
      const tex = this.textures.addCanvas(key, canvas);
      for (let i = 0; i < FRAMES.length; i += 1) tex.add(i, 0, (i % COLS) * FW, Math.floor(i / COLS) * FH, FW, FH);
      this.sheets[type] = { key, meta };
    }
    return this.sheets[type];
  }

  addFighter(o) {
    const type = o.type || 'fauci';
    const faction = o.faction || (TYPES[type] ? TYPES[type].faction : 'fauci');
    // heroes without finished art yet borrow a drawn sheet of their team, so the harness never shows mannequins
    const look = o.look || (hasArt(type) ? type : faction === 'rogan' ? 'rogan' : 'fauci');
    const sh = this.sheet(look);
    const f = {
      id: this.nextId++, type, faction, x: o.x, y: o.y, z: 0, x0: o.x,
      facing: o.facing || 1, state: o.state ?? ST.IDLE, atk: AK.NONE, stateAt: 0, until: 0, mask: o.mask || 0, stacks: 0, hp: 100,
      spr: this.add.sprite(o.x, o.y, sh.key, 0), meta: sh.meta, walk: 0, hurtAlt: 0
    };
    if (OPT.labels && o.label) f.lbl = this.add.text(o.x, o.y + 12, o.label, { fontFamily: 'monospace', fontSize: '10px', color: '#fff6dc', backgroundColor: '#14101c99' }).setOrigin(0.5, 0).setDepth(1990);
    this.fs.push(f);
    return f;
  }

  hitOn(v, h) {
    const mine = h.mine !== false;
    if (h.block) { v.state = ST.BLOCK; v.until = this.loopT + 380; } else { v.state = h.held ? ST.HELD : ST.HURT; v.until = this.loopT + (h.held ? 700 : 280); v.hurtAlt ^= 1; }
    v.jitterUntil = this.clock + 120;
    if (!h.block) v.hp = Math.max(8, v.hp - (h.dmg || 0));
    this.fx.hit({ x: v.x, y: v.y, dir: h.dir || 1, dmg: h.dmg || 0, flags: h.flags || 0, faction: OTHER[v.faction], mine, toMe: h.toMe, victim: OPT.spr ? v.id : undefined });
    if (h.ko) { v.state = ST.KO; v.until = this.loopT + 1100; this.fx.ko({ x: v.x, y: v.y, faction: OTHER[v.faction], word: 'RATIOED', victim: v.id, mine }); }
  }

  special(f, type, fac) {
    f.state = ST.WINDUP; f.atk = AK.SPECIAL; f.stateAt = this.loopT;
    f.specialType = type;
    f.until = this.loopT + (SPECIALS[type] ? SPECIALS[type].windup : 400);
    f.after = ST.STRIKE;
    this.fx.special({ x: f.x, y: f.y, facing: f.facing, type, faction: fac });
  }

  showAtlas() {
    const t = this.textures.get('fx_atlas');
    const img = this.add.image(this.cameras.main.scrollX + 4, 4, 'fx_atlas', '__BASE').setOrigin(0).setDepth(2500);
    const s = Math.min((OPT.w - 8) / t.source[0].width, (OPT.h - 8) / t.source[0].height);
    img.setScale(Math.max(1, Math.floor(s * 2) / 2));
    this.add.rectangle(this.cameras.main.scrollX, 0, OPT.w, OPT.h, 0x3a3448).setOrigin(0).setDepth(2499);
  }

  // ------------------------------------------------------------------ the clock
  seek(ms) {
    this.fx.reset();
    this.build();
    this.clock = 0; this.loopT = 0; this.cycle = 0;
    const dt = 1000 / 60;
    while (this.clock + dt <= ms) this.step(dt);
    if (ms - this.clock > 0.01) this.step(ms - this.clock);
    this.paused = true;
  }

  update(time, delta) {
    if (this.paused) { this.render(); return; }
    this.step(Math.min(50, delta) * OPT.speed);
  }

  step(dt) {
    const prev = this.clock;
    this.clock += dt;
    const period = this.demo.period;
    const c = Math.floor(this.clock / period);
    if (c !== this.cycle && this.clock > 0) {
      this.cycle = c;
      if (this.demo.reset) this.demo.reset();
      for (const f of this.fs) { f.hp = 100; f.state = f.special && f.state !== ST.IDLE ? ST.IDLE : f.state; }
      for (const z of this.zs) { if (z.cycle !== false) z.dead = false; }
      this.loopT = this.clock - c * period;
      for (const [t, fn] of this.demo.at) if (t <= this.loopT) fn();
    } else {
      const lt0 = prev - c * period;
      this.loopT = this.clock - c * period;
      for (const [t, fn] of this.demo.at) if (t > lt0 && t <= this.loopT) fn();
      if (prev === 0) for (const [t, fn] of this.demo.at) if (t === 0) fn();
    }
    this.simulate(dt);
    this.render();
    this.fx.update(this.clock, dt);
    const st = this.fx.stats();
    this.info.setText(`${OPT.demo}  t=${Math.round(this.loopT)}  anims ${st.anims}  parts ${st.particles}  nums ${st.numbers}  pools ${JSON.stringify(st.pools)}  atlas ${st.atlas}`);
  }

  simulate(dt) {
    const lt = this.loopT;
    for (const f of this.fs) {
      if (f.until && lt >= f.until) {
        f.until = 0;
        if (f.after !== undefined) { f.state = f.after; f.after = undefined; f.stateAt = lt; f.until = lt + 300; f.afterStrike = true; continue; }
        if (f.afterStrike) { f.afterStrike = false; f.state = ST.RECOVER; f.until = lt + 300; continue; }
        f.state = ST.IDLE; f.atk = AK.NONE;
        if (f.clearMask) { f.mask &= ~f.clearMask; f.clearMask = 0; }
      }
      if (f.walk && (f.state === ST.IDLE || f.state === ST.WALK)) {
        const ph = (lt / 1000) * 1.4 + f.id;
        f.x = f.x0 + Math.sin(ph) * f.walk * P;
        f.facing = Math.cos(ph) >= 0 ? 1 : -1;
        f.state = ST.WALK;
      }
      if (f.dash) {
        if (lt < f.dash.until) { f.x += (f.dash.speed * dt) / 1000; f.state = ST.STRIKE; f.atk = AK.SPECIAL; } else { f.dash = null; if (f.state === ST.STRIKE) f.state = ST.IDLE; }
      }
      if (f.stackPulse) f.stacks = 1 + (Math.floor(lt / 600) % 5);
    }
  }

  render() {
    const now = this.clock;
    const g = this.ground; const o = this.over;
    g.clear(); o.clear();
    for (const f of this.fs) {
      const r = { state: f.state, atk: f.atk, stateT: this.loopT - f.stateAt, z: f.z, flags: 0, aux: 0 };
      const name = frameFor(r, now, f.specialType || f.type, f.hurtAlt);
      const fi = FI[name] ?? 0;
      const ft = facingTransform(f.facing, AX, FW);
      const spr = f.spr;
      spr.setFrame(fi).setFlipX(ft.flipX).setOrigin(ft.originX, AY / FH);
      let sx = P; let sy = P;
      if (f.mask & sbit('flat')) { sx *= 1.28; sy *= 0.42; }
      if ((f.mask & sbit('gof')) && f.stacks) { const k = 1 + 0.07 * f.stacks; sx *= k; sy *= k; }
      spr.setScale(sx, sy);
      const jit = now < (f.jitterUntil || 0) ? (Math.floor(now / 30) % 2 ? 2 : -2) : 0;
      spr.setPosition(Math.round(f.x + jit), Math.round(f.y - f.z)).setDepth(f.y);
      if (f.mask & sbit('hijack')) spr.setTint(0x9dffb0); else if (f.mask & sbit('meterFreeze')) spr.setTint(0xb8dcff); else spr.clearTint();
      spr.setAlpha(f.state === ST.KO && this.loopT - (f.until - 1100) > 900 && Math.floor(now / 80) % 2 ? 0.2 : 1);
      const h = f.meta.head[fi] || [AX, AY - 40];
      const headX = f.x + (ft.flipX ? -1 : 1) * (h[0] - AX) * sx;
      const headY = f.y - f.z - (AY - h[1]) * sy;
      const top = f.y - f.z - (AY - (f.meta.top ? f.meta.top[fi] : AY - 52)) * sy;
      const alive = f.state !== ST.KO;
      g.fillStyle(0x14101c, 0.35).fillEllipse(f.x, f.y + 2, 60, 11);
      if (alive) g.lineStyle(3, TEAM[f.faction], 0.85).strokeEllipse(f.x, f.y + 2, 54, 14);
      if (OPT.hud && alive) {
        const t = Math.min(top, f.y - f.z - 120) - 6;
        o.fillStyle(0x14101c, 0.9).fillRect(f.x - 22, t - 8, 44, 7);
        o.fillStyle(f.hp > 35 ? TEAM[f.faction] : 0xff4d5a, 1).fillRect(f.x - 21, t - 7, Math.max(0, 42 * (f.hp / 100)), 5);
      }
      if (f.lbl) f.lbl.setPosition(f.x, f.y + 12);
      this.fx.syncFighter(f.id, { x: f.x, y: f.y, z: f.z, headX, headY, facing: f.facing, state: f.state, statusMask: f.mask, stacks: f.stacks, type: f.type, faction: f.faction, alive, sprite: OPT.spr ? spr : undefined });
    }
    // zones and projectiles, in snapshot form
    const lt = this.loopT;
    const zl = [];
    for (const z of this.zs) {
      if (z.dead) continue;
      const end = z.t0 + z.arm + z.life;
      if (lt < z.t0 || lt >= end) continue;
      const armMs = Math.max(0, z.t0 + z.arm - lt);
      if (z.arm && armMs === 0 && z.boomed !== this.cycle) {
        z.boomed = this.cycle;
        this.fx.event('boom', { kind: z.kind, x: z.x, y: z.y, r: z.r, n: 1, zone: z.id * 1000 + this.cycle });
        if (z.onBoom) z.onBoom();
      }
      zl.push({ id: z.id * 1000 + this.cycle, kind: z.kind, x: z.x, y: z.y, r: z.r, msLeft: end - lt, armMs, hurts: z.hurts });
    }
    this.fx.syncZones(zl);
    const pl = [];
    for (const p of this.ps) {
      if (lt < p.t0 || lt >= p.t0 + p.life) continue;
      pl.push({ id: p.id * 1000 + this.cycle, kind: 'chip', x: p.x0 + p.dir * p.speed * ((lt - p.t0) / 1000), y: p.y, z: p.z, dir: p.dir });
    }
    this.fx.syncProjectiles(pl);
  }
}

new Phaser.Game({
  type: Phaser.AUTO, width: OPT.w, height: OPT.h, parent: 'game-container', pixelArt: true, backgroundColor: '#14101c',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, scene: Harness
});

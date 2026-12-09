// HUD test page: boots Phaser with a street backdrop and drives src/ui/Hud.js with a scripted, animated view.
// See hud.html for the URL parameters (each one pins a value for screenshots). Not part of the production build.
import Phaser from 'phaser';
import Hud from '../src/ui/Hud.js';
import { SATIRE, TYPE_INFO } from '../src/content/satire.js';

const q = new URLSearchParams(window.location.search);
const has = (k) => q.has(k);
const num = (k, d) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Number(q.get(k)) : d);
const TOUCH = q.get('touch') === '1' || (!q.has('touch') && ('ontouchstart' in window || navigator.maxTouchPoints > 0));
if (TOUCH) document.body.classList.add('touch-enabled');

const WIDTH = 3840;
const BASE = { fauci: 330, rogan: 3510 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pickOf = (arr) => arr[Math.floor(Math.random() * arr.length)];
const KEYS = Object.keys(TYPE_INFO);

class HudLab extends Phaser.Scene {
  create() {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WIDTH, 540);
    cam.scrollX = clamp(num('cam', 1440), 0, WIDTH - 960);
    this.stage = null;
    if (q.get('bg') !== 'flat') {
      try {
        // eslint-disable-next-line no-undef
        this.stagePromise = import('../src/art/stage/index.js').then((m) => { this.stage = m.createStage(this, { quality: 'high' }); }).catch((e) => { console.log('stage unavailable, flat backdrop:', e.message); this.flat(); });
      } catch (e) { this.flat(); }
    } else this.flat();

    this.hud = new Hud(this, { touch: TOUCH });
    this.sim = {
      t: 0, curve: 50, vel: 0, stakes: 1, round: 0,
      errands: { fauci: 0, rogan: 0 }, wagonX: WIDTH / 2, rider: null, locked: 0,
      hp: 100, guard: 100, meter: 0, dead: 0, statuses: [], hint: null, use: null, type: 'rogan',
      next: { hit: 600, errand: 3000, wagon: 6000, feed: 2500, toast: 5000, status: 7000, hint: 4000 }
    };
    this.fighters = [];
    for (let i = 0; i < 14; i += 1) this.fighters.push({ x: WIDTH / 2 + rnd(-500, 500), faction: i % 2 ? 'rogan' : 'fauci', me: i === 1, hero: i % 7 < 4, v: 0 });
    this.props = [];
    for (let i = 0; i < 8; i += 1) this.props.push({ x: Math.round(640 + (i * (WIDTH - 1280)) / 7), faction: i % 2 === 0 ? 'fauci' : 'rogan', ready: true, cd: 0 });
    this.view = {
      mode: 'online', status: '', curve: 50, stakes: 1, errands: { fauci: 0, rogan: 0 }, goal: num('goal', 15),
      wagon: { x: WIDTH / 2, rider: null, locked: false }, base: BASE, width: WIDTH,
      score: { fauci: 511, rogan: 202, season: 2 }, counts: { fauciPlayers: 2, roganPlayers: 1, fauciBots: 5, roganBots: 6 },
      camX: cam.scrollX, dots: this.fighters, props: this.props, me: null
    };
    this.me = { id: 7, type: 'rogan', faction: 'rogan', role: 'hero', hp: 100, guard: 100, meter: 0, statuses: [], alive: true, respawnIn: 0, hint: null, useProgress: null };
    this.pins = {};
    this.titleOn = q.get('title') === '1';
    this.frozen = q.get('freeze') === '1';
    this.speed = num('speed', 1);

    const kb = this.input.keyboard;
    kb.on('keydown-T', () => { this.titleOn = !this.titleOn; });
    kb.on('keydown-B', () => this.fireBanner(Math.random() < 0.5 ? 'fauci' : 'rogan', pickOf(['curve', 'errands', 'wagon'])));
    kb.on('keydown-N', () => this.hud.toast(pickOf(['3 ERRANDS FROM WINNING!', 'BLOCKED. TAP BLOCK JUST BEFORE THE HIT TO PARRY!', 'TEAM ROGAN IS ON THE BANDWAGON!', 'NEW VARIANT JUST DROPPED.']), pickOf(['#fff6dc', '#ffd23f', '#ff4d5a', '#2ec4c6', '#f0842c'])));
    kb.on('keydown-F', () => this.fireFeed());
    kb.on('keydown-UP', () => { this.sim.curve = clamp(this.sim.curve + 6, 0, 100); });
    kb.on('keydown-DOWN', () => { this.sim.curve = clamp(this.sim.curve - 6, 0, 100); });
    kb.on('keydown-S', () => { this.sim.stakes = this.sim.stakes >= 16 ? 1 : this.sim.stakes * 2; });
    kb.on('keydown-D', () => { this.sim.dead = 5000; });

    window.__hud = {
      hud: this.hud, scene: this, view: this.view,
      set: (o) => { Object.assign(this.pins, o); return Object.keys(this.pins); },
      unset: (k) => { delete this.pins[k]; },
      toast: (t, c, ms) => this.hud.toast(t || '3 ERRANDS FROM WINNING!', c, ms),
      feed: (n = 1) => { for (let i = 0; i < n; i += 1) this.fireFeed(); },
      banner: (w = 'fauci', r = 'curve') => this.fireBanner(w, r),
      title: (on) => { this.titleOn = on; }
    };

    this.prerolled = false;
  }

  // one-shot things asked for in the URL (fired after the pre-roll, so they start at the real clock)
  oneShots() {
    if (has('toast')) this.hud.toast(q.get('toast') || 'TEAM FAUCI: 3 ERRANDS FROM WINNING!', q.get('toastc') || '#2ec4c6', 600000);
    if (has('feed')) for (let i = 0; i < num('feed', 4); i += 1) this.fireFeed();
    if (has('banner')) this.time.delayedCall(num('bannerat', 100), () => this.fireBanner(q.get('banner') === 'rogan' ? 'rogan' : 'fauci', q.get('route') || 'curve'));
  }

  // ~66 s of a plausible round fed to the HUD before the first real frame (a seeded random walk that ends on the
  // pinned / scripted curve), so the chart has a history to show. preroll=0 skips it; seed=<n> picks another walk.
  preroll(now) {
    let seed = Math.max(1, Math.floor(num('seed', 7)));
    const r01 = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const v = this.view;
    const target = clamp(Number(v.curve), 0, 100);
    const N = 110; const STEP = 600;
    let w = 50; const walk = [];
    for (let i = 0; i < N; i += 1) { w = clamp(w + (r01() - 0.5) * 6 + (r01() < 0.07 ? (r01() - 0.45) * 22 : 0), 4, 96); walk.push(w); }
    for (let i = 0; i < N; i += 1) {
      const k = Math.pow(i / (N - 1), 2.4);
      v.curve = clamp(walk[i] * (1 - k) + target * k, 0, 100);
      this.hud.update(v, now - (N - i) * STEP);
    }
    v.curve = target;
  }

  flat() {
    const g = this.add.graphics().setScrollFactor(0).setDepth(-50);
    const bands = ['#241a3a', '#33234d', '#4a2c5a', '#6b3a62', '#8e4d63', '#b0665f', '#c98660'];
    bands.forEach((c, i) => { g.fillStyle(Phaser.Display.Color.HexStringToColor(c).color, 1); g.fillRect(0, i * 48, 960, 48); });
    g.fillStyle(0x3b3546, 1); g.fillRect(0, 330, 960, 60);   // sidewalk
    g.fillStyle(0x23202c, 1); g.fillRect(0, 390, 960, 150);  // street
    g.fillStyle(0xb9a25a, 1); for (let x = 20; x < 960; x += 120) g.fillRect(x, 458, 60, 5);
  }

  // the line GameScene sends: "<attacker> <verb> <victim>" in caps, coloured by the attacker's team
  fireFeed() {
    const fac = Math.random() < 0.5 ? 'fauci' : 'rogan';
    const a = pickOf(KEYS.filter((k) => TYPE_INFO[k].faction === fac));
    const b = pickOf(KEYS.filter((k) => TYPE_INFO[k].faction !== fac));
    this.hud.feed(`${TYPE_INFO[a].name} ${pickOf(SATIRE.feedVerbs || ['ratioed'])} ${TYPE_INFO[b].name}`.toUpperCase(), fac === 'fauci' ? '#2ec4c6' : '#f0842c');
  }

  fireBanner(winner, route) {
    const list = (SATIRE.roundWin && SATIRE.roundWin[winner] && SATIRE.roundWin[winner][route]) || ['THE ROUND IS OVER.'];
    const routeName = route === 'curve' ? SATIRE.curve.label : route === 'errands' ? SATIRE.errandsHud[winner] : SATIRE.wagonHud.label;
    const s = this.view.score;
    s[winner] += 1;
    this.hud.banner({ winner, route, headline: pickOf(list).toUpperCase(), sub: `${SATIRE.factions[winner].name} WINS BY ${String(routeName).toUpperCase()}   ·   ROUNDS ${s.fauci} - ${s.rogan}` });
  }

  // the scripted war: hits nudge the curve, errands tick up, the bandwagon gets ridden, you get hurt, you die, rounds end
  script(dt) {
    const s = this.sim; const n = s.next;
    s.t += dt;
    s.stakes = Math.min(16, 2 ** (s.t / 14000));
    n.hit -= dt;
    if (n.hit <= 0) {
      n.hit = rnd(120, 900);
      const side = Math.sin(s.t / 9000 + s.round) + rnd(-0.9, 0.9) > 0 ? 1 : -1;
      const big = Math.random() < 0.12;
      s.curve = clamp(s.curve + side * (big ? rnd(3, 6) : rnd(0.3, 1.4)) * Math.min(4, s.stakes), 0, 100);
      if (big) this.fireFeed();
      s.meter = clamp(s.meter + rnd(2, 9), 0, 100);
      if (Math.random() < 0.3) { s.hp = clamp(s.hp - rnd(4, 16), 0, 100); s.guard = clamp(s.guard - rnd(0, 30), 0, 100); }
    }
    s.guard = clamp(s.guard + dt * 0.012, 0, 100);
    if (s.meter >= 100 && Math.random() < dt / 4000) s.meter = 0;
    n.errand -= dt;
    if (n.errand <= 0) {
      n.errand = rnd(1500, 4200);
      const fac = Math.random() < 0.55 ? 'fauci' : 'rogan';
      const free = this.props.filter((p) => p.faction === fac && p.ready);
      if (free.length) { const p = pickOf(free); p.ready = false; p.cd = 9000; s.errands[fac] += 1; if (s.errands[fac] === this.view.goal - 3) this.hud.toast(`${SATIRE.factions[fac].name}: 3 ERRANDS FROM WINNING!`, fac === 'fauci' ? '#2ec4c6' : '#f0842c', 2400); }
    }
    for (const p of this.props) if (!p.ready) { p.cd -= dt; if (p.cd <= 0) p.ready = true; }
    n.wagon -= dt;
    if (n.wagon <= 0) {
      if (s.rider) { s.rider = null; s.locked = 1500; n.wagon = rnd(3000, 7000); } else { s.rider = Math.random() < 0.5 ? 'fauci' : 'rogan'; n.wagon = rnd(4000, 12000); this.hud.toast(`${SATIRE.factions[s.rider].name} IS ON THE BANDWAGON!`, s.rider === 'fauci' ? '#2ec4c6' : '#f0842c', 1800); }
    }
    s.locked = Math.max(0, s.locked - dt);
    if (s.rider) s.wagonX = clamp(s.wagonX + (s.rider === 'fauci' ? 1 : -1) * 0.11 * dt, BASE.fauci, BASE.rogan);
    n.status -= dt;
    if (n.status <= 0) { n.status = rnd(5000, 9000); s.statuses = Math.random() < 0.4 ? [] : ['slow', 'haste', 'dmgUp', 'shield', 'silence', 'hijack', 'horse', 'quarantine', 'flat', 'regen', 'armor', 'meterFreeze', 'gof', 'dmgDown', 'hedged', 'certain'].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 3)); }
    n.hint -= dt;
    if (n.hint <= 0) { n.hint = rnd(3500, 6000); s.hint = pickOf([null, null, 'errand', 'wagon', 'wagon-hero', 'promote', 'held', 'boxed', 'horse']); s.use = s.hint === 'errand' ? 0 : null; }
    if (s.use !== null) { s.use += dt / 30; if (s.use >= 100) { s.use = null; s.hint = null; s.hp = clamp(s.hp + 20, 0, 100); } }
    if (s.dead > 0) { s.dead -= dt; if (s.dead <= 0) { s.hp = 100; s.guard = 100; s.type = pickOf(KEYS.filter((k) => TYPE_INFO[k].faction === 'rogan')); } } else if (s.hp <= 0) { s.dead = 5000; s.statuses = []; s.hint = null; s.use = null; }
    n.toast -= dt;
    if (n.toast <= 0) { n.toast = rnd(7000, 12000); this.hud.toast(pickOf(['BLOCKED. TAP BLOCK JUST BEFORE THE HIT TO PARRY!', `${TYPE_INFO[pickOf(KEYS)].name} HAS JOINED THE MEETING`, 'MUFFLED: NO SPECIALS FOR A BIT', "YOU'RE ON MUTE"]), pickOf(['#fff6dc', '#a8f0ea', '#ffc27a', '#ff4d5a']), 2200); }
    // the brawl drifts with the bandwagon
    for (const f of this.fighters) { f.v = clamp(f.v + rnd(-0.02, 0.02), -0.12, 0.12); f.x = clamp(f.x + f.v * dt + (s.wagonX - f.x) * 0.0006 * dt, 60, WIDTH - 60); }
    // round end
    const won = s.curve <= 0 ? ['fauci', 'curve'] : s.curve >= 100 ? ['rogan', 'curve'] : s.errands.fauci >= this.view.goal ? ['fauci', 'errands'] : s.errands.rogan >= this.view.goal ? ['rogan', 'errands']
      : s.wagonX >= BASE.rogan ? ['fauci', 'wagon'] : s.wagonX <= BASE.fauci ? ['rogan', 'wagon'] : null;
    if (won) {
      this.fireBanner(won[0], won[1]);
      Object.assign(s, { t: 0, curve: 50, stakes: 1, errands: { fauci: 0, rogan: 0 }, wagonX: WIDTH / 2, rider: null, locked: 0, round: s.round + 1 });
      for (const p of this.props) p.ready = true;
    }
  }

  update(time, delta) {
    const s = this.sim; const v = this.view; const cam = this.cameras.main;
    if (!this.frozen) this.script(delta * this.speed);
    if (!has('cam') && !this.frozen) cam.scrollX = clamp(s.wagonX - 480 + Math.sin(time / 4200) * 170, 0, WIDTH - 960);
    if (this.stage) this.stage.update(time, delta, cam, { curve: v.curve, wagonX: v.wagon.x });

    // scripted values, then the pins from the URL / window.__hud.set()
    const P = this.pins;
    const pin = (k, d) => (P[k] !== undefined ? P[k] : has(k) ? q.get(k) : d);
    v.mode = pin('mode', 'online');
    v.status = pin('status', v.mode === 'connecting' ? 'CONNECTING TO THE WAR...' : v.mode === 'offline' ? 'SERVER UNREACHABLE. PLAYING THE LOCAL WAR.' : '');
    v.curve = clamp(Number(pin('curve', s.curve)), 0, 100);
    v.stakes = Number(pin('stakes', s.stakes));
    const er = String(pin('errands', '')).split(',').map(Number);
    v.errands.fauci = er.length === 2 && Number.isFinite(er[0]) ? er[0] : s.errands.fauci;
    v.errands.rogan = er.length === 2 && Number.isFinite(er[1]) ? er[1] : s.errands.rogan;
    v.goal = Number(pin('goal', 15));
    const wg = pin('wagon', null);
    v.wagon.x = Number(pin('wagonx', s.wagonX));
    v.wagon.rider = wg === null ? s.rider : (wg === 'fauci' || wg === 'rogan') ? wg : null;
    v.wagon.locked = wg === null ? s.locked > 0 : wg === 'locked';
    v.camX = cam.scrollX;
    for (const f of this.fighters) if (f.me) f.x = clamp(cam.scrollX + 480, 0, WIDTH);

    const meKey = pin('me', this.titleOn ? 'none' : s.type);
    if (meKey === 'none' || !TYPE_INFO[meKey] || this.titleOn) v.me = null;
    else {
      const m = this.me; const info = TYPE_INFO[meKey];
      m.type = meKey; m.faction = info.faction; m.role = info.role;
      const dead = Number(pin('dead', s.dead));
      m.alive = !(dead > 0);
      m.respawnIn = Math.max(0, dead);
      m.hp = m.alive ? Number(pin('hp', s.hp)) : 0;
      m.guard = Number(pin('guard', s.guard));
      m.meter = Number(pin('meter', s.meter));
      const st = pin('statuses', null);
      m.statuses = st === null ? s.statuses : String(st).split(',').filter(Boolean);
      const h = pin('hint', undefined);
      m.hint = !m.alive ? null : h === undefined ? s.hint : (h === 'none' || h === '') ? null : h;
      const u = pin('use', undefined);
      m.useProgress = !m.alive ? null : u === undefined ? s.use : (u === 'none' || u === '') ? null : Number(u);
      v.me = m;
      for (const f of this.fighters) if (f.me) f.faction = m.faction;
    }
    this.hud.setTitleVisible(!v.me);
    if (!this.prerolled) { this.prerolled = true; if (q.get('preroll') !== '0') this.preroll(time); this.oneShots(); }
    this.hud.update(v, time);
  }
}

new Phaser.Game({
  type: Phaser.AUTO, width: 960, height: 540, parent: 'game', backgroundColor: '#1a1326', pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, scene: HudLab
});

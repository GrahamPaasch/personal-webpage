#!/usr/bin/env node
// Rules tests for the shared simulation (spec A4). Plain node, no framework: one line per test, exit 1 on any failure.
// Every scenario drives the real World through the same inputs a player has (setInput / action) on hand-placed
// fighters (no bots, no rubber band), and expected numbers are read from tuning.js / roster.js / specials.js, so the
// tests keep passing while the balance pass retunes values.
//
//   node scripts/test-sim.mjs            all tests
//   node scripts/test-sim.mjs parry      only tests whose name contains "parry"
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { World, ALIVE, lightSpec } from '../src/shared/sim.js';
import { seeded } from '../src/shared/rng.js';
import {
  SIM, STAGE, CURVE, ERRANDS, WAGON, ATTACKS, COMBO, DMG, GUARD, DODGE, FIGHTER, METER, GRAB, STATUS_FX, SIX_FEET, DIR
} from '../src/shared/tuning.js';
import { TYPES, HEROES, ST, AK, BTN, HF, ZONE_KINDS, STATUSES, SB, PROJ_KINDS } from '../src/shared/roster.js';
import { SPECIALS, GOF } from '../src/shared/specials.js';
import { EVENT_KINDS } from '../src/network/protocol.js';

const STEP = SIM.STEP_MS;
const STN = Object.fromEntries(Object.entries(ST).map(([k, v]) => [v, k]));
const Y = 450;

// ------------------------------------------------------------------ harness
class Lab {
  constructor(o = {}) {
    this.w = new World({ rng: seeded(o.seed ?? 7), bots: false, underdog: false, objectives: false, ...o });
    this.ev = [];
  }
  // A hand-driven fighter of `type` at (x, y), facing its enemy's side unless told otherwise, with no spawn protection.
  add(type, x, y = Y, o = {}) {
    const f = this.w.makeFighter({ faction: TYPES[type].faction, type, human: true, name: type });
    Object.assign(f, { x, y, invulnUntil: 0, spawnUntil: 0, facing: DIR[TYPES[type].faction] }, o);
    return f;
  }
  step(n = 1) { for (let i = 0; i < n; i += 1) for (const e of this.w.step(STEP)) this.ev.push({ ...e, t: this.w.time }); }
  run(ms) { this.step(Math.round(ms / STEP)); }
  // step until pred() holds (returns ms waited) or fail after maxMs
  until(pred, maxMs = 6000, what = 'condition') {
    for (let t = 0; t <= maxMs; t += STEP) { if (pred()) return t; this.step(); }
    throw new Error(`timed out after ${maxMs} ms waiting for ${what}`);
  }
  press(f, a) { this.w.action(f.id, a); }
  input(f, mx = 0, my = 0, b = 0) { this.w.setInput(f.id, mx, my, b); }
  block(f, on = true) { this.input(f, 0, 0, on ? BTN.BLOCK : 0); }
  hits(v, a) { return this.ev.filter((e) => e.type === 'HIT' && (!v || e.v === v.id) && (!a || e.a === a.id)); }
  events(k, id) { return this.ev.filter((e) => e.type === 'EVENT' && e.k === k && (id === undefined || e.id === id)); }
  kos(v) { return this.ev.filter((e) => e.type === 'KO' && (!v || e.v === v.id)); }
  rounds() { return this.ev.filter((e) => e.type === 'ROUND_END'); }
  mark() { return this.ev.length; }
  since(i) { return this.ev.slice(i); }
}

class Fail extends Error {}
function ok(cond, msg) { if (!cond) throw new Fail(msg); }
function near(a, b, eps, msg) { ok(Math.abs(a - b) <= eps, `${msg}: got ${typeof a === 'number' ? +a.toFixed(3) : a}, want ${typeof b === 'number' ? +b.toFixed(3) : b} (±${eps})`); }
const L1 = (type) => lightSpec(type, AK.LIGHT1);
const chipOf = (dmg) => Math.max(1, Math.round(dmg * DMG.CHIP));
const has = (L, f, s) => L.w.has(f, s);
// a basic attack of `type` pressed now lands after its wind-up: steps until the first STRIKE step
const windSteps = (type, atk = AK.LIGHT1) => Math.round(lightSpec(type, atk).windup / STEP);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ------------------------------------------------------------------ block / parry
test('block: chip damage only, no hitstun, guard drains, defender slides back', () => {
  const L = new Lab();
  const v = L.add('nye', 1000);
  const a = L.add('rand', 1060);
  L.block(v); L.run(400); // an established block (well past the parry window)
  ok(v.state === ST.BLOCK, `defender should be blocking, is ${STN[v.state]}`);
  const g0 = v.guard; const hp0 = v.hp;
  L.press(a, 'light');
  let hurt = false;
  for (let i = 0; i < 16; i += 1) { L.step(); if (v.state === ST.HURT) hurt = true; }
  const h = L.hits(v)[0];
  ok(h && (h.f & HF.BLOCKED) && !(h.f & HF.PARRY), `want one BLOCKED hit, got ${JSON.stringify(L.hits(v))}`);
  ok(!hurt && v.state === ST.BLOCK, 'a blocked hit must not put the defender in hitstun');
  near(hp0 - v.hp, chipOf(L1('rand').dmg), 0, 'chip damage');
  near(g0 - v.guard, ATTACKS.light1.guard, 0.01, 'guard drain');
  ok(v.x < 1000, 'a blocked hit pushes the defender back');
});

test('block: frontal only (a hit from behind is a BACK hit and cannot be blocked)', () => {
  const L = new Lab();
  const v = L.add('nye', 1000, Y, { facing: -1 }); // blocking, but facing away from the attacker
  const a = L.add('rand', 1060);
  L.block(v); L.run(400);
  const hp0 = v.hp;
  L.press(a, 'light'); L.run(250);
  const h = L.hits(v)[0];
  ok(h && (h.f & HF.BACK) && !(h.f & HF.BLOCKED), `want an unblocked BACK hit, got flags ${h && h.f}`);
  near(hp0 - v.hp, Math.round(L1('rand').dmg * DMG.BACK), 0, 'back-hit damage');
});

test('guard break: an empty guard meter stuns the blocker', () => {
  const L = new Lab();
  const v = L.add('nye', 1000);
  const a = L.add('rand', 1060);
  L.block(v); L.run(400);
  v.guard = ATTACKS.light1.guard - 1;
  const c0 = L.w.curve;
  L.press(a, 'light'); L.run(150);
  const h = L.hits(v)[0];
  ok(h && (h.f & HF.GUARD_BREAK), 'hit should carry the GUARD_BREAK flag');
  ok(v.state === ST.STUN && v.dur === GUARD.BREAK_STUN, `guard-broken blocker should be stunned ${GUARD.BREAK_STUN} ms, is ${STN[v.state]} ${v.dur}`);
  near(v.guard, GUARD.BREAK_RESET * TYPES.nye.guard, 0.01, 'guard after a break');
  ok(L.w.curve > c0, 'a guard break moves the curve toward the attacker (Rogan: up)');
});

test('parry: a fresh block press just before impact = no damage, attacker staggered, meter for the parrier', () => {
  const L = new Lab();
  const v = L.add('nye', 1000);
  const a = L.add('rand', 1060);
  v.meter = 0;
  L.press(a, 'light');
  L.step(windSteps('rand') - 2); // press block ~50 ms before the swing lands
  L.block(v);
  L.run(200);
  const h = L.hits(v)[0];
  ok(h && (h.f & HF.PARRY) && h.d === 0, `want a PARRY, got ${JSON.stringify(h)}`);
  ok(v.hp === v.maxHp, 'a parry takes no damage');
  ok(a.state === ST.STUN, `parried attacker should be staggered, is ${STN[a.state]}`);
  ok(v.meter >= METER.PARRY, `parry should give ${METER.PARRY} meter, has ${v.meter.toFixed(1)}`);
});

test('parry: block pressed too early is only a block', () => {
  const L = new Lab();
  const v = L.add('nye', 1000);
  const a = L.add('rand', 1060);
  L.block(v); L.run(GUARD.PARRY_MS); // impact comes PARRY_MS + the wind-up after the press
  L.press(a, 'light');
  L.step(windSteps('rand') + 4);
  const h = L.hits(v)[0];
  ok(h && (h.f & HF.BLOCKED) && !(h.f & HF.PARRY), `want BLOCKED, got flags ${h && h.f}`);
});

test('parry: holding block through hitstun never gives a free parry (and no parry from mashing block)', () => {
  const L = new Lab();
  const v = L.add('nye', 1000);
  const a = L.add('rand', 1060);
  L.press(a, 'light');
  L.until(() => v.state === ST.HURT, 1000, 'first hit');
  L.block(v); // held from the first step of hitstun
  L.until(() => a.state === ST.IDLE, 1500, 'attacker idle');
  L.press(a, 'light');
  L.until(() => L.hits(v).length >= 2, 1000, 'second hit');
  ok(!(L.hits(v)[1].f & HF.PARRY), 'a block held since hitstun must not parry');
  // mashing: release and re-press inside PARRY_LOCKOUT, right before a swing
  L.block(v, false); L.step(1); L.block(v, true);
  L.until(() => a.state === ST.IDLE, 1500, 'attacker idle');
  L.block(v, false); L.step(2);
  L.press(a, 'light'); L.step(windSteps('rand') - 2);
  L.block(v, true); L.step(4);
  const last = L.hits(v).at(-1);
  ok(GUARD.PARRY_LOCKOUT > 2 * STEP, 'test setup');
  ok(last && (last.f & HF.BLOCKED) && !(last.f & HF.PARRY), `a re-press within PARRY_LOCKOUT of a release should only block, got flags ${last && last.f}`);
});

test('parry beats a bent needle: parrying the jab staggers Fauci at least as long as blocking it', () => {
  const stagger = (mode) => {
    const L = new Lab();
    const f = L.add('fauci', 1000, Y, { meter: 100 });
    const v = L.add('rand', 1120);
    L.press(f, 'special');
    if (mode === 'block') L.block(v);
    let t0 = -1; let t1 = -1;
    for (let i = 0; i < 120; i += 1) {
      if (mode === 'parry' && f.state === ST.WINDUP && f.windT >= SPECIALS.fauci.windup - 2 * STEP) L.block(v);
      L.step();
      if (t0 < 0 && f.state === ST.STUN) t0 = L.w.time;
      if (t0 >= 0 && t1 < 0 && f.state !== ST.STUN) t1 = L.w.time;
    }
    ok(v.hp === v.maxHp && ALIVE(v), `${mode}: the jab must not land`);
    return t1 - t0;
  };
  const b = stagger('block'); const p = stagger('parry');
  near(b, SPECIALS.fauci.blockStagger, STEP, 'blocked jab stagger');
  ok(p >= b, `parry stagger (${p} ms) should be >= block stagger (${b} ms)`);
});

// ------------------------------------------------------------------ dodge
test('dodge: i-frames up front, then a vulnerable tail (counter hit)', () => {
  const burst = (lead) => {
    const L = new Lab();
    const m = L.add('musk', 1000, Y, { meter: 100 });
    const v = L.add('nye', 1040, Y, { facing: -1 });
    L.press(m, 'special');
    L.until(() => m.state === ST.WINDUP && SPECIALS.musk.windup - m.windT <= lead, 2000, 'dodge moment');
    L.press(v, 'dodge');
    L.until(() => m.state !== ST.WINDUP, 2000, 'burst');
    L.step(2);
    return { L, v };
  };
  const a = burst(DODGE.IFRAMES - 75);
  ok(a.L.hits(a.v).length === 0 && a.v.hp === a.v.maxHp, 'a burst inside the dodge i-frames must miss');
  const b = burst(DODGE.IFRAMES + 50);
  const h = b.L.hits(b.v)[0];
  ok(h && (h.f & HF.COUNTER), `a burst in the dodge's vulnerable tail must land as a counter hit, got ${JSON.stringify(h)}`);
});

test('dodge: a melee swing through the i-frames is "dodged", and the dodge has a cooldown', () => {
  const L = new Lab();
  const a = L.add('rand', 1000, Y, { facing: -1 });
  const v = L.add('nye', 940);
  L.press(a, 'light');
  L.step(windSteps('rand') - 2);
  L.input(v, 1, 0); L.press(v, 'dodge'); // dodge through the attacker
  L.step(1); L.input(v, 0, 0);
  L.run(400);
  ok(L.hits(v).length === 0, 'the swing must not land');
  ok(L.events('dodged', v.id).length === 1, 'a dodged event');
  ok(v.x > a.x, 'dodging through an enemy puts you behind them');
  // cooldown: a dodge pressed as soon as the last one ends is refused until DODGE.COOLDOWN after its start
  const L2 = new Lab();
  const d = L2.add('nye', 1000);
  L2.press(d, 'dodge'); L2.step();
  const t0 = L2.w.time;
  ok(d.state === ST.DODGE, 'first dodge');
  L2.until(() => d.state !== ST.DODGE, 1000, 'dodge end');
  let early = false;
  while (L2.w.time < t0 + DODGE.COOLDOWN - STEP) { L2.press(d, 'dodge'); L2.step(); if (d.state === ST.DODGE) early = true; }
  ok(!early, `no second dodge within ${DODGE.COOLDOWN} ms`);
  L2.press(d, 'dodge'); L2.step(2);
  ok(d.state === ST.DODGE, 'dodge again once the cooldown is over');
});

// ------------------------------------------------------------------ grabs
test('grab: beats block (unblockable command grab)', () => {
  const L = new Lab();
  const g = L.add('birx', 1000, Y, { meter: 100 });
  const v = L.add('rand', 1080);
  L.block(v); L.run(300);
  L.press(g, 'special');
  L.until(() => v.state === ST.HELD, 1500, 'the hold');
  ok(g.state === ST.HOLD && v.heldBy === g.id, 'grabber holds the blocker');
});

test('grab: loses to a dodge and to a hit during its wind-up', () => {
  { // dodge
    const L = new Lab();
    const g = L.add('birx', 1000, Y, { meter: 100 });
    const v = L.add('rand', 1080);
    L.press(g, 'special');
    L.until(() => SPECIALS.birx.windup - g.windT <= 50, 1500, 'just before the grab');
    L.input(v, 0, 1); L.press(v, 'dodge');
    L.run(900);
    ok(L.events('grab').length === 0 && v.state !== ST.HELD, 'a dodge at the right time escapes the grab');
  }
  { // hit in the wind-up
    const L = new Lab();
    const g = L.add('birx', 1000, Y, { meter: 100 });
    const v = L.add('rand', 1070);
    L.press(g, 'special'); L.press(v, 'light');
    L.run(900);
    ok(L.events('grab').length === 0, 'a hit during the wind-up stops the grab');
    const h = L.hits(g)[0];
    ok(h && (h.f & HF.COUNTER), 'and it is a counter hit');
  }
});

test('grab: mashing shortens the hold, hitting the grabber frees the victim', () => {
  const held = (mash) => {
    const L = new Lab();
    const g = L.add('birx', 1000, Y, { meter: 100 });
    const v = L.add('rand', 1080);
    L.press(g, 'special');
    L.until(() => v.state === ST.HELD, 1500, 'the hold');
    let ms = 0;
    while (v.state === ST.HELD && ms < 4000) { if (mash) L.press(v, 'light'); L.step(); ms += STEP; }
    return ms;
  };
  const still = held(false); const mashed = held(true);
  near(still, SPECIALS.birx.holdMs, 2 * STEP, 'unmashed hold length');
  ok(mashed <= still * (1 - GRAB.MASH_MAX) + 3 * STEP, `mashing should cut the hold by up to ${GRAB.MASH_MAX * 100}% (${mashed} vs ${still} ms)`);
  const L = new Lab();
  const g = L.add('birx', 1000, Y, { meter: 100 });
  const v = L.add('rand', 1080);
  const ally = L.add('rogan', 900, Y, { facing: 1 });
  L.press(g, 'special');
  L.until(() => v.state === ST.HELD, 1500, 'the hold');
  ally.x = g.x - 60; L.press(ally, 'light');
  L.until(() => v.state !== ST.HELD, 600, 'release');
  ok(L.events('release').length === 1 && L.events('throw').length === 0, 'hitting the grabber breaks the hold (release, no throw)');
});

// ------------------------------------------------------------------ counter / back hits
test('counter hit: hitting a wind-up or a recovery deals bonus damage and stun', () => {
  const L = new Lab();
  const v = L.add('nye', 1000);
  const a = L.add('rand', 1150);
  L.press(v, 'light'); // nye whiffs (rand is out of reach)...
  L.until(() => v.state === ST.RECOVER, 500, 'whiff recovery');
  a.x = 1060; // ...and rand steps in to punish the recovery
  L.press(a, 'light'); L.run(windSteps('rand') * STEP + 50);
  ok(lightSpec('nye', AK.LIGHT1).recover > lightSpec('rand', AK.LIGHT1).windup + 2 * STEP, 'test setup: the punish fits in the recovery');
  const h = L.hits(v)[0];
  ok(h && (h.f & HF.COUNTER), `want a COUNTER hit, got ${JSON.stringify(h)}`);
  near(h.d, Math.round(L1('rand').dmg * DMG.COUNTER), 0, 'counter damage');
  ok(v.state === ST.HURT && v.dur === ATTACKS.light1.hitstun + DMG.COUNTER_STUN, `counter hitstun should be ${ATTACKS.light1.hitstun + DMG.COUNTER_STUN}, is ${v.dur}`);
});

test('back hit: bonus damage from behind', () => {
  const L = new Lab();
  const v = L.add('nye', 1000, Y, { facing: -1 });
  const a = L.add('rand', 1060);
  L.press(a, 'light'); L.run(200);
  const h = L.hits(v)[0];
  ok(h && (h.f & HF.BACK) && !(h.f & HF.COUNTER), 'BACK flag');
  near(h.d, Math.round(L1('rand').dmg * DMG.BACK), 0, 'back-hit damage');
});

// ------------------------------------------------------------------ knockdown / tech / combo cap
test('knockdown: the finisher floors the victim, who is untouchable until up; a tech roll gets up sooner', () => {
  const down = (tech) => {
    const L = new Lab();
    const v = L.add('nye', 1000);
    const a = L.add('rand', 1060);
    for (let i = 0; i < 60 && v.state !== ST.DOWN; i += 1) { L.press(a, 'light'); L.step(); }
    ok(v.state === ST.DOWN && v.z > 0, 'the third hit knocks down (airborne)');
    const t0 = L.w.time;
    let techPressed = false;
    while (v.state === ST.DOWN) {
      if (tech && !techPressed && !v.landed && v.vz < 0 && v.z < 20) { L.press(v, 'dodge'); techPressed = true; }
      L.step();
    }
    const n = L.hits(v).length;
    a.x = v.x + 60; a.facing = -1;
    L.press(a, 'light'); L.run(150);
    if (v.state === ST.GETUP) ok(L.hits(v).length === n, 'no hits land on a fighter getting up');
    L.until(() => v.state === ST.IDLE || v.state === ST.HURT, 2000, 'up');
    return { ms: L.w.time - t0, techs: L.events('tech').length };
  };
  const plain = down(false); const rolled = down(true);
  ok(plain.techs === 0 && rolled.techs === 1, 'tech event only with the timed dodge press');
  ok(rolled.ms + 200 < plain.ms, `tech roll (${rolled.ms} ms) should get up well before a plain wake-up (${plain.ms} ms)`);
});

test('combo cap: a gang-up is force-knocked-down after COMBO.MAX_HITS hits, with damage scaling', () => {
  const L = new Lab();
  const v = L.add('nye', 1000);
  const a1 = L.add('rand', 1050, Y, { facing: -1 });
  const a2 = L.add('rogan', 950, Y, { facing: 1 });
  const a3 = L.add('musk', 1045, Y + 10, { facing: -1 });
  let n = 0;
  for (let i = 0; i < 80 && v.state !== ST.DOWN; i += 1) {
    n = L.hits(v).length;
    if (n < 2) { L.press(a1, 'light'); L.press(a2, 'light'); } // two l1+l2 chains
    else if (n < 4) { if (a1.state === ST.RECOVER) L.press(a1, 'light'); if (a2.state === ST.RECOVER) L.press(a2, 'light'); }
    if (n >= 3) L.press(a3, 'light');
    L.step();
  }
  const hs = L.hits(v);
  ok(v.state === ST.DOWN, `victim should be floored, is ${STN[v.state]} after ${hs.length} hits`);
  ok(hs.length <= COMBO.MAX_HITS, `knocked down by hit ${COMBO.MAX_HITS} at the latest (took ${hs.length})`);
  ok(hs.every((h) => !(h.f & HF.HEAVY)), 'the knockdown came from the cap, not a heavy hit');
  // damage scaling: hit n >= SCALE_FROM deals (1 - SCALE_STEP * (n - SCALE_FROM + 1)) of its damage
  const last = hs.at(-1);
  const scale = Math.max(COMBO.SCALE_MIN, 1 - COMBO.SCALE_STEP * (hs.length - COMBO.SCALE_FROM + 1));
  ok(last.a === a3.id, 'setup: the last hit is the third attacker\'s');
  near(last.d, Math.max(1, Math.round(L1('musk').dmg * scale)), 0, `hit ${hs.length} is scaled to ${scale}`);
});

test('combo cap: hits that cause no hitstun (armor, a seated rider) do not leave a stale combo behind', () => {
  const L = new Lab();
  const b = L.add('biden', 1000, Y, { meter: 100 });
  const at = [L.add('rand', 1055), L.add('rogan', 945, Y, { facing: 1 }), L.add('musk', 1050, Y + 12)];
  L.press(b, 'special');
  for (let i = 0; i < 30; i += 1) { for (const a of at) L.press(a, 'light'); L.step(); }
  ok(b.soakN >= COMBO.MAX_HITS, `biden should soak several hits (soaked ${b.soakN})`);
  L.run(5000);
  for (const a of at) a.x = 5000;
  at[0].x = b.x + 60; at[0].y = b.y; at[0].facing = -1; b.facing = 1; b.invulnUntil = 0;
  const hp0 = b.hp;
  L.press(at[0], 'light'); L.run(200);
  near(hp0 - b.hp, Math.round(L1('rand').dmg), 0, 'a fresh hit seconds later deals full damage');
  ok(b.state === ST.HURT, `and is a plain hit, not a forced knockdown (${STN[b.state]})`);
});

test('a stun effect never stands a knocked-down fighter back up', () => {
  const L = new Lab();
  const v = L.add('nye', 1000);
  v.state = ST.IDLE;
  L.w.knockdown(v, 1, 200);
  L.w.addStatus(v, 'stun', 1500);
  ok(v.state === ST.DOWN, `still floored, is ${STN[v.state]}`);
});

// ------------------------------------------------------------------ meter
test('meter: gains from landing, taking, parrying and time; a special spends it all; a frozen meter gains nothing', () => {
  const L = new Lab();
  const v = L.add('nye', 1000);
  const a = L.add('rand', 1060);
  v.meter = 0; a.meter = 0;
  L.press(a, 'light'); L.step(windSteps('rand') + 1);
  const passive = (ms, T) => METER.PASSIVE * TYPES[T].meter * ms / 1000;
  near(a.meter, METER.HIT * TYPES.rand.meter + passive(L.w.time, 'rand'), 0.6, 'attacker meter after landing a light');
  near(v.meter, METER.HURT * TYPES.nye.meter + passive(L.w.time, 'nye'), 0.6, 'victim meter after taking a light');
  const m0 = v.meter; L.run(1000);
  near(v.meter - m0, passive(1000, 'nye'), 0.2, 'passive meter per second');
  a.meter = 100; L.press(a, 'special'); L.step(1);
  ok(a.meter === 0 && a.atk === AK.SPECIAL, 'a special spends the whole meter');
  // meterFreeze (EMERGENCIES ACT) blocks every gain, not only the passive one
  const L2 = new Lab();
  const f = L2.add('rand', 1060);
  const t = L2.add('nye', 1000);
  f.meter = 10; L2.w.addStatus(f, 'meterFreeze', 3000);
  L2.press(f, 'light'); L2.run(300); L2.press(t, 'light'); L2.run(600);
  ok(L2.hits(t).length === 1 && L2.hits(f).length === 1, 'setup: one hit each way');
  ok(f.meter === 10, `a frozen meter must not grow (now ${f.meter})`);
});

// ------------------------------------------------------------------ specials (core effect of all 20)
test('special fauci SAFE & EFFECTIVE*: a clean jab is an instant KO on ONE victim; a hit in the wind-up stops it', () => {
  const L = new Lab();
  const f = L.add('fauci', 1000, Y, { meter: 100 });
  const vs = [L.add('rand', 1090), L.add('rogan', 1110, Y + 6), L.add('musk', 1130, Y - 6)];
  L.press(f, 'special'); L.run(1500);
  const kos = L.kos();
  ok(kos.length === 1 && kos[0].how === 'booster' && kos[0].v === vs[0].id, `exactly one instant KO on the nearest, got ${JSON.stringify(kos)}`);
  const L2 = new Lab();
  const f2 = L2.add('fauci', 1000, Y, { meter: 100 });
  const v2 = L2.add('rand', 1060);
  L2.press(f2, 'special'); L2.run(300); L2.press(v2, 'light'); L2.run(1200);
  ok(L2.kos().length === 0 && f2.atk !== AK.SPECIAL, 'hit during the wind-up: no jab');
});

test('special biden PATIENCE WEARING THIN: armored wind-up soaks hits, then a bigger shockwave masks (silences)', () => {
  const L = new Lab();
  const b = L.add('biden', 1000, Y, { meter: 100 });
  const a = L.add('rand', 1060);
  L.press(b, 'special');
  for (let i = 0; i < 12; i += 1) { L.press(a, 'light'); L.step(); }
  ok(b.state === ST.WINDUP && b.soakN >= 1, `biden keeps winding up through hits (soaked ${b.soakN})`);
  L.until(() => L.hits(a).some((h) => h.f & HF.SPECIAL), 2000, 'the mandate');
  const h = L.hits(a).find((x) => x.f & HF.SPECIAL);
  ok(h.d > SPECIALS.biden.dmg, `soaked hits make it bigger (${h.d} > ${SPECIALS.biden.dmg})`);
  ok(has(L, a, 'silence'), 'victim is masked (silenced)');
  a.meter = 100; ok(!L.w.canSpecial(a), 'a silenced fighter cannot start a special');
});

test('special gates CHIP SHOT: the projectile hits once and hijacks the victim (their hits hurt their own team)', () => {
  const L = new Lab();
  const g = L.add('gates', 1000, Y, { meter: 100 });
  const v = L.add('rand', 1200);
  L.press(g, 'special'); L.run(1500);
  ok(L.hits(v).length === 1, `one hit, got ${L.hits(v).length}`);
  ok(has(L, v, 'hijack'), 'victim hijacked');
  const mate = L.add('rogan', v.x + 60);
  v.facing = 1; g.x = 0;
  L.press(v, 'light'); L.run(250);
  ok(L.hits(mate, v).length === 1, 'a hijacked fighter hits their own teammate');
});

test('special birx SCARF OF THE DAY: a long grab that squeezes and tosses the victim over her shoulder', () => {
  const L = new Lab();
  const b = L.add('birx', 1000, Y, { meter: 100 });
  const v = L.add('rand', 1000 + SPECIALS.birx.range - 8);
  L.press(b, 'special');
  L.until(() => v.state === ST.HELD, 1500, 'the hold');
  L.until(() => v.state !== ST.HELD, 3000, 'the toss');
  ok(L.events('throw').length === 1 && v.hp < v.maxHp, 'squeezed and thrown');
  L.run(300);
  ok(v.x < b.x, 'thrown over her shoulder (behind her)');
});

test('special newsom STAY-AT-HOME ORDER: the bungalow quarantines (no acting, no damage) and he heals only if it lands', () => {
  const L = new Lab();
  const n = L.add('newsom', 1000, Y, { meter: 100 });
  const v = L.add('rand', 1200);
  n.hp = 50;
  L.press(n, 'special');
  L.until(() => has(L, v, 'quarantine'), 2500, 'quarantine');
  ok(n.hp === 50 + SPECIALS.newsom.selfHeal, 'he dines out (heals) when it lands');
  const hp0 = v.hp; const a = L.add('nye', v.x - 60);
  L.press(a, 'light'); L.press(v, 'light'); L.run(300);
  ok(v.hp === hp0 && v.state === ST.IDLE && v.atk === AK.NONE, 'a quarantined fighter can neither act nor be hurt');
  // dodged: no quarantine, no heal
  const L2 = new Lab();
  const n2 = L2.add('newsom', 1000, Y, { meter: 100 });
  const v2 = L2.add('rand', 1200);
  n2.hp = 50;
  L2.press(n2, 'special');
  L2.until(() => L2.w.zones.length && L2.w.zones[0].armAt - L2.w.time <= 100, 2000, 'marker');
  L2.input(v2, 0, 1); L2.press(v2, 'dodge'); L2.run(500);
  ok(!has(L2, v2, 'quarantine') && n2.hp === 50, `dodged: no quarantine and no heal (hp ${n2.hp})`);
});

test('special cuomo FLATTEN THE CURVE: a leap slam squashes everyone under it flat (slow, no jump, no dodge)', () => {
  const L = new Lab();
  const c = L.add('cuomo', 1000, Y, { meter: 100 });
  const v = L.add('rand', 1000 + SPECIALS.cuomo.leap);
  L.press(c, 'special'); L.run(1200);
  ok(L.events('slam').length === 1 && L.hits(v).length === 1, 'one slam, one hit');
  ok(has(L, v, 'flat'), 'victim flattened');
  L.until(() => v.state === ST.IDLE, 2000, 'victim free');
  L.press(v, 'dodge'); L.step(); ok(v.state !== ST.DODGE, 'no dodge while flat');
  L.press(v, 'jump'); L.step(); ok(v.z === 0, 'no jump while flat');
  near(L.w.speedMult(v), TYPES.rand.speed * STATUS_FX.FLAT_SPEED, 1e-9, 'flat speed');
});

test('special nye CONSIDER THE FOLLOWING: a grab that leaves the victim muffled (no specials)', () => {
  const L = new Lab();
  const n = L.add('nye', 1000, Y, { meter: 100 });
  const v = L.add('rand', 1050);
  L.press(n, 'special');
  L.until(() => L.events('throw').length > 0, 3000, 'the finish');
  ok(has(L, v, 'silence'), 'muffled');
  v.meter = 100; ok(!L.w.canSpecial(v), 'no special while muffled');
});

test('special trudeau EMERGENCIES ACT: stunned, special meter emptied and frozen', () => {
  const L = new Lab();
  const t = L.add('trudeau', 1000, Y, { meter: 100 });
  const v = L.add('rand', 1180, Y, { meter: 80 });
  L.press(t, 'special');
  L.until(() => v.state === ST.STUN, 2500, 'the ice block');
  ok(v.meter === 0 && has(L, v, 'meterFreeze'), 'meter drained and frozen');
  L.run(1000); ok(v.meter === 0, 'stays empty while frozen');
});

test('special hank EXPRESS UNCERTAINTY: a caveat cloud where he stood; enemies inside are HEDGED, allies are not', () => {
  const sp = SPECIALS.hank;
  const L = new Lab();
  const h = L.add('hank', 1000, Y, { meter: 100 });
  const foe = L.add('rand', 1080, Y, { meter: 100 });
  const far = L.add('rogan', 1000 + sp.zone.radius + 80);
  const ally = L.add('nye', 960);
  L.press(h, 'special');
  L.until(() => L.w.zones.length > 0, 2000, 'the cloud');
  const z = L.w.zones[0];
  ok(ZONE_KINDS[z.k] === 'caveat' && z.x === 1000 && z.r === sp.zone.radius, 'a caveat zone where he stood');
  near(z.until - L.w.time, sp.zone.ms, STEP, 'cloud duration');
  L.step(2);
  ok(has(L, foe, 'hedged') && !has(L, far, 'hedged') && !has(L, ally, 'hedged'), 'only enemies inside are hedged');
  ok(L.w.packFighter(foe)[12] & SB.hedged, 'HEDGED is in the snapshot status mask');
  ok(!L.w.canSpecial(foe), 'a hedged fighter cannot start a special');
  near(L.w.speedMult(foe), TYPES.rand.speed * STATUS_FX.HEDGED_SPEED, 1e-9, 'hedged move speed');
  // wind-ups take HEDGED_WINDUP times longer
  foe.x = 1040; foe.facing = 1;
  const t0 = L.w.time; L.press(foe, 'light');
  L.until(() => foe.state === ST.STRIKE, 1000, 'the hedged swing');
  near(L.w.time - t0, L1('rand').windup * STATUS_FX.HEDGED_WINDUP + STEP, STEP, 'hedged wind-up');
  L.run(sp.zone.ms + STATUS_FX.ZONE_LINGER);
  ok(L.w.zones.length === 0 && !has(L, foe, 'hedged'), 'the cloud and the hedge wear off');
  ok(L.w.canSpecial(foe), 'free to special again');
});

test('special hank: the wind-up is hittable (a hit stops the cloud)', () => {
  const L = new Lab();
  const h = L.add('hank', 1000, Y, { meter: 100 });
  const a = L.add('rand', 1060);
  L.press(h, 'special'); L.press(a, 'light'); L.run(1000);
  ok(L.w.zones.length === 0 && L.hits(h).length === 1, 'no cloud after being hit in the wind-up');
});

test('special walensky UPDATED GUIDANCE: shoves everyone back, then holds both teams six feet apart', () => {
  const L = new Lab();
  const wz = L.add('walensky', 1000, Y, { meter: 100 });
  const v = L.add('rand', 1060);
  L.press(wz, 'special'); L.run(600);
  ok(L.hits(v).length === 1 && v.x > 1080, 'shoved away');
  ok(L.w.zones.some((z) => ZONE_KINDS[z.k] === 'sixfeet'), 'six-feet zone');
  // walk straight in, then come in down a lane at the same x: both are held off
  v.x = 1200; v.y = Y; v.vx = 0; L.input(v, -1, 0); L.run(1000); L.input(v, 0, 0);
  ok(Math.abs(v.x - wz.x) >= SIX_FEET - 2, `held ${SIX_FEET}px off in the lane (dx ${(v.x - wz.x).toFixed(1)})`);
  v.x = wz.x; v.y = STAGE.FLOOR_TOP + 4; L.input(v, 0, 1);
  L.until(() => Math.abs(v.y - wz.y) < 8, 3000, 'same lane');
  L.input(v, 0, 0); L.step(4);
  ok(Math.abs(v.x - wz.x) >= SIX_FEET - 6, `coming in down a lane at the same x is held off too (dx ${(v.x - wz.x).toFixed(1)})`);
  // pinned against the end of the street: the push never shoves anyone out of the world
  const E = new Lab();
  const w2 = E.add('walensky', STAGE.EDGE + 60, Y, { facing: -1, meter: 100 });
  const pinned = E.add('rand', STAGE.EDGE + 5, Y, { facing: 1 });
  E.press(w2, 'special'); E.run(1500);
  ok(pinned.x >= STAGE.EDGE && w2.x >= STAGE.EDGE, `everyone stays inside the street (x ${pinned.x.toFixed(1)})`);
});

test('special rogan SPINNING BACK KICK: knocks down and launches; combos from the second hit; very unsafe on block', () => {
  const L = new Lab();
  const r = L.add('rogan', 1060, Y, { facing: -1, meter: 100 });
  const v = L.add('nye', 1000);
  for (let i = 0; i < 60 && !L.hits(v).some((h) => h.f & HF.SPECIAL); i += 1) {
    const n = L.hits(v).length;
    if (n < 2) L.press(r, 'light'); else if (r.atk !== AK.SPECIAL) L.press(r, 'special');
    L.step();
  }
  const hs = L.hits(v);
  ok(hs.length === 3 && (hs[2].f & HF.SPECIAL), `light, light, kick (got ${hs.map((h) => h.f).join(',')})`);
  ok(v.state === ST.DOWN && Math.abs(v.vx) > 200, 'floored and launched');
  // blocked, it is a free punish: the blocker's jab lands as a counter hit while he is still recovering
  const B = new Lab();
  const r2 = B.add('rogan', 1060, Y, { facing: -1, meter: 100 });
  const d = B.add('nye', 1000);
  B.block(d); B.run(300);
  B.press(r2, 'special');
  B.until(() => B.hits(d).length === 1, 1500, 'the blocked kick');
  ok(B.hits(d)[0].f & HF.BLOCKED, 'blocked');
  B.block(d, false);
  B.until(() => d.state === ST.IDLE, 600, 'blockstun over');
  d.facing = Math.sign(r2.x - d.x); B.press(d, 'light');
  B.until(() => B.hits(r2).length === 1, 800, 'the punish');
  ok(B.hits(r2)[0].f & HF.COUNTER, 'the punish is a counter hit (he is still recovering)');
});

test('special trump WHAT DO YOU HAVE TO LOSE?: a grab that empties the special meter and leaves the victim slow', () => {
  const L = new Lab();
  const t = L.add('trump', 1060, Y, { facing: -1, meter: 100 });
  const v = L.add('nye', 1000, Y, { meter: 90 });
  L.press(t, 'special');
  L.until(() => L.events('throw').length > 0, 3000, 'the finish');
  ok(v.meter < 5 && has(L, v, 'slow'), `meter drained (${v.meter.toFixed(1)}) and slowed`);
});

test('special rfk FALCON STRIKE: a marked spot, then a dive that knocks down whoever is still there', () => {
  const L = new Lab();
  const r = L.add('rfk', 1300, Y, { facing: -1, meter: 100 });
  const v = L.add('nye', 1000);
  const dodger = L.add('gates', 1010, Y + 8);
  L.press(r, 'special');
  L.until(() => L.w.zones.length > 0, 1500, 'marker');
  const z = L.w.zones[0];
  ok(ZONE_KINDS[z.k] === 'skymark' && z.armAt > L.w.time, 'a marker that has not gone off yet');
  dodger.y = STAGE.FLOOR_BOTTOM; dodger.x = z.x + 200; // walked out
  L.run(1500);
  ok(L.hits(v).length === 1 && L.hits(dodger).length === 0, 'the dive hits who stayed, not who left');
});

test('special rodgers EXPRESS CERTAINTY: armored charge, heavy knockdown on the FIRST enemy hit, then stops', () => {
  const sp = SPECIALS.rodgers;
  const L = new Lab();
  const r = L.add('rodgers', 1300, Y, { facing: -1, meter: 100 });
  const v1 = L.add('nye', 1050);
  const v2 = L.add('gates', 1010, Y + 4);
  L.press(r, 'special');
  L.until(() => r.state === ST.STRIKE, 1000, 'the charge');
  ok(L.w.certain(r) && (L.w.packFighter(r)[12] & SB.certain), "status 'certain' while charging (and in the snapshot mask)");
  ok(L.events('status', r.id).some((e) => e.s === 'certain'), "a 'status' event with s='certain'");
  const a = L.add('musk', r.x - 50, Y, { facing: 1 }); // swings into the charge: armor
  L.press(a, 'light');
  L.until(() => r.state !== ST.STRIKE, 2000, 'charge end');
  ok(L.hits(v1).length === 1 && (L.hits(v1)[0].f & HF.SPECIAL) && L.hits(v2).length === 0, 'only the first enemy in the path is hit');
  ok(v1.state === ST.DOWN, 'heavy knockdown');
  ok(r.state === ST.RECOVER && !r.stumble, 'a connected charge stops into a normal recovery');
  ok(r.x > v2.x + 20, 'it stopped at the first victim, not running through the rest');
  void sp; void a;
});

test('special rodgers: blocked = bounces off and is staggered; dodged or whiffed = long stumble', () => {
  const sp = SPECIALS.rodgers;
  { // blocked
    const L = new Lab();
    const r = L.add('rodgers', 1300, Y, { facing: -1, meter: 100 });
    const v = L.add('nye', 1050);
    L.block(v); L.run(300);
    L.press(r, 'special');
    L.until(() => r.state === ST.STUN, 1500, 'the bounce');
    const h = L.hits(v)[0];
    ok(h && (h.f & HF.BLOCKED), 'blocked');
    ok(r.dur === sp.blockStagger && r.vx > 0, `staggered ${sp.blockStagger} ms and bounced back (vx ${r.vx.toFixed(0)})`);
    ok(!L.w.certain(r), 'no longer certain');
  }
  { // whiffed
    const L = new Lab();
    const r = L.add('rodgers', 1300, Y, { facing: -1, meter: 100 });
    L.add('nye', 400);
    L.press(r, 'special');
    L.until(() => r.state === ST.RECOVER, 1500, 'end of the charge');
    ok(r.stumble && L.events('stumble', r.id).length === 1, 'a whiff is a stumble (EVENT stumble)');
    const t0 = L.w.time;
    L.until(() => r.state === ST.IDLE, 3000, 'recovered');
    near(L.w.time - t0, sp.whiffRecover, STEP, 'stumble length');
    ok(sp.whiffRecover >= 2 * sp.recover, 'the stumble is long');
  }
  { // dodged through
    const L = new Lab();
    const r = L.add('rodgers', 1300, Y, { facing: -1, meter: 100 });
    const v = L.add('nye', 1100);
    L.press(r, 'special');
    L.until(() => r.state === ST.STRIKE && (r.x - v.x) < 120, 1500, 'close');
    L.input(v, 1, 0); L.press(v, 'dodge');
    L.until(() => r.state !== ST.STRIKE, 1500, 'end of the charge');
    ok(L.hits(v).length === 0 && r.stumble, 'dodged: no hit and a stumble');
  }
});

test('D11: certainty is immune to HEDGED, and a charge through a caveat cloud blows it away (EVENT debunk)', () => {
  const L = new Lab();
  const h = L.add('hank', 1000, Y, { meter: 100 });
  const r = L.add('rodgers', 1450, Y, { facing: -1, meter: 0 });
  L.press(h, 'special');
  L.until(() => L.w.zones.length > 0, 2000, 'the cloud');
  // rodgers standing in the cloud is hedged and cannot even start the charge
  r.x = 1100; r.meter = 100; L.step(2);
  ok(L.w.hedged(r) && !L.w.canSpecial(r), 'hedged Rodgers cannot start EXPRESS CERTAINTY');
  // from outside the cloud he can, and the charge goes straight through it
  r.x = 1000 + SPECIALS.hank.zone.radius + 150; L.run(400);
  ok(!L.w.hedged(r) && L.w.canSpecial(r), 'out of the cloud: free again');
  h.x = 600; // out of the way
  const zid = L.w.zones[0].id;
  L.press(r, 'special');
  let hedgedWhileCertain = false;
  for (let i = 0; i < 60; i += 1) { L.step(); if (L.w.certain(r) && L.w.has(r, 'hedged')) hedgedWhileCertain = true; }
  ok(!hedgedWhileCertain, 'never hedged while certain');
  const d = L.events('debunk');
  ok(d.length === 1 && d[0].id === r.id && d[0].z === zid, `one debunk event for that cloud (${JSON.stringify(d)})`);
  ok(L.w.zones.length === 0, 'the cloud is gone');
  ok(EVENT_KINDS.includes('debunk') && EVENT_KINDS.includes('stumble'), "protocol EVENT_KINDS lists 'debunk' and 'stumble'");
});

test('D11: HEDGED slows everything: an enemy errand channel and an enemy bandwagon rider in the cloud', () => {
  const L = new Lab({ objectives: true });
  const p = propOf(L, 'rogan', 1);
  const r = L.add('r_substack', p.x, p.y);
  L.until(() => r.state === ST.USE, 1000, 'channel start');
  const h = L.add('hank', p.x - 50, p.y, { meter: 100 });
  L.press(h, 'special');
  L.until(() => L.w.hedged(r), 1500, 'hedged');
  const u0 = r.useT; L.step(10);
  near(r.useT - u0, (10 * STEP) / STATUS_FX.HEDGED_WINDUP, 0.01, 'hedged channel progress');
  const L2 = new Lab({ objectives: true });
  const wg = L2.w.wagon;
  const rider = L2.add('r_promo', wg.x, wg.y);
  L2.until(() => rider.state === ST.RIDE, 1500, 'mount');
  const h2 = L2.add('hank', wg.x - 40, wg.y, { meter: 100 });
  L2.press(h2, 'special');
  L2.until(() => L2.w.hedged(rider), 1500, 'hedged rider');
  const x0 = wg.x; L2.run(1000);
  near(x0 - wg.x, WAGON.SPEED * STATUS_FX.HEDGED_SPEED, 2, 'a hedged rider\'s wagon rolls slower');
});

test('special musk FREE AMERICA NOW: an all-caps shockwave knocks down everyone around him', () => {
  const L = new Lab();
  const m = L.add('musk', 1000, Y, { meter: 100 });
  const vs = [L.add('nye', 1080), L.add('gates', 920, Y, { facing: 1 }), L.add('birx', 1000, Y + 60)];
  L.press(m, 'special'); L.run(SPECIALS.musk.windup + 100);
  ok(vs.every((v) => v.state === ST.DOWN), `everyone around is floored (${vs.map((v) => STN[v.state]).join(',')})`);
});

test('special jones BULLHORN RANT: a cone that dazes (stuns) everyone in front, each once', () => {
  const L = new Lab();
  const j = L.add('jones', 1300, Y, { facing: -1, meter: 100 });
  const vs = [L.add('nye', 1200), L.add('gates', 1120, Y + 10)];
  const behind = L.add('birx', 1400, Y, { facing: -1 });
  L.press(j, 'special'); L.run(SPECIALS.jones.windup + SPECIALS.jones.active + 50);
  ok(vs.every((v) => L.hits(v).length === 1 && v.state === ST.STUN), 'everyone in the cone: one hit, stunned');
  ok(L.hits(behind).length === 0, 'nobody behind him');
});

test('special rand GAIN OF FUNCTION: each landed hit stacks damage, getting hit resets, trades are order-independent', () => {
  const L = new Lab();
  const r = L.add('rand', 1060, Y, { facing: -1, meter: 100 });
  const v = L.add('nye', 1000, Y, { maxHp: 999, hp: 999 });
  L.press(r, 'special');
  L.until(() => has(L, r, 'gof') && r.state === ST.IDLE, 2000, 'the buff');
  const dm = [];
  for (let k = 0; k < 3; k += 1) {
    const hp0 = v.hp; L.press(r, 'light'); L.until(() => v.hp < hp0, 600, 'hit'); dm.push(hp0 - v.hp);
    L.until(() => r.state === ST.IDLE && v.state === ST.IDLE, 2000, 'reset'); r.x = v.x + 60;
  }
  ok(r.gof === 3 && dm[2] > dm[0], `stacks grow and hit harder (gof ${r.gof}, dmg ${dm.join(',')})`);
  ok(GOF.MAX >= 3, 'sanity');
  L.press(v, 'light'); L.until(() => L.hits(r).length === 1, 800, 'rand hit');
  ok(r.gof === 0, 'getting hit resets the stacks');
  // a trade: whoever is created first, rand ends the step without a new stack
  for (const order of ['randFirst', 'randLast']) {
    const T = new Lab();
    let a; let b;
    if (order === 'randFirst') { a = T.add('rand', 1060, Y, { facing: -1, meter: 100 }); b = T.add('nye', 1000); } else { b = T.add('nye', 1000); a = T.add('rand', 1060, Y, { facing: -1, meter: 100 }); }
    T.press(a, 'special'); T.until(() => a.state === ST.IDLE && has(T, a, 'gof'), 2000, 'buff');
    T.press(a, 'light'); T.press(b, 'light'); T.run(300);
    ok(T.hits(a).length === 1 && T.hits(b).length === 1 && a.gof === 0, `${order}: a trade leaves no stack (gof ${a.gof})`);
  }
});

test('special desantis DON\'T FAUCI MY FLORIDA: allies in the sun are faster and heal, enemies trudge', () => {
  const L = new Lab();
  const d = L.add('desantis', 1000, Y, { meter: 100 });
  const ally = L.add('rogan', 1040, Y, { hp: 50 });
  const foe = L.add('nye', 960, Y, { facing: 1 });
  L.press(d, 'special'); L.run(1500);
  ok(has(L, ally, 'haste') && has(L, ally, 'regen') && ally.hp > 50, 'ally hasted and healing');
  ok(has(L, foe, 'slow') && !has(L, foe, 'haste'), 'enemy slowed');
});

test('special bret HORSE PASTE: a grab, then the victim gallops home with no control', () => {
  const L = new Lab();
  const b = L.add('bret', 1060, Y, { facing: -1, meter: 100 });
  const v = L.add('nye', 1000);
  L.press(b, 'special');
  L.until(() => has(L, v, 'horse'), 3000, 'horse mode');
  const x0 = v.x;
  L.input(v, 1, 0); L.press(v, 'light'); L.run(1000);
  ok(v.x < x0 - 100 && v.atk === AK.NONE, `gallops toward its own HQ ignoring input (moved ${(v.x - x0).toFixed(0)})`);
});

test('special malone MASS FORMATION: only enemies inside who are LOOKING at him are hypnotised', () => {
  const L = new Lab();
  const m = L.add('malone', 1000, Y, { meter: 100 });
  const looking = L.add('nye', 1100, Y, { facing: -1 });
  const away = L.add('gates', 1080, Y + 20, { facing: 1 });
  L.press(m, 'special'); L.run(SPECIALS.malone.windup + 100);
  ok(looking.state === ST.STUN && L.hits(looking).length === 1, 'the one looking is stunned');
  ok(away.state !== ST.STUN && L.hits(away).length === 0, 'the one looking away is not');
});

test('every hero has a special, and the specials cover all 20 heroes', () => {
  const all = [...HEROES.fauci, ...HEROES.rogan];
  ok(all.length === 20 && all.every((t) => SPECIALS[t] && SPECIALS[t].ai), 'all 20 heroes have a special with a bot hint');
  ok(STATUSES.indexOf('hedged') === 14 && STATUSES.indexOf('certain') === 15 && ZONE_KINDS.indexOf('caveat') === 7, 'D11 wire codes appended (hedged=14, certain=15, caveat=7)');
  ok(PROJ_KINDS[0] === 'chip', 'sanity');
});

// ------------------------------------------------------------------ errands
const propOf = (L, fac, i = 0) => L.w.props.filter((p) => p.faction === fac)[i];
test('errands: stand still to channel; finishing scores 1, gives the buff and puts the prop on cooldown', () => {
  const L = new Lab({ objectives: true });
  const p = propOf(L, 'fauci', 1);
  const f = L.add('nye', p.x, p.y);
  f.meter = 0;
  L.until(() => f.state === ST.USE, 1000, 'channel start');
  const t0 = L.w.time;
  L.until(() => L.events('errand').length === 1, 6000, 'errand done');
  near(L.w.time - t0, ERRANDS.CHANNEL_MS.hero, 2 * STEP, 'hero channel time');
  ok(L.w.errands.fauci === 1, 'scored');
  ok(p.readyAt >= L.w.time + ERRANDS.COOLDOWN_MS - STEP, 'prop on cooldown');
  ok(L.w.snapshot().o[p.id] > 0, 'snapshot shows the restock countdown');
  if (p.kind === 1) ok(f.meter >= ERRANDS.METER, 'meter pickup');
  L.run(2000);
  ok(f.state !== ST.USE, 'a prop on cooldown cannot be used');
});

test('errands: any hit interrupts the channel; enemy props cannot be used', () => {
  const L = new Lab({ objectives: true });
  const p = propOf(L, 'fauci', 0);
  const f = L.add('nye', p.x, p.y);
  L.until(() => f.state === ST.USE, 1000, 'channel start');
  L.run(800);
  const a = L.add('rand', f.x + 60, f.y, { facing: -1 });
  L.press(a, 'light'); L.run(300);
  ok(f.state !== ST.USE && L.w.errands.fauci === 0 && p.user === 0, 'interrupted, nothing scored, prop free');
  const q = propOf(L, 'rogan', 0);
  const g = L.add('gates', q.x, q.y);
  L.run(1500);
  ok(g.state !== ST.USE, 'cannot channel at an enemy prop');
});

test('errands: runners channel ~2.5x faster than heroes; three errands let a runner promote into a hero', () => {
  ok(Math.abs(ERRANDS.CHANNEL_MS.hero / ERRANDS.CHANNEL_MS.runner - 2.5) < 0.05, `runner channel should be 2.5x faster (${ERRANDS.CHANNEL_MS.hero} vs ${ERRANDS.CHANNEL_MS.runner})`);
  const L = new Lab({ objectives: true });
  const p = propOf(L, 'rogan', 0);
  const r = L.add('r_substack', p.x, p.y);
  L.until(() => r.state === ST.USE, 1000, 'channel start');
  const t0 = L.w.time;
  L.until(() => L.events('errand').length === 1, 4000, 'errand done');
  near(L.w.time - t0, ERRANDS.CHANNEL_MS.runner, 2 * STEP, 'runner channel time');
  r.meter = METER.MAX;
  L.press(r, 'special'); L.step(2);
  ok(TYPES[r.type].role === 'hero' && L.events('promote', r.id).length === 1, `promoted into a hero (${r.type})`);
});

// ------------------------------------------------------------------ the bandwagon
test('bandwagon: only runners ride; it rolls toward the enemy HQ; escorts speed it up', () => {
  const L = new Lab({ objectives: true });
  const wg = L.w.wagon;
  const hero = L.add('nye', wg.x, wg.y);
  L.run(1000);
  ok(wg.rider === 0 && hero.state !== ST.RIDE, 'a hero cannot ride');
  hero.x = 3000;
  const r = L.add('f_checker', wg.x, wg.y);
  L.until(() => r.state === ST.RIDE, 1500, 'mount');
  ok(wg.rider === r.id && L.events('mount').length === 1, 'runner mounted');
  const x0 = wg.x; L.run(1000);
  near(wg.x - x0, WAGON.SPEED, 2, 'rolls east (toward Rogan HQ) at WAGON.SPEED');
  hero.x = wg.x - 100; hero.y = wg.y;
  const x1 = wg.x; L.run(1000);
  near(wg.x - x1, WAGON.SPEED * (1 + WAGON.ESCORT_BONUS), 2, 'one escort');
});

test('bandwagon: light hits do not unseat the rider, a heavy hit does (and locks the wagon a moment)', () => {
  const L = new Lab({ objectives: true });
  const wg = L.w.wagon;
  const r = L.add('r_promo', wg.x, wg.y);
  L.until(() => r.state === ST.RIDE, 1500, 'mount');
  const a = L.add('nye', wg.x - 60, wg.y);
  a.x = wg.x - 60;
  for (let i = 0; i < 2; i += 1) { a.x = wg.x - 60; L.press(a, 'light'); L.run(150); }
  ok(r.state === ST.RIDE && L.hits(r).length >= 1, 'light hits: still riding');
  L.until(() => a.state === ST.IDLE, 1500, 'attacker idle');
  for (let i = 0; i < 80 && r.state === ST.RIDE; i += 1) { a.x = wg.x - 60; a.facing = 1; L.press(a, 'light'); L.step(); }
  ok(r.state !== ST.RIDE && wg.rider === 0, 'the finisher knocks the rider off');
  ok(L.events('dismount').some((e) => e.hit === 1) && L.w.time < wg.lockUntil, 'knocked off: locked');
});

test('bandwagon: reaching the enemy HQ ends the round (both directions)', () => {
  for (const [type, winner] of [['f_checker', 'fauci'], ['r_substack', 'rogan']]) {
    const L = new Lab({ objectives: true });
    const wg = L.w.wagon;
    const r = L.add(type, wg.x, wg.y);
    L.until(() => r.state === ST.RIDE, 1500, 'mount');
    wg.x = winner === 'fauci' ? STAGE.BASE_X.rogan - 10 : STAGE.BASE_X.fauci + 10;
    L.until(() => L.rounds().length > 0, 2000, 'round end');
    const e = L.rounds()[0];
    ok(e.winner === winner && e.route === 'wagon', `${winner} wins by the wagon (${JSON.stringify(e)})`);
    ok(L.w.wagon.x === STAGE.WIDTH / 2 && L.w.wagon.rider === 0, 'the wagon resets');
  }
});

// ------------------------------------------------------------------ the curve and round ends
test('round ends: the curve (flattened = Fauci, spiked = Rogan) moved by hits', () => {
  for (const [attacker, victim, start, winner] of [['nye', 'rand', CURVE.PER_HIT * 0.5, 'fauci'], ['rand', 'nye', 100 - CURVE.PER_HIT * 0.5, 'rogan']]) {
    const L = new Lab();
    L.w.curve = start;
    const a = L.add(attacker, 1000);
    const v = L.add(victim, 1000 + 60 * DIR[TYPES[attacker].faction], Y, { facing: -DIR[TYPES[attacker].faction] });
    a.facing = DIR[TYPES[attacker].faction];
    L.press(a, 'light'); L.run(300);
    const e = L.rounds()[0];
    ok(e && e.winner === winner && e.route === 'curve', `${winner} wins on the curve (${JSON.stringify(e)})`);
    ok(L.w.curve === CURVE.START, 'curve resets');
    void v;
  }
});

test('round ends: errands (reaching the goal) and everything resets for the next round', () => {
  const L = new Lab({ objectives: true });
  L.w.errands.rogan = ERRANDS.GOAL - 1;
  const p = propOf(L, 'rogan', 0);
  const r = L.add('r_substack', p.x, p.y);
  L.until(() => L.rounds().length > 0, 5000, 'round end');
  const e = L.rounds()[0];
  ok(e.winner === 'rogan' && e.route === 'errands', `rogan wins on errands (${JSON.stringify(e)})`);
  ok(L.w.errands.rogan === 0 && L.w.errands.fauci === 0 && L.w.props.every((q) => q.readyAt === 0), 'errands and props reset');
  ok(L.w.score.rogan === 1 && L.w.routeWins.errands === 1, 'score and route tally');
  void r;
});

test('the stakes: every curve push doubles each CURVE.DOUBLING_MS of round time', () => {
  const push = (elapsed) => {
    const L = new Lab();
    L.w.time = 1e6; L.w.roundStart = L.w.time - elapsed;
    const a = L.add('nye', 1000);
    L.add('rand', 1060, Y, { facing: -1 });
    const c0 = L.w.curve;
    L.press(a, 'light'); L.run(250);
    return c0 - L.w.curve;
  };
  const p0 = push(0); const p1 = push(CURVE.DOUBLING_MS); const p2 = push(2 * CURVE.DOUBLING_MS);
  near(p0, CURVE.PER_HIT * CURVE.HUMAN_MULT, 0.02, 'one light hit (by a human) at the start of a round');
  near(p1 / p0, 2, 0.05, 'x2 after one doubling');
  near(p2 / p0, 4, 0.1, 'x4 after two');
});

test('simultaneous trades: both hits land the same step, whoever was created first', () => {
  const res = [];
  for (const order of [0, 1]) {
    const L = new Lab();
    let a; let b;
    if (order === 0) { a = L.add('nye', 1000); b = L.add('rand', 1060); } else { b = L.add('rand', 1060); a = L.add('nye', 1000); }
    L.press(a, 'light'); L.press(b, 'light'); L.run(300);
    const ha = L.hits(a); const hb = L.hits(b);
    ok(ha.length === 1 && hb.length === 1 && ha[0].t === hb[0].t, 'one hit each, same step');
    res.push([a.hp, b.hp, a.state, b.state, L.w.curve.toFixed(4)].join('/'));
  }
  ok(res[0] === res[1], `identical outcome in both creation orders (${res.join(' vs ')})`);
});

test('spawn protection: a PICK swaps type at once only while untouched after spawning (never as a free heal later)', () => {
  const L = new Lab();
  const v = L.add('nye', 1000);
  L.w.respawn(v);
  ok(L.w.setPick(v.id, 'gates') && v.type === 'gates', 'fresh spawn: swapped at once');
  v.hp = 20; v.invulnUntil = L.w.time + 300; // e.g. the wake-up invulnerability after a knockdown
  v.spawnUntil = 0;
  L.w.setPick(v.id, 'biden');
  ok(v.type === 'gates' && v.hp === 20 && v.pick === 'biden', 'later: just queued for the next spawn');
});

// ------------------------------------------------------------------ frames (owner bug: the walking-left front flip)
test('frames: walking left never uses a KO / hurt frame (scripts/test-frames.mjs)', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const r = spawnSync(process.execPath, [resolve(here, 'test-frames.mjs')], { encoding: 'utf8' });
  ok(r.status === 0, `test-frames.mjs failed:\n${(r.stderr || r.stdout || '').trim()}`);
});

// ------------------------------------------------------------------ run
const only = process.argv[2];
const t0 = Date.now();
let pass = 0; let fail = 0;
for (const t of tests) {
  if (only && !t.name.includes(only)) continue;
  const s = Date.now();
  try {
    t.fn();
    pass += 1;
    console.log(`✓ ${t.name} (${Date.now() - s} ms)`);
  } catch (e) {
    fail += 1;
    console.log(`✗ ${t.name}\n    ${e instanceof Fail ? e.message : e.stack}`);
  }
}
console.log(`\n${fail ? '✗' : '✓'} sim rules: ${pass} passed, ${fail} failed (${Date.now() - t0} ms)`);
if (fail) process.exit(1);

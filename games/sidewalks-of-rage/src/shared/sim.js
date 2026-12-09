// Authoritative battle simulation (v3, specs/007). Pure JS, no I/O, fixed 25 ms steps.
// The server runs it (server/index.js); the browser runs the same code as the offline fallback; the balance
// simulator and the rules tests drive it directly.
//
// One round has three ways to end (see spec D1): THE CURVE (combat), ERRANDS (economy), THE BANDWAGON (race).
// Each step: (1) every fighter advances its own state machine from inputs / bot intents, (2) all strikes,
// projectiles and area effects of this step are collected, (3) they are classified against the victims' state
// BEFORE any of them is applied and then applied together, so trades are trades and no team moves first.
import {
  STAGE, SIM, CURVE, ERRANDS, WAGON, UNDERDOG, MOVE, ATTACKS, COMBO, DMG, GUARD, DODGE, FIGHTER, METER, GRAB,
  STATUS_FX, SIX_FEET, FACTIONS, DIR, OTHER, clamp, propSlot
} from './tuning.js';
import { TYPES, HEROES, RUNNERS, ST, AK, BTN, HF, RF, STATUSES, SB, PROJ_KINDS, ZONE_KINDS } from './roster.js';
import { SPECIALS, GOF } from './specials.js';
import { think } from './bots.js';

const STEP = SIM.STEP_MS;
const q25 = (v) => Math.max(STEP, Math.round(v / STEP) * STEP);
export const FREE = (s) => s === ST.IDLE || s === ST.WALK;
export const ALIVE = (f) => f.state !== ST.KO && f.state !== ST.DEAD;
const LIGHT_KEY = { [AK.LIGHT1]: 'light1', [AK.LIGHT2]: 'light2', [AK.LIGHT3]: 'light3', [AK.JUMPKICK]: 'jumpkick' };
const MID = STAGE.WIDTH / 2;
const ELLIPSE_Y = 0.55; // area effects are ellipses on the 2.5D floor: y radius = r * this

// Basic-attack frame data for one fighter type (base table x the type's multipliers), cached.
const lightCache = new Map();
export function lightSpec(type, atk) {
  const key = `${type}:${atk}`;
  let s = lightCache.get(key);
  if (!s) {
    const base = ATTACKS[LIGHT_KEY[atk]];
    const T = TYPES[type];
    s = {
      ...base,
      windup: atk === AK.JUMPKICK ? 0 : q25(base.windup * T.atk),
      recover: q25(base.recover * T.atk),
      dmg: base.dmg * T.dmg * (T.role === 'runner' ? ATTACKS.RUNNER_DMG : 1),
      reach: base.reach * T.reach,
      melee: true
    };
    lightCache.set(key, s);
  }
  return s;
}
export const specOf = (f) => (f.atk === AK.SPECIAL ? SPECIALS[f.type] : lightSpec(f.type, f.atk));

export class World {
  constructor({
    rng = Math.random, heroes = SIM.HEROES, runners = SIM.RUNNERS, curve = CURVE.START, score = {},
    objectives = true, underdog = true, lineup = null, bots = true
  } = {}) {
    this.rng = rng;
    this.slots = { hero: heroes, runner: runners };
    this.objectives = objectives; // false = no errands / bandwagon (duels, some tests)
    this.underdogOn = underdog;
    this.lineup = lineup;         // {fauci:[types], rogan:[types]}: fixed bot types instead of the rotating cast
    this.botsOn = bots;
    this.time = 0;
    this.curve = clamp(Number(curve) || CURVE.START, 1, 99);
    this.errands = { fauci: 0, rogan: 0 };
    this.wagon = { x: MID, y: STAGE.WAGON_Y, rider: 0, lockUntil: 0 };
    this.props = [];
    for (let i = 0; i < ERRANDS.SLOTS; i += 1) this.props.push({ id: i, ...propSlot(i), y: STAGE.PROP_Y, readyAt: 0, user: 0 });
    this.score = { fauci: score.fauci | 0, rogan: score.rogan | 0 };
    this.routeWins = { curve: 0, errands: 0, wagon: 0 };
    this.fighters = new Map();
    this.projectiles = [];
    this.zones = [];
    this.pending = [];
    this.events = [];
    this.nextId = 1;
    this.nextFx = 1;
    this.pauseUntil = 0;
    this.roundStart = 0;
    this.rosterDirty = true;
    this.lineupCursor = { fauci: 0, rogan: 0 };
    this.stats = { hits: 0, kos: 0, rounds: 0, types: {}, curve: {} };
    this.balanceBots();
  }

  // ------------------------------------------------------------------ helpers
  rand(a, b) { return a + this.rng() * (b - a); }
  pick(arr) { return arr[Math.floor(this.rng() * arr.length)]; }
  has(f, status) { return (f.status[status] || 0) > this.time; }
  // EXPRESS CERTAINTY (D11): mid-charge. Derived from the state, so it can never go stale.
  certain(f) { return f.atk === AK.SPECIAL && f.state === ST.STRIKE && Boolean(SPECIALS[f.type] && SPECIALS[f.type].certain); }
  // HEDGED (D11): inside an enemy caveat cloud; certainty is immune.
  hedged(f) { return this.has(f, 'hedged') && !this.certain(f); }
  // Every special-meter gain goes through here (a frozen meter gains nothing).
  gainMeter(f, amount) {
    if (amount > 0 && !this.has(f, 'meterFreeze')) f.meter = Math.min(METER.MAX, f.meter + amount);
  }
  emit(k, data) { this.events.push({ type: 'EVENT', k, ...data }); }
  tstat(type) { return (this.stats.types[type] ||= { dmg: 0, taken: 0, kos: 0, deaths: 0, specials: 0, specialHits: 0, errands: 0, rideMs: 0, lives: 0, parries: 0, fieldMs: 0, wonMs: 0, lostMs: 0, markMs: 0, hedges: 0, debunks: 0, chargeHits: 0, chargeBlocked: 0, chargeWhiffs: 0, unseats: 0 }); }

  humanCounts() {
    const c = { fauci: 0, rogan: 0 };
    for (const f of this.fighters.values()) if (f.human) c[f.faction] += 1;
    return c;
  }
  botCounts() {
    const c = { fauci: 0, rogan: 0 };
    for (const f of this.fighters.values()) if (!f.human) c[f.faction] += 1;
    return c;
  }

  // How far along its best route a team is, 0..1.
  progress(fac) {
    const c = fac === 'fauci' ? (50 - this.curve) / 50 : (this.curve - 50) / 50;
    if (!this.objectives) return Math.max(0, c);
    const e = this.errands[fac] / ERRANDS.GOAL;
    const span = STAGE.BASE_X.rogan - MID;
    const w = (DIR[fac] * (this.wagon.x - MID)) / span;
    return Math.max(0, c, e, w);
  }
  // Positive = Rogan ahead, negative = Fauci ahead (-1..1).
  lead() { return this.progress('rogan') - this.progress('fauci'); }
  trailing() { const l = this.lead(); return l > 0.001 ? 'fauci' : l < -0.001 ? 'rogan' : null; }
  gap() { return Math.min(1, Math.abs(this.lead())); }

  // Fewer humans first; on a tie, the side that's behind; dead even -> coin flip.
  chooseFaction() {
    const h = this.humanCounts();
    if (h.fauci !== h.rogan) return h.fauci < h.rogan ? 'fauci' : 'rogan';
    return this.trailing() || this.pick(FACTIONS);
  }

  spawnPoint(faction) {
    const d = DIR[faction];
    const x = this.wagon.x - d * this.rand(STAGE.SPAWN_BEHIND[0], STAGE.SPAWN_BEHIND[1]);
    return {
      x: clamp(x, STAGE.EDGE + 30, STAGE.WIDTH - STAGE.EDGE - 30),
      y: this.rand(STAGE.FLOOR_TOP + 14, STAGE.FLOOR_BOTTOM - 10)
    };
  }

  fieldedTypes(faction) {
    const s = new Set();
    for (const f of this.fighters.values()) if (f.faction === faction) s.add(f.type);
    return s;
  }
  // A type for a bot: the fixed lineup if given, else a hero/runner nobody on that team is using right now.
  botType(faction, role) {
    if (this.lineup) {
      const list = (this.lineup[faction] || []).filter((t) => TYPES[t].role === role);
      if (list.length) return list[(this.lineupCursor[faction]++) % list.length];
    }
    const pool = role === 'hero' ? HEROES[faction] : RUNNERS[faction];
    const used = this.fieldedTypes(faction);
    const free = pool.filter((t) => !used.has(t));
    return this.pick(free.length ? free : pool);
  }

  makeFighter({ faction, type, human, name, slot }) {
    const T = TYPES[type];
    const p = this.spawnPoint(faction);
    const f = {
      id: this.nextId++, faction, type, slot: slot || T.role, human: Boolean(human), name: name || '',
      x: p.x, y: p.y, z: 0, vx: 0, vz: 0, dvx: 0, dvy: 0,
      facing: DIR[faction], mx: 0, my: 0, btn: 0, queued: null, queuedAt: 0,
      maxHp: Math.round(FIGHTER.HP * T.hp), hp: Math.round(FIGHTER.HP * T.hp),
      guard: GUARD.MAX * T.guard, meter: T.role === 'hero' ? METER.START : 0,
      state: ST.IDLE, stateT: 0, dur: 0, atk: AK.NONE, atkHit: new Set(), atkConnected: false, atkTick: 0, windT: 0, stumble: false,
      combo: 0, comboUntil: 0, landed: false,
      invulnUntil: this.time + FIGHTER.INVULN_MS, spawnUntil: this.time + FIGHTER.INVULN_MS, dodgeReadyAt: 0, blockStart: 0,
      blkHeld: false, blockPressAt: -1e9, blockReleaseAt: -1e9, parryOk: false,
      blockstunUntil: 0, lastGuardHit: -1e9, gotHitAt: -1,
      status: {}, holdId: 0, heldBy: 0, holdT: 0, holdTickT: 0, mash: 0,
      comboHits: 0, comboDmg: 0, comboResetAt: 0,
      useProp: -1, useT: 0, settleT: 0, gof: 0, soakN: 0,
      respawnAt: 0, kos: 0, deaths: 0, pick: null, fav: null,
      ai: human ? null : { skill: this.rand(SIM.BOT_SKILL[0], SIM.BOT_SKILL[1]), nextThink: 0, mood: this.rng(), yOff: this.rand(-40, 40), seen: new Map(), blockUntil: 0, job: null, jobUntil: 0, strafe: 0 }
    };
    this.fighters.set(f.id, f);
    this.tstat(type).lives += 1;
    this.rosterDirty = true;
    return f;
  }

  // ------------------------------------------------------------------ humans
  // defer = true: the fighter waits off-field for up to SIM.PICK_MS while its player picks a character
  // (PICK with go spawns it at once); false: spawn immediately.
  addHuman(name, pick, defer = false) {
    const h = this.humanCounts();
    if (h.fauci + h.rogan >= SIM.MAX_HUMANS) return null;
    const faction = this.chooseFaction();
    const want = pick && typeof pick === 'object' ? pick[faction] : pick;
    const type = TYPES[want] && TYPES[want].faction === faction ? want : this.botType(faction, 'hero');
    const f = this.makeFighter({ faction, type, human: true, name: (name || '').slice(0, 16) });
    if (TYPES[type].role === 'hero') f.fav = type;
    if (defer) { f.picking = true; f.respawnAt = this.time + SIM.PICK_MS; this.setState(f, ST.DEAD); }
    this.balanceBots();
    return f;
  }

  removeFighter(id) {
    const f = this.fighters.get(id);
    if (!f) return;
    this.interrupt(f);
    if (f.heldBy) { const g = this.fighters.get(f.heldBy); if (g) this.endHold(g, false); }
    this.fighters.delete(id);
    this.rosterDirty = true;
    this.balanceBots();
  }

  setInput(id, mx, my, btn) {
    const f = this.fighters.get(id);
    if (!f) return;
    f.mx = clamp(Number(mx) || 0, -1, 1);
    f.my = clamp(Number(my) || 0, -1, 1);
    f.btn = Number(btn) | 0;
  }

  action(id, a) {
    const f = this.fighters.get(id);
    if (!f || !ALIVE(f)) return;
    if (a === 'light' || a === 'special' || a === 'jump' || a === 'dodge') { f.queued = a; f.queuedAt = this.time; }
  }

  // Choose the type for the next spawn. Applies at once while still under untouched spawn protection (not the brief
  // invulnerability after getting up or escaping a grab: that would be a free full heal).
  setPick(id, type, go = false) {
    const f = this.fighters.get(id);
    const T = TYPES[type];
    const ok = Boolean(f && T && T.faction === f.faction);
    if (f && f.picking) { // still choosing before the first spawn: retype now, and `go` sends them in
      if (ok && f.type !== type) this.retype(f, type);
      if (ok && T.role === 'hero') f.fav = type;
      if (go) f.respawnAt = this.time;
      return ok;
    }
    if (!ok) return false;
    f.pick = type;
    if (T.role === 'hero') f.fav = type;
    const fresh = this.time < f.spawnUntil && this.time < f.invulnUntil && f.hp >= f.maxHp;
    if (ALIVE(f) && fresh && FREE(f.state) && f.type !== type) { this.retype(f, type); f.pick = null; }
    return true;
  }

  retype(f, type) {
    const T = TYPES[type];
    f.type = type;
    f.slot = f.human ? T.role : f.slot;
    f.maxHp = Math.round(FIGHTER.HP * T.hp);
    f.hp = f.maxHp;
    f.guard = GUARD.MAX * T.guard;
    f.meter = T.role === 'hero' ? METER.START : 0;
    this.tstat(type).lives += 1;
    this.rosterDirty = true;
  }

  // Keep each side at its hero + runner slots; humans displace bots of the same slot; the trailing side gets +1 hero.
  balanceBots() {
    if (!this.botsOn) return;
    const trailing = this.underdogOn && this.gap() >= UNDERDOG.BONUS_BOT_AT ? this.trailing() : null;
    for (const fac of FACTIONS) {
      for (const role of ['hero', 'runner']) {
        const mine = [...this.fighters.values()].filter((f) => f.faction === fac && f.slot === role);
        const humans = mine.filter((f) => f.human).length;
        const bots = mine.filter((f) => !f.human);
        let want = Math.max(0, this.slots[role] - humans);
        if (role === 'hero' && trailing === fac && this.slots.hero > 0) want += 1;
        for (let i = bots.length; i < want; i += 1) this.makeFighter({ faction: fac, type: this.botType(fac, role), human: false, slot: role });
        if (bots.length > want) {
          // Retire the least-involved bots first: dead/KO'd, then farthest from the bandwagon.
          bots.sort((p, q) => (ALIVE(p) - ALIVE(q)) || (Math.abs(q.x - this.wagon.x) - Math.abs(p.x - this.wagon.x)));
          for (let i = 0; i < bots.length - want; i += 1) { this.interrupt(bots[i]); if (bots[i].heldBy) { const g = this.fighters.get(bots[i].heldBy); if (g) this.endHold(g, false); } this.fighters.delete(bots[i].id); }
          this.rosterDirty = true;
        }
      }
    }
  }

  // ------------------------------------------------------------------ state helpers
  setState(f, s, dur = 0) { f.state = s; f.stateT = 0; f.dur = dur; if (s !== ST.RECOVER) f.stumble = false; }

  toIdle(f) {
    if (f.state === ST.HURT || f.state === ST.STUN || f.state === ST.DOWN || f.state === ST.GETUP || f.state === ST.HELD) f.comboResetAt = this.time + COMBO.RESET_MS;
    f.atk = AK.NONE;
    this.setState(f, ST.IDLE);
  }

  addStatus(f, name, ms) {
    if (!ALIVE(f) || this.has(f, 'quarantine')) return;
    // a stun never stands a knocked-down fighter back up (that would dodge the combo cap and the safe fall)
    if (name === 'stun') { if (f.state !== ST.DOWN) this.stun(f, ms); return; }
    if (name === 'drain') { f.meter = 0; return; }
    f.status[name] = Math.max(f.status[name] || 0, this.time + ms);
    if (name === 'quarantine') { this.interrupt(f); f.atk = AK.NONE; f.queued = null; f.vx = 0; this.setState(f, ST.IDLE); }
    if (name === 'horse') { this.interrupt(f); if (FREE(f.state) || f.state === ST.BLOCK || f.state === ST.WINDUP || f.state === ST.RECOVER) { f.atk = AK.NONE; this.setState(f, ST.IDLE); } }
    this.emit('status', { id: f.id, s: name, ms });
  }

  // Drop whatever the fighter was busy with (a grab, an errand, the bandwagon).
  interrupt(f) {
    if (f.state === ST.HOLD) this.endHold(f, false);
    if (f.state === ST.USE) this.cancelUse(f);
    if (f.state === ST.RIDE) this.dismount(f, true);
  }

  stun(f, ms) {
    if (!ALIVE(f)) return;
    this.interrupt(f);
    f.atk = AK.NONE;
    f.queued = null;
    f.combo = 0;
    f.comboUntil = 0;
    this.setState(f, ST.STUN, ms);
  }

  speedMult(f) {
    let m = TYPES[f.type].speed;
    if (this.has(f, 'slow')) m *= STATUS_FX.SLOW;
    if (this.has(f, 'haste')) m *= STATUS_FX.HASTE;
    if (this.has(f, 'flat')) m *= STATUS_FX.FLAT_SPEED;
    if (this.hedged(f)) m *= STATUS_FX.HEDGED_SPEED;
    return m;
  }

  // Outgoing damage multiplier (type damage is already inside the light spec; specials are absolute).
  dmgMult(f) {
    let m = 1;
    if (this.has(f, 'dmgUp')) m *= STATUS_FX.DMG_UP;
    if (this.has(f, 'dmgDown')) m *= STATUS_FX.DMG_DOWN;
    if (f.gof && this.has(f, 'gof')) m *= 1 + GOF.PER_STACK * f.gof;
    if (this.underdogOn && this.trailing() === f.faction) m *= 1 + UNDERDOG.DMG * this.gap();
    return m;
  }

  // The faction a fighter's attacks hurt: the other team, unless hijacked (then its own).
  hurts(a) { return this.has(a, 'hijack') ? a.faction : OTHER[a.faction]; }

  armored(f) {
    if (this.has(f, 'armor')) return true;
    if (f.atk !== AK.SPECIAL) return false;
    if (this.certain(f)) return true; // the EXPRESS CERTAINTY charge (its wind-up is not armored)
    const sp = SPECIALS[f.type];
    return Boolean(sp && sp.armor) && (f.state === ST.WINDUP || f.state === ST.STRIKE);
  }

  // ------------------------------------------------------------------ actions
  startAttack(f, kind) {
    f.atk = kind;
    f.atkHit.clear();
    f.atkConnected = false;
    f.atkTick = 0;
    f.windT = 0;
    f.stumble = false;
    f.invulnUntil = Math.min(f.invulnUntil, this.time); // attacking ends spawn protection
    this.setState(f, kind === AK.JUMPKICK ? ST.STRIKE : ST.WINDUP);
  }

  startSpecial(f) {
    f.meter = 0;
    f.combo = 0;
    f.soakN = 0;
    this.startAttack(f, AK.SPECIAL);
    this.tstat(f.type).specials += 1;
    this.emit('special', { id: f.id });
  }

  startDodge(f) {
    let dx = f.mx;
    let dy = f.my;
    if (this.has(f, 'hijack') && f.human) { dx = -dx; dy = -dy; }
    if (Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3) { dx = -f.facing; dy = 0; } // neutral = hop back
    const len = Math.hypot(dx, dy) || 1;
    f.dvx = (dx / len) * DODGE.SPEED;
    f.dvy = (dy / len) * DODGE.SPEED_Y;
    f.dodgeReadyAt = this.time + DODGE.COOLDOWN;
    f.atk = AK.NONE;
    f.vx = 0;
    f.invulnUntil = Math.min(f.invulnUntil, this.time);
    this.setState(f, ST.DODGE);
    this.emit('dodge', { id: f.id });
  }

  startBlock(f) {
    f.blockStart = this.time;
    f.atk = AK.NONE;
    this.setState(f, ST.BLOCK);
  }

  // Block-button edges (run every step before the state machines). A PARRY needs a fresh press shortly before impact:
  // holding block through hitstun or a recovery and getting a block state "for free" afterwards is never a parry, and
  // re-pressing within PARRY_LOCKOUT of the last release (mashing) isn't either.
  trackBlockButton(f) {
    const held = (f.btn & BTN.BLOCK) !== 0;
    if (held && !f.blkHeld) { f.blockPressAt = this.time; f.parryOk = this.time - f.blockReleaseAt >= GUARD.PARRY_LOCKOUT; }
    else if (!held && f.blkHeld) f.blockReleaseAt = this.time;
    f.blkHeld = held;
  }
  parries(v) { return v.parryOk && this.time - v.blockPressAt <= GUARD.PARRY_MS; }

  canSpecial(f) {
    return TYPES[f.type].role === 'hero' && f.meter >= METER.MAX && !this.has(f, 'silence') && !this.hedged(f) && f.z === 0 && Boolean(SPECIALS[f.type]);
  }

  promote(f) {
    const pool = HEROES[f.faction];
    const used = this.fieldedTypes(f.faction);
    const type = f.human && f.fav && TYPES[f.fav] ? f.fav : this.pick(pool.filter((t) => !used.has(t)).length ? pool.filter((t) => !used.has(t)) : pool);
    const slot = f.slot;
    this.retype(f, type);
    f.slot = f.human ? 'hero' : slot; // a promoted bot goes back to its runner slot when it respawns
    f.meter = METER.PROMOTE_START;
    f.invulnUntil = this.time + 800;
    this.emit('promote', { id: f.id, t: type });
    if (f.human) this.balanceBots();
  }

  // Consume a buffered button press if the fighter can act on it now. Returns true if it started something.
  tryQueued(f) {
    const q = f.queued;
    if (!q) return false;
    if (this.time - f.queuedAt > SIM.INPUT_BUFFER_MS) { f.queued = null; return false; }
    const T = TYPES[f.type];
    if (q === 'light') {
      f.queued = null;
      if (f.z > 0) {
        if (f.atk === AK.NONE) { this.startAttack(f, AK.JUMPKICK); return true; }
        return false;
      }
      const max = T.role === 'runner' ? ATTACKS.RUNNER_CHAIN : COMBO.LENGTH;
      const chaining = this.time < f.comboUntil && f.combo > 0 && f.combo < max;
      f.combo = chaining ? f.combo + 1 : 1;
      this.startAttack(f, f.combo === 1 ? AK.LIGHT1 : f.combo === 2 ? AK.LIGHT2 : AK.LIGHT3);
      return true;
    }
    if (q === 'special') {
      f.queued = null;
      if (T.role === 'runner') { if (f.meter >= METER.MAX) { this.promote(f); return true; } return false; }
      if (this.canSpecial(f)) { this.startSpecial(f); return true; }
      return false;
    }
    if (q === 'jump') {
      f.queued = null;
      if (f.z === 0 && !this.has(f, 'flat')) { f.vz = MOVE.JUMP_V; f.z = 0.01; this.emit('jump', { id: f.id }); }
      return false;
    }
    if (q === 'dodge') {
      if (this.time >= f.dodgeReadyAt && f.z === 0 && !this.has(f, 'flat')) { f.queued = null; this.startDodge(f); return true; }
      return false; // stays buffered until the cooldown ends or the buffer expires
    }
    return false;
  }

  // ------------------------------------------------------------------ per-fighter step
  stepFighter(f, dt) {
    const s = dt / 1000;
    f.stateT += dt;
    if (f.state === ST.DEAD) {
      if (this.time >= f.respawnAt) this.respawn(f);
      return;
    }
    const T = TYPES[f.type];
    if (f.state !== ST.KO) {
      this.tstat(f.type).fieldMs += dt;
      if (T.role === 'hero') this.gainMeter(f, METER.PASSIVE * T.meter * s);
      if (f.state !== ST.BLOCK && this.time - f.lastGuardHit > GUARD.REGEN_DELAY) f.guard = Math.min(GUARD.MAX * T.guard, f.guard + GUARD.REGEN * s);
      if (this.has(f, 'regen')) f.hp = Math.min(f.maxHp, f.hp + STATUS_FX.REGEN * s);
      if (f.status.doom && f.status.doom <= this.time) { f.status.doom = 0; this.ko(f, null, 'doom'); }
    }
    this.trackBlockButton(f);
    if (ALIVE(f) && this.has(f, 'quarantine')) {
      // boxed in: no acting, no moving; mashing cracks the box a little
      if (f.queued) { f.status.quarantine -= STATUS_FX.QUARANTINE_MASH_MS; f.queued = null; }
      f.vx = 0;
      this.physics(f, s);
      return;
    }

    switch (f.state) {
      case ST.KO:
        if (f.stateT >= FIGHTER.KO_MS) this.setState(f, ST.DEAD);
        break;
      case ST.HURT:
      case ST.STUN:
        if (f.stateT >= f.dur) this.toIdle(f);
        break;
      case ST.DOWN:
        if (f.landed) {
          const techable = f.stateT - f.landT <= DODGE.TECH_MS;
          if (techable && f.queued === 'dodge' && this.time - f.queuedAt <= SIM.INPUT_BUFFER_MS) {
            f.queued = null;
            f.vx = clamp(f.mx, -1, 1) * 260;
            this.setState(f, ST.GETUP, DODGE.TECH_GETUP);
            this.emit('tech', { id: f.id });
          } else if (f.stateT - f.landT >= FIGHTER.DOWN_MS) this.setState(f, ST.GETUP, FIGHTER.GETUP_MS);
        }
        break;
      case ST.GETUP:
        if (f.stateT >= f.dur) { this.toIdle(f); f.invulnUntil = Math.max(f.invulnUntil, this.time + FIGHTER.WAKE_INVULN); }
        break;
      case ST.HELD:
        if (f.queued) { f.mash += 1; f.queued = null; }
        break;
      case ST.HOLD:
        break; // driven by stepHolds
      case ST.DODGE:
        f.x += f.dvx * s;
        f.y += f.dvy * s;
        if (f.stateT >= DODGE.MS) this.toIdle(f);
        break;
      case ST.BLOCK:
        if (this.time < f.blockstunUntil) break;
        if (Math.abs(f.mx) > 0.5) f.facing = Math.sign(f.mx);
        if (f.queued === 'dodge' || f.queued === 'special') { if (this.tryQueued(f)) break; }
        if (!(f.btn & BTN.BLOCK) && f.stateT >= GUARD.MIN_MS) {
          this.toIdle(f);
          this.tryQueued(f);
        }
        break;
      case ST.WINDUP:
      case ST.STRIKE:
      case ST.RECOVER:
        this.stepAttack(f, dt);
        break;
      case ST.USE:
        if (Math.abs(f.mx) > 0.3 || Math.abs(f.my) > 0.3 || f.queued || (f.btn & BTN.BLOCK)) { this.cancelUse(f); this.toIdle(f); }
        break;
      case ST.RIDE:
        if (f.stateT >= WAGON.MIN_RIDE_MS && (Math.abs(f.mx) > 0.5 || Math.abs(f.my) > 0.5 || f.queued)) { this.dismount(f, false); f.queued = null; }
        break;
      default:
    }

    if (FREE(f.state)) this.stepFree(f, s);
    else if (f.atk === AK.JUMPKICK && f.z > 0) this.move(f, s, 1);
    this.physics(f, s);
  }

  // Idle / walking: block, buffered actions, movement.
  stepFree(f, s) {
    if (this.has(f, 'horse')) { // galloping home, no control
      f.queued = null;
      f.facing = -DIR[f.faction];
      f.x += f.facing * MOVE.SPEED_X * TYPES[f.type].speed * STATUS_FX.HORSE_SPEED * s;
      if (f.state !== ST.WALK) this.setState(f, ST.WALK);
      return;
    }
    if ((f.btn & BTN.BLOCK) && f.z === 0) { this.startBlock(f); return; }
    if (this.tryQueued(f)) return;
    this.move(f, s, 1);
    const moving = Math.abs(f.mx) > 0.1 || Math.abs(f.my) > 0.1;
    if (moving && f.state !== ST.WALK) this.setState(f, ST.WALK);
    else if (!moving && f.state !== ST.IDLE) this.setState(f, ST.IDLE);
  }

  move(f, s, k) {
    let mx = f.mx;
    let my = f.my;
    if (f.human && this.has(f, 'hijack')) { mx = -mx; my = -my; }
    const m = this.speedMult(f) * k;
    f.x += mx * MOVE.SPEED_X * m * s;
    f.y += my * MOVE.SPEED_Y * m * s;
    if (mx > 0.15) f.facing = 1; else if (mx < -0.15) f.facing = -1;
  }

  physics(f, s) {
    if (f.z > 0 || f.vz > 0) {
      f.z += f.vz * s;
      f.vz -= MOVE.GRAVITY * s;
      if (f.z <= 0) {
        f.z = 0;
        f.vz = 0;
        if (f.state === ST.DOWN && !f.landed) { f.landed = true; f.landT = f.stateT; f.vx *= 0.35; }
        else if (f.atk === AK.JUMPKICK) { this.setState(f, ST.RECOVER); }
        else if (f.atk === AK.SPECIAL && SPECIALS[f.type].kind === 'slam' && f.state === ST.STRIKE) f.stateT = Math.max(f.stateT, SPECIALS[f.type].active);
      }
    }
    if (f.vx) {
      f.x += f.vx * s;
      f.vx *= Math.exp(-MOVE.KNOCK_FRICTION * s);
      if (Math.abs(f.vx) < 4) f.vx = 0;
    }
    f.x = clamp(f.x, STAGE.EDGE, STAGE.WIDTH - STAGE.EDGE);
    f.y = clamp(f.y, STAGE.FLOOR_TOP, STAGE.FLOOR_BOTTOM);
  }

  // ------------------------------------------------------------------ attacks
  stepAttack(f, dt) {
    const sp = specOf(f);
    const special = f.atk === AK.SPECIAL;
    if (f.state === ST.WINDUP) {
      // wind-up progress (HEDGED fighters wind up STATUS_FX.HEDGED_WINDUP times slower, D11)
      f.windT += this.hedged(f) ? dt / STATUS_FX.HEDGED_WINDUP : dt;
      if (f.windT >= sp.windup) {
        this.setState(f, ST.STRIKE);
        f.atkTick = 0;
        if (sp.lunge) f.vx = f.facing * sp.lunge;
        if (special) this.specialStart(f, sp);
      }
    }
    if (f.state === ST.STRIKE) {
      if (special) this.specialActive(f, sp, dt);
      if (f.atk !== AK.JUMPKICK && f.state === ST.STRIKE && f.stateT >= sp.active) {
        if (special) this.specialEnd(f, sp);
        if (f.state === ST.STRIKE) this.setState(f, ST.RECOVER);
      }
    }
    if (f.state === ST.RECOVER) {
      const light12 = f.atk === AK.LIGHT1 || f.atk === AK.LIGHT2;
      if (light12) {
        f.comboUntil = this.time + COMBO.WINDOW_MS;
        if (f.stateT >= COMBO.CANCEL_MS && f.queued && this.time - f.queuedAt <= SIM.INPUT_BUFFER_MS) {
          const max = TYPES[f.type].role === 'runner' ? ATTACKS.RUNNER_CHAIN : COMBO.LENGTH;
          if (f.queued === 'light' && f.combo < max) { this.tryQueued(f); return; }
          if (f.atkConnected && f.queued === 'special' && this.canSpecial(f) && !SPECIALS[f.type].raw) { f.queued = null; this.startSpecial(f); return; }
          if (f.atkConnected && f.queued === 'dodge' && this.time >= f.dodgeReadyAt) { f.queued = null; this.startDodge(f); return; }
        }
      }
      const rec = special && f.stumble ? (sp.whiffRecover || sp.recover) : sp.recover;
      if (f.stateT >= rec) {
        if (f.atk === AK.LIGHT3 || f.atk === AK.SPECIAL) f.combo = 0;
        f.stumble = false;
        this.toIdle(f);
      }
    }
  }

  // The moment a special's wind-up ends.
  specialStart(f, sp) {
    const mult = this.dmgMult(f);
    const hurts = this.hurts(f);
    switch (sp.kind) {
      case 'projectile': {
        const p = sp.proj;
        this.projectiles.push({
          id: this.nextFx++, k: PROJ_KINDS.indexOf(p.k), owner: f.id, hurts, x: f.x + f.facing * 30, y: f.y, z: p.z ?? 42,
          vx: f.facing * p.speed, until: this.time + p.life, radius: p.radius, depth: p.depth,
          h: { ...p, dmg: p.dmg * mult, special: true, proj: true }
        });
        break;
      }
      case 'lob': {
        // aim at the nearest enemy in front within range, else at the default distance
        let tx = f.x + f.facing * (sp.aim[0] + sp.aim[1]) / 2;
        let ty = f.y;
        let best = Infinity;
        for (const v of this.fighters.values()) {
          if (v.faction !== hurts || !ALIVE(v) || v === f) continue;
          const d = (v.x - f.x) * f.facing;
          if (d < sp.aim[0] || d > sp.aim[1] || Math.abs(v.y - f.y) > 110) continue;
          const score = sp.trap ? -v.maxHp * 0 + d : d;
          if (score < best) { best = score; tx = v.x + v.vx * 0.2; ty = v.y; }
        }
        this.zones.push({
          id: this.nextFx++, k: ZONE_KINDS.indexOf(sp.zoneKind || 'mark'), owner: f.id, hurts, x: clamp(tx, STAGE.EDGE, STAGE.WIDTH - STAGE.EDGE), y: clamp(ty, STAGE.FLOOR_TOP, STAGE.FLOOR_BOTTOM),
          r: sp.radius, until: this.time + sp.flight + 50, armAt: this.time + sp.flight, max: sp.maxVictims || 99, selfHeal: sp.selfHeal || 0,
          h: { dmg: (sp.dmg || 0) * mult, knock: sp.knock || 0, hitstun: sp.hitstun || 350, blockstun: 150, guard: sp.guard || 0, knockdown: sp.knockdown, effects: sp.effects, special: true, anyDir: true, radial: true, unblockable: sp.unblockable, noFlinch: sp.noFlinch }
        });
        break;
      }
      case 'slam': {
        // leap: airborne for the active time, moving forward; lands with an area hit (see specialEnd)
        const t = sp.active / 1000;
        f.vz = (MOVE.GRAVITY * t) / 2;
        f.z = 0.01;
        f.vx = 0;
        f.dvx = (f.facing * sp.leap) / t;
        break;
      }
      case 'area':
        this.areaBurst(f, sp, mult, hurts);
        break;
      case 'dash':
        f.vx = f.facing * sp.dashSpeed;
        if (sp.certain) { // EXPRESS CERTAINTY: "100%". Certainty shrugs off any hedge it was under.
          f.status.hedged = 0;
          this.emit('status', { id: f.id, s: 'certain', ms: sp.active });
          this.debunk(f);
        }
        break;
      default:
    }
  }

  // A certain charge that runs into an enemy CAVEAT CLOUD blows it away ("NUANCE: DEBUNKED", D11).
  debunk(f) {
    let gone = 0;
    for (const z of this.zones) {
      if (z.dead || ZONE_KINDS[z.k] !== 'caveat' || z.hurts !== f.faction || !this.inEllipse(f, z.x, z.y, z.r)) continue;
      z.dead = true;
      z.until = this.time;
      gone += 1;
      this.tstat(f.type).debunks += 1;
      this.emit('debunk', { id: f.id, z: z.id, x: Math.round(z.x), y: Math.round(z.y) });
      // the hedge lifts at once for everyone it was holding
      for (const v of this.fighters.values()) if (v.faction === z.hurts && this.inEllipse(v, z.x, z.y, z.r)) v.status.hedged = Math.min(v.status.hedged || 0, this.time);
    }
    if (gone) this.zones = this.zones.filter((z) => !z.dead);
  }

  areaBurst(f, sp, mult, hurts) {
    if (sp.radius && (sp.dmg || sp.effects || sp.knock)) {
      const soaked = sp.soak ? Math.min(sp.soakMax, sp.soak * f.soakN) : 0;
      for (const v of this.fighters.values()) {
        if (v === f || v.faction !== hurts || !this.inEllipse(v, f.x, f.y, sp.radius)) continue;
        if (sp.gaze && (f.x - v.x) * v.facing <= 0) continue; // only works on someone looking at you
        this.pending.push({
          kind: 'aoe', a: f, v, srcX: f.x, srcY: f.y,
          h: { dmg: ((sp.dmg || 0) + soaked) * mult, knock: sp.knock || 0, hitstun: sp.hitstun || 300, blockstun: 150, guard: sp.guard || 0, knockdown: sp.knockdown, effects: sp.effects, special: true, anyDir: true, radial: true, unblockable: sp.unblockable, noFlinch: sp.noFlinch }
        });
      }
    }
    if (sp.zone) {
      const z = sp.zone;
      const zone = { id: this.nextFx++, k: ZONE_KINDS.indexOf(z.k), owner: f.id, type: f.type, hurts, faction: f.faction, x: f.x, y: f.y, r: z.radius, until: this.time + z.ms, armAt: 0, statuses: z.statuses, enemy: z.enemy, tickAt: 0, tick: z.tick, seen: new Set() };
      this.zones.push(zone);
      if (z.k === 'caveat') {
        // the cloud "connects" with every enemy it catches as it forms (a curve push each, like any area special);
        // whoever wanders in later is hedged too, but that is no new hit
        for (const v of this.fighters.values()) {
          if (v.faction !== hurts || !ALIVE(v) || this.has(v, 'quarantine') || this.certain(v) || !this.inEllipse(v, zone.x, zone.y, zone.r)) continue;
          this.pushCurve(OTHER[v.faction], CURVE.PER_SPECIAL, f.human, 'special');
        }
      }
    }
    if (sp.self) for (const [st, ms] of sp.self) { this.addStatus(f, st, ms); if (st === 'gof') f.gof = 0; }
    if (sp.heal) f.hp = Math.min(f.maxHp, f.hp + sp.heal);
    if (sp.allies) {
      for (const v of this.fighters.values()) {
        if (v.faction === f.faction && v !== f && ALIVE(v) && this.inEllipse(v, f.x, f.y, sp.allies.radius)) for (const [st, ms] of sp.allies.statuses) this.addStatus(v, st, ms);
      }
    }
  }

  inEllipse(v, x, y, r) {
    const dx = (v.x - x) / r;
    const dy = (v.y - y) / (r * ELLIPSE_Y);
    return dx * dx + dy * dy <= 1;
  }

  // Every step while a special is active.
  specialActive(f, sp, dt) {
    if (sp.kind === 'dash') {
      f.vx = f.facing * sp.dashSpeed; // can't turn, can't stop
      if (sp.certain) this.debunk(f);
    } else if (sp.kind === 'slam') f.x += f.dvx * (dt / 1000);
    else if (sp.kind === 'cone') {
      f.atkTick -= dt;
      if (f.atkTick <= 0) {
        f.atkTick = sp.tickMs;
        const mult = this.dmgMult(f);
        const hurts = this.hurts(f);
        for (const v of this.fighters.values()) {
          if (v === f || v.faction !== hurts) continue;
          const dx = (v.x - f.x) * f.facing;
          if (dx < 0 || dx > sp.range || Math.abs(v.y - f.y) > sp.depth * (0.5 + dx / sp.range)) continue;
          if (sp.gaze && (f.x - v.x) * v.facing <= 0) continue; // only works on someone looking at you
          const first = !f.atkHit.has(v.id);
          if (sp.once && !first) continue;
          this.pending.push({
            kind: 'aoe', a: f, v, srcX: f.x, srcY: f.y, cone: true,
            h: { dmg: sp.dmg * mult, knock: sp.push || 0, hitstun: sp.hitstun || 200, blockstun: 100, guard: sp.guard || 6, effects: first ? sp.effects : null, special: true, noCounter: !first }
          });
        }
      }
    }
  }

  // The moment a special's active window ends.
  specialEnd(f, sp) {
    if (sp.kind === 'dash') {
      if (sp.certain && !f.atkConnected) {
        // whiffed (or dodged): overshoots into a long stumble, a punish window
        f.vx = f.facing * sp.dashSpeed * 0.45;
        f.stumble = true;
        this.tstat(f.type).chargeWhiffs += 1;
        this.emit('stumble', { id: f.id });
      } else f.vx *= 0.2;
    } else if (sp.kind === 'slam') {
      f.z = 0; f.vz = 0;
      const mult = this.dmgMult(f);
      const hurts = this.hurts(f);
      for (const v of this.fighters.values()) {
        if (v === f || v.faction !== hurts || !this.inEllipse(v, f.x, f.y, sp.radius)) continue;
        this.pending.push({
          kind: 'aoe', a: f, v, srcX: f.x, srcY: f.y,
          h: { dmg: sp.dmg * mult, knock: sp.knock || 0, hitstun: sp.hitstun || 350, blockstun: 150, guard: sp.guard || 0, knockdown: sp.knockdown, effects: sp.effects, special: true, anyDir: true, radial: true }
        });
      }
      this.emit('slam', { id: f.id, x: Math.round(f.x), y: Math.round(f.y), r: sp.radius });
    }
  }

  // Melee hitboxes that are live this step.
  collectStrikes(f) {
    if (f.state !== ST.STRIKE || f.atk === AK.NONE) return;
    const sp = specOf(f);
    const special = f.atk === AK.SPECIAL;
    if (special && sp.kind !== 'strike' && sp.kind !== 'dash' && sp.kind !== 'grab') return;
    if (special && sp.kind === 'grab') { this.collectGrab(f, sp); return; }
    const single = Boolean(special && sp.certain); // the certain charge stops at the first enemy it meets
    if (single && f.atkConnected) return;
    const maxTargets = single ? 1 : (sp.maxTargets || ATTACKS.MAX_TARGETS);
    if (f.atkHit.size >= maxTargets) return;
    const hurts = this.hurts(f);
    const reach = sp.reach * (f.gof && this.has(f, 'gof') ? 1 + GOF.REACH * f.gof : 1); // GAIN OF FUNCTION: bigger
    const cands = [];
    for (const v of this.fighters.values()) {
      if (v === f || f.atkHit.has(v.id)) continue;
      const dx = (v.x - f.x) * f.facing;
      if (dx < -ATTACKS.BACK_REACH || dx > reach) continue;
      if (Math.abs(v.y - f.y) > sp.depth) continue;
      if (Math.abs(v.z - f.z) > ATTACKS.HIT_HEIGHT) continue;
      if (v.faction !== hurts) {
        // a boxed-in teammate: hitting the box helps crack it
        if (!single && v.faction === f.faction && !this.has(f, 'hijack') && this.has(v, 'quarantine')) cands.push({ v, dx, box: true });
        continue;
      }
      // a single-target move runs past whoever it can't touch (KO'd, floored, boxed, spawn-protected) to the first it can
      if ((single || maxTargets === 1) && !this.touchable(v)) continue;
      cands.push({ v, dx });
    }
    if (!cands.length) return;
    cands.sort((p, q) => p.dx - q.dx);
    const mult = this.dmgMult(f);
    let room = maxTargets - f.atkHit.size;
    for (const c of cands) {
      if (room-- <= 0) break;
      if (c.box) { this.pending.push({ kind: 'box', a: f, v: c.v, srcX: f.x, h: {} }); continue; }
      this.pending.push({
        kind: 'melee', a: f, v: c.v, srcX: f.x, srcY: f.y, charge: single,
        h: {
          dmg: (sp.dmg || 0) * mult, knock: sp.knock, hitstun: sp.hitstun, blockstun: sp.blockstun || 150, guard: sp.guard || 0,
          knockdown: sp.knockdown, heavy: sp.heavy || special, special, ko: sp.ko, unblockable: sp.unblockable, effects: sp.effects,
          blockStagger: sp.blockStagger, bounce: sp.bounce
        }
      });
    }
  }

  // Could a hit land on v at all right now? (dodge i-frames still count as touchable: the dodge has to be seen to work)
  touchable(v) {
    return ALIVE(v) && this.time >= v.invulnUntil && v.state !== ST.DOWN && v.state !== ST.GETUP && v.state !== ST.HELD && !this.has(v, 'quarantine');
  }

  collectGrab(f, sp) {
    if (f.atkConnected) return;
    const hurts = this.hurts(f);
    let best = null;
    let bd = Infinity;
    for (const v of this.fighters.values()) {
      if (v === f || v.faction !== hurts || !this.touchable(v)) continue;
      const dx = (v.x - f.x) * f.facing;
      if (dx < -6 || dx > sp.range || Math.abs(v.y - f.y) > (sp.depth || 30) || v.z > 30) continue;
      if (dx < bd) { bd = dx; best = v; }
    }
    if (best) this.pending.push({ kind: 'grab', a: f, v: best, srcX: f.x, h: { special: true, unblockable: true } });
  }

  // ------------------------------------------------------------------ hit resolution
  classify(p) {
    const { v, h } = p;
    if (!ALIVE(v) || this.time < v.invulnUntil) return 'miss';
    if (v.state === ST.DODGE && v.stateT <= DODGE.IFRAMES) return 'dodged';
    if (v.state === ST.DOWN || v.state === ST.GETUP || v.state === ST.HELD) return 'miss';
    if (p.kind === 'box') return 'box';
    if (this.has(v, 'quarantine')) return 'miss';
    if (p.kind === 'grab') return 'grab';
    const front = (p.srcX - v.x) * v.facing >= -GUARD.FRONT_SLACK;
    if (v.state === ST.BLOCK && !h.unblockable && (front || h.anyDir)) return this.parries(v) ? 'parry' : 'block';
    p.counter = !h.noCounter && (v.state === ST.WINDUP || v.state === ST.RECOVER || v.state === ST.USE || v.state === ST.DODGE);
    p.back = !front && !h.anyDir && v.state !== ST.HURT && v.state !== ST.STUN;
    return 'hit';
  }

  resolvePending() {
    const P = this.pending;
    if (!P.length) return;
    this.pending = [];
    this.reactions = [];
    for (const p of P) p.out = this.classify(p);
    for (const p of P) if (p.kind !== 'grab') this.applyOutcome(p);
    // attacker-side consequences (parry / block staggers, a charge stopping on contact) go after every outcome of the
    // step, so they don't depend on the order the outcomes were applied in
    for (const r of this.reactions) {
      const a = r.a;
      if (!ALIVE(a) || a.state === ST.DOWN || a.state === ST.HELD) continue;
      if (r.k === 'stop') {
        if (a.state === ST.STRIKE && a.atk === AK.SPECIAL) { this.setState(a, ST.RECOVER); a.vx *= 0.2; }
      } else { this.stun(a, r.ms); a.vx = -a.facing * r.bounce; }
    }
    this.reactions = null;
    // grabs go last: any strike that landed on the grabber this step beats the grab
    const grabs = P.filter((p) => p.kind === 'grab' && p.out === 'grab');
    for (const p of grabs) {
      const mutual = grabs.find((o) => o !== p && o.a === p.v && o.v === p.a);
      if (mutual) { // both reached for each other: clash, both recoil
        if (p.a.state !== ST.HURT) { p.a.atk = AK.NONE; p.a.vx = -p.a.facing * 160; this.setState(p.a, ST.HURT, 250); }
        continue;
      }
      if (p.a.gotHitAt === this.time || p.a.state !== ST.STRIKE || !ALIVE(p.v) || p.v.state === ST.HELD || p.v.state === ST.DOWN) continue;
      this.beginHold(p.a, p.v);
    }
  }

  markHit(p) {
    if (p.proj) p.proj.dead = true;
    else if (p.a && (p.kind === 'melee' || p.cone)) { p.a.atkHit.add(p.v.id); p.a.atkConnected = true; }
  }

  // Queue an attacker-side consequence (see resolvePending).
  react(a, k, ms = 0, bounce = 0) { if (a && this.reactions) this.reactions.push({ a, k, ms, bounce }); }

  applyOutcome(p) {
    const { a, v, h } = p;
    switch (p.out) {
      case 'dodged':
        if (p.kind === 'melee' && !v.dodgeSaid) { v.dodgeSaid = true; this.emit('dodged', { id: v.id }); }
        return;
      case 'box':
        this.markHit(p);
        v.status.quarantine -= STATUS_FX.QUARANTINE_ALLY_HIT_MS;
        this.emit('boxhit', { id: v.id });
        return;
      case 'parry': {
        this.markHit(p);
        this.gainMeter(v, METER.PARRY);
        v.guard = Math.min(GUARD.MAX * TYPES[v.type].guard, v.guard + 20);
        this.tstat(v.type).parries += 1;
        if (p.charge) this.tstat(a.type).chargeBlocked += 1;
        // a parried swing staggers its owner at least as long as a plain block of it would
        if (a && p.kind === 'melee') this.react(a, 'stagger', Math.max(GUARD.PARRY_STAGGER, h.blockStagger || 0), h.bounce || 120);
        this.pushCurve(v.faction, CURVE.PER_PARRY, v.human, 'parry');
        this.events.push({ type: 'HIT', a: a ? a.id : 0, v: v.id, d: 0, x: Math.round(v.x), y: Math.round(v.y), f: HF.PARRY | (h.special ? HF.SPECIAL : 0) });
        return;
      }
      case 'block': {
        this.markHit(p);
        const chip = h.dmg > 0 ? Math.max(1, Math.round(h.dmg * DMG.CHIP)) : 0;
        v.hp = Math.max(1, v.hp - chip); // chip never kills
        v.guard = Math.max(0, v.guard - (h.guard || 0));
        v.lastGuardHit = this.time;
        v.blockstunUntil = this.time + (h.blockstun || 150);
        const dir = Math.sign(v.x - p.srcX) || -v.facing;
        v.vx = dir * MOVE.BLOCK_PUSH;
        let flags = HF.BLOCKED | (h.special ? HF.SPECIAL : 0);
        if (a && ALIVE(a)) {
          if (TYPES[a.type].role === 'hero') this.gainMeter(a, METER.BLOCKED);
          if (p.charge) this.tstat(a.type).chargeBlocked += 1;
          // the bent needle / the bounced charge: a real punish window
          if (h.blockStagger && p.kind === 'melee') this.react(a, 'stagger', h.blockStagger, h.bounce || 100);
        }
        if (v.guard <= 0 && v.state === ST.BLOCK) {
          v.guard = GUARD.BREAK_RESET * TYPES[v.type].guard;
          this.stun(v, GUARD.BREAK_STUN);
          flags |= HF.GUARD_BREAK;
          this.pushCurve(OTHER[v.faction], CURVE.PER_GUARD_BREAK, a && a.human, 'guardBreak');
        }
        this.events.push({ type: 'HIT', a: a ? a.id : 0, v: v.id, d: chip, x: Math.round(v.x), y: Math.round(v.y), f: flags });
        return;
      }
      case 'hit':
        this.markHit(p);
        if (p.charge) { this.tstat(a.type).chargeHits += 1; this.react(a, 'stop'); }
        // STAY-AT-HOME ORDER: he dines out only when the bungalow actually lands on someone
        if (p.zone && p.zone.selfHeal && !p.zone.healed && a && ALIVE(a)) { p.zone.healed = true; a.hp = Math.min(a.maxHp, a.hp + p.zone.selfHeal); }
        this.damage(a, v, h, p);
        return;
      default:
    }
  }

  // Apply an unblocked hit from attacker `a` (may be null / dead for lingering effects) to victim `v`.
  damage(a, v, h, p = {}) {
    if (!ALIVE(v)) return;
    if (a && v.state === ST.RIDE) this.dmgRider(a, v, h, p); else this.dmgApply(a, v, h, p);
  }

  // (bookkeeping only: who knocks bandwagon riders off)
  dmgRider(a, v, h, p) {
    this.dmgApply(a, v, h, p);
    if (v.state !== ST.RIDE) this.tstat(a.type).unseats += 1;
  }

  dmgApply(a, v, h, p) {
    const armored = this.armored(v) && !h.ko;
    // combo bookkeeping (for scaling and the gang-up guard)
    if (this.time > v.comboResetAt && !(v.state === ST.HURT || v.state === ST.STUN)) { v.comboHits = 0; v.comboDmg = 0; }
    v.comboResetAt = Infinity;
    v.comboHits += 1;
    let dmg = h.dmg || 0;
    if (p.counter) dmg *= DMG.COUNTER;
    if (p.back) dmg *= DMG.BACK;
    if (v.comboHits >= COMBO.SCALE_FROM) dmg *= Math.max(COMBO.SCALE_MIN, 1 - COMBO.SCALE_STEP * (v.comboHits - COMBO.SCALE_FROM + 1));
    if (this.has(v, 'shield')) dmg *= STATUS_FX.SHIELD;
    if (armored) dmg *= DMG.ARMOR;
    dmg = h.ko ? v.hp : dmg > 0 ? Math.max(1, Math.round(dmg)) : 0;
    v.hp -= dmg;
    v.comboDmg += dmg;
    v.gotHitAt = this.time;
    this.stats.hits += 1;
    const ts = this.tstat(v.type);
    ts.taken += dmg;
    if (v.gof && !h.tick) v.gof = 0; // GAIN OF FUNCTION: getting hit resets the stacks
    if (armored && v.atk === AK.SPECIAL && SPECIALS[v.type].soak) v.soakN += 1;
    if (a) {
      const as = this.tstat(a.type);
      as.dmg += dmg;
      if (h.special) as.specialHits += 1;
      // a stack only for a hit landed in a step he wasn't hit himself (trades reset, whatever order they apply in)
      if (!h.tick && ALIVE(a) && this.has(a, 'gof') && a.gotHitAt !== this.time) a.gof = Math.min(GOF.MAX, a.gof + 1);
      if (TYPES[a.type].role === 'hero' && !h.special && ALIVE(a)) this.gainMeter(a, (h.heavy ? METER.HEAVY : METER.HIT) * TYPES[a.type].meter);
    }
    if (TYPES[v.type].role === 'hero') this.gainMeter(v, METER.HURT * TYPES[v.type].meter);
    const srcX = p.srcX ?? (a ? a.x : v.x);
    const dir = Math.sign(v.x - srcX) || (a ? a.facing : 1);
    let flags = (h.heavy ? HF.HEAVY : 0) | (p.counter ? HF.COUNTER : 0) | (p.back ? HF.BACK : 0) | (h.special ? HF.SPECIAL : 0) | (h.proj ? HF.PROJECTILE : 0) | (h.grab ? HF.GRAB : 0);
    const credit = OTHER[v.faction];
    const byHuman = Boolean(a && a.human);
    if (v.hp <= 0) {
      v.hp = 0;
      flags |= HF.KO | HF.HEAVY;
      this.events.push({ type: 'HIT', a: a ? a.id : 0, v: v.id, d: dmg, x: Math.round(v.x), y: Math.round(v.y), f: flags });
      v.vx = dir * Math.max(260, (h.knock || 0) * 1.2);
      this.ko(v, a, h.ko ? 'booster' : h.special ? 'special' : 'hit');
      return;
    }
    if (!h.tick) this.pushCurve(credit, h.special ? CURVE.PER_SPECIAL : (h.heavy || h.knockdown) ? CURVE.PER_HEAVY : CURVE.PER_HIT, byHuman, h.special ? 'special' : (h.heavy || h.knockdown) ? 'heavy' : 'hit');
    this.events.push({ type: 'HIT', a: a ? a.id : 0, v: v.id, d: dmg, x: Math.round(v.x), y: Math.round(v.y), f: flags });
    if (h.drainMeter) v.meter = 0;
    // a bandwagon rider sits tight through light hits: only a heavy hit (finisher, jump kick, special) knocks them off
    const seated = v.state === ST.RIDE && !(h.heavy || h.knockdown || h.special);
    if (armored || h.noFlinch || h.tick || seated) {
      // no hitstun, so no juggle: the combo count lapses like it would after hitstun (it must not pile up forever)
      if (v.state !== ST.HELD) v.comboResetAt = this.time + COMBO.RESET_MS;
      if (h.effects) for (const [st, ms] of h.effects) this.addStatus(v, st, ms);
      return;
    }
    this.interrupt(v);
    v.atk = AK.NONE;
    v.queued = null;
    v.combo = 0; // getting hit drops your own attack chain
    v.comboUntil = 0;
    v.facing = -dir;
    v.vx = dir * (h.knock || 0);
    const forced = v.comboHits >= COMBO.MAX_HITS || v.comboDmg >= COMBO.MAX_DMG;
    if (h.knockdown || forced) this.knockdown(v, dir, Math.max(h.knock || 0, forced ? 300 : 0));
    else this.setState(v, ST.HURT, (h.hitstun || 300) + (p.counter ? DMG.COUNTER_STUN : 0));
    if (h.effects) for (const [st, ms] of h.effects) this.addStatus(v, st, ms);
  }

  knockdown(v, dir, knock) {
    v.vx = dir * knock;
    v.vz = FIGHTER.LAUNCH_VZ;
    v.z = Math.max(v.z, 0.01);
    v.landed = false;
    v.landT = 0;
    this.setState(v, ST.DOWN);
  }

  ko(v, a, how) {
    this.interrupt(v);
    if (v.heldBy) { const g = this.fighters.get(v.heldBy); v.heldBy = 0; if (g && g.state === ST.HOLD) { g.holdId = 0; this.setState(g, ST.RECOVER); } }
    v.hp = 0;
    v.atk = AK.NONE;
    v.queued = null;
    v.status = {};
    v.gof = 0;
    v.vz = Math.max(v.vz, 300);
    v.z = Math.max(v.z, 0.01);
    v.deaths += 1;
    this.setState(v, ST.KO);
    this.stats.kos += 1;
    this.tstat(v.type).deaths += 1;
    if (a) { a.kos += 1; this.tstat(a.type).kos += 1; }
    const trailing = this.underdogOn ? this.trailing() : null;
    const respawn = FIGHTER.RESPAWN_MS * (trailing === v.faction ? 1 - UNDERDOG.RESPAWN * this.gap() : 1);
    v.respawnAt = this.time + FIGHTER.KO_MS + respawn;
    this.events.push({ type: 'KO', a: a ? a.id : 0, v: v.id, x: Math.round(v.x), y: Math.round(v.y), how });
    this.pushCurve(OTHER[v.faction], TYPES[v.type].role === 'hero' ? CURVE.PER_KO_HERO : CURVE.PER_KO_RUNNER, Boolean(a && a.human), TYPES[v.type].role === 'hero' ? 'koHero' : 'koRunner');
  }

  // Move the curve toward `faction`'s goal (Fauci: down to 0, Rogan: up to 100).
  // "Exponential growth": how much every curve push is multiplied by right now (doubles every DOUBLING_MS of round).
  stakes() { return Math.min(CURVE.STAKES_MAX, 2 ** ((this.time - this.roundStart) / CURVE.DOUBLING_MS)); }

  pushCurve(faction, amount, human, why = 'other') {
    const d = (faction === 'rogan' ? 1 : -1) * amount * this.stakes() * (human ? CURVE.HUMAN_MULT : 1);
    this.curve = clamp(this.curve + d, 0, 100);
    const c = (this.stats.curve[faction] ||= {});
    c[why] = (c[why] || 0) + Math.abs(d); // where each side's curve movement comes from (balance sim)
  }

  // ------------------------------------------------------------------ grabs
  beginHold(g, v) {
    const sp = SPECIALS[g.type];
    this.interrupt(v);
    g.atkConnected = true;
    g.holdId = v.id;
    g.holdT = 0;
    g.holdTickT = 0;
    v.heldBy = g.id;
    v.mash = 0;
    v.atk = AK.NONE;
    v.queued = null;
    v.vx = 0; v.vz = 0; v.z = 0;
    this.setState(g, ST.HOLD);
    this.setState(v, ST.HELD);
    this.tstat(g.type).specialHits += 1;
    this.pushCurve(OTHER[v.faction], CURVE.PER_SPECIAL, g.human, 'special');
    this.emit('grab', { id: g.id, v: v.id });
    void sp;
  }

  // finish = true: the hold ran its course (finisher + throw); false: it was broken.
  endHold(g, finish) {
    const v = this.fighters.get(g.holdId);
    const sp = SPECIALS[g.type];
    g.holdId = 0;
    if (g.state === ST.HOLD) this.setState(g, ST.RECOVER);
    if (!v || v.state !== ST.HELD) return;
    v.heldBy = 0;
    if (!finish) {
      this.toIdle(v);
      v.invulnUntil = Math.max(v.invulnUntil, this.time + FIGHTER.RELEASE_INVULN);
      this.emit('release', { id: g.id, v: v.id });
      return;
    }
    this.setState(v, ST.IDLE);
    const dir = g.facing * (sp.throwDir || 1);
    this.damage(g, v, { dmg: (sp.endDmg || 0) * this.dmgMult(g), knock: sp.throwKnock || 260, knockdown: !sp.noThrow, hitstun: 300, special: true, heavy: true, grab: true, effects: sp.effects, drainMeter: sp.drainMeter }, { srcX: v.x - dir });
    if (sp.selfHeal) g.hp = Math.min(g.maxHp, g.hp + sp.selfHeal);
    this.emit('throw', { id: g.id, v: v.id });
  }

  stepHolds(dt) {
    for (const g of this.fighters.values()) {
      if (g.state !== ST.HOLD) continue;
      const v = this.fighters.get(g.holdId);
      const sp = SPECIALS[g.type];
      if (!v || v.state !== ST.HELD || !sp) { this.endHold(g, false); continue; }
      v.x = clamp(g.x + g.facing * GRAB.HOLD_OFFSET, STAGE.EDGE, STAGE.WIDTH - STAGE.EDGE);
      v.y = g.y;
      v.facing = -g.facing;
      g.holdT += dt;
      g.holdTickT += dt;
      if (g.holdTickT >= sp.tickMs) {
        g.holdTickT -= sp.tickMs;
        this.damage(g, v, { dmg: sp.tickDmg * this.dmgMult(g), special: true, grab: true, tick: true }, { srcX: g.x });
        if (!ALIVE(v)) continue;
      }
      const cut = Math.min(v.mash * GRAB.MASH_MS, sp.holdMs * GRAB.MASH_MAX);
      if (g.holdT >= sp.holdMs - cut) this.endHold(g, true);
    }
  }

  // ------------------------------------------------------------------ projectiles and zones
  stepProjectiles(dt) {
    const s = dt / 1000;
    for (const p of this.projectiles) {
      if (p.dead) continue; // it hit something last step: it must not hit again before it is swept away
      p.x += p.vx * s;
      if (this.time >= p.until || p.x < 0 || p.x > STAGE.WIDTH) { p.dead = true; continue; }
      let best = null;
      let bd = Infinity;
      for (const v of this.fighters.values()) {
        if (v.faction !== p.hurts || v.id === p.owner || !ALIVE(v)) continue;
        const dx = Math.abs(v.x - p.x);
        if (dx > p.radius || Math.abs(v.y - p.y) > p.depth || v.z > p.z + 30) continue;
        if (dx < bd) { bd = dx; best = v; }
      }
      if (best) this.pending.push({ kind: 'proj', a: this.fighters.get(p.owner) || null, v: best, proj: p, srcX: p.x - Math.sign(p.vx) * 20, h: p.h });
    }
  }

  stepZones(dt) {
    const s = dt / 1000;
    for (const z of this.zones) {
      const kind = ZONE_KINDS[z.k];
      if (z.armAt && !z.fired && this.time >= z.armAt) {
        z.fired = true;
        const owner = this.fighters.get(z.owner) || null;
        let n = 0;
        const inside = [...this.fighters.values()].filter((v) => v.faction === z.hurts && v.id !== z.owner && ALIVE(v) && this.inEllipse(v, z.x, z.y, z.r))
          .sort((p, q) => Math.hypot(p.x - z.x, p.y - z.y) - Math.hypot(q.x - z.x, q.y - z.y));
        for (const v of inside) {
          if (n >= z.max) break;
          n += 1;
          this.pending.push({ kind: 'aoe', a: owner, v, srcX: z.x, srcY: z.y, h: z.h, zone: z });
        }
        this.emit('boom', { z: z.id, zk: z.k, x: Math.round(z.x), y: Math.round(z.y), r: z.r, n });
      }
      if (kind === 'sixfeet') {
        // everyone inside keeps six feet apart, friend or foe. Only x is pushed (lanes stay free to walk), so two
        // fighters are spread along x until their lane-weighted distance is six feet, whichever lane they come from.
        const inside = [...this.fighters.values()].filter((v) => ALIVE(v) && v.state !== ST.HELD && v.state !== ST.HOLD && v.state !== ST.RIDE && !this.has(v, 'quarantine') && this.inEllipse(v, z.x, z.y, z.r));
        for (let i = 0; i < inside.length; i += 1) {
          for (let j = i + 1; j < inside.length; j += 1) {
            const p = inside[i];
            const q = inside[j];
            const dx = q.x - p.x;
            const dy = (q.y - p.y) * 2.2; // depth counts for more, so lanes don't hide you
            if (Math.hypot(dx, dy) >= SIX_FEET) continue;
            const need = Math.sqrt(Math.max(0, SIX_FEET * SIX_FEET - dy * dy)); // |dx| that restores six feet
            const push = Math.min((need - Math.abs(dx)) / 2, 520 * s);
            const ux = Math.abs(dx) > 0.5 ? Math.sign(dx) : (p.id < q.id ? 1 : -1);
            p.x = clamp(p.x - ux * push, STAGE.EDGE, STAGE.WIDTH - STAGE.EDGE); // (runs after physics: clamp here)
            q.x = clamp(q.x + ux * push, STAGE.EDGE, STAGE.WIDTH - STAGE.EDGE);
          }
        }
      } else if (kind === 'buff') {
        for (const v of this.fighters.values()) {
          if (!ALIVE(v) || this.has(v, 'quarantine') || !this.inEllipse(v, z.x, z.y, z.r)) continue;
          const list = v.faction === z.faction ? z.statuses : z.enemy;
          if (list) for (const st of list) v.status[st] = Math.max(v.status[st] || 0, this.time + STATUS_FX.ZONE_LINGER);
        }
      } else if (kind === 'caveat') {
        // THE CAVEAT CLOUD (D11): every enemy inside is HEDGED; certainty (a Rodgers charge) is immune
        for (const v of this.fighters.values()) {
          if (v.faction !== z.hurts || v.id === z.owner || !ALIVE(v) || this.has(v, 'quarantine') || this.certain(v) || !this.inEllipse(v, z.x, z.y, z.r)) continue;
          if (!this.has(v, 'hedged')) this.emit('status', { id: v.id, s: 'hedged', ms: Math.max(0, Math.round(z.until - this.time)) });
          v.status.hedged = Math.max(v.status.hedged || 0, this.time + STATUS_FX.ZONE_LINGER);
          if (!z.seen.has(v.id)) { // the special "connects" once per enemy it catches (a hedge is no hit: no curve push)
            z.seen.add(v.id);
            const ts = this.tstat(z.type);
            ts.specialHits += 1;
            ts.hedges += 1;
          }
        }
      } else if (kind === 'cloud') {
        z.tickAt -= dt;
        if (z.tickAt <= 0) {
          z.tickAt = z.tick.ms;
          const owner = this.fighters.get(z.owner) || null;
          for (const v of this.fighters.values()) {
            if (v.faction === z.hurts && v.id !== z.owner && ALIVE(v) && this.inEllipse(v, z.x, z.y, z.r)) this.pending.push({ kind: 'aoe', a: owner, v, srcX: z.x, srcY: z.y, h: { dmg: z.tick.dmg, special: true, noFlinch: true, unblockable: true, effects: z.tick.effects, tick: true } });
          }
        }
      }
    }
    if (this.zones.some((z) => this.time >= z.until)) this.zones = this.zones.filter((z) => this.time < z.until);
    if (this.projectiles.some((p) => p.dead)) this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  // ------------------------------------------------------------------ errands
  cancelUse(f) {
    const p = this.props[f.useProp];
    if (p && p.user === f.id) p.user = 0;
    f.useProp = -1;
    f.useT = 0;
    f.settleT = 0;
  }

  stepProps(dt) {
    if (!this.objectives) return;
    for (const f of this.fighters.values()) {
      if (f.state === ST.USE) {
        const p = this.props[f.useProp];
        const role = TYPES[f.type].role;
        f.useT += this.hedged(f) ? dt / STATUS_FX.HEDGED_WINDUP : dt; // HEDGED: "pending peer review"
        if (f.useT >= ERRANDS.CHANNEL_MS[role]) {
          p.user = 0;
          p.readyAt = this.time + ERRANDS.COOLDOWN_MS;
          f.useProp = -1;
          f.useT = 0;
          this.toIdle(f);
          this.finishErrand(f, p);
        }
        continue;
      }
      if (f.state !== ST.IDLE || this.has(f, 'quarantine') || this.has(f, 'horse') || this.has(f, 'hijack')) { f.settleT = 0; continue; }
      let near = null;
      for (const p of this.props) {
        if (p.faction !== f.faction || p.user || this.time < p.readyAt) continue;
        if (Math.abs(p.x - f.x) <= ERRANDS.RADIUS_X && Math.abs(p.y - f.y) <= ERRANDS.RADIUS_Y) { near = p; break; }
      }
      if (!near) { if (!this.nearWagon(f)) f.settleT = 0; continue; }
      f.settleT += dt;
      if (f.settleT >= ERRANDS.SETTLE_MS) {
        near.user = f.id;
        f.useProp = near.id;
        f.useT = 0;
        f.settleT = 0;
        f.facing = Math.sign(near.x - f.x) || f.facing;
        f.invulnUntil = Math.min(f.invulnUntil, this.time);
        this.setState(f, ST.USE);
        this.emit('use', { id: f.id, p: near.id });
      }
    }
  }

  finishErrand(f, p) {
    const role = TYPES[f.type].role;
    this.errands[f.faction] += 1;
    this.tstat(f.type).errands += 1;
    if (role === 'runner') this.gainMeter(f, ERRANDS.RUNNER_METER);
    if (p.kind === 0) f.hp = Math.min(f.maxHp, f.hp + ERRANDS.HEAL);
    else if (p.kind === 1) { if (role === 'hero') this.gainMeter(f, ERRANDS.METER); else f.hp = Math.min(f.maxHp, f.hp + ERRANDS.HEAL / 2); }
    else if (p.kind === 2) f.status.haste = this.time + ERRANDS.BUFF_MS;
    else f.status.dmgUp = this.time + ERRANDS.BUFF_MS;
    this.emit('errand', { id: f.id, p: p.id, n: this.errands[f.faction], fac: f.faction });
  }

  // ------------------------------------------------------------------ the bandwagon
  nearWagon(f) {
    return this.objectives && TYPES[f.type].role === 'runner' && Math.abs(f.x - this.wagon.x) <= WAGON.MOUNT_RX && Math.abs(f.y - this.wagon.y) <= WAGON.MOUNT_RY;
  }

  dismount(f, knocked) {
    if (this.wagon.rider === f.id) {
      this.wagon.rider = 0;
      if (knocked) this.wagon.lockUntil = this.time + WAGON.LOCK_MS;
      this.emit('dismount', { id: f.id, hit: knocked ? 1 : 0 });
    }
    if (f.state === ST.RIDE) { f.settleT = 0; this.setState(f, ST.IDLE); }
  }

  stepWagon(dt) {
    if (!this.objectives) return;
    const w = this.wagon;
    const s = dt / 1000;
    const rider = w.rider ? this.fighters.get(w.rider) : null;
    if (w.rider && (!rider || rider.state !== ST.RIDE)) w.rider = 0;
    if (w.rider) {
      const d = DIR[rider.faction];
      let escorts = 0;
      for (const f of this.fighters.values()) {
        if (f.faction === rider.faction && f !== rider && ALIVE(f) && TYPES[f.type].role === 'hero' && Math.abs(f.x - w.x) <= WAGON.ESCORT_R) escorts += 1;
      }
      // a HEDGED rider (in an enemy caveat cloud) stalls the band like any other move
      w.x += d * WAGON.SPEED * (1 + WAGON.ESCORT_BONUS * Math.min(WAGON.ESCORT_MAX, escorts)) * (this.hedged(rider) ? STATUS_FX.HEDGED_SPEED : 1) * s;
      rider.x = w.x;
      rider.y = w.y;
      rider.facing = d;
      this.tstat(rider.type).rideMs += dt;
      return;
    }
    if (this.time < w.lockUntil) return;
    const cands = [];
    for (const f of this.fighters.values()) {
      if (f.state !== ST.IDLE || !this.nearWagon(f) || this.has(f, 'quarantine') || this.has(f, 'horse') || this.has(f, 'hijack')) continue;
      f.settleT += dt; // (props reset settleT only when the fighter is near neither a prop nor the wagon)
      if (f.settleT >= WAGON.SETTLE_MS) cands.push(f);
    }
    if (!cands.length) return;
    const f = cands.length === 1 ? cands[0] : this.pick(cands);
    w.rider = f.id;
    f.settleT = 0;
    f.invulnUntil = Math.min(f.invulnUntil, this.time);
    this.setState(f, ST.RIDE);
    this.emit('mount', { id: f.id, fac: f.faction });
  }

  // ------------------------------------------------------------------ rounds
  checkRoundEnd() {
    if (this.curve <= 0) return this.endRound('fauci', 'curve');
    if (this.curve >= 100) return this.endRound('rogan', 'curve');
    if (!this.objectives) return null;
    for (const fac of FACTIONS) if (this.errands[fac] >= ERRANDS.GOAL) return this.endRound(fac, 'errands');
    if (this.wagon.x >= STAGE.BASE_X.rogan) return this.endRound('fauci', 'wagon');
    if (this.wagon.x <= STAGE.BASE_X.fauci) return this.endRound('rogan', 'wagon');
    return null;
  }

  endRound(winner, route) {
    this.score[winner] += 1;
    this.routeWins[route] += 1;
    this.stats.rounds += 1;
    this.lastRound = { winner, route, ms: this.time - this.roundStart, curve: this.curve, errands: { ...this.errands }, wagonX: this.wagon.x };
    for (const [type, st] of Object.entries(this.stats.types)) { // plus-minus: time on the field in won vs lost rounds
      const ms = st.fieldMs - st.markMs;
      st.markMs = st.fieldMs;
      if (TYPES[type].faction === winner) st.wonMs += ms; else st.lostMs += ms;
    }
    this.events.push({ type: 'ROUND_END', winner, route, ms: this.lastRound.ms });
    this.curve = CURVE.START;
    this.errands = { fauci: 0, rogan: 0 };
    this.wagon = { x: MID, y: STAGE.WAGON_Y, rider: 0, lockUntil: 0 };
    for (const p of this.props) { p.readyAt = 0; p.user = 0; }
    this.projectiles = [];
    this.zones = [];
    this.pending = [];
    this.roundStart = this.time;
    this.pauseUntil = this.time + (this.intermission ?? 0);
    // Fresh round: everyone back to their side of the street.
    for (const f of this.fighters.values()) { f.heldBy = 0; f.holdId = 0; this.respawn(f, FIGHTER.INVULN_MS + (this.intermission ?? 0)); }
    this.balanceBots();
    return winner;
  }

  respawn(f, invuln = FIGHTER.INVULN_MS) {
    // humans come back as their pick; bot heroes rotate through the cast; promoted bots return to their slot
    if (f.human && f.pick && TYPES[f.pick] && f.pick !== f.type) this.retype(f, f.pick);
    else if (!f.human && (f.slot === 'hero' || TYPES[f.type].role !== f.slot) && f.deaths > 0) {
      const used = this.fieldedTypes(f.faction);
      used.delete(f.type);
      const t = this.botType(f.faction, f.slot);
      if (t !== f.type || TYPES[f.type].role !== f.slot) this.retype(f, t);
      void used;
    } else this.tstat(f.type).lives += 0;
    f.pick = null;
    const first = Boolean(f.picking);
    f.picking = false;
    const p = this.spawnPoint(f.faction);
    Object.assign(f, {
      x: p.x, y: p.y, z: 0, vz: 0, vx: 0, hp: f.maxHp, atk: AK.NONE, queued: null, combo: 0, comboUntil: 0, status: {},
      guard: GUARD.MAX * TYPES[f.type].guard, meter: TYPES[f.type].role === 'hero' ? Math.max(METER.START, 0) : 0,
      invulnUntil: this.time + invuln, spawnUntil: this.time + invuln, facing: DIR[f.faction], holdId: 0, heldBy: 0, useProp: -1, useT: 0, settleT: 0,
      comboHits: 0, comboDmg: 0, comboResetAt: 0, landed: false, blockstunUntil: 0, stumble: false, windT: 0, dodgeSaid: false, gof: 0, soakN: 0, btn: f.human ? f.btn : 0
    });
    if (f.ai) {
      f.ai.seen.clear(); f.ai.job = null; f.ai.blockUntil = 0;
      // a fresh bot every life (like its hero): a lucky or unlucky skill roll must not stick to one side for hours
      if (!f.ai.style) { f.ai.skill = this.rand(SIM.BOT_SKILL[0], SIM.BOT_SKILL[1]); f.ai.mood = this.rng(); f.ai.yOff = this.rand(-40, 40); }
    }
    this.setState(f, ST.IDLE);
    if (f.deaths > 0 || first) this.emit('spawn', { id: f.id });
  }

  // ------------------------------------------------------------------ main step
  step(dt = STEP) {
    this.time += dt;
    if (this.time < this.pauseUntil) { // intermission after a round: the street holds still
      const ev0 = this.events;
      this.events = [];
      return ev0;
    }
    const fs = [...this.fighters.values()];
    // Every bot decides on the same picture of the world (last step's), before anyone moves. Thinking inside the
    // per-fighter loop let fighters stepped later see this step's moves of those stepped earlier (a 25 ms head start
    // in every reaction for whoever was created later: Rogan's whole team, since Fauci's bots are made first).
    for (const f of fs) if (!f.human && f.ai && ALIVE(f) && !this.has(f, 'quarantine')) think(this, f);
    for (const f of fs) this.stepFighter(f, dt);
    this.stepHolds(dt);
    for (const f of fs) this.collectStrikes(f);
    this.stepProjectiles(dt);
    this.stepZones(dt);
    this.resolvePending();
    this.stepProps(dt);
    this.stepWagon(dt);
    for (const f of fs) if (f.state !== ST.DODGE) f.dodgeSaid = false;
    this.checkRoundEnd();
    if (Math.floor(this.time / 2000) !== Math.floor((this.time - dt) / 2000)) this.balanceBots();
    const ev = this.events;
    this.events = [];
    return ev;
  }

  // ------------------------------------------------------------------ wire views
  // Packed fighter row: [id, x, y, z, facing, state, atk, stateT, hpPct, flags, meter, guardPct, statusMask, aux, stacks]
  packFighter(f) {
    let flags = 0;
    if (this.time < f.invulnUntil) flags |= RF.INVULN;
    if (ALIVE(f) && this.armored(f)) flags |= RF.ARMOR;
    if (f.state === ST.BLOCK && this.time < f.blockstunUntil) flags |= RF.BLOCKSTUN;
    if (f.state === ST.DOWN && f.landed) flags |= RF.LANDED;
    let mask = 0;
    for (const s of STATUSES) if ((f.status[s] || 0) > this.time) mask |= SB[s];
    if (this.certain(f)) mask = (mask | SB.certain) & ~SB.hedged; // derived from the charge, not a timed status
    let aux = 0;
    if (f.state === ST.USE) aux = Math.round((100 * f.useT) / ERRANDS.CHANNEL_MS[TYPES[f.type].role]);
    else if (f.state === ST.HOLD) aux = f.holdId;
    else if (f.state === ST.HELD) aux = f.heldBy;
    else if (f.state === ST.DEAD || f.state === ST.KO) aux = Math.max(0, Math.ceil((f.respawnAt - this.time) / 100));
    return [f.id, Math.round(f.x), Math.round(f.y), Math.round(f.z), f.facing, f.state, f.atk, Math.min(9999, Math.round(f.stateT)),
      Math.round((100 * f.hp) / f.maxHp), flags, Math.round(f.meter), Math.round((100 * f.guard) / (GUARD.MAX * TYPES[f.type].guard)), mask, aux,
      f.gof && this.has(f, 'gof') ? f.gof : f.soakN && f.atk === AK.SPECIAL ? f.soakN : 0];
  }

  snapshot() {
    const rows = [];
    for (const f of this.fighters.values()) rows.push(this.packFighter(f));
    return {
      t: Math.round(this.time),
      c: Math.round(this.curve * 100) / 100,
      k: Math.round(this.stakes() * 100) / 100,
      e: [this.errands.fauci, this.errands.rogan],
      w: [Math.round(this.wagon.x), this.wagon.rider, this.time < this.wagon.lockUntil ? 1 : 0],
      f: rows,
      p: this.projectiles.map((p) => [p.id, p.k, Math.round(p.x), Math.round(p.y), Math.round(p.z), Math.sign(p.vx)]),
      z: this.zones.map((z) => [z.id, z.k, Math.round(z.x), Math.round(z.y), z.r, Math.max(0, Math.round(z.until - this.time)), z.armAt ? Math.max(0, Math.round(z.armAt - this.time)) : 0, z.hurts === 'rogan' ? 0 : 1]),
      o: this.props.map((p) => (p.user ? -1 : Math.max(0, Math.ceil((p.readyAt - this.time) / 100)))),
      pz: this.time < this.pauseUntil ? 1 : 0
    };
  }

  // Static facts a client needs once (and after a reconnect).
  worldInfo() {
    return {
      width: STAGE.WIDTH, base: STAGE.BASE_X, goal: ERRANDS.GOAL,
      props: this.props.map((p) => ({ id: p.id, faction: p.faction, kind: p.kind, x: p.x, y: p.y })),
      slots: this.slots
    };
  }

  roster() {
    return [...this.fighters.values()].map((f) => ({ id: f.id, faction: f.faction, type: f.type, name: f.name, human: f.human }));
  }

  roundState() {
    const h = this.humanCounts();
    const b = this.botCounts();
    return {
      curve: Math.round(this.curve * 100) / 100, errands: { ...this.errands }, wagonX: Math.round(this.wagon.x),
      fauciPlayers: h.fauci, roganPlayers: h.rogan, fauciBots: b.fauci, roganBots: b.rogan, routeWins: { ...this.routeWins }
    };
  }
}

// Client-side unpack of a snapshot fighter row.
export const unpackRow = (r) => ({
  id: r[0], x: r[1], y: r[2], z: r[3], facing: r[4], state: r[5], atk: r[6], stateT: r[7], hp: r[8], flags: r[9], meter: r[10], guard: r[11], status: r[12], aux: r[13], stacks: r[14]
});

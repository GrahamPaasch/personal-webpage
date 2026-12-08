// Authoritative battle simulation: humans + bots on both factions, one shared battle line.
// Pure JS with no I/O. The server runs it (server/index.js), and the browser runs the same code
// as an offline fallback when the server can't be reached (degrades to vs-bots, never crashes).
import { STAGE, SIM, LINE, MOVE, ATTACKS, COMBO, FIGHTER, FACTIONS, LINE_DIR, frontX } from './tuning.js';
import { TYPES, LEAD, BOT_TYPES, ST, AK } from './roster.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ATK_SPEC = {
  [AK.LIGHT1]: ATTACKS.light,
  [AK.LIGHT2]: ATTACKS.light,
  [AK.LIGHT3]: ATTACKS.light3,
  [AK.SPECIAL]: ATTACKS.special,
  [AK.JUMPKICK]: ATTACKS.jumpkick
};
const FREE = (s) => s === ST.IDLE || s === ST.WALK;
const ALIVE = (f) => f.state !== ST.KO && f.state !== ST.DEAD;

export class World {
  constructor({ line = 50, score = { fauci: 0, rogan: 0 }, rng = Math.random, teamSize = SIM.TEAM_SIZE } = {}) {
    this.rng = rng;
    this.teamSize = teamSize;
    this.time = 0;
    this.line = clamp(line, 1, 99);
    this.score = { fauci: score.fauci | 0, rogan: score.rogan | 0 };
    this.fighters = new Map();
    this.nextId = 1;
    this.events = [];
    this.rosterDirty = true;
    this.botCounter = 0;
    this.stats = { hits: 0, kos: 0, rounds: 0 };
    this.balanceBots();
  }

  rand(a, b) { return a + this.rng() * (b - a); }
  pick(arr) { return arr[Math.floor(this.rng() * arr.length)]; }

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
  losingSide() {
    if (this.line > 50) return 'rogan';
    if (this.line < 50) return 'fauci';
    return null;
  }
  deficit() { return Math.abs(this.line - 50) / 50; } // 0..1

  // Fewer humans first; on a tie, the side that's losing; dead even → coin flip.
  chooseFaction() {
    const h = this.humanCounts();
    if (h.fauci !== h.rogan) return h.fauci < h.rogan ? 'fauci' : 'rogan';
    return this.losingSide() || this.pick(FACTIONS);
  }

  spawnPoint(faction) {
    const fx = frontX(this.line);
    const x = fx - LINE_DIR[faction] * this.rand(STAGE.SPAWN_BEHIND[0], STAGE.SPAWN_BEHIND[1]);
    return {
      x: clamp(x, 40, STAGE.WIDTH - 40),
      y: this.rand(STAGE.FLOOR_TOP + 10, STAGE.FLOOR_BOTTOM - 10)
    };
  }

  makeFighter({ faction, type, human, name }) {
    const t = TYPES[type];
    const p = this.spawnPoint(faction);
    const f = {
      id: this.nextId++, faction, type, human: Boolean(human), name: name || '',
      x: p.x, y: p.y, z: 0, vz: 0, vx: 0,
      facing: LINE_DIR[faction], mx: 0, my: 0,
      maxHp: Math.round(FIGHTER.HP * t.hp), hp: Math.round(FIGHTER.HP * t.hp),
      state: ST.IDLE, stateT: 0, atk: AK.NONE, atkHit: false, hitstun: 0,
      combo: 0, comboUntil: 0, spcReadyAt: 0, invulnUntil: this.time + FIGHTER.INVULN_MS,
      queued: null, respawnAt: 0, kos: 0, hitsLanded: 0,
      ai: human ? null : { nextThink: 0, yOff: this.rand(-40, 40), mood: this.rng() }
    };
    this.fighters.set(f.id, f);
    this.rosterDirty = true;
    return f;
  }

  addHuman(name) {
    const h = this.humanCounts();
    if (h.fauci + h.rogan >= SIM.MAX_HUMANS) return null;
    const faction = this.chooseFaction();
    const f = this.makeFighter({ faction, type: LEAD[faction], human: true, name: (name || '').slice(0, 16) });
    this.balanceBots();
    return f;
  }

  removeFighter(id) {
    if (this.fighters.delete(id)) {
      this.rosterDirty = true;
      this.balanceBots();
    }
  }

  setInput(id, mx, my) {
    const f = this.fighters.get(id);
    if (!f) return;
    f.mx = clamp(Number(mx) || 0, -1, 1);
    f.my = clamp(Number(my) || 0, -1, 1);
  }

  action(id, a) {
    const f = this.fighters.get(id);
    if (!f || !ALIVE(f)) return;
    if (a === 'light' || a === 'special' || a === 'jump') f.queued = a;
  }

  // Keep each side at teamSize fighters; humans displace bots; the underdog gets +1 bot.
  balanceBots() {
    const h = this.humanCounts();
    const b = this.botCounts();
    const losing = this.losingSide();
    for (const fac of FACTIONS) {
      let want = Math.max(0, this.teamSize - h[fac]);
      if (losing === fac && Math.abs(this.line - 50) >= SIM.UNDERDOG_BONUS_BOT_AT) want += 1;
      while (b[fac] < want) {
        this.botCounter += 1;
        this.makeFighter({ faction: fac, type: BOT_TYPES[fac][this.botCounter % BOT_TYPES[fac].length], human: false });
        b[fac] += 1;
      }
      if (b[fac] > want) {
        // Retire the least-involved bots first: dead/KO'd, then farthest from the front.
        const fx = frontX(this.line);
        const bots = [...this.fighters.values()].filter((f) => !f.human && f.faction === fac)
          .sort((p, q) => (ALIVE(p) - ALIVE(q)) || (Math.abs(q.x - fx) - Math.abs(p.x - fx)));
        for (let i = 0; i < b[fac] - want; i += 1) this.fighters.delete(bots[i].id);
        b[fac] = want;
        this.rosterDirty = true;
      }
    }
  }

  setState(f, s) { f.state = s; f.stateT = 0; }

  startAttack(f, kind) {
    f.atk = kind;
    f.atkHit = false;
    this.setState(f, ST.WINDUP);
    if (kind === AK.SPECIAL) f.spcReadyAt = this.time + ATTACKS.special.cooldown;
  }

  tryQueued(f, inRecover) {
    const q = f.queued;
    if (!q) return false;
    if (q === 'light') {
      if (f.z > 0) {
        if (f.atk === AK.NONE) { f.queued = null; f.atk = AK.JUMPKICK; f.atkHit = false; this.setState(f, ST.STRIKE); return true; }
        return false;
      }
      const chaining = this.time < f.comboUntil && f.combo < COMBO.LENGTH;
      if (inRecover && !chaining) return false;
      f.combo = chaining ? f.combo + 1 : 1;
      f.queued = null;
      this.startAttack(f, f.combo === 1 ? AK.LIGHT1 : f.combo === 2 ? AK.LIGHT2 : AK.LIGHT3);
      return true;
    }
    if (inRecover) return false;
    if (q === 'special') {
      f.queued = null;
      if (this.time >= f.spcReadyAt && f.z === 0) { this.startAttack(f, AK.SPECIAL); return true; }
      return false;
    }
    if (q === 'jump') {
      f.queued = null;
      if (f.z === 0) { f.vz = MOVE.JUMP_V; f.z = 0.01; }
      return false;
    }
    return false;
  }

  attackMult(f) {
    let m = TYPES[f.type].dmg;
    if (this.losingSide() === f.faction) m *= 1 + FIGHTER.UNDERDOG_DMG * this.deficit();
    return m;
  }

  resolveHits(a) {
    const spec = ATK_SPEC[a.atk];
    const reach = spec.reach * TYPES[a.type].reach;
    const heavy = a.atk === AK.SPECIAL || a.atk === AK.LIGHT3 || a.atk === AK.JUMPKICK;
    let landed = 0;
    for (const v of this.fighters.values()) {
      if (v.faction === a.faction || !ALIVE(v) || this.time < v.invulnUntil) continue;
      const dx = (v.x - a.x) * a.facing;
      if (dx < -12 || dx > reach) continue;
      if (Math.abs(v.y - a.y) > spec.depth) continue;
      if (Math.abs(v.z - a.z) > 70) continue;
      const dmg = Math.max(1, Math.round(spec.dmg * this.attackMult(a)));
      v.hp -= dmg;
      v.vx = a.facing * spec.knock;
      v.facing = -a.facing;
      v.atk = AK.NONE;
      v.queued = null;
      landed += 1;
      a.hitsLanded += 1;
      this.stats.hits += 1;
      const mult = a.human ? LINE.HUMAN_MULT : 1;
      if (v.hp <= 0) {
        v.hp = 0;
        this.setState(v, ST.KO);
        v.vx = a.facing * spec.knock * 1.3;
        v.vz = Math.max(v.vz, 300);
        v.z = Math.max(v.z, 0.01);
        a.kos += 1;
        this.stats.kos += 1;
        const respawn = FIGHTER.RESPAWN_MS * (this.losingSide() === v.faction ? 1 - FIGHTER.UNDERDOG_RESPAWN * this.deficit() : 1);
        v.respawnAt = this.time + FIGHTER.KO_MS + respawn;
        this.events.push({ type: 'HIT', a: a.id, v: v.id, dmg, x: Math.round(v.x), y: Math.round(v.y), heavy: true });
        this.events.push({ type: 'KO', a: a.id, v: v.id, x: Math.round(v.x), y: Math.round(v.y) });
        this.pushLine(a.faction, LINE.PER_KO * mult);
      } else {
        this.setState(v, ST.HURT);
        v.hitstun = spec.hitstun;
        this.events.push({ type: 'HIT', a: a.id, v: v.id, dmg, x: Math.round(v.x), y: Math.round(v.y), heavy });
        this.pushLine(a.faction, (a.atk === AK.SPECIAL ? LINE.PER_HEAVY : LINE.PER_HIT) * mult);
      }
      if (landed >= 3) break;
    }
  }

  pushLine(faction, amount) {
    this.line = clamp(this.line + LINE_DIR[faction] * amount, 0, 100);
    if (this.line >= 100 || this.line <= 0) this.endRound(this.line >= 100 ? 'fauci' : 'rogan');
  }

  endRound(winner) {
    this.score[winner] += 1;
    this.stats.rounds += 1;
    this.line = 50;
    this.events.push({ type: 'ROUND_END', winner });
    // Fresh round: everyone back to their side of the (re-centered) front.
    for (const f of this.fighters.values()) {
      const p = this.spawnPoint(f.faction);
      Object.assign(f, { x: p.x, y: p.y, z: 0, vz: 0, vx: 0, hp: f.maxHp, atk: AK.NONE, queued: null, invulnUntil: this.time + FIGHTER.INVULN_MS * 2 });
      this.setState(f, ST.IDLE);
    }
    this.balanceBots();
  }

  respawn(f) {
    const p = this.spawnPoint(f.faction);
    Object.assign(f, { x: p.x, y: p.y, z: 0, vz: 0, vx: 0, hp: f.maxHp, atk: AK.NONE, queued: null, combo: 0, invulnUntil: this.time + FIGHTER.INVULN_MS });
    f.facing = LINE_DIR[f.faction];
    this.setState(f, ST.IDLE);
  }

  think(f) {
    const ai = f.ai;
    if (this.time < ai.nextThink) return;
    ai.nextThink = this.time + this.rand(SIM.BOT_THINK_MS[0], SIM.BOT_THINK_MS[1]);
    if (f.state === ST.RECOVER || f.state === ST.STRIKE) {
      if (f.atk <= AK.LIGHT2 && this.rng() < 0.6) f.queued = 'light';
      return;
    }
    if (!FREE(f.state)) return;

    let target = null;
    let best = Infinity;
    for (const v of this.fighters.values()) {
      if (v.faction === f.faction || !ALIVE(v)) continue;
      const d = (Math.abs(v.x - f.x) + 2 * Math.abs(v.y - f.y)) * (v.human ? 0.75 : 1);
      if (d < best) { best = d; target = v; }
    }
    const dir = LINE_DIR[f.faction];
    if (!target || best > 1000) {
      const gx = frontX(this.line) - dir * 60;
      f.mx = Math.abs(gx - f.x) > 30 ? Math.sign(gx - f.x) : 0;
      f.my = clamp((STAGE.FLOOR_TOP + STAGE.FLOOR_BOTTOM) / 2 + ai.yOff - f.y, -40, 40) / 40;
      return;
    }
    // Hurt and outnumbered? Sometimes back off.
    if (f.hp < f.maxHp * 0.25 && this.rng() < 0.25) {
      f.mx = -Math.sign(target.x - f.x) || -dir;
      f.my = this.rand(-1, 1);
      return;
    }
    const dx = target.x - f.x;
    const adx = Math.abs(dx);
    const dy = target.y - f.y;
    const reach = ATTACKS.light.reach * TYPES[f.type].reach;
    if (adx < reach * 0.9 && adx > 28 && Math.abs(dy) < ATTACKS.light.depth * 0.7) {
      f.facing = Math.sign(dx) || f.facing;
      f.mx = 0;
      f.my = 0;
      if (this.time >= f.spcReadyAt && this.rng() < 0.18) f.queued = 'special';
      else if (this.rng() < 0.82) f.queued = 'light';
      return;
    }
    if (adx > 160 && adx < 240 && Math.abs(dy) < 24 && this.time >= f.spcReadyAt && this.rng() < 0.12) {
      f.facing = Math.sign(dx) || f.facing;
      f.queued = 'special'; // lunge in from range
      return;
    }
    if (this.rng() < 0.015) f.queued = 'jump';
    const spacing = 58 + ai.mood * 14;
    const gx = target.x - Math.sign(dx || 1) * spacing;
    f.mx = Math.abs(gx - f.x) > 10 ? clamp((gx - f.x) / 60, -1, 1) : 0;
    f.my = Math.abs(dy) > 6 ? clamp(dy / 40, -1, 1) : 0;
    if (adx < 28) f.mx = -Math.sign(dx || 1); // too close: step back to get spacing
  }

  stepFighter(f, dt) {
    const s = dt / 1000;
    f.stateT += dt;

    if (f.state === ST.DEAD) {
      if (this.time >= f.respawnAt) this.respawn(f);
      return;
    }
    if (f.state === ST.KO) {
      if (f.stateT >= FIGHTER.KO_MS) this.setState(f, ST.DEAD);
    } else if (f.state === ST.HURT) {
      if (f.stateT >= f.hitstun) this.setState(f, ST.IDLE);
    } else if (f.state === ST.WINDUP || f.state === ST.STRIKE || f.state === ST.RECOVER) {
      const spec = ATK_SPEC[f.atk];
      if (f.state === ST.WINDUP && f.stateT >= spec.windup) {
        this.setState(f, ST.STRIKE);
      }
      if (f.state === ST.STRIKE) {
        if (spec.lunge && f.stateT <= dt) f.vx = f.facing * spec.lunge;
        if (!f.atkHit) {
          // Specials keep checking through the lunge; the first connect ends the check.
          const before = this.stats.hits;
          this.resolveHits(f);
          if (f.atk !== AK.SPECIAL && f.atk !== AK.JUMPKICK) f.atkHit = true;
          else if (this.stats.hits > before) f.atkHit = true;
        }
        if (f.stateT >= spec.strike) {
          this.setState(f, ST.RECOVER);
          if (f.atk === AK.SPECIAL) f.vx *= 0.3;
        }
      }
      if (f.state === ST.RECOVER) {
        if (f.atk <= AK.LIGHT3) f.comboUntil = this.time + COMBO.WINDOW_MS;
        if (f.queued === 'light' && f.atk < AK.LIGHT3 && f.stateT > 40) {
          this.tryQueued(f, true);
        } else if (f.stateT >= spec.recover) {
          if (f.atk === AK.LIGHT3) f.combo = 0;
          f.atk = AK.NONE;
          this.setState(f, ST.IDLE);
        }
      }
    }

    if (!f.human && FREE(f.state)) this.think(f);
    else if (!f.human && (f.state === ST.RECOVER || f.state === ST.STRIKE)) this.think(f);

    if (FREE(f.state) || (f.atk === AK.JUMPKICK && f.z > 0)) {
      if (FREE(f.state)) this.tryQueued(f, false);
      const t = TYPES[f.type];
      const mx = f.mx;
      const my = f.my;
      if (FREE(f.state) || f.atk === AK.JUMPKICK) {
        f.x += mx * MOVE.SPEED_X * t.speed * s;
        f.y += my * MOVE.SPEED_Y * t.speed * s;
        if (mx > 0.15) f.facing = 1; else if (mx < -0.15) f.facing = -1;
        if (FREE(f.state)) {
          const moving = Math.abs(mx) > 0.1 || Math.abs(my) > 0.1;
          if (moving && f.state !== ST.WALK) this.setState(f, ST.WALK);
          else if (!moving && f.state !== ST.IDLE) this.setState(f, ST.IDLE);
        }
      }
    }

    // z (jump / KO launch)
    if (f.z > 0 || f.vz > 0) {
      f.z += f.vz * s;
      f.vz -= MOVE.GRAVITY * s;
      if (f.z <= 0) {
        f.z = 0;
        f.vz = 0;
        if (f.atk === AK.JUMPKICK) { f.atk = AK.NONE; this.setState(f, ST.IDLE); }
      }
    }
    // knockback / lunge
    if (f.vx) {
      f.x += f.vx * s;
      f.vx *= Math.exp(-MOVE.KNOCK_FRICTION * s);
      if (Math.abs(f.vx) < 4) f.vx = 0;
    }
    f.x = clamp(f.x, 30, STAGE.WIDTH - 30);
    f.y = clamp(f.y, STAGE.FLOOR_TOP, STAGE.FLOOR_BOTTOM);
  }

  step(dt) {
    this.time += dt;
    for (const f of this.fighters.values()) this.stepFighter(f, dt);
    if (Math.floor(this.time / 2000) !== Math.floor((this.time - dt) / 2000)) this.balanceBots();
    const ev = this.events;
    this.events = [];
    return ev;
  }

  // Packed row: [id, x, y, z, facing, state, atk, stateT, hpPct, invuln]
  snapshot() {
    const rows = [];
    for (const f of this.fighters.values()) {
      rows.push([f.id, Math.round(f.x), Math.round(f.y), Math.round(f.z), f.facing, f.state, f.atk,
        Math.min(9999, Math.round(f.stateT)), Math.round((100 * f.hp) / f.maxHp), this.time < f.invulnUntil ? 1 : 0]);
    }
    return { t: Math.round(this.time), line: Math.round(this.line * 100) / 100, f: rows };
  }

  roster() {
    return [...this.fighters.values()].map((f) => ({ id: f.id, faction: f.faction, type: f.type, name: f.name, human: f.human }));
  }

  roundState() {
    const h = this.humanCounts();
    const b = this.botCounts();
    return { battleLine: Math.round(this.line * 100) / 100, fauciPlayers: h.fauci, roganPlayers: h.rogan, fauciBots: b.fauci, roganBots: b.rogan };
  }
}

export const unpackRow = (r) => ({ id: r[0], x: r[1], y: r[2], z: r[3], facing: r[4], state: r[5], atk: r[6], stateT: r[7], hp: r[8], invuln: r[9] });

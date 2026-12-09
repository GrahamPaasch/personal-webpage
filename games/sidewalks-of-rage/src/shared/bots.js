// Bot brains. A bot drives its fighter through exactly the same inputs a human has (move vector, held block,
// button presses), so bots can't cheat the rules. Two layers:
//   defend()  runs every step: notices incoming attacks after a human-like reaction delay and blocks / dodges /
//             steps out, better and faster the higher the bot's skill (each bot rolls a skill in SIM.BOT_SKILL).
//   think()   runs every 90-250 ms: picks a target or a job and sets movement + attacks.
// Heroes brawl, protect their rider, hunt enemy riders/runners and use their special when its `ai` hint fits.
// Runners do errands, ride the bandwagon, knock enemy riders off, and promote themselves when they can.
// The sim calls think() for every bot at the start of a step, before any fighter moves, so all bots decide on the
// same picture of the world (no bot reacts to moves made earlier in the same step).
import { STAGE, ERRANDS, WAGON, ATTACKS, METER, DIR, STATUS_FX, clamp } from './tuning.js';
import { TYPES, ST, AK, BTN, ZONE_KINDS } from './roster.js';
import { SPECIALS } from './specials.js';

const FREE = (s) => s === ST.IDLE || s === ST.WALK;
const ALIVE = (f) => f.state !== ST.KO && f.state !== ST.DEAD;
const lerp = (a, b, k) => a + (b - a) * k;
const ELL = 0.55;
const press = (w, f, a) => { f.queued = a; f.queuedAt = w.time; };
const lightReach = (type) => ATTACKS.light1.reach * TYPES[type].reach;
const isHero = (f) => TYPES[f.type].role === 'hero';
// Would e's attacks hurt f?
const hostile = (w, e, f) => e !== f && w.hurts(e) === f.faction;
const untouchable = (w, v) => v.state === ST.DOWN || v.state === ST.GETUP || v.state === ST.HELD || w.has(v, 'quarantine') || w.time < v.invulnUntil;

function countNear(w, f, r, pred) {
  let n = 0;
  for (const v of w.fighters.values()) if (v !== f && ALIVE(v) && Math.abs(v.x - f.x) <= r && Math.abs(v.y - f.y) <= r * 0.7 && pred(v)) n += 1;
  return n;
}
const inEll = (x, y, cx, cy, r) => ((x - cx) / r) ** 2 + ((y - cy) / (r * ELL)) ** 2 <= 1;
// Time left (ms) in e's wind-up of `windup` ms (HEDGED fighters wind up slower).
const windLeft = (w, e, windup) => Math.max(0, (windup - (e.windT || 0)) * (w.hedged(e) ? STATUS_FX.HEDGED_WINDUP : 1));
// The enemy CAVEAT CLOUD (D11) f is standing in, if any.
const cloudOn = (w, f) => w.zones.find((z) => ZONE_KINDS[z.k] === 'caveat' && z.hurts === f.faction && inEll(f.x, f.y, z.x, z.y, z.r)) || null;

// ---------------------------------------------------------------- defence (every step)
// Find the most urgent thing about to hit me: { kind, src, ms (time to impact), away (unit x away from it), blockable }
function findThreat(w, f) {
  let best = null;
  const consider = (t) => { if (!best || t.ms < best.ms) best = t; };
  for (const e of w.fighters.values()) {
    if (!ALIVE(e) || !hostile(w, e, f)) continue;
    if (e.state !== ST.WINDUP && e.state !== ST.STRIKE) continue;
    const dx = (f.x - e.x) * e.facing; // how far in front of the attacker I am
    const ady = Math.abs(f.y - e.y);
    const away = Math.sign(f.x - e.x) || -e.facing;
    if (e.atk !== AK.SPECIAL) {
      if (e.atk === AK.NONE) continue;
      const reach = lightReach(e.type) + 26;
      if (dx < -12 || dx > reach || ady > 38) continue;
      const wind = e.atk === AK.LIGHT3 ? ATTACKS.light3.windup : ATTACKS.light1.windup;
      consider({ kind: 'light', src: e, ms: e.state === ST.WINDUP ? windLeft(w, e, wind * TYPES[e.type].atk) : 0, away, blockable: true });
      continue;
    }
    const sp = SPECIALS[e.type];
    const ms = e.state === ST.WINDUP ? windLeft(w, e, sp.windup) : 0;
    switch (sp.kind) {
      case 'strike':
        if (dx > -12 && dx < sp.reach + (sp.lunge || 0) * 0.14 + 30 && ady < sp.depth + 10) consider({ kind: sp.ko ? 'ko' : 'strike', src: e, ms, away, blockable: true, lane: sp.depth });
        break;
      case 'dash':
        if (dx > -12 && dx < (sp.dashSpeed * sp.active) / 1000 + sp.reach && ady < sp.depth + 10) consider({ kind: 'dash', src: e, ms: ms + (Math.max(0, dx - 60) / sp.dashSpeed) * 1000, away, blockable: true, lane: sp.depth });
        break;
      case 'grab':
        if (dx > -8 && dx < sp.range + 22 && ady < (sp.depth || 30) + 8) consider({ kind: 'grab', src: e, ms, away, blockable: false });
        break;
      case 'cone':
        if (dx > 0 && dx < sp.range && ady < sp.depth * (0.5 + dx / sp.range) + 10) consider({ kind: 'cone', src: e, ms, away, blockable: true, lane: sp.depth });
        break;
      case 'area': {
        if (!sp.radius) break;
        const ex = (f.x - e.x) / sp.radius;
        const ey = (f.y - e.y) / (sp.radius * ELL);
        if (ex * ex + ey * ey <= 1.15) consider({ kind: sp.gaze ? 'gaze' : 'area', src: e, ms, away, blockable: true, radius: sp.radius, cx: e.x, cy: e.y });
        break;
      }
      case 'slam': {
        const lx = e.state === ST.WINDUP ? e.x + e.facing * sp.leap : e.x + e.facing * sp.leap * (1 - e.stateT / sp.active);
        const ex = (f.x - lx) / sp.radius;
        const ey = (f.y - e.y) / (sp.radius * ELL);
        if (ex * ex + ey * ey <= 1.2) consider({ kind: 'area', src: e, ms: ms + (e.state === ST.WINDUP ? sp.active : Math.max(0, sp.active - e.stateT)), away: Math.sign(f.x - lx) || away, blockable: true, radius: sp.radius, cx: lx, cy: e.y });
        break;
      }
      default:
    }
  }
  for (const p of w.projectiles) {
    if (p.hurts !== f.faction || p.owner === f.id) continue;
    const ahead = (f.x - p.x) * Math.sign(p.vx);
    if (ahead < 0 || ahead > 300 || Math.abs(f.y - p.y) > p.depth + 8) continue;
    consider({ kind: 'proj', src: p, ms: (ahead / Math.abs(p.vx)) * 1000, away: Math.sign(p.vx), blockable: true, lane: p.depth });
  }
  for (const z of w.zones) {
    if (!z.armAt || z.fired || z.hurts !== f.faction || z.owner === f.id) continue;
    const ex = (f.x - z.x) / (z.r + 12);
    const ey = (f.y - z.y) / ((z.r + 12) * ELL);
    if (ex * ex + ey * ey > 1) continue;
    consider({ kind: 'mark', src: z, ms: z.armAt - w.time, away: Math.sign(f.x - z.x) || 1, blockable: !z.h.unblockable, radius: z.r, cx: z.x, cy: z.y });
  }
  return best;
}

function defend(w, f, ai) {
  const t = w.time;
  const sk = ai.skill;
  const canMove = FREE(f.state) || f.state === ST.BLOCK;
  if (!canMove) { if (f.state !== ST.BLOCK) f.btn = 0; return; }
  const th = findThreat(w, f);
  if (!th) {
    ai.threatKey = null;
    // drop the guard a beat after the pressure stops
    f.btn = t < ai.blockUntil ? BTN.BLOCK : 0;
    return;
  }
  const key = `${th.kind}:${th.src.id}:${th.src.atk || 0}`;
  if (ai.threatKey !== key) {
    ai.threatKey = key;
    ai.threatSeen = t;
    const slow = th.kind === 'light' ? 0 : 0.25; // telegraphed moves are easier to notice
    ai.reactDelay = lerp(370, 130, sk) * w.rand(0.8, 1.25);
    ai.willReact = ai.style === 'skilled' || w.rng() < 0.12 + slow + 0.6 * sk;
    ai.plan = null;
  }
  if (!ai.willReact || t - ai.threatSeen < ai.reactDelay) { f.btn = t < ai.blockUntil ? BTN.BLOCK : 0; return; }
  if (!ai.plan) {
    // decide once per threat how to answer it
    const dodgeOk = t >= f.dodgeReadyAt && !w.has(f, 'flat') && f.z === 0;
    const runner = !isHero(f);
    const lowGuard = f.guard < 28;
    let plan = 'block';
    if (!th.blockable) plan = dodgeOk ? 'dodge' : 'walk';
    else if (th.kind === 'mark') plan = th.ms > 380 ? 'walk' : dodgeOk ? 'dodge' : 'block';
    else if (th.kind === 'ko') plan = dodgeOk && w.rng() < 0.55 ? 'sidestep' : 'block';
    else if (th.kind === 'area' || th.kind === 'gaze') plan = dodgeOk && w.rng() < 0.3 * sk ? 'dodge' : 'block';
    else if (th.kind === 'dash' || th.kind === 'cone') plan = dodgeOk && w.rng() < 0.45 ? 'sidestep' : 'block';
    else if (th.kind === 'proj') plan = w.rng() < 0.25 ? 'jump' : 'block';
    else if (runner || lowGuard) plan = dodgeOk ? 'dodge' : 'block';
    if (plan === 'block' && lowGuard && dodgeOk) plan = 'dodge';
    // a skilled bot sometimes waits and blocks at the last moment: a parry
    ai.parry = plan === 'block' && th.kind !== 'light' && w.rng() < 0.4 * sk;
    ai.plan = plan;
  }
  const plan = ai.plan;
  if (plan === 'block') {
    if (ai.parry && th.ms > 110) { f.btn = 0; return; }
    if (FREE(f.state) && th.src.x !== undefined) f.facing = Math.sign(th.src.x - f.x) || f.facing;
    ai.blockUntil = Math.max(ai.blockUntil, t + th.ms + 180);
    f.btn = BTN.BLOCK;
    f.mx = 0; f.my = 0;
    return;
  }
  f.btn = 0;
  if (plan === 'dodge' || plan === 'sidestep') {
    if (th.ms <= 230 || !th.blockable) {
      if (plan === 'sidestep') { f.mx = 0; f.my = f.y > (STAGE.FLOOR_TOP + STAGE.FLOOR_BOTTOM) / 2 ? -1 : 1; }
      else { f.mx = th.away; f.my = 0; }
      if (FREE(f.state) || f.state === ST.BLOCK) press(w, f, 'dodge');
      ai.plan = 'done';
    }
    return;
  }
  if (plan === 'walk') {
    f.mx = th.away;
    f.my = th.cy !== undefined ? Math.sign(f.y - th.cy) * 0.6 : 0;
    ai.moveLock = t + 200;
    return;
  }
  if (plan === 'jump') {
    if (th.ms <= 260) { press(w, f, 'jump'); ai.plan = 'done'; }
  }
}

// ---------------------------------------------------------------- targeting
function chooseTarget(w, f, ai) {
  const hurts = w.hurts(f);
  const hero = isHero(f);
  let best = null;
  let bs = Infinity;
  for (const v of w.fighters.values()) {
    if (v === f || v.faction !== hurts || !ALIVE(v) || w.has(v, 'quarantine')) continue;
    const d = Math.abs(v.x - f.x) + 2 * Math.abs(v.y - f.y);
    let s = d;
    if (v.state === ST.RIDE) s -= 620;
    else if (d > 1100) continue;
    if (v.state === ST.USE) s -= 240;
    if (v.state === ST.STUN) s -= 180;
    if (v.human) s *= 0.88;
    if (hero && !isHero(v) && v.state !== ST.RIDE && v.state !== ST.USE) s += 30;
    if (!hero && isHero(v)) s += 260; // runners avoid picking fights with heroes
    s -= (1 - v.hp / v.maxHp) * 70;
    if (v.id === ai.targetId) s -= 70;
    if (s < bs) { bs = s; best = v; }
  }
  ai.targetId = best ? best.id : 0;
  return best;
}

// ---------------------------------------------------------------- special-move judgement
function wantsSpecial(w, f, ai, sp, tgt) {
  if (!tgt) return sp.ai === 'buff' || sp.ai === 'zone' ? false : false;
  const sk = ai.skill;
  const dx = (tgt.x - f.x) * (Math.sign(tgt.x - f.x) || 1);
  const ady = Math.abs(tgt.y - f.y);
  const helpless = tgt.state === ST.STUN || tgt.state === ST.USE || (tgt.state === ST.RECOVER && tgt.atk >= AK.LIGHT3);
  if (untouchable(w, tgt)) return false;
  switch (sp.ai) {
    case 'execute': // the instant-KO jab: best on someone who can't answer; otherwise a gamble
      if (dx > sp.reach + 60 || ady > sp.depth) return false;
      return helpless ? w.rng() < 0.5 + 0.5 * sk : w.rng() < 0.05 + 0.07 * (1 - sk);
    case 'melee':
      if (dx > sp.reach + 20 || ady > sp.depth * 0.7) return false;
      return helpless ? true : w.rng() < 0.16;
    case 'grab':
      if (dx > sp.range * 0.92 || ady > 22 || tgt.z > 20) return false;
      return tgt.state === ST.BLOCK ? w.rng() < 0.5 + 0.4 * sk : w.rng() < 0.3;
    case 'dash':
      return dx > 110 && dx < (sp.dashSpeed * sp.active) / 1000 * 0.9 && ady < 24 && w.rng() < 0.5;
    case 'fog': { // EXPRESS UNCERTAINTY: hedge a clump of enemies, or one enemy at a contested errand prop / the bandwagon
      const r = sp.zone.radius * 0.85;
      if (w.zones.some((z) => ZONE_KINDS[z.k] === 'caveat' && z.faction === f.faction && inEll(f.x, f.y, z.x, z.y, z.r * 0.6))) return false; // don't stack clouds
      let foes = 0;
      for (const v of w.fighters.values()) if (v.faction === w.hurts(f) && ALIVE(v) && !untouchable(w, v) && inEll(v.x, v.y, f.x, f.y, r)) foes += isHero(v) ? 1 : 0.75;
      if (foes >= 1.75) return w.rng() < 0.55 + 0.4 * sk;
      if (foes < 0.75 || !w.objectives) return false;
      const contested = inEll(w.wagon.x, w.wagon.y, f.x, f.y, r) || w.props.some((p) => inEll(p.x, p.y, f.x, f.y, r) && (p.user || w.time >= p.readyAt));
      return contested ? w.rng() < 0.5 + 0.4 * sk : false;
    }
    case 'charge': { // EXPRESS CERTAINTY: blow away a caveat cloud; else a lined-up target, never into a raised guard
      const range = (sp.dashSpeed * sp.active) / 1000 + sp.reach;
      for (const z of w.zones) {
        if (ZONE_KINDS[z.k] !== 'caveat' || z.hurts !== f.faction) continue;
        const ahead = Math.abs(z.x - f.x) - z.r;
        if (ahead < 10 || ahead > range * 0.8 || Math.abs(z.y - f.y) > z.r * ELL * 0.75) continue;
        // worth it when it holds my friends or stands between me and the fight
        const held = countNear(w, f, 9999, (v) => v.faction === f.faction && inEll(v.x, v.y, z.x, z.y, z.r)) + (Math.sign(z.x - f.x) === Math.sign(tgt.x - f.x) ? 1 : 0);
        if (held && w.rng() < 0.5 + 0.4 * sk) { ai.aim = Math.sign(z.x - f.x); return true; }
      }
      if (dx < 70 || dx > range * 0.85 || ady > sp.depth * 0.55) return false;
      if (tgt.state === ST.BLOCK || (tgt.btn & BTN.BLOCK)) return false; // does not charge into a blocker
      const committed = helpless || tgt.state === ST.WINDUP || tgt.state === ST.STRIKE || tgt.state === ST.RECOVER || tgt.state === ST.RIDE || tgt.state === ST.HURT;
      return committed ? w.rng() < 0.5 + 0.4 * sk : w.rng() < 0.06 + 0.2 * (1 - sk);
    }
    case 'ranged': {
      const [lo, hi] = sp.aim || [130, 480];
      return dx > lo && dx < hi * 0.95 && ady < (sp.aim ? 90 : 22) && w.rng() < 0.45;
    }
    case 'crowd': {
      const n = countNear(w, f, (sp.radius || 180) * 0.82, (v) => v.faction === w.hurts(f) && !untouchable(w, v));
      return n >= 2 ? w.rng() < 0.75 : n === 1 ? w.rng() < 0.12 : false;
    }
    case 'peel': {
      const n = countNear(w, f, 200, (v) => v.faction === w.hurts(f));
      const friendBusy = countNear(w, f, 260, (v) => v.faction === f.faction && (v.state === ST.USE || v.state === ST.RIDE)) > 0;
      return n >= 3 || (n >= 2 && (f.hp < f.maxHp * 0.5 || friendBusy)) || (n >= 1 && friendBusy && w.rng() < 0.4);
    }
    case 'cone':
      return dx > 30 && dx < sp.range * 0.85 && ady < sp.depth * 0.8 && w.rng() < 0.5;
    case 'buff': // power up out of the enemy's reach (a wind-up in their face is a free hit for them), then go in
      return dx > lightReach(tgt.type) + 40 && dx < 320 && !w.has(f, 'gof') && w.rng() < 0.6;
    case 'gaze': { // MASS FORMATION: whoever is LOOKING at him inside the spiral; a crowd, or one foe out of reach
      const r = sp.radius * 0.85;
      let n = 0;
      for (const v of w.fighters.values()) if (v.faction === w.hurts(f) && ALIVE(v) && !untouchable(w, v) && inEll(v.x, v.y, f.x, f.y, r) && (f.x - v.x) * v.facing > 0) n += isHero(v) ? 1 : 0.75;
      if (n >= 1.75) return w.rng() < 0.7;
      const safe = dx > lightReach(tgt.type) + 30 || helpless; // nobody can hit the wind-up before it lands
      return n >= 0.75 && safe ? w.rng() < 0.35 + 0.4 * sk : false;
    }
    case 'zone': {
      const friends = countNear(w, f, 200, (v) => v.faction === f.faction);
      return dx < 320 && friends >= 1 && w.rng() < 0.4;
    }
    default:
      return false;
  }
}

// ---------------------------------------------------------------- shared movement helpers
function goTo(f, x, y, slack = 10) {
  const dx = x - f.x;
  const dy = y - f.y;
  f.mx = Math.abs(dx) > slack ? clamp(dx / 50, -1, 1) : 0;
  f.my = Math.abs(dy) > 6 ? clamp(dy / 36, -1, 1) : 0;
  return f.mx === 0 && f.my === 0;
}

function bestProp(w, f, maxDist, wantKind = -1) {
  let best = null;
  let bs = Infinity;
  for (const p of w.props) {
    if (p.faction !== f.faction || p.user || w.time < p.readyAt - 800) continue;
    const d = Math.abs(p.x - f.x);
    if (d > maxDist) continue;
    let danger = 0;
    for (const v of w.fighters.values()) if (ALIVE(v) && v.faction !== f.faction && isHero(v) && Math.abs(v.x - p.x) < 260) danger += 1;
    let s = d + danger * 220 + (wantKind >= 0 && p.kind !== wantKind ? 300 : 0);
    if (f.ai.propId === p.id) s -= 120;
    if (s < bs) { bs = s; best = p; }
  }
  return best;
}

// ---------------------------------------------------------------- heroes
function heroThink(w, f, ai) {
  const t = w.time;
  const sk = ai.skill;
  const sp = SPECIALS[f.type];
  if (f.state === ST.USE) {
    // channeling an errand: bail out if someone dangerous closes in
    if (countNear(w, f, 130, (v) => hostile(w, v, f)) > 0 && w.rng() < 0.5) f.mx = -DIR[f.faction];
    return;
  }
  const tgt = ai.targetId ? w.fighters.get(ai.targetId) : null;
  if (f.state === ST.RECOVER) {
    if (f.atk !== AK.LIGHT1 && f.atk !== AK.LIGHT2) return;
    if (f.queued) return;
    const blocked = tgt && tgt.state === ST.BLOCK;
    if (!f.atkConnected) { if (w.rng() < 0.3 * (1 - sk)) press(w, f, 'light'); return; } // only bad players mash on a whiff
    if (blocked) {
      if (sp && sp.ai === 'grab' && w.canSpecial(f) && w.rng() < 0.6 * sk) press(w, f, 'special');
      else if (w.rng() < 0.75 - 0.55 * sk) press(w, f, 'light'); // weaker bots keep swinging into the guard
      else if (w.rng() < 0.3 * sk && t >= f.dodgeReadyAt) { f.mx = -f.facing; press(w, f, 'dodge'); }
      else ai.holdUntil = t + 260;
      return;
    }
    if (f.atk === AK.LIGHT2 && sp && sp.ai === 'melee' && w.canSpecial(f) && w.rng() < 0.45 + 0.45 * sk) { press(w, f, 'special'); return; }
    if (w.rng() < 0.93) press(w, f, 'light');
    return;
  }
  if (!FREE(f.state)) return;
  if (t < (ai.moveLock || 0)) return;
  const target = chooseTarget(w, f, ai);
  const hurt = f.hp < f.maxHp * 0.35;

  // nobody to fight: rally at the bandwagon, or run an errand on the way
  if (!target) {
    const p = w.objectives ? bestProp(w, f, 300) : null;
    if (p) { ai.propId = p.id; goTo(f, p.x - DIR[f.faction] * 8, p.y + 6, 12); return; }
    goTo(f, w.wagon.x - DIR[f.faction] * (80 + ai.mood * 90), clamp(w.wagon.y + ai.yOff, STAGE.FLOOR_TOP, STAGE.FLOOR_BOTTOM), 30);
    return;
  }
  const dxs = target.x - f.x;
  const adx = Math.abs(dxs);
  const ady = Math.abs(target.y - f.y);
  const enemiesNear = countNear(w, f, 220, (v) => hostile(w, v, f));
  const friendsNear = countNear(w, f, 220, (v) => v.faction === f.faction);

  // badly hurt and outnumbered: fall back to a healing errand or behind friends
  if (hurt && enemiesNear > friendsNear && w.rng() < 0.6) {
    const heal = w.objectives ? bestProp(w, f, 520, 0) : null;
    if (heal && heal.kind === 0) { ai.propId = heal.id; goTo(f, heal.x, heal.y + 6, 12); return; }
    f.mx = -Math.sign(dxs) || -DIR[f.faction];
    f.my = w.rand(-1, 1);
    return;
  }
  // a quiet moment next to a ready prop: do the errand
  if (w.objectives && enemiesNear === 0 && adx > 380) {
    const p = bestProp(w, f, 240);
    if (p) { ai.propId = p.id; goTo(f, p.x - DIR[f.faction] * 8, p.y + 6, 12); return; }
  }
  // special?
  ai.aim = 0;
  if (sp && w.canSpecial(f) && wantsSpecial(w, f, ai, sp, target)) {
    f.facing = ai.aim || Math.sign(dxs) || f.facing;
    f.mx = 0; f.my = 0;
    press(w, f, 'special');
    return;
  }
  // HEDGED in an enemy caveat cloud: Rodgers backs out to charge through it; anyone not already trading blows walks out
  const cloud = w.hedged(f) ? cloudOn(w, f) : null;
  if (cloud) {
    const charger = sp && sp.ai === 'charge' && f.meter >= METER.MAX - 15;
    const busy = adx < lightReach(f.type) * 1.1 && ady < 26;
    if (charger || (!busy && w.rng() < 0.35 + 0.5 * sk)) {
      f.mx = Math.sign(f.x - cloud.x) || -DIR[f.faction];
      f.my = clamp((f.y - cloud.y) / 40, -1, 1);
      return;
    }
  }
  const reach = lightReach(f.type);
  const inRange = adx < reach * 0.9 && adx > 22 && ady < 22 && !untouchable(w, target);
  if (inRange) {
    f.facing = Math.sign(dxs) || f.facing;
    f.mx = 0; f.my = 0;
    if (t < (ai.holdUntil || 0)) return;
    if (target.state === ST.BLOCK && w.rng() < 0.55 * sk) { // don't feed a guard: wait, shuffle, or guard up
      ai.holdUntil = t + w.rand(180, 380);
      if (w.rng() < 0.4) ai.blockUntil = t + 260;
      else f.my = w.rng() < 0.5 ? 1 : -1;
      return;
    }
    // punish windows get taken at once; otherwise attack most of the time, sometimes guard first
    const open = target.state === ST.RECOVER || target.state === ST.STUN || target.state === ST.USE;
    if (open || w.rng() < 0.74 + 0.2 * sk) press(w, f, 'light');
    else if (w.rng() < 0.3 + 0.4 * sk) ai.blockUntil = t + w.rand(220, 460);
    return;
  }
  // approach with spacing; step out if smothered
  if (adx < 22) { f.mx = -Math.sign(dxs || 1); f.my = 0; return; }
  if (f.z === 0 && adx > 110 && adx < 190 && ady < 20 && w.rng() < 0.012) press(w, f, 'jump');
  if (f.z > 0 && adx < 96 && ady < 30) { press(w, f, 'light'); return; }
  // don't walk into a swing: wait just outside it, then punish the whiff
  const swinging = (target.state === ST.WINDUP || target.state === ST.STRIKE) && target.atk !== AK.SPECIAL && target.atk !== AK.NONE;
  if (swinging && adx < lightReach(target.type) + 50 && ai.senseRoll !== undefined && ai.senseRoll < (ai.style === 'skilled' ? 1 : sk)) { f.mx = 0; f.my = 0; return; }
  const want = reach * (0.66 + 0.16 * ai.mood);
  goTo(f, target.x - Math.sign(dxs || 1) * want, target.y, 8);
  // closing in on someone who is facing me: come in behind a guard, more so when they out-reach me
  if (adx < 150 && adx > reach * 0.9 && (f.x - target.x) * target.facing > 0 && isHero(target)) {
    const outreached = lightReach(target.type) > reach + 2;
    if (w.rng() < (outreached ? 0.22 + 0.4 * sk : 0.06 + 0.14 * sk)) ai.blockUntil = t + w.rand(220, 440);
  }
}

// ---------------------------------------------------------------- runners
function pickJob(w, f, ai) {
  const t = w.time;
  const wg = w.wagon;
  const rider = wg.rider ? w.fighters.get(wg.rider) : null;
  ai.jobUntil = t + w.rand(3500, 6000);
  if (!w.objectives) { ai.job = 'fight'; return; }
  if (rider && rider.faction !== f.faction && Math.abs(wg.x - f.x) < 800 && w.rng() < 0.75) { ai.job = 'unseat'; return; }
  if (!rider && t >= wg.lockUntil) {
    // ride when the coast is fairly clear or the wagon is already deep in enemy land
    let foes = 0;
    let friends = 0;
    for (const v of w.fighters.values()) {
      if (!ALIVE(v) || !isHero(v) || Math.abs(v.x - wg.x) > 300) continue;
      if (v.faction === f.faction) friends += 1; else foes += 1;
    }
    const progress = (DIR[f.faction] * (wg.x - STAGE.WIDTH / 2)) / (STAGE.BASE_X.rogan - STAGE.WIDTH / 2);
    const p = 0.34 + 0.16 * (friends - foes) + 0.3 * Math.max(0, progress);
    if (w.rng() < clamp(p, 0.05, 0.85)) { ai.job = 'ride'; return; }
  }
  ai.job = 'errand';
}

function runnerThink(w, f, ai) {
  const t = w.time;
  if (f.state === ST.USE) {
    const left = ERRANDS.CHANNEL_MS.runner - f.useT;
    if (left > 500 && countNear(w, f, 120, (v) => hostile(w, v, f) && isHero(v)) > 0 && w.rng() < 0.5) f.mx = -DIR[f.faction];
    return;
  }
  if (f.state === ST.RECOVER) { if (f.atkConnected && !f.queued && w.rng() < 0.8) press(w, f, 'light'); return; }
  if (!FREE(f.state)) return;
  if (t < (ai.moveLock || 0)) return;
  if (f.meter >= METER.MAX) { // promotion ready: take it when the team is short of heroes, or often anyway
    let heroes = 0;
    for (const v of w.fighters.values()) if (v.faction === f.faction && ALIVE(v) && isHero(v)) heroes += 1;
    if (heroes < w.slots.hero || w.rng() < 0.3) { press(w, f, 'special'); return; }
  }
  if (!ai.job || t > ai.jobUntil) pickJob(w, f, ai);
  const wg = w.wagon;
  // a hero breathing down my neck: get out of the way first
  let scary = null;
  let sd = 150;
  for (const v of w.fighters.values()) {
    if (!ALIVE(v) || !hostile(w, v, f) || !isHero(v)) continue;
    const d = Math.abs(v.x - f.x) + Math.abs(v.y - f.y);
    if (d < sd) { sd = d; scary = v; }
  }
  if (scary && ai.job !== 'unseat') {
    f.mx = Math.sign(f.x - scary.x) || -DIR[f.faction];
    f.my = f.y > (STAGE.FLOOR_TOP + STAGE.FLOOR_BOTTOM) / 2 ? -0.8 : 0.8;
    if (sd < 80 && t >= f.dodgeReadyAt && w.rng() < 0.25 + 0.5 * ai.skill) press(w, f, 'dodge');
    return;
  }
  if (ai.job === 'unseat' || ai.job === 'fight') {
    const rider = wg.rider ? w.fighters.get(wg.rider) : null;
    const target = ai.job === 'unseat' && rider && rider.faction !== f.faction ? rider : chooseTarget(w, f, ai);
    if (!target) { ai.job = null; return; }
    const dxs = target.x - f.x;
    const adx = Math.abs(dxs);
    const reach = lightReach(f.type);
    if (adx < reach * 0.9 && adx > 18 && Math.abs(target.y - f.y) < 22) {
      f.facing = Math.sign(dxs) || f.facing;
      f.mx = 0; f.my = 0;
      press(w, f, 'light');
    } else goTo(f, target.x - Math.sign(dxs || 1) * reach * 0.7, target.y, 8);
    return;
  }
  if (ai.job === 'ride') {
    if (wg.rider || t < wg.lockUntil) { ai.job = null; return; }
    if (goTo(f, wg.x, wg.y, WAGON.MOUNT_RX * 0.5)) { f.mx = 0; f.my = 0; }
    return;
  }
  // errand
  const p = bestProp(w, f, 4000);
  if (!p) { goTo(f, wg.x - DIR[f.faction] * 160, wg.y + ai.yOff, 30); return; }
  ai.propId = p.id;
  if (goTo(f, p.x - DIR[f.faction] * 6, p.y + 4, 14)) { f.mx = 0; f.my = 0; }
}

// ---------------------------------------------------------------- the skill check's two extremes (balance-sim --skill)
// ai.style 'masher': walks straight in and spams light attacks and jump kicks, fires the special the moment it is
// full, mashes out of grabs; never blocks, dodges, techs or spaces.
function masherThink(w, f, ai) {
  const t = w.time;
  f.btn = 0;
  if (f.state === ST.HELD) { press(w, f, 'light'); return; }
  if (f.state === ST.DOWN || f.state === ST.RIDE || w.has(f, 'horse')) return;
  if (t < ai.nextThink) return;
  ai.nextThink = t + 50 + w.rng() * 50; // ~13 presses a second
  const tgt = chooseTarget(w, f, ai);
  if (!tgt) { f.mx = 0; f.my = 0; return; }
  const dxs = tgt.x - f.x;
  const adx = Math.abs(dxs);
  const ady = Math.abs(tgt.y - f.y);
  if (f.state === ST.RECOVER) { press(w, f, 'light'); return; }
  if (!FREE(f.state)) return;
  if (w.canSpecial(f)) { f.facing = Math.sign(dxs) || f.facing; f.mx = 0; f.my = 0; press(w, f, 'special'); return; }
  const reach = lightReach(f.type);
  f.mx = adx > reach * 0.45 ? Math.sign(dxs) : 0;
  f.my = ady > 6 ? clamp((tgt.y - f.y) / 36, -1, 1) : 0;
  if (f.z === 0 && adx > 100 && adx < 210 && ady < 30 && w.rng() < 0.12) press(w, f, 'jump');
  else if (f.z > 0 || (adx < reach * 1.15 && ady < 30)) { f.facing = Math.sign(dxs) || f.facing; press(w, f, 'light'); }
}

// How long (ms) e stays unable to act: a non-cancellable recovery or a stun (what a punish has to fit in).
function openFor(w, e) {
  if (e.state === ST.STUN || e.state === ST.HURT) return e.dur - e.stateT;
  if (e.state === ST.USE) return 400;
  if (e.state !== ST.RECOVER) return 0;
  if (e.atk === AK.SPECIAL) { const sp = SPECIALS[e.type]; return (e.stumble ? sp.whiffRecover || sp.recover : sp.recover) - e.stateT; }
  if (e.atk === AK.LIGHT1 || e.atk === AK.LIGHT2) return 0; // these cancel into the next hit
  const rec = e.atk === AK.LIGHT3 ? ATTACKS.light3.recover : ATTACKS.jumpkick.recover;
  return rec * TYPES[e.type].atk - e.stateT;
}

// Duel sense (heroes), what separates a fighter from a masher: punish an opening you can reach in time (a blocked
// ender, a whiff, a stagger) once you have noticed it, don't walk into a swing, and raise your guard when an enemy
// steps into its range (a well-timed press there is a parry). Every hero bot does it, better bots more reliably and
// sooner; the skill check's 'skilled' style (balance-sim --skill) always, with a good player's reaction time.
// Returns true if it acted this step.
function duelSense(w, f, ai) {
  const tgt = ai.targetId ? w.fighters.get(ai.targetId) : null;
  if (!tgt || !ALIVE(tgt) || untouchable(w, tgt)) return false;
  const expert = ai.style === 'skilled';
  const sk = expert ? 1 : ai.skill;
  const dxs = tgt.x - f.x;
  const adx = Math.abs(dxs);
  const ady = Math.abs(tgt.y - f.y);
  const reach = lightReach(f.type);
  const myWind = ATTACKS.light1.windup * TYPES[f.type].atk * (w.hedged(f) ? STATUS_FX.HEDGED_WINDUP : 1);
  const free = FREE(f.state) || (f.state === ST.BLOCK && w.time >= f.blockstunUntil);
  // one roll per situation (re-rolled whenever the target's state changes), not one per step
  const key = `${tgt.id}:${tgt.state}:${tgt.atk}`;
  if (ai.senseKey !== key) { ai.senseKey = key; ai.senseRoll = w.rng(); }
  const react = expert ? 110 : lerp(330, 120, sk); // ms to notice the opening
  if (free && adx < reach * 0.95 && ady < 24 && tgt.stateT >= react && openFor(w, tgt) > myWind + 30 && ai.senseRoll < (expert ? 1 : 0.3 + 0.7 * sk)) {
    f.btn = 0; ai.blockUntil = 0;
    f.facing = Math.sign(dxs) || f.facing;
    f.mx = 0; f.my = 0;
    press(w, f, 'light');
    return true;
  }
  // guard up while a free (or swinging) enemy stands in its own reach of me and I'm not mid-attack
  const theirReach = lightReach(tgt.type) + 14;
  const threat = (FREE(tgt.state) || tgt.state === ST.WINDUP || tgt.state === ST.STRIKE) && tgt.atk !== AK.SPECIAL && isHero(tgt);
  if ((FREE(f.state) || f.state === ST.BLOCK) && threat && adx < theirReach && ady < 34 && ai.senseRoll < (expert ? 1 : 0.2 + 0.75 * sk)) {
    if (FREE(f.state)) f.facing = Math.sign(dxs) || f.facing;
    ai.blockUntil = Math.max(ai.blockUntil, w.time + 120);
  }
  return false;
}

// ---------------------------------------------------------------- entry point (called by the sim every step)
export function think(w, f) {
  const ai = f.ai;
  const t = w.time;
  if (ai.style === 'masher') { masherThink(w, f, ai); return; }
  const expert = ai.style === 'skilled';
  if (f.state === ST.HELD) { // mash out of a grab
    if (w.rng() < (expert ? 0.5 : 0.03 + 0.07 * ai.skill)) press(w, f, 'light');
    return;
  }
  if (f.state === ST.DOWN) { // tech roll: decided once per knockdown
    if (f.stateT <= 30) ai.tech = expert || w.rng() < 0.55 * ai.skill;
    if (ai.tech && !f.landed && f.z < 28 && f.vz < 0) { f.mx = w.rng() < 0.5 ? -1 : 1; press(w, f, 'dodge'); }
    return;
  }
  if (f.state === ST.RIDE) { f.mx = 0; f.my = 0; f.queued = null; return; }
  if (w.has(f, 'horse')) return;
  if (isHero(f) && duelSense(w, f, ai)) return;
  defend(w, f, ai);
  if (f.btn & BTN.BLOCK) { ai.nextThink = Math.max(ai.nextThink, t + 60); return; }
  if (t < ai.nextThink) return;
  ai.nextThink = t + 90 + (1 - ai.skill) * 150 + w.rng() * 60;
  if (isHero(f)) heroThink(w, f, ai); else runnerThink(w, f, ai);
}

export const ZONES = ZONE_KINDS; // (re-export for tools that inspect bot perception)

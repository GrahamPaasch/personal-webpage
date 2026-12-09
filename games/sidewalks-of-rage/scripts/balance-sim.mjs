#!/usr/bin/env node
// Balance simulator: bot-vs-bot play on the real simulation (src/shared/sim.js), seeded and reproducible, spread over
// worker threads. Three measurements (spec A5, owner items 2 and 4):
//
//   ROUNDS  full 7v7 rounds with bots on both sides (the live game). Faction win rate, route split, round length,
//           per-type stats.                                     --rounds N (PER SEED) --seeds S
//   DUELS   the hero duel matrix: every Fauci hero vs every Rogan hero, 1v1 fights to the first KO between normal
//           (random-skill) bots. A hero's duel score = its average win rate against the enemy field.   --duels N (per pair)
//   SKILL   the skill check: for every hero, a mirror match (same hero both sides) between a SKILLED bot (reacts to
//           every telegraph, punishes blocked enders and whiffs, guards on approach, techs) and a MASHER bot (walks in,
//           spams lights and jump kicks, special the moment it is full, never blocks or dodges).   --skill N (per hero)
//
//   node scripts/balance-sim.mjs                         300 rounds x 4 seeds
//   node scripts/balance-sim.mjs --rounds 1200 --seeds 8 --duels 60 --skill 200 --check     (= npm run test:balance)
//   --no-objectives     curve only (no errands / bandwagon)      --no-underdog   rubber band off (raw strength)
//   --mirror fauci|rogan  both teams field the same ten heroes (should come out 50/50: a symmetry check)
//   --workers N         threads (default: min(8, cores - 2))     --json          machine-readable result on stdout
//   --check             exit 1 unless every gate below passes
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { World } from '../src/shared/sim.js';
import { seeded } from '../src/shared/rng.js';
import { SIM, ERRANDS, STAGE } from '../src/shared/tuning.js';
import { TYPES, HEROES, RUNNERS } from '../src/shared/roster.js';

const STEP = SIM.STEP_MS;
const MID = STAGE.WIDTH / 2;
const MAX_ROUND_MS = 15 * 60 * 1000; // a round that hasn't ended by then counts as a stall
const MAX_FIGHT_MS = 90 * 1000;      // a duel with no KO by then is a draw

// Gates for --check (spec A5 + the lead's skill check).
export const GATES = {
  faction: [47, 53],      // Fauci win % over all rounds
  routeMax: 60,           // no route above this share of wins...
  routeMin: 8,            // ...and every route a live strategy
  roundSec: [90, 180],    // average round length (sim seconds)
  stallMax: 0.01,
  duel: [35, 65],         // every hero's duel score vs the enemy field
  skill: 70,              // the skilled bot's win % vs the masher, for every hero
  // both D11 specials pull their weight (see d11Check): used at least half as often as the median hero's special,
  // the cloud catches someone, the charge lands often but stays counterable, and neither hero's win share strays
  // from its faction's hero average (no dead weight, no must-pick)
  d11: { usedMin: 0.5, hedgedPerCloud: 1, chargeHit: [35, 80], winShareVsFaction: 4 }
};

// ------------------------------------------------------------------ jobs (run inside workers)
function runRounds({ rounds, seed, objectives = true, underdog = true, mirror = null }) {
  // mirror = 'fauci' | 'rogan': both teams field that side's ten heroes (a symmetry check of the sim and the bots)
  const lineup = mirror ? { fauci: [...HEROES[mirror], ...RUNNERS.fauci], rogan: [...HEROES[mirror], ...RUNNERS.rogan] } : null;
  const w = new World({ rng: seeded(seed), objectives, underdog, lineup });
  const zero = () => ({ curve: 0, errands: 0, wagon: 0 });
  const out = { wins: { fauci: 0, rogan: 0 }, routes: zero(), byRoute: { fauci: zero(), rogan: zero() }, ms: 0, stalls: 0, rounds: 0, lengths: [], prog: zero() };
  let roundMs = 0;
  while (out.rounds < rounds) {
    const ev = w.step(STEP);
    roundMs += STEP;
    for (const e of ev) {
      if (e.type !== 'ROUND_END') continue;
      out.wins[e.winner] += 1;
      out.routes[e.route] += 1;
      out.byRoute[e.winner][e.route] += 1;
      out.ms += roundMs;
      out.lengths.push(roundMs / 1000);
      out.rounds += 1;
      roundMs = 0;
      // how far the routes had got when the round ended (0..1), to see the three on one timescale
      const L = w.lastRound;
      out.prog.curve += Math.abs(L.curve - 50) / 50;
      out.prog.errands += Math.max(L.errands.fauci, L.errands.rogan) / ERRANDS.GOAL;
      out.prog.wagon += Math.abs(L.wagonX - MID) / (STAGE.BASE_X.rogan - MID);
    }
    if (roundMs > MAX_ROUND_MS) { // stalled: count it (no winner) and force a fresh round so the run terminates
      out.stalls += 1;
      out.rounds += 1;
      out.ms += roundMs;
      roundMs = 0;
      const { fauci, rogan } = w.score;
      w.endRound('fauci', 'curve');
      w.score.fauci = fauci; w.score.rogan = rogan; w.routeWins.curve -= 1;
      w.events = w.events.filter((e) => e.type !== 'ROUND_END'); // not a win for anyone
    }
  }
  out.types = w.stats.types;
  out.curve = w.stats.curve || {};
  return out;
}

// One 1v1 fight to the first KO. a fights on Fauci's side, b on Rogan's (a mirror match may put a hero on the other
// team: the sim only cares about the fighter's faction). sa / sb override the bots' brains ({style, skill}).
// Returns 'a', 'b' or 'draw'.
function fight({ a, b, seed, sa = null, sb = null }) {
  const w = new World({ rng: seeded(seed), bots: false, objectives: false, underdog: false });
  const A = w.makeFighter({ faction: 'fauci', type: a, human: false, slot: 'hero' });
  const B = w.makeFighter({ faction: 'rogan', type: b, human: false, slot: 'hero' });
  const y = STAGE.FLOOR_TOP + 40 + w.rng() * 90;
  Object.assign(A, { x: MID - 200, y: y + w.rand(-12, 12), facing: 1, invulnUntil: 0, spawnUntil: 0 });
  Object.assign(B, { x: MID + 200, y: y + w.rand(-12, 12), facing: -1, invulnUntil: 0, spawnUntil: 0 });
  if (sa) Object.assign(A.ai, sa);
  if (sb) Object.assign(B.ai, sb);
  for (let t = 0; t < MAX_FIGHT_MS; t += STEP) {
    let ka = false; let kb = false;
    for (const e of w.step(STEP)) if (e.type === 'KO') { if (e.v === A.id) ka = true; if (e.v === B.id) kb = true; }
    if (ka || kb) return ka && kb ? 'draw' : ka ? 'b' : 'a';
  }
  return 'draw';
}

function runDuels({ a, b, n, seed }) {
  const r = { a: 0, b: 0, draw: 0 };
  for (let i = 0; i < n; i += 1) r[fight({ a, b, seed: seed + i * 7919 })] += 1;
  return r;
}

const SKILLED = { style: 'skilled', skill: 1 };
const MASHER = { style: 'masher', skill: 0 };
function runSkill({ type, n, seed }) {
  const r = { skilled: 0, masher: 0, draw: 0 };
  for (let i = 0; i < n; i += 1) {
    const skilledA = i % 2 === 0; // alternate sides
    const out = fight({ a: type, b: type, seed: seed + i * 104729, sa: skilledA ? SKILLED : MASHER, sb: skilledA ? MASHER : SKILLED });
    if (out === 'draw') r.draw += 1; else r[(out === 'a') === skilledA ? 'skilled' : 'masher'] += 1;
  }
  return r;
}

const JOBS = { rounds: runRounds, duels: runDuels, skill: runSkill };
if (!isMainThread) {
  parentPort.on('message', (job) => parentPort.postMessage({ id: job.id, result: JOBS[job.kind](job) }));
}

// ------------------------------------------------------------------ main thread
async function runAll(jobs, workers) {
  const results = new Array(jobs.length);
  if (!jobs.length) return results;
  const n = Math.max(1, Math.min(workers, jobs.length));
  let next = 0;
  await Promise.all(Array.from({ length: n }, () => new Promise((done, fail) => {
    const wk = new Worker(new URL(import.meta.url));
    const feed = () => {
      if (next >= jobs.length) { wk.terminate().then(() => done()); return; }
      const id = next++;
      wk.postMessage({ ...jobs[id], id });
    };
    wk.on('message', (m) => { results[m.id] = m.result; feed(); });
    wk.on('error', fail);
    feed();
  })));
  return results;
}

const pct = (x) => `${(100 * x).toFixed(1)}%`;
const median = (xs) => { const s = [...xs].sort((p, q) => p - q); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const quant = (xs, q) => { const s = [...xs].sort((p, q2) => p - q2); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };

function mergeRounds(parts) {
  const zero = () => ({ curve: 0, errands: 0, wagon: 0 });
  const t = { wins: { fauci: 0, rogan: 0 }, routes: zero(), byRoute: { fauci: zero(), rogan: zero() }, ms: 0, stalls: 0, rounds: 0, lengths: [], prog: zero(), types: {} };
  for (const r of parts) {
    for (const k of ['fauci', 'rogan']) { t.wins[k] += r.wins[k]; for (const q of Object.keys(t.routes)) t.byRoute[k][q] += r.byRoute[k][q]; }
    for (const q of Object.keys(t.routes)) { t.routes[q] += r.routes[q]; t.prog[q] += r.prog[q]; }
    t.ms += r.ms; t.stalls += r.stalls; t.rounds += r.rounds; t.lengths.push(...r.lengths);
    for (const [fac, c] of Object.entries(r.curve || {})) { const d = ((t.curve ||= {})[fac] ||= {}); for (const [k, v] of Object.entries(c)) d[k] = (d[k] || 0) + v; }
    for (const [ty, s] of Object.entries(r.types)) { const d = (t.types[ty] ||= {}); for (const [k, v] of Object.entries(s)) d[k] = (d[k] || 0) + v; }
  }
  return t;
}

// Per-type table rows from the merged stats.
function typeRows(types) {
  return Object.entries(types).filter(([t]) => TYPES[t]).map(([t, s]) => ({
    t, fac: TYPES[t].faction, role: TYPES[t].role, lives: s.lives, kd: s.deaths ? s.kos / s.deaths : s.kos,
    dmgLife: s.dmg / (s.lives || 1), takenLife: s.taken / (s.lives || 1), sp: s.specials / (s.lives || 1),
    spHit: s.specials ? s.specialHits / s.specials : 0, err: s.errands / (s.lives || 1), ride: s.rideMs / 1000 / (s.lives || 1),
    parry: s.parries / (s.lives || 1), unseat: (s.unseats || 0) / (s.lives || 1), winShare: (s.wonMs + s.lostMs) ? s.wonMs / (s.wonMs + s.lostMs) : 0, raw: s
  })).sort((p, q) => (p.fac + p.role).localeCompare(q.fac + q.role) || q.winShare - p.winShare);
}

// "Both D11 specials pull their weight": used about as often as a typical special, landing about as often (Hank:
// enemies hedged per cloud; Rodgers: charges that hit), and a fair share of the wins while on the field.
function d11Check(rows) {
  const heroes = rows.filter((r) => r.role === 'hero');
  const medSp = median(heroes.map((r) => r.sp));
  const out = {};
  for (const k of ['hank', 'rodgers']) {
    const r = heroes.find((x) => x.t === k);
    if (!r) continue;
    const s = r.raw;
    const mates = heroes.filter((x) => x.fac === r.fac);
    const facShare = (100 * mates.reduce((a, x) => a + x.winShare, 0)) / (mates.length || 1);
    out[k] = {
      spPerLife: +r.sp.toFixed(2), medianSpPerLife: +medSp.toFixed(2), winShare: +(100 * r.winShare).toFixed(1), factionHeroWinShare: +facShare.toFixed(1),
      ...(k === 'hank' ? { hedgedPerCloud: +(s.specials ? s.hedges / s.specials : 0).toFixed(2) } : {
        hitPct: +(s.specials ? (100 * s.chargeHits) / s.specials : 0).toFixed(1), blockedPct: +(s.specials ? (100 * s.chargeBlocked) / s.specials : 0).toFixed(1),
        whiffPct: +(s.specials ? (100 * s.chargeWhiffs) / s.specials : 0).toFixed(1), debunksPer100: +(s.specials ? (100 * s.debunks) / s.specials : 0).toFixed(1)
      })
    };
  }
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const flag = (n) => args.includes(`--${n}`);
  const num = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? Number(args[i + 1]) : d; };
  const ROUNDS = num('rounds', 300);
  const SEEDS = num('seeds', 4);
  const DUELS = num('duels', 0);
  const SKILL = num('skill', 0);
  const WORKERS = num('workers', Math.max(1, Math.min(8, cpus().length - 2)));
  const objectives = !flag('no-objectives');
  const underdog = !flag('no-underdog');
  const mi = args.indexOf('--mirror');
  const mirror = mi >= 0 ? args[mi + 1] : null;
  const t0 = Date.now();

  const jobs = [];
  if (ROUNDS > 0) for (let s = 1; s <= SEEDS; s += 1) jobs.push({ kind: 'rounds', rounds: ROUNDS, seed: s * 7919, objectives, underdog, mirror, tag: s });
  const pairs = [];
  if (DUELS > 0) { let seed = 1000; for (const a of HEROES.fauci) for (const b of HEROES.rogan) { pairs.push([a, b]); jobs.push({ kind: 'duels', a, b, n: DUELS, seed: (seed += 1) * 31 }); } }
  const heroes = [...HEROES.fauci, ...HEROES.rogan];
  if (SKILL > 0) heroes.forEach((type, i) => jobs.push({ kind: 'skill', type, n: SKILL, seed: 50000 + i * 977 }));
  // longest first keeps the threads busy to the end
  const order = jobs.map((j, i) => i).sort((p, q) => (jobs[p].kind === 'rounds' ? 0 : 1) - (jobs[q].kind === 'rounds' ? 0 : 1));
  const res = await runAll(order.map((i) => jobs[i]), WORKERS);
  const byJob = new Array(jobs.length);
  order.forEach((ji, k) => { byJob[ji] = res[k]; });

  const result = { args: { rounds: ROUNDS, seeds: SEEDS, duels: DUELS, skill: SKILL, objectives, underdog } };
  const fails = [];
  // ---- rounds
  const roundParts = jobs.map((j, i) => (j.kind === 'rounds' ? byJob[i] : null)).filter(Boolean);
  if (roundParts.length) {
    const tot = mergeRounds(roundParts);
    const decided = tot.wins.fauci + tot.wins.rogan || 1;
    const fauciPct = (100 * tot.wins.fauci) / decided;
    const perSeed = roundParts.map((r) => +((100 * r.wins.fauci) / (r.wins.fauci + r.wins.rogan || 1)).toFixed(1));
    const rows = typeRows(tot.types);
    Object.assign(result, {
      rounds: tot.rounds, decided, fauciPct: +fauciPct.toFixed(2), perSeed, wins: tot.wins, routes: tot.routes, byRoute: tot.byRoute,
      routePct: Object.fromEntries(Object.entries(tot.routes).map(([r, n]) => [r, +((100 * n) / decided).toFixed(1)])),
      avgRoundSec: +(tot.ms / 1000 / (tot.rounds || 1)).toFixed(1),
      roundSec: { p10: +quant(tot.lengths, 0.1).toFixed(0), median: +median(tot.lengths).toFixed(0), p90: +quant(tot.lengths, 0.9).toFixed(0) },
      prog: Object.fromEntries(Object.entries(tot.prog).map(([r, v]) => [r, +((100 * v) / (tot.rounds || 1)).toFixed(1)])),
      stalls: tot.stalls, d11: d11Check(rows),
      // curve points per round each side pushed, by source
      curveBy: Object.fromEntries(Object.entries(tot.curve || {}).map(([fac, c]) => [fac, Object.fromEntries(Object.entries(c).map(([k, v]) => [k, +(v / (tot.rounds || 1)).toFixed(1)]))])),
      types: Object.fromEntries(rows.map((r) => [r.t, { fac: r.fac, role: r.role, lives: r.lives, kd: +r.kd.toFixed(2), dmgLife: +r.dmgLife.toFixed(1), takenLife: +r.takenLife.toFixed(1), spLife: +r.sp.toFixed(2), spHit: +r.spHit.toFixed(2), errands: +r.err.toFixed(2), ride: +r.ride.toFixed(1), parries: +r.parry.toFixed(2), unseats: +r.unseat.toFixed(3), winShare: +(100 * r.winShare).toFixed(1) }]))
    });
    if (fauciPct < GATES.faction[0] || fauciPct > GATES.faction[1]) fails.push(`faction win rate ${fauciPct.toFixed(1)}% outside ${GATES.faction.join('-')}%`);
    if (objectives) {
      for (const [r, share] of Object.entries(result.routePct)) {
        if (share > GATES.routeMax) fails.push(`route ${r} wins ${share}% of rounds (max ${GATES.routeMax}%)`);
        if (share < GATES.routeMin) fails.push(`route ${r} wins only ${share}% of rounds (min ${GATES.routeMin}%)`);
      }
      if (result.avgRoundSec < GATES.roundSec[0] || result.avgRoundSec > GATES.roundSec[1]) fails.push(`average round ${result.avgRoundSec}s outside ${GATES.roundSec.join('-')}s`);
      const G = GATES.d11;
      for (const [k, d] of Object.entries(result.d11)) {
        if (d.spPerLife < G.usedMin * d.medianSpPerLife) fails.push(`D11 ${k}: special used ${d.spPerLife}/life, under ${G.usedMin}x the median hero's (${d.medianSpPerLife})`);
        if (Math.abs(d.winShare - d.factionHeroWinShare) > G.winShareVsFaction) fails.push(`D11 ${k}: win share ${d.winShare}% is more than ${G.winShareVsFaction} points from the ${TYPES[k].faction} hero average (${d.factionHeroWinShare}%)`);
        if (k === 'hank' && d.hedgedPerCloud < G.hedgedPerCloud) fails.push(`D11 hank: only ${d.hedgedPerCloud} enemies hedged per cloud (min ${G.hedgedPerCloud})`);
        if (k === 'rodgers' && (d.hitPct < G.chargeHit[0] || d.hitPct > G.chargeHit[1])) fails.push(`D11 rodgers: charge hits ${d.hitPct}% of the time, outside ${G.chargeHit.join('-')}%`);
      }
    }
    if (tot.stalls / (tot.rounds || 1) > GATES.stallMax) fails.push(`${tot.stalls} stalled rounds`);
  }
  // ---- duels
  if (pairs.length) {
    const res2 = {};
    jobs.forEach((j, i) => { if (j.kind === 'duels') res2[`${j.a}:${j.b}`] = byJob[i]; });
    const rate = (r) => (r.a + r.draw / 2) / (r.a + r.b + r.draw || 1); // Fauci side's score, draws count half
    const score = {};
    for (const a of HEROES.fauci) score[a] = HEROES.rogan.reduce((s, b) => s + rate(res2[`${a}:${b}`]), 0) / HEROES.rogan.length;
    for (const b of HEROES.rogan) score[b] = HEROES.fauci.reduce((s, a) => s + 1 - rate(res2[`${a}:${b}`]), 0) / HEROES.fauci.length;
    const draws = Object.values(res2).reduce((s, r) => s + r.draw, 0);
    result.duel = { perPair: DUELS, score: Object.fromEntries(Object.entries(score).map(([k, v]) => [k, +(100 * v).toFixed(1)])), draws, matrix: Object.fromEntries(Object.entries(res2).map(([k, r]) => [k, +(100 * rate(r)).toFixed(0)])) };
    for (const [k, v] of Object.entries(result.duel.score)) if (v < GATES.duel[0] || v > GATES.duel[1]) fails.push(`duel score of ${k} = ${v}% outside ${GATES.duel.join('-')}%`);
  }
  // ---- skill check
  if (SKILL > 0) {
    result.skill = { perHero: SKILL, heroes: {} };
    jobs.forEach((j, i) => {
      if (j.kind !== 'skill') return;
      const r = byJob[i];
      const p = (100 * (r.skilled + r.draw / 2)) / (r.skilled + r.masher + r.draw || 1);
      result.skill.heroes[j.type] = { skilledPct: +p.toFixed(1), ...r };
      if (p < GATES.skill) fails.push(`skill check: ${j.type} skilled bot wins only ${p.toFixed(1)}% vs the masher (min ${GATES.skill}%)`);
    });
  }
  result.fails = fails;
  result.wallMs = Date.now() - t0;

  if (flag('json')) console.log(JSON.stringify(result));
  else report(result);
  if (flag('check') && fails.length) process.exit(1);
}

function report(R) {
  if (R.rounds) {
    console.log(`\nROUNDS ${R.rounds} (${R.args.seeds} seeds x ${R.args.rounds}), ${R.avgRoundSec}s avg round (p10 ${R.roundSec.p10} / median ${R.roundSec.median} / p90 ${R.roundSec.p90}), ${R.stalls} stalls`);
    console.log(`FACTION  fauci ${R.fauciPct.toFixed(1)}%  rogan ${(100 - R.fauciPct).toFixed(1)}%   per seed (fauci %): ${R.perSeed.join(' / ')}`);
    console.log(`ROUTES   ${Object.entries(R.routePct).map(([r, v]) => `${r} ${v}%`).join('   ')}`);
    console.log(`  fauci by route: ${JSON.stringify(R.byRoute.fauci)}   rogan by route: ${JSON.stringify(R.byRoute.rogan)}`);
    console.log(`  avg progress of each route when the round ended: ${Object.entries(R.prog).map(([r, v]) => `${r} ${v}%`).join('   ')}`);
    for (const [fac, c] of Object.entries(R.curveBy || {})) console.log(`  curve points pushed per round by ${fac}: ${Object.entries(c).map(([k, v]) => `${k} ${v}`).join('  ')}  (total ${Object.values(c).reduce((x, y) => x + y, 0).toFixed(1)})`);
    console.log('\ntype         fac   role   lives   K/D  dmg/life taken/life sp/life sp-hit errands ride(s) parries unseats win-share');
    for (const [t, r] of Object.entries(R.types)) console.log(`${t.padEnd(12)} ${r.fac.padEnd(5)} ${r.role.padEnd(6)} ${String(r.lives).padStart(5)} ${r.kd.toFixed(2).padStart(5)} ${r.dmgLife.toFixed(1).padStart(8)} ${r.takenLife.toFixed(1).padStart(9)} ${r.spLife.toFixed(2).padStart(7)} ${r.spHit.toFixed(2).padStart(6)} ${r.errands.toFixed(2).padStart(7)} ${r.ride.toFixed(1).padStart(7)} ${r.parries.toFixed(2).padStart(7)} ${r.unseats.toFixed(3).padStart(7)} ${r.winShare.toFixed(1).padStart(8)}%`);
    for (const [k, d] of Object.entries(R.d11)) console.log(`D11 ${k}: ${Object.entries(d).map(([q, v]) => `${q} ${v}`).join(', ')}`);
  }
  if (R.duel) {
    console.log(`\nDUELS (${R.duel.perPair} first-KO fights per pair, ${R.duel.draws} draws): hero duel score = average win % vs every enemy hero`);
    for (const fac of ['fauci', 'rogan']) console.log(`  ${fac}: ${HEROES[fac].map((h) => `${h} ${R.duel.score[h].toFixed(0)}`).join('  ')}`);
  }
  if (R.skill) {
    console.log(`\nSKILL CHECK (${R.skill.perHero} mirror fights per hero): skilled bot win % vs the masher`);
    for (const fac of ['fauci', 'rogan']) console.log(`  ${fac}: ${HEROES[fac].map((h) => `${h} ${R.skill.heroes[h].skilledPct.toFixed(0)}`).join('  ')}`);
  }
  console.log(`\n(${(R.wallMs / 1000).toFixed(1)} s wall)`);
  console.log(R.fails.length ? `GATES FAILED:\n  - ${R.fails.join('\n  - ')}` : 'GATES OK');
}

if (isMainThread) main().catch((e) => { console.error(e); process.exit(1); });

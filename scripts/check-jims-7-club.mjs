// Check the /juggling/jims-7-club animation and notation.
// Run: node scripts/check-jims-7-club.mjs   (exits nonzero on any mismatch)
// Independent of sim.js where it matters: hands are re-derived from the Jim's rule, the landing
// schedule is recomputed from the strings, and the Juggling Lab string is re-checked with JL's rules.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SPEC = {
  A: { hands: 'RRLLL', values: [3, 3, 4, 3, 4], crossesPasses: true, selfCrosses: [null, null, false, null, true] },
  B: { hands: 'RRRLL', values: [4, 4, 3, 4, 3], crossesPasses: false, selfCrosses: [null, null, true, null, true] },
};
const COUNT = 'ppsps';
const ctx = {};
vm.runInNewContext(readFileSync(new URL('../public/juggling/jims-7-club/sim.js', import.meta.url), 'utf8'), ctx);
const S = ctx.Jims7;
const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); else console.log('ok  ', msg); };
const other = (j) => (j === 'A' ? 'B' : 'A');
const opp = (h) => (h === 'R' ? 'L' : 'R');
const m5 = (t) => ((t % 5) + 5) % 5;

ok(S.problems.length === 0, 'sim reports no problems ' + JSON.stringify(S.problems));
ok(S.NCLUBS === 7, `7 clubs (got ${S.NCLUBS})`);
for (const j of ['A', 'B']) {
  const want = [...SPEC[j].hands].map((h, i) => h + COUNT[i]).join('');
  ok(S.partString(j) === want, `${j}'s simulated throws == ${want}`);
  ok(S.VALUES[j].join('') === SPEC[j].values.join(''), `${j}'s values == ${SPEC[j].values.join(' ')}`);
}

// 1. local siteswap: every (juggler, beat) receives exactly one club, 35 beats of airtime per 5 = 7 clubs
{
  const land = { A: new Set(), B: new Set() };
  let clash = 0;
  for (const j of ['A', 'B']) SPEC[j].values.forEach((v, t) => {
    const rj = COUNT[t] === 'p' ? other(j) : j, x = m5(t + v);
    if (land[rj].has(x)) clash++; land[rj].add(x);
  });
  const sum = [...SPEC.A.values, ...SPEC.B.values].reduce((a, b) => a + b, 0);
  ok(clash === 0 && land.A.size === 5 && land.B.size === 5 && sum === 35, 'local siteswaps 3p3p43p4 | 4p4p34p3: landing is a bijection, sum 35 over 5 beats = 7 clubs');
}

// 2. the Jim's rule fixes the hands: solve hand(j, t) from the throw directions alone (XOR constraints
//    over a 10-beat window), with no hand sequence given, and confirm the page's sequence is a solution
//    and the only one up to swapping left and right.
{
  const P = 10, idx = (j, t) => (j === 'A' ? 0 : P) + (((t % P) + P) % P);
  const par = [...Array(2 * P).keys()], px = Array(2 * P).fill(0);
  const find = (x) => { if (par[x] === x) return [x, 0]; const [r, p] = find(par[x]); par[x] = r; px[x] ^= p; return [r, px[x]]; };
  let consistent = true;
  for (const j of ['A', 'B']) for (let t = 0; t < P; t++) {
    const i = t % 5, v = SPEC[j].values[i], pass = COUNT[i] === 'p', rj = pass ? other(j) : j;
    const flip = pass ? (SPEC[j].crossesPasses ? 0 : 1) : (SPEC[j].selfCrosses[i] ? 1 : 0);
    const [ra, pa] = find(idx(j, t)), [rb, pb] = find(idx(rj, t + v - 2));
    if (ra === rb) { if ((pa ^ pb) !== flip) consistent = false; } else { par[ra] = rb; px[ra] = pa ^ pb ^ flip; }
  }
  const roots = new Set([...Array(2 * P).keys()].map((x) => find(x)[0]));
  const page = [...(SPEC.A.hands + SPEC.A.hands), ...(SPEC.B.hands + SPEC.B.hands)];
  // one component: every hand is the root's hand flipped by its parity, so the only other solution is the mirror
  const fits = [...Array(2 * P).keys()].every((x) => { const [r, p] = find(x); return (page[x] !== page[r]) === (p === 1); });
  ok(consistent && roots.size === 1 && fits, 'hands forced by the Jim\'s rule: A = RRLLL, B = RRRLL, unique up to a left/right mirror');
}

// 3. landing schedule straight from the strings: a club thrown on beat n with value v is aimed at the
//    hand the throw's direction says, and that hand is the one throwing on beat n+v-2
{
  const hand = (j, t) => SPEC[j].hands[m5(t)];
  let bad = 0;
  for (const th of S.throws) {
    const i = th.t, v = SPEC[th.j].values[i], pass = COUNT[i] === 'p', h = hand(th.j, i);
    const rj = pass ? other(th.j) : th.j;
    const rh = pass ? (SPEC[th.j].crossesPasses ? h : opp(h)) : (SPEC[th.j].selfCrosses[i] ? opp(h) : h);
    if (th.rj !== rj || th.rh !== rh || hand(rj, i + v - 2) !== rh) bad++;
    let next = i + v - 1; while (hand(rj, next) !== rh) next++;
    if (th.L !== next) bad++;
  }
  ok(bad === 0, `every club lands in the hand that throws v-2 beats later and is re-thrown at that hand's next throw (${bad} mismatches)`);
}
ok(S.throws.filter((t) => t.pass && t.j === 'A').every((t) => t.kind === 'cross'), "every one of A's passes is crossed (R to B's R, L to B's L)");
ok(S.throws.filter((t) => t.pass && t.j === 'B').every((t) => t.kind === 'straight'), "every one of B's passes is straight (R to A's L, L to A's R)");
ok(S.throws.filter((t) => t.v === 3).every((t) => t.pass || t.kind === 'self'), 'every single self crosses');
ok(S.throws.every((t) => Math.abs(t.AIR - (t.v - 2 + 0.85)) < 1e-9 && t.spins === t.v - 2), 'singles fly 1.85 beats with 1 spin, doubles 2.85 beats with 2 spins');
ok(JSON.stringify(S.hurries('A')) === '[0,2,3]' && JSON.stringify(S.hurries('B')) === '[0,1,3]', 'hurries: A on beats 1-2, 3-4, 4-5; B on beats 1-2, 2-3, 4-5');
{
  const gaps = S.throws.map((t) => t.L - t.t);
  ok(gaps.reduce((a, b) => a + b, 0) / gaps.length === 3.5, "average beats between a club's throws = 3.5 (7 clubs / 2 jugglers)");
}

// 4. animation: always 7 distinct clubs, never more than one in a hand
{
  let bad = 0;
  for (let T = 0; T < 4 * S.PERIOD * S.superCycles; T += 0.05) {
    const cs = S.clubsAt(T);
    if (cs.length !== 7 || new Set(cs.map((c) => c.id)).size !== 7) bad++;
    const held = {};
    for (const c of cs) if (!c.flying) { const k = c.th.rj + c.th.rh; held[k] = (held[k] || 0) + 1; }
    if (Object.values(held).some((n) => n > 1)) bad++;
  }
  ok(bad === 0, `7 distinct clubs on screen and <=1 per hand at every sampled moment (${bad} bad samples)`);
}

// 5. Juggling Lab string, checked with Juggling Lab's own sync rules: (left,right) pairs, "!" = one beat,
//    odd values go to the other hand unless x, even values to the same hand unless x, p = to the partner.
//    Every (juggler, hand, beat) must receive exactly one club. (Also confirmed in Juggling Lab 1.7.8.)
const jlCheck = (str) => {
  const ev = [], per = [];
  str.slice(1, -1).split('|').forEach((p, ji) => {
    const pairs = [...p.matchAll(/\(([^,]+),([^)]+)\)!/g)]; per.push(pairs.length);
    pairs.forEach((m, b) => [m[1], m[2]].forEach((c, hi) => {
      const mm = c.match(/^(\d)(x?)(p?)$/); const w = +mm[1];
      let dh = w % 2 ? 1 - hi : hi; if (mm[2]) dh = 1 - dh;
      ev.push({ j: ji, h: hi, b, w, dj: mm[3] ? 1 - ji : ji, dh, code: c });
    }));
  });
  const L = per[0], inc = new Map(); let total = 0;
  for (const e of ev) { const k = `${e.dj},${e.dh},${(e.b + e.w) % L}`; inc.set(k, (inc.get(k) || 0) + 1); total += e.w; }
  const bad = [0, 1].flatMap((j) => [0, 1].flatMap((h) => [...Array(L).keys()].filter((b) => inc.get(`${j},${h},${b}`) !== 1)));
  return { L, clubs: total / L, bad: bad.length, ev };
};
{
  const r = jlCheck(S.JL);
  ok(r.L === 5 && r.clubs === 7 && r.bad === 0, `Juggling Lab string valid: period ${r.L}, ${r.clubs} clubs, ${r.bad} bad landings`);
  // and it spells the same pattern: the throwing hand each beat, pass/self, value = local value - 1
  const spelled = { A: '', B: '' };
  let vals = 0;
  for (const e of r.ev) if (e.code !== '1x') {
    const j = e.j ? 'B' : 'A';
    spelled[j] += (e.h ? 'R' : 'L') + (e.dj !== e.j ? 'p' : 's');
    if (e.w !== SPEC[j].values[e.b] - 1) vals++;
  }
  ok(spelled.A === S.PARTS_STR.A && spelled.B === S.PARTS_STR.B && vals === 0, 'Juggling Lab string spells both parts (hands, passes, selves) with values = local - 1');
}

if (fails.length) { console.error('\nFAIL:\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('\nall checks passed');

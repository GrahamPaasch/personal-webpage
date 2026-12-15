// Check the /juggling/jims-8-club animation against Drew Young's email (2025-07-20).
// Run: node scripts/check-jims-8-club.mjs   (exits nonzero on any mismatch)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const EMAIL = {
  straight: 'RpRpRsLpLsLpRpRsLpLsLpRpRsRpLsLpRpLsRpRsLpLpLsRpRsRpLpLsRpRsRpLpLsLpRsRpLpRsLpLs',
  crossing: 'RpLpLsLpRsRpLpRsLpLsRpRpRsLpLsLpRpRsLpLsLpRpRsRpLsLpRpLsRpRsLpLpLsRpRsRpLpLsRpRs',
  lines: ['RRRLL', 'LRRLL', 'LRRRL', 'LRLRR', 'LLLRR', 'RLLRR', 'RLLLR', 'RLRLL'],
};
const ctx = {};
vm.runInNewContext(readFileSync(new URL('../public/juggling/jims-8-club/sim.js', import.meta.url), 'utf8'), ctx);
const S = ctx.Jims8;
const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); else console.log('ok  ', msg); };

ok(S.partString('G') === EMAIL.straight, "Graham's simulated throws == email Straight string");
ok(S.partString('N') === EMAIL.crossing, "Nick's simulated throws == email Crossing string");
ok(S.problems.length === 0, 'sim reports no problems ' + JSON.stringify(S.problems));
ok(S.NCLUBS === 8, `8 clubs (got ${S.NCLUBS})`);
// hand sequence table: Graham's line k is the k-th set of 5 of the Straight string
const gHands = S.partString('G').replace(/[ps]/g, '');
ok(EMAIL.lines.every((l, k) => gHands.slice(5 * k, 5 * k + 5) === l), 'email lines 1-8 == Straight string in sets of 5');
// Nick follows the same 8 lines, two lines behind Graham
const nHands = S.partString('N').replace(/[ps]/g, '');
ok(EMAIL.lines.every((_, k) => nHands.slice(5 * k, 5 * k + 5) === EMAIL.lines[(k + 6) % 8]), 'Crossing string == same lines started at line 7');
ok([0, 5, 10, 35].every((b) => S.lineOf('G', b) - 1 === ((S.lineOf('N', b) + 1) % 8)), 'page shows Nick two lines behind Graham');
// counting: pass pass self pass self
ok(['G', 'N'].every((j) => S.partString(j).replace(/[RL]/g, '') === 'ppsps'.repeat(8)), 'both parts are pass-pass-self-pass-self x 8');
// throw kinds: all selves cross; Graham's passes all straight, Nick's all crossed
ok(S.throws.filter((t) => !t.pass).every((t) => t.rh !== t.h), 'every self crosses (R->L / L->R): a "3"');
ok(S.throws.filter((t) => t.pass && t.j === 'G').every((t) => t.kind === 'straight'), "every Graham pass is straight (R->Nick's L, L->Nick's R)");
ok(S.throws.filter((t) => t.pass && t.j === 'N').every((t) => t.kind === 'cross'), "every Nick pass is crossed (R->Graham's R, L->Graham's L)");
// every throw is a double: airtime of a siteswap 4 (about 3 beats less a short dwell), two spins
ok(S.AIR > 2.5 && S.AIR < 3 && S.SPINS === 2, `every throw flies as a double (airtime ${S.AIR} beats, ${S.SPINS} spins)`);
const h4 = (9.81 * Math.pow(S.AIR / S.BEATS_PER_SECOND, 2)) / 8;
const rise = (t) => { const a = S.flight(t, 0, t.t).pos[1], b = S.flight(t, 0, t.t + S.AIR * 0.999).pos[1], m = S.flight(t, 0, t.t + S.AIR / 2).pos[1]; return m - (a + b) / 2; };
ok(S.throws.every((t) => Math.abs(rise(t) - h4) < 0.01), `every throw rises ~${h4.toFixed(2)} m above its hand-to-hand line (double height)`);
// landing schedule, beat by beat, straight from the email strings (not from the sim's own parse)
const emailHand = (j, beat) => (j === 'G' ? EMAIL.straight : EMAIL.crossing)[2 * (((beat % 40) + 40) % 40)];
const emailKind = (j, beat) => (j === 'G' ? EMAIL.straight : EMAIL.crossing)[2 * (((beat % 40) + 40) % 40) + 1];
let sched = 0;
for (const t of S.throws) {
  const rj = emailKind(t.j, t.t) === 'p' ? (t.j === 'G' ? 'N' : 'G') : t.j;
  if (t.rj !== rj || t.rh !== emailHand(rj, t.t + 2)) sched++;           // lands in the hand due to throw at n+2
  const catchT = t.t + S.AIR;
  let next = t.t + 3; while (emailHand(rj, next) !== t.rh) next++;
  if (!(catchT > t.t + 2 && catchT <= next) || t.L !== next) sched++;   // caught after that throw, re-thrown at that hand's next throw
}
ok(sched === 0, `landing schedule: every club lands in the hand due to throw 2 beats later, before its next throw (${sched} mismatches)`);
const gaps = S.throws.map((t) => t.L - t.t);
ok(gaps.reduce((a, b) => a + b, 0) / gaps.length === 4, 'average beats between a club\'s throws = 4 (8 clubs / 2 jugglers)');
// note: Drew's hands have hurries, so "each hand throws every other beat" cannot hold for this pattern
const hurries = (str) => [...Array(40).keys()].filter((i) => str[2 * i] === str[2 * ((i + 1) % 40)]).length;
console.log(`info hurries per 40 beats: Graham ${hurries(EMAIL.straight)}, Nick ${hurries(EMAIL.crossing)}; club gaps ${JSON.stringify(gaps.reduce((m, g) => ((m[g] = (m[g] || 0) + 1), m), {}))}`);
// animation: always 8 clubs, every hand holds at most one, catches happen after the hand's own throw
let bad = 0;
for (let T = 0; T < 3 * S.PERIOD * S.superCycles; T += 0.05) {
  const cs = S.clubsAt(T);
  if (cs.length !== 8 || new Set(cs.map((c) => c.id)).size !== 8) bad++;
  const held = {};
  for (const c of cs) if (!c.flying) { const k = c.th.rj + c.th.rh; held[k] = (held[k] || 0) + 1; }
  if (Object.values(held).some((n) => n > 1)) bad++;
}
ok(bad === 0, `8 distinct clubs on screen and <=1 per hand at every sampled moment (${bad} bad samples)`);
// the order of throws the animation shows, beat by beat, spelled back out
const shown = (j) => Array.from({ length: S.PERIOD }, (_, t) => { const th = S.at(j, t); return th.h + (th.pass ? 'p' : 's'); }).join('');
ok(shown('G') === EMAIL.straight && shown('N') === EMAIL.crossing, 'beat-by-beat throw order in the animation == email strings');

if (fails.length) { console.error('\nFAIL:\n  ' + fails.join('\n  ')); process.exit(1); }
console.log(`\nall ${'checks'} passed`);

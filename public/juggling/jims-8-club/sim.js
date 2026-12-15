/* Jim's 8-club "pass pass self pass self" (worked out by Drew Young).
 * Pure simulation, no DOM: the two hand-by-hand strings -> throws -> club positions at any beat.
 * Loads in the browser (window.Jims8) and in Node (globalThis.Jims8) for scripts/check-jims-8-club.mjs.
 *
 * Timing model (Drew's causal graph): both jugglers throw on every beat, together, with the hands
 * exactly as the strings give them (including hurries: the same hand throwing on consecutive beats).
 * Every throw is a DOUBLE: about 2.85 beats in the air, two spins, the height of a siteswap 4.
 * A throw made on beat n lands in the hand that throws on beat n+2 (partner for a pass, own other
 * hand for a self): that throw is what empties the hand, and the double arrives just before the
 * hand's following throw. Average beats between a club's throws is 4, so 8 clubs.
 */
(function (root) {
  // Verbatim from Drew's email, one string per juggler. R/L = hand, p = pass, s = self.
  const STRAIGHT = 'RpRpRsLpLsLpRpRsLpLsLpRpRsRpLsLpRpLsRpRsLpLpLsRpRsRpLpLsRpRsRpLpLsLpRsRpLpRsLpLs';
  const CROSSING = 'RpLpLsLpRsRpLpRsLpLsRpRpRsLpLsLpRpRsLpLsLpRpRsRpLsLpRpLsRpRsLpLpLsRpRsRpLpLsRpRs';
  // The 8 hand sequences in sets of 5, as listed in the email.
  const LINES = ['RRRLL', 'LRRLL', 'LRRRL', 'LRLRR', 'LLLRR', 'RLLRR', 'RLLLR', 'RLRLL'];

  const PERIOD = 40;   // 8 lines x 5 throws, per juggler
  const CAUSAL = 2;    // a throw on beat n is caught by the hand throwing on beat n+2
  const AIR = 2.85;    // beats in the air: a double (must be > CAUSAL and < CAUSAL+1)

  const parse = (s) => {
    const out = [];
    for (let i = 0; i < s.length; i += 2) out.push({ h: s[i], k: s[i + 1] });
    return out;
  };
  const PARTS = { G: parse(STRAIGHT), N: parse(CROSSING) };
  const JNAMES = { G: 'Graham', N: 'Nick' };
  const ROLE = { G: 'straights', N: 'crosses' };
  const other = (j) => (j === 'G' ? 'N' : 'G');
  // Nick's part is Graham's part started 6 lines later (= 2 lines behind): line(N) = line(G) - 2.
  const lineOf = (j, beat) => {
    const b = ((Math.floor(beat) % PERIOD) + PERIOD) % PERIOD;
    const g = Math.floor(b / 5);
    return j === 'G' ? g + 1 : ((g + 6) % 8) + 1;
  };

  const problems = [];
  const throws = [];
  for (const j of ['G', 'N']) {
    PARTS[j].forEach(({ h, k }, t) => {
      const pass = k === 'p';
      throws.push({ i: throws.length, t, j, h, pass, rj: pass ? other(j) : j });
    });
  }
  const at = (j, t) => throws.find((x) => x.j === j && x.t === ((t % PERIOD) + PERIOD) % PERIOD);
  for (const th of throws) {
    const target = at(th.rj, th.t + CAUSAL);
    th.rh = target.h;
    th.kind = !th.pass ? 'self' : (th.rh !== th.h ? 'straight' : 'cross');
    if (!th.pass && th.rh === th.h) problems.push(`self ${th.j}${th.h}@${th.t} does not cross`);
    // the club is thrown again at the receiving hand's next throw after the causal beat
    let r = th.t + CAUSAL + 1;
    while (at(th.rj, r).h !== th.rh) r++;
    th.L = r;                 // re-throw beat (may be >= PERIOD: next cycle)
    th.catchT = th.t + AIR;   // catch time
    th.code = th.pass ? (th.kind === 'straight' ? '3p' : '3xp') : '3';
  }
  // every throw slot must receive exactly one club
  {
    const seen = new Map();
    for (const th of throws) {
      const key = th.rj + (th.L % PERIOD);
      if (seen.has(key)) problems.push(`two clubs land for ${key}`);
      seen.set(key, th.i);
    }
    if (seen.size !== throws.length) problems.push('not every throw slot is fed');
  }
  for (const th of throws) th.next = at(th.rj, th.L).i;

  // ---- club identities ----
  const atZero = [];
  for (const th of throws) for (const k of [-2, -1, 0]) {
    const a = th.t + PERIOD * k, b = th.L + PERIOD * k;
    if (a <= 0 && 0 < b) atZero.push([th.i, k]);
  }
  const NCLUBS = atZero.length;
  const idOf = new Map();
  const key = (i, k) => i + ',' + k;
  let superCycles = 0;
  {
    const MAXC = 120;
    atZero.forEach(([i, k], id) => {
      let ci = i, ck = k;
      while (ck < MAXC) { idOf.set(key(ci, ck), id); const th = throws[ci]; ck += Math.floor(th.L / PERIOD); ci = th.next; }
    });
    const sig = (k) => throws.map((th) => idOf.get(key(th.i, k))).join(' ');
    const s0 = sig(0);
    for (let k = 1; k < MAXC - 5; k++) if (sig(k) === s0) { superCycles = k; break; }
    if (!superCycles) problems.push('club identity did not repeat');
  }
  const clubOf = (i, k) => { const S = superCycles || 1; return idOf.get(key(i, ((k % S) + S) % S)); };

  // ---- geometry (metres; x from Graham toward Nick, y up) ----
  const UP = [0, 1, 0];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const lerp = (a, b, u) => add(a, mul(sub(b, a), u));
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return mul(a, 1 / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const DIST = 2.8;
  const JUGGLERS = {};
  function place(name, pos, lookAt) {
    const fwd = norm([lookAt[0] - pos[0], 0, lookAt[2] - pos[2]]);
    JUGGLERS[name] = { name, pos, fwd, right: cross(fwd, UP) };
  }
  place('G', [0, 0, 0], [DIST, 0, 0]);
  place('N', [DIST, 0, 0], [0, 0, 0]);
  const local = (j, r, f, y) => { const J = JUGGLERS[j]; return add(add(J.pos, mul(J.right, r)), add(mul(J.fwd, f), [0, y, 0])); };
  const side = (h) => (h === 'R' ? 1 : -1);
  const catchPoint = (j, h) => local(j, side(h) * 0.36, 0.30, 1.08);
  const throwPoint = (j, h, pass) => (pass ? local(j, side(h) * 0.22, 0.48, 1.08) : local(j, side(h) * 0.12, 0.34, 0.98));

  const handThrows = {};
  for (const th of throws) (handThrows[th.j + th.h] ||= []).push(th);
  for (const k in handThrows) handThrows[k].sort((a, b) => a.t - b.t);

  /** Hand position at beat T: empty from its throw until the catch AIR-CAUSAL later, then carrying to the next throw. */
  function handState(hk, T) {
    const list = handThrows[hk];
    const j = hk[0], h = hk[1], n = list.length;
    const c = Math.floor(T / PERIOD), ph = T - c * PERIOD;
    let ni = list.findIndex((x) => x.t > ph), next, nextT, prev, prevT;
    if (ni === -1) { next = list[0]; nextT = (c + 1) * PERIOD + next.t; prev = list[n - 1]; prevT = c * PERIOD + prev.t; }
    else { next = list[ni]; nextT = c * PERIOD + next.t; prev = list[(ni - 1 + n) % n]; prevT = (ni === 0 ? c - 1 : c) * PERIOD + prev.t; }
    const cp = catchPoint(j, h), tpN = throwPoint(j, h, next.pass), tpP = throwPoint(j, h, prev.pass);
    const catchT = prevT + (AIR - CAUSAL);
    if (T >= catchT) {
      const u = (T - catchT) / (nextT - catchT);
      const p = lerp(cp, tpN, u); p[1] -= 0.12 * Math.sin(Math.PI * u);
      return { pos: p, holding: true, tilt: 0.3 * Math.sin(Math.PI * u) };
    }
    const u = (T - prevT) / (catchT - prevT), e = u * u * (3 - 2 * u);
    const p = lerp(tpP, cp, e); p[1] += 0.05 * Math.sin(Math.PI * u);
    return { pos: p, holding: false, tilt: 0 };
  }

  const COM = 0.2;
  const clubAxis = (theta, dir) => norm(add(mul(UP, Math.cos(theta)), mul(dir, Math.sin(theta))));
  // apex height for AIR beats at the 100% tempo (beatsPerSecond) under real gravity
  const BEATS_PER_SECOND = 2.6;
  const SPINS = 2; // doubles
  const HEIGHT = (9.81 * Math.pow(AIR / BEATS_PER_SECOND, 2)) / 8;

  function flight(th, k, T) {
    const t0 = th.t + PERIOD * k, t1 = t0 + AIR;
    const p0 = add(throwPoint(th.j, th.h, th.pass), mul(UP, COM));
    const p1 = add(catchPoint(th.rj, th.rh), mul(UP, COM));
    const u = (T - t0) / (t1 - t0);
    const pos = lerp(p0, p1, u); pos[1] += 4 * HEIGHT * u * (1 - u);
    let dir = [p1[0] - p0[0], 0, p1[2] - p0[2]];
    dir = Math.hypot(dir[0], dir[2]) > 0.5 ? norm(dir) : JUGGLERS[th.j].fwd;
    return { pos, axis: clubAxis(2 * Math.PI * SPINS * u, dir), u };
  }

  /** All clubs at beat T: [{id, pos, axis, flying, th, k, u}] */
  function clubsAt(T) {
    const out = [], c = Math.floor(T / PERIOD);
    for (const th of throws) for (let k = c - 2; k <= c; k++) {
      const t0 = th.t + PERIOD * k, L = th.L + PERIOD * k;
      if (!(t0 <= T && T < L)) continue;
      const id = clubOf(th.i, k);
      if (T < t0 + AIR) { const f = flight(th, k, T); out.push({ id, pos: f.pos, axis: f.axis, flying: true, th, k, u: f.u }); }
      else {
        const hs = handState(th.rj + th.rh, T), axis = clubAxis(hs.tilt, JUGGLERS[th.rj].fwd);
        out.push({ id, pos: add(hs.pos, mul(axis, COM)), axis, flying: false, th, k });
      }
    }
    return out;
  }

  /** Rebuild a juggler's string from the simulated throws (used by the check). */
  const partString = (j) => throws.filter((x) => x.j === j).sort((a, b) => a.t - b.t).map((x) => x.h + (x.pass ? 'p' : 's')).join('');

  root.Jims8 = { SPINS, HEIGHT, STRAIGHT, CROSSING, LINES, PERIOD, CAUSAL, AIR, BEATS_PER_SECOND, JNAMES, ROLE, JUGGLERS, throws, NCLUBS, superCycles, problems, clubsAt, handState, flight, local, lineOf, partString, at };
})(typeof window !== 'undefined' ? window : globalThis);

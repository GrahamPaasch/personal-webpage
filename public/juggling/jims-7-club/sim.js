/* Jim's 7-club bookends: pass pass self pass self, synchronous, singles vs doubles.
 * Pure simulation, no DOM: two hand-by-hand strings -> throws -> club positions at any beat.
 * Loads in the browser (window.Jims7) and in Node (globalThis.Jims7) for scripts/check-jims-7-club.mjs.
 *
 * Same timing model as the 8-club page (Drew Young's causal graph), generalised to mixed spins:
 * both jugglers throw on every beat, together, with the hands the strings give (including hurries).
 * A throw of local value v (3 = single, 4 = double) made on beat n lands in the hand that throws on
 * beat n+v-2 (partner's hand for a pass, own hand for a self): that throw is what empties the hand,
 * and the club arrives 0.85 beats after it, so a single flies 1.85 beats and a double 2.85.
 * Average beats between a club's throws is 3.5, so two jugglers keep 7 clubs going.
 */
(function (root) {
  // One string per juggler, two characters per throw (hand, then p = pass / s = self).
  // A passes singles and crosses every pass; B passes doubles and throws every pass straight.
  const PARTS_STR = { A: 'RpRpLsLpLs', B: 'RpRpRsLpLs' };
  // Local values (3 = single, 4 = double), one per beat of the count.
  const VALUES = { A: [3, 3, 4, 3, 4], B: [4, 4, 3, 4, 3] };
  // Self direction: true = crosses to the other hand, false = straight up into the same hand.
  // A's first double self goes straight up, the second crosses; singles always cross.
  const SELF_CROSSES = { A: [null, null, false, null, true], B: [null, null, true, null, true] };
  const CROSSES_PASSES = { A: true, B: false };
  const JL = '<(1x,2p)!(1x,2p)!(3x,1x)!(2p,1x)!(3,1x)!|(1x,3p)!(1x,3p)!(1x,2x)!(3p,1x)!(2x,1x)!>';

  const PERIOD = 5;
  const LAND_AFTER = 0.85; // beats between the emptying throw and the club's arrival
  const BEATS_PER_SECOND = 2.6;

  const parse = (s) => {
    const out = [];
    for (let i = 0; i < s.length; i += 2) out.push({ h: s[i], k: s[i + 1] });
    return out;
  };
  const PARTS = { A: parse(PARTS_STR.A), B: parse(PARTS_STR.B) };
  const JNAMES = { A: 'A', B: 'B' };
  const ROLE = { A: 'singles, crossed', B: 'doubles, straight' };
  const other = (j) => (j === 'A' ? 'B' : 'A');
  const opp = (h) => (h === 'R' ? 'L' : 'R');
  const mod = (t) => ((t % PERIOD) + PERIOD) % PERIOD;

  const problems = [];
  const throws = [];
  for (const j of ['A', 'B']) {
    PARTS[j].forEach(({ h, k }, t) => {
      const pass = k === 'p';
      const v = VALUES[j][t];
      const rh = pass ? (CROSSES_PASSES[j] ? h : opp(h)) : (SELF_CROSSES[j][t] ? opp(h) : h);
      throws.push({ i: throws.length, t, j, h, pass, v, rj: pass ? other(j) : j, rh });
    });
  }
  const at = (j, t) => throws.find((x) => x.j === j && x.t === mod(t));
  for (const th of throws) {
    const causal = th.v - 2;
    const target = at(th.rj, th.t + causal);
    // the hand the throw is aimed at must be the one that empties itself on beat n+v-2
    if (target.h !== th.rh) problems.push(`${th.j}${th.h}@${th.t} aimed at ${th.rj}${th.rh}, but ${target.h} throws on beat ${th.t + causal}`);
    th.kind = !th.pass ? (th.rh !== th.h ? 'self' : 'selfUp') : (th.rh !== th.h ? 'straight' : 'cross');
    th.AIR = causal + LAND_AFTER;
    th.spins = th.v - 2;
    let r = th.t + causal + 1;
    while (at(th.rj, r).h !== th.rh) r++;
    th.L = r; // re-throw beat (may be >= PERIOD: a later cycle)
    th.hurryCatch = r === th.t + causal + 1; // caught and thrown again straight away
  }
  {
    const seen = new Map();
    for (const th of throws) {
      const key = th.rj + mod(th.L);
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
    const MAXC = 160;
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

  // ---- geometry (metres; x from A toward B, y up) ----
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
  place('A', [0, 0, 0], [DIST, 0, 0]);
  place('B', [DIST, 0, 0], [0, 0, 0]);
  const local = (j, r, f, y) => { const J = JUGGLERS[j]; return add(add(J.pos, mul(J.right, r)), add(mul(J.fwd, f), [0, y, 0])); };
  const side = (h) => (h === 'R' ? 1 : -1);
  const catchPoint = (j, h) => local(j, side(h) * 0.36, 0.30, 1.08);
  const throwPoint = (j, h, pass) => (pass ? local(j, side(h) * 0.22, 0.48, 1.08) : local(j, side(h) * 0.12, 0.34, 0.98));

  const handThrows = {};
  for (const th of throws) (handThrows[th.j + th.h] ||= []).push(th);
  for (const k in handThrows) handThrows[k].sort((a, b) => a.t - b.t);

  /** Hand position at beat T: empty from its throw until the catch LAND_AFTER later, then carrying to the next throw. */
  function handState(hk, T) {
    const list = handThrows[hk];
    const j = hk[0], h = hk[1], n = list.length;
    const c = Math.floor(T / PERIOD), ph = T - c * PERIOD;
    let ni = list.findIndex((x) => x.t > ph), next, nextT, prev, prevT;
    if (ni === -1) { next = list[0]; nextT = (c + 1) * PERIOD + next.t; prev = list[n - 1]; prevT = c * PERIOD + prev.t; }
    else { next = list[ni]; nextT = c * PERIOD + next.t; prev = list[(ni - 1 + n) % n]; prevT = (ni === 0 ? c - 1 : c) * PERIOD + prev.t; }
    const cp = catchPoint(j, h), tpN = throwPoint(j, h, next.pass), tpP = throwPoint(j, h, prev.pass);
    const catchT = prevT + LAND_AFTER;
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
  // apex height above the hand-to-hand line for a flight of `air` beats at full tempo, under real gravity
  const heightFor = (air) => (9.81 * Math.pow(air / BEATS_PER_SECOND, 2)) / 8;

  function flight(th, k, T) {
    const t0 = th.t + PERIOD * k, t1 = t0 + th.AIR;
    const p0 = add(throwPoint(th.j, th.h, th.pass), mul(UP, COM));
    const p1 = add(catchPoint(th.rj, th.rh), mul(UP, COM));
    const u = (T - t0) / (t1 - t0);
    const pos = lerp(p0, p1, u); pos[1] += 4 * heightFor(th.AIR) * u * (1 - u);
    let dir = [p1[0] - p0[0], 0, p1[2] - p0[2]];
    dir = Math.hypot(dir[0], dir[2]) > 0.5 ? norm(dir) : JUGGLERS[th.j].fwd;
    return { pos, axis: clubAxis(2 * Math.PI * th.spins * u, dir), u };
  }

  /** All clubs at beat T: [{id, pos, axis, flying, th, k, u}] */
  function clubsAt(T) {
    const out = [], c = Math.floor(T / PERIOD);
    for (const th of throws) for (let k = c - 3; k <= c; k++) {
      const t0 = th.t + PERIOD * k, L = th.L + PERIOD * k;
      if (!(t0 <= T && T < L)) continue;
      const id = clubOf(th.i, k);
      if (T < t0 + th.AIR) { const f = flight(th, k, T); out.push({ id, pos: f.pos, axis: f.axis, flying: true, th, k, u: f.u }); }
      else {
        const hs = handState(th.rj + th.rh, T), axis = clubAxis(hs.tilt, JUGGLERS[th.rj].fwd);
        out.push({ id, pos: add(hs.pos, mul(axis, COM)), axis, flying: false, th, k });
      }
    }
    return out;
  }

  /** Rebuild a juggler's string from the simulated throws (used by the check). */
  const partString = (j) => throws.filter((x) => x.j === j).sort((a, b) => a.t - b.t).map((x) => x.h + (x.pass ? 'p' : 's')).join('');
  /** Beats where the same hand throws again on the next beat (a hurry), per juggler. */
  const hurries = (j) => throws.filter((x) => x.j === j && at(j, x.t + 1).h === x.h).map((x) => x.t);

  root.Jims7 = { PARTS_STR, VALUES, SELF_CROSSES, CROSSES_PASSES, JL, PERIOD, LAND_AFTER, BEATS_PER_SECOND, JNAMES, ROLE, JUGGLERS, throws, NCLUBS, superCycles, problems, clubsAt, handState, flight, heightFor, local, partString, hurries, at };
})(typeof window !== 'undefined' ? window : globalThis);

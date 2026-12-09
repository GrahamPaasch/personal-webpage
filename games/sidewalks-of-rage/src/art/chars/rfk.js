// RF-KO JR.: the lean, weathered outdoorsman. Thick swept-back grey-brown hair, deep tan, pale intense eyes,
// square jaw; white shirt with rolled sleeves and a skinny dark tie, a tan falconer's gauntlet on the far hand.
// Reads from the silhouette (swept hair + gauntlet + doorstop book) and three colours: white shirt, tan leather,
// oxblood book (team orange is the ribbon bookmark). The falcon rides on the glove at rest and leaves it only for
// the special (it is not drawn in the attack / reaction frames).
// Special FALCON STRIKE: raises the glove with the falcon (sw0), launches it (sw1), points out the target
// (ss0, ss1: the shadow and the dive are Fx), the bird comes back to the glove (sr).

const BOOK = {
  carry: 20,
  tip: 11,
  parts: [
    [-1.5, 11, -3.6, 2, '#5a1420'],                 // oxblood board
    [-1.5, 11, -3.6, -2.6, '#36101a'],
    [-1.5, 11, 1, 2, '#93323a'],                    // lit edge of the cover
    [-0.5, 10, 2, 4.2, '#efe4c8'],                  // the fat page block
    [-0.5, 10, 3.2, 3.6, '#c8b994'],
    [-1.5, 11, 4.2, 4.8, '#5a1420'],                // back board
    [-1.5, 0, -3.6, 4.8, '#c8963c'],                // gilt spine end
    [11, 14, -1.4, -0.5, '#f0842c']                 // team-orange ribbon bookmark
  ]
};

const HEAD = {
  anchor: [10, 20],
  centre: [14, 12],
  pal: {
    H: '#cfc6b8', h: '#968672', g: '#66563f', G: '#3e3226', // swept grey-brown hair: silver light -> brown shadow
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#4e4038', W: '#f4f7fb', c: '#7cc4e4', m: '#9a4a40', M: '#4a1a1c', w: '#fff8ec', t: '#e8707a'
  },
  faces: {
    neutral: [
      '..........ghhhhH......',
      '.......gghhHHHHHHh....',
      '.....gghhhHHHHHHHHHh..',
      '....ghhhhHHhhhhhhHHHh.',
      '...ghhhhhhhhggghhhhhhh',
      '..gghhhgghhhhgggGGhhhg',
      '..ghhhhhhgggGGGGdSSSdg',
      '.gghhhggGGGddsSSSSSSs.',
      '.ghhhgGGddssSSSSSSSSs.',
      '.ghhgGDdsbbbbbsSsbbbb.',
      '.ghgGSDsdWckksSSsWcks.',
      '..gGsDdsddddssSSsdddS.',
      '..gDdDssSSSssSSSssSSs.',
      '..gdDdsssSSsssSSsSSSSs',
      '...ddsdsssssssssSdDss.',
      '....dsdssssssssdsdss..',
      '....dsdssssmmmmmmsss..',
      '....dssdssssdddddss...',
      '....ddssdsssssssssd...',
      '.....dDssdssssSSsd....',
      '.....ddDDsssssssss....',
      '......ddDDDssssssd....',
      '........dddDDDDdd.....'
    ],
    blink: { on: 'neutral', put: [[9, 10, 'dddd'], [17, 10, 'ddd']] },
    effort: { on: 'neutral', put: [[9, 9, 'sbbbb'], [13, 10, 'b'], [17, 9, 'bbbbs'], [17, 10, 'b'], [11, 16, 'mwwwwm', 'smmmms']] },
    hurt: { on: 'neutral', put: [[9, 8, 'bbbbb'], [9, 9, 'sssss'], [17, 8, 'bbbb'], [17, 9, 'ssss'], [9, 10, 'dkkk'], [17, 10, 'kkk'], [12, 16, 'mmmm', 'mMMm', 'mmmm']] },
    dizzy: { on: 'neutral', put: [[9, 9, 'kkk', 'kWk', 'kkk'], [17, 9, 'kk', 'Wk', 'kk'], [11, 16, 'mmmmmm', ' stt  ']] },
    grin: { on: 'neutral', put: [[9, 10, 'Wckk'], [11, 16, 'mwwwwwm', 'smmmmms']] },
    special: { on: 'neutral', put: [[9, 9, 'bbbbb'], [12, 10, 'kb'], [17, 9, 'bbbb'], [17, 10, 'bck'], [9, 10, 'WWc'], [11, 16, 'ssssmm', '    mm']] }
  }
};

const SKIN = ['#7a3f36', '#b9775a', '#dc9d78', '#f2c29c'];
const LEATHER = ['#5e3a1e', '#8e5a30', '#c08850', '#e8b878'];
const SLATE = ['#1e1c2a', '#3a3a50', '#5c5e78', '#8c90a8'];   // the falcon's back and wings (peregrine slate)
const BODY = { torso: 14, cap: 2, st: [[0, 5, 5], [0.45, 4.6, 5], [0.8, 6.2, 6.6], [1, 6.8, 5.8]], leg: [3.2, 2.6, 2.2] };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const segD = (px, py, a, b) => { // distance from p to segment ab, and the t along it
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-6;
  const t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / L2, 0, 1);
  return [Math.hypot(px - (a[0] + dx * t), py - (a[1] + dy * t)), t];
};
// Is (x, y) covered by the torso or a leg (the parts drawn over the far arm)? Mirrors rig.js drawTorso's shape.
function covered(K, x, y, pad) {
  const { R, W, U0, U1, X0, X1, T0, T1 } = K, cap = BODY.cap;
  const t1 = (x - W[0]) * U1[0] + (y - W[1]) * U1[1];
  let u = -1, s = 0;
  if (t1 >= 0 && t1 <= T1 + cap) { u = 0.45 + 0.55 * Math.min(1, t1 / T1); s = (x - W[0]) * X1[0] + (y - W[1]) * X1[1]; }
  else if (t1 < 0) {
    const t0 = (x - R[0]) * U0[0] + (y - R[1]) * U0[1];
    if (t0 >= -1 && t0 <= T0 + 0.5) { u = 0.45 * clamp(t0 / T0, 0, 1); s = (x - R[0]) * X0[0] + (y - R[1]) * X0[1]; }
  }
  if (u >= 0) {
    const st = BODY.st;
    let i = 0;
    while (i < 2 && u > st[i + 1][0]) i += 1;
    const a = st[i], b = st[i + 1], k = clamp((u - a[0]) / (b[0] - a[0]), 0, 1);
    let hb = a[1] + (b[1] - a[1]) * k, hf = a[2] + (b[2] - a[2]) * k;
    if (t1 > T1) { const e = (t1 - T1) / cap, q = Math.sqrt(Math.max(0, 1 - e * e)); hb *= q; hf *= q; }
    if (s >= -hb - pad && s <= hf + pad) return true;
  }
  for (const L of [K.legN, K.legF]) {
    if (segD(x, y, L.h, L.k)[0] <= BODY.leg[0] + pad) return true;
    if (segD(x, y, L.k, L.a)[0] <= BODY.leg[1] + pad) return true;
  }
  return false;
}
// The falconer's gauntlet over the far forearm and hand. front = the far arm is drawn in front (over: 'ba'/'bh').
function gauntlet(g, K, front, handOnly) {
  const A = K.armF, E = A.E, Wr = A.W, h = A.hand;
  const c0 = [E[0] + (Wr[0] - E[0]) * 0.3, E[1] + (Wr[1] - E[1]) * 0.3]; // cuff starts 30% down the forearm
  const x0 = Math.floor(Math.min(c0[0], h[0]) - 5), x1 = Math.ceil(Math.max(c0[0], h[0]) + 5);
  const y0 = Math.floor(Math.min(c0[1], h[1]) - 5), y1 = Math.ceil(Math.max(c0[1], h[1]) + 5);
  const dk = front ? 0 : 1;
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const [dc, t] = segD(x, y, c0, Wr), rc = 2.9 - t * 0.5;   // flared cuff -> wrist
      const dh = Math.hypot(x - h[0], y - h[1]), rh = 3.1;       // padded fist
      const inCuff = !handOnly && dc <= rc, inHand = dh <= rh;
      if (!inCuff && !inHand) continue;
      if (!front && covered(K, x, y, 1)) continue;
      const ox = inHand ? (x - h[0]) / rh : 0, oy = inHand ? (y - h[1]) / rh : 0;
      let lit = inHand ? -(ox + oy) * 0.8 : 0;
      if (!inHand) { const ax = Wr[0] - c0[0], ay = Wr[1] - c0[1], L = Math.hypot(ax, ay) || 1; lit = (((x - c0[0]) * ay - (y - c0[1]) * ax) / L) / rc * (ay > 0 ? -0.8 : 0.8); }
      let tone = lit > 0.35 ? 3 : lit < -0.35 ? 1 : 2;
      if (!inHand && t < 0.16) tone = 0;                          // dark cuff band at the open end
      else if (!inHand && t < 0.26) tone = 3;                     // stitched welt
      if (inHand && dc > rc + 0.4) tone = Math.max(1, tone - 1);  // the padded fist sits a shade darker
      g.px(x, y, LEATHER[Math.max(0, tone - dk)]);
    }
  }
}
// The falcon on the gloved fist, facing forward. mode: 'perch' (wings folded) | 'flap' (wings up, taking off) |
// 'land' (wings half open, braking)
function falcon(g, K, mode) {
  const [hx, hy] = K.armF.hand, bx = hx, by = hy - 7, up = mode === 'flap' ? 1 : 0.55;
  const wing = (dk, ox) => { // shoulder -> wrist -> tip, swept up and back
    g.limb(bx + ox, by - 1, 1.8, bx + ox - 3, by - 2 - 8 * up, 1.2, SLATE, dk);
    g.limb(bx + ox - 3, by - 2 - 8 * up, 1.2, bx + ox - 9, by - 1 - 7 * up, 0.7, SLATE, dk);
  };
  if (mode !== 'perch') wing(true, 1);
  g.limb(bx - 1, by + 2, 1.5, bx - 4, by + 6, 0.9, SLATE, false);      // tail
  g.ball(bx, by, 2.6, 3.6, SLATE, false);                               // body
  for (let y = -2; y <= 3; y += 1) for (let x = 0; x <= 2; x += 1) {   // pale barred chest
    if ((x - 0.4) ** 2 / 6 + (y - 0.4) ** 2 / 12 > 1) continue;
    g.px(bx + x, by + y, (y + x) % 3 === 0 && y > -1 ? '#a89c8a' : '#f1e8d4');
  }
  g.ball(bx + 1, by - 4.4, 2, 1.9, SLATE, false);                       // head, dark 'helmet'
  g.px(bx + 2, by - 4, '#f1e8d4'); g.px(bx + 2, by - 3, '#1e1c2a');    // cheek + moustache stripe
  g.px(bx + 2, by - 5, '#ffd23f');                                       // eye ring
  g.px(bx + 3, by - 5, '#ffd23f'); g.px(bx + 4, by - 4, '#ffd23f'); g.px(bx + 3, by - 4, '#3a2a20'); // hooked beak
  g.px(bx - 1, by + 4, '#ffc23a'); g.px(bx + 1, by + 4, '#ffc23a');     // talons on the glove
  if (mode !== 'perch') wing(false, -1);
}

const OFF = { under: false, stretch: {}, fx: [] };

function extra(g, K, pose, phase) {
  const tags = [].concat(pose.pstate || []), over = pose.over || '';
  if (phase === 'body' && !over) gauntlet(g, K, false, false);
  if (phase === 'front') {
    if (over === 'ba') gauntlet(g, K, true, false);
    if (over === 'bh') gauntlet(g, K, true, true);
    // rolled-up near sleeve: a fat shirt-white roll just above the elbow
    const A = K.armN, E = A.E, S = A.S, d = Math.hypot(E[0] - S[0], E[1] - S[1]) || 1;
    const r = [E[0] + (S[0] - E[0]) * (1.6 / d), E[1] + (S[1] - E[1]) * (1.6 / d)];
    if (!pose.lie) g.limb(r[0], r[1], 2.7, r[0] + (S[0] - E[0]) * (1.6 / d), r[1] + (S[1] - E[1]) * (1.6 / d), 2.7, ['#8f9bb8', '#c3cee0', '#eef2f7', '#ffffff'], false);
    for (const m of ['perch', 'flap', 'land']) if (tags.includes(m)) falcon(g, K, m);
  }
}

export default {
  name: 'RF-KO JR.',
  build: 'std',
  body: { sh: [6.8, 5.8], chest: [6.2, 6.6], arm: [2.9, 2.4, 2.2] },
  style: 'swing',
  pal: {
    skin: SKIN,
    shirt: ['#8f9bb8', '#c3cee0', '#eef2f7', '#ffffff'],
    tie: ['#0b0f22', '#161c38', '#232c54', '#3a4878'],
    pants: ['#1a2038', '#2a3354', '#3e4a74', '#5a6a9e'],
    shoes: ['#2a1612', '#4a2a1e', '#74482e', '#a87448']
  },
  outfit: {
    top: { kind: 'suit', mat: 'shirt', shirt: 'shirt', sleeve: 'short' },
    tie: { mat: 'tie', len: 9, w: 0.7 },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#d9cfbb' },
    belt: '#3a2418'
  },
  head: HEAD,
  prop: BOOK,
  extra,
  poses: {
    // at rest: the doorstop book hangs heavy from the near hand, the gauntlet carried forward at the waist
    // at rest: the doorstop book carried at the hip, the falcon riding on the gauntlet (it only leaves for the special)
    idle: { fa: [12, 52], prop: 62, ba: [40, 112], over: 'ba', pstate: 'perch', head: [-1, 0] },
    walk: { fa: [10, 50], prop: 60, ba: [36, 108], over: 'ba', pstate: 'perch', head: [-1, 0] },
    // special FALCON STRIKE: glove up with the bird perched -> launch (wings up) -> points out the target (the
    // shadow and the dive are Fx) -> the bird lands back on the glove
    sw0: { ...OFF, fl: { x: -5 }, bl: { x: 6 }, drop: 1.5, lean: -6, x: -1, fa: [12, 52], prop: 62, ba: [94, 128], over: 'ba', pstate: 'perch',
      face: 'special', head: [-2, 0] },
    sw1: { ...OFF, fl: { x: -6 }, bl: { x: 7 }, drop: 3, lean: -10, x: -2, fa: [14, 56], prop: 66, ba: [112, 156], over: 'ba', pstate: 'flap',
      face: 'special', head: [-2, 1], vy: 1, fx: [{ k: 'lines', at: ['bhand', -2, 12], ang: 175, n: 3, len: 6, gap: 4 }] },
    ss0: { ...OFF, fl: { x: -9, y: 0.3 }, ff: 62, bl: { x: 10 }, drop: 3, lean: 14, x: 4, fa: [-30, 30], prop: 120, ba: [86, 92], stretch: { ba: 1.15 },
      bh: 'open', over: 'ba', face: 'special', vx: 3, fx: [{ k: 'lines', at: ['bhand', -5, 0], ang: 90, n: 3, len: 12, gap: 5 }] },
    ss1: { ...OFF, lift: 0, fl: { x: -9, y: 0.3 }, ff: 62, bl: { x: 10 }, drop: 3.5, lean: 10, x: 3, fa: [-26, 34], prop: 118, ba: [80, 96],
      bh: 'open', over: 'ba', face: 'effort', fx: [{ k: 'glint', at: ['bhand', 4, 1], r: 3 }] },
    sr: { ...OFF, fl: { x: -5 }, bl: { x: 7 }, drop: 2, lean: -4, x: 0, fa: [12, 52], prop: 62, ba: [94, 124], over: 'ba', pstate: 'land',
      face: 'grin', head: [-1, 0] },
    // personality: the falcon perched on the raised glove, the book clutched to the chest
    win0: { ...OFF, fl: { x: -5 }, bl: { x: 6 }, drop: 1.5, lean: -4, fa: { at: 'chest', dx: 3, dy: -1 }, prop: 175, ba: [100, 148], over: 'ba', pstate: 'perch', face: 'grin', head: [-1, 0] },
    win1: { ...OFF, fl: { x: -5 }, ff: 70, bl: { x: 6 }, bf: 74, lift: 2, lean: -6, fa: { at: 'chest', dx: 3, dy: 0 }, prop: 178, ba: [104, 152], over: 'ba', pstate: 'land', face: 'grin', head: [-1, 1], vy: 1 }
  }
};

// AARON DODGERS: the 2021 quarterback. Long brown hair tied up in a man-bun, full beard, smug half-smile; plain
// green jersey with gold trim and a white 12 over squared-off shoulder pads, gold pants, a football in hand.
// Reads from the silhouette (bun + pad shoulders + ball) and three colours: forest green, gold, brown hair/ball
// (team orange is the wristband).
// Special EXPRESS CERTAINTY: taps his temple, smug ("I've done my own research") (sw0, sw1), then an armored
// shoulder-first bull rush, head down, ball tucked (ss0 ss1 sh0 sh1 = a 4-step charge loop), then skids to a stop
// and dusts off his shoulder pad, still smug (sr).

const BALL = {
  carry: 116,
  tip: 8,
  parts: [
    { oval: [3.4, 0, 4.8, 3.1], c: '#4e2812' },     // pigskin, gripped at its back end
    { oval: [3.6, 0.4, 4.1, 2.4], c: '#7e4220' },
    { oval: [4, 1.1, 2.4, 1.1], c: '#b06a38' },     // shine on the lit side
    [1, 6, 0.3, 0.7, '#f4f0e6'],                     // laces
    [1.5, 1.5, -0.4, 1.4, '#f4f0e6'], [3, 3, -0.4, 1.4, '#f4f0e6'], [4.5, 4.5, -0.4, 1.4, '#f4f0e6']
  ]
};

const HEAD = {
  anchor: [10, 21],
  centre: [15, 13],
  pal: {
    H: '#9a7650', h: '#6e4c30', g: '#4a311e', G: '#2c1c10',   // hair, pulled back into the bun
    r: '#5e4028', R: '#3e2a18', q: '#7e5a3a',                 // beard
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#3a2618', W: '#fbf8f2', m: '#b0605a', M: '#4a1a1c', w: '#fff8ec', t: '#e8707a'
  },
  faces: {
    neutral: [
      '......gggg............',
      '.....ghHHhg...........',
      '.....ghhhhg...........',
      '......gGGg............',
      '....gghhhhhggg........',
      '...ghhHHHHHhhhhgg.....',
      '..ghhHHHhhhhhhhhhhg...',
      '..ghhhhhhhhhhhhhhhhg..',
      '..ghhhhhhhhhhhhggSSSg.',
      '..ghhhhhhhhhhggsSSSSs.',
      '..gghhhhhhhgdssSSSSSs.',
      '...ghhhhhhGdsbbbbbsSbb',
      '...ghhhhGdsdsWkkssSWks',
      '...gghhGdSdssssssSSsSs',
      '....gGgdsDdsssssssSSSs',
      '....gRDdssssssssssdDs.',
      '....rRrrsssssrrrrrrss.',
      '....rRrrqssssrmmmmmmr.',
      '.....RrrrrsrrrrrrrrRr.',
      '.....RrrqrrrrrqrrrrR..',
      '......RRrrrrqrrrrRR...',
      '........RRRrrrrRR.....',
      '..........RRRRR.......'
    ],
    blink: { on: 'neutral', put: [[13, 12, 'ddd'], [19, 12, 'dd']] },
    effort: { on: 'neutral', put: [[13, 11, 'sbbbb'], [17, 12, 'b'], [19, 11, 'bb'], [19, 12, 'b'], [13, 17, 'mwwwwm']] },
    hurt: { on: 'neutral', put: [[13, 10, 'bbbbb'], [13, 11, 'sssss'], [19, 10, 'bb'], [19, 11, 'ss'], [13, 12, 'kkk'], [19, 12, 'kk'], [14, 16, 'rmmmmr', 'rmMMmr', 'rrmmrr']] },
    dizzy: { on: 'neutral', put: [[13, 11, 'kkk', 'kWk', 'kkk'], [19, 11, 'kk', 'Wk', 'kk'], [14, 17, 'mmmmm', 'rrttr']] },
    grin: { on: 'neutral', put: [[13, 12, 'kkk'], [19, 12, 'kk'], [13, 16, 'rrrrrrr', 'mwwwwwm', 'rmmmmmr']] },
    // smug: near brow cocked up, eyes half-lidded, one corner of the mouth up ("I've done my own research")
    special: { on: 'neutral', put: [[13, 10, 'bbb'], [16, 11, 'bb'], [13, 11, 'sss'], [13, 12, 'dWk'], [19, 12, 'dk'], [13, 17, 'rrmmmmm', '     m ']] }
  }
};

const SKIN = ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'];
const GOLD = ['#6a4c10', '#a47c1c', '#cfa632', '#efd474'];
const WHITE = '#f4f2ea';
// the white 12 on the chest, in torso space (s across from the spine, uy below the shoulder line)
const px = (s, uy, w = 1, h = 1) => ({ at: [s, uy], w, h, c: WHITE });
const TWELVE = [px(1, 3, 1, 5), px(0, 4), px(3, 3, 2), px(5, 4), px(4, 5), px(3, 6), px(3, 7, 3)];

// paint a band across a limb segment a -> b between fractions t0..t1, radius r (shaded like the rig: lit upper left)
function band(g, a, b, t0, t1, r, ramp) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-6, L = Math.sqrt(L2);
  const x0 = Math.floor(Math.min(a[0], b[0]) - r - 1), x1 = Math.ceil(Math.max(a[0], b[0]) + r + 1);
  const y0 = Math.floor(Math.min(a[1], b[1]) - r - 1), y1 = Math.ceil(Math.max(a[1], b[1]) + r + 1);
  for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
    const t = ((x - a[0]) * dx + (y - a[1]) * dy) / L2;
    if (t < t0 || t > t1) continue;
    const ex = x - (a[0] + dx * t), ey = y - (a[1] + dy * t), d = Math.hypot(ex, ey);
    if (d > r) continue;
    const lit = -((ex * 0.7071 + ey * 0.7071) / r);
    g.px(x, y, ramp[lit > 0.35 ? 3 : lit < -0.35 ? 1 : 2]);
  }
  return L;
}

function extra(g, K, pose, phase) {
  if (phase !== 'front' || pose.lie) return;
  // gold trim at the near sleeve's hem, team-orange sweatband on the near wrist
  const A = K.armN;
  band(g, A.S, A.E, 0.6, 0.74, 3.05, GOLD);
  band(g, A.E, A.W, 0.66, 0.9, 2.45, ['#8a3a08', '#d0661a', '#f0842c', '#ffc070']);
}

const OFF = { under: false, stretch: {}, over: '' };
const CHARGE = { ...OFF, lean: 42, head: [2, -3], face: 'effort', fa: { at: 'chest', dx: 3, dy: -1 }, prop: 160, ba: [64, 156], vx: 7 };

export default {
  name: 'AARON DODGERS',
  build: 'std',
  body: { sh: [8.4, 7.4], chest: [7, 7.2], cap: 3, arm: [3, 2.5, 2.3], hand: 2.8 },
  style: 'hold',
  pal: {
    skin: SKIN,
    top: ['#0c3220', '#1a5434', '#2a7a4a', '#4aa46a'],
    pants: GOLD,
    shoes: ['#0b0a12', '#17171f', '#26262f', '#454758']
  },
  outfit: {
    top: { kind: 'tee', sleeve: 'short' },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#e8e6e0' },
    belt: '#1a5434',
    decals: [{ at: [-1, 0], w: 7, h: 1, c: GOLD[2] }, ...TWELVE] // gold collar trim, the 12
  },
  head: HEAD,
  prop: BALL,
  prop2: BALL, // the same ball, passed to the far hand while the near hand taps his temple / dusts off
  extra,
  poses: {
    all: { prop2: null },
    // special EXPRESS CERTAINTY: tap, tap ("I've done my own research") -> head-down shoulder charge -> skid, dust off
    sw0: { ...OFF, fl: { x: -5 }, bl: { x: 6 }, drop: 1, lean: -6, x: -1, fa: { at: 'head', dx: -4, dy: 3 }, prop: null, prop2: 100,
      ba: [16, 40], face: 'special', head: [0, 1], shear: -1 },
    sw1: { ...OFF, fl: { x: -5 }, bl: { x: 6 }, drop: 1.5, lean: -8, x: -1, fa: { at: 'head', dx: -6, dy: 2 }, prop: null, prop2: 104,
      ba: [18, 44], face: 'special', head: [-1, 1], shear: -2, fx: [{ k: 'glint', at: ['head', -3, 6], r: 2 }] },
    // the charge: leaning hard into the lead (far) shoulder, head down, ball tucked to the chest; a 4-step loop
    ss0: { ...CHARGE, fl: { x: -14, y: 0.5 }, ff: 56, bl: { x: 9, y: 1.5 }, bf: 96, drop: 5, x: 7,
      fx: [{ k: 'blur', len: 12 }, { k: 'dust', at: 'ffoot', dir: -1 }] },
    ss1: { ...CHARGE, fl: { x: 6, y: 2.5 }, ff: 98, bl: { x: -12, y: 0.5 }, bf: 56, drop: 4, x: 8,
      fx: [{ k: 'blur', len: 12 }, { k: 'dust', at: 'bfoot', dir: -1 }] },
    sh0: { ...CHARGE, fl: { x: -12, y: 1 }, ff: 60, bl: { x: 7, y: 2.5 }, bf: 100, drop: 4.5, x: 7, lean: 40, head: [2, 0],
      fx: [{ k: 'blur', len: 13 }, { k: 'lines', at: ['shF', -6, 0], ang: 90, n: 3, len: 12, gap: 6 }] },
    sh1: { ...CHARGE, fl: { x: 4, y: 3 }, ff: 100, bl: { x: -11, y: 1 }, bf: 60, drop: 4, x: 8, lean: 38,
      fx: [{ k: 'blur', len: 13 }, { k: 'dust', at: 'bfoot', dir: -1 }] },
    // skids to a stop, leaning back, and dusts off his shoulder pad, still smug
    sr: { ...OFF, fl: { x: 3 }, ff: 104, bl: { x: 12 }, bf: 110, drop: 3.5, lean: -12, x: 2, fa: { at: 'shF', dx: 2, dy: 1 }, fh: 'open', prop: null, prop2: 96,
      ba: [20, 50], face: 'special', head: [-1, 2], vx: 2, fx: [{ k: 'dust', at: 'bfoot', dir: 1 }, { k: 'dust', at: 'ffoot', dir: 1 }] },
    // personality: ball held up high, bouncing, smug grin
    win0: { ...OFF, fl: { x: -5 }, bl: { x: 6 }, drop: 1.5, lean: -4, fa: [150, 170], prop: 150, ba: [40, 110], bh: 'open', face: 'grin' },
    win1: { ...OFF, fl: { x: -5 }, ff: 70, bl: { x: 6 }, bf: 74, lift: 3, lean: -6, fa: [160, 178], prop: 140, ba: [60, 140], bh: 'open', face: 'special', vy: 2 }
  }
};

// JUSTIN TRUDOUGH: the sunny prime minister. Tall and slim: a huge wavy dark-brown hair swoop, a bright toothy
// smile, a slim navy suit with a red tie and a tiny red lapel pin, loud striped socks flashing at the ankles; a
// hockey stick.
// Reads from the silhouette (hair swoop + hockey stick) and three colours: navy suit, red tie, the striped socks
// (team teal is one of the sock stripes).
// Special EMERGENCIES ACT: swaps the stick for a giant official rubber stamp (`pstate: 'stamp'`): raises it (sw0,
// sw1), slams it down (ss0, ss1: the debit-card ice block is the effects module's), blows on the stamp (sr).

const STICK = {
  carry: 214,
  tip: 27,
  parts: [
    // hockey stick: taped knob, wooden shaft, black-taped blade angled off the heel
    [-3.5, -0.5, -1.1, 1.1, '#eef2f7', '!stamp'],
    [-3.5, -0.5, -1.1, -0.4, '#b3c1d9', '!stamp'],
    [-0.5, 22, -0.9, 0.9, '#9a5a2c', '!stamp'],
    [-0.5, 22, -0.1, 0.9, '#e0a860', '!stamp'],
    { poly: [[20.5, -0.9], [22.6, -1.1], [28, 5.2], [27, 7], [25, 6.4]], c: '#26262f', when: '!stamp' },
    { poly: [[21.5, 0], [22.6, -0.6], [27.6, 5.4], [26.8, 6.2]], c: '#454758', when: '!stamp' },
    // the giant official rubber stamp
    { disc: [-1.2, 0, 2.4], c: '#5a3422', when: 'stamp' },
    { disc: [-1.6, 0.6, 1.2], c: '#8a5a3a', when: 'stamp' },
    [-0.5, 9, -1.2, 1.2, '#6a4026', 'stamp'],
    [-0.5, 9, 0.2, 1.2, '#a8703e', 'stamp'],
    [9, 10.6, -3.4, 3.4, '#5a3422', 'stamp'],
    [10.6, 16, -6, 6, '#a81c2c', 'stamp'],
    [10.6, 16, 3.4, 6, '#e8404c', 'stamp'],
    [10.6, 16, -6, -4.6, '#6a1020', 'stamp'],
    [16, 17.8, -5.6, 5.6, '#2e1a22', 'stamp'],
    [16, 17.8, 2.8, 5.6, '#4a2a32', 'stamp']
  ]
};

const HEAD = {
  anchor: [10, 25],
  centre: [15, 15],
  pal: {
    H: '#8a5a3c', h: '#4a2e24', g: '#2e1c18', G: '#22161a', // dark brown waves, chestnut light
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#33201c', m: '#9a4a48', M: '#4a1a22', t: '#e8707a', W: '#ffffff'
  },
  faces: {
    neutral: [
      '.........ghhg..gghhg....',
      '.......gghHHhgghHHHhg...',
      '.....gghHhhhhhHHhhhHhg..',
      '....ghHhhhhgghHhhhhHHhg.',
      '...ghHhhhgghHhhhhhhhHHhg',
      '..ghhhhhghhhhhhhhhhhhHHg',
      '..ghhhhghhhhhhhhggghhhhg',
      '.ghhhhhhhhhhhhhggddgghg.',
      '.ghhhhhhhhhgdsSSSSSdhhg.',
      '.gghhhhhhhgdsSSSSSSSdhg.',
      '.gghhhhhhgdssSSSSSSSsg..',
      '..ghhhhhgdssssbbbbsssbb.',
      '..gghhhhgdsssssssssssss.',
      '..gghdSDdssssdwkssssskw.',
      '..ggdSsDdssssddssssSSss.',
      '..ggdSsDdssssssssssSSsss',
      '...gdDsdsssssssssssSSss.',
      '...gddDssssssssssdDdSs..',
      '....ddssssssssssssssss..',
      '....dssssdsssssssssd....',
      '....dsssssmmmmmmmmss....',
      '....dsssssmWWWWWWmss....',
      '.....dssssmWWWWWmss.....',
      '.....dsssssmmmmmss......',
      '......dsssssssssss......',
      '......ddsssssSSss.......',
      '.......dddsssssd........',
      '.........ddddd..........'
    ],
    blink: { on: 'neutral', put: [[14, 13, 'dd'], [21, 13, 'dd']] },
    effort: { on: 'neutral', put: [[14, 11, 'sbbbb'], [21, 11, 'bs'], [10, 20, 'mmmmmmmm', 'mWWWWWWm', 'smmmmmms', ' ssssss ']] },
    hurt: { on: 'neutral', put: [[16, 10, 'bb'], [14, 11, 'bbss'], [21, 10, 'b'], [21, 11, 'sb'], [14, 13, 'kk'], [21, 13, 'kk'], [10, 20, 'ssmmmmss', 'smMMMMms', 'ssmMMmss', '  ssss  ']] },
    dizzy: { on: 'neutral', put: [[14, 13, 'kw'], [21, 13, 'wk'], [10, 20, 'smmmmmms', 'sssttsss', 'sssttsss', '  ssss  ']] },
    grin: { on: 'neutral', put: [[14, 13, 'kk'], [21, 13, 'kk'], [9, 19, 'm        m', 'mmmmmmmmmm', 'mWWWWWWWWm', ' mWWWWWWm', '  mmmmmm']] },
    special: { on: 'neutral', put: [[14, 11, 'sbbbb'], [21, 11, 'bs'], [14, 13, 'Wk'], [10, 20, 'mmmmmmmm', 'mWWWWWWm', 'smWWWWms', '  mmmm  ']] },
    blow: { on: 'neutral', put: [[14, 13, 'dd'], [21, 13, 'dd'], [10, 20, 'ssssssss', 'sssmmsss', 'sssmMmss', '   ss   ']] }
  }
};

// loud striped socks between the trouser hem and the shoe, painted over the lower shin
const SOCK = ['#ff4d8a', '#ffd23f', '#2ec4c6'];
const SOCKSH = ['#c02a64', '#c8a020', '#1a8f96'];
function socks(g, K) {
  const legs = [K.legF, K.legN];
  for (let li = 0; li < 2; li += 1) {
    const L = legs[li], far = li === 0, [ax, ay] = L.a, [kx, ky] = L.k;
    const len = Math.hypot(kx - ax, ky - ay) || 1, ux = (kx - ax) / len, uy = (ky - ay) / len;
    for (let y = Math.floor(Math.min(ay, ky)) - 3; y <= Math.ceil(Math.max(ay, ky)) + 3; y += 1) {
      for (let x = Math.floor(Math.min(ax, kx)) - 3; x <= Math.ceil(Math.max(ax, kx)) + 3; x += 1) {
        const t = (x - ax) * ux + (y - ay) * uy, e = (x - ax) * -uy + (y - ay) * ux;
        if (t < 1.4 || t > 4.6 || Math.abs(e) > 2.3) continue;
        if (far) { // the near leg is already painted in front: keep the far sock behind it
          const N = K.legN, dx = N.a[0] - N.k[0], dy = N.a[1] - N.k[1], l2 = dx * dx + dy * dy;
          const q = Math.max(0, Math.min(1, ((x - N.k[0]) * dx + (y - N.k[1]) * dy) / (l2 || 1)));
          if (Math.hypot(x - (N.k[0] + dx * q), y - (N.k[1] + dy * q)) < 3.4) continue;
        }
        g.px(x, y, (far ? SOCKSH : SOCK)[Math.floor(t - 1.4) % 3]);
      }
    }
  }
}

const STAMP = { pstate: 'stamp' };

export default {
  name: 'JUSTIN TRUDOUGH',
  build: 'tall',
  body: { chest: [5.6, 6], sh: [6.6, 5.4], waist: [4.4, 4.8], hip: [4.8, 4.8], arm: [2.6, 2.2, 2], leg: [3, 2.5, 2.1], hand: 2.5 },
  style: 'bat',
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    suit: ['#141830', '#232a4a', '#36426c', '#5364a0'],
    shirt: ['#8f9bb8', '#c3cee0', '#eef2f7', '#ffffff'],
    tie: ['#6a1020', '#a81c2c', '#d8303c', '#ff7070'],
    shoes: ['#2a1612', '#4a2a1e', '#74482e', '#a87448']
  },
  outfit: {
    top: { kind: 'suit', mat: 'suit', shirt: 'shirt' },
    tie: { mat: 'tie', len: 9 },
    legs: { kind: 'pants', mat: 'suit' },
    shoes: { mat: 'shoes', sole: '#d9cfbb' },
    decals: [{ at: [-1, 2], w: 1, h: 1, c: '#e8303c' }] // tiny red lapel pin
  },
  head: HEAD,
  prop: STICK,
  extra(g, K, P, phase) { if (phase === 'body') socks(g, K); },
  poses: {
    // hockey ready stance: knees bent, blade on the street, top hand at the hip, bottom hand down the shaft
    idle: { fl: { x: -6 }, bl: { x: 7 }, lean: 10, fa: { at: 'hip', dx: 3, dy: 3 }, ba: { at: 'prop:9' }, over: 'bh', under: false },
    idle0: { drop: 3, prop: 42 }, idle1: { drop: 3, prop: 42 }, idle3: { drop: 2, prop: 43 },
    idle2: { drop: 2, prop: 44, fx: [{ k: 'glint', at: ['face', -1, -5], r: 2 }] }, // the smile sparkles
    walk: { fa: { at: 'hip', dx: 4, dy: 3 }, ba: { at: 'prop:9' }, over: 'bh', under: false, prop: 46, lean: 9 },
    stun0: { prop: 60 }, stun1: { prop: 34 },
    win0: { fx: [{ k: 'glint', at: ['face', -1, -5], r: 3 }] },
    win1: { fx: [{ k: 'glint', at: ['face', 0, -4], r: 2 }] },
    // special EMERGENCIES ACT
    sw0: { ...STAMP, fl: { x: -5 }, bl: { x: 6 }, drop: 2, lean: -8, x: -1, fa: { at: 'shN', dx: 2, dy: 1 }, ba: { at: 'prop:3' }, over: 'bh', prop: 252, under: true, face: 'special', fx: [] },
    sw1: { ...STAMP, fl: { x: -6 }, bl: { x: 6 }, drop: 3, lean: -16, x: -2, fa: { at: 'head', dx: -5, dy: 3 }, ba: { at: 'prop:3' }, over: 'bh', prop: 228, under: true, face: 'special', fx: [{ k: 'glint', at: 'tip', r: 3 }] },
    ss0: { ...STAMP, fl: { x: -9, y: 0.3 }, ff: 62, bl: { x: 10 }, drop: 6, lean: 26, x: 5, fa: { at: [16, 22] }, ba: { at: 'prop:3' }, over: 'bh', prop: 30, under: false, face: 'effort', vx: 4, fx: [{ k: 'arc', at: 'chest', r: 22, a0: 200, a1: 40, w: 5 }] },
    ss1: { ...STAMP, lift: 0, fl: { x: -9, y: 0.3 }, ff: 62, bl: { x: 10 }, drop: 8, lean: 30, x: 5, fa: { at: [17, 18] }, ba: { at: 'prop:3' }, over: 'bh', prop: 8, under: false, face: 'effort', vx: 0, fx: [{ k: 'dust', at: 'tip', dir: 1 }, { k: 'dust', at: 'tip', dir: -1 }] },
    sr: { ...STAMP, fl: { x: -4 }, bl: { x: 6 }, drop: 1, lean: -4, fa: { at: 'waist', dx: 12, dy: 0 }, ba: { at: 'hip', dx: 2, dy: 3, bend: 'back' }, over: '', prop: 112, under: false, face: 'blow', fx: [{ k: 'waves', at: ['face', 5, -5], ang: 140, n: 2, r: 2, gap: 3 }] }
  }
};

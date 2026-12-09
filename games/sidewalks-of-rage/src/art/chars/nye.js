// BILL WHY: the science-show host. Lanky and animated: swept-up salt-and-pepper hair, a long lean face, a big
// grin, THE bow tie (red), a light-blue lab coat over a white shirt, a bubbling green flask held up like an exhibit.
// Reads from the silhouette (swept hair + long coat + flask held out) and three colours: sky-blue coat, red bow
// tie, green flask (team teal on the pens).
// Special CONSIDER THE FOLLOWING (grab): fans out a stack of masks (sw0, sw1), lunges (ss0, ss1), straps mask after
// mask over the victim's head (sh0, sh1), then straightens his bow tie (sr). The flask is swapped for the masks
// with `pstate: 'masks'`.

const RAD = Math.PI / 180;
// one face mask of a fanned stack: a card at distance d from the grip, tilted a degrees off the prop axis
function mask(d, a, c, c2) {
  const cu = Math.cos(a * RAD), cv = Math.sin(a * RAD);
  const box = (hu, hv, ou = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [d * cu + ou * cu + cu * hu * i - cv * hv * j, d * cv + ou * cv + cv * hu * i + cu * hv * j]);
  return [
    { poly: box(2.5, 3.5), c, when: 'masks' },
    { poly: box(0.45, 2.9, -0.3), c: c2, when: 'masks' } // pleat
  ];
}

const FLASK = {
  carry: 180,
  tip: 12,
  parts: [
    { taper: [-1.5, 7, 4.3, 1.6], c: '#6f93ad', when: '!masks' },               // glass edge
    { taper: [-1.2, 7, 3.5, 1], c: '#d4e8f4', when: '!masks' },                 // glass
    { taper: [-1, 3.6, 3.3, 2.1], c: '#3fbf72', when: '!masks' },               // the green stuff
    { taper: [-1, 3.6, 1.2, 0.6], v: 1.8, c: '#b4f7c4', when: '!masks' },
    [3.2, 3.9, -2.2, 2.2, '#2a8a5c', '!masks'],
    [7, 10.2, -1.2, 1.2, '#6f93ad', '!masks'],                                   // neck
    [7, 10.2, -0.4, 0.6, '#eaf4fb', '!masks'],
    [10.2, 11, -1.8, 1.8, '#eaf4fb', '!masks'],                                  // rim
    { disc: [12.3, 0.2, 1.4], c: '#7cf0a8', when: '!masks' },                   // bubbling over
    { disc: [14.2, -0.6, 1.1], c: '#b4f7c4', when: '!masks' },
    { disc: [15.8, 0.4, 0.8], c: '#e4fff0', when: '!masks' },
    ...mask(5.5, -38, '#f4a6c0', '#c06a8a'),
    ...mask(6, -13, '#2ec4c6', '#1a8f96'),
    ...mask(6, 13, '#9ed8f0', '#5fa8d0'),
    ...mask(5.5, 38, '#eef2f7', '#9aa6ba')
  ]
};

const HEAD = {
  anchor: [10, 24],
  centre: [15, 14],
  pal: {
    H: '#e2dcd2', h: '#aaa094', g: '#76695e', G: '#4a3e3c', // salt-and-pepper, swept up and back
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#5a4a40', m: '#8a4444', M: '#4a1a22', t: '#e8707a', W: '#fff8ee'
  },
  faces: {
    neutral: [
      '.............ghhg......',
      '..........gghhHHhg.....',
      '........gghhHHHHHHg....',
      '......gghhhHHhhhHHHg...',
      '....gghhhhHHhhhhhhHHg..',
      '...ghhhhhHHhhhhhhhhHHg.',
      '..ghhhhhhhhhhhhhhggghhg',
      '..ghHhhhhhhhhhgdSSSdgg.',
      '.ghHhhhhhhhhhgdsSSSSSs.',
      '.ghhhhhhhhhhgdssSSSSSs.',
      '.gghhhhhhhhgdsbbbsssbbs',
      '..gghhhhhhgdsssssssssss',
      '..gghdSDdgdssdwksssskws',
      '..ggdSsDdgdssddssssSSs.',
      '..ggddsDddsssssssssSSs.',
      '...gddDdsssssssssssSSss',
      '...gddDsssssssssssdDdS.',
      '....dddssssssssssssss..',
      '....dsssssdssssssssd...',
      '....dssssssmmmmmmmmss..',
      '....dssssssmWWWWWWmss..',
      '.....dssssssmWWWWmss...',
      '.....dsssssssmmmmss....',
      '......dssssssssSSs.....',
      '......ddsssssssss......',
      '.......dddsssssd.......',
      '.........ddddd.........'
    ],
    blink: { on: 'neutral', put: [[14, 12, 'dd'], [20, 12, 'dd']] },
    effort: { on: 'neutral', put: [[13, 10, 'ssbbb'], [20, 10, 'bs'], [11, 19, 'mmmmmmmm', 'mWWWWWWm', 'smmmmmms', ' ssssss ']] },
    hurt: { on: 'neutral', put: [[16, 9, 'b'], [14, 10, 'bbs'], [20, 9, 'b'], [20, 10, 'sb'], [14, 12, 'kk'], [20, 12, 'kk'], [11, 19, 'ssmmmmss', 'smMMMMms', 'ssmMMmss', '  ssss  ']] },
    dizzy: { on: 'neutral', put: [[14, 12, 'kw'], [20, 12, 'wk'], [11, 19, 'smmmmmms', 'sssttsss', 'sssttsss', '  ssss  ']] },
    grin: { on: 'neutral', put: [[14, 12, 'kk'], [20, 12, 'kk'], [10, 18, 'm        m', 'mmmmmmmmmm', 'mWWWWWWWWm', ' mWWWWWWm', '  mmmmmm']] },
    special: { on: 'neutral', put: [[14, 9, 'bbb'], [14, 10, 'sss'], [20, 9, 'bb'], [20, 10, 'ss'], [14, 12, 'Wk'], [11, 19, 'smmmmmms', 'mMMMMMMm', 'smMMMMms', '  mmmm  ']] }
  }
};

// THE bow tie, tied at the collar in the coat's opening (painted on the body, under the chin)
const BOW = [
  'Rl...lR',
  'RRlKlRR',
  'RRdKdRR',
  'Rd...dR'
];
const BOWC = { R: '#d8303c', l: '#ff8080', d: '#8a1424', K: '#5a0c18' };

const MASKS = { pstate: 'masks' };

export default {
  name: 'BILL WHY',
  build: 'tall',
  body: { chest: [5.4, 5.8], sh: [6.2, 5.2], waist: [4.4, 4.8], hip: [4.8, 4.8], arm: [2.5, 2.1, 1.9], leg: [2.9, 2.4, 2], hand: 2.4 },
  style: 'hold',
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    coat: ['#3d6e9e', '#5f9ccc', '#94cdf0', '#d4eeff'],
    shirt: ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff'],
    pants: ['#1c2238', '#2e3654', '#444f74', '#64709a'],
    shoes: ['#2a1612', '#4a2a1e', '#74482e', '#a87448']
  },
  outfit: {
    top: { kind: 'tee', mat: 'shirt' },
    coat: { mat: 'coat', len: 9, open: 3 },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#d9cfbb' },
    decals: [
      { at: [-3.5, 4], w: 3, h: 1, c: 'coat.1' }, // breast pocket
      { at: [-3, 2.5], w: 1, h: 2, c: '#2ec4c6' }, // pens
      { at: [-1.5, 3], w: 1, h: 1, c: '#ffd23f' }
    ]
  },
  head: HEAD,
  prop: FLASK,
  extra(g, K, P, phase) {
    if (phase !== 'body' || P.back) return;
    // the spot where the rig ties a tie: front shoulder half-width - 1.2 - coat.open / 2 + 0.2, just under the collar
    const sc = 5.2 - 1.2 - 3 / 2 + 0.2;
    const cx = K.N[0] + K.X1[0] * sc - K.U1[0] * 1.2, cy = K.N[1] + K.X1[1] * sc - K.U1[1] * 1.2;
    BOW.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      const dx = i - 3, dy = j - 1;
      g.px(cx + K.X1[0] * dx - K.U1[0] * dy, cy + K.X1[1] * dx - K.U1[1] * dy, BOWC[ch]);
    }));
  },
  poses: {
    // the exhibit: flask held out and tilted toward the audience, the other hand on the hip
    idle: { fa: [30, 98], ba: { at: 'hip', dx: 2, dy: 3, bend: 'back' } },
    idle0: { prop: 146 }, idle1: { prop: 146 }, idle2: { prop: 148 }, idle3: { prop: 147 },
    walk: { fa: [30, 96], prop: 144 },
    l1w: { fa: [30, 98], prop: 150 }, l1s: { fa: [34, 100], prop: 138 },
    // special CONSIDER THE FOLLOWING: the masks fanned out like a hand of cards (sw0), wound back high (sw1)
    sw0: { ...MASKS, fl: { x: -5 }, bl: { x: 6 }, drop: 1.5, lean: -6, fa: [84, 104], prop: 100, under: false, ba: [40, 150], bh: 'open', face: 'special', fx: [] },
    sw1: { ...MASKS, fl: { x: -6 }, bl: { x: 6 }, drop: 2.5, lean: -12, x: -2, fa: [192, 218], prop: 218, under: true, ba: [60, 130], bh: 'open', face: 'special', fx: [{ k: 'glint', at: ['tip', 0, 2], r: 3 }] },
    ss0: { ...MASKS, fl: { x: -10, y: 0.3 }, ff: 60, bl: { x: 11 }, drop: 4, lean: 24, x: 6, fa: [96, 100], stretch: { fa: 1.2 }, prop: 104, ba: [86, 96], bh: 'open', face: 'effort', vx: 5, fx: [{ k: 'lines', at: 'hip', ang: 90, n: 3, len: 10, gap: 5 }] },
    ss1: { ...MASKS, fl: { x: -9 }, bl: { x: 10 }, drop: 3.5, lean: 12, x: 5, fa: [86, 94], prop: 98, ba: [78, 100], bh: 'open', face: 'effort', vx: 1, fx: [] },
    // the hold: masks pressed on the face 11 px ahead, the elastic hauled round the back of the head
    sh0: { ...MASKS, fl: { x: -8 }, bl: { x: 5 }, drop: 2, lean: -14, x: -2, fa: { at: [13, 46] }, prop: 112, ba: { at: [16, 55] }, bh: 'open', face: 'special', head: [0, 3], fx: [],
      cords: [{ pts: ['bhand', [22, 54], [23, 46], 'fhand'], w: 0.7, mat: '#eef2f7' }] },
    sh1: { ...MASKS, fl: { x: -8 }, bl: { x: 5 }, drop: 3, lean: -18, x: -3, fa: { at: [12, 43] }, prop: 96, ba: { at: [18, 52] }, bh: 'open', face: 'effort', fx: [],
      cords: [{ pts: ['bhand', [23, 50], [22, 43], 'fhand'], w: 0.7, mat: '#9ed8f0' }] },
    // science wins: the flask held high, bubbling over
    win0: { prop: 184, fx: [{ k: 'drop', at: 'tip', ang: 200, n: 3, c: '#7cf0a8', c2: '#2a9a6c' }] },
    win1: { prop: 176, fx: [{ k: 'drop', at: 'tip', ang: 150, n: 3, c: '#b4f7c4', c2: '#3fbf72' }, { k: 'glint', at: ['tip', 0, 2], r: 2 }] },
    // the pay-off: the victim is tossed away (the game's job) while he straightens his bow tie, pleased
    sr: { prop: null, fl: { x: -4 }, bl: { x: 6 }, drop: 1, lean: -4, fa: { at: 'neck', dx: 5, dy: -1 }, ba: { at: 'neck', dx: 6, dy: -2 }, fh: 'open', bh: 'open', face: 'blink', head: [0, 5], fx: [] }
  }
};

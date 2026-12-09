// GOV. POWERPOINT: the daily-briefing presenter. Stocky and square: short dark hair combed back and greying at the
// temples, heavy brows, a smug half-smirk, a broad jaw; jacket off, white shirt with rolled sleeves, a long dark tie;
// a roll-up projector screen on a pole (the club) showing the chart (a red spike and the green flattened curve), and
// a slide clicker in the other hand. Wins clutching a little gold award for his briefings.
// Reads from the silhouette (square head + the screen on its pole) and three colours: white shirt, navy tie and
// trousers, the green curve (team teal on the clicker button and the pen).
// Special FLATTEN THE CURVE (slam): crouches (sw0, sw1), leaps and belly-flops flat in the air (ss0, ss1: the
// green foam mountain is the effects module's), gets up brushing off his shirt (sr).

const SCREEN = {
  carry: 150,
  tip: 30,
  parts: [
    [-3, 17, -0.7, 0.7, '#7d8698'],            // pole
    [-3, 17, 0.1, 0.7, '#c4ccdb'],
    [-3.5, -2, -1, 1, '#26262f'],              // rubber foot
    [15, 18, -8.5, 8.5, '#2a2d3c'],            // the screen case (the roll)
    [15.8, 17.2, -8.5, 8.5, '#4a4f66'],
    [16.6, 17.2, -8.5, 8.5, '#6c728c'],
    [18, 30, -7.5, 7.5, '#b3c1d9'],            // the pulled-up screen
    [18, 29.4, -6.9, 7.5, '#edf1f7'],
    [18, 29.4, 6.4, 7.5, '#ffffff'],
    [29.4, 30.6, -7.8, 7.8, '#2a2d3c'],        // top bar
    [20, 20.6, -5.8, 5.8, '#9aa6ba'],          // chart: base axis
    [20, 28.4, 5.2, 5.8, '#9aa6ba'],           //        value axis
    { oval: [20.6, 1.2, 7.4, 1.9], c: '#ff6f7a', clip: [20.6, 30, -6, 6] },   // the spike nobody wants
    { oval: [20.6, -0.6, 3.6, 5.2], c: '#3fb84a', clip: [20.6, 30, -6, 6] },  // the flattened curve
    { oval: [20.6, -0.6, 2.8, 4.4], c: '#7ee070', clip: [20.6, 30, -6, 6] }
  ]
};

const CLICKER = {
  carry: 96,
  tip: 5,
  parts: [
    [-1.5, 5, -1, 1, '#26262f', '!award'],
    [-1.5, 5, 0.3, 1, '#454758', '!award'],
    [2.6, 3.6, 0, 1, '#2ec4c6', '!award'],              // the button
    [4.4, 5, -0.4, 0.4, '#ff4d5a', '!award'],           // laser LED
    // win frames: a little gold award for the briefings (a generic statuette, arms up)
    [-1.5, 1, -2.2, 2.2, '#8a6a20', 'award'],
    [-1.5, 1, 0.8, 2.2, '#c8a020', 'award'],
    [1, 6, -1, 1, '#d8ac28', 'award'],
    [1, 6, 0.2, 1, '#ffe680', 'award'],
    { disc: [7.2, 0, 1.5], c: '#ffd23f', when: 'award' },
    { poly: [[5, 0.4], [8.6, 3.4], [9.2, 2.6], [6, 0]], c: '#ffd23f', when: 'award' },
    { poly: [[5, -0.4], [8.6, -3.4], [9.2, -2.6], [6, 0]], c: '#c8a020', when: 'award' }
  ]
};

const HEAD = {
  anchor: [11, 21],
  centre: [15, 12],
  pal: {
    H: '#6e5a52', h: '#3e302e', g: '#2a2022', // dark brown hair
    E: '#9c9aa6', e: '#6c6a78',               // grey at the temples
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#2a1e20', m: '#8a4444', M: '#4a1a22', t: '#e8707a', W: '#fff8ee'
  },
  faces: {
    neutral: [
      '.......ghhhhhhhhg......',
      '.....ghhhHHHHhhhhhg....',
      '....gghhHHHHHHHHHhhg...',
      '...ghhhhhhhhhhhhhhhhg..',
      '..ghhhHHHHHhhhhhhhhhhg.',
      '..ghhhhhhhhhhhgdSSSSSs.',
      '.gghhhhhhhhhgdsSSSSSSs.',
      '.gghhhhhhheEdssSSSSSss.',
      '.ggghhhheEdsbbbbsssSbbb',
      '.ggghheEedsSsbbbbbsbbbs',
      '.ggghhheedDsdwkdsSdkws.',
      '.gggeedSDdsssddssSSsds.',
      '..ggeedsDdssssssssSSSss',
      '..ggedDSDdsssssssssSSss',
      '...gedDDdssssssssdDDds.',
      '...gddddssssssdssssmm..',
      '....dsssssssdmmmmmmsd..',
      '....dssssssssdssSSSsd..',
      '....dssssssssssssssd...',
      '....ddsssssssssSSSsd...',
      '.....dssssssssssdsd....',
      '.....ddssssssssssdd....',
      '......ddddssssssdd.....',
      '........dddddddd.......'
    ],
    blink: { on: 'neutral', put: [[13, 10, 'dd'], [19, 10, 'dd']] },
    effort: { on: 'neutral', put: [[12, 8, 'ssss'], [12, 9, 'sbbbbbb'], [20, 8, 'sss'], [12, 15, 'ssdssssss', 'dsmWWWWmd', 'sdsmmmmsd']] },
    hurt: { on: 'neutral', put: [[12, 8, 'sssbbs'], [12, 9, 'bbbsss'], [13, 10, 'kk'], [19, 10, 'kk'], [12, 15, 'ssdssssss', 'dssmmmmsd', 'sdmMMMMmd'], [14, 18, ' mmmm ']] },
    dizzy: { on: 'neutral', put: [[13, 10, 'kw'], [19, 10, 'wk'], [12, 15, 'ssdssssss', 'dsmmssmmd', 'sdsssttsd']] },
    grin: { on: 'neutral', put: [[13, 10, 'kk'], [13, 11, 'ss'], [19, 10, 'kk'], [12, 15, 'smdsssssm', 'dmWWWWWWm', 'sdmmmmmmd']] },
    special: { on: 'neutral', put: [[12, 8, 'ssss'], [12, 9, 'sbbbbbb'], [20, 8, 'sss'], [13, 10, 'wk'], [12, 15, 'ssdssssss', 'dsmmmmmmd', 'sdmMMMMmd'], [14, 18, ' mmmm ']] }
  }
};

const OFF = { prop: null, prop2: null, under: false, stretch: {}, over: '' };

export default {
  name: 'GOV. POWERPOINT',
  build: 'std',
  body: { chest: [7, 7.4], sh: [7.4, 6.4], waist: [5.8, 6.2], hip: [5.6, 5.6], arm: [3.1, 2.6, 2.3], leg: [3.4, 2.8, 2.3], hand: 2.9 },
  style: 'swing',
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    shirt: ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff'],
    tie: ['#0b0d1e', '#161b36', '#262e52', '#3e4c82'],
    pants: ['#141830', '#232a4a', '#36426c', '#5364a0'],
    shoes: ['#0b0a12', '#17171f', '#26262f', '#454758']
  },
  outfit: {
    top: { kind: 'tee', mat: 'shirt', sleeve: 'short' },
    tie: { mat: 'tie', len: 11, w: 1.3 },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#6a5446' },
    belt: '#1a1622',
    decals: [
      { at: [-4, 4], w: 3, h: 1, c: 'shirt.1' }, // breast pocket
      { at: [-3, 2.5], w: 1, h: 2, c: '#2ec4c6' } // pen
    ]
  },
  head: HEAD,
  prop: SCREEN,
  prop2: CLICKER,
  poses: {
    // presenting: the screen held up clear of the face, the clicker aimed at it
    idle: { fa: [60, 120], ba: { at: 'chest', dx: 7, dy: -1 }, prop2: 136 },
    idle0: { prop: 142 }, idle1: { prop: 142 }, idle2: { prop: 144 }, idle3: { prop: 143, prop2: 142, fx: [{ k: 'glint', at: 'tip2', r: 2, c: '#ff9aa0' }] },
    walk: { fa: [58, 118], prop: 140 },
    stun0: { prop: 104 }, stun1: { prop: 84 },
    // special FLATTEN THE CURVE
    sw0: { ...OFF, fl: { x: -4 }, bl: { x: 6 }, drop: 6, lean: 22, x: -1, fa: [-70, -40], ba: [-60, -30], face: 'effort' },
    sw1: { ...OFF, fl: { x: -5 }, bl: { x: 5 }, drop: 8, lean: 30, x: -2, fa: [-110, -80], ba: [-100, -70], fh: 'open', bh: 'open', face: 'special' },
    ss0: { ...OFF, fl: [-100, -96], bl: [-84, -80], lift: 14, lean: 84, x: -4, fa: [52, 70], ba: [62, 76], fh: 'open', bh: 'open', face: 'special', vx: 4, fx: [{ k: 'lines', at: 'hip', ang: 90, n: 3, len: 10, gap: 4 }] },
    ss1: { ...OFF, fl: [-96, -90], bl: [-80, -76], lift: 8, lean: 88, x: -4, fa: [44, 84], ba: [30, 50], fh: 'open', bh: 'open', face: 'hurt', vx: 1, fx: [{ k: 'dust', at: 'chest', dir: 1 }, { k: 'dust', at: 'hip', dir: -1 }] },
    sr: { ...OFF, fl: { x: -4 }, bl: { x: 7 }, drop: 4, lean: 10, fa: { at: 'chest', dx: 4, dy: -3 }, fh: 'open', ba: { at: 'hip', dx: 3, dy: 2, bend: 'back' }, face: 'blink', head: [1, -1], fx: [{ k: 'dust', at: ['chest', 6, -4], dir: 1, c: '#5fd35a' }] },
    // the briefing was a triumph: screen up, award clutched
    win0: { pstate: 'award', prop: 180, ba: { at: 'waist', dx: 8, dy: 2 }, over: 'ba', prop2: 172 },
    win1: { pstate: 'award', prop: 184, ba: { at: 'waist', dx: 9, dy: 4 }, over: 'ba', prop2: 166, fx: [{ k: 'glint', at: 'tip2', r: 3, c: '#fff0a0' }] }
  }
};

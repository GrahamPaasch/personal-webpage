// RAND BRAWL: the hearing-room gadfly. A big helmet of tight sandy-grey curls (THE cue), raised sceptical brows,
// slight build in a grey senate suit with a red tie; swats with a rolled-up hearing transcript.
// Reads from the silhouette (curly round head + paper roll) and three colours: sandy curls, grey suit, red tie
// (team orange on the transcript's rubber band and his lapel pin).
// Special GAIN OF FUNCTION (self buff): unrolls the transcript and reads it aloud, finger raised (sw0, sw1), then
// flexes and roars as he powers up (ss0, ss1, sh0, sh1); the game scales the sprite up as the buff stacks.

const TRANSCRIPT = {
  carry: 150,
  tip: 14,
  parts: [
    // rolled: a fat paper tube with an orange rubber band
    [-2, 14, -2.3, 2.3, '#c3cee0'],
    [-2, 14, 0.6, 2.3, '#f4f6fa'],
    [-2, 14, -2.3, -1.5, '#8f9bb8'],
    [12.6, 14, -2.3, 2.3, '#dfe6f0'],
    [13.4, 14, -0.6, 0.6, '#8f9bb8'],
    [5, 6.4, -2.5, 2.5, '#f0842c'],
    [5, 6.4, 1, 2.5, '#ffb070']
  ]
};

// the same transcript unrolled (special frames only): hangs from the top roller in the far hand
const SHEET = {
  carry: 0,
  tip: 24,
  parts: [
    [-1.2, 1.2, -3.6, 3.6, '#c3cee0'],
    [1.2, 22, -3, 3, '#edf1f7'],
    [1.2, 22, 2, 3, '#ffffff'],
    [1.2, 22, -3, -2.4, '#b3c1d9'],
    [3, 3.9, -2, 1.5, '#9aa6ba'], [5, 5.9, -2, 0.5, '#9aa6ba'], [7, 7.9, -2, 2, '#9aa6ba'],
    [9, 9.9, -2, 1, '#9aa6ba'], [11, 11.9, -2, 1.5, '#9aa6ba'], [13, 13.9, -2, 0, '#9aa6ba'],
    [15, 15.9, -2, 2, '#9aa6ba'], [17, 17.9, -2, 1, '#9aa6ba'],
    [20, 24, -3.4, 3.4, '#c3cee0'], [20, 24, 1, 3.4, '#f4f6fa'], [20, 24, -3.4, -2.4, '#8f9bb8']
  ]
};

const HEAD = {
  anchor: [11, 22],
  centre: [16, 14],
  pal: {
    H: '#e8ddc4', h: '#bfb092', g: '#908268', G: '#655a4a', // sandy-grey curls: light from the upper left
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#5c4a3a', m: '#9a4a48', M: '#4a1620', t: '#e8707a', W: '#ffffff'
  },
  faces: {
    neutral: [
      '.........HH..Hh.Hh......',
      '.......hhHhgHhghhghhg...',
      '.....HhHHhHHhHHhHHgHhg..',
      '...hHhgHhghhghhghhghggh.',
      '..hHHhHHhHHhHHgHhgHhgHh.',
      '..gHhghhghhghhghgghgghgG',
      '.HHhHHhHHhHHgHhgHhgHhgHh',
      '.hhghhghhghgghgghgghgGhg',
      '.HhHHgHHgHhgdsSSSSSSgHhg',
      '.hghhghgghgdsSSSSSSSSsgG',
      '.HHgHhgHhgHdsbbSSSSSSSs.',
      '.hgghgghggdsbssbssbbbbs.',
      '.hgdsdhggddsdwksssSswks.',
      '.gdSDsdgGdsSSssssSSsssS.',
      '.HdSDDdgddsSsssssssSsSSs',
      '..gdDddssssssssssssdDDs.',
      '..ggdddsssssssssssssms..',
      '...ggdddssssssmmmmmms...',
      '....hddsssssssssdddss...',
      '.....ddsssssssssSSSs....',
      '......ddssssssssSSSs....',
      '.......ddsssssssSss.....',
      '........dddssssssd......',
      '..........dddddd........'
    ],
    blink: { on: 'neutral', put: [[13, 12, 'dd'], [20, 12, 'dd']] },
    effort: { on: 'neutral', put: [[12, 10, 'bbSS'], [12, 11, 'ssbb'], [18, 10, 'SSbb'], [18, 11, 'bbss'], [20, 16, 's'], [14, 17, 'mwwwwm'], [15, 18, 'mmmm']] },
    hurt: { on: 'neutral', put: [[12, 10, 'SSbb'], [12, 11, 'bbss'], [18, 10, 'bbSS'], [18, 11, 'ssbb'], [13, 12, 'kk'], [20, 12, 'kk'], [20, 16, 's'], [15, 16, 'mmm'], [14, 17, 'mMMMms'], [15, 18, 'mmm ']] },
    dizzy: { on: 'neutral', put: [[13, 12, 'kw'], [20, 12, 'wk'], [13, 10, 'SS'], [12, 11, 'sbbs'], [20, 16, 's'], [14, 17, 'smmmms'], [15, 18, 'mtt']] },
    grin: { on: 'neutral', put: [[13, 12, 'kk'], [20, 12, 'kk'], [14, 16, 'mmmmmmm'], [14, 17, 'wwwwwwm'], [15, 18, 'mmmmm']] },
    // the roar of GAIN OF FUNCTION
    special: { on: 'neutral', put: [[12, 10, 'bbSS'], [12, 11, 'ssbb'], [18, 10, 'SSbb'], [18, 11, 'bbss'], [14, 16, 'mmmmmmm'], [14, 17, 'wwwwwwm'], [14, 18, 'MMMMMm'], [15, 19, 'MttM'], [15, 20, 'mmmm']] },
    // reading the transcript aloud: both brows up, mouth mid-word
    lecture: { on: 'neutral', put: [[13, 9, 'bb'], [12, 10, 'bSSb'], [12, 11, 's  s'], [20, 16, 's'], [14, 17, 'smMMms'], [16, 18, 'mm']] },
    lecture2: { on: 'neutral', put: [[13, 9, 'bb'], [12, 10, 'bSSb'], [12, 11, 's  s'], [14, 16, 'mmmmmm'], [14, 17, 'mMMMMm'], [15, 18, 'mMMm'], [16, 19, 'mm']] }
  }
};

const SW = [[-24, -6], [-10, 6], [10, 28], [28, 52], [12, 32], [-8, 10]]; // the rig's walk arm swing
const FINGER = (pose) => [].concat(pose.pstate || []).includes('finger');
const BATON = { ba: { at: 'prop:10' }, over: 'bh', bh: 'open' }; // far palm cradles the roll

export default {
  name: 'RAND BRAWL',
  build: 'std',
  body: { chest: [5.4, 5.8], sh: [5.9, 5], waist: [4.3, 4.7], arm: [2.6, 2.1, 1.9], hand: 2.4 },
  style: 'swing', // one-handed rolled paper: chop / backhand / overhead come from the rig
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    suit: ['#2e3040', '#4a4e62', '#6a7088', '#9298b0'],
    shirt: ['#8f9bb8', '#c3cee0', '#eef2f7', '#ffffff'],
    tie: ['#5a1020', '#9a1c2c', '#d8343f', '#ff7a7a'],
    shoes: ['#1a1012', '#2e1e1c', '#4a3028', '#6e4a3a']
  },
  outfit: {
    top: { kind: 'suit', mat: 'suit', shirt: 'shirt' },
    tie: { mat: 'tie', len: 7 },
    legs: { kind: 'pants', mat: 'suit' },
    shoes: { mat: 'shoes', sole: '#c8b8a0' },
    decals: [{ at: [-3, 2], w: 1, h: 1, c: '#f0842c' }] // lapel pin
  },
  head: HEAD,
  prop: TRANSCRIPT,
  prop2: SHEET,
  poses: {
    all: { prop2: null },
    // at rest he slaps the rolled transcript into his far palm
    idle0: { fa: { at: 'waist', dx: 4, dy: 1 }, prop: 112, ...BATON },
    idle1: { fa: { at: 'waist', dx: 4, dy: 2 }, prop: 104, ...BATON },
    idle2: { fa: { at: 'waist', dx: 4, dy: 2 }, prop: 108, ...BATON },
    idle3: { fa: { at: 'waist', dx: 4, dy: 1 }, prop: 114, ...BATON },
    ...Object.fromEntries(SW.map(([u, f], i) => [`walk${i}`, { fa: [u * 0.8, f * 0.8 + 18], prop: 74 + u * 0.3 }])),
    // special GAIN OF FUNCTION: unroll and read the transcript aloud, finger raised -> flex and roar
    sw0: { fl: { x: -5 }, bl: { x: 6 }, drop: 1, lean: -4, x: -1, prop: null, prop2: 20, ba: { at: 'chest', dx: 11, dy: 4 }, over: 'ba', fa: [172, 186], pstate: 'finger', face: 'lecture', head: [0, 1], fx: [] },
    sw1: { fl: { x: -5 }, bl: { x: 6 }, drop: 1.5, lean: -7, x: -2, prop: null, prop2: 28, ba: { at: 'chest', dx: 11, dy: 5 }, over: 'ba', fa: [180, 178], pstate: 'finger', face: 'lecture2', head: [0, 1], vy: 1, fx: [{ k: 'waves', at: ['face', 9, -4], ang: 96, n: 2, r: 3, gap: 3, spread: 80 }] },
    // the buff kicks in: chest out, both biceps up in front, roaring at the ceiling -> hunched "most muscular" crunch
    ss0: { fl: { x: -9 }, bl: { x: 9 }, drop: 4, lean: -7, x: 0, fa: [58, 176], ba: [76, 170], over: 'ba', prop: null, prop2: null, pstate: [], face: 'special', head: [0, 2], vy: 2, fx: [{ k: 'lines', at: ['shN', -3, 4], ang: 180, n: 3, len: 7, gap: 5 }, { k: 'glint', at: ['fhand', -2, 2], r: 2 }] },
    ss1: { lift: 0, fl: { x: -9 }, bl: { x: 9 }, drop: 5, lean: 13, bend: 12, x: 1, fa: { at: 'waist', dx: 5, dy: -1 }, ba: { at: 'waist', dx: 7, dy: 0 }, over: 'ba', prop: null, prop2: null, pstate: [], face: 'special', head: [1, -1], fx: [{ k: 'lines', at: ['hip', -2, 10], ang: 180, n: 3, len: 8, gap: 6 }, { k: 'dust', at: 'bfoot', dir: 1 }, { k: 'dust', at: 'ffoot', dir: -1 }] },
    sh0: { fl: { x: -9 }, bl: { x: 9 }, drop: 4, lean: -7, x: 0, fa: [62, 178], ba: [80, 172], over: 'ba', prop: null, prop2: null, pstate: [], face: 'special', head: [0, 2], fx: [{ k: 'glint', at: ['bhand', 1, 3], r: 2 }] },
    sh1: { fl: { x: -9 }, bl: { x: 9 }, drop: 5, lean: 11, bend: 10, x: 1, fa: { at: 'waist', dx: 5, dy: 0 }, ba: { at: 'waist', dx: 7, dy: 1 }, over: 'ba', prop: null, prop2: null, pstate: [], face: 'special', head: [1, -1], fx: [{ k: 'lines', at: ['hip', -2, 10], ang: 180, n: 2, len: 6, gap: 8 }] },
    // pay-off: hands on hips, chin up, smug
    sr: { fl: { x: -5 }, bl: { x: 7 }, drop: 1.5, lean: -6, x: 0, fa: { at: 'hip', dx: 1, dy: 1, bend: 'back' }, prop: 14, ba: { at: 'hip', dx: 3, dy: 2, bend: 'back' }, over: '', face: 'grin', head: [0, 1], fx: [] },
    // personality
    held0: { fa: { at: 'chest', dx: 5, dy: 1 }, prop: 100 },
    held1: { fa: { at: 'chest', dx: 6, dy: 2 }, prop: 106 },
    // victory: the transcript held up like a trophy, far fist on the hip
    win0: { fa: [178, 182], prop: 184, ba: { at: 'hip', dx: 3, dy: 2, bend: 'back' }, face: 'grin' },
    win1: { fa: [170, 192], prop: 196, ba: { at: 'hip', dx: 3, dy: 2, bend: 'back' }, face: 'grin' }
  },
  // a raised index finger on the near fist ("point of order!") whenever a pose's pstate lists 'finger'
  extra(g, K, pose, phase) {
    if (phase !== 'front' || !FINGER(pose)) return;
    const [hx, hy] = K.armN.hand;
    g.rect(hx, hy - 5, 1, 3, '#e9b48e');
  }
};

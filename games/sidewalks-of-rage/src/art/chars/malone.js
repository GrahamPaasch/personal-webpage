// DR. MASS FORMATION: the hypnotist. Snowy swept-back hair and a full white beard, dark grey brows over an intense
// stare; navy blazer over an open-collar white shirt, grey slacks; a gold pocket watch on a chain, swung like a
// pendulum at rest and flicked like a yo-yo in a fight.
// Reads from the silhouette (white beard + dangling watch) and three colours: navy blazer, snow white, watch gold
// (team orange: the pocket square).
// Special MASS FORMATION PSYCHOSIS: raises the watch and swings it to and fro (sw0, sw1), holds the hypnotist's
// stare with spiral eyes (ss0, ss1, held in sh0, sh1; the spiral on the pavement is Fx's), snaps his fingers (sr).

const GOLD = ['#8a5a12', '#c9902a', '#ffd23f', '#fff3a8'];
const WATCH = (u, when) => [
  { disc: [u, 0, 3.6], c: GOLD[0], when },          // case
  { disc: [u, 0, 3], c: GOLD[2], when },
  { disc: [u, 0.4, 2.1], c: '#fff8e4', when },      // dial
  [u - 0.2, u + 0.8, -0.3, 0.3, '#3a3140', when],    // hands
  [u - 0.2, u + 0.3, 0, 1.4, '#3a3140', when],
  [u - 3.3, u - 2.3, -0.8, 0.8, GOLD[1], when],     // crown
  [u - 2.4, u - 1.6, 1.6, 2.6, GOLD[3], when]       // glint on the case
];
const POCKETWATCH = {
  carry: 0,     // dangles
  sway: 8,      // and swings behind the motion
  tip: 12,
  parts: [
    [0, 8.5, -0.5, 0.5, GOLD[1]],                   // chain
    [1, 2, -0.5, 0.5, GOLD[3]], [4, 5, -0.5, 0.5, GOLD[3]], [7, 8, -0.5, 0.5, GOLD[3]],
    ...WATCH(12, '!long'),
    [8.5, 21, -0.5, 0.5, GOLD[1], 'long'],          // the yo-yo flick: the chain pays out
    [10, 11, -0.5, 0.5, GOLD[3], 'long'], [13, 14, -0.5, 0.5, GOLD[3], 'long'], [16, 17, -0.5, 0.5, GOLD[3], 'long'], [19, 20, -0.5, 0.5, GOLD[3], 'long'],
    ...WATCH(24.5, 'long')
  ]
};

const HEAD = {
  anchor: [10, 19],
  centre: [14, 12],
  pal: {
    H: '#ffffff', h: '#e6eaf2', g: '#aeb6c8', G: '#7e869c', // snow white hair and beard
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#5a5c68', v: '#6a2cc0', m: '#9a5a4e', M: '#3a1020', t: '#e8707a', W: '#ffffff'
  },
  faces: {
    neutral: [
      '..........hhhh........',
      '........hhHHHHhh......',
      '......hhHHHHHHHHh.....',
      '....hhHHHHHHhhHHHh....',
      '...hhHHHHhhhhhhHHh....',
      '...ghHHHHhhhhhHhS.....',
      '..ghhHHhhhhhhhgdsSs...',
      '..ghhhhhhhhhgddsSSSs..',
      '.gghhhhhhhgddssSSSSs..',
      '.ghhhhhhhgDdsbbbbssbbb',
      '.gghhhhhgDSdswwkssswk.',
      '.gGhhhhgdSDdsssssssSs.',
      '..gGhhgdDSDdsssssssSSs',
      '.hgGGhgdDDdssssssssSSs',
      'hhg..ddddhssssssssdDd.',
      '....dddhhhsssssshhhhs.',
      '....ddhhhhhhhmmmmmhh..',
      '.....dhhhhhhhhhhhhhh..',
      '.....ghhhhHhhhhhhhhg..',
      '......ghhhhhhhhhhhg...',
      '.......gghhhhhhhgg....',
      '.........gggggg.......'
    ],
    blink: { on: 'neutral', put: [[13, 10, 'dDD'], [19, 10, 'Dd']] },
    effort: { on: 'neutral', put: [[12, 9, 'sbbbbb'], [13, 10, 'Wkk'], [18, 9, 'bbb'], [13, 16, 'mWWWm']] },
    hurt: { on: 'neutral', put: [[13, 8, 'sbb'], [13, 9, 'bss'], [16, 9, 's'], [18, 8, 'bb'], [18, 9, 'ss'], [13, 10, 'kkk'], [19, 10, 'kk'], [13, 15, ' mmm', 'mMMMm']] },
    dizzy: { on: 'neutral', put: [[12, 9, 'kkk', 'kWk', 'kkk'], [18, 9, 'kkk', 'kWk', 'kkk'], [14, 16, 'mMtt']] },
    grin: { on: 'neutral', put: [[13, 10, 'dkk'], [19, 10, 'kk'], [12, 15, 'm'], [18, 15, 'm'], [13, 16, 'mWWWWm']] },
    // the hypnotist's stare: brows clamped down, eyes wide and fixed
    stare: { on: 'neutral', put: [[12, 9, 'sbbbbb'], [13, 10, 'Wwk'], [18, 9, 'bbbb'], [19, 10, 'kW'], [13, 16, 'mmmmm']] },
    // spiral eyes, two phases (they pulse)
    special: { on: 'neutral', put: [[12, 7, 'bbbbb'], [12, 8, '.vvv.', 'vWWWv', 'vWvWv', 'vWWWv', '.vvv.'], [18, 7, 'bbb'], [18, 8, 'vvv', 'vWv', 'vvv', 'vWv', 'vvv'], [13, 16, 'mMMMm']] },
    spiral2: { on: 'neutral', put: [[12, 7, 'bbbbb'], [12, 8, '.WWW.', 'WvvvW', 'WvWvW', 'WvvvW', '.WWW.'], [18, 7, 'bbb'], [18, 8, 'WWW', 'WvW', 'WWW', 'WvW', 'WWW'], [13, 16, 'mMMMm']] },
    smug: { on: 'neutral', put: [[13, 9, 'bbbb'], [13, 10, 'dkk'], [19, 10, 'dk'], [17, 15, 'm'], [13, 16, 'mmmmm']] }
  }
};

const STAND = { fl: { x: -5 }, bl: { x: 6 } };

export default {
  name: 'DR. MASS FORMATION',
  build: 'std',
  style: 'hold',
  pal: {
    skin: ['#7a3f36', '#b9775a', '#dc9d78', '#f2c29c'],
    blazer: ['#141830', '#232a4a', '#36426c', '#5364a0'],
    shirt: ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff'],
    pants: ['#2c2e38', '#474a58', '#666a7c', '#8a8fa4'],
    shoes: ['#2a1612', '#4a2a1e', '#74482e', '#a87448']
  },
  outfit: {
    top: { kind: 'suit', mat: 'blazer', shirt: 'shirt' },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#d9cfbb' },
    decals: [
      { at: [-3.5, 3], w: 3, h: 1, c: 'blazer.1' }, // breast pocket
      { at: [-3, 2], w: 2, h: 1, c: '#f0842c' }     // orange pocket square
    ]
  },
  head: HEAD,
  prop: POCKETWATCH,
  poses: {
    // the watch never stops: a pendulum at rest
    idle: { fa: [34, 122] },
    idle0: { prop: 18 }, idle1: { prop: 0 }, idle2: { prop: -18 }, idle3: { prop: 0 },
    // light 2 and 3 = the yo-yo: the chain pays out and the watch flies
    l2w: { fa: [-40, 120], prop: 200 },
    l2s: { prop: 92, pstate: 'long', fx: [{ k: 'lines', at: 'prop:10', ang: 92, n: 3, len: 10, gap: 4 }] },
    l3s: { prop: 80, pstate: 'long', fx: [{ k: 'arc', at: 'shN', r: 28, a0: 215, a1: 80, w: 4, c2: '#ffe680' }] },
    lr: { prop: 24 },
    // special MASS FORMATION PSYCHOSIS: watch up, swing it to and fro -> spiral-eyed stare (pulsing) -> snap!
    sw0: { ...STAND, drop: 1, lean: -4, fa: [98, 104], ba: [30, 96], bh: 'open', prop: 32, face: 'stare', head: [0, 0],
      fx: [{ k: 'arc', at: 'fhand', r: 13, a0: -36, a1: 32, w: 2, c2: '#ffe680' }] },
    sw1: { ...STAND, drop: 1.5, lean: -2, fa: [98, 108], ba: [34, 100], bh: 'open', prop: -32, face: 'stare', head: [0, 0],
      fx: [{ k: 'arc', at: 'fhand', r: 13, a0: 36, a1: -32, w: 2, c2: '#ffe680' }] },
    // the stare: watch held dead still at arm's length, the other hand spread at the victim, eyes pulsing
    ss0: { fl: { x: -6 }, ff: 90, bl: { x: 8 }, bf: 90, lift: 0, vx: 0, vy: 0, drop: 2, lean: 6, x: 1, fa: [94, 100], ba: { at: 'chest', dx: 15, dy: 9 }, bh: 'open', prop: 0, face: 'special', head: [1, 0],
      fx: [{ k: 'glint', at: 'tip', r: 3 }] },
    ss1: { fl: { x: -6 }, ff: 90, bl: { x: 8 }, bf: 90, lift: 0, vx: 0, vy: 0, drop: 2.5, lean: 8, x: 1, fa: [94, 98], ba: { at: 'chest', dx: 15, dy: 10 }, bh: 'open', prop: 3, face: 'spiral2', head: [2, 0],
      fx: [{ k: 'glint', at: 'tip', r: 2, c: '#ffe680' }] },
    sh0: { fl: { x: -6 }, bl: { x: 8 }, drop: 2, lean: 7, x: 1, fa: [94, 100], ba: { at: 'chest', dx: 15, dy: 9 }, bh: 'open', prop: -5, face: 'special', head: [1, 0],
      fx: [{ k: 'glint', at: 'tip', r: 3 }] },
    sh1: { fl: { x: -6 }, bl: { x: 8 }, drop: 2.5, lean: 8, x: 1, fa: [94, 98], ba: { at: 'chest', dx: 15, dy: 10 }, bh: 'open', prop: 5, face: 'spiral2', head: [2, 0],
      fx: [{ k: 'glint', at: 'tip', r: 2, c: '#ffe680' }] },
    // snap! in front of the chin, everyone wakes up
    sr: { ...STAND, drop: 1, lean: -5, fa: [100, 140], ba: { at: 'hip', dx: 3, dy: 3, bend: 'back' }, prop: 0, face: 'smug', head: [-1, 0],
      fx: [{ k: 'glint', at: ['fhand', 2, 3], r: 3 }, { k: 'waves', at: ['fhand', 2, 3], ang: 120, n: 2, r: 3, gap: 3, spread: 100 }] },
    // personality: the win is a lasso twirl of the watch overhead
    win0: { ...STAND, drop: 1, lean: -4, fa: [176, 178], ba: { at: 'hip', dx: 3, dy: 3, bend: 'back' }, prop: 140, pstate: 'long', face: 'grin', head: [0, 1],
      fx: [{ k: 'arc', at: 'fhand', r: 22, a0: 230, a1: 140, w: 3, c2: '#ffe680' }] },
    win1: { ...STAND, drop: 0.5, lean: -6, fa: [184, 182], ba: { at: 'hip', dx: 3, dy: 3, bend: 'back' }, prop: 236, pstate: 'long', face: 'smug', head: [0, 1],
      fx: [{ k: 'arc', at: 'fhand', r: 22, a0: 140, a1: 236, w: 3, c2: '#ffe680' }] },
    held0: { prop: 30 }, held1: { prop: -20 }
  }
};

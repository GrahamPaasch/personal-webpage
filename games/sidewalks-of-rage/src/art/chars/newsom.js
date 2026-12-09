// GAVIN GELSOM: the governor dining out. Tall, slicked-back dark hair with a high gel shine and grey at the
// temples, a big bright smile; slim fitted steel-blue suit, white open collar, teal pocket square; carries a
// silver serving tray with a domed cloche like a maitre d' and swings it flat.
// Reads from the silhouette (tall glossy hair + tray and dome) and three colours: steel-blue suit, white shirt,
// silver tray (team teal lives in the pocket square).
// Special STAY-AT-HOME ORDER (trap): points at a spot ahead and decrees (sw0, sw1; the house outline and the
// falling bungalow are the effects module's), lifts the cloche and dines (ss0, ss1), dabs his mouth (sr).

const SILVER = ['#5f6778', '#7d8698', '#9aa6ba', '#d5dcea'];
// The tray lies along u (the hand is under its middle); +v is up when the tray is carried level (angle 90).
const TRAY = {
  carry: 90,
  tip: 9.5,
  parts: [
    [-9.5, 9.5, 1.2, 1.9, SILVER[1]],                                   // tray underside
    [-9.8, 9.8, 1.9, 3.1, SILVER[2]],                                   // tray rim
    [-9.8, 9.8, 2.6, 3.1, SILVER[3]],
    // the cloche, on the tray
    { disc: [0, 3.1, 6.6], c: SILVER[1], clip: [-7, 7, 3.1, 10], when: '!open' },
    { disc: [-0.7, 3.1, 5.8], c: SILVER[2], clip: [-7, 7, 3.6, 10], when: '!open' },
    { disc: [-2.4, 6.6, 1.6], c: SILVER[3], when: '!open' },             // shine
    [-6.8, 6.8, 3.1, 3.7, SILVER[0], '!open'],                         // dome rim
    { disc: [0, 10.2, 1.2], c: SILVER[3], when: '!open' },               // knob
    // 'open': dinner is served (the lifted dome is then in the far hand: prop2 'dome')
    { oval: [0, 4.1, 4.6, 1.2], c: '#eef2f7', when: 'open' },            // plate
    { oval: [0.6, 5.2, 3, 1.6], c: '#8a4a2a', when: 'open' },            // the steak
    { oval: [-0.2, 5.6, 1.8, 0.8], c: '#b8703e', when: 'open' },
    { disc: [3.2, 5.3, 1.1], c: '#5aa83e', when: 'open' },               // garnish
  ]
};
// far hand: the lifted cloche held by its knob (pstate 'dome'), a fork with a bite ('fork'), the napkin ('napkin'),
// or a pocket comb for the famous hair ('comb')
const SMALL = {
  carry: 160,
  tip: 7,
  parts: [
    { disc: [7.4, 0, 6.4], c: SILVER[1], clip: [0.6, 7.4, -7, 7], when: 'dome' },  // hangs from the knob (u down)
    { disc: [7.4, -0.6, 5.6], c: SILVER[2], clip: [1.4, 7.4, -7, 7], when: 'dome' },
    { disc: [3.6, -2.6, 1.4], c: SILVER[3], when: 'dome' },
    [7.2, 7.9, -6.6, 6.6, SILVER[0], 'dome'],
    { disc: [0.2, 0, 1.2], c: SILVER[3], when: 'dome' },
    [-1, 8.5, -0.6, 1, '#f4ecd8', 'comb'],                                        // the ivory comb: spine + teeth
    [0, 8, -2.6, -0.6, '#d8ccb0', 'comb'],
    [1, 1.6, -2.6, -0.8, '#3e2c28', 'comb'], [3, 3.6, -2.6, -0.8, '#3e2c28', 'comb'], [5, 5.6, -2.6, -0.8, '#3e2c28', 'comb'], [7, 7.6, -2.6, -0.8, '#3e2c28', 'comb'],
    [0, 5.5, -0.45, 0.45, SILVER[3], 'fork'],
    [5.5, 7.5, -1.2, 1.2, SILVER[2], 'fork'],
    { disc: [7.8, 0, 1.4], c: '#8a4a2a', when: 'fork' },
    { poly: [[-1, -2.5], [6, -3.5], [7, 2.8], [0, 3]], c: '#eef2f7', when: 'napkin' },
    { poly: [[0, 0.5], [6, 0.2], [6.5, 2.4], [0.5, 2.6]], c: '#ffffff', when: 'napkin' }
  ]
};

const NEUTRAL = [
  '..........hhhhhhh.....',
  '.......hhHWWWWHhhhh...',
  '....hhHWWWHHhhhhhhhh..',
  '...hHWWHhhhhhhhHWhhhh.',
  '..ghWHhhhhhhhhHWHhhhh.',
  '.gghHhhhhhhhhHWHhhhhhh',
  '.ggghhhhhhhhHHhhhhhhhg',
  'gggghhhhhhhhhhhhhhhgg.',
  'gGgghhhhhhhhgdsSSSSSs.',
  'gGgghhhheeEdssSSSSSss.',
  'gGgghhheEeEdsssSSSSss.',
  'gGgghheEeedsssssSSSss.',
  'gGgghhheeEsbbbbssbbbs.',
  'gGgggdssdeswkksSswkss.',
  'GGgggdSDsesssssSsssss.',
  '.GGgddSDsdsssssSssSSs.',
  '.GddddsdssssssssssSSss',
  '.dDdddssssssssssdDds..',
  '..ddsssssdmmmmmmmmds..',
  '..dssssssmwwwwwwwwms..',
  '..dssssssssmmmmmmsd...',
  '...dsssssssssSSSSsd...',
  '...ddssssssssSSSSsd...',
  '....dddssssssSSssd....',
  '......dddddsssssdd....',
  '.........ddddddd......'
];

const HEAD = {
  anchor: [9, 23],
  centre: [14, 15],
  pal: {
    W: '#f2eefa', H: '#6e5446', h: '#3e2c28', g: '#2a1c1e', G: '#1a1014', // dark slicked hair, gel shine
    e: '#c4c4ce', E: '#8c8c9a',                                           // grey temples
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#2a1c1e', m: '#7a3434', M: '#3a1020', t: '#e8707a'
  },
  faces: {
    neutral: NEUTRAL,
    blink: { on: 'neutral', put: [[11, 13, 'sddd'], [17, 13, 'dd']] },
    effort: { on: 'neutral', put: [[11, 12, 'sbbbb'], [17, 12, 'bbbs'], [11, 13, 'wkk'], [10, 18, 'mmmmmmmm', 'mwkwkwkm', ' mmmmmm ']] },
    hurt: { on: 'neutral', put: [[11, 11, 'bbb'], [11, 12, 'sssbb'], [17, 11, 'bb'], [17, 12, 'ssb'], [11, 13, 'kkk'], [17, 13, 'kk'], [10, 18, 'sssmmmms ', 'ssmMMMMm ', 'sssmmmms ']] },
    dizzy: { on: 'neutral', put: [[11, 13, 'kwk'], [17, 13, 'wk'], [10, 18, 'ssmmsmms', 'smmsmmss', 'ssssttss']] },
    grin: { on: 'neutral', put: [[11, 13, 'kkk'], [11, 14, 'sss'], [17, 13, 'kk'], [9, 18, 'dmmmmmmmmmd', ' mwwwwwwwwm', '  mMMMMMMm']] },
    special: { on: 'neutral', put: [[11, 12, 'bbbbs'], [11, 13, 'dddd'], [17, 12, 'sbbb'], [17, 13, 'dd']] } // eyes shut, chin up: savouring
  }
};

const DECREE = { k: 'glint', at: ['bhand', 3, -1], r: 2 };
const SERVE = { fa: [44, 88], prop: 90 }; // the tray presented level, out in front, below the chin

export default {
  name: 'GAVIN GELSOM',
  build: 'tall',
  body: { sh: [6, 5.2], chest: [5.6, 6], waist: [4.4, 4.8], hand: 2.5 },
  style: 'hold', // the tray is presented at belt height; swung flat; overhead bonk
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    suit: ['#1c2436', '#2f3d5a', '#475a82', '#6f86b4'],
    shirt: ['#8f9bb8', '#c3cee0', '#eef2f7', '#ffffff'],
    shoes: ['#1e1210', '#3a221a', '#5a3626', '#84553a']
  },
  outfit: {
    top: { kind: 'suit', mat: 'suit', shirt: 'shirt' },
    legs: { kind: 'pants', mat: 'suit' },
    shoes: { mat: 'shoes', sole: '#c9bfae' },
    decals: [
      { at: [-3.5, 3], w: 2, h: 1, c: '#2ec4c6' }, // teal pocket square (team accent)
      { at: [-3, 2], w: 1, h: 1, c: '#8af0e6' }
    ]
  },
  head: HEAD,
  prop: TRAY,
  prop2: SMALL,
  poses: {
    all: { prop2: null },
    idle: { ...SERVE, ba: [4, 18] },
    walk: { fa: [40, 88], prop: 90 },
    // light 1 = the tray swung flat like a frisbee; 2 = cloche-first shove; 3 = overhead bonk (style)
    l1w: { fl: { x: -5 }, bl: { x: 6 }, drop: 2, lean: -6, x: -1, fa: [-56, 116], prop: 96, ba: [30, 60], face: 'effort', fx: [] },
    l1s: { fl: { x: -7 }, bl: { x: 9 }, drop: 3, lean: 12, x: 3, fa: [86, 92], stretch: { fa: 1.15 }, prop: 92, ba: [-30, 10], face: 'effort', vx: 3, fx: [{ k: 'lines', at: ['tip', -4, 2], ang: 92, n: 3, len: 11, gap: 4 }] },
    l2w: { fa: [-36, 80], prop: 104 },
    lr: { fa: [30, 84], prop: 96 },
    // special STAY-AT-HOME ORDER: points at the spot and decrees
    sw0: { fl: { x: -4 }, bl: { x: 6 }, ff: 90, bf: 90, vx: 0, drop: 0.5, lean: -6, x: -1, ...SERVE, ba: [70, 64], face: 'grin', head: [-1, 1], over: '', stretch: {}, fx: [] },
    sw1: { fl: { x: -4 }, bl: { x: 7 }, ff: 90, bf: 90, vx: 0, drop: 1, lean: -4, x: 0, ...SERVE, ba: [78, 58], stretch: { ba: 1.12 }, face: 'grin', head: [-1, 1], over: '', fx: [DECREE] },
    // ...then dinner: lifts the cloche (ss0), takes a bite (ss1), dabs his mouth with the napkin (sr)
    ss0: { fl: { x: -5 }, bl: { x: 6 }, ff: 90, bf: 90, vx: 0, drop: 1, lean: -4, x: 0, ...SERVE, pstate: ['open', 'dome'], ba: [104, 118], prop2: 12, over: '', face: 'grin', stretch: {}, fx: [{ k: 'glint', at: ['fhand', 3, 5], r: 2 }] },
    ss1: { fl: { x: -5 }, bl: { x: 6 }, ff: 90, bf: 90, vx: 0, drop: 1, lean: 2, x: 0, ...SERVE, pstate: ['open', 'fork'], ba: { at: 'face', dx: 4, dy: -5 }, prop2: 150, over: 'bh', face: 'special', head: [1, 0], stretch: {}, fx: [] },
    sr: { fl: { x: -5 }, bl: { x: 6 }, ff: 90, bf: 90, vx: 0, drop: 0.5, lean: -2, x: 0, ...SERVE, pstate: ['open', 'napkin'], ba: { at: 'face', dx: 4, dy: -5 }, prop2: 170, bh: 'open', over: 'bh', face: 'special', head: [0, 4], stretch: {}, fx: [] },
    // personality: smooths the famous hair; the tray held high like a maitre d'
    win0: { ...SERVE, ba: { at: 'head', dx: -5, dy: 12 }, over: 'bh', prop2: -78, pstate: 'comb', face: 'grin', head: [0, 0], fx: [{ k: 'glint', at: ['head', 1, 13], r: 2 }] },
    win1: { fl: { x: -4 }, ff: 70, bl: { x: 5 }, lift: 2, lean: -4, fa: [196, 178], prop: 90, ba: [20, 40], face: 'grin', vy: 1 },
    block0: { over: 'bh' }, // the cloche as a shield (the far sleeve stays behind: no seam)
    block1: { over: 'bh' }
  }
};

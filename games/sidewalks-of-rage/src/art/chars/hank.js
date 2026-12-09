// HANK GREENSCREEN: the earnest explainer. Tousled brown hair swept up at the front, short brown beard, thin dark
// rectangular glasses, mouth always mid-sentence; a chroma-key green zip hoodie open over a navy science tee, jeans,
// sneakers; a ring light (phone in the middle) on a folding tripod, carried like a lance.
// Reads from the silhouette (ring-light halo over the shoulder + hood bump + tousled hair) and three colours:
// greenscreen green, navy tee, the white ring light (team teal lives in the hoodie strings).
// Special EXPRESS UNCERTAINTY: one index finger up, pained ("Well... it's complicated", sw0 / sw1), a big palms-up
// hedging shrug that releases the caveat cloud (ss0 / ss1, held in sh0 / sh1), then a sheepish bow (sr). The ring
// light is set aside for the special; the raised finger is drawn in `extra` (the rig has fists and open hands only).

const RING_LIGHT = {
  carry: 187,
  tip: 27,
  parts: [
    // folding tripod legs below the grip (u < 0), the near leg on the lit side
    { poly: [[-1, -0.6], [-1, 0.4], [-10, -3.4], [-10, -4.4]], c: '#59607a' },
    { poly: [[-1, -0.5], [-1, 0.5], [-10.5, 0.5], [-10.5, -0.5]], c: '#454b62' },
    { poly: [[-1, -0.4], [-1, 0.6], [-10, 4.4], [-10, 3.4]], c: '#9aa6ba' },
    [-3, 0, -1.2, 1.2, '#23263a'],                         // leg collar
    [-3, 0, 0.4, 1.2, '#454b62'],
    [0, 20, -0.6, 0.6, '#7d8698'],                         // telescopic column
    [0, 20, 0.1, 0.6, '#d5dcea'],
    [9, 10, -0.9, 0.9, '#3a3f52'],                         // twist lock
    [19, 21.5, -1.1, 1.1, '#3a3f52'],                      // ring mount
    { ring: [27, 0, 6, 3.6], c: '#c9d2e4' },                // the ring light: housing
    { ring: [27, 0, 5.2, 3.9], c: '#fffbea' },              // lit LEDs
    { ring: [27, 0.6, 5.4, 4.6], c: '#ffffff', clip: [21, 33, 0.5, 6] },
    [24.6, 29.4, -1.3, 1.3, '#23263a'],                    // phone in the holder
    [25.2, 28.8, -0.7, 0.7, '#7fd8ff'],
    [25.2, 26.6, 0.1, 0.7, '#d8f6ff']
  ]
};

const PONDER = [[13, 8, 'bbSS'], [15, 7, 'bb'], [19, 7, 'b'], [19, 8, 'Sb'], [12, 11, 'kwS'], [18, 11, 'kS'], [15, 16, 'BBmmm'], [15, 17, 'BBBBB'], [16, 18, 'BB']];

const HEAD = {
  anchor: [9, 19],
  centre: [14, 12],
  pal: {
    H: '#a0704a', h: '#74492e', g: '#55331f', G: '#3a2216', // tousled medium brown: warm highlight -> deep shadow
    Q: '#8a5c3c', B: '#664229', q: '#4a2d1c',               // beard, a touch darker than the hair
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#3a2418', K: '#3b3346', W: '#ffffff', m: '#9a4a44', M: '#3a1418', t: '#e07a7a'
  },
  faces: {
    neutral: [
      '.........h.hhHH.H.....',
      '.......hhhHHHHHHHh....',
      '.....hhhHHhhhHHHHHh...',
      '....ghhhhhHHhhhhHHHh..',
      '...ghhhhhhhhHHhhhhHHh.',
      '..gghhhhhhhhhhhHhhhhh.',
      '..ghhhhhhhhhhhhhhhhhg.',
      '.gghhhhhhhhhgdSSSSShg.',
      '.ghhhhhhhhhgdbbbbSSbb.',
      '.ghhhhhhhhgdsSSSssSSs.',
      '.ghhhgddghsKkkkkKkkkk.',
      '.gghgdDsdgsKwkSKSKkSK.',
      '..ghgdsDdgsKKKKKSKKKKs',
      '..ghddsdgsssssssssSSSs',
      '...gddgBBssssssssSdDd.',
      '....ggBBBssssssqBBBBq.',
      '.....qBBBBsssqBmMMMmB.',
      '......qBBBBBBBBmwwwmq.',
      '.......qBBBBBBBBmmBBq.',
      '........qBBBBBBBBBBq..',
      '..........qqBBBBBq....',
      '............qqqq......'
    ],
    blink: { on: 'neutral', put: [[12, 11, 'DDS'], [18, 11, 'D']] },
    effort: { on: 'neutral', put: [[13, 8, 'bbSS'], [15, 9, 'bb'], [19, 8, 'Sb'], [19, 9, 'b'], [15, 16, 'mwwwm'], [15, 17, 'mmmmm'], [16, 18, 'BB']] },
    hurt: { on: 'neutral', put: [[13, 8, 'bbSS'], [15, 7, 'bb'], [19, 7, 'b'], [19, 8, 'Sb'], [12, 11, 'DkD'], [18, 11, 'kD'], [15, 16, 'mMMMm'], [15, 17, 'mMtMm'], [16, 18, 'mm']] },
    dizzy: { on: 'neutral', put: [[12, 10, 'kSk'], [12, 11, 'SkS'], [12, 12, 'kSk'], [18, 10, 'kS'], [18, 11, 'Sk'], [18, 12, 'kS'], [15, 16, 'mmmmm'], [15, 17, 'BttBB'], [15, 18, 'Btt']] },
    grin: { on: 'neutral', put: [[12, 11, 'kSk'], [18, 11, 'kS'], [15, 16, 'wwwww'], [15, 17, 'mwwwm'], [16, 18, 'mm']] },
    // "Well... it's complicated": worried brows, eyes sliding away, mouth pulled into a pained line
    special: { on: 'neutral', put: PONDER },
    ponder: { on: 'neutral', put: PONDER }, // same face: the raised index finger is drawn only with this one
    // the hedging shrug: brows up to the hairline, lopsided "eh"
    hedge: { on: 'neutral', put: [[13, 7, 'bbbb'], [13, 8, 'SSSS'], [19, 7, 'bb'], [19, 8, 'SS'], [15, 16, 'BmMMm'], [15, 17, 'BBmmB'], [16, 18, 'BB']] },
    // the sheepish nod: eyes shut, worried brows, small closed smile, a blush
    sheepish: { on: 'neutral', put: [[13, 8, 'bbSS'], [15, 7, 'bb'], [19, 7, 'b'], [19, 8, 'Sb'], [12, 11, 'DDD'], [18, 11, 'DD'], [12, 13, 'tt'], [15, 16, 'mBBBm'], [15, 17, 'BmmmB'], [16, 18, 'BB']] }
  }
};

const OFF = { prop: null, under: false, stretch: {}, fx: [] }; // special frames: the ring light is set aside
const SHRUG = { fl: { x: -6 }, ff: 90, bl: { x: 7 }, bf: 90, drop: 1.5, lift: 0, x: -1, fh: 'open', bh: 'open', over: '', face: 'hedge', vx: 0, vy: 0 };

export default {
  name: 'HANK GREENSCREEN',
  build: 'std',
  body: { hand: 2.5, sh: [6, 5.2], chest: [5.8, 6.2] },
  style: 'thrust',
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    hoodie: ['#0c5a2c', '#16883e', '#27b24f', '#7ee08a'],
    tee: ['#14182e', '#222846', '#323a62', '#4c5888'],
    pants: ['#1e2c52', '#30467c', '#4a66a6', '#7a98d4'],
    shoes: ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff']
  },
  outfit: {
    top: { kind: 'suit', mat: 'hoodie', shirt: 'tee' },
    hood: true,
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#d9cfbb' },
    decals: [
      { at: [1, 3], w: 1, h: 4, c: '#2ec4c6' },   // hoodie strings
      { at: [3, 3], w: 1, h: 3, c: '#2ec4c6' },
      { at: [1.5, 7], w: 2, h: 2, c: '#ffd23f' }  // the tee's little planet
    ]
  },
  head: HEAD,
  prop: RING_LIGHT,
  poses: {
    // mid-sentence: the near hand keeps the ring light upright, the far hand explains with an open palm
    idle: { ba: { at: 'waist', dx: 9, dy: 2 }, bh: 'open', over: 'ba' },
    idle1: { ba: { at: 'waist', dx: 10, dy: 4 } },
    idle2: { ba: { at: 'waist', dx: 10, dy: 3 } },
    // special EXPRESS UNCERTAINTY: one finger up ("Well... it's complicated") -> the big two-handed hedging shrug
    // that releases the caveat cloud (held in sh0 / sh1) -> a sheepish nod, hands clasped
    sw0: { ...OFF, fl: { x: -5 }, bl: { x: 6 }, drop: 1, lean: -6, x: -1, fa: [92, 140], stretch: { fa: 1.3 }, ba: { at: 'chest', dx: 4, dy: -3 }, over: 'ba', face: 'ponder', head: [-2, 0] },
    sw1: { ...OFF, fl: { x: -6 }, bl: { x: 6 }, drop: 1.5, lean: -10, x: -2, fa: [98, 148], stretch: { fa: 1.35 }, ba: { at: 'chest', dx: 4, dy: -2 }, over: 'ba', face: 'ponder', head: [-3, 1], shear: -1 },
    ss0: { ...OFF, ...SHRUG, fa: [40, 112], ba: [-40, -112], lean: -5, head: [0, -2] },
    ss1: { ...OFF, ...SHRUG, fa: [70, 124], ba: [-70, -124], lean: -7, head: [0, -2], drop: 2 },
    sh0: { ...OFF, ...SHRUG, fa: [66, 120], ba: [-66, -120], lean: -6, head: [0, -2], drop: 2 },
    sh1: { ...OFF, ...SHRUG, fa: [74, 130], ba: [-74, -130], lean: -8, head: [0, -1], drop: 1.5 },
    sr: { ...OFF, fl: { x: -4 }, bl: { x: 6 }, drop: 2, lean: 10, x: 1, fa: { at: 'waist', dx: 6, dy: 0 }, ba: { at: 'waist', dx: 7, dy: 1 }, over: '', face: 'sheepish', head: [1, -2] },
    // win: the ring light hoisted like a trophy, switched on (beaming, literally)
    win0: { fl: { x: -5 }, bl: { x: 6 }, drop: 1, lean: -4, fa: [204, 176], ba: [150, 172], prop: 186, over: '', face: 'grin', fx: [{ k: 'glow', at: 'tip', r: 8, c: '#fff6c8' }] },
    win1: { fl: { x: -5 }, ff: 66, bl: { x: 6 }, bf: 70, lift: 3, lean: -6, fa: [198, 184], ba: [160, 180], prop: 182, over: '', face: 'grin', head: [0, 1], vy: 2, fx: [{ k: 'glow', at: 'tip', r: 9, c: '#fff6c8' }] }
  },
  // the raised index finger (sw0 / sw1): the rig only has fists and open hands
  extra(g, K, pose, phase) {
    if (phase !== 'front' || pose.face !== 'ponder') return;
    const [hx, hy] = K.armN.hand;
    g.rect(hx, hy - 6, 1, 4, '#e9b48e');
    g.px(hx, hy - 6, '#f9d9b6');
  }
};

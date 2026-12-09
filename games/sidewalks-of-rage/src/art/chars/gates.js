// PILL GATES: the cheerful software uncle. Light-brown side-parted mop, big rectangular glasses, a pleased nerd
// grin; slight build in a pastel sky-blue crew-neck sweater over a white collar, brown chinos; swings a giant
// white mouse-cursor arrow (black outline) like a paddle. Reads from the silhouette (mop + cursor arrow) and
// three colours: sky-blue sweater, white cursor, light-brown hair (team teal lives in the conference lanyard).
// Special CHIP SHOT (projectile): holds up a blinking green microchip between finger and thumb (sw0, sw1),
// flicks it like a coin (ss0, ss1; the flying chip is the effects module's), rocks on his heels, pleased (sr).
// The joke is on the conspiracy theory: he is delighted with his tiny chip.

const INK = '#22222e', GREY = '#d3dae8', WHITE = '#ffffff';
const CURSOR = {
  carry: 150,
  tip: 26,
  parts: [
    { poly: [[8.83, 1.98], [8.81, -1.36], [-0.45, -1.62], [-0.67, 1.83]], c: INK },  // tail (the handle)
    { poly: [[26.18, 0], [6.01, -7.36], [6.16, 9.31]], c: INK },                    // arrow head: black outline
    { poly: [[7.83, 0.96], [7.81, -0.38], [0.49, -0.59], [0.4, 0.85]], c: GREY },
    { poly: [[23.18, 0.13], [7.18, -5.71], [7.29, 7.52]], c: GREY },               // white fill, bevelled
    { poly: [[21.6, 0.9], [8.3, -3.6], [8.4, 7.1]], c: WHITE },
    [1, 8, 0.2, 0.85, WHITE]
  ]
};

// the microchip (far hand): green board, gold pins, a status light that blinks in pstate 'on'
const CHIP = {
  carry: 180,
  tip: 5,
  parts: [
    [0.5, 5.5, -2.9, 2.9, '#ffd23f'],      // pins
    [0, 6, -2.2, 2.2, '#1d5e36'],          // board
    [0.8, 5.2, -1.5, 1.5, '#2f9a58'],
    [3.6, 5.2, -1.5, -0.2, '#164a2a'],     // the die
    { disc: [2.2, 0.6, 0.9], c: '#a8ffb4', when: 'on' }, // blink
    [1.7, 2.7, 0.1, 1.1, '#5ad27e', '!on']
  ]
};

const NEUTRAL = [
  '.......hhhhhhh........',
  '.....hhHHHHHhGhh......',
  '...hhHHHHHHHHhhGhh....',
  '..ghHHHHHHhghhhhGhg...',
  '.ghHHHHhhhghhhhhgsSs..',
  '.ghHhhhhhghhhhhgdsSSs.',
  'gghhHhhhghhhggdssSSSs.',
  'gghhhhhhghgdssssSSSss.',
  'gGhhhhghgdbbbbsssbbbs.',
  'gGhhgggdffffffffffffs.',
  'gGhggdssfWccccfsfcccf.',
  'gGgggdSDfcckkcfSfckcf.',
  '.GggddSDfcccccfSfcccf.',
  '.GddddsdfffffffsfffffS',
  '.dDdddssssssssssssSSss',
  '.ddddssssssssssssdDds.',
  '..dssssssssdmmmmmmms..',
  '..dsssssssssmwwwwwm...',
  '...dsssssssssmmmmms...',
  '...dsssssssssSSSSd....',
  '....ddsssssssSSsd.....',
  '......dddsssssdd......',
  '........ddddddd.......'
];

const HEAD = {
  anchor: [9, 20],
  centre: [13, 12],
  pal: {
    H: '#d8c09a', h: '#b09270', g: '#80684e', G: '#574636', // light-brown mop, greying a touch
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#76604a', f: '#3e3a4c',                              // brows, glasses frame (gunmetal)
    c: '#d6e8f4', W: '#ffffff', e: '#9cf2ae',                // lens tint, lens highlight, chip-green reflection
    m: '#7a3434', M: '#3a1020', t: '#e8707a'
  },
  faces: {
    neutral: NEUTRAL,
    blink: { on: 'neutral', put: [[9, 11, 'ccccc'], [9, 12, 'ckkkc'], [17, 11, 'ccc'], [17, 12, 'kkc']] },
    effort: { on: 'neutral', put: [[10, 8, 'sbbbb'], [17, 8, 'bbbs'], [11, 11, 'kk'], [18, 11, 'k'], [11, 16, 'mmmmmmmm', 'mwkwkwkm', ' mmmmmm ']] },
    hurt: { on: 'neutral', put: [[9, 10, 'cWccc'], [9, 11, 'kkckk'], [9, 12, 'ckckc'], [17, 11, 'kck'], [12, 16, 'smmmms', ' mMMm ', ' smms ']] },
    dizzy: { on: 'neutral', put: [[9, 11, 'ckwkc'], [9, 12, 'ckkkc'], [17, 11, 'wkc'], [12, 16, 'smmsmm', 'mssmsm', ' sttss']] },
    grin: { on: 'neutral', put: [[9, 11, 'ckckc'], [9, 12, 'kcccc'], [17, 11, 'kck'], [11, 16, 'mmmmmmmm', 'mwwwwwwm', ' mMMMMm ', '  mmmm']] },
    special: { on: 'neutral', put: [[9, 10, 'Weeee'], [9, 11, 'eekke'], [9, 12, 'eeeee'], [17, 10, 'eee'], [17, 11, 'eke'], [17, 12, 'eee'], [11, 16, 'mmmmmmmm', ' mwwwwm ', '  mmmm ']] }
  }
};

const FLICK = { k: 'lines', at: ['bhand', -3, 0], ang: 92, n: 2, len: 8, gap: 6 };

export default {
  name: 'PILL GATES',
  build: 'std',
  body: { sh: [5.6, 4.8], chest: [5.4, 5.8], waist: [4.4, 4.8], arm: [2.4, 2.0, 1.8], hand: 2.3, leg: [2.9, 2.4, 2.0] },
  style: 'swing', // the cursor arrow is swung like a paddle: chop, backhand, overhead
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    sweater: ['#3e5c8a', '#6c92c4', '#9ec4ec', '#d2e8fc'],
    shirt: ['#8f9bb8', '#c3cee0', '#eef2f7', '#ffffff'],
    pants: ['#3a2818', '#5c422a', '#7e6040', '#a8865c'],
    shoes: ['#24160e', '#3e2818', '#5e3e26', '#8a6040']
  },
  outfit: {
    top: { kind: 'tee', mat: 'sweater', sleeve: 'long' },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#d9cfbb' },
    decals: [
      { at: [0, 0], w: 3, h: 1, c: 'shirt.2' },     // white collar points over the crew neck
      { at: [1, 1], w: 1, h: 1, c: 'shirt.2' },
      { at: [-1, 1], w: 1, h: 1, c: 'shirt.2' },
      { at: [2.5, 2], w: 1, h: 4, c: '#2ec4c6' },   // conference lanyard (team accent)
      { at: [2.5, 6], w: 2, h: 2, c: '#eef2f7' }    // badge
    ]
  },
  head: HEAD,
  prop: CURSOR,
  prop2: CHIP,
  poses: {
    all: { prop2: null },
    idle: { fa: [22, 70], prop: 104 },             // the cursor pointed at the opponent: "click"
    walk: { fa: [24, 72], prop: 106 },
    // special CHIP SHOT: the cursor drops to his side; the chip is held up in front of his face, then flicked
    sw0: { fl: { x: -5 }, bl: { x: 6 }, ff: 90, bf: 90, vx: 0, drop: 1, lean: -4, x: -1, fa: [-8, 10], prop: -24, ba: { at: 'face', dx: 9, dy: 1 }, over: 'ba', prop2: 180, face: 'neutral', head: [0, 0], stretch: {}, fx: [{ k: 'glint', at: 'tip2', r: 2, c: '#a8ffb4' }] },
    sw1: { fl: { x: -5 }, bl: { x: 6 }, ff: 90, bf: 90, vx: 0, drop: 1.5, lean: -6, x: -1, fa: [-8, 10], prop: -24, ba: { at: 'face', dx: 10, dy: 3 }, over: 'ba', prop2: 180, pstate: 'on', face: 'special', head: [0, 0], stretch: {}, fx: [{ k: 'glow', at: 'tip2', r: 4, c: '#7cf0a0' }, { k: 'glint', at: ['tip2', 2, 2], r: 3, c: '#e8ffe8' }] },
    ss0: { fl: { x: -7 }, bl: { x: 8 }, drop: 2.5, lean: 8, x: 2, fa: [-10, 6], prop: -22, ba: [88, 104], bh: 'open', prop2: null, face: 'special', over: 'ba', stretch: { ba: 1.15 }, vx: 2, fx: [FLICK] },
    ss1: { lift: 0, fl: { x: -7 }, bl: { x: 8 }, drop: 2.5, lean: 6, x: 2, fa: [-10, 6], prop: -22, ba: [104, 132], bh: 'open', prop2: null, face: 'grin', over: 'ba', stretch: {}, vx: 1, fx: [{ k: 'glint', at: ['bhand', 6, 4], r: 2, c: '#a8ffb4' }] },
    // rocks back on his heels, very pleased with himself
    sr: { fl: { x: -3 }, ff: 112, bl: { x: 4 }, bf: 108, drop: 0, lean: -9, x: -2, fa: [10, 40], prop: 100, ba: [-20, 10], bh: 'open', face: 'grin', head: [-1, 0], over: '', stretch: {}, fx: [] },
    block0: { over: 'bh' },
    block1: { over: 'bh' },
    // personality
    win0: { fa: [196, 172], prop: 176, ba: [150, 172], face: 'grin' },
    // the famous leap: knees tucked, cursor high
    win1: { fl: [-40, -150], bl: [60, -40], ff: 70, bf: 60, lift: 8, lean: -4, fa: [190, 176], prop: 180, ba: [140, 160], face: 'grin', vy: 3 }
  }
};

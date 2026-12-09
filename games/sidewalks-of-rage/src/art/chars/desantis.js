// RON DEBOOTSIS: the sunshine-state governor. Stocky, short dark side-parted hair, heavy brows, a big confident
// grin; navy fishing vest over a light-blue shirt, khakis tucked into oversized white rubber boots (THE gag);
// clubs people with a folded orange-and-white beach umbrella carried on the shoulder.
// Reads from the silhouette (white boots + shouldered umbrella) and three colours: white boots, light-blue shirt
// with navy vest, orange-striped umbrella (the team orange).
// Special DON'T FAUCI MY FLORIDA (zone): hoists the umbrella overhead (sw0, sw1), plants it in the street (ss0,
// ss1; the open umbrella and the sunny circle are drawn by Fx), then relaxes in sunglasses (sh0, sh1, sr).

const UMBRELLA = {
  carry: 214,
  tip: 33,
  parts: [
    [-5, -1, -0.5, 0.5, '#9aa6ba'],                 // sand spike
    [-6, -5, -0.3, 0.3, '#d5dcea'],
    [-1, 15, -0.8, 0.8, '#d9cdb0'],                 // pole
    [-1, 15, 0.2, 0.8, '#f4ecd6'],
    { taper: [13, 29, 1, 3.6], c: '#f0842c' },      // folded canopy: orange gores with two white stripes
    { poly: [[13, -1], [29, -3.6], [29, -2.6], [13, -0.6]], c: '#c85a14' }, // shade side
    { poly: [[13.5, 0.2], [29, 1], [29, 2.2], [13.5, 0.6]], c: '#ffffff' },
    { poly: [[13.5, -0.6], [29, -2.2], [29, -1.1], [13.5, -0.3]], c: '#e2e8f2' },
    [20.5, 21.5, -2.3, 2.3, '#232a4a'],             // the tie strap
    [28.5, 30.5, -3.6, 3.6, '#ffffff'],             // valance band
    [28.5, 30.5, -3.6, -2.2, '#c85a14'],
    [28.5, 30.5, 1.2, 3.6, '#f0842c'],
    [30.5, 32, -1.2, 1.2, '#d9cdb0'],               // top cap and finial
    { disc: [32.6, 0, 1.1], c: '#f4ecd6' }
  ]
};

const HEAD = {
  anchor: [10, 20],
  centre: [14, 11],
  pal: {
    H: '#5e4a4a', h: '#3a2c2e', g: '#261c20', G: '#140e12', // short dark hair, sheen on the upper left
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#2a1e20', m: '#8a3a3c', M: '#3a1020', t: '#e8707a', W: '#ffffff', L: '#2a3550', l: '#5a6ea0'
  },
  faces: {
    neutral: [
      '........hhhhhhhh.......',
      '......hhHHHHHHHHhh.....',
      '.....hHHHHHHHHHHHhhh...',
      '....hHGGGGGGhhhhHHHhh..',
      '...hhhhhhhgGghhhhhhHhh.',
      '...hgghhgGddsssshhhhhhh',
      '...hggggGdssSSSSSShhhg.',
      '...ggGGGdsSSSSSSSSSsss.',
      '...ggdssbbbbbbsssbbbbb.',
      '...gdSddsdwkkdsssssdwks',
      '...gdDSdsssssssssssSSss',
      '...gdDsdsssssssssssSSSs',
      '...ddddsssssssssssdDDs.',
      '...dddsssSssssssssssss.',
      '...ddsssssmsssssssmss..',
      '...dsssssssmmmmmmmsss..',
      '...ddsssssssdddddssss..',
      '...ddsssssssssssssss...',
      '....dsssssssSSSSsss....',
      '.....dssssssSSSsss.....',
      '......ddsssssssss......',
      '........ddddddd........'
    ],
    blink: { on: 'neutral', put: [[10, 9, 'ddd'], [20, 9, 'dd']] },
    effort: { on: 'neutral', put: [[8, 7, 'bbbSSS'], [8, 8, 'sssbbb'], [17, 7, 'SSbbb'], [17, 8, 'bbsss'], [10, 14, 's'], [18, 14, 's'], [11, 15, 'mwwwwwm'], [12, 16, 'mmmmm']] },
    hurt: { on: 'neutral', put: [[8, 7, 'SSSbbb'], [8, 8, 'bbbsss'], [17, 7, 'bbSSS'], [17, 8, 'ssbbb'], [10, 9, 'kkk'], [20, 9, 'kk'], [10, 14, 's'], [18, 14, 's'], [11, 15, 'smMMMms'], [12, 16, 'dmmmd']] },
    dizzy: { on: 'neutral', put: [[10, 9, 'wkw'], [20, 9, 'kw'], [8, 7, 'SSSbbb'], [8, 8, 'bbbsss'], [10, 14, 's'], [18, 14, 's'], [11, 15, 'smmmmss'], [13, 16, 'tt']] },
    grin: { on: 'neutral', put: [[10, 9, 'kkk'], [20, 9, 'kk'], [10, 14, 'mmmmmmmmm'], [10, 15, 'mwwwwwwwm'], [11, 16, 'mMMMMMm'], [12, 17, 'mmmmm']] },
    // hoisting and planting the umbrella: a determined bellow
    special: { on: 'neutral', put: [[8, 7, 'bbbSSS'], [8, 8, 'sssbbb'], [17, 7, 'SSbbb'], [17, 8, 'bbsss'], [10, 14, 's'], [18, 14, 's'], [11, 15, 'mwwwwwm'], [11, 16, 'mMMMMMm'], [12, 17, 'mtttm']] },
    // DON'T FAUCI MY FLORIDA: sunglasses on, smug and relaxed
    shades: { on: 'neutral', put: [[8, 8, 'kkkkkk   kkkkk'], [8, 9, 'kLlLLkkkkkLlLk'], [8, 10, 'kLLLLk   kLLLk'], [9, 11, 'kkkk     kkk']] },
    shadesgrin: { on: 'neutral', put: [[8, 8, 'kkkkkk   kkkkk'], [8, 9, 'kLlLLkkkkkLlLk'], [8, 10, 'kLLLLk   kLLLk'], [9, 11, 'kkkk     kkk'], [10, 14, 'mmmmmmmmm'], [10, 15, 'mwwwwwwwm'], [11, 16, 'mmmmmmm']] }
  }
};

export default {
  name: 'RON DEBOOTSIS',
  build: 'std',
  body: { chest: [6.8, 7], sh: [7.2, 6.2], waist: [5.4, 5.8], hip: [5.4, 5.4], arm: [3, 2.5, 2.3], hand: 2.8, leg: [3.3, 3, 2.9], foot: 11 },
  style: 'bat', // shouldered umbrella: sweep / rising swing / overhead smash come from the rig
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    shirt: ['#3a5a8a', '#6a92c4', '#9cc2ea', '#d4ecff'],
    vest: ['#141830', '#232a4a', '#36426c', '#5364a0'],
    pants: ['#4a3c2a', '#7a6446', '#a88c62', '#cdb184'],
    boots: ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff']
  },
  outfit: {
    top: { kind: 'tee', mat: 'shirt', sleeve: 'long' },
    coat: { mat: 'vest', len: 1, open: 3, sleeves: false },
    legs: { kind: 'shorts', mat: 'pants', hose: 'boots' },
    shoes: { mat: 'boots', sole: '#8f9bb8' },
    decals: [
      { at: [-4, 4], w: 3, h: 2, c: 'vest.3' }, // vest pockets
      { at: [-4, 8], w: 3, h: 2, c: 'vest.3' },
      { at: [-3, 1], w: 1, h: 1, c: '#f0842c' }  // a little orange fly on the vest
    ]
  },
  head: HEAD,
  prop: UMBRELLA,
  poses: {
    // special DON'T FAUCI MY FLORIDA: hoist the umbrella like a flagpole -> drive the spike into the street -> shades
    sw0: { fl: { x: -5 }, bl: { x: 6 }, drop: 2.5, lean: -4, x: -1, fa: { at: 'chest', dx: 10, dy: 1 }, ba: { at: 'prop:6' }, over: 'bh', under: false, prop: 148, face: 'effort', head: [0, 1], fx: [] },
    sw1: { fl: { x: -6 }, ff: 70, bl: { x: 6 }, bf: 70, lift: 2, lean: -8, x: -2, fa: { at: 'chest', dx: 11, dy: 6 }, ba: { at: 'prop:6' }, over: 'bh', under: false, prop: 166, face: 'special', head: [0, 1], vy: 2, fx: [{ k: 'glint', at: 'tip', r: 3 }] },
    ss0: { fl: { x: -10, y: 0.3 }, ff: 60, bl: { x: 9 }, drop: 6, lean: 8, x: 1, fa: { at: [17, 8] }, ba: { at: 'prop:5' }, over: 'bh', under: false, prop: 152, face: 'special', head: [1, -1], vy: -3, fx: [{ k: 'dust', at: ['fhand', -2, -6], dir: 1 }, { k: 'dust', at: ['fhand', -2, -6], dir: -1 }, { k: 'lines', at: 'tip', ang: 342, n: 3, len: 9, gap: 4 }] },
    // lets go and presents his planted beach with an open palm (the open umbrella and sun circle are Fx)
    ss1: { fl: { x: -7 }, bl: { x: 6 }, drop: 2.5, lean: -5, x: -3, fa: [64, 84], fh: 'open', ba: [-30, -12], bh: 'open', over: '', prop: null, face: 'grin', head: [0, 1], vx: -1, fx: [] },
    // then relaxes: arms folded, leaning back, sunglasses
    sh0: { fl: { x: -4 }, bl: { x: 7 }, drop: 1, lean: -9, x: -1, fa: { at: 'chest', dx: 5, dy: -2 }, ba: { at: 'chest', dx: 7, dy: 0 }, over: 'ba', prop: null, face: 'shades', head: [-1, 0], fx: [] },
    sh1: { fl: { x: -4 }, bl: { x: 7 }, drop: 1.5, lean: -10, x: -1, fa: { at: 'chest', dx: 5, dy: -1 }, ba: { at: 'chest', dx: 7, dy: 1 }, over: 'ba', prop: null, face: 'shades', head: [-1, -1], breath: 1, fx: [] },
    sr: { fl: { x: -4 }, bl: { x: 7 }, drop: 1, lean: -6, x: 0, fa: { at: 'hip', dx: 1, dy: 1, bend: 'back' }, ba: { at: 'hip', dx: 3, dy: 2, bend: 'back' }, over: '', prop: null, face: 'shadesgrin', head: [0, 1], fx: [] },
    // victory: pumps the umbrella like a pennant
    win0: { fa: { at: 'chest', dx: 10, dy: 3 }, ba: { at: 'prop:6' }, over: 'bh', under: false, prop: 152, face: 'grin' },
    win1: { fa: { at: 'chest', dx: 11, dy: 7 }, ba: { at: 'prop:6' }, over: 'bh', under: false, prop: 166, face: 'grin', lift: 3 }
  }
};

// DOC FAUXCI: the smallest hero. Oversized head, neat side-parted silver hair, big round glasses, thick brows,
// wry half-smile; long white lab coat over a dark suit with a teal tie; a comically huge syringe carried like a
// lance. Reads from the silhouette (lance + coat) and three colours: coat white, tie teal, fluid green.
// REFERENCE CHARACTER: copy this file's structure for new characters (see character-kit.md).

const SYRINGE = {
  carry: 187, // default angle (0 down, 90 forward, 180 up)
  tip: 34,    // u of the business end (used for 'tip' and FX)
  parts: [    // [u0, u1, v0, v1, colour, when]; u along the prop from the hand, +v = lit side
    [-7, 0, -0.5, 0.5, '#7d8698', '!pushed'],              // plunger rod, drawn back
    { ring: [-9.5, 0, 3.1, 1.4], c: '#2ec4c6', when: '!pushed' }, // thumb ring
    { ring: [-3.6, 0, 3.1, 1.4], c: '#2ec4c6', when: 'pushed' },
    [0, 1, -4, 4, '#9aa6ba'],                              // finger flange
    [0, 1, 2, 4, '#d5dcea'],
    [1.5, 18.5, -2.6, 2.6, '#cfe0ec'],                     // glass barrel
    [1.5, 18.5, 2, 2.6, '#ffffff'],
    [1.5, 18.5, -2.6, -2, '#93a7c2'],
    [2.5, 17.5, -1.6, 1.6, '#4fd68a', '!pushed'],          // the green stuff
    [2.5, 17.5, 0.6, 1.6, '#b4f7c4', '!pushed'],
    [2.5, 17.5, -1.6, -1.2, '#2a9a6c', '!pushed'],
    [2.5, 15, -0.5, 0.5, '#7d8698', 'pushed'],             // rod + rubber stopper once driven in
    [15, 17.5, -1.6, 1.6, '#3a4258', 'pushed'],
    [5, 5, 0, 2.6, '#51607c'], [8, 8, 1, 2.6, '#51607c'], [11, 11, 0, 2.6, '#51607c'], [14, 14, 1, 2.6, '#51607c'], // ticks
    [18.5, 20.5, -1.6, 1.6, '#9aa6ba'], [18.5, 20.5, 0.6, 1.6, '#d5dcea'], // shoulder
    [20.5, 22.5, -1, 1, '#7d8698'],                        // hub
    [22.5, 34, -0.5, 0.5, '#dfe6f0'],                      // needle
    [32, 34, -0.5, 0.5, '#ffffff']
  ]
};

const HEAD = {
  anchor: [9, 22], // the bitmap pixel that sits on the neck
  centre: [10, 11],
  pal: {
    H: '#fafbfd', h: '#d3d8e2', g: '#9aa2b8', G: '#666e8c', // hair: white highlight -> cool grey shadow
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#3f3b4a', c: '#bfeef0', W: '#ffffff', m: '#6e3838', M: '#3a1020', t: '#e8707a'
  },
  faces: {
    neutral: [
      '........ggggg........',
      '......ghHHHHhgg......',
      '.....ghHhhGhhhhg.....',
      '....ghHHhhhGhhhhg....',
      '...ghHhhhgdsssssss...',
      '...ghhhggdssSSSSsss..',
      '..ghhggGdsbbbbsssbb..',
      '..ghggGdbbbbbbbsbbb..',
      '..gggGGsskkkkkssskkk.',
      '..ggGdkkkccSSSkkkcSS.',
      '..GGdsSdkcSwkSkskSkS.',
      '..GddSDdkSSSSSkskSSS.',
      '...ddsdskSdddSkskSSS.',
      '...dsddsskkkkksSskkk.',
      '...dsssssssssdsSSSsss',
      '...ddsssssssdssdDdss.',
      '....dssssssdsssssm...',
      '....dssssssdmmmmms...',
      '.....dssssssdSSSs....',
      '.....dsssssssssss....',
      '......dssssssSSs.....',
      '.......ddssssss......',
      '........dddsssd......',
      '..........ddd........'
    ],
    blink: { on: 'neutral', put: [[9, 10, 'SSSSS', 'SDDDS'], [17, 10, 'SSS', 'DDS']] },
    effort: { on: 'neutral', put: [[10, 6, 'ssss'], [14, 8, 'b'], [16, 8, 'b'], [12, 16, 'mmmmmm', 'mwwwwm', 'mmmmm']] },
    hurt: { on: 'neutral', put: [[10, 6, 'sbbbb'], [13, 5, 'bb'], [8, 7, 's'], [9, 9, 'SSkSS', 'SSSkS', 'SSkSS'], [17, 9, 'SSk', 'SkS', 'SSk'], [12, 16, 'smmmms', 'mMMMMm', 'smmmm ']] },
    dizzy: { on: 'neutral', put: [[10, 9, 'kkk', 'kSk', 'kkk'], [18, 9, 'kk', 'Sk', 'kk'], [17, 16, 's'], [14, 18, 'tt', 'tt']] },
    grin: { on: 'neutral', put: [[9, 9, 'SSkSS', 'SkSkS'], [17, 9, 'SkS', 'kSk'], [11, 16, 'mmmmmmm', ' mwwwwm', '  mmmm']] },
    special: { on: 'neutral', put: [[9, 9, 'WWWWW', 'WWWcW', 'WWcWW', 'WcWWW'], [17, 9, 'WWW', 'WWc', 'WcW', 'cWW']] }
  }
};

const TWO = { ba: { at: 'prop:10' }, over: 'bh' }; // far hand supports the barrel

export default {
  name: 'DOC FAUXCI',
  build: 'small',
  body: { hand: 2.3 },
  style: 'thrust', // long two-handed prop: idle / walk / light chain come from the rig
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    coat: ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff'],
    suit: ['#141830', '#232a4a', '#36426c', '#5364a0'],
    shirt: ['#8f9bb8', '#c3cee0', '#eef2f7', '#ffffff'],
    tie: ['#0e5560', '#1a8f96', '#2ec4c6', '#8af0e6'],
    shoes: ['#06060c', '#12121c', '#23232e', '#4a4c5e']
  },
  outfit: {
    top: { kind: 'suit', mat: 'suit', shirt: 'shirt' },
    coat: { mat: 'coat', len: 6.5, open: 3.5 },
    tie: { mat: 'tie', len: 6 },
    legs: { kind: 'pants', mat: 'suit' },
    shoes: { mat: 'shoes' },
    decals: [ // torso space: at [s (px across, back -), uy (px below the shoulder line)]
      { at: [-3.5, 3], w: 3, h: 1, c: 'coat.1' }, // breast pocket
      { at: [-3, 1.5], w: 1, h: 2, c: '#2ec4c6' }, // pens
      { at: [-1.5, 2], w: 1, h: 1, c: '#d8343f' }
    ]
  },
  head: HEAD,
  prop: SYRINGE,
  poses: {
    // special THE BOOSTER: flick (glint) -> draw back past the ear -> full lunge -> plunger in -> wobble
    sw0: { fl: { x: -5 }, bl: { x: 6 }, drop: 1, lean: -3, fa: { at: 'chest', dx: 8, dy: 0 }, ba: { at: 'prop:15', dx: 3 }, over: 'bh', bh: 'open', prop: 150, face: 'special', head: [-1, 0], fx: [{ k: 'glint', at: ['head', 2, 1], r: 3 }, { k: 'drop', at: 'tip', ang: 150, n: 3, c: '#7cf0a8', c2: '#2a9a6c' }] },
    sw1: { fl: { x: -8 }, bl: { x: 6 }, drop: 3, lean: -14, x: -4, fa: { at: 'shN', dx: -7, dy: 6, bend: 'back' }, ba: { at: 'prop:22' }, over: 'bh', prop: 90, under: true, face: 'special', fx: [{ k: 'glint', at: 'tip', r: 2 }] },
    ss0: { fl: { x: -12, y: 0.3 }, ff: 60, bl: { x: 13 }, drop: 4.5, lean: 30, x: 7, fa: { at: 'chest', dx: 11, dy: 0 }, ...TWO, prop: 90, face: 'effort', vx: 6, fx: [{ k: 'blur', len: 10 }, { k: 'lines', at: 'prop:-4', ang: 90, n: 3, len: 14, gap: 6 }] },
    ss1: { fl: { x: -12, y: 0.3 }, ff: 60, bl: { x: 13 }, drop: 5, lean: 32, x: 8, fa: { at: 'chest', dx: 11, dy: 0 }, ...TWO, prop: 90, pstate: 'pushed', face: 'effort', vx: 3, fx: [{ k: 'drop', at: 'tip', ang: 90, n: 4, c: '#7cf0a8', c2: '#2a9a6c' }, { k: 'dust', at: 'bfoot', dir: -1 }] },
    sr: { fl: { x: -5 }, bl: { x: 9 }, drop: 2.5, lean: 14, x: 4, fa: { at: 'hip', dx: 6, dy: 1 }, ba: { at: 'face', dx: 1, dy: 2 }, over: 'ba', prop: 62, pstate: 'pushed', face: 'blink', head: [1, -1] }
  }
};

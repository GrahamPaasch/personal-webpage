// DASHBOARD GUY (Team Fauci runner): lives on the case-count dashboard. Short black hair crossed by a headset band,
// big ear cup with a teal light, boom mic, wide alarmed screen-tired eyes; grey quarter-zip, dark chinos, white
// sneakers, and an open laptop held out like a tray so everyone can see the red line going UP (snapped shut to hit
// with). Reads from the silhouette (ear cup + laptop tray) and three colours: zip grey, screen glow, chart red.
// Errand: typing. No special (runner).

const RED = '#ff3b4e';
const LAPTOP = {
  carry: 90,
  tip: 9,
  parts: [
    [-4, 9, -1.4, 0.4, '#9aa6ba', '!shut'],             // base, edge-on
    [-4, 9, -1.4, -0.8, '#5f6a80', '!shut'],
    [-3.5, 9, 0.4, 8, '#23263a', '!shut'],              // lid bezel, screen turned to the crowd
    [-2.5, 8, 1.4, 7, '#c8f6ff', '!shut'],              // glowing screen
    [-2.5, 8, 4, 4.4, '#8fd8ec', '!shut'],              // grid line
    ...[[-2, 2], [-1, 2], [0, 3], [1, 2.6], [2, 3.6], [3, 4.6], [4, 4.2], [5, 5.6]].map(([u, v]) => [u, u + 1, v, v + 0.9, RED, '!shut']),
    { poly: [[5, 5.4], [7.8, 7], [6.6, 4.4]], c: RED, when: '!shut' }, // the arrow: UP
    [-4, 9, -1.4, 1.3, '#9aa6ba', 'shut'],              // snapped shut: a slab
    [-4, 9, 0.5, 1.3, '#d5dcea', 'shut'],
    [-4, 9, -1.4, -0.8, '#5f6a80', 'shut'],
    [7.5, 8.5, 0, 0.6, '#2ec4c6', 'shut']               // status light
  ]
};

const HEAD = {
  anchor: [9, 19],
  centre: [15, 11],
  pal: {
    H: '#4a4656', h: '#2e2a36', g: '#1c1a24', G: '#0b0a12',   // short black hair
    B: '#8a93a8',                                              // headset band
    P: '#2a2c3a', p: '#454a5e', L: '#2ec4c6', O: '#26283a', q: '#8a93a8', // ear cup, team light, boom mic arm + foam
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#1c1418', m: '#5a2a28', M: '#2a0c14', t: '#e06a74'
  },
  faces: {
    neutral: [
      '.........BBhhhg........',
      '.......ghBBhHHHhhg.....',
      '.....ghhBBhHHHhhhhhg...',
      '....ghhhBBhhhhhhhhhhg..',
      '...ghhhBBhhhhhhhhhhhhg.',
      '...ghhhBBhhhhhhhhggggg.',
      '..ghhhBBhhhhhgdsSSSSs..',
      '..gghpPPpgggdsbbbssbb..',
      '..gpPPPPPpggdsssssssss.',
      '.pPPPPPPPPpdsswwksswks.',
      '.pPPPLPPPPpdsswkksswks.',
      '.pPPPPPPPPpdsdddssddSs.',
      '..pPPPPPPpddsssssssSSs.',
      '...dpPPPpqdsssssssdDs..',
      '...ddpppdsqqsssssssss..',
      '....ddsssssqqqqqqqqqOO.',
      '....dssssssssssmmmmsOOO',
      '.....dssssssssssss.....',
      '.....ddsssssssssss.....',
      '......dddssssssss......',
      '........ddddddd........'
    ],
    blink: { on: 'neutral', put: [[14, 9, 'sss', 'kkk'], [19, 9, 'ss', 'kk']] },
    effort: { on: 'neutral', put: [[14, 7, 'sss', 'bbb', 'wwk', 'wkk'], [19, 7, 'ss', 'bb'], [15, 16, 'wwww']] },
    hurt: { on: 'neutral', put: [[14, 7, 'bss', 'sbb', 'kss', 'skk'], [19, 9, 'ks', 'sk'], [15, 16, 'mMMm']] },
    dizzy: { on: 'neutral', put: [[14, 9, 'wkw', 'kwk'], [19, 9, 'kw', 'wk'], [15, 16, 'mmmm', ' tt']] },
    grin: { on: 'neutral', put: [[14, 9, 'sks', 'ksk'], [19, 9, 'ks', 'sk'], [15, 15, 'mmmmm', 'wwwwm']] }
  }
};

const GLOW = { k: 'glow', at: 'prop:2', r: 7, c: '#8fe6ff' };

export default {
  name: 'DASHBOARD GUY',
  build: 'runner',
  style: 'hold', // laptop tray: far-hand jab, laptop poke, overhead bonk (snapped shut)
  pal: {
    skin: ['#4a2a26', '#7a4a3a', '#a06a4e', '#c68e6c'],
    zip: ['#3e4458', '#5e667c', '#8890a4', '#b4bccc'],
    pants: ['#1e2230', '#2e3344', '#41475c', '#5f667e'],
    shoes: ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff']
  },
  outfit: {
    top: { kind: 'tee', mat: 'zip', sleeve: 'long' },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#9aa6ba' },
    neckwear: { kind: 'scarf', mat: 'zip', r: 1.5, len: 0, len2: 0 }, // the stand-up quarter-zip collar
    decals: [
      { at: [1.5, 0], w: 1, h: 4, c: '#d5dcea' },  // zip
      { at: [1.5, 4], w: 1, h: 1, c: '#2ec4c6' }   // zip pull
    ]
  },
  head: HEAD,
  prop: LAPTOP,
  poses: {
    // the dashboard is always open, always glowing, always going UP
    idle: { fa: [6, 84], fx: [GLOW] },
    idle3: { face: 'blink' },
    walk: { fa: [8, 84], fx: [GLOW] },
    l1w: { fa: [6, 84] }, l1s: { fa: [6, 84] },
    // snapped shut to hit with
    l2w: { pstate: 'shut' }, l2s: { pstate: 'shut' }, l3w: { pstate: 'shut' }, l3s: { pstate: 'shut' },
    // hides behind the open screen
    block0: { prop: 94, fa: { at: 'chest', dx: 6, dy: 3 }, ba: { at: 'prop:5', dx: 0, dy: -1 }, over: 'bh' }, block1: { prop: 104, fa: { at: 'chest', dx: 5, dy: 2 }, ba: { at: 'prop:5', dx: 0, dy: -1 }, over: 'bh' },
    // errand: TYPING (refreshing the numbers)
    use0: { device: false, prop: 90, fa: [4, 80], ba: { at: 'prop:2', dx: 0, dy: 1 }, over: 'bh', face: 'neutral', lean: 6, head: [1, -2], fx: [GLOW] },
    use1: { device: false, prop: 90, fa: [4, 80], ba: { at: 'prop:6', dx: 0, dy: 1 }, over: 'bh', face: 'neutral', lean: 6, head: [1, -2], fx: [GLOW] },
    // even on the bandwagon he is refreshing the dashboard
    ride0: { prop: 90, fa: { at: 'hip', dx: 6, dy: 4 }, ba: { at: 'prop:3', dx: 0, dy: 1 }, over: 'bh', face: 'neutral', fx: [GLOW] },
    ride1: { prop: 90, fa: { at: 'hip', dx: 6, dy: 5 }, ba: { at: 'prop:6', dx: 0, dy: 1 }, over: 'bh', face: 'neutral', fx: [GLOW] },
    // victory: shows the whole street the chart
    win0: { fa: [74, 92], ba: [20, 60], prop: 90, fx: [GLOW] },
    win1: { fa: [80, 96], ba: [150, 172], prop: 92, fx: [GLOW] }
  }
};

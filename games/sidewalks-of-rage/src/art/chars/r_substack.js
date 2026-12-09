// SUBSTACK DOC (runner): the contrarian MD with a newsletter. Slicked-back pompadour with grey temples, gold
// aviators, stubble and a smug smirk, cognac leather jacket over sage scrubs, white clogs. Reads from the
// silhouette (quiff + dangling stethoscope) and three colours: brown leather, sage scrubs, gold aviators (team
// orange lives in the stethoscope tubing). Swings the stethoscope like a flail; errand = scribbling a prescription.

const HEAD = {
  anchor: [10, 20],
  centre: [14, 12],
  pal: {
    H: '#a0704a', h: '#6a4228', g: '#46281a', G: '#2a160e', // slick brown hair: warm highlight -> deep shadow
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    e: '#c9c3bd', E: '#8f8780', // grey temples
    Y: '#ffe27a', y: '#c8962a', // gold aviator frames
    n: '#2a2238', l: '#5a3f6a', L: '#c0785a', // lenses: smoky top -> sunset reflection at the bottom
    v: '#c99482', // five o'clock shadow
    b: '#3a2418', m: '#8a3c34', M: '#3a1020', t: '#e8707a'
  },
  faces: {
    neutral: [
      '..............gghhg...',
      '...........gghhHHHhg..',
      '........gghhhhHHHHHhg.',
      '.....gghhhhhhhhhhHHHhg',
      '...gghHHHhhhhhhhhhhHhg',
      '..ghHHhhhhhhhhhhhhhhhg',
      '.ghhhhhhhhhhhgggggggg.',
      '.ghhhhheEgdsSSSSSsssd.',
      '.GhhheeEdsbbbbsssbbbs.',
      '.GhheeEgdyYYYYYYYYYYy.',
      '.Gheeyyyyynwnnnysnnny.',
      '.GghdSsddynnwnnysnnny.',
      '.GghdDsddyllllyssllly.',
      '..Ghddsddsyyyysssyyss.',
      '...gddsssSSSsssssdSSss',
      '....ddssdddssssssdDDs.',
      '.....dvsvssssssssmms..',
      '.....dsvsvsssmmmmdss..',
      '......dvsvsvsssSSvs...',
      '.......dvsvsvdvsSv....',
      '........ddvsvsvsv.....',
      '..........ddddddd.....'
    ],
    blink: { on: 'neutral', put: [[10, 10, 'ww'], [11, 11, 'ww'], [17, 10, 'w']] }, // lens flare instead of a blink
    effort: { on: 'neutral', put: [[10, 7, 'bb'], [10, 8, 'ss'], [18, 7, 'bb'], [18, 8, 'ss'], [17, 16, 'ss'], [13, 17, 'mwwwwm'], [14, 18, 'mmmm']] },
    hurt: { on: 'neutral', put: [[10, 8, 'bbss'], [12, 7, 'bb'], [17, 7, 'b'], [17, 8, 's'], [10, 10, 'n'], [11, 11, 'wn'], [12, 10, 'w'], [13, 11, 'w'], [12, 12, 'w'], [17, 16, 'ss'], [15, 16, 'mmm'], [13, 17, 'smMMMm'], [15, 18, 'mmm']] },
    dizzy: { on: 'neutral', put: [[10, 7, 'bb'], [10, 8, 'ss'], [11, 10, 'www'], [11, 11, 'wnw'], [11, 12, 'ww'], [17, 10, 'ww'], [18, 11, 'w'], [17, 16, 'ss'], [13, 17, 'smsmsm'], [16, 18, 'tt']] },
    grin: { on: 'neutral', put: [[10, 7, 'bbbb'], [10, 8, 'ssss'], [17, 7, 'bbb'], [17, 8, 'sss'], [10, 10, 'ww'], [12, 16, 'm'], [18, 16, 'm'], [12, 17, 'mwwwwwm'], [13, 18, 'mmmmm']] },
    write: { on: 'neutral', put: [[10, 8, 'sbbb'], [17, 16, 'ss'], [13, 17, 'mmmm'], [17, 17, 't']] } // scribbling: tongue out in concentration
  }
};

// stethoscope held by the ear tubes: the tubing hangs from the fist and the chest piece is the business end.
// pstate 'pen' swaps it for the prescription pen (errand frames).
const STETH = {
  carry: 0, tip: 13, sway: 9,
  parts: [
    { ring: [-2.6, 0, 2.6, 1.5], c: '#9aa6ba', clip: [-6, -2.6, -3, 3], when: '!pen' }, // ear tubes (a U above the fist)
    { disc: [-2.6, -2.2, 0.9], c: '#26262f', when: '!pen' }, { disc: [-2.6, 2.2, 0.9], c: '#26262f', when: '!pen' }, // ear tips
    [-1.5, 1, -0.6, 0.6, '#d5dcea', '!pen'],                 // yoke in the fist
    [1, 11, -0.7, 0.7, 'tube.2', '!pen'],                    // orange tubing
    [1, 11, 0.2, 0.7, 'tube.3', '!pen'],
    { disc: [12.3, 0, 2.5], c: '#9aa6ba', when: '!pen' },     // chest piece
    { disc: [12.3, 0.4, 1.7], c: '#d5dcea', when: '!pen' },
    { disc: [12.6, 0, 0.8], c: '#51607c', when: '!pen' },
    [-1, 5, -0.6, 0.6, 'tube.2', 'pen'],                      // the prescription pen
    [-1, 5, 0.1, 0.6, 'tube.3', 'pen'],
    [5, 6.5, -0.4, 0.4, '#26262f', 'pen']
  ]
};
// the prescription pad, shown in the far hand while scribbling
const PAD = {
  carry: 100, tip: 5,
  parts: [
    [-1, 7, -3.6, 3.6, '#d5dcea'],
    [-0.5, 6.5, -3.2, 3.4, '#ffffff'],
    [1, 1, -2.6, 2.6, '#8fb6e0'], [3, 3, -2.6, 2.6, '#8fb6e0'], [5, 5, -2.6, 1, '#8fb6e0'],
    [-1, -0.2, -3.6, 3.6, '#3a66b0']
  ]
};

export default {
  name: 'SUBSTACK DOC',
  build: 'runner',
  style: 'swing',
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    scrubs: ['#2c5444', '#467e64', '#68a884', '#a4d8b0'],
    leather: ['#341a12', '#5a2e1c', '#86482a', '#b47044'],
    shoes: ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff'],
    tube: ['#8a3a08', '#d0661a', '#f58a2a', '#ffc070'],
    metal: ['#51607c', '#7d8698', '#9aa6ba', '#d5dcea']
  },
  outfit: {
    top: { kind: 'tee', mat: 'scrubs', sleeve: 'short' },
    coat: { mat: 'leather', len: 1.5, open: 3.5 },
    legs: { kind: 'pants', mat: 'scrubs' },
    shoes: { mat: 'shoes', sole: '#7d8698' },
    neckwear: { kind: 'scarf', mat: 'tube', r: 0.9, len: 8, len2: 5 }, // the stethoscope round the neck (errand frames only)
    decals: [
      { at: [1.2, 0], w: 2, h: 2, c: 'skin.2' }, { at: [1.7, 2], w: 1, h: 1, c: 'skin.1' }, // scrubs V-neck
      { at: [2.6, 3], w: 1, h: 2, c: 'tube.2' }                                         // orange pen in the pocket
    ]
  },
  head: HEAD,
  prop: STETH,
  prop2: PAD,
  poses: {
    all: { wear: false, prop2: null },
    // idle: cocky, far hand on the hip, the stethoscope swung lazily like a pendulum
    idle: { fa: [18, 46], ba: { at: 'hip', dx: 2, dy: 3, bend: 'back' }, lean: -2 },
    idle0: { prop: 0 }, idle1: { prop: 24 }, idle2: { prop: 4 }, idle3: { prop: -22 },
    walk: { prop: undefined },
    // flail wind-ups: the chest piece trails behind the fist, then whips out straight in the strikes
    l1w: { prop: -30 }, l2w: { prop: -80 }, l3w: { prop: -60 },
    block0: { prop: 30 }, block1: { prop: 18 },
    getup: { prop: 20 }, jk: { prop: 250 },
    // errand: scribbling a prescription (stethoscope round the neck, pad held up in the far hand, orange pen)
    use0: { device: false, wear: true, pstate: 'pen', prop: 118, prop2: 150, fa: { at: 'chest', dx: 5, dy: -6 }, ba: { at: 'chest', dx: 9, dy: -5 }, head: [1, -2], face: 'write' },
    use1: { device: false, wear: true, pstate: 'pen', prop: 100, prop2: 148, fa: { at: 'chest', dx: 7, dy: -5 }, ba: { at: 'chest', dx: 9, dy: -5 }, head: [1, -2], face: 'write' },
    // bandwagon: hangs on with the far hand, waves the stethoscope overhead like a lasso
    ride0: { lean: -6, fa: [76, 150], ba: [-30, 20], prop: 100, face: 'grin', fx: [{ k: 'arc', at: 'fhand', r: 12, a0: -60, a1: 100, w: 2, sy: 0.45 }] },
    ride1: { lean: -3, fa: [70, 146], ba: [-34, 18], prop: -80, head: [0, 1], face: 'grin', fx: [{ k: 'arc', at: 'fhand', r: 12, a0: 120, a1: 280, w: 2, sy: 0.45 }] },
    // win: twirls it overhead, smug grin
    win0: { fa: [28, 146], ba: [36, 150], lean: -5, prop: 6, face: 'grin', fx: [{ k: 'glint', at: ['head', 3, 3], r: 2 }] },
    win1: { fa: [12, 128], ba: [20, 134], lean: -2, prop: 34, face: 'grin' },
    walk0: { fa: [-16, -6] },
    walk1: { fa: [-7, 4] },
    walk2: { fa: [8, 20] },
    walk3: { fa: [20, 38] },
    walk4: { fa: [8, 24] },
    walk5: { fa: [-6, 8] }
  }
};

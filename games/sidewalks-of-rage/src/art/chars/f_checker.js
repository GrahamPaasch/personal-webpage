// FACT CHECKER (Team Fauci runner): the earnest intern of truth. Glossy side-parted swoop, one smug raised brow,
// a floating blue "verified" badge hovering at his shoulder, navy blazer, khakis, a teal press lanyard and an
// oversized red rubber stamp. Reads from the silhouette (swoop + badge + stamp) and three colours: navy, khaki, badge blue.
// Errand: raises the stamp overhead and slams it on the counter (red ink flies). No special (runner).
// The badge is drawn in extra(): it bobs at the shoulder, greys and pops when hit, lies on the street when he is down.

const STAMP = {
  carry: 150,
  tip: 13.5,
  parts: [
    { disc: [-2.8, 0, 2.6], c: '#a8703a' },           // lacquered knob above the fist
    { disc: [-3.4, 1, 1.2], c: '#e0b070' },
    [-1, 6.5, -1, 1, '#8a5a2b'],                     // neck
    [-1, 6.5, 0.3, 1, '#c08a4c'],
    { taper: [6, 8, 1.2, 3.4], c: '#2a1c26' },        // collar flaring into the mount
    [8, 11.5, -5.5, 5.5, '#2a1c26'],                 // dark mount
    [8, 11.5, 4.3, 5.5, '#5a4656'],
    [8, 8.8, -5.5, 5.5, '#4a3a48'],
    [11.5, 13.5, -5.5, 5.5, '#c62a36'],              // red rubber face
    [11.5, 13.5, 4, 5.5, '#ff6b75'],
    [12.8, 13.5, -5.5, 5.5, '#8a1424']
  ]
};

const HEAD = {
  anchor: [9, 19],
  centre: [14, 10],
  pal: {
    H: '#c8925a', h: '#8e5c32', g: '#603a20', G: '#3c2414', // glossy chestnut
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#4a2c1c', m: '#a8504c', M: '#4a1a20', t: '#e8707a'
  },
  faces: {
    neutral: [
      '............gghhg.....',
      '.........gghhHHHhg....',
      '.......gghhHHHHhhhg...',
      '.....gghhHHHhhhhhhhg..',
      '...gghhhHHhhhhhhhhhhg.',
      '..ghhhhhhhhhhhhhhgggg.',
      '..ghhhhhhhhhgdsSSSsd..',
      '..ghhhhhhhgdsbbbsssss.',
      '..gghhhhhgdsbsssbsbbb.',
      '..gGghhhgdssskkkssskk.',
      '..gGGhhgdsssswwkssskw.',
      '...gGdSDsssssssssssSs.',
      '...gdSsDsssssssssssSss',
      '....dddssssssssssssdD.',
      '....dsssssssssssssms..',
      '....dsssssssssmmmmss..',
      '.....dssssssssSSSs....',
      '.....ddsssssssssss....',
      '......dddsssssssd.....',
      '........ddddddd.......',
      '..........ddd.........'
    ],
    blink: { on: 'neutral', put: [[13, 9, 'sss', 'kkk'], [19, 9, 'ss', 'kd']] },
    effort: { on: 'neutral', put: [[12, 7, 'sssss', 'bbbbb', ' wwk', ' wwk'], [19, 9, 'wk', 'wk'], [14, 14, '    s', 'mwwwm', 'mmmm']] },
    hurt: { on: 'neutral', put: [[12, 7, 'sbbbs', 'bssss', ' sss', ' kkk'], [19, 9, 'ss', 'kk'], [14, 14, '    s', 'mMMm', 'mmm']] },
    dizzy: { on: 'neutral', put: [[13, 9, 'wkw', 'kwk'], [19, 9, 'kw', 'wk'], [14, 14, '    s', 'mmmm', ' tt']] },
    grin: { on: 'neutral', put: [[13, 9, 'sks', 'ksk'], [19, 9, 'ks', 'sk'], [13, 14, 'mmmmmm', 'mwwwwm', ' mmmm']] }
  }
};

// the floating verified badge: hovers over the back shoulder, bobs, pops off when hit, greys out on the floor
const BADGE = ['#0f3a8a', '#1d63d0', '#3f9bff', '#a8dcff'];
const DEAD = ['#3b3d4d', '#6a6e80', '#9a9fae', '#c9cdd6'];
function badge(g, x, y, ramp, tickC) {
  g.ball(x, y, 3.7, 3.7, ramp, false);
  for (const [dx, dy] of [[-2, 0], [-1, 1], [0, 0], [1, -1], [2, -2]]) g.px(x + dx, y + dy, tickC);
}

export default {
  name: 'FACT CHECKER',
  build: 'runner',
  style: 'swing', // one-handed stamp: chop, backhand, overhead STAMP
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    blazer: ['#121a40', '#1f2c68', '#2f4392', '#4b66c2'],
    shirt: ['#8f9bb8', '#c3cee0', '#eef2f7', '#ffffff'],
    pants: ['#5e4a2a', '#937644', '#c4a264', '#e2c88e'],
    shoes: ['#2a1612', '#4a2a1e', '#74482e', '#a87448']
  },
  outfit: {
    top: { kind: 'suit', mat: 'blazer', shirt: 'shirt' },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#e8dcc4' },
    decals: [
      { at: [0.5, 0], w: 1, h: 4, c: '#2ec4c6' },  // teal lanyard
      { at: [0, 4], w: 3, h: 3, c: '#edf1f7' },     // press card
      { at: [0, 4], w: 3, h: 1, c: '#3f9bff' }
    ]
  },
  head: HEAD,
  prop: STAMP,
  extra(g, K, P, phase) {
    if (phase !== 'front') return;
    if (P.lie) { // knocked flat: the badge lies on the street beside him, greyed out
      badge(g, K.headA[0] - 26, 77, DEAD, '#e8e8ee');
      return;
    }
    const hit = P.face === 'hurt' || P.face === 'dizzy';
    if (P.prop === null) { badge(g, K.headA[0] - 7, K.headA[1] - 15, hit ? DEAD : BADGE, '#ffffff'); return; } // HUD portrait crop
    const x = K.headA[0] - 12 + (hit ? -2 : 0), y = K.headA[1] - 15 - (hit ? 3 : 0);
    badge(g, x, y, hit ? DEAD : BADGE, '#ffffff');
  },
  poses: {
    // idle: stamp cocked face-down out in front, far hand on the hip: "I'll be the judge of that"
    idle: { fa: [28, 104], ba: { at: 'hip', dx: 2, dy: 3, bend: 'back' }, prop: 46 },
    idle1: { fa: [28, 106], prop: 44 }, idle2: { fa: [30, 110], prop: 40 }, idle3: { fa: [28, 106], prop: 44 },
    walk: { fa: [26, 100], prop: 48 },
    walk1: { prop: 54 }, walk2: { prop: 50 }, walk4: { prop: 54 }, walk5: { prop: 50 },
    // errand: FACT-CHECK THE FLYER (raise high, slam down on the counter in front of him)
    use0: { device: false, prop: 196, fa: [192, 178], ba: { at: 'waist', dx: 10, dy: 2 }, bh: 'open', face: 'effort', lean: -5, head: [0, 0] },
    use1: { device: false, prop: 0, fa: [76, 30], ba: [60, 40], bh: 'open', face: 'effort', lean: 18, drop: 3, x: 1, fx: [{ k: 'drop', at: 'tip', ang: 70, n: 3, c: '#ff6b75', c2: '#c62a36' }, { k: 'drop', at: 'tip', ang: -60, n: 2, c: '#ff6b75', c2: '#c62a36' }] },
    ride0: { fa: [132, 160], prop: 158 },
    ride1: { fa: [118, 150], prop: 146 },
    win0: { fa: [156, 162], ba: { at: 'hip', dx: 3, dy: 3, bend: 'back' }, prop: 156, fx: [{ k: 'glint', at: ['head', -15, 8], r: 2 }] },
    win1: { fa: [168, 172], ba: { at: 'hip', dx: 3, dy: 3, bend: 'back' }, prop: 168, fx: [{ k: 'glint', at: ['head', -19, 4], r: 3 }] }
  }
};

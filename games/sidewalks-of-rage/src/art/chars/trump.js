// DONALD THUMP: the big man in the long navy suit. THE swooping golden hair (a forward crest over the brow, wings
// swept back over the ears), tan face with pale rings round squinting eyes, pursed mouth, extra-long red tie.
// Reads from the silhouette (hair crest + boxy suit + driver) and three colours: navy suit, red tie, gold hair.
// Prop: a gold-headed golf driver swung one-handed (team orange is the pill bottle).
// Special WHAT DO YOU HAVE TO LOSE? (grab): holds a pill bottle up by his face like an infomercial and rattles it
// (sw0), offers it (sw1), lunges and grabs the collar (ss0, ss1), tips it out over the victim at arm's length
// (sh0, sh1), then a thumbs-up for the crowd (sr). Win: the double thumbs-up.

const DRIVER = {
  carry: 150,
  tip: 31,
  parts: [
    [-3, 4, -1.1, 1.1, '#26232e'],                 // rubber grip
    [-3, 4, 0.3, 1.1, '#4a4656'],
    [4, 28, -0.5, 0.5, '#9aa6ba'],                 // steel shaft
    [4, 28, 0.1, 0.5, '#d5dcea'],
    { oval: [30, -1.6, 2.6, 4.2], c: '#a8740e' },  // gold club head (the toe sits ahead of the shaft)
    { oval: [30.3, -1.2, 1.8, 3.2], c: '#ffd23f' },
    { oval: [30.8, -0.6, 0.8, 1.6], c: '#fff3a0' },
    [27, 29, -0.8, 0.8, '#7d8698']                 // hosel
  ]
};

// the special's pill bottle, in the far hand: team-orange amber, white label, white cap (off while pouring)
const BOTTLE = {
  carry: 170,
  tip: 10,
  parts: [
    [-2, 7.5, -2.4, 2.4, '#b4500f'],
    [-2, 7.5, 0.6, 2.4, '#f0842c'],
    [-2, 7.5, 1.5, 2.4, '#ffb070'],
    [2, 5, -2.4, 2.4, '#edf1f7'],                  // label
    [2, 5, -2.4, -1.4, '#b3c1d9'],
    [7.5, 10, -2.7, 2.7, '#edf1f7', '!pour'],      // child-proof cap
    [7.5, 10, 1.4, 2.7, '#ffffff', '!pour'],
    [7.5, 10, -2.7, -1.6, '#b3c1d9', '!pour'],
    [7.5, 8.5, -1.7, 1.7, '#3a2a20', 'pour']       // open neck while pouring
  ]
};

const HEAD = {
  anchor: [12, 20],
  centre: [16, 14],
  pal: {
    H: '#fff4b0', h: '#f7d75e', g: '#e0a92e', G: '#a5701a', // the hair: pale gold -> ochre
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    p: '#f9dcc0', b: '#c9973c', W: '#ffffff', m: '#c8705e', M: '#5a1a22', t: '#e8707a'
  },
  faces: {
    neutral: [
      '.............hhhhh........',
      '.........hhhhHHHHHhh......',
      '......hhhHHHHHHHHHHHhh....',
      '....ghhHHHHHHhhhhhhHHHhh..',
      '...ghhHHHhhhhhhgggghhhHhh.',
      '..ghhHHhhhhhgggGGGGghhhhhh',
      '..ghhhhhhhggGGGGGGGGGghhhG',
      '.gghhhhhggGdsSSSSSSSGGgg..',
      '.ghhhhhgGddsSSSSSSSSSSs...',
      'gghhhhgGdssSSSSSSSSSSSSs..',
      'ghhhhgGdssbbbbbsSsbbbbbs..',
      'ghhhGdSdsspppsssSSspppSs..',
      '.ghhGdsDspWkkpssSSpWkpSs..',
      '.gghGdDdsspppssSSssppsSSs.',
      '..gGdddsssssssssSSsssSSSss',
      '...gddDsssssssssssSsdDsss.',
      '....dssssssssssssssssssss.',
      '....dsssssssssssssmmmms...',
      '.....ssssssssssssmMMmmS...',
      '.....dssssssssssssmmms....',
      '......ddssssssssssssd.....',
      '.......dddssssssssdd......',
      '.........dddddddddd.......'
    ],
    blink: { on: 'neutral', put: [[10, 12, 'DDD'], [19, 12, 'DD']] },
    effort: { on: 'neutral', put: [[10, 10, 'sbbbb'], [13, 11, 'bb'], [18, 10, 'bbbbs'], [18, 11, 'b'], [10, 12, 'kkk'], [19, 12, 'kk'], [16, 16, 'mmmmmm', 'mwwwwm', 'smmmms']] },
    hurt: { on: 'neutral', put: [[10, 9, 'bbbbb'], [10, 10, 'sssss'], [18, 9, 'bbbbb'], [18, 10, 'sssss'], [10, 12, 'kkk'], [19, 12, 'kk'], [17, 16, 'mmmmm', 'mMMMm', 'mMMMm', ' mmm ']] },
    dizzy: { on: 'neutral', put: [[10, 11, 'kkk', 'kWk', 'kkk'], [19, 11, 'kk', 'Wk', 'kk'], [17, 16, 'mmmmm', 'mMMMm', ' tt  ']] },
    grin: { on: 'neutral', put: [[10, 11, 'pkp', 'kpk'], [19, 11, 'kk', 'pp'], [15, 16, 'mmmmmmm', 'mwwwwwm', ' mmmmm ']] },
    special: { on: 'neutral', put: [[10, 8, 'bbbbb'], [10, 9, 'sssss'], [10, 10, 'sssss'], [10, 12, 'WWk'], [18, 16, ' mm ', 'mMMm', 'mMMm', ' mm ']] }
  }
};

const SKIN = ['#7a3c2c', '#bf7350', '#e3986a', '#f6bf8f'];
const OFF = { under: false, stretch: {}, over: '' };
const pills = (at, ang, n = 3) => ({ k: 'drop', at, ang, n, c: '#ffffff', c2: '#ff9ab8' });

// thumbs-up: a sideways fist with the thumb up at its BACK edge and knuckle creases in front, on whichever hand
// the pose tags in pstate ('thumbF' = far hand drawn in front with over: 'ba', 'thumbN' = near hand). pstate only
// switches prop parts, so the tags are otherwise harmless.
function extra(g, K, pose, phase) {
  if (phase !== 'front') return;
  const tags = [].concat(pose.pstate || []);
  const thumb = ([hx, hy], dk) => { // dk: the far hand drawn behind the body is one tone darker
    g.rect(hx - 2, hy - 6, 1, 3, SKIN[3 - dk]);
    g.rect(hx - 1, hy - 6, 1, 3, SKIN[2 - dk]);
    g.px(hx - 1, hy - 3, SKIN[1 - dk]);
    g.px(hx + 2, hy - 1, SKIN[1 - dk]);
    g.px(hx + 2, hy + 1, SKIN[1 - dk]);
  };
  if (tags.includes('thumbN')) thumb(K.armN.hand, 0);
  if (tags.includes('thumbF')) thumb(K.armF.hand, pose.over === 'ba' ? 0 : 1);
}

export default {
  name: 'DONALD THUMP',
  build: 'wide',
  style: 'swing',
  pal: {
    skin: SKIN,
    suit: ['#141830', '#232a4a', '#36426c', '#5364a0'],
    shirt: ['#8f9bb8', '#c3cee0', '#eef2f7', '#ffffff'],
    tie: ['#5e0c16', '#a3172a', '#d9283c', '#ff6b6b'],
    shoes: ['#0b0a12', '#17171f', '#26262f', '#454758']
  },
  outfit: {
    top: { kind: 'suit', mat: 'suit', shirt: 'shirt' },
    coat: { mat: 'suit', len: 4.5, open: 2.5 }, // the long boxy jacket
    tie: { mat: 'tie', len: 16, w: 1.5 },
    legs: { kind: 'pants', mat: 'suit' },
    shoes: { mat: 'shoes', sole: '#4a4458' }
  },
  head: HEAD,
  prop: DRIVER,
  prop2: BOTTLE,
  extra,
  poses: {
    all: { prop2: null }, // the bottle only comes out for the special
    // the driver rests on the near shoulder, club head poking out behind the hair; chin up, far hand loose
    idle: { fa: { at: 'chest', dx: 4, dy: -1 }, ba: [8, 24], under: true, lean: -2 },
    idle0: { prop: 236 }, idle1: { prop: 236 }, idle2: { prop: 238 }, idle3: { prop: 237 },
    walk: { fa: { at: 'chest', dx: 4, dy: -1 }, under: true, prop: 235, lean: 1 },
    l3w: { over: '', ba: [150, 170] }, // overhead wind-up: the far hand stays behind the head, not over the face
    // special WHAT DO YOU HAVE TO LOSE?: holds the bottle up by his face like an infomercial and rattles it, near
    // palm out -> offers it at arm's length -> near hand grabs the collar -> far hand tips the bottle out over the
    // victim (sh loop) -> thumbs-up. The bottle stays in the far hand, drawn in front (over: 'ba').
    sw0: { ...OFF, fl: { x: -5 }, bl: { x: 6 }, drop: 1.5, lean: -6, x: -2, prop: null, prop2: 180, over: 'ba',
      ba: { at: 'neck', dx: 15, dy: 9 }, fa: [40, 100], fh: 'open', face: 'special', head: [-3, 0],
      fx: [{ k: 'waves', at: 'tip2', ang: 135, n: 2, r: 3, gap: 3, spread: 100 }, { k: 'waves', at: 'tip2', ang: 225, n: 2, r: 3, gap: 3, spread: 100 }] },
    sw1: { ...OFF, fl: { x: -7 }, bl: { x: 8 }, drop: 3, lean: 10, x: 1, prop: null, prop2: 140, over: 'ba',
      ba: { at: 'chest', dx: 15, dy: 3 }, fa: { at: 'chest', dx: 7, dy: -3 }, fh: 'open', face: 'special', head: [-1, 0], vx: 2,
      fx: [{ k: 'waves', at: 'tip2', ang: 120, n: 2, r: 3, gap: 3, spread: 100 }] },
    ss0: { ...OFF, fl: { x: -10, y: 0.3 }, ff: 60, bl: { x: 12 }, drop: 4, lean: 18, x: 5, prop: null, prop2: 200,
      fa: { at: [19, 24] }, stretch: { fa: 1.3 }, fh: 'open', ba: [-30, 10], face: 'effort', vx: 5,
      fx: [{ k: 'lines', at: ['fhand', -4, 0], ang: 90, n: 3, len: 11, gap: 5 }] },
    ss1: { ...OFF, lift: 0, fl: { x: -9 }, bl: { x: 10 }, drop: 3.5, lean: 6, x: 3, prop: null, prop2: 150, pstate: 'pour', over: 'ba',
      fa: { at: [7, 21] }, ba: { at: 'neck', dx: 17, dy: 4 }, face: 'special', head: [-2, 0], vx: 1 },
    // the hold: near fist on the victim's lapel (they hang 11 px ahead, lifted), the bottle tipped out over them
    sh0: { ...OFF, fl: { x: -8 }, bl: { x: 7 }, drop: 3, lean: -5, x: -2, prop: null, prop2: 72, pstate: 'pour', over: 'ba',
      fa: { at: [5, 21] }, ba: { at: 'neck', dx: 19, dy: 1 }, face: 'special', head: [-2, 0], fx: [pills('tip2', 30, 2)] },
    sh1: { ...OFF, fl: { x: -8 }, bl: { x: 7 }, drop: 3.5, lean: -7, x: -3, prop: null, prop2: 50, pstate: 'pour', over: 'ba',
      fa: { at: [5, 20] }, ba: { at: 'neck', dx: 19, dy: 0 }, face: 'grin', head: [-2, -1], fx: [pills('tip2', 14, 4)] },
    // pay-off: lets go and gives the crowd a thumbs-up at arm's length
    sr: { ...OFF, fl: { x: -5 }, bl: { x: 7 }, drop: 2, lean: -5, fa: { at: 'hip', dx: 3, dy: 2 }, prop: null, pstate: 'thumbF',
      ba: [78, 112], over: 'ba', face: 'grin', head: [0, 1], vx: -1 },
    // personality: the double thumbs-up, bouncing; driver tucked away
    win0: { ...OFF, fl: { x: -5 }, bl: { x: 6 }, drop: 2.5, lean: -4, x: -1, fa: { at: 'waist', dx: 8, dy: 0 }, ba: [70, 104], prop: null, pstate: ['thumbN', 'thumbF'], face: 'grin' },
    win1: { ...OFF, fl: { x: -5 }, ff: 70, bl: { x: 6 }, bf: 74, lift: 2, lean: -6, x: -1, fa: { at: 'waist', dx: 8, dy: 1 }, ba: [74, 100], prop: null, pstate: ['thumbN', 'thumbF'], face: 'special', head: [0, 1], vy: 1 }
  }
};

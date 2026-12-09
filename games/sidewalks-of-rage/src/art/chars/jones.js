// ALEX MEGAPHONES: the shouter. Wide and barrel-chested, short brown hair, a broad pink stubbly face with the mouth
// permanently mid-shout (it goes tomato red, steam from the ears, when he really gets going); black open-collar
// shirt, brown slacks; a white megaphone with a red bell. Reads from the silhouette (barrel chest + megaphone at
// the mouth) and three colours: black shirt, red face, white megaphone (team orange: the supplement bottle on his belt).
// Special BULLHORN RANT: a huge inhale, puffing up and reddening (sw0, sw1), the megaphone blast (ss0, ss1, held in
// sh0, sh1; the cone of noise is Fx's), then he sags, hands on knees, panting (sr).

const MEGAPHONE = {
  carry: 70,
  tip: 14,
  parts: [
    [-5, -2, -1.2, 1.2, '#3a3440'],              // mouthpiece
    [0.5, 3, -4.5, -1.5, '#3a3440'],             // pistol grip under the body
    { taper: [-2.5, 8.5, 2, 3.2], c: '#d9dce6' }, // white body
    { taper: [-2.5, 8.5, 1, 1.6], v: 1.2, c: '#ffffff' },
    { taper: [8, 14, 3.2, 6.2], c: '#d8343f' },   // red bell
    { taper: [8, 14, 1.4, 3], v: 2.4, c: '#ff6a70' },
    [13.2, 14.4, -6.2, 6.2, '#f4f0ea'],          // rim
    [13.2, 14.4, -6.2, -3.5, '#b9b6c4']
  ]
};

const HEAD = {
  anchor: [10, 18], // sunk into the traps: no neck
  centre: [12, 11],
  pal: {
    H: '#9a6a44', h: '#74492c', g: '#52321e', G: '#382114', // short brown hair
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    u: '#c8826a', U: '#a06050', // stubble
    b: '#4a2a1e', m: '#8a2c2c', M: '#3a0c14', t: '#d85a64', W: '#fff6e6'
  },
  faces: {
    neutral: [
      '........hhhhhhh.......',
      '......hhHHHHHHHhh.....',
      '....hhHHHhhhhhHHHh....',
      '...ghHHhhhhhhhhhHhh...',
      '..ghhhhhhhhhhhhhhhhh..',
      '..ghhhhhhhggghhhhghhh.',
      '.gghhhhhhgdssSSSsssgh.',
      '.gghhhhhgdssSSSSSSsss.',
      '.ggghhhgdsbbbsssssbbbs',
      '.gGgggDdsssdbbbssbbdss',
      '..GgdSDdssswwkdssdkwss',
      '..GgdSDdssssddssssdSSs',
      '..gddDDdsssssssssSSSSs',
      '...dduddsssssssssdDds.',
      '...duUussssmmmmmmmssu.',
      '....uUuussmWWWWWWWmuu.',
      '....UuUuumMMMMMMMMMuU.',
      '.....UuUumMMMttMMMmu..',
      '.....UUuuumMMMMMMmuu..',
      '......UUuuuummmmmuu...',
      '........UUUUUUUUU.....'
    ],
    blink: { on: 'neutral', put: [[11, 10, 'dDD'], [18, 10, 'Dd']] },
    effort: { on: 'neutral', put: [[10, 8, 'sbbb'], [11, 9, 'sbbbb'], [10, 15, 'mWWWWWWWWm', 'mWWWWWWWWm', 'mmmmmmmmmm', ' uuuuuuuu']] },
    hurt: { on: 'neutral', put: [[10, 8, 'ssss'], [11, 7, 'bbb'], [12, 9, 'ss'], [11, 10, 'kkk'], [18, 10, 'kk'], [10, 14, 'ssuumm', 'uusmWWm', 'uumMMMMm', 'uumMMMMm', 'uuummmm']] },
    dizzy: { on: 'neutral', put: [[11, 9, 'kkk', 'kwk', 'kkk'], [18, 9, 'kk', 'wk', 'kk'], [10, 15, ' mmmmmmm', 'mMMMMMMMm', 'mMMttMMMm', ' mmttmmm']] },
    // the big shouty laugh: brows up, eyes squeezed happy
    grin: { on: 'neutral', put: [[10, 7, 'sbbb'], [10, 8, 'bssss'], [17, 7, 'bbb'], [17, 8, 'sss'], [11, 9, 'sssss'], [11, 10, 'DkkD'], [11, 11, 'dsss'], [17, 9, 'sss'], [17, 10, 'Dkk'], [17, 11, 'ssd'],
      [10, 14, 'mmmmmmmmm', 'mWWWWWWWWm', 'mMMMMMMMMm', 'mMMMttMMMm', ' mMMMMMMm', '  mmmmmm']] }
  }
};
// face recipes: patch a copy of a face, then tint the skin (he goes pink, then tomato red)
const patch = (rows, puts) => {
  const g = rows.map((r) => r.split(''));
  for (const [x, y, ...lines] of puts) lines.forEach((l, j) => [...l].forEach((c, i) => { if (c !== ' ') g[y + j][x + i] = c; }));
  return g.map((r) => r.join(''));
};
const tint = (rows, map) => rows.map((r) => r.replace(/[SsdDuU]/g, (c) => map[c]));
const PINK = { S: 'P', s: 'p', d: 'o', D: 'O', u: 'y', U: 'Y' };
const RED = { S: 'R', s: 'r', d: 'q', D: 'Q', u: 'v', U: 'V' };
Object.assign(HEAD.pal, {
  P: '#fbb8a0', p: '#ef8670', o: '#c44c40', O: '#7e2428', y: '#d06a5c', Y: '#a84a44',
  R: '#ff9a7e', r: '#ec5a44', q: '#b8302a', Q: '#781618', v: '#c8443a', V: '#9a2c2a',
  Z: '#ffffff', z: '#c8d0de' // bulging eye whites
});
const N = HEAD.faces.neutral;
// the inhale: lips clamped shut, cheeks blown out, eyes popping
const SHUT = [[11, 9, 'sbbbs'], [11, 10, 'wZk'], [18, 10, 'kZ'], [9, 14, 'ssssssss', 'ssssssss', 'sssmmmmss', 'ssmMMMMms', 'sssmmmmss', 'ussssssuu'], [6, 12, 'ss'], [20, 13, 's']];
HEAD.faces.inhale = tint(patch(N, SHUT), PINK);
HEAD.faces.inhale2 = tint(patch(N, [...SHUT, [10, 8, 'bbbb'], [9, 9, 'b']]), RED);
// the blast: tomato red, mouth at full stretch, eyes bulging
HEAD.faces.rant = tint(patch(N, [[10, 8, 'bbbb'], [11, 9, 'sbbbb'], [11, 10, 'Zwk'], [18, 10, 'kZ'], [9, 14, 'smmmmmmmmm', 'mWWWWWWWWWm', 'mMMMMMMMMMm', 'mMMMMttMMMm', 'mMMMttttMMm', ' mmmmmmmmm']]), RED);
HEAD.faces.special = HEAD.faces.rant;
// winded: half-lidded, tongue out, still pink
HEAD.faces.pant = tint(patch(N, [[11, 9, 'sssss'], [11, 10, 'dDk'], [18, 10, 'Dk'], [10, 17, 'mMMttMMm', 'mmmttmm']]), PINK);

const STAND = { fl: { x: -5 }, bl: { x: 6 } };
const STEAM = ['#9aa6ba', '#d5dcea', '#f4f6fa', '#ffffff'];

export default {
  name: 'ALEX MEGAPHONES',
  build: 'wide',
  body: { chest: [10.5, 10.5] }, // barrel chest
  style: 'hold',
  pal: {
    skin: ['#7c3232', '#c06a52', '#e59a7a', '#f8c8a8'],
    blk: ['#0b0a12', '#17171f', '#26262f', '#454758'],
    pants: ['#3a2a20', '#5e4634', '#86664a', '#ac8c68'],
    shoes: ['#1c1410', '#2e221a', '#46342a', '#6a5040']
  },
  outfit: {
    top: { kind: 'suit', mat: 'blk', shirt: 'skin' },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#d9cfbb' },
    belt: '#22160f',
    decals: [
      { at: [-3, 13], w: 2, h: 3, c: '#f0842c' }, // the supplement bottle on the belt
      { at: [-3, 12], w: 2, h: 1, c: '#f6f1e6' }
    ]
  },
  head: HEAD,
  prop: MEGAPHONE,
  poses: {
    idle1: { breath: 2 }, // the chest swells between rants
    // special BULLHORN RANT: suck in the whole street -> go red -> blast -> sag, panting
    sw0: { fl: { x: -5 }, bl: { x: 7 }, drop: 1, lean: -10, breath: 2, x: -1, fa: [-40, 10], ba: [-48, 30], bh: 'open', prop: -40, face: 'inhale', head: [-1, 1],
      fx: [{ k: 'lines', at: ['face', 7, -4], ang: -90, n: 3, len: 7, gap: 3 }] },
    sw1: { fl: { x: -6 }, bl: { x: 7 }, drop: 0, lean: -18, breath: 3, x: -2, fa: [-62, -20], ba: [-70, 4], bh: 'open', prop: -64, face: 'inhale2', head: [-2, 2],
      fx: [{ k: 'lines', at: ['face', 7, -4], ang: -100, n: 3, len: 10, gap: 3 }] },
    ss0: { fl: { x: -8, y: 0.3 }, ff: 64, bl: { x: 9 }, drop: 3, lean: 12, x: 3, fa: { at: 'face', dx: 5, dy: -3 }, ba: [44, 116], prop: 90, face: 'rant', head: [1, 0], vx: 1,
      fx: [{ k: 'waves', at: 'tip', ang: 90, n: 3, r: 3, gap: 4, spread: 60 }] },
    ss1: { fl: { x: -9, y: 0.3 }, ff: 62, bl: { x: 10 }, bf: 90, lift: 0, drop: 3.5, lean: 16, x: 4, fa: { at: 'face', dx: 5, dy: -3 }, ba: [36, 104], prop: 92, face: 'rant', head: [2, -1], vx: 1,
      fx: [{ k: 'waves', at: 'tip', ang: 90, n: 4, r: 4, gap: 4, spread: 70 }] },
    sh0: { fl: { x: -9, y: 0.3 }, ff: 62, bl: { x: 10 }, drop: 3, lean: 14, x: 4, fa: { at: 'face', dx: 5, dy: -3 }, ba: [40, 112], prop: 88, face: 'rant', head: [1, 0],
      fx: [{ k: 'waves', at: 'tip', ang: 90, n: 3, r: 5, gap: 4, spread: 64 }] },
    sh1: { fl: { x: -9, y: 0.3 }, ff: 62, bl: { x: 10 }, drop: 4, lean: 17, x: 4, fa: { at: 'face', dx: 5, dy: -3 }, ba: [34, 100], prop: 93, face: 'rant', head: [2, -1],
      fx: [{ k: 'waves', at: 'tip', ang: 90, n: 4, r: 3, gap: 4, spread: 74 }] },
    sr: { fl: { x: -4 }, bl: { x: 8 }, drop: 5, lean: 32, bend: 10, x: 1, fa: { at: 'fknee', dx: 3, dy: 3 }, ba: { at: 'bknee', dx: 3, dy: 4 }, prop: 30, face: 'pant', head: [1, -1],
      fx: [{ k: 'drop', at: ['head', -4, 8], ang: 200, n: 3, c: '#d8f0ff', c2: '#8fb8e0' }] },
    // personality: the victory rant, megaphone to the sky
    win0: { ...STAND, drop: 1.5, lean: -6, fa: [176, 186], ba: [40, 120], prop: 160, face: 'grin', head: [0, 1], fx: [] },
    win1: { fl: { x: -5 }, ff: 66, bl: { x: 6 }, bf: 70, lift: 3, lean: -10, fa: { at: 'face', dx: 4, dy: -2 }, ba: [168, 178], prop: 146, face: 'rant', head: [-1, 1], vy: 2,
      fx: [{ k: 'waves', at: 'tip', ang: 146, n: 4, r: 4, gap: 4, spread: 70 }] },
    held0: { face: 'rant', fx: [{ k: 'waves', at: ['face', 6, -4], ang: 90, n: 2, r: 2, gap: 3 }] }, // still shouting
    held1: { face: 'effort' }
  },
  // steam out of the ears once he's gone red
  extra(g, K, pose, phase) {
    if (phase !== 'front' || (pose.face !== 'inhale2' && pose.face !== 'rant')) return;
    const [x, y] = K.head, big = pose.face === 'inhale2' ? 1 : 0;
    g.ball(x - 8.5, y, 1.3, 1.1, STEAM);                                   // a jet out of the ear...
    g.ball(x - 12, y - 3, 2.2, 2, STEAM);                                    // ...then puffs rising off it
    g.ball(x - 13.5 - big, y - 8 - big, 2.4 + big * 0.5, 2.2 + big * 0.4, STEAM);
  }
};

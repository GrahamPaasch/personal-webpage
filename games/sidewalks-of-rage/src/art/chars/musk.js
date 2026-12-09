// ELON MUST-POST: the poster. Big swept-back dark quiff, pale long jaw, a lopsided smirk; black tee under a dark
// slate jacket, dark jeans; a comically big phone glowing electric blue, never out of his hand.
// Reads from the silhouette (quiff + hunched phone pose) and three colours: black tee, pale skin, phone blue
// (team orange lives in the phone case).
// Special FREE AMERICA NOW: hunches over the phone thumbing furiously, the screen lighting his face (sw0, sw1),
// then flings both arms up as the post goes out (ss0, ss1, held in sh0, sh1), then checks the replies (sr).

const PHONE = {
  carry: 160,
  tip: 11,
  parts: [
    [-1.5, 11.5, -3, 3, '#f0842c'],      // orange case (team accent)
    [-1, 11, -2.5, 2.5, '#1b1c28'],      // bezel
    [0, 10, -1.9, 1.9, '#3f8fe8'],       // screen
    [0, 10, 0.4, 1.9, '#8fd4ff'],        // lit half
    [1.5, 2.5, -1.2, 1.2, '#ffffff'],    // the feed
    [4, 5, -1.2, 0.6, '#d8f2ff'],
    [6.5, 7.5, -1.2, 1.2, '#d8f2ff'],
    [9, 10, -0.4, 0.4, '#ffffff']        // camera dot
  ]
};

// a toy rocket in the free hand: the third-hit bonk
const ROCKET = {
  carry: 96,
  tip: 10,
  parts: [
    { poly: [[-2.5, -2.8], [1.5, -1.2], [1.5, 1.2], [-2.5, 2.8]], c: '#f0842c' }, // fins
    [-2, 7.5, -1.5, 1.5, '#b9c2d4'],            // silver body
    [-2, 7.5, 0.3, 1.5, '#f2f5fa'],
    { poly: [[7.5, -1.5], [10.5, 0], [7.5, 1.5]], c: '#d8343f' }, // nose cone
    { disc: [4.5, 0.2, 0.9], c: '#3f8fe8' }    // porthole
  ]
};

const HEAD = {
  anchor: [10, 22],
  centre: [13, 12],
  pal: {
    H: '#6b4a3a', h: '#47302a', g: '#2f201d', G: '#1f1414', // dark brown hair: warm highlight -> near black
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#2c1e1c', m: '#a4584e', M: '#3a1020', t: '#e8707a', W: '#ffffff',
    L: '#e4f6ff', l: '#7cc4ff' // the screen reflected in his eyes
  },
  faces: {
    neutral: [
      '...........hhhhhh.....',
      '.........hhHHHHHHhh...',
      '.......hhHHHHHhhHHHh..',
      '.....ghHHHhhhhhhhhHh..',
      '....ghHHhhhgghhhhhHh..',
      '...ghhhhhgghhhhhhhhg..',
      '..ghhhhhgghhhhhhggds..',
      '..gghhhggGdsSSSSSSss..',
      '.gghhhgGdssSSSSSSSSs..',
      '.gGhhgGdsbbbbbssbbbb..',
      '.gGggDDdsdwkkdssssdkw.',
      '.gGgdSDdssdddssssssSs.',
      '..GgdSDdssssssssssSSs.',
      '..GgdDDdssssssssssSSSs',
      '...gddDdsssssssssdDd..',
      '...gddddssssssssssss..',
      '....dddssdssssssssms..',
      '....ddssssdmmmmmmmm...',
      '....ddssssssssssssd...',
      '.....dssssssssssSs....',
      '.....ddssssssssSss....',
      '......ddssssssdSs.....',
      '.......dddssssssd.....',
      '.........ddddddd......'
    ],
    blink: { on: 'neutral', put: [[9, 10, 'dDDDd'], [18, 10, 'dDD']] },
    // effort: brows knit, teeth set in a sideways grimace
    effort: { on: 'neutral', put: [[9, 9, 'sbbbbb'], [16, 9, 'bbb'], [10, 10, 'wkk'], [10, 16, 'mmmmmmmmm', 'mWWWWWWWm', ' mmmmmmm']] },
    hurt: { on: 'neutral', put: [[9, 8, 'sbbbb'], [9, 9, 'bssss'], [16, 9, 'sbbb'], [10, 10, 'kkk'], [19, 10, 'kd'], [12, 16, 'mmmmm', 'mMMMMm', 'smmmm']] },
    dizzy: { on: 'neutral', put: [[10, 10, 'kwk'], [10, 11, 'dkd'], [19, 10, 'kw'], [19, 11, 'kd'], [11, 17, 'mmmmmmm', '   tt']] },
    // the big awkward laugh
    grin: { on: 'neutral', put: [[9, 9, 'sbbbbb'], [10, 10, 'kkk'], [10, 11, 'sss'], [19, 10, 'kk'], [10, 16, 'dmmmmmmmmm', 'mWWWWWWWWm', ' mMMMMMMm', '  mmmmmm']] },
    // the post goes out: eyes wide, mouth open in a whoop
    special: { on: 'neutral', put: [[9, 8, 'bbbbb'], [9, 9, 'sssss'], [16, 8, 'bbbb'], [16, 9, 'ssss'], [10, 10, 'wkk'], [12, 16, 'mmmmmm', 'mWWWWm', 'mMMMMm', 'mMttMm', ' mmmm']] }
  }
};
// typing: knit brows, lids lowered onto the screen, the screen reflected in his eyes
HEAD.faces.type = { on: 'neutral', put: [[9, 9, 'sbbbbb'], [16, 9, 'bbbb'], [9, 10, 'dDlLd'], [18, 10, 'DLl'], [11, 17, 'mmmmmmm'], [17, 16, 'mm']] };

const STAND = { fl: { x: -5 }, bl: { x: 6 } };
const TYPE = { ba: { at: 'prop:4' }, over: 'bh', bh: 'open', face: 'type', prop2: null }; // both thumbs on the screen

export default {
  name: 'ELON MUST-POST',
  build: 'std',
  style: 'hold',
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    tee: ['#0b0a12', '#17171f', '#26262f', '#454758'],
    jacket: ['#1a1d28', '#2b3040', '#3e4558', '#5c6680'],
    pants: ['#141a2c', '#212b45', '#33416a', '#4c5f92'],
    shoes: ['#0b0a12', '#17171f', '#26262f', '#454758']
  },
  outfit: {
    top: { kind: 'suit', mat: 'jacket', shirt: 'tee' },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#d9cfbb' }
  },
  head: HEAD,
  prop: PHONE,
  prop2: ROCKET,
  poses: {
    // the phone is always up and lit
    idle: { fa: [22, 98], prop: 142, fx: [{ k: 'glow', at: 'prop:5', r: 4, c: '#8fd4ff' }] },
    idle2: { face: 'type', head: [1, -1], prop: 132 }, // can't not check it
    walk: { fa: [20, 100], prop: 140 },
    // special FREE AMERICA NOW: thumbs blur over the screen, face lit blue -> both arms fling up -> reads the replies
    sw0: { ...TYPE, fl: { x: -5 }, bl: { x: 6 }, drop: 2, lean: 10, bend: 14, x: 0, fa: { at: 'chest', dx: 6, dy: 0 }, prop: 128, head: [1, -2],
      fx: [{ k: 'glow', at: 'prop:5', r: 7, c: '#8fd4ff' }] },
    sw1: { ...TYPE, fl: { x: -6 }, bl: { x: 6 }, drop: 4, lean: 18, bend: 28, x: -1, fa: { at: 'chest', dx: 5, dy: -2 }, prop: 118, head: [2, -4],
      fx: [{ k: 'glow', at: 'prop:5', r: 9, c: '#8fd4ff' }, { k: 'glint', at: 'prop:9', r: 2 }, { k: 'lines', at: ['prop:5', 0, 3], ang: 180, n: 3, len: 4, gap: 3, c: '#ffffff', c2: '#8fd4ff' }] },
    ss0: { fl: { x: -7 }, bl: { x: 8 }, drop: 0, lift: 1, lean: -10, x: 0, fa: [196, 182], ba: [158, 176], bh: 'open', over: '', prop: 180, face: 'special', head: [-1, 1], vy: 2,
      fx: [{ k: 'glow', at: 'tip', r: 6, c: '#8fd4ff' }, { k: 'waves', at: 'tip', ang: 180, n: 3, r: 3, gap: 3, spread: 90, c: '#ffffff', c2: '#8fd4ff' }] },
    ss1: { fl: { x: -8 }, bl: { x: 9 }, drop: 0.5, lift: 0, lean: -14, x: -1, fa: [212, 196], ba: [146, 166], bh: 'open', over: '', prop: 186, face: 'special', head: [-1, 1],
      fx: [{ k: 'glow', at: 'tip', r: 6, c: '#8fd4ff' }, { k: 'waves', at: 'tip', ang: 180, n: 4, r: 4, gap: 4, spread: 110, c: '#ffffff', c2: '#8fd4ff' }] },
    sh0: { fl: { x: -8 }, bl: { x: 9 }, drop: 1, lean: -12, x: -1, fa: [206, 190], ba: [150, 170], bh: 'open', over: '', prop: 184, face: 'grin', head: [-1, 1],
      fx: [{ k: 'glow', at: 'tip', r: 5, c: '#8fd4ff' }, { k: 'waves', at: 'tip', ang: 180, n: 2, r: 3, gap: 4, spread: 100, c: '#ffffff', c2: '#8fd4ff' }] },
    sh1: { fl: { x: -8 }, bl: { x: 9 }, drop: 0, lean: -15, x: -1, fa: [214, 198], ba: [144, 164], bh: 'open', over: '', prop: 188, face: 'special', head: [-1, 2],
      fx: [{ k: 'glow', at: 'tip', r: 6, c: '#8fd4ff' }, { k: 'waves', at: 'tip', ang: 180, n: 3, r: 4, gap: 4, spread: 110, c: '#ffffff', c2: '#8fd4ff' }] },
    // pay-off: phone right up to the nose, checking the numbers, delighted
    sr: { fl: { x: -5 }, bl: { x: 7 }, drop: 2, lean: -3, x: 0, fa: { at: 'face', dx: 10, dy: -6 }, ba: { at: 'hip', dx: 3, dy: 3, bend: 'back' }, prop: 150, over: '', face: 'grin', head: [0, 0],
      fx: [{ k: 'glow', at: 'prop:5', r: 5, c: '#8fd4ff' }] },
    // personality: the awkward victory jump, phone held high (then he posts about it)
    win0: { fl: { x: -4 }, bl: { x: 5 }, drop: 5, lean: 14, bend: 6, fa: [-24, 40], ba: [-36, 20], bh: 'open', prop: 120, face: 'grin', head: [1, -1],
      fx: [{ k: 'glow', at: 'prop:5', r: 4, c: '#8fd4ff' }] },
    win1: { fl: [40, -70], ff: 70, bl: [10, -40], bf: 70, lift: 6, lean: -6, fa: [192, 184], ba: [160, 178], bh: 'open', prop: 184, face: 'grin', head: [0, 1], vy: 3,
      fx: [{ k: 'glow', at: 'prop:5', r: 4, c: '#8fd4ff' }, { k: 'lines', at: ['hip', 0, -8], ang: 180, n: 3, len: 6, gap: 5 }] },
    held0: { fa: { at: 'chest', dx: 6, dy: -2 }, prop: 104, face: 'hurt' }, // clutches the phone
    held1: { fa: { at: 'chest', dx: 7, dy: -1 }, prop: 112, face: 'effort' },
    // no lone arm raised forward-up anywhere (binding avoid note): the generic flails are restaged low
    hurt0: { ba: [-14, 36], bh: '' },
    jump: { ba: [-30, 24] },
    jk: { ba: [-44, 8] },
    stun0: { fa: [10, 70], prop: 40 },
    stun1: { fa: [-6, 80], prop: 60 }
  }
};

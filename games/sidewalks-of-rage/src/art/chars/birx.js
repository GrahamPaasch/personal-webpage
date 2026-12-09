// DR. SCARF-ACE: the briefing-room coordinator. Big silver-blonde bob with flicked ends, a loud silk scarf draped
// over the shoulders with one end streaming behind her, navy skirt suit, heels, a telescopic chart pointer.
// Reads from the silhouette (bob + scarf tail + pointer) and three colours: navy suit, raspberry scarf, pale hair
// (team teal lives in the scarf's bands).
// Special SCARF OF THE DAY (long grab): whips the scarf off and twirls it as a lasso (sw0, sw1), throws the loop
// (ss0), cinches it (ss1), squeezes the wrapped victim like a squeaky toy (sh0, sh1), then tosses them over her
// shoulder (sr). The scarf leaves her neck (`wear: false`) whenever it is in her hands.
// REFERENCE CHARACTER for: skirt + heels, patterned scarf neckwear, cords, a grab special (see character-kit.md).

const POINTER = {
  carry: 150,
  tip: 21,
  parts: [
    [-2, 3, -0.8, 0.8, '#3a3140'],            // grip
    [3, 19.5, -0.5, 0.5, '#c9cdd6'],          // telescopic steel shaft
    [10, 11, -0.9, 0.9, '#7d8698'],           // joint
    { disc: [20.2, 0, 1.5], c: '#ff4d5a' },   // red tip
    [20, 21, 0.2, 1, '#ffb0b4']
  ]
};

const HEAD = {
  anchor: [11, 18], // top of the neck: under the middle of the skull, one row above the bottom of the chin
  centre: [14, 11], // middle of the face (the bob makes the bitmap centre sit too far back)
  pal: {
    H: '#fbf8ee', h: '#e2dcc8', g: '#b3aa94', G: '#7d7566', // silver-blonde: warm highlight -> taupe shadow
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#8a7a5e', m: '#c2475e', M: '#5a1428', t: '#e8707a'
  },
  faces: {
    neutral: [
      '........hhhhhhh.......',
      '......hhHHHHHHHhh.....',
      '....hhHHHHHHHHHhhhh...',
      '...hHHHHHHhhhhhhhhhh..',
      '..hHHHHhhhhhhhhhhhhhh.',
      '.ghHHHhhhhhGhhhhhhhhh.',
      '.ghHHhhhhhGgdshhhhhhh.',
      '.ghHhhhhhggdssSshhhhh.',
      'gghhhhhhggdsssSSsshhh.',
      'ghhhhhhhgdssbbbbssbbh.',
      'ghhhhhhhgdssssssssss..',
      'ghhhhhhhgdsswksssskw..',
      'ghhhhhhhgdsssssssssS..',
      'ghhhhhhhgdssssssssSSs.',
      'gghhhhhhgdsssssssdDs..',
      '.ghhhhhhgddsssssssss..',
      '.ghhhhhhhgdssssmmmm...',
      '.gghhhhhhgdsssssss....',
      '.gghhhhhhggddsssss....',
      'ggGhhhhhhgg.ddssd.....',
      'gGGghhhhgg............',
      'gGg.gggg..............'
    ],
    blink: { on: 'neutral', put: [[12, 11, 'dd'], [18, 11, 'dd']] },
    effort: { on: 'neutral', put: [[14, 10, 'bb'], [18, 10, 'b'], [14, 16, 'mwwwm']] },
    hurt: { on: 'neutral', put: [[12, 9, 'ssbb'], [12, 8, 'bb'], [12, 11, 'kk'], [18, 11, 'kk'], [15, 15, 'mmm', 'mMMm', 'mmm']] },
    dizzy: { on: 'neutral', put: [[12, 11, 'kw'], [18, 11, 'wk'], [12, 10, 'w'], [19, 12, 'w'], [15, 16, 'mmm ', 'stt']] },
    grin: { on: 'neutral', put: [[12, 10, 'kk'], [12, 11, 'ss'], [18, 10, 'kk'], [18, 11, 'ss'], [13, 16, 'mwwwwwm', ' mmmmm']] },
    special: { on: 'neutral', put: [[12, 8, 'bbbb'], [12, 9, 'ssss'], [18, 8, 'bb'], [18, 9, 'ss'], [12, 10, 'ww'], [18, 10, 'ww'], [14, 16, 'smmmm'], [18, 15, 'm']] }
  }
};

// the scarf when it is in her hands: same two materials and banding as the neckwear
const SILK = { mat: 'scarf', mat2: 'scarf2', pat: 'band', every: 3 };
const OFF = { prop: null, wear: false, under: false, stretch: {} }; // special frames: pointer away, scarf off the neck

export default {
  name: 'DR. SCARF-ACE',
  build: 'std',
  body: { hand: 2.4, foot: 8, arm: [2.5, 2.1, 1.9], sh: [5.8, 5], chest: [5.6, 6] },
  style: 'swing', // one-handed pointer: idle / walk / l3 / lr come from the rig
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    suit: ['#141830', '#232a4a', '#36426c', '#5364a0'],
    shirt: ['#8f9bb8', '#c3cee0', '#eef2f7', '#ffffff'],
    scarf: ['#7a1440', '#b82460', '#e8457e', '#ff9ab8'],
    scarf2: ['#0e5560', '#1a8f96', '#2ec4c6', '#8af0e6'],
    hose: ['#7a4440', '#b07a60', '#d4a282', '#eac4a4'],
    shoes: ['#0b0a12', '#17171f', '#26262f', '#454758']
  },
  outfit: {
    top: { kind: 'suit', mat: 'suit', shirt: 'shirt' },
    legs: { kind: 'skirt', mat: 'suit', len: 6.5, hose: 'hose' },
    shoes: { mat: 'shoes', kind: 'heel' },
    neckwear: { kind: 'scarf', ...SILK, r: 2.1, drape: 4, len: 7, len2: 4, back: 9 },
    decals: [{ at: [3, 7], w: 1, h: 1, c: '#ffd23f' }, { at: [3, 10], w: 1, h: 1, c: '#ffd23f' }] // jacket buttons
  },
  head: HEAD,
  prop: POINTER,
  poses: {
    idle: { ba: { at: 'hip', dx: 3, dy: 3, bend: 'back' } }, // lecturing: far hand on the hip, pointer up
    // light 1 = scarf snap: the far hand whips the scarf off and cracks it like a towel
    l1w: { fa: [14, 122], prop: 150, ba: [-36, 30], wear: false, fx: [], cords: [{ pts: ['bhand', ['bhand', -5, 4], ['bhand', -11, 1]], w: 1.7, w1: 1.2, ...SILK }] },
    l1s: { fa: [20, 126], prop: 156, ba: [86, 94], stretch: { ba: 1.2 }, wear: false,
      cords: [{ pts: ['bhand', ['bhand', 8, 3], ['bhand', 16, -2], ['bhand', 23, 2]], w: 1.7, w1: 0.9, ...SILK }],
      fx: [{ k: 'glint', at: ['bhand', 25, 2], r: 2 }, { k: 'lines', at: ['bhand', -3, 0], ang: 92, n: 2, len: 9, gap: 7 }] },
    // light 2 = pointer poke
    l2w: { fa: [-44, 104], ba: [34, 96], prop: 98, lean: -4, fx: [] },
    l2s: { fa: [84, 92], stretch: { fa: 1.15 }, ba: [-16, 26], prop: 92, fx: [{ k: 'lines', at: 'prop:6', ang: 92, n: 3, len: 11, gap: 4 }] },
    // special SCARF OF THE DAY
    sw0: { ...OFF, fl: { x: -5 }, bl: { x: 6 }, drop: 2, lean: -6, x: -1, fa: { at: 'head', dx: -2, dy: 11 }, ba: [64, 98], bh: 'open', over: '', face: 'effort',
      cords: [{ loop: ['fhand', 2, 5], r: [10, 3.2], w: 1.4, ...SILK }],
      fx: [{ k: 'arc', at: ['fhand', 2, 5], r: 14, a0: 110, a1: 250, w: 2, sy: 0.4 }] },
    sw1: { ...OFF, fl: { x: -6 }, bl: { x: 7 }, drop: 3, lean: -13, x: -2, fa: { at: 'head', dx: -4, dy: 10 }, ba: [72, 102], bh: 'open', over: '', face: 'special',
      cords: [{ loop: ['fhand', 4, 6], r: [12, 4.6], w: 1.4, ...SILK }],
      fx: [{ k: 'arc', at: ['fhand', 4, 6], r: 16, a0: 250, a1: 110, w: 2, sy: 0.45 }, { k: 'glint', at: ['fhand', 15, 8], r: 2 }] },
    ss0: { ...OFF, fl: { x: -9, y: 0.3 }, ff: 64, bl: { x: 10 }, drop: 3.5, lean: 18, x: 4, fa: [86, 92], stretch: { fa: 1.2 }, ba: [-34, 16], bh: 'open', over: '', face: 'special', vx: 4,
      cords: [{ pts: ['fhand', ['fhand', 7, 3], ['fhand', 13, -1], [33, 22]], w: 1.6, w1: 1.2, ...SILK }, { loop: [38, 22], r: [5, 6], w: 1.3, ...SILK }],
      fx: [{ k: 'lines', at: ['fhand', -2, 0], ang: 90, n: 3, len: 10, gap: 5 }] },
    ss1: { ...OFF, lift: 0, fl: { x: -7 }, bl: { x: 9 }, drop: 3, lean: 4, x: 1, fa: [72, 88], ba: { at: 'fhand', dx: 3, dy: 0 }, over: 'bh', face: 'effort', vx: -1,
      cords: [{ pts: ['fhand', [34, 22]], taut: true, w: 1.3, ...SILK }, { loop: [37, 22], r: [3.2, 4.6], w: 1.3, ...SILK }],
      fx: [{ k: 'glint', at: [37, 22], r: 2 }] },
    // the hold: the victim stands 11 px ahead, lifted; she leans back and wrings the scarf (wraps stay off the neck)
    sh0: { ...OFF, fl: { x: -8 }, bl: { x: 4 }, drop: 3, lean: -10, x: -4, fa: { at: 'chest', dx: 5, dy: 1 }, ba: { at: 'fhand', dx: 2, dy: -1 }, over: 'bh', face: 'effort', fx: [],
      cords: [{ pts: ['fhand', [7, 23]], taut: true, w: 1.3, ...SILK }, { loop: [12, 24], r: [6.5, 2.2], w: 1.3, ...SILK }, { loop: [12, 18], r: [6.5, 2.2], w: 1.3, ...SILK }] },
    sh1: { ...OFF, fl: { x: -9 }, bl: { x: 3 }, drop: 4, lean: -17, x: -5, fa: { at: 'chest', dx: 3, dy: 0 }, ba: { at: 'fhand', dx: 2, dy: -1 }, over: 'bh', face: 'special',
      cords: [{ pts: ['fhand', [8, 22]], taut: true, w: 1.3, ...SILK }, { loop: [12, 23], r: [5, 2], w: 1.3, ...SILK }, { loop: [12, 18], r: [5, 2], w: 1.3, ...SILK }],
      fx: [{ k: 'lines', at: [20, 28], ang: 270, n: 2, len: 4, gap: 9 }] },
    // the toss: both arms whip up and back over the near shoulder, the scarf unfurls behind her
    sr: { ...OFF, fl: { x: -3 }, bl: { x: 8 }, drop: 2, lean: -18, x: -1, fa: [200, 240], ba: [188, 226], over: 'ba', face: 'effort', head: [-1, 0], vx: -2,
      cords: [{ pts: ['fhand', ['fhand', -8, 4], ['fhand', -17, -2], ['fhand', -22, -10]], w: 1.6, w1: 1, ...SILK }],
      fx: [{ k: 'arc', at: 'neck', r: 23, a0: 80, a1: 248, w: 4 }] },
    // personality
    held0: { fa: { at: 'chest', dx: 4, dy: 3 }, ba: { at: 'chest', dx: 6, dy: 2 } }, // clutches the scarf
    held1: { fa: { at: 'chest', dx: 5, dy: 4 }, ba: { at: 'chest', dx: 6, dy: 3 } },
    // "scarf of the day: victory": the scarf held overhead as a banner
    win0: { prop: null, wear: false, fa: [206, 172], ba: [150, 176], cords: [{ pts: ['bhand', ['head', 1, 17], 'fhand'], w: 1.6, ...SILK }, { from: 'fhand', hang: 6, w: 1.4, ...SILK }, { from: 'bhand', hang: 6, w: 1.4, ...SILK, behind: true }] },
    win1: { prop: null, wear: false, fa: [200, 178], ba: [156, 180], cords: [{ pts: ['bhand', ['head', 1, 19], 'fhand'], w: 1.6, ...SILK }, { from: 'fhand', hang: 6, w: 1.4, ...SILK }, { from: 'bhand', hang: 6, w: 1.4, ...SILK, behind: true }] }
  }
};

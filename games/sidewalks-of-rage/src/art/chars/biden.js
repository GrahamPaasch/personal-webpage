// JOE MANDATE: the cool-uncle statesman. Snow-white swept-back hair, black aviators with gold rims, a broad
// confident grin; navy suit, light-blue tie, a tiny flag pin; a comically big ice-cream cone with a pink scoop
// that he fences with. Reads from the silhouette (white swept-back hair + cone held out en garde) and three colours:
// navy suit, white hair, pink scoop (team teal lives in the pocket square).
// Special PATIENCE WEARING THIN (armored wind-up): slides the aviators down his nose and gives The Look, arms
// folded, tapping a foot (sw0, sw1), then THE MANDATE: both arms thrown wide as the shockwave goes out (ss0,
// ss1, held in sh0, sh1), then pushes the aviators back up (sr).

const CONE = {
  carry: 180,
  tip: 16,
  parts: [
    { taper: [-3, 9.5, 0.6, 3.5], c: 'cone.2' },                         // waffle cone, point under the fist
    { taper: [-3, 9.5, 0.6, 3.5], c: 'cone.3', clip: [-3, 9.5, 1.2, 4] }, // lit side
    { taper: [-3, 9.5, 0.6, 3.5], c: 'cone.1', clip: [-3, 9.5, -4, -1.8] },
    [1.5, 2, -1.6, 1.6, 'cone.1'], [4.5, 5, -2.3, 2.3, 'cone.1'], [7.5, 8, -3, 3, 'cone.1'], // waffle grid
    { disc: [12.6, 0, 4.7], c: 'scoop.1' },                               // the pink scoop
    { disc: [12.9, 0.5, 4.1], c: 'scoop.2' },
    { disc: [14.2, 1.7, 1.5], c: 'scoop.3' },
    [8.6, 10.2, -2.6, -1.4, 'scoop.1'], [8.2, 9, -1.2, 0, 'scoop.2'],      // drips over the rim
    { disc: [11.5, -2.6, 0.6], c: '#fff6d8' }, { disc: [13.5, -1.2, 0.6], c: '#7ad8f0' }, { disc: [15.4, -0.6, 0.6], c: '#ffd23f' } // sprinkles
  ]
};

const NEUTRAL = [
  '.......hhhhhh.........',
  '.....hhHHHHHHhh.......',
  '...hHHHHHHHHhhSSs.....',
  '..ghHHHHHHhhhsSSSs....',
  '.ghHHHhhhhhgdsSSSSs...',
  '.ghHHhhhhggdsSSSSSss..',
  'gghHhhhgggdssSSSSSss..',
  'gghhhhgggdsssssSSSsss.',
  'gGhhhgggdsbbbbsssbbbs.',
  'gGghgggdyyYYYYyyyyYys.',
  'gGgggdssdLcLLLLSsLLLs.',
  'GGgggdSDsLLLLLLSSLLLs.',
  '.GGgddSDsllllllSslllS.',
  '.GddddsdssllllssSSSSss',
  '.dDdddssssdSSssssdDds.',
  '.dddsssssdmmmmmmmmmms.',
  '..dsssssssmwwwwwwwwm..',
  '..dsssssssssmmmmmmms..',
  '...dsssssssssSSSSsd...',
  '....dssssssssSSSsd....',
  '.....ddssssssssssd....',
  '......dddsssssssdd....',
  '........ddddddddd.....'
];
// THE LOOK: the aviators slid down the nose, eyes over the rims, brows down, mouth a flat line
const LOOK = [
  ...NEUTRAL.slice(0, 8),
  'gGhhhgggdsbbbsssssbbs.',
  'gGghgggdsssssbbSbbsss.',
  'gGgggdssdswwkksSswkss.',
  'GGgggdSDsyYYYYyyyyYys.',
  '.GGgddSDsLcLLLLSsLLLS.',
  '.GddddsdsslllllsSlllSs',
  '.dDdddssssdlllsssdDds.',
  '.dddsssssssssssssssss.',
  '..dsssssssssmmmmmmss..',
  '..dsssssssssssssssss..',
  ...NEUTRAL.slice(18)
];
const MANDATE = [...LOOK.slice(0, 15), '.dddsssssssmmmmmmmsss.', '..dssssssssmMMMMMmss..', '..dsssssssssmMttMmss..', ...LOOK.slice(18)];

const HEAD = {
  anchor: [9, 20],
  centre: [13, 11],
  pal: {
    H: '#fbfcff', h: '#e4e8f1', g: '#afb7cb', G: '#737c99', // snow-white hair: cool grey shadow
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#8a90a8', Y: '#ffd23f', y: '#c8922a',              // light brows, gold rims
    L: '#1d1f2e', l: '#34405e', c: '#a8c8f0',              // aviator lenses: blue-black, lighter at the bottom, glint
    m: '#7a3434', M: '#3a1020', t: '#e8707a'
  },
  faces: {
    neutral: NEUTRAL,
    blink: { on: 'neutral', put: [[10, 10, 'LLc'], [18, 10, 'c']] }, // the glint slides: a twinkle
    effort: { on: 'neutral', put: [[10, 7, 'b'], [19, 7, 'b'], [10, 15, 'mmmmmmmmmm', 'mwwwwwwwwm', 'mkwkwkwkwm', ' mmmmmmmm ']] },
    hurt: { on: 'neutral', put: [[10, 7, 'bbb'], [10, 8, 'sss'], [18, 7, 'bb'], [18, 8, 'ss'], [10, 15, 'sssmmmmsss', 'ssmMMMMmss', ' ssmmmmss']] },
    dizzy: { on: 'special', put: [[10, 10, 'wkkw'], [17, 10, 'kw'], [11, 16, 'mmsmmsm', 'sssttss']] },
    grin: { on: 'neutral', put: [[11, 14, 'SSS'], [10, 16, 'mwwwwwwwwm'], [11, 17, 'mMMMMMMm'], [12, 18, 'mmmmmm']] },
    lick: { on: 'neutral', put: [[10, 15, 'ssssmmmmms'], [10, 16, 'sssmMMtttt'], [10, 17, '  ssmmttts']] }, // win1: tongue out for the scoop
    special: LOOK,
    mandate: MANDATE
  }
};

// arms folded across the chest; the cone pokes up-forward from the tucked near hand
const FOLD = { fa: [26, -98], ba: [18, 70], bh: 'open', over: '', stretch: {}, fx: [] };
// THE MANDATE: chest out, both arms flung wide (forward and back), hands open
const WIDE = { fl: { x: -6 }, bl: { x: 7 }, ff: 90, bf: 90, vx: 0, drop: 2.5, lean: -8, x: 0, fa: [100, 106], ba: [-104, -112], fh: 'open', bh: 'open', prop: 138, stretch: {}, head: [-1, 1] };
const FENCE = { ba: [-118, -150], bh: 'open' }; // the fencer's rear arm, raised behind

export default {
  name: 'JOE MANDATE',
  build: 'std',
  body: { hand: 2.5 },
  style: 'hold', // cone shown off at chest height; fencing pokes
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    suit: ['#141830', '#232a4a', '#36426c', '#5364a0'],
    shirt: ['#8f9bb8', '#c3cee0', '#eef2f7', '#ffffff'],
    tie: ['#2a5a8a', '#4a88c0', '#7ab8e8', '#b8e0fa'],
    shoes: ['#0b0a12', '#17171f', '#26262f', '#454758'],
    cone: ['#7a4a1e', '#b07434', '#dca05a', '#f4cc8a'],
    scoop: ['#9a2a5a', '#d4507e', '#f487aa', '#ffc4d8']
  },
  outfit: {
    top: { kind: 'suit', mat: 'suit', shirt: 'shirt' },
    tie: { mat: 'tie', len: 7 },
    legs: { kind: 'pants', mat: 'suit' },
    shoes: { mat: 'shoes', sole: '#8a8fa6' },
    decals: [
      { at: [-3.5, 3], w: 2, h: 1, c: '#2ec4c6' }, // teal pocket square (team accent)
      { at: [2.5, 2], w: 1, h: 1, c: '#e0404e' },  // tiny flag pin
      { at: [3.5, 2], w: 1, h: 1, c: '#3b5fd8' }
    ]
  },
  head: HEAD,
  prop: CONE,
  poses: {
    idle: { fa: [46, 92], ba: [4, 20], prop: 122 },                // en garde with the ice cream: face clear
    walk: { fa: [40, 88], prop: 130 },
    // light chain = fencing: en garde -> quick poke, recoil -> full lunge, then the overhead scoop bonk
    l1w: { ...FENCE, fl: { x: -6 }, bl: { x: 5 }, drop: 3, lean: -4, x: -1, fa: [36, 96], prop: 98, face: 'effort', fx: [] },
    l1s: { ...FENCE, fl: { x: -8 }, bl: { x: 9 }, drop: 3.5, lean: 10, x: 3, fa: [84, 90], stretch: { fa: 1.15 }, prop: 92, face: 'effort', vx: 2, fx: [{ k: 'lines', at: ['fhand', -3, 0], ang: 92, n: 2, len: 10, gap: 6 }] },
    l2w: { ...FENCE, fl: { x: -5 }, bl: { x: 6 }, drop: 3, lean: -8, x: -2, fa: [-34, 96], prop: 96, face: 'effort', fx: [] },
    l2s: { fl: { x: -13, y: 0.3 }, ff: 60, bl: { x: 12 }, drop: 6, lean: 18, x: 7, fa: [88, 90], stretch: { fa: 1.25 }, ba: [-62, -70], bh: 'open', prop: 90, face: 'effort', vx: 4, fx: [{ k: 'lines', at: ['fhand', -4, 0], ang: 90, n: 3, len: 13, gap: 5 }, { k: 'glint', at: 'tip', r: 2 }] },
    lr: { fa: [30, 92], prop: 120 },
    // special PATIENCE WEARING THIN: The Look, arms folded, foot tapping (armored), then THE MANDATE
    sw0: { fl: { x: 2 }, ff: 90, bl: { x: -3 }, bf: 90, vx: 0, drop: 0.5, lean: -4, x: 0, ...FOLD, prop: 112, face: 'special', head: [0, 0] },
    sw1: { fl: { x: 2, y: 1.5 }, ff: 120, bl: { x: -3 }, bf: 90, vx: 0, drop: 0.5, lean: -5, x: 0, ...FOLD, prop: 110, face: 'special', head: [0, -1] },
    ss0: { ...WIDE, face: 'mandate', fx: [] },
    ss1: { ...WIDE, fl: { x: -7 }, bl: { x: 8 }, drop: 3, lean: -10, fa: [108, 114], ba: [-112, -120], prop: 134, face: 'mandate', fx: [] },
    sh0: { ...WIDE, fl: { x: -7 }, bl: { x: 8 }, drop: 3, lean: -10, fa: [108, 114], ba: [-112, -120], prop: 134, face: 'mandate', head: [-1, 3], fx: [] },
    sh1: { ...WIDE, fl: { x: -7 }, bl: { x: 8 }, drop: 2.5, lean: -9, fa: [104, 110], ba: [-108, -116], prop: 136, face: 'special', fx: [] },
    // ...and the aviators go back up: far hand at the bridge, a satisfied grin
    sr: { fl: { x: -5 }, bl: { x: 6 }, ff: 90, bf: 90, vx: 0, drop: 1, lean: -2, x: 0, fa: [18, 76], prop: 142, ba: { at: 'face', dx: 4, dy: 4 }, bh: 'open', over: 'ba', face: 'blink', head: [0, 4], stretch: {}, fx: [] },
    block0: { over: 'bh' }, // the far sleeve stays behind the body (no seam across the suit)
    block1: { over: 'bh' },
    // personality
    held0: { fa: [176, 186], prop: 182 }, // keeps the ice cream out of reach
    held1: { fa: [184, 192], prop: 186 },
    win0: { fa: [200, 178], prop: 184, ba: [84, 88], face: 'grin' },              // cone raised like a torch, far fist pointing
    win1: { fl: { x: -4 }, bl: { x: 5 }, lift: 0, ff: 90, bf: 90, lean: -3, fa: { at: 'face', dx: 9, dy: -6 }, prop: 150, ba: [6, 22], face: 'lick', vy: 0 } // a well-earned lick
  }
};

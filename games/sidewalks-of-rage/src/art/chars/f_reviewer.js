// REVIEWER 2 (Team Fauci runner): the anonymous referee who hates your paper. Shiny bald dome with wild grey tufts
// exploding at the back and the far temple, heavy flat brows, eyes peering over half-moon glasses, droopy moustache
// over a permanent frown; tweed jacket, pale oxford shirt, mustard tie, grey flannels, a red pen behind the ear and
// a rolled-up journal for swatting. Reads from the silhouette (dome + tufts) and three colours: tweed brown,
// mustard tie, grey hair. Errand: scribbles "major revisions" on a notepad. No special (runner).

const JOURNAL = {
  carry: 150,
  tip: 14,
  parts: [
    [-2.5, 14, -2.3, 2.3, '#e8dcb8', '!pen'],           // rolled pages
    [-2.5, 14, 1.3, 2.3, '#fff8e4', '!pen'],
    [-2.5, 14, -2.3, -1.5, '#b4a47c', '!pen'],
    [9, 12, -2.3, 2.3, '#a8303a', '!pen'],              // the masthead band of the cover
    [9, 12, 1.3, 2.3, '#d85a62', '!pen'],
    [3, 3.6, -2.3, 2.3, '#9a8c6a', '!pen'],             // the edge of the next turn of paper
    [13.4, 14, -2.3, 2.3, '#c9b890', '!pen'],
    [-1, 7, -0.6, 0.6, '#d8343f', 'pen'],               // the red pen, for the errand
    [-1, 1, -0.6, 0.6, '#f4f4f6', 'pen'],
    [7, 8, -0.3, 0.3, '#3a2a28', 'pen']
  ]
};
const NOTEPAD = { // only exists while he scribbles (pstate 'pen')
  carry: 90,
  parts: [
    [-1, 8, -1.6, 2.6, '#6a4a2e', 'pen'],              // card back
    [-0.5, 7.5, -0.8, 2.6, '#f6eed6', 'pen'],          // page
    [0.5, 6.5, 1.5, 1.9, '#a8bcd8', 'pen'],            // ruled lines
    [0.5, 6.5, 0, 0.4, '#a8bcd8', 'pen'],
    [1, 4.5, 0.9, 1.3, '#d8343f', 'pen']               // fresh red ink
  ]
};

const HEAD = {
  anchor: [11, 20],
  centre: [15, 12],
  pal: {
    H: '#ffffff', h: '#d8dae2', g: '#a2a6b6', G: '#6c7084', // wild grey hair, moustache and brows
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0', W: '#fff2ea',
    c: '#cfeef2', m: '#7a3838', M: '#3a1020', t: '#e8707a', r: '#d8343f'
  },
  faces: {
    neutral: [
      '..........dssssd........',
      '........dsSSSSsssd......',
      '.......dsSSWWSssssd.....',
      '..gh..dsSSWWSssssssd.hg.',
      '.ghHh.dsSSSSsssssssdhHg.',
      'ghHHhhdssssssssssssshHhg',
      '.ghHhHgdsssssssssssssghg',
      'ghhHhhgdssssssssssssssg.',
      '.ghhHhrdsssshhhhsssshhs.',
      'ghHhhgdrssshhhhhhsshhhs.',
      '.ghhhgdSrsssddddsssdddss',
      'ghhhhgSDdssskkdsSsskdsss',
      '.ghhgdSDDdskkkkkkkskkkks',
      '..ghgdsDdsskcccckSkcckss',
      '...gddsddssskkkksSsskks.',
      '....dsssssssssssdDDsss..',
      '....dssssssshhhhhhhhs...',
      '.....dssssshhggggghhs...',
      '.....dsssssssmmmmmss....',
      '......ddssssssssssss....',
      '.......dddssssssss......',
      '.........dddddddd.......'
    ],
    blink: { on: 'neutral', put: [[12, 10, 'kkkk', 'ddd'], [19, 10, 'kkk', ' d']] },
    effort: { on: 'neutral', put: [[15, 10, 'h'], [18, 10, 'h'], [12, 11, 'wk'], [13, 18, 'mwwwm']] },
    hurt: { on: 'neutral', put: [[11, 9, 'shhhhs', 'hssssh'], [12, 11, 'kkk'], [20, 11, 'k'], [13, 18, 'mMMMm', ' mmm ']] },
    dizzy: { on: 'neutral', put: [[12, 11, 'wkw'], [20, 11, 'w'], [13, 18, 'mmmmm', '  tt']] },
    grin: { on: 'neutral', put: [[12, 10, 'kkkk', 'ddd'], [19, 10, 'kkk', ' d'], [12, 18, 'm     m', ' mmmmm']] }
  }
};

export default {
  name: 'REVIEWER 2',
  build: 'runner',
  style: 'swing', // a rolled-up journal: swat, backhand, overhead WHAP
  pal: {
    skin: ['#7c3232', '#c06a52', '#e59a7a', '#f8c8a8'],
    tweed: ['#3a2a1a', '#5e4630', '#806446', '#a88a64'],
    shirt: ['#6c7ba4', '#a8bcd8', '#d4e2f2', '#f4f8ff'],
    tie: ['#7a5a0c', '#b8901c', '#e0b42c', '#ffe07a'],
    pants: ['#3e4250', '#5e6474', '#868c9c', '#aab0bf'],
    shoes: ['#2a1612', '#4a2a1e', '#74482e', '#a87448']
  },
  outfit: {
    top: { kind: 'suit', mat: 'tweed', shirt: 'shirt' },
    tie: { mat: 'tie', len: 7, w: 1.2 },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#d9cfbb' },
    decals: [
      { at: [-3.5, 3], w: 3, h: 1, c: 'tweed.1' },   // breast pocket
      { at: [-2.5, 1.5], w: 1, h: 2, c: '#d8343f' },  // red pens: the tools of the trade
      { at: [-1.5, 2], w: 1, h: 1, c: '#2ec4c6' }
    ]
  },
  head: HEAD,
  prop: JOURNAL,
  prop2: NOTEPAD,
  poses: {
    // idle: arms folded, journal jutting from the fold, chin up: unimpressed
    idle: { fa: { at: 'chest', dx: 4, dy: 0 }, ba: { at: 'chest', dx: 6, dy: 1 }, prop: 66, lean: -2, head: [-1, 0] },
    walk: { fa: [8, 36], prop: 24 },
    walk1: { prop: 30 }, walk4: { prop: 30 },
    // errand: SCRIBBLE NOTES ("major revisions")
    use0: { device: false, pstate: 'pen', prop: 24, prop2: 98, fa: { at: 'waist', dx: 11, dy: 9 }, ba: { at: 'waist', dx: 10, dy: 2 }, face: 'blink', lean: 8, bend: 6, head: [1, -2] },
    use1: { device: false, pstate: 'pen', prop: 34, prop2: 94, fa: { at: 'waist', dx: 13, dy: 8 }, ba: { at: 'waist', dx: 10, dy: 2 }, face: 'blink', lean: 8, bend: 6, head: [1, -2] },
    // victory: a slow, unimpressed golf clap
    win0: { fa: { at: 'chest', dx: 7, dy: 1 }, ba: { at: 'chest', dx: 11, dy: 2 }, bh: 'open', fh: 'open', prop: null, lean: -3, head: [-1, 0] },
    win1: { fa: { at: 'chest', dx: 9, dy: 1 }, ba: { at: 'chest', dx: 10, dy: 2 }, bh: 'open', fh: 'open', prop: null, lean: -3, head: [-1, 0], fx: [{ k: 'glint', at: ['fhand', 1, 1], r: 2 }] }
  }
};

// JOE BROGAN: the widest hero. Shiny bald dome, heavy brow, stubble jaw, no neck, huge shoulders, black tee,
// jeans, forearm tattoo, orange headphones round the neck. Bare-handed boxer: jab, cross, low kick.
// Reads from the silhouette (dome + shoulders) and three colours: black tee, skin, orange cans.
// REFERENCE CHARACTER: copy this file's structure for new characters (see character-kit.md).

const HEAD = {
  anchor: [10, 17], // sunk into the traps: no neck
  centre: [11, 10],
  pal: {
    W: '#fff6e6', S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    u: '#c4927a', U: '#9a7262', // stubble
    b: '#3a2828', m: '#5c2428', M: '#2a0c14', t: '#e06a74'
  },
  faces: {
    neutral: [
      '........ssssss........',
      '......ssSSSSSsss......',
      '....ssSSWWWSSSssss....',
      '...dsSSWWWSSSsssssss..',
      '..dssSSWSSSSsssssssss.',
      '..dsssSSSSsssssssssss.',
      '.ddssssssssssssssssss.',
      '.ddsssssssbbbbbbsbbbb.',
      '.ddsddssssdbbbbbsbbbbs',
      '.dddDSdssssdwkdssdkws.',
      '..ddDSDsssssssssSsss..',
      '..ddDdDssssssssssSSsss',
      '...dddssssssssssdDdss.',
      '...duUusssssuUuuUuuu..',
      '...duuuUussuummmmmmu..',
      '....UuUuuuUuuussssuU..',
      '....UUuuUuuuUuuUuuuu..',
      '.....UUuUuuUuuuUuuu...',
      '......UUUuuUuuUuuu....',
      '........UUUUUUUU......'
    ],
    blink: { on: 'neutral', put: [[12, 9, 'DD'], [18, 9, 'DD']] },
    effort: { on: 'neutral', put: [[16, 8, 'b'], [13, 13, 'mmmmmm', 'wwwwww', 'ummmmu']] },
    hurt: { on: 'neutral', put: [[12, 9, 'kk'], [18, 9, 'kk'], [14, 13, 'mmmm', 'mMMm', 'mmmm']] },
    dizzy: { on: 'neutral', put: [[12, 9, 'kw'], [18, 9, 'wk'], [13, 14, 'mmmmmm', 'uuttuu', 'uuttuu']] },
    grin: { on: 'neutral', put: [[12, 9, 'kk'], [18, 9, 'kk'], [12, 13, 'mmmmmmmm', 'mwwwwwwm', 'ummmmmmu']] },
    special: { on: 'neutral', put: [[16, 8, 'b'], [16, 9, 'b'], [13, 13, 'mmmmmm', 'mMMMMm', 'mMttMm', 'ummmmu']] },
    back: [
      '........ssssss........',
      '......ssSSSSSsss......',
      '....ssSSWWWSSSssss....',
      '...dsSSWWWSSSssssss...',
      '..dssSSWSSSSsssssssd..',
      '..dsssSSSSssssssssdd..',
      '.ddsssssssssssssssdd..',
      '.ddsssssssssssssssdd..',
      'dDdsssssssssssssssdDd.',
      'dSDsssssssssssssssDSd.',
      'dSDsssssssssssssssDSd.',
      '.dDsssssssssssssssDd..',
      '..ddssssssssssssssdd..',
      '..ddssssssssssssssdd..',
      '...ddssssssssssssdd...',
      '...dDDDDDDDDDDDDDDd...',
      '....dsssssssssssdd....',
      '....ddDDDDDDDDDDdd....',
      '.....ddssssssssdd.....',
      '.......dddddddd.......'
    ]
  }
};

export default {
  name: 'JOE BROGAN',
  build: 'wide',
  body: { sh: [12, 9.6], chest: [10.4, 9.4], arm: [4.2, 3.3, 2.8] },
  style: 'fists', // boxer's guard, jab / cross / low kick come from the rig
  pal: {
    skin: ['#7a3f36', '#b9775a', '#dc9d78', '#f2c29c'],
    top: ['#0b0a12', '#17171f', '#26262f', '#454758'],
    pants: ['#1c2440', '#2f3e68', '#48619a', '#7191c8'],
    shoes: ['#2a1612', '#4a2a1e', '#74482e', '#a87448'],
    cans: ['#8a3a08', '#d0661a', '#f58a2a', '#ffc070']
  },
  outfit: {
    top: { kind: 'tee', sleeve: 'short', pec: true },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#d9cfbb' },
    neckwear: { kind: 'headphones', mat: 'cans', spread: 5, up: 3.5, r: 3 },
    tattoo: '#3d6a66'
  },
  head: HEAD,
  poses: {
    // special SPINNING BACK KICK: coil -> spin (back to the viewer) -> heel out at head height -> follow-through -> wobble
    sw0: { fl: { x: -4 }, bl: { x: 6 }, drop: 4.5, lean: 8, x: -1, fa: { at: 'chest', dx: 7, dy: 1 }, ba: [-24, 62], face: 'effort', head: [-1, 0] },
    sw1: { fl: [44, -84], bl: { x: 2 }, drop: 2.5, lean: -8, x: 1, fa: [-32, 44], ba: [32, 64], back: true, face: 'back', vx: 2 },
    ss0: { fl: [128, 126], stretch: { fl: 1.45 }, ff: 216, bl: { x: -1 }, bf: 70, drop: -2, lean: -40, x: 2, fa: [-64, -30], ba: [24, 124], back: true, face: 'special', head: [1, 0], vx: 3, fx: [{ k: 'arc', at: 'hip', r: 28, a0: 222, a1: 129, w: 7, c2: '#ffd9a0' }] },
    ss1: { fl: [84, 42], bl: { x: -1 }, drop: 1, lift: 0, lean: -22, x: 2, fa: [-40, 20], ba: [40, 130], face: 'special', vx: 1, fx: [{ k: 'arc', at: 'hip', r: 21, a0: 140, a1: 66, w: 4, c2: '#ffd9a0' }] },
    sr: { fl: { x: 8 }, bl: { x: -6 }, drop: 3.5, lean: 12, x: 1, fa: [72, 36], ba: [-44, 8], fh: 'open', bh: 'open', face: 'neutral', head: [1, -1], fx: [{ k: 'dust', at: 'ffoot', dir: -1 }] }
  }
};

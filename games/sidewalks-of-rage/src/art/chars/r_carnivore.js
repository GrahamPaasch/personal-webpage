// CARNIVORE CARL (runner): the all-meat gym bro. Backwards blaze-orange cap with the brim jutting out behind,
// sunburnt nose and shoulders, huge toothy grin, goatee, gold chain, red tank top, camo shorts, white crew socks
// in black slides.
// Reads from the silhouette (cap brim behind + steak held high) and three colours: red tank, olive camo, blaze cap.
// Slaps people with a bone-in ribeye; errand = taking a big bite out of it.

const HEAD = {
  anchor: [10, 18],
  centre: [13, 11],
  pal: {
    C: 'cap.3', c: 'cap.2', o: 'cap.1', O: 'cap.0',
    h: '#6a4426', g: '#46301c', // buzzed hair under the cap
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    r: '#e8705a', R: '#d4503e', // sunburn
    b: '#5a3420', u: '#7a4a2c', U: '#5a3420', // brows, goatee
    m: '#7a2420', M: '#3a0c10', t: '#e06a74'
  },
  faces: {
    neutral: [
      '........cCCCCc........',
      '......cCCCCCCcco......',
      '.....cCCCcccccccco....',
      '....cCCccccccccccccoo.',
      '...ccccccccccccccccco.',
      'oooocccccccccccchhhco.',
      'OOOOOooooooooooohhoo..',
      '...hhhgdssSSSSSSssssd.',
      '...hhgdsbbbbbsssbbbbs.',
      '...hgdSdsswksssssswks.',
      '...gdDSdsssssssrrssss.',
      '...gdDddsssssrrRrrssss',
      '....ddsdsrrsssssrRrsd.',
      '....dsssssssssssssss..',
      '.....dsssmmmmmmmmmss..',
      '.....dssmwwwwwwwwms...',
      '.....dsssmmmmmmmmss...',
      '......dssssuuuuuss....',
      '.......ddssuUUuss.....',
      '.........ddduudd......'
    ],
    blink: { on: 'neutral', put: [[10, 9, 'dd'], [18, 9, 'dd']] },
    effort: { on: 'neutral', put: [[8, 7, 'bb'], [8, 8, 'ss'], [18, 7, 'bb'], [18, 8, 'ss'], [9, 14, 'mwwwwwwwm'], [8, 15, 'mMMMMMMMMm'], [9, 16, 'mmMMMMmm']] },
    hurt: { on: 'neutral', put: [[10, 9, 'kk'], [18, 9, 'kk'], [8, 8, 'bbsss'], [10, 7, 'bbb'], [16, 7, 'bb'], [16, 8, 'ssbb'], [9, 14, 'sssmmmsss'], [8, 15, 'ssmMMMMmss'], [9, 16, 'sssmmsss']] },
    dizzy: { on: 'neutral', put: [[10, 9, 'kw'], [18, 9, 'wk'], [9, 14, 'sssmmmsss'], [8, 15, 'ssmMMMMmss'], [9, 16, 'ssssttss']] },
    grin: { on: 'neutral', put: [[8, 7, 'bbbbb'], [8, 8, 'sssss'], [16, 7, 'bbbb'], [16, 8, 'ssss'], [10, 9, 'kk'], [18, 9, 'kk'], [9, 16, 'mMttttMm']] },
    chomp: { on: 'neutral', put: [[8, 7, 'bbbbb'], [8, 8, 'sssss'], [16, 7, 'bbbb'], [16, 8, 'ssss'], [9, 14, 'mwwwwwwwm'], [8, 15, 'mMMMMMMMMm'], [9, 16, 'mwwwwwwm']] },
    chew: { on: 'neutral', put: [[10, 9, 'dd'], [18, 9, 'dd'], [9, 14, 'sssssssss'], [8, 15, 'smmmmmmmms'], [9, 16, 'ssssssss'], [20, 13, 's'], [20, 14, 'd']] }
  }
};

// bone-in ribeye held by the bone: fat rim, red meat, marbling, the fatty "eye"; pstate 'bit' = a bite taken
const RIBEYE = {
  carry: 150, tip: 13,
  parts: [
    [-3, 3, -0.9, 0.9, 'bone.2'], [-3, 3, 0.2, 0.9, 'bone.3'],          // the bone handle
    { disc: [-3, -0.7, 1.3], c: 'bone.2' }, { disc: [-3, 0.9, 1.2], c: 'bone.3' }, // knuckle end
    { oval: [8.2, 0, 6, 4.6], c: 'fat.2', when: '!bit' },                 // fat rim
    { oval: [8.4, -0.3, 5.1, 3.8], c: 'meat.1', when: '!bit' },           // meat
    { oval: [8.8, 0.7, 3.6, 2.4], c: 'meat.2', when: '!bit' },
    { oval: [7.6, 0, 5, 4.6], c: 'fat.2', when: 'bit', clip: [0, 11, -5, 5] }, // bitten: the far end is gone
    { oval: [7.8, -0.3, 4.2, 3.8], c: 'meat.1', when: 'bit', clip: [0, 10.4, -5, 5] },
    { oval: [8.2, 0.7, 3, 2.4], c: 'meat.2', when: 'bit', clip: [0, 10.4, -5, 5] },
    { disc: [10.6, -1.6, 0.9], c: 'meat.0', when: 'bit' }, { disc: [10.6, 1.2, 0.9], c: 'meat.0', when: 'bit' }, // tooth marks
    [5, 8, 1.6, 2.3, 'fat.3'], [9, 11.5, -2, -1.4, 'fat.3'], [6.5, 7.5, -2.6, -1.6, 'fat.3'], // marbling
    { disc: [8.2, 0.2, 1], c: 'fat.3' },                                   // the fatty eye
    [2.4, 3.4, -1.2, 1.2, 'fat.1']                                          // where the bone meets the meat
  ]
};

export default {
  name: 'CARNIVORE CARL',
  build: 'runner',
  style: 'swing',
  pal: {
    skin: ['#7c3232', '#c06a52', '#e59a7a', '#f8c8a8'],
    tank: ['#5e1010', '#a01e22', '#d43430', '#f26a50'],
    camo: ['#2a3416', '#465226', '#66763a', '#8e9a56'],
    sock: ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff'],
    shoes: ['#0b0a12', '#17171f', '#26262f', '#454758'],
    cap: ['#8a3a08', '#d0661a', '#f58a2a', '#ffc070'],
    meat: ['#5a0e18', '#a8222e', '#d0404a', '#f07a80'],
    fat: ['#c8a88a', '#e8d0b4', '#f6e6d0', '#fff6ea'],
    bone: ['#a89878', '#d8ccb0', '#f2ead6', '#fffaf0'],
    chain: ['#8a6a10', '#c8a030', '#ffd23f', '#fff0a0']
  },
  outfit: {
    top: { kind: 'tank', mat: 'tank' },
    legs: { kind: 'shorts', mat: 'camo', sock: 'sock' },
    shoes: { mat: 'shoes', sole: '#edf1f7' },
    neckwear: { kind: 'scarf', mat: 'chain', r: 0.6, len: 0, len2: 0 } // thin gold chain
  },
  head: HEAD,
  prop: RIBEYE,
  poses: {
    idle: { fa: [30, 72], ba: { at: 'hip', dx: 3, dy: 2, bend: 'back' } },
    // errand: taking a bite: steak up to the wide-open mouth, then the chomp (a bite gone, juice flies)
    use0: { device: false, prop: -100, fa: { at: 'face', dx: 9, dy: -5 }, ba: { at: 'hip', dx: 3, dy: 2, bend: 'back' }, head: [0, 0], lean: -3, face: 'chomp' },
    use1: { device: false, prop: -96, pstate: 'bit', fa: { at: 'face', dx: 11, dy: -6 }, ba: { at: 'hip', dx: 3, dy: 2, bend: 'back' }, head: [1, -1], lean: 0, face: 'chew', fx: [{ k: 'drop', at: ['face', 6, -2], ang: 110, n: 3, c: '#f07a80', c2: '#a8222e' }] },
    ride0: { fa: [40, 100], ba: [-30, 20], prop: 118, face: 'grin' },
    ride1: { fa: [44, 110], ba: [-34, 18], prop: 124, head: [0, 1], face: 'grin' },
    win0: { fa: [212, 196], ba: [64, 196], lean: -4, prop: 196, face: 'grin' },
    win1: { fa: [206, 190], ba: [70, 204], lean: -6, prop: 188, face: 'grin' }
  },
  // camo blotches on the near thigh (anchored to the solved leg joints, so they ride along in every frame)
  extra(g, K, pose, phase) {
    if (phase !== 'body') return;
    const L = K.legN, at = (t) => [L.h[0] + (L.k[0] - L.h[0]) * t, L.h[1] + (L.k[1] - L.h[1]) * t];
    const [x1, y1] = at(0.38), [x2, y2] = at(0.62);
    g.rect(x1 - 1, y1, 2, 1, '#2a3416'); g.px(x1 + 1, y1 - 1, '#8e9a56');
    g.px(x2, y2, '#8e9a56'); g.px(x2 - 1, y2 + 1, '#2a3416');
  }
};

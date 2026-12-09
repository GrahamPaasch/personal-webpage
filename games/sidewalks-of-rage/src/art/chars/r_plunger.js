// COLD PLUNGER (runner): just got out of the ice bath and wants you to know. Icy-blue skin, red nose, chattering
// teeth, frosted brows, a navy beanie with a team-orange pom-pom, a navy pool towel round the neck, yellow trunks,
// bare feet in flip-flops. Reads from the silhouette (pom-pom + towel ends + dangling kettlebell) and three
// colours: icy blue skin, navy beanie and towel, yellow trunks. Swings a kettlebell; shivers in idle; errand = breathwork.

const HEAD = {
  anchor: [10, 19],
  centre: [13, 14],
  pal: {
    p: 'pom.2', P: 'pom.3',                                  // pom-pom (team orange)
    q: 'beanie.0', n: 'beanie.1', N: 'beanie.2',             // knit beanie
    j: 'beanie.2', J: 'beanie.3',                            // folded cuff with ribbing
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    F: '#f4faff', f: '#b8cce8',                              // frosted brows
    r: '#ea8aa2', R: '#cc5a7c',                              // red cold nose
    m: '#4a4a8a', M: '#24204a', t: '#e8707a'
  },
  faces: {
    neutral: [
      '.........pPPp.........',
      '........pPPPPp........',
      '........pPpPpp........',
      '.......qnpppnnq.......',
      '.....qnNNNnnnnnnq.....',
      '....qnNNNnnnnnnnnq....',
      '...qnNNnnnnnnnnnnnq...',
      '...qnNnnnnnnnnnnnnnq..',
      '..jJJJJJJJJJJJJJJJJJj.',
      '..jJjJjJjJjJjJjJjJJJj.',
      '...dDdsSSSSSFSSsFssss.',
      '...dDdsssFFFsssssFFss.',
      '...dSdssswwkssssswkss.',
      '...dDdssssssssssSsssss',
      '....dsssssssssssrRRrrr',
      '....ddssssssssssdrrdsf',
      '.....dsssssmmmmmmss...',
      '.....dssssmwkwkwkms...',
      '......dssssmmmmmmss...',
      '.......ddssssssssd....',
      '.........dddddddd.....'
    ],
    blink: { on: 'neutral', put: [[9, 12, 'ddd'], [17, 12, 'dd']] },
    effort: { on: 'neutral', put: [[12, 10, 'S'], [16, 10, 's'], [9, 10, 'FF'], [9, 11, 'ss'], [11, 11, 'FF'], [16, 11, 'FF'], [18, 11, 'ss'], [18, 10, 'FF'], [11, 16, 'mmmmmm'], [10, 17, 'mwwwwwwm'], [11, 18, 'mmmmmm']] },
    hurt: { on: 'neutral', put: [[9, 12, 'kkk'], [17, 12, 'kk'], [11, 16, 'ssmmss'], [10, 17, 'smMMMMms'], [11, 18, 'ssmmss']] },
    dizzy: { on: 'neutral', put: [[9, 12, 'wkw'], [17, 12, 'kw'], [11, 16, 'ssmmss'], [10, 17, 'smMMMMms'], [11, 18, 'sstt s']] },
    grin: { on: 'neutral', put: [[12, 10, 'S'], [16, 10, 's'], [12, 11, 'F'], [16, 11, 'F'], [9, 12, 'kkk'], [17, 12, 'kk'], [10, 16, 'mmmmmmmm'], [10, 17, 'mwwwwwwm'], [11, 18, 'mmmmmm']] },
    inhale: { on: 'neutral', put: [[9, 12, 'ddd'], [17, 12, 'dd'], [11, 16, 'ssmmss'], [10, 17, 'ssmMMmss'], [11, 18, 'ssmmss']] },
    exhale: { on: 'neutral', put: [[9, 12, 'ddd'], [17, 12, 'dd'], [11, 16, 'ssssss'], [10, 17, 'ssssmmSs'], [11, 18, 'ssssss'], [20, 16, 'S'], [19, 17, 'sS']] }
  }
};

// cast-iron kettlebell hanging from the fist by its handle: a pendulum that swings behind the motion
const KETTLEBELL = {
  carry: 0, tip: 10, sway: 8,
  parts: [
    { ring: [1.8, 0, 2.5, 1.3], c: 'iron.1' },                         // handle
    { disc: [7, 0, 4.3], c: 'iron.1', clip: [3, 10.5, -5, 5] },        // bell, flat bottom
    { disc: [6.7, 0.5, 3.5], c: 'iron.2', clip: [3, 10.5, -5, 5] },
    { disc: [5.4, 1.8, 1.2], c: 'iron.3' },                            // shine on the lit side
    [10, 10.8, -3, 3, 'iron.0']                                         // base
  ]
};

export default {
  name: 'COLD PLUNGER',
  build: 'runner',
  style: 'swing',
  pal: {
    skin: ['#3e5088', '#6e8ccc', '#a0c0ec', '#d8ecfc'],
    trunks: ['#7a5a08', '#c89a12', '#f0c430', '#fff080'],
    towel: ['#10163a', '#1e2a66', '#2e40a0', '#4a62c8'],
    towel2: ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff'],
    beanie: ['#141a3a', '#232c5a', '#344284', '#5466b0'],
    pom: ['#8a3a08', '#d0661a', '#f58a2a', '#ffc070'],
    iron: ['#17171f', '#2e3040', '#4a4e62', '#7d8698']
  },
  outfit: {
    top: { kind: 'bare' },
    legs: { kind: 'shorts', mat: 'trunks' },
    shoes: { mat: 'skin', sole: '#f58a2a' },
    neckwear: { kind: 'scarf', mat: 'towel', mat2: 'towel2', pat: 'band', every: 3, r: 1.8, drape: 3, len: 7, len2: 5 }
  },
  head: HEAD,
  prop: KETTLEBELL,
  poses: {
    // idle: hunched and shivering (hips and head jitter a pixel every frame), far arm hugging the chest
    idle: { fa: [34, 26], ba: { at: 'chest', dx: 4, dy: -1 }, bend: 6, lean: 2 },
    idle0: { x: -0.8, head: [0, 0] },
    idle1: { x: 0.8, head: [1, 0], fx: [{ k: 'drop', at: ['face', 8, -4], ang: 70, n: 2, c: '#ffffff', c2: '#c8dcf4' }] },
    idle2: { x: -0.8, head: [0, 0] },
    idle3: { x: 0.8, head: [1, 0], fx: [{ k: 'drop', at: ['face', 8, -4], ang: 70, n: 2, c: '#ffffff', c2: '#c8dcf4' }] },
    walk: { ba: { at: 'chest', dx: 4, dy: -1 }, bend: 4, prop: undefined },
    // flail-style wind-ups: the bell trails behind the fist, then swings out in the strikes
    l1w: { prop: -30 }, l2w: { prop: -80 }, l3w: { prop: -60 },
    // errand: breathwork: big inhale with the arms flung wide, then a long exhale (cloud of breath)
    use0: { device: false, prop: null, fa: [-74, -40], ba: [116, 150], breath: 2, lean: -8, bend: 0, head: [0, 1], face: 'inhale' },
    use1: { device: false, prop: null, fa: { at: 'waist', dx: 5, dy: 1 }, ba: { at: 'waist', dx: 7, dy: 2 }, lean: 6, bend: 6, head: [1, -1], face: 'exhale', fx: [{ k: 'drop', at: ['face', 8, -3], ang: 92, n: 4, c: '#ffffff', c2: '#c8dcf4' }, { k: 'waves', at: ['face', 7, -3], ang: 90, n: 2, r: 3, gap: 3, c: '#ffffff', c2: '#c8dcf4' }] },
    // bandwagon: hugs himself, kettlebell between the knees, teeth going
    ride0: { fa: [40, 30], ba: { at: 'chest', dx: 4, dy: 0 }, bend: 6, prop: 4 },
    ride1: { fa: [44, 34], ba: { at: 'chest', dx: 4, dy: 1 }, bend: 8, prop: 10, head: [1, 1], face: 'blink' },
    // win: finally warm (steam rising), kettlebell curls with a grin
    win0: { fa: [24, 152], ba: { at: 'hip', dx: 3, dy: 2, bend: 'back' }, prop: -20, face: 'grin', fx: [{ k: 'drop', at: ['head', -5, 13], ang: 186, n: 3, c: '#ffffff', c2: '#c8dcf4' }, { k: 'drop', at: ['head', 4, 12], ang: 172, n: 2, c: '#ffffff', c2: '#c8dcf4' }] },
    win1: { fa: [10, 40], ba: { at: 'hip', dx: 3, dy: 2, bend: 'back' }, prop: 0, face: 'grin', fx: [{ k: 'drop', at: ['head', -4, 15], ang: 180, n: 3, c: '#ffffff', c2: '#c8dcf4' }, { k: 'drop', at: ['head', 5, 14], ang: 176, n: 2, c: '#ffffff', c2: '#c8dcf4' }] },
    walk0: { fa: [-12, -4] },
    walk1: { fa: [-5, 4] },
    walk2: { fa: [6, 16] },
    walk3: { fa: [14, 28] },
    walk4: { fa: [6, 18] },
    walk5: { fa: [-4, 6] }
  }
};

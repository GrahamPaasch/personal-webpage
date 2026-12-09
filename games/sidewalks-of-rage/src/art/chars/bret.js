// PROF. HORSEPASTE: the evolutionary-biology podcaster. Dark wavy hair and a full beard, both salt-and-pepper,
// earnest raised brows; brown corduroy jacket over a rust sweater, jeans. He rides a black
// hobby horse (white yarn mane, orange bridle) and swings it like a bo staff.
// Reads from the silhouette (beard + horse head on a stick) and three colours: brown corduroy, rust sweater,
// black-and-white hobby horse (team orange on the bridle and the paste cap).
// Special HORSE PASTE (grab): swaps the horse for a giant paste tube and pulls the cap (sw0, sw1), lunges and
// grabs (ss0, ss1), squeezes the whole tube in while holding the victim (sh0, sh1), wipes his hands (sr).

const HORSE = {
  carry: 150,
  tip: 22,
  parts: [
    // the hobby horse (hidden while the paste is out)
    { disc: [-13, 0, 1.7], c: '#d8343f', when: '!paste' },            // little wheel on the end of the stick
    { disc: [-13, 0, 0.6], c: '#ffd23f', when: '!paste' },
    [-13, 13, -0.7, 0.7, '#a8703f', '!paste'],                          // wooden stick
    [-13, 13, 0.1, 0.7, '#d8a670', '!paste'],
    { taper: [9, 17, 1.5, 2.8], c: '#26262f', when: '!paste' },         // sock neck
    [9, 22, 1.8, 3.6, '#e8e4da', '!paste'],                             // white yarn mane down the back
    [9, 22, 2.9, 3.6, '#b3aea4', '!paste'],
    { oval: [18.8, -3.4, 3.3, 5.4], c: '#26262f', when: '!paste' },     // head, muzzle forward (-v)
    { oval: [17.4, -7.6, 2.3, 2.5], c: '#454758', when: '!paste' },     // long muzzle
    { poly: [[21.2, 0.6], [24.4, -0.6], [21.2, -2.2]], c: '#26262f', when: '!paste' }, // ear
    [16.4, 17.3, -9.6, -5.4, '#f0842c', '!paste'],                      // orange bridle
    [16.4, 21.4, -5.9, -5.2, '#f0842c', '!paste'],
    { disc: [20, -3.6, 1], c: '#ffffff', when: '!paste' },              // goggly eye
    { disc: [20, -4.2, 0.5], c: '#0b0a12', when: '!paste' },
    { disc: [15.8, -9, 0.6], c: '#0b0a12', when: '!paste' },            // nostril
    // the HORSE PASTE tube: crimped end in his fist, fat white body with an orange band, orange cap
    [-2.5, 0.5, -3.4, 3.4, '#b3c1d9', 'paste'],
    [-2.5, 0.5, 1.6, 3.4, '#d5dcea', 'paste'],
    [-2.5, -2, -3.4, 3.4, '#8f9bb8', 'paste'],
    { taper: [0.5, 13, 2.8, 3.6], c: '#edf1f7', when: 'full' },
    { taper: [0.5, 13, 1.2, 1.8], v: 1.6, c: '#ffffff', when: 'full' },
    { taper: [0.5, 13, 0.4, 0.6], v: -3, c: '#b3c1d9', when: 'full' },
    [4, 9.5, -2.6, 2.4, '#f0842c', 'full'],
    [4, 9.5, 0.8, 2.4, '#ffb070', 'full'],
    { poly: [[13, -3.6], [13, 3.6], [15.5, 1.4], [15.5, -1.4]], c: '#d5dcea', when: 'full' },
    // squeezed flat and crumpled
    { taper: [0.5, 13, 1.2, 1.6], c: '#d5dcea', when: 'flat' },
    [0.5, 13, 0.4, 1.4, '#ffffff', 'flat'],
    [5, 6, -1.4, 1.4, '#9aa6ba', 'flat'], [9, 10, -1.4, 1.4, '#9aa6ba', 'flat'],
    [7, 8.5, -1.3, 1.3, '#f0842c', 'flat'],
    { poly: [[13, -1.6], [13, 1.6], [15.5, 1.2], [15.5, -1.2]], c: '#d5dcea', when: 'flat' },
    [15.5, 17, -1, 1, '#d5dcea', 'paste'],                              // nozzle
    [17, 20, -1.7, 1.7, '#c85a14', 'capped'],                           // cap
    [17, 20, 0.3, 1.7, '#f0842c', 'capped'],
    { oval: [18.4, 0, 1.6, 1.3], c: '#ffffff', when: 'blob' }           // a blob of paste at the nozzle
  ]
};

const CAP = { carry: 90, tip: 3, parts: [[0, 3, -1.7, 1.7, '#c85a14'], [0, 3, 0.3, 1.7, '#f0842c']] };

const HEAD = {
  anchor: [10, 19],
  centre: [14, 11],
  pal: {
    H: '#7e7478', h: '#4e4448', g: '#342c30', G: '#1e181c', // dark wavy hair going grey
    r: '#a8a2a8', e: '#cdc8cc',                             // grey streaks
    B: '#5e5458', R: '#3c3438',                             // beard
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#2e262a', m: '#7a3a3c', M: '#3a1020', t: '#e8707a', W: '#ffffff'
  },
  faces: {
    neutral: [
      '.........HH.HHg........',
      '......hhghhghgghgg.....',
      '....HHhHHgHhgHhgHhg....',
      '...ghhghgghgghgghgGh...',
      '..gHHgHhgHhgHhgHhgHhg..',
      '..ghgghgghgGhgGggGggGg.',
      '..hgHhgHhsssssssshGhgG.',
      '..gghgGhdsSSSSSSSSsgGG.',
      '..rrhgHdsSSSbSSSbSSss..',
      '..rrgGddsbbbsssssbbbs..',
      '..rghdsssdwkdsssdwkss..',
      '..rGdSDdssssssssssSSs..',
      '..gdSDDdssssssssssSSSs.',
      '..BdDDdBsssssssssdDDss.',
      '..BrdddBBssssssBrBBBs..',
      '..rBBrBBBBsssBrerBBBR..',
      '..BBrBBBBBBBmmmmmBBBR..',
      '..RBBrBBBrBBBBBBBBRR...',
      '...RBBBrBBBBrBBBBRR....',
      '....RBBrBBBBBrBBRR.....',
      '.....RBBBBrBBBBRR......',
      '......RRBBBBBBRR.......',
      '........RRRRRR.........'
    ],
    blink: { on: 'neutral', put: [[10, 10, 'dd'], [17, 10, 'dd']] },
    effort: { on: 'neutral', put: [[9, 8, 'bbSS'], [9, 9, 'ssbb'], [16, 8, 'SSbb'], [16, 9, 'bbss'], [12, 16, 'mwwwm']] },
    hurt: { on: 'neutral', put: [[9, 8, 'SSbb'], [9, 9, 'bbss'], [16, 8, 'bbSS'], [16, 9, 'ssbb'], [10, 10, 'kk'], [17, 10, 'kk'], [12, 16, 'mMMMm'], [13, 17, 'MMM']] },
    dizzy: { on: 'neutral', put: [[10, 10, 'kw'], [17, 10, 'wk'], [9, 8, 'SSSS'], [9, 9, 'bbbs'], [12, 16, 'mmtmm'], [13, 17, 'tt']] },
    grin: { on: 'neutral', put: [[10, 10, 'kk'], [17, 10, 'kk'], [11, 16, 'mwwwwwm'], [12, 17, 'mmmmm']] },
    // HORSE PASTE: the wide-eyed zeal of a man who has done the research
    special: { on: 'neutral', put: [[9, 8, 'bbbb'], [9, 9, 'ssss'], [16, 8, 'bbbb'], [16, 9, 'ssss'], [9, 10, 'wwk'], [16, 10, 'wwk'], [11, 16, 'mwwwwwm'], [12, 17, 'mMMMm']] }
  }
};

export default {
  name: 'PROF. HORSEPASTE',
  build: 'std',
  body: { chest: [5.8, 6.2], sh: [6.2, 5.2] },
  style: 'bat', // the hobby horse swung like a bo staff: sweep / rising swing / overhead smash
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    jacket: ['#3a2418', '#5e3c26', '#8a5a38', '#b07e52'],
    sweater: ['#5a1e14', '#8a3420', '#b8502c', '#e07a4a'],
    pants: ['#1c2440', '#2f3e68', '#48619a', '#7191c8'],
    shoes: ['#2a1612', '#4a2a1e', '#74482e', '#a87448']
  },
  outfit: {
    top: { kind: 'suit', mat: 'jacket', shirt: 'sweater' },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#d9cfbb' }
  },
  head: HEAD,
  prop: HORSE,
  prop2: CAP,
  poses: {
    all: { prop2: null },
    // at rest he sits astride his hobby horse (stick between the knees, horse head at his chest, a hand on the reins)
    idle0: { fl: { x: -6 }, bl: { x: 6 }, fa: { at: 'hip', dx: 5, dy: 1 }, ba: { at: 'prop:12' }, over: 'bh', under: false, prop: 148 },
    idle1: { fl: { x: -6 }, bl: { x: 6 }, fa: { at: 'hip', dx: 5, dy: 1 }, ba: { at: 'prop:12' }, over: 'bh', under: false, prop: 150 },
    idle2: { fl: { x: -6 }, bl: { x: 6 }, fa: { at: 'hip', dx: 5, dy: 2 }, ba: { at: 'prop:12' }, over: 'bh', under: false, prop: 152 },
    idle3: { fl: { x: -6 }, bl: { x: 6 }, fa: { at: 'hip', dx: 5, dy: 2 }, ba: { at: 'prop:12' }, over: 'bh', under: false, prop: 149 },
    // ...and gallops on it
    walk: { fa: { at: 'hip', dx: 5, dy: 1 }, ba: { at: 'prop:12' }, over: 'bh', under: false, lean: 8 },
    walk0: { prop: 146 }, walk1: { prop: 152, lift: 1 }, walk2: { prop: 156, lift: 1.5 },
    walk3: { prop: 146 }, walk4: { prop: 152, lift: 1 }, walk5: { prop: 156, lift: 1.5 },
    // special HORSE PASTE: tube out, cap off -> lunge and grab -> squeeze it all in -> wipe hands
    sw0: { fl: { x: -5 }, bl: { x: 6 }, drop: 2, lean: -5, x: -1, fa: { at: 'chest', dx: 6, dy: 2 }, prop: 92, pstate: ['paste', 'full', 'capped'], ba: { at: 'prop:18' }, over: 'bh', under: false, face: 'special', head: [0, 1], fx: [] },
    sw1: { fl: { x: -6 }, bl: { x: 6 }, drop: 2.5, lean: -8, x: -2, fa: { at: 'chest', dx: 7, dy: 3 }, prop: 100, pstate: ['paste', 'full', 'blob'], ba: [-58, -26], bh: 'open', over: '', prop2: -70, under: false, face: 'special', head: [0, 1], fx: [{ k: 'glint', at: 'tip', r: 2 }] },
    ss0: { fl: { x: -10, y: 0.3 }, ff: 60, bl: { x: 10 }, drop: 4, lean: 20, x: 5, fa: [-56, 50], prop: 96, pstate: ['paste', 'full', 'blob'], ba: [88, 90], stretch: { ba: 1.2 }, bh: 'open', over: '', under: false, face: 'special', vx: 5, fx: [{ k: 'lines', at: ['bhand', -4, 0], ang: 90, n: 3, len: 10, gap: 5 }] },
    ss1: { lift: 0, fl: { x: -8 }, bl: { x: 9 }, drop: 3, lean: 10, x: 3, fa: { at: 'chest', dx: 4, dy: 4 }, prop: 96, pstate: ['paste', 'full', 'blob'], ba: { at: [17, 41] }, bh: 'open', over: '', under: false, face: 'effort', vx: 1, fx: [] },
    // the hold: the victim stands 11 px ahead; one hand clamps their shoulder, the tube is jammed in and wrung flat
    sh0: { fl: { x: -8 }, bl: { x: 7 }, drop: 3, lean: 6, x: 2, fa: { at: 'chest', dx: 6, dy: 9 }, prop: 94, pstate: ['paste', 'full'], ba: { at: [17, 40] }, bh: 'open', over: '', under: false, face: 'special', fx: [{ k: 'drop', at: 'tip', ang: 70, n: 2, c: '#ffffff', c2: '#b3c1d9' }] },
    sh1: { fl: { x: -8 }, bl: { x: 7 }, drop: 3.5, lean: 8, x: 2, fa: { at: 'chest', dx: 7, dy: 9 }, prop: 90, pstate: ['paste', 'flat'], ba: { at: [17, 39] }, bh: 'open', over: '', under: false, face: 'effort', fx: [{ k: 'drop', at: 'tip', ang: 100, n: 3, c: '#ffffff', c2: '#b3c1d9' }] },
    // done: wipes his hands on each other, pleased with the science
    sr: { fl: { x: -5 }, bl: { x: 7 }, drop: 2, lean: 4, x: 0, fa: { at: 'waist', dx: 6, dy: 3 }, fh: 'open', ba: { at: 'waist', dx: 8, dy: 1 }, bh: 'open', over: 'ba', prop: null, face: 'grin', head: [1, -1], fx: [] },
    // dizzy: the horse sags in his loose grip
    stun0: { prop: 112 }, stun1: { prop: 100 },
    // victory lap: the horse rears up, a little gallop hop
    win0: { fl: { x: -6 }, bl: { x: 6 }, drop: 1, lean: -4, fa: { at: 'hip', dx: 7, dy: 3 }, ba: { at: 'prop:12' }, over: 'bh', under: false, prop: 154, face: 'grin' },
    win1: { fl: [20, -40], bl: [-14, -30], lift: 4, lean: -6, fa: { at: 'hip', dx: 7, dy: 3 }, ba: { at: 'prop:12' }, over: 'bh', under: false, prop: 160, face: 'grin', vy: 2 }
  }
};

// PROMO CODE BRO (runner): the podcast guy who will read you an ad mid-fight. Giant team-orange over-ear cans on
// his head (the band arcs over a dark textured quiff), boxed beard, salesman grin, black hoodie (hood down),
// grey joggers, white sneakers. Reads from the silhouette (huge round can + mic) and three colours: black hoodie,
// orange cans, the hot-pink shaker. Swings a big broadcast mic; errand = reading an ad into it.

const HEAD = {
  anchor: [10, 18],
  centre: [15, 12],
  pal: {
    a: '#7d8698', A: '#c8d0de',                          // headphone band
    o: 'cans.0', O: 'cans.2', P: 'cans.3', q: 'cans.1',  // the giant cup
    h: '#2a1e1a', H: '#5a4034', g: '#1a1210',            // dark textured quiff
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    u: '#2a1e1a', b: '#1a1210', m: '#5a2020', M: '#2a0c10', t: '#e06a74'
  },
  faces: {
    neutral: [
      '.........aaa..hhh.....',
      '.......aaAAahhHHhh....',
      '......aAahhhhHHHhhh...',
      '....hhaAhhhhhhhhhhhh..',
      '...hhaAahhhhhhhhhhhhh.',
      '...haAahhhhhhhhhhhhhh.',
      '...haAhhhhhhhhhhggggh.',
      '..ooOOooohhhhhgssssssg',
      '.oOPPOOOoohhhgsSSSSss.',
      '.oOPOOOOOohhgsbbbbssbb',
      'oOPOOOOOOOogssswkssswk',
      'oOOOOOOOOOogsssssssss.',
      'oOOOOOOOOOodssssssSSs.',
      '.oOOOOOOOOodssssssdDss',
      '.oOOOOOOOodssssuuuuuss',
      '..oOOOOOodusssmmmmmus.',
      '...oooooduussmwwwwwmu.',
      '......duuuuuuummmmuu..',
      '.......dduuuuuuuuuu...',
      '.........uuuuuuuu.....'
    ],
    blink: { on: 'neutral', put: [[15, 10, 'dd'], [20, 10, 'dd']] },
    effort: { on: 'neutral', put: [[14, 8, 'bb'], [14, 9, 'ss'], [21, 8, 'b'], [21, 9, 's'], [13, 16, 'mMMMMMm'], [14, 17, 'mmmm']] },
    hurt: { on: 'neutral', put: [[15, 10, 'kk'], [20, 10, 'kk'], [16, 8, 'bb'], [16, 9, 'ss'], [20, 8, 'b'], [20, 9, 's'], [14, 15, 'smmms'], [13, 16, 'ssmMMms'], [14, 17, 'ssmm']] },
    dizzy: { on: 'neutral', put: [[15, 10, 'kw'], [20, 10, 'wk'], [14, 15, 'smmms'], [13, 16, 'ssmMMms'], [14, 17, 'sstt']] },
    grin: { on: 'neutral', put: [[14, 8, 'bbbb'], [14, 9, 'ssss'], [20, 8, 'bb'], [20, 9, 'ss'], [15, 10, 'kk'], [20, 10, 'kk'], [13, 15, 'mmmmmmm'], [13, 16, 'mwwwwwm'], [14, 17, 'mttm']] },
    ad: { on: 'neutral', put: [[14, 8, 'bbbb'], [14, 9, 'ssss'], [20, 8, 'bb'], [20, 9, 'ss'], [14, 15, 'smmms'], [13, 16, 'ssmMMms'], [14, 17, 'smmm']] },     // mid-sentence, eyebrows up
    wink: { on: 'neutral', put: [[14, 8, 'bbbb'], [14, 9, 'ssss'], [15, 10, 'dd'], [13, 15, 'mmmmmmm'], [13, 16, 'mwwwwwm'], [14, 17, 'mmmm']] }  // "use my code"
  }
};

// broadcast mic held by its handle: the grille head is the business end; pstate 'drop' = falling out of the open hand
const MIC = {
  carry: 150, tip: 14,
  parts: [
    [-2, 4, -1.1, 1.1, '#26262f', '!drop'], [-2, 4, 0.3, 1.1, '#454758', '!drop'],          // handle
    [4, 9, -2.2, 2.2, '#17171f', '!drop'], [4, 9, 0.8, 2.2, '#454758', '!drop'],           // body
    [8.4, 9.4, -2.4, 2.4, 'cans.2', '!drop'],                                                // orange band
    { disc: [11.6, 0, 3.2], c: '#7d8698', when: '!drop' }, { disc: [11.4, 0.7, 2.4], c: '#9aa6ba', when: '!drop' }, // grille
    [10, 13.5, -0.4, 0.4, '#51607c', '!drop'], [11.6, 11.6, -2.4, 2.4, '#51607c', '!drop'],
    { disc: [11, 1.5, 0.8], c: '#d5dcea', when: '!drop' },
    [4, 10, -1.1, 1.1, '#26262f', 'drop'], [4, 10, 0.3, 1.1, '#454758', 'drop'],            // falling, 6 px below the hand
    [10, 15, -2.2, 2.2, '#17171f', 'drop'], [14.4, 15.4, -2.4, 2.4, 'cans.2', 'drop'],
    { disc: [17.6, 0, 3.2], c: '#7d8698', when: 'drop' }, { disc: [17.4, 0.7, 2.4], c: '#9aa6ba', when: 'drop' },
    { disc: [17, 1.5, 0.8], c: '#d5dcea', when: 'drop' }
  ]
};
// protein shaker in the far hand: clear body, hot-pink shake, black lid and spout
const SHAKER = {
  carry: 180, tip: 10,
  parts: [
    [1.5, 8, -2.3, 2.3, '#d5dcea'], [1.5, 8, 1, 2.3, '#ffffff'],         // clear bottle sitting on the fist
    [1.5, 5.5, -1.8, 1.8, '#e8458e'], [1.5, 5.5, 0.6, 1.8, '#ff8ac0'],   // hot-pink shake
    [8, 9.6, -2.5, 2.5, '#26262f'], [9.6, 10.8, -0.8, 0.8, '#26262f']    // lid and spout
  ]
};

export default {
  name: 'PROMO CODE BRO',
  build: 'runner',
  style: 'swing',
  pal: {
    skin: ['#4a2a26', '#7a4a3a', '#a06a4e', '#c68e6c'],
    hoodie: ['#0b0a12', '#17171f', '#26262f', '#454758'],
    joggers: ['#3e4050', '#5c5f74', '#7e8298', '#a6aabe'],
    shoes: ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff'],
    cans: ['#8a3a08', '#d0661a', '#f58a2a', '#ffc070']
  },
  outfit: {
    top: { kind: 'hoodie', mat: 'hoodie', sleeve: 'long' },
    hood: true,
    legs: { kind: 'pants', mat: 'joggers' },
    shoes: { mat: 'shoes', sole: '#f58a2a' },
    decals: [{ at: [2.2, 1], w: 1, h: 4, c: '#d5dcea' }, { at: [3.6, 1], w: 1, h: 3, c: '#d5dcea' }] // hoodie drawstrings
  },
  head: HEAD,
  prop: MIC,
  prop2: SHAKER,
  poses: {
    // idle: mic down at his side, always shaking the protein shake in front of him
    idle: { fa: [12, 44], prop: 74, ba: { at: 'chest', dx: 7, dy: -3 }, over: 'bh' },
    idle0: { prop2: 176 }, idle1: { prop2: 198, ba: { at: 'chest', dx: 7, dy: -1 } }, idle2: { prop2: 170, ba: { at: 'chest', dx: 7, dy: -4 } }, idle3: { prop2: 192, ba: { at: 'chest', dx: 7, dy: -2 } },
    walk: { prop: 84 },
    // errand: reads the sponsor spot into the mic, holding the product up to the camera
    use0: { device: false, prop: 172, fa: { at: 'face', dx: 7, dy: -13 }, ba: { at: 'chest', dx: 11, dy: -1 }, prop2: 180, over: 'bh', head: [0, 0], face: 'ad', fx: [{ k: 'waves', at: 'tip', ang: 60, n: 2, r: 3, gap: 3 }] },
    use1: { device: false, prop: 168, fa: { at: 'face', dx: 7, dy: -13 }, ba: { at: 'chest', dx: 11, dy: 1 }, prop2: 162, over: 'bh', head: [1, 0], face: 'wink', fx: [{ k: 'glint', at: 'tip2', r: 3 }] },
    // bandwagon: live-streaming the ride
    ride0: { prop: 172, fa: { at: 'face', dx: 7, dy: -13 }, ba: [-30, 20], face: 'ad', fx: [{ k: 'waves', at: 'tip', ang: 60, n: 2, r: 3, gap: 3 }] },
    ride1: { prop: 168, fa: { at: 'face', dx: 7, dy: -14 }, ba: [-34, 18], head: [0, 1], face: 'grin' },
    // win: the mic drop
    win0: { fa: { at: 'chest', dx: 13, dy: 2 }, prop: 0, ba: { at: 'hip', dx: 3, dy: 2, bend: 'back' }, lean: -4, face: 'wink' },
    win1: { fa: { at: 'chest', dx: 13, dy: 2 }, fh: 'open', prop: 0, pstate: 'drop', ba: { at: 'hip', dx: 3, dy: 2, bend: 'back' }, lean: -6, face: 'grin', fx: [{ k: 'lines', at: ['fhand', 0, -9], ang: 0, n: 2, len: 4, gap: 4 }] }
  }
};

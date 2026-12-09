// 6-FT ENFORCER (Team Fauci runner): the distancing marshal. Teal scrub cap, a clear face shield that boxes out the
// front of the head, wide stern eyes over a blue surgical mask worn on top of a white N95; lime hi-vis vest with
// reflective bands over teal scrubs, white clogs, and a long yellow yardstick used to poke people back to six feet.
// Reads from the silhouette (shield box + upright yardstick) and three colours: lime vest, teal scrubs, yardstick yellow.
// Errand: measures the gap. No special (runner).

const YARD = {
  carry: 187,
  tip: 30,
  parts: [
    [-4, 30, -1.3, 1.3, '#e8c42a'],                  // painted wood
    [-4, 30, 0.5, 1.3, '#fff07a'],
    [-4, 30, -1.3, -0.7, '#b08a10'],
    ...[0, 4, 8, 12, 16, 20, 24].map((u) => [u, u + 0.5, -1.3, 0, '#3a2a10']), // inch ticks
    ...[2, 6, 10, 14, 18, 22, 26].map((u) => [u, u + 0.5, -1.3, -0.6, '#6a5420']),
    [14.5, 15.5, -1.3, 1.3, '#d8343f'],              // the 18-inch mark
    [29, 30, -1.3, 1.3, '#9aa6ba'],                  // brass end caps
    [-4, -3, -1.3, 1.3, '#9aa6ba']
  ]
};

const HEAD = {
  anchor: [10, 19],
  centre: [15, 11],
  pal: {
    T: '#6fdccf', t: '#25a39b', u: '#17767a', U: '#0d4a50',          // scrub cap
    F: '#eef2f7',                                                     // shield foam band
    c: '#dcf6f8', C: '#ffffff', e: '#86c4d6',                         // face shield: tint, glare, rim
    M: '#a9d8f4', N: '#6fb0e2', n: '#4a86c0',                         // blue surgical mask over...
    W: '#f4f6fa',                                                     // ...a white N95
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#2a1810'
  },
  faces: {
    neutral: [
      '.........uutttuu........',
      '......uutTTTTTttuu......',
      '....uutTTTTTTtttttuu....',
      '...utTTTTTtttttttttttu..',
      '..uttTTttttttttttttttu..',
      '..uttttttttttttttttttu..',
      '.UuttttttttttFFFFFFFFFFe',
      '.UuuttttttudsbbbsssbbcCe',
      '..UuuuuuuudsswwkbsbwkcCe',
      '..UUuuuuudssswwkssswkcCe',
      '...UUudSDdsWWWWWWWWWWcce',
      '...UuddSDdWMMMMMMMMMMcce',
      '....dddwwwWMNNNNNNNNMcce',
      '....ddddddWMnnnnnnnnMcce',
      '....ddddddWMNNNNNNNNMcce',
      '.....dddwwWMnnnnnnnnMcce',
      '.....ddddWWMMMMMMMMMWcce',
      '......ddddWWWWWWWWWcccce',
      '.......ddddddsssssccccce',
      '........dddddddddcccccee',
      '...........dddd..eeeee..'
    ],
    blink: { on: 'neutral', put: [[13, 8, 'sssb', 'kkk'], [19, 8, 'ss', 'kk']] },
    effort: { on: 'neutral', put: [[13, 7, 'sbb', 'kkkb'], [18, 7, 'bbb', 'bkk']] },
    hurt: { on: 'neutral', put: [[13, 7, 'bss', 'skks', 'kss'], [18, 7, 'ssb', 'skk', 'sss']] },
    dizzy: { on: 'neutral', put: [[13, 8, 'wkws', 'kwk'], [18, 8, 's', 'kw', 'wk']] },
    grin: { on: 'neutral', put: [[13, 7, 'sbb', 'skss', 'ksk'], [18, 7, 'sbb', 'sks', 'sk']] },
    squint: { on: 'neutral', put: [[13, 8, 'kkk'], [18, 7, 'sbb', 'bss', ' kk']] } // sighting along the yardstick
  }
};

export default {
  name: '6-FT ENFORCER',
  build: 'runner',
  style: 'thrust', // pokes people back to six feet
  pal: {
    skin: ['#7a3f36', '#b9775a', '#dc9d78', '#f2c29c'],
    scrubs: ['#0d4a50', '#17767a', '#25a39b', '#6fdccf'],
    vest: ['#5a7a10', '#94b81a', '#cdeb3a', '#f0ff8a'],
    shoes: ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff']
  },
  outfit: {
    top: { kind: 'tee', mat: 'scrubs', sleeve: 'short' },
    coat: { mat: 'vest', len: 1.5, open: 0, sleeves: false },
    legs: { kind: 'pants', mat: 'scrubs' },
    shoes: { mat: 'shoes', sole: '#9aa6ba' },
    decals: [
      { at: [-6, 5], w: 12, h: 1, c: '#e8eef6' },   // reflective bands
      { at: [-6, 8], w: 12, h: 1, c: '#e8eef6' }
    ]
  },
  head: HEAD,
  prop: YARD,
  poses: {
    // idle: yardstick shouldered, far palm up: "that's close enough"
    idle: { ba: [70, 150], bh: 'open', over: 'ba' },
    idle1: { ba: [72, 154] }, idle2: { ba: [76, 158] },
    // errand: MEASURE THE GAP (sights along the level yardstick, slides it out)
    use0: { device: false, prop: 90, fa: { at: 'chest', dx: 3, dy: 4 }, ba: { at: 'prop:13' }, over: 'bh', under: false, face: 'squint', lean: 2, head: [1, 0] },
    use1: { device: false, prop: 92, fa: { at: 'chest', dx: 5, dy: 3 }, ba: { at: 'prop:12' }, over: 'bh', under: false, face: 'squint', lean: 5, head: [2, 0], fx: [{ k: 'glint', at: 'tip', r: 2 }] },
    ride0: { fa: [40, 150], prop: 214, under: true },
    ride1: { fa: [48, 156], prop: 206, under: true },
    // victory: twirls the yardstick like a drum major's baton
    win0: { fa: [118, 156], ba: { at: 'hip', dx: 3, dy: 3, bend: 'back' }, prop: 132, under: true, fx: [{ k: 'arc', at: 'fhand', r: 14, a0: 300, a1: 130, w: 2, sy: 0.5 }] },
    win1: { fa: [164, 180], ba: { at: 'hip', dx: 3, dy: 3, bend: 'back' }, prop: 232, under: true, fx: [{ k: 'arc', at: 'fhand', r: 14, a0: 130, a1: 232, w: 2, sy: 0.5 }] }
  }
};

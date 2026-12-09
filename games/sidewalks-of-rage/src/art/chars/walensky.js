// DR. SUBJECT-TO-CHANGE: the guidance updater. Sleek chin-length dark-brown bob with a side-swept fringe, an
// agency-blue blazer over a white top, a teal ID lanyard, navy slacks; a yellow retractable tape measure cracked
// like a whip in the near hand and a clipboard of ever-changing guidance in the far hand.
// Reads from the silhouette (bob + tape held out at arm's length, measuring you) and three colours: agency blue,
// white top, tape yellow (team teal lives in the lanyard). The light chain cracks the tape like a whip (cords).
// Special UPDATED GUIDANCE: flips the clipboard pages, frowning (sw0 / sw1), flings both arms out with the tape
// snapped open between her fists (ss0 / ss1), then strikes the old line out with a red pen (sr, pen via `extra`).

const TAPE = {
  carry: 150,
  tip: 15,
  parts: [
    [-1, 5, -2.8, 2.8, '#c8961e'],          // the case
    [-0.5, 4.5, -2.4, 2.6, '#f2c230'],
    [0, 4, 1.4, 2.6, '#ffe680'],
    { disc: [2, -0.2, 1.1], c: '#3b3346' }, // hub
    [4.5, 5.5, -2.8, -1.2, '#3b3346'],      // lock button
    [5, 14, -0.7, 0.7, '#f2c230', '!out'],  // the blade, ticked
    [5, 14, 0.2, 0.7, '#ffe680', '!out'],
    [7, 7.6, -0.7, 0.1, '#5a4214', '!out'], [9, 9.6, -0.7, 0.1, '#5a4214', '!out'], [11, 11.6, -0.7, 0.1, '#5a4214', '!out'],
    [14, 15, -1.3, 1.3, '#9aa6ba', '!out']  // end hook
  ]
};

const CLIPBOARD = {
  carry: 168,
  tip: 9,
  parts: [
    [-1, 9, -3.6, 3.6, '#9a6634'],           // board
    [-1, 9, 3, 3.6, '#c98d4e'],
    [0, 8, -2.9, 2.7, '#f4f1e6'],            // paper
    [1.5, 2, -2.2, 2, '#9aa2b8'], [3, 3.5, -2.2, 1.2, '#9aa2b8'], [4.5, 5, -2.2, 2, '#9aa2b8'], // guidance (lines)
    [3, 3.5, -2.6, 2.4, '#d8343f', 'crossed'], // ...struck out
    { poly: [[8, -2.6], [8, 2.4], [11.5, 2.2], [11.5, -2.4]], c: '#ffffff', when: 'flip' }, // a page lifting...
    { poly: [[8, -2.6], [8, 2.4], [14.5, 1.4], [14.5, -2]], c: '#ffffff', when: 'flip2' },  // ...and going over
    [9, 14, -2, -1.4, '#c3cee0', 'flip2'],
    [7.5, 9.6, -1.6, 1.6, '#7d8698'],        // clip
    [8.5, 9.6, -0.6, 1.2, '#d5dcea']
  ]
};

const HEAD = {
  anchor: [10, 18],
  centre: [14, 12],
  pal: {
    H: '#7a5240', h: '#4e3024', g: '#36201a', G: '#241410', // dark brown: warm highlight -> deep shadow
    S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0',
    b: '#3a2420', W: '#ffffff', m: '#b4505a', M: '#4a1420', t: '#e8707a', p: '#f4f1e6'
  },
  faces: {
    neutral: [
      '.......hhhhhhh........',
      '.....hhHHHHHHHhh......',
      '....hHHHhhhhhHHHhh....',
      '...hHHhhhhhhhhhhHHh...',
      '..hHhhhhhhhhhhhhhhHh..',
      '..hhhhhhhhhhhHHHhhhhh.',
      '.ghhhhhhhhhhhhhHHHhhh.',
      '.ghhhhhhhhgSShhhhHhhh.',
      '.ghhhhhhhgdsSSShhhhhg.',
      '.ghhhhhhhgdsbbbSShhg..',
      '.ghhhhhhhgdssssssbbs..',
      '.ghhhhhhhgdskkssssskk.',
      '.ghhhhhhhgdswksssswks.',
      '.ghhhhhhhgdsssssssssS.',
      '.ghhhhhhhgdssssssssSSs',
      '.ghhhhhhhgdsssssssdDs.',
      '.gghhhhhhgdssssssssss.',
      '..ghhhhhhgdsssmmmmsd..',
      '..gghhhhhgddsssSSsss..',
      '..ggHhhhhgg.ddsssss...',
      '..gHhhhhgg....ddd.....',
      '...ggg.gg.............'
    ],
    blink: { on: 'neutral', put: [[12, 12, 'ss'], [19, 12, 'ss']] },
    effort: { on: 'neutral', put: [[12, 9, 'bSS'], [13, 10, 'bb'], [17, 10, 'sb'], [17, 11, 'b'], [14, 17, 'mwwwm']] },
    hurt: { on: 'neutral', put: [[12, 9, 'bSS'], [13, 8, 'bb'], [12, 12, 'kk'], [19, 12, 'kk'], [15, 16, 'mmm'], [15, 17, 'mMMm'], [15, 18, 'mmm']] },
    dizzy: { on: 'neutral', put: [[12, 11, 'ws'], [19, 11, 'ss'], [12, 12, 'kw'], [19, 12, 'wk'], [20, 13, 'w'], [15, 17, 'mmm '], [15, 18, 'stt']] },
    grin: { on: 'neutral', put: [[12, 12, 'ss'], [19, 12, 'ss'], [14, 17, 'mwwwwm'], [15, 18, 'mmmm']] },
    // reading the latest revision: brows knitted, eyes down on the page, mouth turned down
    special: { on: 'neutral', put: [[12, 9, 'bSS'], [13, 10, 'bb'], [17, 10, 'sb'], [17, 11, 'b'], [12, 12, 'sk'], [19, 12, 'sk'], [15, 17, 'smms'], [14, 18, 'msssm']] },
    // "SIX FEET!": brows down, mouth wide open
    shout: { on: 'neutral', put: [[12, 9, 'bSS'], [13, 10, 'bb'], [17, 10, 'sb'], [17, 11, 'b'], [14, 16, 'mmmmm'], [14, 17, 'mMMMm'], [15, 18, 'mtm']] },
    // striking out the old rule: one brow up, eyes on the page, lips pressed
    update: { on: 'neutral', put: [[12, 8, 'bbb'], [12, 9, 'SSS'], [12, 12, 'sk'], [19, 12, 'sk'], [15, 17, 'smmm']] }
  }
};

const TAPEW = { w: 1, w1: 0.9, mat: 'tape', mat2: 'tick', pat: 'band', every: 3 }; // the tape as a ribbon
const WHIP = { ...TAPEW, w1: 0.7, knot: 1, knotMat: '#9aa6ba' };
const OFF = { prop: null, under: false, stretch: {}, fx: [], cords: [], lift: 0, ff: 90, bf: 90, vx: 0, vy: 0 }; // special frames

export default {
  name: 'DR. SUBJECT-TO-CHANGE',
  build: 'std',
  body: { hand: 2.4, arm: [2.5, 2.1, 1.9], sh: [5.8, 5], chest: [5.6, 6] },
  style: 'swing',
  pal: {
    skin: ['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6'],
    blazer: ['#102a62', '#1c4a9c', '#2f6fd0', '#7aaaf0'],
    shirt: ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff'],
    pants: ['#141830', '#232a4a', '#36426c', '#5364a0'],
    shoes: ['#0b0a12', '#17171f', '#26262f', '#454758'],
    tape: ['#7a5a10', '#c8961e', '#f2c230', '#ffe680'],
    tick: ['#3a2a10', '#5a4214', '#6a4e18', '#8a6a20']
  },
  outfit: {
    top: { kind: 'suit', mat: 'blazer', shirt: 'shirt' },
    legs: { kind: 'pants', mat: 'pants' },
    shoes: { mat: 'shoes', sole: '#9aa2b8' },
    decals: [
      { at: [0, 0], w: 1, h: 7, c: '#2ec4c6' },   // teal lanyard strap
      { at: [-0.5, 7], w: 3, h: 4, c: '#edf1f7' }, // ID badge
      { at: [-0.5, 7], w: 3, h: 1, c: '#1a8f96' },
      { at: [0, 9], w: 2, h: 1, c: '#9aa2b8' }
    ]
  },
  head: HEAD,
  prop: TAPE,
  prop2: CLIPBOARD,
  poses: {
    // measuring you up: the tape held out at arm's length, the clipboard at the hip
    idle: { fa: [30, 96], prop: 94, ba: { at: 'hip', dx: 6, dy: 4 }, over: 'ba', prop2: 150 },
    idle1: { fa: [33, 98], prop: 96 },
    idle2: { fa: [31, 95], prop: 93, ba: { at: 'hip', dx: 6, dy: 5 } },
    walk: { ba: { at: 'hip', dx: 5, dy: 4 }, over: 'ba', prop2: 150 },
    // light chain: the tape cracks out like a whip (wind-up: it curls back behind the hand)
    l1w: { cords: [{ pts: ['tip', ['tip', -5, 3], ['tip', -9, -1]], ...WHIP }] },
    l1s: { cords: [{ pts: ['tip', ['tip', 7, 2], ['tip', 14, -1], ['tip', 20, 1]], ...WHIP }], fx: [{ k: 'glint', at: ['tip', 20, 1], r: 2 }] },
    l2w: { cords: [{ pts: ['tip', ['tip', -4, -4], ['tip', -9, -2]], ...WHIP }] },
    l2s: { cords: [{ pts: ['tip', ['tip', 6, -2], ['tip', 13, 0], ['tip', 19, -3]], ...WHIP }], fx: [{ k: 'glint', at: ['tip', 19, -3], r: 2 }] },
    l3w: { cords: [{ pts: ['tip', ['tip', -6, 2], ['tip', -10, 6]], ...WHIP }] },
    l3s: { cords: [{ pts: ['tip', ['tip', 6, -3], ['tip', 12, -8], ['tip', 15, -14]], ...WHIP }], fx: [{ k: 'glint', at: ['tip', 15, -14], r: 2 }] },
    lr: { cords: [{ from: 'tip', hang: 9, ...WHIP }] },
    // special UPDATED GUIDANCE: flips the clipboard, frowning -> shoves both arms out, the tape snapped out to six
    // feet between her fists -> strikes the old line out
    sw0: { ...OFF, fl: { x: -5 }, bl: { x: 6 }, drop: 1, lean: -3, ba: { at: 'waist', dx: 9, dy: 3 }, over: 'ba', prop2: 132, fa: { at: 'prop2:6', dx: 0, dy: 0 }, pstate: 'flip', face: 'special', head: [0, -1] },
    sw1: { ...OFF, fl: { x: -5 }, bl: { x: 6 }, drop: 1.5, lean: -6, ba: { at: 'waist', dx: 9, dy: 3 }, over: 'ba', prop2: 136, fa: { at: 'prop2:7', dx: 0, dy: 0 }, fh: 'open', pstate: 'flip2', face: 'special', head: [-1, -1] },
    ss0: { ...OFF, prop: 90, pstate: 'out', prop2: null, fl: { x: -8 }, bl: { x: 9 }, drop: 3, lean: 4, x: 1, fa: [76, 92], ba: [-74, -88], over: '', face: 'shout', vx: 0,
      cords: [{ pts: ['fhand', 'bhand'], taut: true, ...TAPEW }],
      fx: [{ k: 'waves', at: ['fhand', 4, 0], ang: 90, n: 2, r: 3, gap: 3 }, { k: 'waves', at: ['bhand', -4, 0], ang: -90, n: 2, r: 3, gap: 3 }] },
    ss1: { ...OFF, prop: 90, pstate: 'out', prop2: null, fl: { x: -9 }, bl: { x: 10 }, drop: 3.5, lean: 2, x: 1, fa: [84, 90], ba: [-84, -90], stretch: { fa: 1.15, ba: 1.15 }, over: '', face: 'shout', vx: 0,
      cords: [{ pts: ['fhand', 'bhand'], taut: true, ...TAPEW }],
      fx: [{ k: 'waves', at: ['fhand', 4, 0], ang: 90, n: 3, r: 4, gap: 4 }, { k: 'waves', at: ['bhand', -4, 0], ang: -90, n: 3, r: 4, gap: 4 }, { k: 'dust', at: 'ffoot', dir: 1 }, { k: 'dust', at: 'bfoot', dir: -1 }] },
    // personality: the clipboard is her shield; the win waves the tape like a victory streamer
    block0: { ba: { at: 'chest', dx: 9, dy: 5 }, over: 'ba', prop2: 186, prop: 40 },
    block1: { ba: { at: 'chest', dx: 8, dy: 4 }, over: 'ba', prop2: 178, prop: 30 },
    win0: { fl: { x: -5 }, bl: { x: 6 }, drop: 1, lean: -4, fa: [200, 176], prop: 186, ba: { at: 'waist', dx: 6, dy: 3 }, over: 'ba', prop2: 160, face: 'grin',
      cords: [{ pts: ['tip', ['tip', 4, 3], ['tip', 8, 1], ['tip', 12, 4]], ...WHIP }] },
    win1: { fl: { x: -5 }, ff: 66, bl: { x: 6 }, bf: 70, lift: 2, lean: -6, fa: [194, 182], prop: 180, ba: { at: 'waist', dx: 6, dy: 4 }, over: 'ba', prop2: 164, face: 'grin', head: [0, 1], vy: 2,
      cords: [{ pts: ['tip', ['tip', 4, 1], ['tip', 8, 4], ['tip', 12, 1]], ...WHIP }] },
    sr: { ...OFF, fl: { x: -4 }, bl: { x: 6 }, drop: 1, lean: 4, ba: { at: 'waist', dx: 9, dy: 2 }, over: 'ba', prop2: 118, fa: { at: 'prop2:4', dx: 0, dy: 2 }, pstate: 'crossed', face: 'update', head: [1, -1] }
  },
  // the pen that strikes the old guidance out (sr); the rig's hands cannot hold a second tiny prop
  extra(g, K, pose, phase) {
    if (phase !== 'front' || pose.face !== 'update') return;
    const [hx, hy] = K.armN.hand;
    g.rect(hx + 1, hy - 4, 1, 3, '#d8343f');
    g.px(hx + 1, hy - 5, '#f4f1e6');
  }
};

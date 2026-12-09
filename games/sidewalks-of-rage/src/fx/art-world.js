// World pieces: what the zones, projectiles, specials and round events are made of (the falcon, the stamp, the beach
// umbrella, the microchip, badges...). Floor rings and telegraph outlines are NOT here: they are plotted live by
// floor.js. Everything faces +x.
import { C, px, line, poly, ring, blob, thick, stamp, burstPts, pixelText, rng } from './draw.js';
import { digit, tinyText, tinyWidth } from './font.js';
import { SATIRE } from '../content/satire.js';

// EXPRESS UNCERTAINTY's caveats (spec D11, owner's words)
const CAVEATS = ['IT DEPENDS', 'PRELIMINARY', 'N=12', 'MORE STUDIES', "WE DON'T KNOW YET", '*'];

export function defineWorld(A) {
  const W = {};

  // ------------------------------------------------------------------ chip shot: a blinking green microchip
  // 13x11, 2 frames (LED off / on) + three trail ghosts.
  W.chip = A.anim('chip_', 2, 13, 11, (ctx, i) => {
    for (let k = 0; k < 3; k += 1) { px(ctx, 4 + k * 2, 1, C.gold, 1, 2); px(ctx, 4 + k * 2, 8, C.gold, 1, 2); }
    px(ctx, 1, 4, C.gold, 2, 1); px(ctx, 1, 6, C.gold, 2, 1); px(ctx, 10, 4, C.gold, 2, 1); px(ctx, 10, 6, C.gold, 2, 1);
    px(ctx, 3, 3, C.chipDeep, 7, 5); px(ctx, 3, 3, C.chipDark, 7, 1); px(ctx, 3, 3, C.chipDark, 1, 5);
    px(ctx, 5, 4, i ? C.white : C.chip, 3, 3); px(ctx, 6, 5, i ? C.chipLight : C.chipDark, 1, 1);
  }, { ox: 6, oy: 5, ol: true });
  W.chipGlow = A.add('chipGlow', 15, 13, (ctx) => { ring(ctx, 7, 6, 7, 6, C.chip, 1, (a) => Math.floor(a * 12) % 2 === 0); }, { ox: 7, oy: 6 });
  W.chipTrail = [
    A.add('chipT0', 6, 5, (ctx) => { px(ctx, 0, 0, C.chip, 6, 5); px(ctx, 1, 1, C.chipLight, 4, 3); }, {}),
    A.add('chipT1', 4, 3, (ctx) => { px(ctx, 0, 0, C.chip, 4, 3); }, {}),
    A.add('chipT2', 2, 2, (ctx) => { px(ctx, 0, 0, C.chipDark, 2, 2); }, {})
  ];

  // ------------------------------------------------------------------ falcon strike
  // shadow circling on the street (top view), 2 flap frames, 26x12.
  W.falconShadow = A.anim('falconSh_', 2, 26, 12, (ctx, i) => {
    blob(ctx, 13, 6, 3, 2, C.ink); px(ctx, 16, 5, C.ink, 3, 2); // body + head (heading +x)
    px(ctx, 8, 5, C.ink, 3, 2); px(ctx, 6, 4, C.ink, 2, 4);     // tail fan
    if (i === 0) { poly(ctx, [11, 5, 15, 5, 12, 0, 8, 1], C.ink); poly(ctx, [11, 7, 15, 7, 12, 12, 8, 11], C.ink); }
    else { poly(ctx, [11, 5, 15, 5, 10, 2, 7, 3], C.ink); poly(ctx, [11, 7, 15, 7, 10, 10, 7, 9], C.ink); }
  }, { ox: 13, oy: 6 });
  // the stoop: falcon diving down-right, talons out. 30x26, pivot = talons (25, 22).
  const F = { back: '#4c546e', backHi: '#6f7896', belly: '#efe2c0', bar: '#8a7c62', beak: '#ffc83a', eye: C.ink, tal: '#ffc83a' };
  W.falconDive = A.add('falconDive', 32, 28, (ctx) => {
    // swept wings (behind)
    poly(ctx, [14, 12, 2, 1, 6, 9, 0, 8, 8, 15], F.back); poly(ctx, [16, 9, 10, 0, 13, 6, 18, 8], F.backHi);
    // body, diagonal
    poly(ctx, [9, 9, 16, 8, 24, 14, 25, 19, 20, 20, 12, 16], F.back);
    poly(ctx, [12, 14, 19, 13, 24, 17, 22, 20, 15, 18], F.belly);
    px(ctx, 15, 15, F.bar, 2, 1); px(ctx, 18, 16, F.bar, 2, 1); px(ctx, 16, 17, F.bar, 2, 1); px(ctx, 20, 18, F.bar, 2, 1);
    // head
    blob(ctx, 24, 13, 3, 3, F.back); px(ctx, 24, 14, F.belly, 3, 2); px(ctx, 25, 12, C.gold, 2, 2); px(ctx, 26, 12, F.eye, 1, 1);
    px(ctx, 27, 14, F.beak, 3, 2); px(ctx, 29, 16, F.beak, 1, 1);
    // tail
    poly(ctx, [9, 9, 4, 12, 3, 16, 11, 14], F.back); px(ctx, 4, 13, F.backHi, 3, 1);
    // talons thrust forward
    line(ctx, 22, 20, 25, 24, F.tal); line(ctx, 25, 24, 28, 23, F.tal); line(ctx, 25, 24, 27, 26, F.tal); line(ctx, 25, 24, 24, 26, F.tal);
    line(ctx, 19, 20, 21, 24, F.tal); px(ctx, 21, 25, F.tal, 2, 1);
  }, { ox: 26, oy: 25, ol: true });
  // pulling out, wings high / low: 34x24, pivot centre.
  W.falconFly = A.anim('falconFly_', 2, 36, 26, (ctx, i) => {
    if (i === 0) { poly(ctx, [14, 13, 6, 1, 13, 5, 19, 12], F.back); poly(ctx, [18, 12, 22, 0, 26, 6, 22, 13], F.backHi); }
    else { poly(ctx, [14, 13, 3, 18, 12, 19, 19, 15], F.back); poly(ctx, [18, 13, 27, 21, 29, 16, 22, 12], F.backHi); }
    poly(ctx, [10, 13, 18, 10, 25, 12, 26, 15, 18, 17, 11, 16], F.back); poly(ctx, [13, 15, 24, 14, 22, 17, 15, 17], F.belly);
    blob(ctx, 27, 11, 3, 3, F.back); px(ctx, 28, 10, C.gold, 2, 2); px(ctx, 29, 10, F.eye); px(ctx, 30, 12, F.beak, 3, 2);
    poly(ctx, [10, 13, 4, 12, 3, 16, 11, 16], F.back);
    px(ctx, 16, 18, F.tal, 1, 2); px(ctx, 19, 18, F.tal, 1, 2);
  }, { ol: true });
  W.feather = A.anim('feather_', 2, 7, 9, (ctx, i) => {
    if (i === 0) stamp(ctx, 0, 0, ['....B..', '...BbB.', '..BbbB.', '..BbB..', '.BbbB..', '.BbB...', '.BB....', '.s.....', 's......'], { B: F.back, b: F.backHi, s: F.belly });
    else stamp(ctx, 0, 0, ['..B....', '.BbB...', '.BbbB..', '..BbB..', '..BbbB.', '...BbB.', '....BB.', '.....s.', '......s'], { B: F.back, b: F.backHi, s: F.belly });
  }, {});

  // ------------------------------------------------------------------ emergencies act: the stamp
  // 26x30, pivot = bottom centre of the stamp face (13, 29).
  W.stamp = A.add('stamp', 28, 32, (ctx) => {
    const wd = '#a8683a'; const wdHi = '#d79a62'; const wdLo = '#6c3e20';
    blob(ctx, 14, 5, 5, 4, wd); px(ctx, 11, 2, wdHi, 4, 1); px(ctx, 10, 3, wdHi, 1, 2);        // knob
    px(ctx, 12, 8, wd, 5, 10); px(ctx, 12, 8, wdHi, 1, 10); px(ctx, 16, 8, wdLo, 1, 10);       // shaft
    px(ctx, 9, 17, '#c9ceda', 11, 3); px(ctx, 9, 17, C.white, 11, 1);                           // collar
    px(ctx, 3, 20, '#3a3550', 23, 6); px(ctx, 3, 20, '#5b5478', 23, 1);                         // block
    px(ctx, 2, 26, C.danger, 25, 4); px(ctx, 2, 26, '#ff9aa0', 25, 1); px(ctx, 2, 29, C.dangerDark, 25, 1); // inked face
  }, { ox: 14, oy: 31, ol: true });
  // the red mark it leaves on the street: a frame with a bar (reads as "account frozen" paperwork). 30x12, floor.
  W.stampMark = A.add('stampMark', 30, 12, (ctx) => {
    ring(ctx, 15, 6, 14, 5, C.danger, 1); px(ctx, 7, 5, C.danger, 17, 2); px(ctx, 9, 3, C.danger, 2, 1); px(ctx, 20, 8, C.danger, 2, 1);
  }, {});

  // ------------------------------------------------------------------ six feet: the floor sticker under every fighter inside
  // 20x9, floor. Yellow disc, ink rim, two footprints.
  W.sticker = A.add('sticker', 22, 11, (ctx) => {
    blob(ctx, 11, 5, 9, 3, C.gold); px(ctx, 5, 3, C.goldLight, 8, 1);
    px(ctx, 8, 4, C.ink, 2, 3); px(ctx, 8, 3, C.ink, 1, 1); px(ctx, 12, 4, C.ink, 2, 3); px(ctx, 13, 3, C.ink, 1, 1);
  }, { ol: true });
  // the "<- 6 FT ->" tick that hangs between two fighters being held apart: just the arrowheads + label, 23x7
  W.sixLabel = A.add('sixLabel', 21, 9, (ctx) => { px(ctx, 1, 1, C.gold, 19, 7); pixelText(ctx, '6 FT', 3, 2, C.ink); }, { ol: true });

  // ------------------------------------------------------------------ don't fauci my florida: the beach umbrella
  // 48x52, pivot = where the pole meets the sand (24, 50). 3 frames: furled, half, open.
  W.umbrella = A.anim('umb_', 3, 50, 54, (ctx, i) => {
    const cx = 25; const base = 51;
    // sand mound
    blob(ctx, cx, base, 7, 2, C.sand); px(ctx, cx - 4, base - 1, '#fff1c9', 4, 1);
    // pole
    px(ctx, cx, 10, '#e9edf2', 2, base - 10); px(ctx, cx + 1, 10, '#aab2c0', 1, base - 10);
    const O = C.rogan.main; const Od = C.rogan.dark; const Wt = C.text; const Wd = '#d9cba6';
    if (i === 0) {
      // furled: a narrow striped bundle
      poly(ctx, [cx - 2, 8, cx + 4, 8, cx + 3, 30, cx - 1, 30], O); px(ctx, cx, 9, Wt, 1, 21); px(ctx, cx + 2, 9, Od, 1, 21);
      px(ctx, cx - 2, 20, C.ink, 6, 1);
    } else {
      const half = i === 1 ? 14 : 23; const top = i === 1 ? 6 : 4; const h = i === 1 ? 16 : 13;
      // canopy: dome of 6 panels, alternating orange / cream, scalloped hem
      for (let x = -half; x <= half; x += 1) {
        const k = x / (half + 0.5);
        const yTop = Math.round(top + h * (1 - Math.sqrt(1 - k * k)) * 0.9);
        const panel = Math.floor(((x + half) / (half * 2 + 1)) * 6);
        const col = panel % 2 === 0 ? O : Wt;
        const shade = panel % 2 === 0 ? Od : Wd;
        const hem = top + h + (Math.abs(((x + half) % Math.max(2, Math.round((half * 2 + 1) / 6))) - Math.round((half * 2 + 1) / 12)) < 2 ? 1 : 0);
        px(ctx, cx + x, yTop, col, 1, Math.max(1, hem - yTop));
        px(ctx, cx + x, hem - 1, shade, 1, 1);
        if (x > half * 0.45) px(ctx, cx + x, yTop + 1, shade, 1, Math.max(0, hem - yTop - 2));
      }
      px(ctx, cx - Math.round(half * 0.5), top + 2, C.white, 3, 1);
      // finial
      px(ctx, cx, top - 2, C.gold, 2, 3);
      // underside ribs
      line(ctx, cx, top + h + 2, cx - half + 3, top + h, '#8a8f9c'); line(ctx, cx + 1, top + h + 2, cx + half - 3, top + h, '#8a8f9c');
    }
  }, { ox: 25, oy: 51, ol: true });

  // ------------------------------------------------------------------ flatten the curve: a foam bell curve going flat
  // 4 frames, 64x28, pivot bottom centre.
  W.curve = A.anim('curve_', 4, 64, 28, (ctx, i) => {
    const amp = [24, 14, 6, 2][i]; const sd = [7, 12, 19, 30][i];
    const G = '#5fd35a'; const Gl = '#b4f5a4'; const Gd = '#2f8a3a';
    for (let x = 1; x < 63; x += 1) {
      const d = (x - 32) / sd;
      const hgt = Math.round(amp * Math.exp(-0.5 * d * d));
      if (hgt < 1) { if (i === 3 && x % 3) px(ctx, x, 26, G); continue; }
      px(ctx, x, 27 - hgt, G, 1, hgt);
      px(ctx, x, 27 - hgt, Gl, 1, Math.min(2, hgt));
      if (hgt > 3 && (x * 5 + hgt) % 7 === 0) px(ctx, x, 27 - hgt + 3, Gd);
    }
    px(ctx, 1, 26, Gd, 62, 1);
  }, { ox: 32, oy: 27, ol: true });

  // ------------------------------------------------------------------ bullhorn rant: sound arcs marching down the cone
  // 3 sizes, pivot = centre left.
  W.wave = [18, 34, 54].map((h, i) => A.add(`wave_${i}`, 12, h + 2, (ctx) => {
    const cy = Math.floor((h + 2) / 2);
    for (let y = -h / 2; y <= h / 2; y += 1) {
      const k = y / (h / 2);
      const x = Math.round(2 + 7 * Math.sqrt(Math.max(0, 1 - k * k)));
      if (i === 2 && Math.abs(y) % 4 === 3) continue;
      px(ctx, x, cy + y, i === 0 ? C.white : C.text, 1, 1);
      px(ctx, x - 1, cy + y, C.rogan.main, 1, 1);
    }
  }, { ox: 2, oy: Math.floor((h + 2) / 2) }));

  // ------------------------------------------------------------------ free america now: ALL-CAPS shrapnel (white, tinted)
  W.capsBits = ['A', '!', '#', 'R', '?', 'E', '$', 'W'].map((ch, i) => A.add(`caps_${i}`, 5, 7, (ctx) => { pixelText(ctx, ch, 1, 1, C.white); }, { ol: true }));

  // ------------------------------------------------------------------ the mandate: little masks flung outward
  W.miniMask = A.add('miniMask', 11, 8, (ctx) => {
    px(ctx, 3, 1, '#6fc3e8', 6, 5); px(ctx, 3, 1, '#c9eefb', 6, 1); px(ctx, 3, 3, '#3f93c4', 6, 1);
    px(ctx, 1, 2, '#f4f4f8', 2, 1); px(ctx, 1, 4, '#f4f4f8', 2, 1); px(ctx, 9, 2, '#f4f4f8', 1, 1); px(ctx, 9, 4, '#f4f4f8', 1, 1);
  }, { ol: true });

  // ------------------------------------------------------------------ updated guidance: push arrows
  W.pushArrow = A.add('pushArrow', 11, 9, (ctx) => {
    stamp(ctx, 1, 1, ['.....W...', '.....WW..', 'WWWWWWWW.', 'WWWWWWWWW', 'WWWWWWWW.', '.....WW..', '.....W...'], { W: C.white });
  }, { ol: true, ox: 5, oy: 4 });

  // ------------------------------------------------------------------ promotion: verified badge (Fauci) / ON AIR sign (Rogan)
  W.verified = A.anim('verified_', 2, 19, 19, (ctx, i) => {
    poly(ctx, burstPts(9.5, 9.5, 10, 8.4, 8.4, 6.9, 6.9, 0.1), '#1d9bf0');
    blob(ctx, 9, 9, 6, 6, i ? '#49b4ff' : '#1d9bf0'); px(ctx, 5, 4, '#8fd2ff', 4, 1); px(ctx, 4, 5, '#8fd2ff', 1, 3);
    thick(ctx, 6, 9, 8, 11, 2, C.white); thick(ctx, 8, 11, 12, 6, 2, C.white);
  }, { ol: true });
  W.onAir = A.anim('onair_', 2, 31, 15, (ctx, i) => {
    px(ctx, 14, 1, '#8a8f9c', 3, 2);
    px(ctx, 1, 3, i ? '#ff4d5a' : '#7a1c2c', 29, 11);
    px(ctx, 2, 4, i ? '#3a0f18' : '#24101a', 27, 9);
    pixelText(ctx, 'ON AIR', 4, 6, i ? '#ff8a90' : '#a8303c');
    if (i) { px(ctx, 2, 4, '#ff9aa0', 27, 1); }
  }, { ol: true });

  // ------------------------------------------------------------------ errand done: "+1" in team colours
  W.plusOne = {};
  for (const fac of ['fauci', 'rogan']) {
    W.plusOne[fac] = A.add(`plus1_${fac}`, 15, 9, (ctx) => { digit(ctx, '+', 1, 1, C[fac].main, C[fac].light); digit(ctx, '1', 7, 1, C[fac].main, C[fac].light); }, { ol: true });
  }

  // ------------------------------------------------------------------ dodge afterimage: a fighter-shaped wisp (white, tinted)
  // 30x52, pivot = feet. 3 frames: solid ghost, sliced ghost, wisps.
  W.ghost = A.anim('ghost_', 3, 34, 54, (ctx, i) => {
    const r = rng(3 + i);
    for (let y = 0; y < 52; y += 1) {
      let hw;
      if (y < 24) { const k = (y - 12) / 12.5; hw = Math.round(11 * Math.sqrt(Math.max(0, 1 - k * k))); }  // head
      else hw = y < 40 ? 8 : 6;                                                                              // body, legs
      if (hw < 1) continue;
      if (i === 1 && y % 3 === 0) continue;
      if (i === 2 && (y % 4 !== 0 || r() < 0.3)) continue;
      const lean = Math.round((52 - y) * 0.12);
      px(ctx, 17 - hw - lean - (i === 2 ? 3 : 0), 1 + y, C.white, i === 2 ? hw : hw * 2, 1);
    }
  }, { ox: 17, oy: 53 });

  // ------------------------------------------------------------------ house debris / planks (white, tinted)
  W.plank = [
    A.add('plank0', 7, 3, (ctx) => { px(ctx, 0, 0, C.white, 7, 3); px(ctx, 0, 2, '#b8b8b8', 7, 1); }, {}),
    A.add('plank1', 3, 6, (ctx) => { px(ctx, 0, 0, C.white, 3, 6); px(ctx, 2, 0, '#b8b8b8', 1, 6); }, {}),
    A.add('plank2', 4, 4, (ctx) => { poly(ctx, [0, 0, 4, 1, 3, 4, 0, 3], C.white); }, {})
  ];
  // ice shards (pre-coloured)
  W.shard = [
    A.add('shard0', 5, 7, (ctx) => { poly(ctx, [2, 0, 5, 4, 1, 7, 0, 3], C.ice); px(ctx, 2, 1, C.white, 1, 3); }, {}),
    A.add('shard1', 6, 4, (ctx) => { poly(ctx, [0, 1, 6, 0, 4, 4, 1, 3], C.iceLight); px(ctx, 3, 2, C.iceDark, 2, 1); }, {}),
    A.add('shard2', 3, 3, (ctx) => { px(ctx, 1, 0, C.white, 1, 3); px(ctx, 0, 1, C.ice, 3, 1); }, {})
  ];

  // ------------------------------------------------------------------ express uncertainty: caveats drifting out of the fog
  // Soft lettering (fog-white on a slate keyline, never ink-black): it should read as "stay out", calmly.
  // Words come from SATIRE.caveats when the content file has them, else the owner's list.
  const list = Array.isArray(SATIRE.caveats) && SATIRE.caveats.length ? SATIRE.caveats : CAVEATS;
  W.caveatWords = list.slice(0, 12).map((word, i) => {
    const txt = String(word).toUpperCase().slice(0, 24);
    const w = tinyWidth(txt) + 2;
    return A.add(`cav_${i}`, w, 7, (ctx) => { tinyText(ctx, txt, 1, 1, '#e8eff7'); }, { ol: '#4a5a70' });
  });
  // soft cloudlets that mark the caveat cloud's edge (no ink outline: fog has no hard line)
  W.fogPuff = A.anim('fogPuff_', 2, 20, 10, (ctx, i) => {
    const L = '#eef3f9'; const M = '#c9d6e5'; const D = '#93a7bf';
    if (i === 0) { blob(ctx, 6, 5, 4, 3, M); blob(ctx, 11, 4, 5, 3, M); blob(ctx, 15, 6, 3, 2, M); blob(ctx, 10, 6, 7, 2, M); px(ctx, 4, 8, D, 13, 1); px(ctx, 8, 2, L, 5, 1); px(ctx, 5, 3, L, 2, 1); }
    else { blob(ctx, 5, 6, 3, 2, M); blob(ctx, 10, 4, 5, 3, M); blob(ctx, 14, 5, 4, 3, M); blob(ctx, 10, 6, 7, 2, M); px(ctx, 4, 8, D, 12, 1); px(ctx, 8, 2, L, 4, 1); px(ctx, 13, 3, L, 2, 1); }
  }, { ox: 10, oy: 8 });
  W.caveatStar = A.add('cavStar', 7, 7, (ctx) => { stamp(ctx, 1, 1, ['#.#.#', '.###.', '#####', '.###.', '#.#.#'], { '#': '#e8eff7' }); }, { ol: '#4a5a70' });

  return W;
}

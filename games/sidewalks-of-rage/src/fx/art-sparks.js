// Impact art: small, crisp, short. One DIFFERENT shape per kind of hit so players read them at a glance, sized by
// hit weight (tiny / light / heavy). A fighter is ~50 art px tall with a 24 px head: a light spark peaks at ~13 px,
// a heavy one at ~24 px. Frame 0 of every impact is the "contact" frame GameScene's hitstop holds on.
//   tiny  = a plus pop (grab ticks, cloud ticks, far-away light hits)   light = four-point star + spray
//   heavy = eight-point burst, hollows out into rays                    counter = gold ring + "!" over the head
//   back  = double chevron punching through                             block = blue shield arc shedding chips
//   parry = white diamond + long horizontal glint                       guard break = a shield cracking apart
//   grab  = brackets clamp shut / squeeze ticks                         projectile = square "digital" pulse
// All frames face +x (the direction the hit travels); the runtime mirrors them for hits going left.
import { C, px, line, poly, ring, burstPts, diamond, diamondRing, twinkle, rays, eraseDisc, blob, thick, stamp, rng } from './draw.js';
import { digit } from './font.js';

const TEAMS = ['fauci', 'rogan'];

export function defineSparks(A) {
  const S = { tiny: {}, light: {}, heavy: {}, back: {}, grab: {}, squeeze: {}, swoosh: {}, aura: {} };

  for (const fac of TEAMS) {
    const T = C[fac];

    // ---- tiny: a plus that pops and breaks into four dots. 11x11, centre (5, 5). 3 frames.
    S.tiny[fac] = A.anim(`hitT_${fac}_`, 3, 11, 11, (ctx, i) => {
      const c = 5;
      if (i === 0) { twinkle(ctx, c, c, 2, C.white); px(ctx, c - 1, c - 1, T.light, 1, 1); px(ctx, c + 1, c + 1, T.light, 1, 1); }
      else if (i === 1) { twinkle(ctx, c, c, 3, T.main); px(ctx, c, c, T.light); px(ctx, c - 3, c, T.light); px(ctx, c + 3, c, C.white); }
      else for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px(ctx, c + dx * 4, c + dy * 4, T.light);
    }, { ox: 5, oy: 5 });

    // ---- light: four-point star, 4 frames. 30x19, centre (10, 9); a little spray on the +x side.
    S.light[fac] = A.anim(`hitL_${fac}_`, 4, 30, 19, (ctx, i) => {
      const cx = 10; const cy = 9;
      if (i === 0) {
        poly(ctx, burstPts(cx + 0.5, cy + 0.5, 4, 6.5, 5.5, 1.5, 1.5, 0), C.white);
        px(ctx, cx - 1, cy - 1, T.light, 3, 3); px(ctx, cx, cy, C.white);
      } else if (i === 1) {
        poly(ctx, burstPts(cx + 0.5, cy + 0.5, 4, 9.5, 7.5, 2.4, 2.4, 0), T.main);
        poly(ctx, burstPts(cx + 0.5, cy + 0.5, 4, 6.2, 4.8, 1.6, 1.6, 0), T.light);
        px(ctx, cx - 1, cy, C.white, 3, 1); px(ctx, cx, cy - 1, C.white, 1, 3);
        px(ctx, cx - 3, cy - 3, T.light); px(ctx, cx + 3, cy - 3, T.light); px(ctx, cx - 3, cy + 3, T.light); px(ctx, cx + 3, cy + 3, T.light);
        line(ctx, cx + 11, cy - 3, cx + 14, cy - 4, C.white); line(ctx, cx + 11, cy + 3, cx + 15, cy + 4, T.light);
      } else if (i === 2) {
        for (const [dx, dy, r0, r1] of [[1, 0, 5, 9], [-1, 0, 4, 7], [0, 1, 3, 7], [0, -1, 3, 7]]) { line(ctx, cx + dx * r0, cy + dy * r0, cx + dx * r1, cy + dy * r1, T.main); px(ctx, cx + dx * (r1 + 1), cy + dy * (r1 + 1), T.light); }
        line(ctx, cx + 15, cy - 4, cx + 17, cy - 5, T.light); line(ctx, cx + 16, cy + 4, cx + 18, cy + 5, T.main);
      } else {
        for (const [dx, dy, r] of [[1, 0, 11], [-1, 0, 8], [0, 1, 8], [0, -1, 8]]) px(ctx, cx + dx * r, cy + dy * r, T.light);
        px(ctx, cx + 19, cy - 5, T.main); px(ctx, cx + 20, cy + 6, T.main);
      }
    }, { ox: 10, oy: 9 });

    // ---- heavy: eight-point burst, stretched along the hit; hollows into rays. 4 frames, 40x30, centre (16, 15).
    S.heavy[fac] = A.anim(`hitH_${fac}_`, 4, 40, 30, (ctx, i) => {
      const cx = 16; const cy = 15;
      if (i === 0) {
        poly(ctx, burstPts(cx, cy, 8, 9.5, 8, 4, 3.5, Math.PI / 8, 0.1, 3), T.light);
        poly(ctx, burstPts(cx, cy, 8, 6.5, 5.5, 2.8, 2.4, Math.PI / 8), C.white);
      } else if (i === 1) {
        poly(ctx, burstPts(cx + 1, cy, 8, 14, 11, 6, 5, Math.PI / 8, 0.16, 7), T.main);
        poly(ctx, burstPts(cx + 1, cy, 8, 10, 8, 4.4, 3.8, Math.PI / 8, 0.12, 7), T.light);
        poly(ctx, burstPts(cx + 1, cy, 8, 6, 5, 2.6, 2.2, Math.PI / 8), C.white);
        line(ctx, cx + 17, cy - 1, cx + 22, cy - 1, C.white); line(ctx, cx + 16, cy - 6, cx + 20, cy - 8, T.light); line(ctx, cx + 16, cy + 5, cx + 20, cy + 7, T.light);
      } else if (i === 2) {
        poly(ctx, burstPts(cx + 1, cy, 8, 15, 12, 6.5, 5.5, Math.PI / 8, 0.16, 7), T.main);
        poly(ctx, burstPts(cx + 1, cy, 8, 11, 9, 5, 4.2, Math.PI / 8, 0.12, 7), T.light);
        eraseDisc(ctx, cx + 1, cy, 6, 5);
        ring(ctx, cx + 1, cy, 6, 5, C.white, 1);
        line(ctx, cx + 19, cy - 1, cx + 24, cy - 1, T.light); line(ctx, cx + 18, cy - 8, cx + 21, cy - 10, T.main); line(ctx, cx + 18, cy + 7, cx + 21, cy + 9, T.main);
      } else {
        rays(ctx, cx + 1, cy, 8, 10, 15, Math.PI / 8, T.main, 1, 0.8);
        for (let k = 0; k < 8; k += 1) { const a = Math.PI / 8 + (k / 8) * Math.PI * 2; px(ctx, cx + 1 + Math.cos(a) * 16, cy + Math.sin(a) * 16 * 0.8, T.light); }
        line(ctx, cx + 22, cy - 1, cx + 25, cy - 1, T.light);
      }
    }, { ox: 16, oy: 15 });

    // ---- back hit: a double chevron driving through the victim, 3 frames. 34x17, pivot (10, 8).
    S.back[fac] = A.anim(`hitB_${fac}_`, 3, 34, 17, (ctx, i) => {
      const cy = 8;
      const chev = (x, h, w, col) => { thick(ctx, x, cy - h, x + h * 0.8, cy, w, col); thick(ctx, x + h * 0.8, cy, x, cy + h, w, col); };
      if (i === 0) { chev(7, 6, 2, C.white); chev(14, 6, 2, T.light); }
      else if (i === 1) { chev(10, 6, 2, T.main); chev(11, 5, 1, C.white); chev(18, 6, 2, T.light); line(ctx, 1, cy - 3, 6, cy - 3, T.light); line(ctx, 0, cy + 3, 5, cy + 3, T.light); }
      else { chev(16, 6, 1, T.main); chev(24, 6, 1, T.light); px(ctx, 3, cy - 3, T.light, 2, 1); px(ctx, 2, cy + 3, T.light, 2, 1); }
    }, { ox: 10, oy: 8 });

    // ---- grab: brackets clamp shut on the victim, 4 frames. 30x24, centre (15, 12).
    S.grab[fac] = A.anim(`grab_${fac}_`, 4, 30, 24, (ctx, i) => {
      const cy = 12;
      const br = (x, s, h, col, w) => { px(ctx, x, cy - h, col, w, h * 2 + 1); px(ctx, s > 0 ? x : x - 3 + w, cy - h, col, 3, w); px(ctx, s > 0 ? x : x - 3 + w, cy + h - w + 1, col, 3, w); };
      if (i === 0) { br(3, 1, 7, C.white, 1); br(26, -1, 7, C.white, 1); }
      else if (i === 1) { br(7, 1, 7, T.main, 2); br(21, -1, 7, T.main, 2); px(ctx, 7, cy - 7, T.light, 1, 15); px(ctx, 22, cy - 7, T.light, 1, 15); }
      else if (i === 2) {
        br(10, 1, 6, T.main, 2); br(18, -1, 6, T.main, 2);
        line(ctx, 14, cy - 9, 14, cy - 11, C.white); line(ctx, 15, cy + 9, 15, cy + 11, C.white);
        px(ctx, 6, cy - 9, T.light); px(ctx, 23, cy - 9, T.light); px(ctx, 6, cy + 9, T.light); px(ctx, 23, cy + 9, T.light);
      } else { br(10, 1, 5, T.light, 1); br(19, -1, 5, T.light, 1); }
    }, { ox: 15, oy: 12, ol: true });
    // ---- squeeze tick while held: two inward chevrons pressing in, 2 frames. 25x15, centre (12, 7).
    S.squeeze[fac] = A.anim(`sqz_${fac}_`, 2, 25, 15, (ctx, i) => {
      const c = 12; const cy = 7; const o = i ? 6 : 9;
      thick(ctx, c - o - 3, cy - 3, c - o, cy, 2, T.light); thick(ctx, c - o, cy, c - o - 3, cy + 3, 2, T.light);
      thick(ctx, c + o + 3, cy - 3, c + o, cy, 2, T.light); thick(ctx, c + o, cy, c + o + 3, cy + 3, 2, T.light);
      if (i) twinkle(ctx, c, cy, 2, C.white);
    }, { ox: 12, oy: 7, ol: true });

    // ---- throw swoosh: a crescent sweeping forward, 3 frames. 44x34, pivot (8, 24).
    S.swoosh[fac] = A.anim(`swoosh_${fac}_`, 3, 44, 34, (ctx, i) => {
      const arc = (r0, r1, a0, a1, col) => {
        for (let a = a0; a <= a1; a += 0.02) {
          const k = (a - a0) / (a1 - a0);
          const w = Math.sin(k * Math.PI);
          const ra = r1 - (r1 - r0) * w;
          for (let r = ra; r <= r1; r += 0.5) px(ctx, 8 + Math.cos(a) * r, 24 + Math.sin(a) * r * 0.8, col);
        }
      };
      if (i === 0) { arc(15, 19, -2.6, -1.1, T.main); arc(17.5, 19, -2.4, -1.3, C.white); }
      else if (i === 1) { arc(20, 24, -2.0, -0.35, T.main); arc(22.5, 24, -1.8, -0.5, T.light); }
      else { arc(26, 28, -1.2, -0.1, T.light); px(ctx, 38, 14, C.white); }
    }, { ox: 8, oy: 24 });

    // ---- special wind-up: a team-coloured ground ring flash. 3 frames, 40x14, centre (20, 7).
    S.aura[fac] = A.anim(`aura_${fac}_`, 3, 44, 16, (ctx, i) => {
      const rx = [12, 17, 21][i]; const ry = [4, 5, 7][i];
      if (i === 0) { ring(ctx, 22, 8, rx, ry, C.white, 1); ring(ctx, 22, 8, rx - 1, ry - 1, T.light, 1); }
      else if (i === 1) ring(ctx, 22, 8, rx, ry, T.light, 1);
      else ring(ctx, 22, 8, rx, ry, T.main, 1, (a) => Math.floor(a * 20) % 2 === 0);
    }, { ox: 22, oy: 8 });
  }

  // ---- counter hit: a gold ring snapping out + four rays. 4 frames, 30x30, centre (15, 15).
  S.counter = A.anim('hitC_', 4, 30, 30, (ctx, i) => {
    const c = 15;
    if (i === 0) { ring(ctx, c, c, 5, 5, C.white, 2); rays(ctx, c, c, 4, 6, 9, Math.PI / 4, C.goldLight, 1); }
    else if (i === 1) { ring(ctx, c, c, 8, 8, C.gold, 2); ring(ctx, c, c, 7, 7, C.goldLight, 1); rays(ctx, c, c, 4, 10, 13, Math.PI / 4, C.gold, 1); }
    else if (i === 2) { ring(ctx, c, c, 11, 11, C.gold, 1); rays(ctx, c, c, 4, 12, 14, Math.PI / 4, C.goldLight, 1); }
    else ring(ctx, c, c, 13, 13, C.goldDark, 1, (a) => Math.floor(a * 24) % 3 === 0);
  }, { ox: 15, oy: 15 });

  // the "!" that pops over a countered fighter: 2 frames (flash, settled). 8x11 incl. outline, pivot bottom centre.
  S.bang = [
    A.add('bang0', 8, 11, (ctx) => { digit(ctx, '!', 1, 2, C.white, C.white); }, { ol: true, ox: 4, oy: 10 }),
    A.add('bang1', 8, 11, (ctx) => { digit(ctx, '!', 1, 2, C.gold, C.goldLight); }, { ol: true, ox: 4, oy: 10 })
  ];

  // ---- blocked: a shield arc facing the attacker (the -x side), chips flying back at them. 4 frames, 20x26, pivot (12, 13).
  S.block = A.anim('hitG_', 4, 20, 26, (ctx, i) => {
    const cy = 13;
    const arc = (x0, rx, ry, deg, col, w = 1) => {
      for (let a = -deg; a <= deg; a += 3) {
        const r = (a * Math.PI) / 180;
        px(ctx, x0 - Math.cos(r) * rx, cy + Math.sin(r) * ry, col, w, 1);
      }
    };
    if (i === 0) { arc(13, 4, 8, 50, C.white, 2); twinkle(ctx, 8, cy, 3, C.white); }
    else if (i === 1) { arc(13, 5, 10, 60, C.guard, 2); arc(14, 5, 10, 52, C.white, 1); px(ctx, 5, cy - 5, C.guardLight, 2, 1); px(ctx, 4, cy + 2, C.white, 1, 1); }
    else if (i === 2) { arc(13, 6, 11, 64, C.guard, 1); px(ctx, 2, cy - 7, C.guardLight, 1, 1); px(ctx, 1, cy + 3, C.guard, 1, 1); px(ctx, 3, cy + 8, C.guardLight, 1, 1); }
    else for (let a = -60; a <= 60; a += 15) { const r = (a * Math.PI) / 180; px(ctx, 13 - Math.cos(r) * 7, cy + Math.sin(r) * 12, C.guardDark); }
  }, { ox: 12, oy: 13 });

  // ---- parry: white diamond + a long horizontal glint, then an expanding diamond outline. 5 frames, 44x34.
  const PB = '#4aa3ff';
  S.parry = A.anim('parry_', 5, 44, 34, (ctx, i) => {
    const cx = 22; const cy = 17;
    if (i === 0) {
      px(ctx, cx - 18, cy, PB, 37, 1); px(ctx, cx - 12, cy, C.white, 25, 1);
      px(ctx, cx, cy - 10, C.white, 1, 21);
      diamond(ctx, cx, cy, 4, 6, PB); diamond(ctx, cx, cy, 3, 4, C.white);
    } else if (i === 1) {
      px(ctx, cx - 21, cy, PB, 43, 1); px(ctx, cx - 16, cy, C.white, 33, 1);
      px(ctx, cx, cy - 15, PB, 1, 31); px(ctx, cx, cy - 11, C.white, 1, 23);
      diamondRing(ctx, cx, cy, 7, 10, PB, 2); diamondRing(ctx, cx, cy, 6, 9, C.white, 1);
      diamond(ctx, cx, cy, 2, 3, C.white);
    } else if (i === 2) {
      px(ctx, cx - 21, cy, PB, 7, 1); px(ctx, cx + 15, cy, PB, 7, 1);
      diamondRing(ctx, cx, cy, 10, 14, PB, 2); diamondRing(ctx, cx, cy, 9, 13, C.white, 1);
      twinkle(ctx, cx - 9, cy - 10, 1, C.white); twinkle(ctx, cx + 9, cy + 10, 1, C.white);
    } else if (i === 3) {
      diamondRing(ctx, cx, cy, 13, 16, C.guardLight, 1);
      px(ctx, cx, cy, C.white);
    } else {
      for (let j = -16; j <= 16; j += 1) {
        const w = Math.round(14 * (1 - Math.abs(j) / 16.5));
        if ((j + 40) % 4 < 2) { px(ctx, cx - w, cy + j, PB); px(ctx, cx + w, cy + j, PB); }
      }
    }
  }, { ox: 22, oy: 17 });

  // ---- guard break: a heater shield cracks and flies apart. 5 frames, 44x40, centre (22, 18).
  S.guardBreak = A.anim('gbreak_', 5, 44, 40, (ctx, i) => {
    const cx = 22; const cy = 18;
    const shards = [
      { p: [-7, -9, 0, -9, -1, -1, -7, -3], d: [-1, -0.9] },
      { p: [0, -9, 7, -9, 7, -2, 2, -1, -1, -1], d: [1, -0.8] },
      { p: [-7, -3, -1, -1, -3, 4, -6, 2], d: [-1.1, 0.2] },
      { p: [2, -1, 7, -2, 6, 3, 3, 6, -1, 3], d: [1.1, 0.35] },
      { p: [-6, 2, -3, 4, -1, 3, 3, 6, 0, 9], d: [-0.1, 1.2] }
    ];
    const dist = [0, 2, 6, 10, 14][i];
    const shrink = [1, 1, 0.8, 0.55, 0.32][i];
    const drop = [0, 0, 1, 3, 6][i];
    if (i === 1) {
      poly(ctx, burstPts(cx, cy, 8, 11, 11, 4, 4, 0.2), C.danger);
      poly(ctx, burstPts(cx, cy, 8, 6, 6, 2.5, 2.5, 0.2), C.white);
    }
    for (const s of shards) {
      let mx = 0; let my = 0;
      for (let k = 0; k < s.p.length; k += 2) { mx += s.p[k]; my += s.p[k + 1]; }
      mx /= s.p.length / 2; my /= s.p.length / 2;
      const pts = [];
      for (let k = 0; k < s.p.length; k += 2) pts.push(cx + mx + (s.p[k] - mx) * shrink + s.d[0] * dist, cy + my + (s.p[k + 1] - my) * shrink + s.d[1] * dist + drop);
      poly(ctx, pts, i >= 3 ? C.guardDark : C.guard);
      if (i <= 2) px(ctx, pts[0] + 1, pts[1] + 1, i === 0 ? C.guardLight : C.white, i === 0 ? 2 : 1, 1);
    }
    if (i === 0) {
      line(ctx, cx - 1, cy - 9, cx + 1, cy - 4, C.danger); line(ctx, cx + 1, cy - 4, cx - 2, cy, C.danger); line(ctx, cx - 2, cy, cx + 2, cy + 4, C.danger); line(ctx, cx + 2, cy + 4, cx, cy + 9, C.danger);
      line(ctx, cx - 2, cy, cx - 6, cy + 2, C.danger); line(ctx, cx + 1, cy - 4, cx + 6, cy - 3, C.danger);
    }
  }, { ox: 22, oy: 18 });

  // ---- projectile (chip) hit: square digital pulse. 4 frames, 26x26, centre (13, 13).
  S.proj = A.anim('hitP_', 4, 26, 26, (ctx, i) => {
    const c = 13;
    const sq = (r, col, w) => { px(ctx, c - r, c - r, col, r * 2 + 1, w); px(ctx, c - r, c + r - w + 1, col, r * 2 + 1, w); px(ctx, c - r, c - r, col, w, r * 2 + 1); px(ctx, c + r - w + 1, c - r, col, w, r * 2 + 1); };
    if (i === 0) { px(ctx, c - 3, c - 3, C.chip, 7, 7); px(ctx, c - 1, c - 1, C.white, 3, 3); }
    else if (i === 1) { sq(5, C.chip, 2); sq(3, C.chipLight, 1); px(ctx, c, c, C.white); for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) px(ctx, c + dx * 8, c + dy * 8, C.chip, 1, 1); }
    else if (i === 2) { for (let k = -8; k <= 8; k += 1) if ((k + 9) % 3 < 2) { px(ctx, c + k, c - 8, C.chip); px(ctx, c + k, c + 8, C.chip); px(ctx, c - 8, c + k, C.chip); px(ctx, c + 8, c + k, C.chip); } }
    else { const r = rng(4); for (let k = 0; k < 7; k += 1) { const a = r() * 6.28; const d = 9 + r() * 3; px(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d, k % 3 ? C.chip : C.chipDark); } }
  }, { ox: 13, oy: 13 });

  // ---- KO ring: a white-gold circle that snaps out, 4 frames, 52x52, centre (26, 26).
  S.shock = A.anim('shock_', 4, 52, 52, (ctx, i) => {
    const c = 26;
    const r = [8, 14, 20, 24][i];
    if (i === 0) { ring(ctx, c, c, r, r, C.white, 2); }
    else if (i === 1) { ring(ctx, c, c, r, r, C.goldLight, 2); ring(ctx, c, c, r - 1, r - 1, C.white, 1); }
    else if (i === 2) ring(ctx, c, c, r, r, C.gold, 1);
    else ring(ctx, c, c, r, r, C.gold, 1, (a) => Math.floor(a * 24) % 2 === 0);
  }, { ox: 26, oy: 26 });

  // ---- particles: 1 px and 2 px white squares (tinted at run time), a streak, and tiny twinkles.
  S.p1 = A.add('p1', 1, 1, (ctx) => px(ctx, 0, 0, C.white), { ox: 0, oy: 0 });
  S.p2 = A.add('p2', 2, 2, (ctx) => px(ctx, 0, 0, C.white, 2, 2), { ox: 1, oy: 1 });
  S.twk = A.anim('twk_', 4, 9, 9, (ctx, i) => {
    const c = 4;
    if (i === 0) px(ctx, c, c, C.white);
    else if (i === 1) twinkle(ctx, c, c, 1, C.white);
    else if (i === 2) { twinkle(ctx, c, c, 3, C.white); px(ctx, c - 1, c - 1, C.white, 3, 3); }
    else twinkle(ctx, c, c, 2, C.white);
  }, { ox: 4, oy: 4 });
  S.twkSeq = [S.twk[0], S.twk[1], S.twk[2], S.twk[3], S.twk[1], S.twk[0]];
  // horizontal speed streak, 3 frames (solid, broken, dots). 18x1, pivot at the leading (right) end.
  S.streak = A.anim('streak_', 3, 18, 1, (ctx, i) => {
    if (i === 0) px(ctx, 2, 0, C.white, 16, 1);
    else if (i === 1) { px(ctx, 0, 0, C.white, 5, 1); px(ctx, 7, 0, C.white, 8, 1); }
    else { px(ctx, 1, 0, C.white, 2, 1); px(ctx, 6, 0, C.white, 1, 1); px(ctx, 10, 0, C.white, 3, 1); }
  }, { ox: 17, oy: 0 });

  // ---- dust puff: grows and thins out. 4 frames, 16x12, pivot bottom centre.
  S.puff = A.anim('puff_', 4, 16, 12, (ctx, i) => {
    if (i === 0) { blob(ctx, 8, 9, 3, 2, C.dustLight); px(ctx, 6, 10, C.dust, 5, 1); }
    else if (i === 1) { blob(ctx, 6, 8, 3, 3, C.dustLight); blob(ctx, 10, 7, 3, 3, C.dustLight); blob(ctx, 8, 9, 4, 2, C.dust); px(ctx, 5, 6, C.white, 2, 1); }
    else if (i === 2) { blob(ctx, 4, 6, 3, 3, C.dustLight); blob(ctx, 11, 5, 3, 3, C.dustLight); blob(ctx, 8, 4, 2, 2, C.dustLight); eraseDisc(ctx, 8, 7, 2, 1); px(ctx, 3, 8, C.dust, 3, 1); px(ctx, 10, 7, C.dust, 3, 1); }
    else { px(ctx, 2, 4, C.dustLight, 2, 2); px(ctx, 12, 3, C.dustLight, 2, 2); px(ctx, 7, 1, C.dustLight, 2, 1); px(ctx, 5, 7, C.dust); px(ctx, 10, 6, C.dust); }
  }, { ox: 8, oy: 11 });

  // ---- floor shock ellipse for small landings (tech, dismount, spawn): 3 frames, 44x18.
  S.gshock = A.anim('gshock_', 3, 44, 18, (ctx, i) => {
    const rx = [9, 15, 20][i]; const ry = [3, 5, 7][i];
    if (i < 2) ring(ctx, 22, 9, rx, ry, i === 0 ? C.white : C.dustLight, i === 0 ? 2 : 1);
    else ring(ctx, 22, 9, rx, ry, C.dust, 1, (a) => Math.floor(a * 16) % 2 === 0);
  }, { ox: 22, oy: 9 });

  // ---- music notes (bandwagon): white, tinted at run time. 7x9.
  S.note = [
    A.add('note0', 7, 9, (ctx) => stamp(ctx, 0, 0, ['...##..', '...#.#.', '...#..#', '...#...', '...#...', '.###...', '####...', '####...', '.##....'], { '#': C.white }), {}),
    A.add('note1', 9, 9, (ctx) => stamp(ctx, 0, 0, ['..######.', '..#....#.', '..######.', '..#....#.', '..#....#.', '.##...##.', '###..###.', '###..###.', '.#....#..'], { '#': C.white }), {})
  ];

  // ---- light pillar (spawn, promote): white, tinted. 3 frames (wide, narrow, hairline), 22x70, pivot bottom centre.
  S.pillar = A.anim('pillar_', 3, 22, 70, (ctx, i) => {
    const w = [5, 3, 1][i];
    for (let y = 0; y < 70; y += 1) {
      const k = y / 70;
      const ww = Math.max(1, Math.round(w * (0.55 + 0.45 * k)));
      if (i === 2 && y % 3 === 0) continue;
      if (k < 0.25 && (y + i) % 2) continue;
      px(ctx, 11 - ww, y, C.white, ww * 2 + 1, 1);
    }
  }, { ox: 11, oy: 69 });

  return S;
}

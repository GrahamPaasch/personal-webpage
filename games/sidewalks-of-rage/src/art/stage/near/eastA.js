// Storefront-row section "eastA": slots lot bakery streetE rawmilk elk (art x 640..971). Owner: one artist, this file only.
//   paintEastA(ctx, env)   near row   f 1.0   canvas 1280 x 180 (the framework clips each half at the seam)
//
// West -> east (the neutral middle warming into Team Rogan's ember end):
//   THE LOT         a drive-thru test site (pop-up tent, cones, a queue of tiny cars) behind a chain-link fence;
//                   on the apron in front of the fence a small reopen rally pumping hand-lettered signs.
//   SOURDOUGH CO.   a starter jar bubbling over, banana bread stacked like bullion, proofing baskets upstairs.
//   DO YOUR OWN RD  the side street: a doom-sayer in a sandwich board under the corner lamp.
//   RAW MILK BAR    barn-red dairy bar, cow-print awning, bottles in the window, a smiling cow on the roof.
//   ELK & CO.       a log-built hunting outfitter: elk on the wall, elk in the window, elk at the windows upstairs.
//
// How it is painted: the whole section goes onto a private canvas (willReadFrequently, so the light pass reads it
// back cheaply and the shared layer is never read) and is stamped onto the layer at the end. A. everything that takes light, as flat colour; B. one per-pixel light pass (lamp pools, sign
// spill, shade toward the roofs) quantised with ordered dither; C. what emits light (glazing, neon, lit lettering);
// D. animated life, 8 objects (layout.js BUDGET): rally signs, starter jar, swab, doom-sayer's bell and cow wink
// (sprites) + healthy neon, tired neon and the test tent's tube (flicker groups).
// Everything stands at or behind the building line: the ground layer covers y >= 113.
import { pixelText, pixelTextWidth, outline, makeCanvas, thick, blob } from '../../pixel.js';
import { mix } from '../palette.js';

export const SLOT_IDS = ['lot', 'bakery', 'streetE', 'rawmilk', 'elk'];

const X0 = 640; const X1 = 972; const H0 = 113; // section box: x 640..971, y 0..112
const OUT = '#1c1628'; // outline of small figures and props: one step above the fighters' INK
const DUSK = '#1d1b3a';

// Lettering of this section's own gags, already broken into the painted lines (3x5 font, 4 px per character).
// Shop names come from env.T (src/content/stageText.js), so writers can rename the shops.
const TEXT = {
  liberty: ['GIVE ME', 'LIBERTY', 'OR GIVE', 'ME COVID'], // the real 2020 sign
  haircut: ['I NEED A', 'HAIRCUT'],
  gyms: ['OPEN', 'THE', 'GYMS'],
  roots: ['MY ROOTS', 'ARE', 'SHOWING'],
  brunch: ['I WANT', 'BRUNCH'],
  bread: ['BANANA', 'BREAD:', '2020 ED.'],
  doom: ['THE END', 'IS NEAR', 'CASES:15'],
  milk: ['UDDERLY', 'UNTESTED'],
  elk: ['ELK.', 'MORE', 'ELK.'],
  street: ['DO YOUR', 'OWN RD'] // fallback when the street has no name
};

export function paintEastA(ctx, env) {
  const S = makeKit(env);
  const parts = [lot(S), bakery(S), corner(S), rawMilk(S), elk(S)];
  for (const p of parts) p.build(); // A. flat colour
  lightPass(S); // B. light
  for (const p of parts) p.lit(); // C. emitters
  ctx.drawImage(S.canvas, X0, 0);
  for (const p of parts) p.life(); // D. animated life
}

// ------------------------------------------------------------------------------------ shared kit
function makeKit(env) {
  const { P, L, K, T, layout } = env;
  const canvas = document.createElement('canvas'); canvas.width = X1 - X0; canvas.height = H0;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false; g.translate(-X0, 0); // paint in layer coordinates
  const F = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const groups = {};
  const S = {
    env, P, L, K, T, layout, Y: layout.Y, g, canvas, F, hash: K.hash2, lights: [],
    t: (x) => env.t(x),
    lean: (c, x, a = 0.22) => P.lean(c, env.t(x), a),
    dk: (c, k = 0.3) => mix(c, DUSK, k),
    hi: (c, k = 0.2) => mix(c, '#fff6dc', k),
    // flicker groups are created on first use (one animated object each)
    fl: (kind, seed) => groups[`${kind}${seed}`] || (groups[`${kind}${seed}`] = env.flick(kind, seed)),
    ctext: (ctx, s, cx, y, c) => pixelText(ctx, s, Math.round(cx - pixelTextWidth(s) / 2), y, c),
    sample: (x, y) => { const d = g.getImageData(x - X0, y, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; }
  };
  for (const l of layout.LAMPS) { // street-lamp pools on the facades (the ground layer paints the lamps)
    const hd = layout.lampHead(l); if (hd.x < X0 - 70 || hd.x > X1 + 70) continue;
    const bad = l.flicker === 'lampBad';
    S.lights.push({ x: hd.x, y: hd.y + 6, rx: bad ? 54 : 60, ry: bad ? 54 : 60, a: bad ? 0.24 : 0.34, p: 1.8, mul: 0.6, add: 0.1, color: P.lampAt(env.t(l.x)) });
  }
  return S;
}

// One pass over every pixel painted so far: shade toward the roofs, add the light pools, quantise with ordered
// dither so the falloff reads as pixel art (and still reads with every additive overlay switched off).
function lightPass(S) {
  const { g, P, K } = S; const w = X1 - X0; const h = H0;
  const img = g.getImageData(0, 0, w, h); const d = img.data;
  const ls = S.lights.map((l) => ({ p: 1.6, mul: 0.75, add: 0.16, x0: X0, x1: X1, y0: 0, y1: H0, ...l, c: P.hex2rgb(l.color) }));
  for (let y = 0; y < h; y += 1) {
    const shade = 0.8 + 0.2 * K.smooth(28, 104, y);
    for (let i = 0; i < w; i += 1) {
      const o = (y * w + i) * 4; if (d[o + 3] < 8) continue;
      const x = X0 + i; let m = shade; let r = 0; let gg = 0; let b = 0;
      for (let k = 0; k < ls.length; k += 1) {
        const l = ls[k]; if (x < l.x0 || x >= l.x1 || y < l.y0 || y >= l.y1) continue;
        const dx = (x - l.x) / l.rx; const dy = (y - l.y) / l.ry; const q = dx * dx + dy * dy;
        if (q >= 1) continue;
        const a = l.a * Math.pow(1 - q, l.p);
        m += a * l.mul; r += l.c[0] * a * l.add; gg += l.c[1] * a * l.add; b += l.c[2] * a * l.add;
      }
      const th = K.bayer4(x, y); const mq = Math.floor(m / 0.06 + th) * 0.06;
      d[o] = Math.min(255, d[o] * mq + Math.floor(r / 6 + th) * 6);
      d[o + 1] = Math.min(255, d[o + 1] * mq + Math.floor(gg / 6 + th) * 6);
      d[o + 2] = Math.min(255, d[o + 2] * mq + Math.floor(b / 6 + th) * 6);
    }
  }
  g.putImageData(img, 0, 0);
}

// Frames of a small animation; draw(ctx, k) paints frame k in layer coordinates.
function frames(n, x, y, w, h, draw) {
  const out = [];
  for (let k = 0; k < n; k += 1) {
    const { c, ctx } = makeCanvas(w, h); ctx.translate(-x, -y); draw(ctx, k); ctx.setTransform(1, 0, 0, 1, 0, 0); out.push(c);
  }
  return out;
}

// Columns (layer x) that a line of pixel text actually inks.
function inkColumns(text, x) {
  const w = Math.max(1, pixelTextWidth(text)); const c = document.createElement('canvas'); c.width = w; c.height = 5;
  const q = c.getContext('2d', { willReadFrequently: true }); pixelText(q, text, 0, 0, '#fff');
  const d = q.getImageData(0, 0, w, 5).data; const cols = new Set();
  for (let i = 0; i < w; i += 1) for (let j = 0; j < 5; j += 1) if (d[(j * w + i) * 4 + 3]) { cols.add(x + i); break; }
  return cols;
}

// A hand-lettered board: lines centred, a dark edge, a lit top edge. Returns its size.
function board(ctx, x, y, lines, o) {
  const tw = Math.max(...lines.map((l) => pixelTextWidth(l))); const w = tw + o.mx * 2; const h = lines.length * 6 - 1 + o.my * 2;
  const put = (l, i) => pixelText(ctx, l, x + o.mx + Math.round((tw - pixelTextWidth(l)) / 2), y + o.my + i * 6, (o.inks && o.inks[i]) || o.ink);
  if (o.textOnly) { lines.forEach(put); return { w, h }; }
  ctx.fillStyle = o.edge || OUT; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = o.board; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = mix(o.board, '#fff6dc', 0.3); ctx.fillRect(x, y, w, 1);
  ctx.fillStyle = mix(o.board, DUSK, 0.22); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x + w - 1, y + 1, 1, h - 1);
  if (o.corner) { ctx.fillStyle = mix(o.board, DUSK, 0.4); ctx.fillRect(x + w - 2, y + h - 2, 2, 2); } // a dog-eared corner
  if (!o.noText) lines.forEach(put);
  return { w, h };
}
const boardSize = (lines, mx, my) => ({ w: Math.max(...lines.map((l) => pixelTextWidth(l))) + mx * 2, h: lines.length * 6 - 1 + my * 2 });

// A small background person, feet centred at (cx, fy), o.h px tall. Drawn on its own canvas, outlined one step
// lighter than the fighters, then stamped. Arms named in o.raise ('L', 'R', 'LR') are left to the sprite.
function figure(ctx, cx, fy, o) {
  const h = o.h; const W = 28; const H = h + 7; const { c, ctx: q } = makeCanvas(W, H);
  const ox = 14; const oy = 4; // local origin: top of the head, centre
  const R = (x, y, w, hh, col) => { if (!col) return; q.fillStyle = col; q.fillRect(ox + x, oy + y, w, hh); };
  const dk = (col, k = 0.28) => mix(col, DUSK, k); const hi = (col, k = 0.2) => mix(col, '#fff2d8', k);
  const tl = Math.round((h - 7) * 0.48); const legTop = 7 + tl; const foot = h - 1; const wd = o.wide ? 1 : 0;
  const raise = o.raise || '';
  // legs (a robe hides them) and shoes
  if (o.robe) { R(-4, legTop, 8, foot - legTop, o.legs); R(2, legTop, 2, foot - legTop, dk(o.legs)); R(-1, legTop + 2, 1, foot - legTop - 2, dk(o.legs, 0.4)); } else {
    R(-3, legTop, 3, foot - legTop, o.legs); R(0, legTop, 3, foot - legTop, dk(o.legs, 0.16)); R(-1, legTop + 1, 1, foot - legTop - 1, dk(o.legs, 0.45));
    if (o.shorts) { R(-3, legTop + 3, 3, foot - legTop - 3, o.skin); R(0, legTop + 3, 3, foot - legTop - 3, dk(o.skin, 0.15)); }
  }
  R(-4, foot, 4, 1, o.shoes); R(0, foot, 4, 1, dk(o.shoes, 0.2));
  // torso
  R(-4 - wd, 7, 8 + wd * 2, tl, o.top); R(2 + wd, 7, 2, tl, dk(o.top)); R(-4 - wd, 7, 1, tl, hi(o.top));
  if (o.tank) { R(-2, 7, 4, 1, o.skin); R(-1, 8, 2, 1, dk(o.skin, 0.1)); }
  if (o.vest) { R(-4 - wd, 7, 2, tl, o.vest); R(2 + wd, 7, 2, tl, dk(o.vest)); }
  // arms that hang (raised ones belong to the sign sprite)
  const sl = o.tank ? o.skin : (o.sleeve || o.top);
  if (!raise.includes('L')) {
    if (o.flex) { R(-8 - wd, 8, 4, 2, sl); R(-9 - wd, 4, 2, 5, o.skin); R(-8 - wd, 7, 2, 1, hi(o.skin)); R(-9 - wd, 3, 2, 2, dk(o.skin, 0.1)); } else { R(-6 - wd, 7, 2, tl - 1, sl); R(-6 - wd, 6 + tl, 2, 2, o.skin); }
  }
  if (!raise.includes('R')) {
    if (o.cup) { R(4 + wd, 7, 2, tl - 3, dk(sl, 0.15)); R(5 + wd, 4 + tl, 2, 2, o.skin); R(6 + wd, tl - 1, 1, 4, '#f0a040'); R(6 + wd, tl + 3, 1, 1, '#d8e4ec'); } else { R(4 + wd, 7, 2, tl - 1, dk(sl, 0.15)); R(4 + wd, 6 + tl, 2, 2, dk(o.skin, 0.1)); }
  }
  // head
  R(-1, 6, 2, 1, dk(o.skin, 0.25)); R(-3, 0, 6, 6, o.skin); R(2, 1, 1, 5, dk(o.skin, 0.14));
  if (o.shades) { R(-3, 2, 6, 1, '#16121e'); R(-2, 2, 1, 1, '#4e5f86'); } else { R(-2, 2, 1, 1, '#241a28'); R(1, 2, 1, 1, '#241a28'); }
  R(-1, 4, 2, 1, dk(o.skin, 0.38));
  const hc = o.hairC;
  switch (o.hair) {
    case 'short': R(-3, -1, 6, 2, hc); R(-3, 1, 1, 1, hc); R(2, 1, 1, 1, dk(hc, 0.1)); break;
    case 'roots': R(-3, -2, 6, 1, o.rootC); R(-4, -1, 8, 1, o.rootC); R(-4, 0, 8, 1, mix(o.rootC, hc, 0.5)); R(-5, 0, 1, 8, hc); R(-4, 1, 1, 7, hc); R(3, 0, 2, 8, dk(hc, 0.12)); R(-3, 1, 1, 1, hc); R(2, 1, 1, 1, hc); break;
    case 'mop': R(-5, -3, 10, 4, hc); R(-4, -4, 8, 1, hc); R(-5, 1, 2, 5, hc); R(3, 1, 2, 5, dk(hc, 0.1)); R(-3, 1, 6, 2, hc); R(-4, -2, 2, 1, hi(hc, 0.25)); R(-2, 5, 4, 1, dk(hc, 0.1)); break;
    case 'bun': R(-3, -1, 6, 2, hc); R(-1, -3, 3, 2, hc); R(-3, 1, 1, 3, hc); R(2, 1, 1, 3, dk(hc, 0.1)); break;
    case 'cap': R(-3, -2, 6, 3, o.capC); R(-2, -2, 2, 1, hi(o.capC, 0.25)); R(-4, 1, 8, 1, dk(o.capC, 0.25)); R(-3, 2, 1, 1, hc); R(2, 2, 1, 1, hc); break;
    case 'fringe': R(-3, 1, 1, 3, hc); R(2, 1, 1, 3, hc); R(-2, 0, 4, 1, hi(o.skin, 0.25)); break;
    case 'hood': R(-4, -1, 8, 2, hc); R(-4, 0, 1, 7, hc); R(3, 0, 1, 7, dk(hc, 0.15)); break;
    default: break;
  }
  if (o.band) R(-3, 0, 6, 1, o.band);
  if (o.beard) { R(-3, 4, 6, 2, o.beard); R(-2, 6, 4, 1, o.beard); }
  if (o.longBeard) { R(-3, 3, 6, 3, o.longBeard); R(-1, 4, 2, 1, dk(o.longBeard, 0.4)); R(-3, 6, 6, 2, o.longBeard); R(-2, 8, 4, 2, dk(o.longBeard, 0.08)); R(-1, 10, 2, 1, dk(o.longBeard, 0.15)); }
  if (o.shield) { q.fillStyle = 'rgba(190,240,255,0.45)'; q.fillRect(ox - 4, oy, 8, 6); R(-4, 0, 8, 1, '#d8f6ff'); }
  outline(q, W, H, o.outline || OUT);
  ctx.drawImage(c, cx - ox, fy - (oy + h - 1));
  return { top: fy - h + 1, shoulderL: [cx - 5 - wd, fy - h + 8], shoulderR: [cx + 4 + wd, fy - h + 8] };
}

// Tiny side-view car (13 x 7, nose to the right), top-left at (x, y).
function car(S, x, y, body, kind = 'sedan') {
  const { F } = S; const dk = (c, k = 0.3) => mix(c, DUSK, k);
  const glass = '#2a3550'; const sky = '#4a5a7a';
  F(x, y + 3, 13, 3, body); F(x, y + 3, 13, 1, mix(body, '#fff6dc', 0.25)); F(x, y + 5, 13, 1, dk(body, 0.35));
  if (kind === 'van') { F(x + 1, y, 10, 3, body); F(x + 2, y + 1, 8, 2, glass); F(x + 2, y + 1, 3, 1, sky); F(x + 6, y + 1, 1, 2, body); F(x + 1, y, 10, 1, mix(body, '#fff6dc', 0.2)); } else if (kind === 'pickup') {
    F(x + 6, y, 5, 3, body); F(x + 7, y + 1, 3, 2, glass); F(x + 7, y + 1, 2, 1, sky); F(x, y + 2, 6, 1, dk(body, 0.2)); F(x + 6, y, 5, 1, mix(body, '#fff6dc', 0.2));
  } else { F(x + 3, y, 7, 1, body); F(x + 2, y + 1, 9, 2, body); F(x + 3, y + 1, 7, 2, glass); F(x + 3, y + 1, 3, 1, sky); F(x + 7, y + 1, 1, 2, body); }
  F(x + 1, y + 6, 3, 1, '#14101c'); F(x + 9, y + 6, 3, 1, '#14101c'); F(x + 2, y + 5, 1, 1, '#3a3a4a'); F(x + 10, y + 5, 1, 1, '#3a3a4a');
  return { head: [x + 12, y + 3], tail: [x, y + 3] };
}

// ------------------------------------------------------------------------------------ THE LOT (x 640..723)
function lot(S) {
  const { F, P, L, g, dk, hash, env } = S; const s = S.layout.slot('lot'); const x0 = s.x; const x1 = s.x + s.w;
  const lean = (c, a = 0.12) => S.lean(c, 682, a);
  const AS = P.R.asphalt.map((c) => lean(c)); const ME = P.R.metal.map((c) => lean(c, 0.18));
  const BACK = 89; const FT = 87; const FB = 103; // lot surface from BACK; chain-link fence FT..FB
  const GATE = [667, 694]; // the fence stands open here: the drive-thru lane, seen between the two groups
  const TN = { x: 667, x1: 713, peak: 71, eave: 77, foot: 99 }; const TC = 690;
  const name = S.T.fit(S.T.shop('lot').name, TN.x1 - TN.x - 2); const nameX = Math.round(TC + 0.5 - pixelTextWidth(name) / 2);
  const ink = inkColumns(name, nameX); const textRows = [TN.eave + 2, TN.eave + 6];
  const tube = '#d4f2ff';
  // the rally: two groups either side of the open gate. Back-row signs first: their poles pass behind the front row.
  const SIGNS = [
    { lines: TEXT.roots, x: 652, y: 24, mx: 2, my: 1, board: '#e2a0b6', ink: '#5e2050', who: 1, amp: 1, per: 12, ph: 0 },
    { lines: TEXT.haircut, x: 689, y: 27, mx: 2, board: '#c79e70', ink: '#2a1a16', who: 3, amp: 1, per: 6, ph: 2, corner: true },
    { lines: TEXT.gyms, x: 643, y: 59, mx: 2, board: '#e6cf62', ink: '#a8222e', who: 0, amp: 2, per: 4, ph: 1 },
    { lines: TEXT.liberty, x: 663, y: 44, mx: 1, board: '#eee4cc', ink: '#221c38', inks: [0, 0, 0, '#b0202c'], who: 2, amp: 1, per: 12, ph: 0 }, // bobs with the sign behind it, so neither hides the other
    { lines: TEXT.brunch, x: 697, y: 50, mx: 2, board: '#a6cbe0', ink: '#1c3e5a', who: 4, amp: 1, per: 6, ph: 4 }
  ];
  const CROWD = [
    { x: 650, fy: 111, h: 24, skin: '#d29a74', top: '#4b5a7c', tank: true, wide: true, legs: '#2c2c44', shorts: true, shoes: '#e4dccc', hair: 'short', hairC: '#2e2026', band: '#c23a3a', raise: 'R', flex: true },
    { x: 661, fy: 110, h: 23, skin: '#f0c4a2', top: '#b85a80', legs: '#3a4a72', shoes: '#e8e0d0', hair: 'roots', hairC: '#e6c66e', rootC: '#3e2418', raise: 'R' },
    { x: 701, fy: 112, h: 26, skin: '#e0a684', top: '#3a466e', legs: '#857552', shoes: '#3a2a22', hair: 'cap', hairC: '#5e4030', capC: '#b8363c', shades: true, beard: '#6a4a32', raise: 'L' },
    { x: 711, fy: 110, h: 24, skin: '#8f5c3e', top: '#6a6a80', legs: '#33405e', shoes: '#d8d0c0', hair: 'mop', hairC: '#2a1c1c', raise: 'R' },
    { x: 720, fy: 111, h: 23, skin: '#b67a52', top: '#d6ae4c', legs: '#d6ae4c', robe: true, shoes: '#c86a5a', hair: 'bun', hairC: '#2e1e1a', shades: true, raise: 'L', cup: true }
  ];
  const WORKER = { x: 689, fy: 96 }; // stands behind the car being swabbed
  const holders = [];
  return {
    build() {
      // lot surface: wet asphalt, a painted lane, a dark far curb
      for (let y = BACK; y < FB; y += 1) {
        const k = (y - BACK) / (FB - BACK);
        for (let x = x0; x < x1; x += 1) {
          const n = hash(x >> 1, y, 7); const v = 1 + k * 1.2 + (n - 0.5) * 0.7 + S.K.bayer4(x, y) - 0.5;
          F(x, y, 1, 1, AS[Math.max(0, Math.min(4, Math.round(v)))]);
        }
      }
      F(x0, BACK, s.w, 1, AS[0]); F(x0, BACK + 1, s.w, 1, dk(AS[2], 0.1));
      for (let x = x0 + 2; x < x1; x += 7) F(x, 100, 4, 1, mix(AS[2], '#cdbba0', 0.35)); // lane dashes
      F(650, 101, 9, 1, dk(AS[1], 0.3)); F(702, 101, 6, 1, dk(AS[1], 0.3)); // oil stains
      // the test tent: back wall, table, bin, a car being swabbed, legs, canopy and valance
      F(TN.x + 1, TN.eave + 1, TN.x1 - TN.x - 2, TN.foot - TN.eave - 1, lean('#56646f'));
      F(TN.x + 1, TN.eave + 8, TN.x1 - TN.x - 2, 2, lean('#46525e'));
      for (let x = TN.x + 4; x < TN.x1 - 3; x += 6) F(x, TN.eave + 9, 1, TN.foot - TN.eave - 10, lean('#4e5b66')); // seams
      F(704, 93, 5, 6, '#c8a030'); F(704, 93, 5, 1, '#e8c858'); F(706, 95, 1, 2, '#2a2030'); // biohazard bin
      F(698, 90, 6, 1, '#c8ccc8'); F(698, 91, 6, 1, '#8a9296'); F(699, 92, 1, 7, ME[2]); F(702, 92, 1, 7, ME[2]); F(699, 88, 2, 2, '#dfe4e2'); F(701, 89, 2, 1, lean('#6fc0b8')); // kit table
      figure(g, WORKER.x, WORKER.fy, { h: 13, skin: '#c89878', top: '#a8b4bc', legs: '#96a2aa', shoes: '#6a90b8', hair: 'hood', hairC: '#b8c4ca', shield: true, raise: 'R' });
      car(S, 682, 92, lean('#5d8090'), 'sedan'); // being swabbed
      car(S, 668, 92, lean('#8a4c50'), 'van'); // next
      car(S, 641, 92, lean('#b0a07c'), 'pickup'); // the queue runs on past the lamp
      F(TN.x + 1, TN.eave, 1, TN.foot - TN.eave, ME[4]); F(TN.x1 - 2, TN.eave, 1, TN.foot - TN.eave, ME[3]);
      F(TN.x, TN.foot, 3, 1, ME[2]); F(TN.x1 - 3, TN.foot, 3, 1, ME[2]);
      const cw = '#c8d2d6'; const cs = '#98a6b0'; const cl = '#e2eae8';
      for (let y = TN.peak; y <= TN.eave; y += 1) {
        const k = (y - TN.peak) / (TN.eave - TN.peak); const a = Math.round(TC - 4 - k * (TC - 4 - TN.x)); const b = Math.round(TC + 4 + k * (TN.x1 - 1 - TC - 4));
        F(a, y, b - a + 1, 1, k < 0.3 ? cl : cw); F(TC + 2, y, b - TC - 1, 1, k < 0.3 ? cw : cs); // lamp side lit, east face shaded
        F(a, y, 1, 1, cs); F(b, y, 1, 1, dk(cs, 0.2));
      }
      F(TC - 4, TN.peak - 1, 9, 1, cs); F(TC, TN.peak - 2, 1, 1, ME[3]);
      for (const fx of [680, 700]) for (let y = TN.peak + 2; y <= TN.eave; y += 1) F(fx + Math.round((fx < TC ? -1 : 1) * (y - TN.peak) * 0.7), y, 1, 1, cs); // folds
      F(TN.x, TN.eave + 1, TN.x1 - TN.x, 7, lean(P.R.teal[3], 0.05)); F(TN.x, TN.eave + 1, TN.x1 - TN.x, 1, lean(P.R.teal[4], 0.05));
      F(TN.x, TN.eave + 7, TN.x1 - TN.x, 1, lean(P.R.teal[2], 0.05));
      for (let x = TN.x; x < TN.x1; x += 3) F(x, TN.eave + 8, 2, 1, lean(P.R.teal[2], 0.05)); // pinked hem
      // cones along the lane, behind the fence
      for (const cx of [646, 658, 714, 721]) { F(cx + 1, 99, 1, 1, '#f08a3a'); F(cx, 100, 3, 1, '#e8e2d6'); F(cx, 101, 3, 1, '#d8662a'); F(cx - 1, 102, 5, 1, '#5a2a24'); }
      // chain-link fence: rails, posts, a see-through mesh; open at the gate
      const fence = (xa, xb) => {
        g.save(); g.globalAlpha = 0.4;
        for (let y = FT + 2; y < FB; y += 1) for (let x = xa; x < xb; x += 1) if ((x + y) % 5 === 0 || (x - y + 1000) % 5 === 0) F(x, y, 1, 1, ME[3]);
        g.restore();
        F(xa, FT, xb - xa, 1, ME[4]); F(xa, FT + 1, xb - xa, 1, ME[2]); F(xa, FB - 1, xb - xa, 1, ME[2]);
      };
      fence(x0, GATE[0]); fence(GATE[1] + 2, x1);
      for (const px of [641, 655, GATE[0], GATE[1], 708, 719]) { F(px, FT - 1, 2, FB - FT + 1, ME[3]); F(px + 1, FT, 1, FB - FT, ME[1]); F(px - 1, FT - 2, 4, 1, ME[4]); }
      // the apron outside the fence: broken asphalt, gravel, weeds
      for (let y = FB; y < H0; y += 1) for (let x = x0; x < x1; x += 1) {
        const n = hash(x, y, 11); const v = 1.4 + (n - 0.5) * 1.1 + (y - FB) * 0.06 + (S.K.bayer4(x, y) - 0.5) * 0.8;
        F(x, y, 1, 1, AS[Math.max(0, Math.min(4, Math.round(v)))]);
      }
      for (let x = x0; x < x1; x += 1) if (hash(x, 3, 19) < 0.35 && (x < GATE[0] || x > GATE[1] + 1)) F(x, FB - 1 - Math.round(hash(x, 4, 19) * 2), 1, 2 + Math.round(hash(x, 5, 19)), x % 3 ? '#2f4a36' : '#3d5e40'); // weeds
      for (const [cx, cy, w] of [[650, 106, 6], [677, 108, 9], [712, 105, 5]]) F(cx, cy, w, 1, AS[0]); // cracks
      // the protesters (their raised arms and signs are the sprite)
      for (let i = 0; i < CROWD.length; i += 1) holders[i] = figure(g, CROWD[i].x, CROWD[i].fy, CROWD[i]);
      S.lights.push({ x: TC, y: 88, rx: 24, ry: 13, a: 0.22, mul: 0.5, color: tube, x0: TN.x - 2, x1: TN.x1 + 2, y0: TN.eave + 8 });
    },
    lit() {
      // lettering on the valance: lit from inside the tent
      pixelText(g, name, nameX, TN.eave + 2, '#e6fff6');
      L.haloText(env.glow, name, nameX, TN.eave + 2, P.NEON.mint, 1, 0.28, 2);
      // the fluorescent tube under the canopy, its light, the lights of the cars
      F(TC - 9, TN.eave + 10, 18, 1, '#f4ffff'); F(TC - 10, TN.eave + 9, 20, 1, lean('#6a7a86'));
      const tf = S.fl('tube', 69);
      L.bar(tf, TC - 9, TN.eave + 10, 18, 1, tube, 0.55, 3);
      L.cone(tf, TC, TN.eave + 11, 90, 120, 16, tube, 0.3, { hold: 0.2 });
      for (const [x, y, c] of [[694, 95, '#ffe2a8'], [680, 95, '#ffe2a8'], [682, 95, '#ff4d5a'], [668, 95, '#ff4d5a'], [653, 95, '#ffe2a8']]) { F(x, y, 1, 1, c); L.glow(env.glow, x, y, 3, c, 0.3); }
    },
    life() {
      const lampK = (sx) => Math.max(0, 1 - Math.abs(sx - 649) / 80);
      const signs = SIGNS.map((q) => {
        const sz = boardSize(q.lines, q.mx, q.my ?? 2); const who = CROWD[q.who]; const hd = holders[q.who];
        const side = who.raise === 'L' ? hd.shoulderL : hd.shoulderR;
        const hx = who.x + (who.raise === 'L' ? -3 : 3); const hy = hd.top - 2; const by = q.y + sz.h;
        // the pole runs from the hand to the board; pick the board end so it never cuts the tent's lettering
        const crosses = (ax, d) => { for (let y = textRows[0]; y <= textRows[1]; y += 1) { if (y < by + d || y > hy + d) continue; const x = Math.round(hx + ((ax - hx) * (y - hy - d)) / (by - hy)); if (ink.has(x)) return true; } return false; };
        let ax = Math.round(q.x + sz.w / 2);
        for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) { const t = ax + d; if (t < q.x + 2 || t > q.x + sz.w - 3) continue; if (![-2, -1, 0, 1, 2].some((dd) => crosses(t, dd))) { ax += d; break; } }
        const boardC = mix(mix(q.board, '#2a2540', 0.16), '#ffe7b0', 0.22 * lampK(q.x + sz.w / 2));
        return { ...q, ...sz, ax, hx, hy, by, side, boardC, inks: q.inks && q.inks.map((c) => c || q.ink), sleeve: who.tank ? who.skin : who.top, skin: who.skin };
      });
      for (const q of signs) { // letter each board once; the frames only stamp it
        const { c, ctx } = makeCanvas(q.w + 2, q.h + 2);
        board(ctx, 1, 1, q.lines, { mx: q.mx, my: q.my ?? 2, board: q.boardC, ink: q.ink, inks: q.inks, corner: q.corner }); q.img = c;
      }
      const N = 12;
      const fr = frames(N, x0, 22, s.w, 80, (c, k) => {
        const dy = signs.map((q) => Math.round(q.amp * Math.sin((2 * Math.PI * (k + q.ph)) / q.per)));
        signs.forEach((q, i) => { // pole, then the board on top of it
          thick(c, q.hx, q.hy + 3 + dy[i], q.ax, q.by + dy[i], 1, '#6e5034');
          c.drawImage(q.img, q.x - 1, q.y - 1 + dy[i]);
        });
        signs.forEach((q, i) => { // the arm that holds it up
          const hy = q.hy + dy[i];
          thick(c, q.side[0], q.side[1], q.hx, hy + 2, 3, OUT); thick(c, q.side[0], q.side[1], q.hx, hy + 2, 2, q.sleeve);
          c.fillStyle = OUT; c.fillRect(q.hx - 1, hy - 1, 4, 4); c.fillStyle = q.skin; c.fillRect(q.hx, hy, 2, 2);
        });
      });
      env.sprite({ id: 'eastA-rally', frames: fr, x: x0, y: 22, fps: 6, order: 6 });
      // the tester leans over the car being swabbed: the arm and the (long) swab go in, wiggle, come out
      const shx = WORKER.x + 4; const shy = WORKER.fy - 13 + 8; // his right shoulder
      const SX = shx - 15; const SY = shy - 3;
      const sw = frames(4, SX, SY, 17, 9, (c, k) => {
        const reach = [0, 1, 1, -2][k]; const wig = [0, 0, -1, 0][k]; const hx = shx - 3 - reach; const hy = shy + 2 + wig;
        thick(c, shx, shy, hx + 1, hy, 3, OUT); thick(c, shx, shy, hx + 1, hy, 2, '#a8b4bc');
        c.fillStyle = '#6aa8e8'; c.fillRect(hx, hy, 2, 2); // glove
        c.fillStyle = '#f4f0e0'; c.fillRect(hx - 5, hy + 1, 5, 1); c.fillStyle = '#ffffff'; c.fillRect(hx - 6, hy + 1, 1, 1); // the swab
      });
      env.sprite({ id: 'eastA-swab', frames: sw, x: SX, y: SY, fps: 3, seq: [0, 1, 2, 1, 2, 1, 0, 0, 3, 3, 3, 3], order: 4 });
    }
  };
}

// ------------------------------------------------------------------------------------ SOURDOUGH CO. (x 724..785)
function bakery(S) {
  const { F, P, L, g, dk, hash, env } = S; const s = S.layout.slot('bakery'); const x0 = s.x; const x1 = s.x + s.w; const top = s.roof;
  const lean = (c, a = 0.16) => S.lean(c, 755, a);
  const ST = ['#4a3a46', '#6a5658', '#8a7462', '#a68e76', '#c2a888'].map((c) => lean(c)); // warm cream stucco
  const GR = ['#0f221c', '#163426', '#1f4c37', '#2d6649', '#478660'].map((c) => lean(c, 0.08)); // bottle-green joinery
  const GOLD = lean('#b08a3c', 0.1);
  const UP = [731, 748, 765]; const WY = 46; const WW = 12; const WH = 14; // upstairs sashes
  const SHOP = { x: 727, y: 83, w: 46, h: 24 }; const DOOR = { x: 776, y: 84, w: 8 };
  const win = S.P.windowAt(S.t(755));
  const name = S.T.fit(S.T.shop('bakery').name, 56); const nx = Math.round(755 + 0.5 - pixelTextWidth(name) / 2);
  return {
    build() {
      // cornice, stucco, quoins
      F(x0 - 1, top, s.w + 2, 1, ST[4]); F(x0 - 1, top + 1, s.w + 2, 1, ST[3]); F(x0, top + 2, s.w, 2, ST[1]);
      for (let x = x0 + 1; x < x1 - 1; x += 2) F(x, top + 2, 1, 2, ST[3]);
      F(x0, top + 4, s.w, 1, ST[0]);
      F(x0, top + 5, s.w, 61 - top - 5, ST[2]);
      for (let y = top + 5; y < 61; y += 1) for (let x = x0; x < x1; x += 1) { const n = hash(x, y, 31); if (n < 0.08) F(x, y, 1, 1, ST[1]); else if (n > 0.95) F(x, y, 1, 1, ST[3]); }
      for (let y = top + 5; y < 61; y += 4) for (const qx of [x0, x1 - 4]) { F(qx, y, 4, 3, ST[3]); F(qx, y + 3, 4, 1, ST[1]); F(qx + (qx === x0 ? 3 : 0), y, 1, 3, ST[2]); }
      for (const wx of UP) {
        F(wx - 1, WY - 1, WW + 2, WH + 2, ST[0]);
        F(wx - 2, WY - 3, WW + 4, 2, ST[4]); F(wx - 2, WY - 2, WW + 4, 1, ST[3]); F(wx + WW / 2 - 1, WY - 4, 2, 3, ST[4]); // lintel + keystone
        F(wx - 2, WY + WH + 1, WW + 4, 1, ST[4]); F(wx - 2, WY + WH + 2, WW + 4, 1, ST[0]); // sill
      }
      // the third sash is dark: a window AC unit, a cat loafing on top of it against a television's blue
      { const wx = UP[2]; const tv = lean('#24304e'); const CAT = '#120e18';
        F(wx, WY, WW, WH, tv); F(wx + 1, WY + 1, WW - 2, 5, mix(tv, '#5a78b0', 0.25)); F(wx + 2, WY + 2, 3, 1, mix(tv, '#a8c0e8', 0.35));
        F(wx + 5, WY, 1, 8, ST[1]); F(wx, WY + 7, WW, 1, ST[1]);
        F(wx - 1, WY + 9, WW + 2, 6, lean(P.R.metal[3])); F(wx - 1, WY + 9, WW + 2, 1, lean(P.R.metal[4])); F(wx - 1, WY + 14, WW + 2, 1, lean(P.R.metal[1]));
        for (let i = 1; i < WW; i += 2) F(wx + i, WY + 10, 1, 3, lean(P.R.metal[1])); // AC grille
        F(wx + 3, WY + 15, 1, 2, lean(P.R.metal[2])); F(wx + 3, WY + 18, 1, 1, '#8ab4d8'); // a drip
        blob(g, wx + 6, WY + 7, 4, 1, CAT); F(wx + 2, WY + 5, 3, 2, CAT); F(wx + 2, WY + 4, 1, 1, CAT); F(wx + 4, WY + 4, 1, 1, CAT); F(wx + 10, WY + 7, 2, 1, CAT);
        F(wx + 3, WY + 5, 1, 1, '#c8d050'); }
      for (const wx of UP) for (let i = 0; i < WW + 2; i += 3) { const n = hash(wx + i, 5, 61); if (n < 0.6) F(wx - 1 + i, WY + WH + 3, 1, 2 + Math.floor(n * 5), dk(ST[2], 0.22)); } // rain streaks under the sills
      for (let x = x0 + 4; x < x1 - 4; x += 2) if (hash(x, 9, 61) < 0.4) F(x, top + 5, 1, 2 + Math.floor(hash(x, 8, 61) * 4), dk(ST[2], 0.16)); // and under the cornice
      // downpipe on the lot side
      F(x0, top + 4, 2, H0 - top - 4, lean(P.R.metal[2])); F(x0, top + 4, 1, H0 - top - 4, lean(P.R.metal[3]));
      for (let y = top + 9; y < H0; y += 12) F(x0 - 1, y, 4, 1, lean(P.R.metal[1]));
      // fascia board for the sign
      F(x0 + 1, 61, s.w - 2, 12, GR[0]); F(x0 + 1, 61, s.w - 2, 1, GR[3]); F(x0 + 2, 62, s.w - 4, 1, GOLD); F(x0 + 2, 71, s.w - 4, 1, dk(GOLD, 0.35));
      F(x0 + 2, 62, 1, 10, GOLD); F(x1 - 3, 62, 1, 10, dk(GOLD, 0.2)); F(x0 + 1, 72, s.w - 2, 1, GR[0]);
      // striped awning: the slope darkens toward the wall, the valance hangs in scallops
      const Y1 = '#bf8f34'; const Y2 = '#dcd0b2'; const SLOPE = [0.5, 0.36, 0.24, 0.14, 0.06, 0];
      for (let x = x0 + 1; x < x1 - 1; x += 1) {
        const c = lean(Math.floor((x - x0 - 1) / 3) % 2 ? Y2 : Y1, 0.1); const e = (x - x0 - 1) % 6;
        SLOPE.forEach((k, i) => F(x, 73 + i, 1, 1, dk(c, k)));
        F(x, 79, 1, 1, dk(c, 0.38)); F(x, 80, 1, 1, dk(c, 0.16)); F(x, 81, 1, 1, dk(c, 0.22));
        if (e >= 1 && e <= 4) F(x, 82, 1, 1, dk(c, e === 1 || e === 4 ? 0.4 : 0.28));
      }
      F(x0 + 1, 73, s.w - 2, 1, mix(Y1, '#14101c', 0.62));
      // shopfront: bottle-green joinery, one wide display window and a narrow glazed door
      F(x0, 82, s.w, H0 - 82, GR[1]); F(x0, 82, s.w, 2, GR[0]); // under the awning
      for (const px of [x0, x1 - 2]) { F(px, 83, 2, H0 - 83, GR[2]); F(px, 83, 1, H0 - 83, GR[3]); }
      F(SHOP.x - 1, SHOP.y - 1, SHOP.w + 2, SHOP.h + 2, GR[0]);
      F(SHOP.x - 1, SHOP.y + SHOP.h, SHOP.w + 2, 1, GR[4]);
      F(SHOP.x - 1, SHOP.y + SHOP.h + 1, SHOP.w + 2, H0 - SHOP.y - SHOP.h - 1, GR[1]);
      for (const px of [SHOP.x + 1, SHOP.x + 24]) { F(px, SHOP.y + SHOP.h + 2, 21, 3, GR[2]); F(px, SHOP.y + SHOP.h + 2, 21, 1, GR[3]); }
      F(DOOR.x - 2, 83, 2, H0 - 83, GR[2]); F(DOOR.x - 1, 83, 1, H0 - 83, GR[3]);
      F(DOOR.x, DOOR.y - 1, DOOR.w, 1, GR[0]); F(DOOR.x, DOOR.y, DOOR.w, H0 - DOOR.y, GR[2]);
      F(DOOR.x, DOOR.y, 1, H0 - DOOR.y, GR[3]); F(DOOR.x + 2, 100, DOOR.w - 4, 8, GR[1]); F(DOOR.x + 2, 100, DOOR.w - 4, 1, GR[3]);
      F(DOOR.x + DOOR.w - 2, 96, 1, 2, GOLD); F(DOOR.x, 109, DOOR.w, 3, dk(GOLD, 0.3));
      // a hanging loaf on an iron bracket over the corner
      const IR = '#2a2232'; F(x1 - 1, 47, 10, 1, IR); thick(g, x1 - 1, 52, x1 + 4, 47, 1, IR); F(x1 + 1, 48, 1, 2, IR); F(x1 + 7, 48, 1, 2, IR);
      blob(g, x1 + 4, 52, 4, 2, lean('#8a5a2a')); F(x1, 53, 9, 2, lean('#7a4a22')); F(x1 + 1, 50, 7, 1, lean('#b07a3a'));
      for (const dx of [1, 4, 7]) F(x1 + dx, 51, 1, 1, lean('#e0b070'));
      S.lights.push({ x: 755, y: 67, rx: 42, ry: 17, a: 0.3, color: P.NEON.yellow, y0: 50 });
      S.lights.push({ x: 750, y: 96, rx: 30, ry: 16, a: 0.2, color: win, y0: 82 });
    },
    lit() {
      // upstairs: proofing baskets on wire racks, warm light
      for (const wx of UP.slice(0, 2)) {
        L.litWindow(g, env.glow, wx, WY, WW, WH, mix(win, DUSK, 0.12), { halo: 0.16, bleed: 3, falloff: 0.5 });
        const RK = '#3a2a2a';
        for (const sy of [WY + 4, WY + 9, WY + 13]) {
          F(wx, sy, WW, 1, RK);
          for (const bx of [wx + 1, wx + 7]) { F(bx, sy - 2, 4, 2, '#6a4224'); F(bx, sy - 2, 4, 1, '#9a6a3a'); F(bx + 1, sy - 3, 2, 1, '#f2dcb0'); F(bx, sy - 1, 1, 1, '#4a2e1c'); }
        }
        F(wx + 5, WY, 1, WH, ST[1]); F(wx, WY + 6, WW, 1, ST[1]); // sash bars
      }
      // the sign: yellow neon on the green board
      L.neonText(g, S.fl('neon', 64), name, nx, 64, P.NEON.yellow);
      L.bar(env.glow, x0 + 1, 61, s.w - 2, 12, P.NEON.yellow, 0.1, 4);
      // display window: dim warm interior, the card over a bullion stack of banana bread, the jar's stand
      const { x, y, w, h } = SHOP;
      L.litWindow(g, env.glow, x, y, w, h, mix(win, '#3a2a40', 0.42), { halo: 0.1, bleed: 3, falloff: 0.55, flip: true });
      F(x, y + 4, 11, 1, '#3a2620'); for (const lx of [x + 1, x + 6]) { F(lx, y + 1, 4, 3, '#6a4428'); F(lx, y + 1, 4, 1, '#9a6a3c'); } // loaves on a high shelf
      const card = boardSize(TEXT.bread, 1, 1);
      board(g, x + w - card.w, y, TEXT.bread, { mx: 1, my: 1, board: '#25332c', ink: '#e2ddd0', inks: [0, 0, '#f4b49a'], edge: '#6a4a2a' });
      const BAR = '#a8742c'; const BARH = '#f0c060'; const BARL = '#6e4418';
      const ingot = (bx, by) => { F(bx, by, 6, 3, BAR); F(bx + 1, by, 4, 1, BARH); F(bx, by + 2, 6, 1, BARL); F(bx + 5, by + 1, 1, 1, BARL); };
      const px0 = x + w - 31; const pb = y + h - 3;
      for (let i = 0; i < 5; i += 1) ingot(px0 + i * 6, pb);
      for (let i = 0; i < 4; i += 1) ingot(px0 + 3 + i * 6, pb - 3);
      F(px0 + 4, pb - 3, 1, 1, '#fff2c0'); F(px0 + 22, pb, 1, 1, '#fff2c0'); // glints
      L.glow(env.glow, px0 + 15, pb, 12, '#ffd070', 0.16);
      F(x + 1, y + h - 2, 10, 1, '#4a3428'); F(x + 2, y + h - 1, 1, 1, '#3a2820'); F(x + 8, y + h - 1, 1, 1, '#3a2820'); // the jar's stand
      // door glass
      L.litWindow(g, env.glow, DOOR.x + 2, DOOR.y + 2, DOOR.w - 4, 12, mix(win, '#3a2a40', 0.3), { halo: 0.08, bleed: 2 });
    },
    life() {
      // the starter: bubbles climb, the crown swells and spills over the lip, a drip runs down the glass
      const jx = 728; const jy = 93; // jar top-left (body 9 x 12), standing on the window's stand
      // a mason jar; the red rubber band marks where the starter began
      const fr = frames(8, jx - 2, jy - 5, 13, 18, (c, k) => {
        const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
        const lvl = [7, 6, 5, 4, 3, 2, 1, 1][k];
        R(jx, jy - 2, 9, 1, OUT); R(jx - 1, jy, 11, 12, OUT); R(jx, jy + 12, 9, 1, OUT); R(jx, jy - 1, 9, 1, OUT);
        R(jx + 1, jy - 1, 7, 2, '#8a96a2'); R(jx + 1, jy - 1, 7, 1, '#b8c4ce'); R(jx + 2, jy, 1, 1, '#5e6a78'); R(jx + 5, jy, 1, 1, '#5e6a78'); // threaded mouth
        R(jx, jy + 1, 9, 11, '#3e3236'); // empty glass shows the shop behind
        R(jx, jy + lvl, 9, 12 - lvl, '#cdb88a'); R(jx, jy + lvl, 9, 1, '#e8d8ac'); R(jx + 6, jy + lvl + 1, 3, 11 - lvl - 1, '#b4a074');
        for (let b = 0; b < 7; b += 1) { const bx = jx + 1 + ((b * 3) % 7); const by = jy + 11 - ((k + b * 2) % Math.max(1, 11 - lvl)); if (by > jy + lvl) R(bx, by, 1, 1, b % 3 ? '#8e7a56' : '#f2e6c8'); }
        R(jx, jy + 7, 9, 1, '#c0303a'); // the rubber band: "it was HERE this morning"
        R(jx, jy + 1, 1, 11, '#7e8e9c'); R(jx + 8, jy + 1, 1, 11, '#56626e'); R(jx + 1, jy + 2, 1, 6, '#d0dce6'); R(jx, jy + 11, 9, 1, '#56626e'); // glass
        const spill = [0, 0, 0, 0, 0, 1, 2, 3][k];
        if (spill) { // the crown rises out of the mouth and runs down the shoulders
          blob(c, jx + 4, jy - 2, 3 + (spill > 1 ? 1 : 0), spill > 2 ? 2 : 1, '#ecdcb0'); R(jx + 3, jy - 3 - (spill > 2 ? 1 : 0), 3, 1, '#fffaf0');
          R(jx, jy - 1, 1, spill + 1, '#e2d0a4'); R(jx + 8, jy - 1, 1, spill * 2, '#e2d0a4'); R(jx + 8, jy - 1 + spill * 2, 1, 1, '#c8b488');
        }
      });
      env.sprite({ id: 'eastA-starter', frames: fr, x: jx - 2, y: jy - 5, fps: 4, order: 5 });
    }
  };
}

// ------------------------------------------------------------------------------------ DO YOUR OWN RD (x 786..817)
function corner(S) {
  const { F, P, L, g, dk, env } = S; const s = S.layout.slot('streetE'); const x0 = s.x; const x1 = s.x + s.w;
  const lean = (c, a = 0.2) => S.lean(c, 802, a);
  const VX = 802; const VY = 80; // vanishing point of the side street
  const at = (xf, yf, u) => [xf + (VX - xf) * u, yf + (VY - yf) * u];
  // the street name on two short lines (DO YOUR / OWN RD); a short name stays on one
  const parts = (S.T.street('streetE') || TEXT.street.join(' ')).split(' '); const half = Math.ceil(parts.length / 2);
  const lines = parts.length >= 3 ? [parts.slice(0, half).join(' '), parts.slice(half).join(' ')].map((l) => S.T.fit(l, 28)) : [S.T.fit(parts.join(' '), 28)];
  const DOOM = { x: 804, fy: 112 };
  return {
    build() {
      // the side street in one-point perspective: walls that recede, a road wedge; past u 0.5 the rear city shows
      const wall = (xa, xb, topF, colr, winC) => { // a wall plane from front column xa toward xb (u from 0 at xa)
        const sgn = Math.sign(xb - xa);
        for (let x = xa; x !== xb; x += sgn) {
          const u = Math.abs(x - (sgn > 0 ? x0 : x1 - 1)) / 16; const [, yt] = at(0, topF, u); const [, yb] = at(0, 112, u);
          F(x, Math.round(yt), 1, Math.round(yb) - Math.round(yt) + 1, colr);
          F(x, Math.round(yt), 1, 1, mix(colr, '#fff6dc', 0.12));
          if (winC) for (let fy = topF + 10; fy < 100; fy += 12) { const [, wy] = at(0, fy, u); if ((x + fy) % 3 !== 0) F(x, Math.round(wy), 1, 2, winC); }
        }
      };
      wall(x0, x0 + 4, 38, lean(dk('#8a7462', 0.55)), null);
      wall(x0 + 4, x0 + 8, 20, lean('#3a2a3e'), lean('#d8a860'));
      wall(x1 - 1, x1 - 5, 58, lean(dk('#74323a', 0.45)), null);
      wall(x1 - 5, x1 - 9, 38, lean('#2e2a44'), lean('#a8c8d8', 0.1));
      // fire escape zig-zag on the tall left building
      for (const fy of [50, 64, 78]) { const [, a] = at(0, fy, 0.3); F(x0 + 4, Math.round(a), 4, 1, '#14101c'); }
      for (let y = 96; y <= 112; y += 1) { // road wedge with its kerbs
        const u = (112 - y) / (112 - VY); const a = Math.round(x0 + (VX - x0) * u); const b = Math.round(x1 - 1 + (VX - x1 + 1) * u);
        F(a, y, b - a + 1, 1, lean(P.R.asphalt[1 + (y > 104 ? 1 : 0)]));
        F(a, y, 2, 1, lean(P.R.walk[1])); F(b - 1, y, 2, 1, lean(P.R.walk[1]));
        if (y % 4 === 0) F(VX, y, 1, 2, mix(P.R.asphalt[2], '#e8d8a8', 0.3));
      }
      // the street sign, bolted to the bakery's corner
      const bw = Math.max(...lines.map((l) => pixelTextWidth(l))) + 4; const bx = x0 + 1; const by = 59;
      F(x0 - 1, by + 2, 3, 1, '#2a2232'); F(x0 - 1, by + 12, 3, 1, '#2a2232');
      board(g, bx, by, lines, { mx: 2, my: 2, board: lean('#1f6a48', 0.1), ink: '#eef4e6', edge: '#d8dcc8', noText: true });
      F(bx + 1, by + 1, bw - 2, 1, lean('#1f6a48', 0.1));
      doomSayer(S, DOOM.x, DOOM.fy);
    },
    lit() {
      // festoon lights strung across the side street
      const lamps = [];
      for (let x = x0; x < x1; x += 1) {
        const k = (x - x0) / (s.w - 1); const y = Math.round(41 + k * 15 + Math.sin(k * Math.PI) * 4);
        F(x, y, 1, 1, '#2a2030');
        if ((x - x0) % 4 === 2) lamps.push([x, y + 1, ['#ffd27a', '#ff9a6a', '#fff0c0'][((x - x0) >> 2) % 3]]);
      }
      for (const [x, y, c] of lamps) { F(x, y, 1, 2, c); L.glow(env.glow, x, y + 1, 4, c, 0.4, { power: 2.2 }); }
      // a few lit windows down the street catch the eye between the buildings
      for (const [x, y] of [[x0 + 6, 58], [x1 - 7, 66]]) L.glow(env.glow, x, y, 3, '#ffd08a', 0.25);
      board(g, x0 + 1, 59, lines, { mx: 2, my: 2, ink: '#eef4e6', textOnly: true });
      // the sandwich board's lettering, and the punchline taped on underneath
      const bx = DOOM.x - 16; const by = 92;
      S.ctext(g, TEXT.doom[0], DOOM.x + 0.5, by + 2, '#1c1216'); S.ctext(g, TEXT.doom[1], DOOM.x + 0.5, by + 8, '#1c1216');
      F(bx + 1, by + 13, 31, 7, '#d0c4a8'); F(bx + 1, by + 13, 31, 1, '#e0d4bc'); F(bx + 1, by + 19, 31, 1, '#a89880');
      F(bx + 1, by + 13, 3, 2, 'rgba(240,240,220,0.6)'); F(bx + 29, by + 13, 3, 2, 'rgba(240,240,220,0.6)'); // tape
      S.ctext(g, TEXT.doom[2], DOOM.x + 0.5, by + 14, '#a01e26');
    },
    life() {
      const bx = x0 - 4; const by = 79;
      const fr = frames(3, bx - 2, by, 9, 9, (c, k) => {
        const sx = [-1, 0, 1][k]; const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
        R(bx + 1 + sx, by + 2, 4, 1, OUT); R(bx + sx, by + 3, 6, 4, OUT); R(bx + 1 + sx, by + 3, 4, 3, '#d8a838'); R(bx + 1 + sx, by + 3, 1, 3, '#f8dc78');
        R(bx + 2 + sx, by + 1, 2, 1, '#5a4a3a'); R(bx + 2 - sx, by + 6, 2, 1, '#6a5a3a');
      });
      env.sprite({ id: 'eastA-bell', frames: fr, x: bx - 2, y: by, fps: 7, seq: [1, 1, 1, 1, 1, 1, 1, 1, 0, 2, 0, 2, 0, 2, 1, 1], order: 5 });
    }
  };
}

// The street-corner prophet: wild grey hair, a long beard tucked behind a kraft sandwich board, robe, sandals, one
// arm up to ring a bell (the bell is a sprite). Board 33 x 19 with its top at y 92; the lettering goes on after the light.
function doomSayer(S, cx, fy) {
  const { F, g } = S; const SK = '#e0aa86'; const SK2 = '#b88062'; const HR = '#d8d6d0'; const HR2 = '#a8a6a4'; const RB = '#5a3858'; const RB2 = '#422a44';
  const { c, ctx: q } = makeCanvas(40, 40); const ox = 20; const oy = 6; // local origin: top of the head, centre
  const R = (x, y, w, h, col) => { q.fillStyle = col; q.fillRect(ox + x, oy + y, w, h); };
  // robe below the board, sandals
  R(-6, 30, 12, 2, RB); R(2, 30, 4, 2, RB2); R(-5, 32, 4, 1, '#6a4428'); R(1, 32, 4, 1, '#6a4428'); R(-4, 32, 1, 1, SK); R(2, 32, 1, 1, SK);
  // shoulders under the straps
  R(-7, 9, 14, 5, RB); R(3, 9, 4, 5, RB2);
  // head: big and round, shouting at the sky
  R(-4, 0, 8, 8, SK); R(2, 1, 2, 7, SK2); R(-4, 7, 8, 1, SK2);
  R(-3, 2, 3, 1, HR2); R(1, 2, 3, 1, HR2); // bushy brows
  R(-3, 3, 1, 1, '#ffffff'); R(-2, 3, 1, 1, '#1a1220'); R(1, 3, 1, 1, '#ffffff'); R(2, 3, 1, 1, '#1a1220'); // eyes rolled up
  R(-1, 4, 2, 2, SK2); // nose
  // wild hair: a halo of tufts
  for (const [x, y, w, h] of [[-6, -1, 2, 4], [4, -1, 2, 4], [-5, -3, 3, 2], [2, -3, 3, 2], [-2, -4, 4, 2], [-7, 2, 2, 2], [5, 2, 2, 2], [-4, -2, 8, 2]]) R(x, y, w, h, HR);
  R(-1, -1, 2, 1, SK); R(-5, -3, 1, 1, HR2); R(4, -3, 1, 1, HR2);
  // beard over the board, mouth open in it
  R(-4, 6, 8, 3, HR); R(-5, 8, 10, 4, HR); R(-4, 12, 8, 3, HR); R(-3, 15, 6, 2, HR2); R(-1, 17, 2, 1, HR2);
  R(-1, 7, 3, 2, '#3a1a26'); R(2, 9, 2, 4, HR2);
  outline(q, 40, 40, OUT);
  // the sandwich board (front panel) with its straps
  const bx = cx - 16; const by = 92;
  g.drawImage(c, cx - ox, fy - 32 - oy); // head top at fy - 32
  F(bx + 5, by - 4, 1, 4, '#3a2a22'); F(bx + 27, by - 4, 1, 4, '#3a2a22');
  F(bx - 1, by - 1, 35, 21, '#3a2a20'); F(bx, by, 33, 19, '#8a6a48'); F(bx, by, 33, 1, '#a8865c'); F(bx + 32, by, 1, 19, '#6a5034'); F(bx, by + 18, 33, 1, '#6a5034');
  for (let i = 0; i < 6; i += 1) F(bx + 3 + i * 5, by + 2 + (i % 3) * 5, 2, 1, '#7a5c3e'); // cardboard grain
  // the raised arm (the bell in the hand is a sprite)
  thick(g, cx - 7, fy - 22, cx - 19, 80, 3, OUT); thick(g, cx - 7, fy - 22, cx - 19, 80, 2, RB);
  F(cx - 21, 78, 3, 3, OUT); F(cx - 20, 79, 2, 2, SK);
}

// ------------------------------------------------------------------------------------ RAW MILK BAR (x 818..893)
function rawMilk(S) {
  const { F, P, L, g, dk, hash, env } = S; const s = S.layout.slot('rawmilk'); const x0 = s.x; const x1 = s.x + s.w; const top = s.roof;
  const lean = (c, a = 0.2) => S.lean(c, 856, a);
  const RD = ['#36141e', '#521c26', '#6e2630', '#8a3436', '#a64840'].map((c) => lean(c, 0.1)); // barn red
  const WH = ['#4a4452', '#686070', '#8a8088', '#aa9e98', '#c6b8a8'].map((c) => lean(c, 0.1)); // white paint, at night
  const win = S.P.windowAt(S.t(856));
  const name = S.T.fit(S.T.shop('rawmilk').name, 54); const nx = Math.round(856 + 0.5 - pixelTextWidth(name) / 2);
  const SHOP = { x: 845, y: 84, w: 43, h: 22 }; const DOOR = { x: 829, y: 84, w: 12 };
  const COW = { x: 858, y: 40 };
  return {
    build() {
      // parapet + barn-red board and batten
      F(x0 - 1, top - 1, s.w + 1, 1, WH[4]); F(x0 - 1, top, s.w + 1, 2, WH[2]); F(x0, top + 2, s.w, 1, WH[0]);
      F(x0, top + 3, s.w, H0 - top - 3, RD[2]);
      for (let x = x0 + 2; x < x1; x += 5) { F(x, top + 3, 1, H0 - top - 3, RD[3]); F(x + 1, top + 3, 1, H0 - top - 3, RD[1]); }
      for (let y = top + 3; y < H0; y += 1) for (let x = x0; x < x1; x += 1) if (hash(x, y, 41) < 0.05) F(x, y, 1, 1, RD[1]);
      // the cow on the roof: posts, spotlights
      F(COW.x - 8, 50, 2, top - 50, lean(P.R.metal[2])); F(COW.x + 6, 50, 2, top - 50, lean(P.R.metal[2]));
      F(COW.x - 9, 54, 18, 1, lean(P.R.metal[1]));
      for (const sx of [COW.x - 16, COW.x + 14]) { F(sx, top - 4, 3, 3, '#2a2432'); F(sx + (sx < COW.x ? 2 : 0), top - 5, 1, 1, '#4a4458'); F(sx + 1, top - 1, 1, 1, '#2a2432'); }
      // a vent stack
      F(x1 - 9, top - 7, 3, 7, lean(P.R.metal[2])); F(x1 - 10, top - 8, 5, 1, lean(P.R.metal[3]));
      // the sign board
      F(x0 + 9, 61, 58, 12, '#2a1218'); F(x0 + 9, 61, 58, 1, WH[3]); F(x0 + 9, 72, 58, 1, WH[1]); F(x0 + 9, 61, 1, 12, WH[2]); F(x0 + 66, 61, 1, 12, WH[1]);
      F(x0 + 11, 63, 54, 1, '#3e1c24'); F(x0 + 11, 70, 54, 1, '#3e1c24');
      // cow-print awning with a scalloped hem
      for (let x = x0 + 1; x < x1 - 1; x += 1) for (let y = 73; y < 82; y += 1) {
        const e = (x - x0 - 1) % 6; if (y === 81 && (e === 0 || e === 5)) continue;
        const spot = blotch(x, y); let c = spot ? '#262030' : WH[3];
        if (y < 75) c = dk(c, 0.4); else if (y < 77) c = dk(c, 0.18);
        if (e === 5 && y >= 75) c = dk(c, 0.22);
        if (y >= 79) c = dk(c, 0.1);
        F(x, y, 1, 1, c);
      }
      F(x0 + 1, 73, s.w - 2, 1, '#2a1a22');
      // shopfront: white-painted joinery
      F(x0, 82, s.w, H0 - 82, WH[1]); F(x0, 82, s.w, 3, dk(WH[1], 0.35));
      for (const px of [x0 + 9, x1 - 5]) { F(px, 85, 2, H0 - 85, WH[2]); F(px, 85, 1, H0 - 85, WH[3]); }
      F(SHOP.x - 1, SHOP.y - 1, SHOP.w + 2, SHOP.h + 2, dk(WH[0], 0.2));
      F(SHOP.x - 1, SHOP.y + SHOP.h, SHOP.w + 2, 1, WH[4]); F(SHOP.x - 1, SHOP.y + SHOP.h + 1, SHOP.w + 2, 1, WH[0]);
      F(SHOP.x, 108, SHOP.w, 5, RD[2]); F(SHOP.x, 108, SHOP.w, 1, RD[3]);
      for (let bx = SHOP.x + 1; bx < SHOP.x + SHOP.w - 6; bx += 7) { thick(g, bx, 112, bx + 5, 109, 1, WH[2]); thick(g, bx, 109, bx + 5, 112, 1, WH[2]); }
      F(DOOR.x - 1, DOOR.y - 1, DOOR.w + 2, H0 - DOOR.y + 1, dk(WH[0], 0.2)); F(DOOR.x, DOOR.y, DOOR.w, H0 - DOOR.y, WH[2]);
      F(DOOR.x, DOOR.y, 1, H0 - DOOR.y, WH[3]); F(DOOR.x + 2, 99, DOOR.w - 4, 10, WH[1]); F(DOOR.x + 2, 99, DOOR.w - 4, 1, WH[3]);
      thick(g, DOOR.x + 2, 108, DOOR.x + DOOR.w - 3, 100, 1, WH[3]); thick(g, DOOR.x + 2, 100, DOOR.x + DOOR.w - 3, 108, 1, WH[3]); // barn-door brace
      F(DOOR.x + DOOR.w - 3, 96, 1, 2, '#c8a040');
      F(DOOR.x + 5, 81, 3, 3, '#c89a3a'); F(DOOR.x + 5, 81, 3, 1, '#f0d070'); F(DOOR.x + 6, 84, 1, 1, '#6a4a2a'); // cowbell over the door
      // a crate of bottles waiting on the step
      F(SHOP.x + 30, 106, 11, 7, '#2a1a22'); F(SHOP.x + 31, 107, 9, 5, '#b0303a'); F(SHOP.x + 31, 107, 9, 1, '#d04a4a');
      for (let i = 0; i < 4; i += 1) { F(SHOP.x + 31 + i * 2 + 1, 104, 1, 3, '#e8eef0'); F(SHOP.x + 31 + i * 2 + 1, 103, 1, 1, ['#3a7ad0', '#d03a3a', '#d8b040', '#3a7ad0'][i]); }
      S.lights.push({ x: 856, y: 67, rx: 44, ry: 17, a: 0.22, color: '#fff6dc', y0: 50 });
      S.lights.push({ x: 866, y: 95, rx: 30, ry: 16, a: 0.2, color: win, y0: 82 });
    },
    lit() {
      cow(g, COW.x, COW.y);
      L.neonText(g, S.fl('neonBad', 82), name, nx, 64, P.NEON.white, { halo: 0.3, bleed: 2 });
      L.bar(S.fl('neonBad', 82), x0 + 9, 61, 58, 12, '#fff6dc', 0.08, 4);
      // spotlights on the cow
      for (const sx of [COW.x - 15, COW.x + 15]) { F(sx, top - 5, 1, 1, '#fff2c8'); L.cone(env.glow, sx, top - 5, sx < COW.x ? -60 : -120, 40, 26, '#ffe0a8', 0.22, { hold: 0.15 }); }
      // window: warm interior, two shelves of glass bottles, the card
      const { x, y, w, h } = SHOP;
      L.litWindow(g, env.glow, x, y, w, h, mix(win, '#3a2a40', 0.4), { halo: 0.1, bleed: 3, falloff: 0.5, flip: true });
      F(x, y + 8, w, 1, '#4a3a3a'); F(x, y + h - 1, w, 1, '#4a3a3a');
      const bottle = (bx, by, cap) => { F(bx, by - 5, 3, 5, '#c8c2b4'); F(bx + 2, by - 5, 1, 5, '#9a96a0'); F(bx + 1, by - 6, 1, 1, '#c8c2b4'); F(bx + 1, by - 7, 1, 1, cap); F(bx, by - 4, 1, 2, '#ece6d8'); };
      for (let i = 0; i < 8; i += 1) bottle(x + 2 + i * 5, y + 8, ['#3a7ad0', '#d03a3a', '#d8b040'][i % 3]);
      F(x + 2, y + 12, 6, 9, '#c8c2b4'); F(x + 6, y + 12, 2, 9, '#9a96a0'); F(x + 3, y + 10, 3, 2, '#c8c2b4'); F(x + 3, y + 9, 3, 1, '#b83a3a'); F(x + 8, y + 13, 1, 4, '#9a96a0'); F(x + 3, y + 14, 1, 5, '#ece6d8'); // a jug
      L.glow(env.glow, x + 20, y + 5, 14, '#fff6dc', 0.08);
      const card = boardSize(TEXT.milk, 1, 1);
      board(g, x + w - card.w - 1, y + h - card.h, TEXT.milk, { mx: 1, my: 1, board: '#5e1c24', ink: '#efe0c6', inks: [0, '#ffcf72'], edge: '#26121a' });
      L.litWindow(g, env.glow, DOOR.x + 2, DOOR.y + 2, DOOR.w - 4, 11, mix(win, '#3a2a40', 0.3), { halo: 0.08, bleed: 2 });
      F(DOOR.x + 2, DOOR.y + 7, DOOR.w - 4, 1, WH[2]);
    },
    life() {
      // the cow winks: frame 0 shows the painted eye, frame 1 lids it in the (lit) fur colour above it
      const ex = COW.x + 3; const ey = COW.y - 4;
      const fur = [0, 1, 2].map((i) => S.sample(ex + i, ey - 1));
      const fr = frames(2, ex - 1, ey - 1, 5, 5, (c, k) => {
        if (k === 0) return;
        fur.forEach((col, i) => { c.fillStyle = col; c.fillRect(ex + i, ey, 1, 3); });
        c.fillStyle = '#1a1424'; c.fillRect(ex, ey + 1, 3, 1); c.fillRect(ex - 1, ey, 1, 1); c.fillRect(ex + 3, ey, 1, 1);
      });
      const seq = new Array(30).fill(0); seq[20] = 1; seq[21] = 1; seq[22] = 1;
      env.sprite({ id: 'eastA-wink', frames: fr, x: ex - 1, y: ey - 1, fps: 6, seq, order: 5 });
    }
  };
}

// Black blotches of the cow-print awning (stable, irregular).
function blotch(x, y) {
  const cx = Math.floor(x / 9); const cy = Math.floor(y / 6);
  for (let i = -1; i <= 1; i += 1) {
    for (let j = -1; j <= 1; j += 1) {
      const qx = (cx + i) * 9 + 4 + Math.floor(blotchHash(cx + i, cy + j, 1) * 5) - 2; const qy = (cy + j) * 6 + 3 + Math.floor(blotchHash(cx + i, cy + j, 2) * 3) - 1;
      if (blotchHash(cx + i, cy + j, 3) < 0.45) continue;
      const rx = 2 + blotchHash(cx + i, cy + j, 4) * 2; const ry = 1.2 + blotchHash(cx + i, cy + j, 5);
      if (((x - qx) / rx) ** 2 + ((y - qy) / ry) ** 2 < 1) return true;
    }
  }
  return false;
}
function blotchHash(x, y, s) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

// The mascot: a smiling cow head, centre (cx, cy), about 28 x 26 px with the bell.
function cow(ctx, cx, cy) {
  const { c, ctx: q } = makeCanvas(36, 34); const ox = 18; const oy = 15;
  const R = (x, y, w, h, col) => { q.fillStyle = col; q.fillRect(ox + x, oy + y, w, h); };
  const W = '#f4ecde'; const WS = '#cfc4b8'; const BK = '#1e1826'; const PK = '#e89aa6'; const PD = '#b8606e'; const HN = '#e8d8b0';
  R(-8, -13, 2, 3, HN); R(-9, -15, 2, 2, HN); R(6, -13, 2, 3, HN); R(7, -15, 2, 2, HN); // horns
  blob(q, ox - 12, oy - 6, 4, 2, W); blob(q, ox + 12, oy - 6, 4, 2, WS); R(-14, -6, 4, 1, PK); R(10, -6, 4, 1, PD); // ears
  blob(q, ox, oy - 3, 9, 9, W); R(5, -10, 3, 14, WS); // head
  blob(q, ox - 4, oy - 6, 4, 3, BK); blob(q, ox + 6, oy - 10, 3, 2, BK); R(-9, 0, 2, 3, BK); // patches
  blob(q, ox, oy + 7, 10, 5, PK); R(-9, 9, 19, 2, PD); R(-6, 3, 12, 1, mix(PK, '#ffffff', 0.35)); // muzzle
  blob(q, ox - 4, oy + 6, 1, 1, PD); blob(q, ox + 4, oy + 6, 1, 1, PD); R(-5, 6, 2, 1, '#6a2a3a'); R(4, 6, 2, 1, '#6a2a3a'); // nostrils
  R(-6, 8, 1, 1, '#4a1a2a'); R(6, 8, 1, 1, '#4a1a2a'); R(-5, 9, 11, 1, '#4a1a2a'); R(-4, 10, 9, 1, '#4a1a2a'); R(-2, 11, 5, 1, '#4a1a2a'); // a big open grin
  R(-3, 9, 7, 1, '#fff4ea'); R(-1, 10, 3, 1, '#e0707e'); // teeth, tongue
  R(-6, -4, 3, 3, '#ffffff'); R(-5, -3, 2, 2, BK); R(-5, -3, 1, 1, '#ffffff'); // eye (the other one winks: sprite)
  R(3, -4, 3, 3, '#ffffff'); R(4, -3, 2, 2, BK); R(4, -3, 1, 1, '#ffffff');
  R(-6, 12, 13, 2, '#b8303a'); R(-2, 14, 5, 3, '#d8a838'); R(-1, 14, 1, 3, '#f8dc78'); R(0, 17, 1, 1, '#6a4a2a'); // collar + bell
  outline(q, 36, 34, OUT);
  ctx.drawImage(c, cx - ox, cy - oy);
}

// ------------------------------------------------------------------------------------ ELK & CO. (x 894..971)
function elk(S) {
  const { F, P, L, g, dk, hash, env } = S; const s = S.layout.slot('elk'); const x0 = s.x; const x1 = s.x + s.w; const top = s.roof;
  const lean = (c, a = 0.2) => S.lean(c, 933, a);
  const WD = ['#22141c', '#36202a', '#4e2e2e', '#6a4232', '#86583a', '#a8784c'].map((c) => lean(c, 0.12)); // stained logs
  const BONE = ['#8a7f78', '#b8aa98', '#dccfb4'];
  const win = S.P.windowAt(S.t(933));
  const name = S.T.fit(S.T.shop('elk').name, 46); const nx = Math.round(933 + 0.5 - pixelTextWidth(name) / 2);
  const UPW = [[925, 14], [950, 14]]; const WY = 42; const WH = 15; // lit upstairs windows
  const SHOP = { x: 903, y: 85, w: 41, h: 20 }; const DOOR = { x: 949, y: 84, w: 14 };
  const AX = 933; const RIDGE = 28; // gable apex
  const roofY = (x) => Math.round(top + 1 - (top + 1 - RIDGE) * (1 - Math.abs(x - AX) / (s.w / 2 + 1)));
  const logs = (y0, y1, xa, xb) => {
    for (let y = y0; y < y1; y += 1) {
      const r = (y - y0) % 4; const li = Math.floor((y - y0) / 4);
      F(xa, y, xb - xa, 1, r === 0 ? WD[4] : r === 3 ? WD[1] : WD[3]);
      if (r === 1 || r === 2) for (let x = xa; x < xb; x += 1) { const n = hash(x >> 2, li, 51); if (n < 0.12) F(x, y, 1, 1, WD[2]); }
      if (r === 2 && hash(li, xa, 53) < 0.5) F(xa + 5 + Math.floor(hash(li, 7, 53) * (xb - xa - 10)), y, 1, 1, WD[1]); // knot
    }
  };
  const logEnds = (x, y0, y1) => { for (let y = y0; y < y1; y += 4) { F(x, y, 3, 4, WD[1]); F(x, y + 1, 3, 2, lean('#a07850')); F(x + 1, y + 1, 1, 2, lean('#c89a68')); } };
  return {
    build() {
      // the gable: boards under a heavy barge board, crossed logs at the apex
      for (let x = x0; x < x1; x += 1) {
        const ry = roofY(x); F(x, ry + 2, 1, top + 3 - ry - 2, (x - x0) % 4 === 0 ? WD[2] : WD[3]);
        F(x, ry, 1, 1, WD[4]); F(x, ry + 1, 1, 1, WD[1]); F(x, ry + 2, 1, 1, WD[0]);
      }
      thick(g, AX - 5, RIDGE - 3, AX + 3, RIDGE + 3, 2, WD[2]); thick(g, AX + 5, RIDGE - 3, AX - 3, RIDGE + 3, 2, WD[3]);
      F(AX - 3, RIDGE + 5, 7, 4, WD[0]); for (let i = 0; i < 4; i += 1) F(AX - 3 + i * 2, RIDGE + 5 + (i & 1), 1, 3, WD[2]); // louvre
      F(x1 - 16, 26, 3, roofY(x1 - 15) - 26, lean(P.R.metal[2])); F(x1 - 16, 26, 1, roofY(x1 - 15) - 26, lean(P.R.metal[3])); F(x1 - 17, 25, 5, 1, lean(P.R.metal[1])); F(x1 - 16, 24, 3, 1, lean(P.R.metal[2])); // stovepipe + cap
      F(x0, top + 3, s.w, 1, WD[0]);
      logs(top + 4, 61, x0, x1); logEnds(x0, top + 4, 61); logEnds(x1 - 3, top + 4, 61);
      // the big trophy mount, left of the windows
      elkHead(g, 910, 47, { size: 'big', plaque: true });
      for (const [wx, ww] of UPW) { F(wx - 2, WY - 2, ww + 4, WH + 4, WD[0]); F(wx - 2, WY - 2, ww + 4, 1, WD[4]); F(wx - 3, WY + WH + 1, ww + 6, 2, WD[4]); F(wx - 3, WY + WH + 2, ww + 6, 1, WD[1]); }
      // sign board with antler ornaments
      F(x0 + 2, 61, s.w - 4, 12, WD[0]); F(x0 + 2, 61, s.w - 4, 1, WD[3]); F(x0 + 2, 72, s.w - 4, 1, WD[1]);
      for (const [ax, dir] of [[x0 + 8, -1], [x1 - 9, 1]]) antlers(g, ax, 69, dir, BONE);
      // shingled porch roof on log posts
      for (let y = 73; y < 81; y += 1) for (let x = x0; x < x1; x += 1) {
        const r = (y - 73) % 2; const off = ((y - 73) >> 1) % 2 ? 2 : 0; const e = (x + off) % 4;
        F(x, y, 1, 1, e === 3 ? WD[0] : r === 0 ? WD[3] : WD[2]);
      }
      F(x0, 73, s.w, 1, WD[0]); F(x0, 81, s.w, 1, WD[4]); F(x0, 82, s.w, 1, WD[1]);
      logs(83, H0, x0, x1);
      F(x0, 83, s.w, 2, dk(WD[2], 0.5));
      // ground floor: window, door, river-stone base
      F(SHOP.x - 2, SHOP.y - 2, SHOP.w + 4, SHOP.h + 4, WD[0]); F(SHOP.x - 2, SHOP.y - 2, SHOP.w + 4, 1, WD[4]);
      for (let y = SHOP.y + SHOP.h + 2; y < H0; y += 1) for (let x = SHOP.x - 2; x < SHOP.x + SHOP.w + 2; x += 1) F(x, y, 1, 1, '#2a2430');
      for (let i = 0; i < 14; i += 1) { const sx = SHOP.x - 1 + i * 3 + (i % 2); const sy = SHOP.y + SHOP.h + 3 + (i % 3 === 0 ? 0 : 2); const c = ['#6e6672', '#5a5462', '#7e7682'][i % 3]; F(sx, sy, 3, 2, lean(c, 0.1)); F(sx, sy, 2, 1, lean(mix(c, '#fff6dc', 0.25), 0.1)); }
      F(DOOR.x - 1, DOOR.y - 1, DOOR.w + 2, H0 - DOOR.y + 1, WD[0]);
      for (let x = DOOR.x; x < DOOR.x + DOOR.w; x += 1) F(x, DOOR.y, 1, H0 - DOOR.y, (x - DOOR.x) % 3 === 2 ? WD[1] : (x - DOOR.x) % 3 === 0 ? WD[4] : WD[3]);
      for (const hy of [DOOR.y + 4, H0 - 7]) F(DOOR.x, hy, 7, 2, '#2a2430');
      F(DOOR.x + DOOR.w - 4, 97, 2, 3, BONE[1]); F(DOOR.x + DOOR.w - 5, 96, 1, 1, BONE[1]); // antler-tine handle
      for (const px of [x0, x1 - 3]) { F(px, 81, 3, H0 - 81, WD[3]); F(px, 81, 1, H0 - 81, WD[5]); F(px + 2, 81, 1, H0 - 81, WD[1]); }
      F(x1 - 7, 84, 3, 4, '#2a2430'); // porch lantern housing
      S.lights.push({ x: 933, y: 67, rx: 44, ry: 17, a: 0.3, color: P.NEON.amber, y0: 50 });
      S.lights.push({ x: 923, y: 95, rx: 30, ry: 16, a: 0.2, color: win, y0: 84 });
      S.lights.push({ x: x1 - 6, y: 86, rx: 16, ry: 14, a: 0.4, color: '#ffc070', y0: 82 });
    },
    lit() {
      // upstairs: the windows are full of elk
      for (const [wx, ww] of UPW) {
        L.litWindow(g, env.glow, wx, WY, ww, WH, mix(win, DUSK, 0.1), { halo: 0.16, bleed: 3, falloff: 0.5 });
        elkPeek(g, wx + (ww >> 1) + (wx === UPW[0][0] ? 2 : -2), WY + WH, wx === UPW[0][0] ? -1 : 1);
      }
      L.neonText(g, S.fl('neon', 64), name, nx, 64, P.NEON.amber);
      L.bar(env.glow, x0 + 2, 61, s.w - 4, 12, P.NEON.amber, 0.1, 4);
      // shop window: a bow on pegs, mounted heads, the card
      const { x, y, w, h } = SHOP;
      L.litWindow(g, env.glow, x, y, w, h, mix(win, '#3a2430', 0.45), { halo: 0.1, bleed: 3, falloff: 0.55, flip: true });
      for (let i = 0; i <= 16; i += 1) { const bx = x + 3 + Math.round(Math.sin((i / 16) * Math.PI) * 3) + (i < 2 || i > 14 ? -1 : 0); F(bx, y + 1 + i, 1, 1, i === 8 ? '#2a1a16' : '#6a3e24'); } // a recurve bow on pegs
      F(x + 2, y + 1, 1, 17, '#cfc6b4'); F(x + 5, y + 8, 2, 2, '#3a2418');
      elkHead(g, x + 16, y + 8, { size: 'small' });
      F(x + 11, y + 15, 10, 3, '#4a5a34'); F(x + 11, y + 15, 10, 1, '#6a7a44'); F(x + 13, y + 16, 2, 1, '#3a4428'); F(x + 17, y + 16, 2, 1, '#7a6a40'); // folded camo
      F(x, y + h - 1, w, 1, '#2a1a1a');
      const card = boardSize(TEXT.elk, 1, 1);
      board(g, x + w - card.w - 1, y + 1, TEXT.elk, { mx: 1, my: 1, board: '#34201a', ink: '#e6d8bc', inks: [0, '#f0a040', 0], edge: '#1a100c' });
      // lantern
      F(x1 - 6, 85, 1, 2, '#ffe0a0'); L.glow(env.glow, x1 - 6, 86, 8, '#ffb866', 0.4); L.glow(env.glow, x1 - 6, 86, 3, '#fff2c8', 0.5);
      L.litWindow(g, env.glow, DOOR.x + 4, DOOR.y + 7, 6, 5, mix(win, '#3a2430', 0.3), { halo: 0.06, bleed: 2 });
    },
    life() {}
  };
}

// A mounted elk head (front view). size 'big' ~ 24 x 24 with the antlers; 'small' ~ 12 x 11.
function elkHead(ctx, cx, cy, o) {
  const big = o.size === 'big'; const sil = o.silhouette;
  const { c, ctx: q } = makeCanvas(32, 30); const ox = 16; const oy = big ? 14 : 18;
  const R = (x, y, w, h, col) => { q.fillStyle = col; q.fillRect(ox + x, oy + y, w, h); };
  const FUR = sil ? '#2a1a1e' : '#7a4c2e'; const FUR2 = sil ? '#22161a' : '#5a3622'; const MANE = sil ? '#1e1216' : '#3e2418';
  const BN = sil ? '#2a1a1e' : '#d8caa8'; const BN2 = sil ? '#22161a' : '#a8987a';
  if (big) {
    if (o.plaque) { blob(q, ox, oy + 6, 7, 6, '#3a2018'); R(-6, 4, 13, 4, '#4e2c1e'); R(-5, 5, 11, 1, '#6a4028'); }
    // antlers: two beams sweeping up and out, with tines
    const beam = (s) => { const pts = [[2, -2], [4, -4], [6, -6], [8, -8], [9, -10], [10, -12]]; for (const [ax, ay] of pts) R(s * ax - (s < 0 ? 1 : 0), ay, 1, 2, s < 0 ? BN : BN2);
      for (const [tx, ty, l] of [[4, -4, 3], [7, -7, 3], [9, -10, 2]]) for (let i = 1; i <= l; i += 1) R(s * (tx - i + 1) - (s < 0 ? 1 : 0), ty - i, 1, 1, BN); };
    beam(-1); beam(1);
    R(-3, -3, 6, 1, MANE); R(-4, -2, 8, 4, FUR); R(-3, 2, 6, 4, FUR); R(-2, 6, 4, 3, FUR2); R(1, -2, 3, 8, FUR2);
    R(-5, -2, 2, 2, FUR2); R(4, -2, 2, 2, FUR2); // ears
    R(-2, 0, 1, 1, '#120c10'); R(2, 0, 1, 1, '#120c10'); R(-1, 8, 3, 1, '#1a1014'); R(-2, 7, 4, 1, sil ? FUR2 : '#9a6a44');
    R(-4, 3, 8, 3, MANE); R(-3, 4, 6, 3, FUR);
  } else {
    for (const s of [-1, 1]) { for (const [ax, ay] of [[2, -3], [3, -4], [4, -5], [5, -6]]) R(s * ax - (s < 0 ? 1 : 0), ay, 1, 1, BN); R(s * 3 - (s < 0 ? 1 : 0), -6, 1, 1, BN2); R(s * 5 - (s < 0 ? 1 : 0), -7, 1, 1, BN2); }
    R(-2, -2, 4, 3, FUR); R(-1, 1, 3, 3, FUR); R(1, -2, 1, 5, FUR2); R(-3, -2, 1, 1, FUR2); R(2, -2, 1, 1, FUR2);
    if (!sil) { R(-1, -1, 1, 1, '#120c10'); R(1, -1, 1, 1, '#120c10'); R(0, 3, 1, 1, '#1a1014'); }
    R(-2, 4, 4, 2, MANE);
  }
  if (!sil) outline(q, 32, 30, OUT);
  ctx.drawImage(c, cx - ox, cy - oy);
}

// An elk looking out of a lit window, in profile (a dark silhouette against the warm glass). (cx, by) = bottom
// centre, dir -1 = snout to the left.
function elkPeek(ctx, cx, by, dir) {
  const put = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(dir < 0 ? cx + x : cx - x - w + 1, by + y, w, h); };
  const beam = [[0, -7], [1, -8], [2, -9], [3, -10], [4, -11], [5, -12], [5, -13], [6, -14]];
  const tines = [[0, -9], [-1, -10], [2, -11], [2, -12], [4, -13], [4, -14], [6, -15]];
  for (const [x, y] of [...beam, ...tines]) put(x - 2, y + 1, 1, 1, '#3a262a'); // the far antler, a step lighter
  const C = '#22141a'; const R = (x, y, w, h) => put(x, y, w, h, C);
  R(-1, -3, 5, 3); R(-1, -4, 4, 1); // neck from the sill
  R(-6, -6, 8, 3); R(-7, -5, 1, 2); R(-5, -3, 3, 1); // head, long snout, jaw
  R(1, -7, 2, 1); // ear
  for (const [x, y] of [...beam, ...tines]) R(x, y, 1, 1);
  R(0, -8, 1, 1); R(1, -9, 1, 1); // thick at the burr
  put(-4, -5, 1, 1, 'rgba(255,220,160,0.65)'); // an eye catches the light
}

// Antler ornament for the sign board: a single shed antler, dir -1 points left.
function antlers(ctx, x, y, dir, BONE) {
  const R = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(dir > 0 ? x + dx : x - dx - w + 1, y + dy, w, h); };
  for (let i = 0; i < 6; i += 1) R(i, -Math.round(i * 0.8), 1, 2, BONE[1]);
  R(1, -3, 1, 2, BONE[2]); R(3, -5, 1, 2, BONE[2]); R(5, -7, 1, 2, BONE[2]);
  R(0, 1, 2, 1, BONE[0]);
}

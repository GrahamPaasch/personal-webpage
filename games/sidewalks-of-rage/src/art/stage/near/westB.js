// Storefront-row section "westB": slots mask factcheck streetW tp cinema (art x 314..640).
// Owner: one artist, this file only.
//   paintWestB(ctx, env)   near row   f 1.0   canvas 1280 x 180 (the framework clips each half at the seam)
//
//   MASK DEPOT      x 314  giant pleated mask on the roof; mannequin in 3 masks + goggles + face shield
//   FACT CHECK 24H  x 386  MISSING CONTEXT stamp + imprint; upstairs the video call in shirt, tie and boxers
//   PEER REVIEW LN  x 462  cross street: an empty boarded-up building with small flames in a few windows
//   T.P. EMPORIUM   x 494  toilet-roll awning, tower of rolls; on its roof the TV crew above their chyron
//   THE BIG SCREEN  x 562  closed Art Deco cinema: chase-light marquee, big-cat-in-a-mullet one-sheet
//
// Animated objects (budget 8): flicker groups neon / neonBad (the 24H) / fire / tube (office light) and
// sprites westB-tieguy, westB-flames, westB-tower, westB-chase (quality 'high' only).
// Shop names, upstairs names and the street name come from env.T; the gag lettering below is art-owned
// (DOUBLE-MASK MON, TRUE-ISH, LIMIT 1 ROLL, TIGER DOC 9 and WENT REMOTE are also in stageText.js).
import { pixelText, pixelTextWidth } from '../../pixel.js';

export const SLOT_IDS = ['mask', 'factcheck', 'streetW', 'tp', 'cinema'];

const TEXT = {
  maskCard: ['DOUBLE-', 'MASK MON'],
  stamp: ['MISSING', 'CONTEXT'],
  factCard: 'TRUE-ISH',
  chyron: ['FIERY BUT MOSTLY', 'PEACEFUL PROTESTS'],
  tpCard: ['LIMIT', '1 ROLL'],
  marquee: ['TIGER DOC 9', 'NOW STREAMING ONLY'],
  tigerSheet: ['TIGER', 'DOC 9'],
  remoteSheet: ['WENT', 'REMOTE'],
  fallback: { street: 'PEER REVIEW LN', factUp: 'TRACK & TRACE', cinemaUp: 'HOME GYM' }
};

// ------------------------------------------------------------------------------------ kit
function makeKit(ctx, env) {
  const { P, L, K } = env;
  const INK = P.INK;
  let cur = ''; // fillStyle cache: parsing a colour string per rect is the main cost of this painter
  const R = (x, y, c, w = 1, h = 1) => { if (c !== cur) { ctx.fillStyle = c; cur = c; } ctx.fillRect(x, y, w, h); };
  const inval = () => { cur = ''; };
  const memo = new Map(); // OKLab mixes are not free: cache them (most repeat)
  const mx = (a, b, t) => { const key = `${a}${b}${Math.round(t * 100)}`; let v = memo.get(key); if (!v) { v = P.mix(a, b, Math.round(t * 100) / 100); memo.set(key, v); } return v; };
  const dk = (c, k) => mx(c, INK, k);
  const lt = (c, k, l = '#ffffff') => mx(c, l, k);
  const T = (s, x, y, c, sc = 1) => { pixelText(ctx, s, x, y, c, sc); cur = ''; };
  const tw = (s, sc = 1) => pixelTextWidth(s, sc);
  // ordered dither of colour b over a rect, amount(i, j) in 0..1 (or a number)
  const dith = (x, y, w, h, b, amount) => {
    const f = typeof amount === 'function' ? amount : () => amount;
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) if (K.bayer4(x + i, y + j) < f(i, j)) R(x + i, y + j, b);
  };
  // bevelled box: fill + light top/left + dark bottom/right
  const box = (x, y, w, h, fill, hi, lo) => {
    R(x, y, fill, w, h);
    if (hi) { R(x, y, hi, w, 1); R(x, y, hi, 1, h); }
    if (lo) { R(x, y + h - 1, lo, w, 1); R(x + w - 1, y, lo, 1, h); }
  };
  // spans: [[y, x0, x1], ...] filled with colour
  const spans = (list, c) => { for (const [y, a, b] of list) R(a, y, c, b - a + 1, 1); };
  // per-pixel work goes through an ImageData buffer, composited once with drawImage
  const rgbCache = new Map();
  const rgbOf = (hex) => { let v = rgbCache.get(hex); if (!v) { v = P.hex2rgb(hex); rgbCache.set(hex, v); } return v; };
  const buf = (bx, by, bw, bh) => {
    const { c, ctx: g } = K.makeCanvas(bw, bh); const img = g.createImageData(bw, bh); const d = img.data;
    return {
      set(x, y, hex, a = 255) { const i = x - bx; const j = y - by; if (i < 0 || j < 0 || i >= bw || j >= bh) return; const o = (j * bw + i) * 4; const [r, gg, b] = rgbOf(hex); d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = a; },
      flush() { g.putImageData(img, 0, 0); ctx.drawImage(c, bx, by); }
    };
  };
  // n animation frames side by side on one canvas (life.js takes { canvas, fw, fh } strips)
  const strip = (n, fw, fh, draw) => {
    const { c, ctx: g } = K.makeCanvas(n * fw, fh);
    for (let f = 0; f < n; f += 1) { g.save(); g.beginPath(); g.rect(f * fw, 0, fw, fh); g.clip(); g.translate(f * fw, 0); draw(g, f); g.restore(); }
    return { canvas: c, fw, fh };
  };
  return { ctx, env, P, L, K, R, mx, dk, lt, T, tw, dith, box, spans, buf, strip, inval, INK, hash: K.hash2 };
}

// ------------------------------------------------------------------------------------ MASK DEPOT
// One storey of clinical white tile. Hook: a giant pleated surgical mask on the roof, strapped to two
// poles by its ear loops and floodlit from the parapet. Window: a mannequin in three masks, goggles and
// a face shield in front of a pegboard wall of masks; card "DOUBLE-MASK MON".
function paintMask(k, s, fl) {
  const { R, P, L, K, env, dk, lt, T, tw, box, hash } = k;
  const x0 = s.x; const w = s.w; const x1 = x0 + w; // 314..386
  const t = env.t(x0 + w / 2); const key = P.keyAt(t);
  const st = P.R.stone.map((c) => P.lean(c, t, 0.3));
  const met = P.R.metal.map((c) => P.lean(c, t, 0.25));
  const neon = P.NEON.blue; const neonCore = lt(neon, 0.6);

  // ---- rooftop: AC unit, poles, the giant mask
  box(378, 52, 8, 8, met[2], lt(met[3], 0.2, key), met[1]); // AC unit
  for (let y = 54; y < 59; y += 2) R(379, y, met[1], 6, 1);
  R(378, 51, lt(met[3], 0.35, key), 8, 1);
  for (const px0 of [334, 375]) { // poles
    R(px0, 39, met[1], 2, 21); R(px0, 39, met[3], 1, 21); R(px0 - 1, 38, met[2], 4, 1); R(px0 - 1, 37, lt(met[3], 0.3, key), 4, 1);
  }
  // the mask: per-column extents bulge at the centre like a worn mask; pleats follow the bulge
  const mL = 340; const mR = 370; const mC = 355; const half = 15;
  const col = (x) => { const u = (x - mC) / half; const b = Math.round(2.2 * (1 - u * u)); return [43 - b, 53 + b]; };
  const body = '#6a98c0'; const bodyHi = '#93bedb'; const bodyLo = '#47719c'; const bind = '#c9dbe6'; const bindLo = '#8fa8bb';
  for (let x = mL; x <= mR; x += 1) {
    const [a, b] = col(x); const hgt = b - a;
    for (let y = a; y <= b; y += 1) {
      const f = (y - a) / hgt; const lit = Math.round(8 * 0.35 * Math.max(0, (y - a - hgt * 0.35) / hgt)) / 8; // floodlit from below (quantised)
      let c = body;
      if (y === a || y === b) c = bind;
      else if (x === mL || x === mR) c = bindLo;
      else if (Math.abs(f - 0.3) < 0.04 || Math.abs(f - 0.52) < 0.04 || Math.abs(f - 0.74) < 0.04) c = bodyLo;
      else if (Math.abs(f - 0.24) < 0.04 || Math.abs(f - 0.46) < 0.04 || Math.abs(f - 0.68) < 0.04) c = bodyHi;
      R(x, y, lit > 0.02 && c !== bind ? lt(c, lit, '#e8f4ff') : c);
    }
  }
  for (let x = mC - 3; x <= mC + 3; x += 1) R(x, col(x)[0], '#e6f0f6'); // nose wire
  R(mL, 44, bind, 1, 9); R(mR, 44, bind, 1, 9); // side binding
  // ear loops round the poles
  for (const [sx, dir, pole] of [[mL - 1, -1, 336], [mR + 1, 1, 374]]) {
    for (let x = sx; x !== pole + dir; x += dir) { R(x, 44, bind); R(x, 52, bindLo); }
    R(pole, 45, bindLo); R(pole, 51, bindLo);
  }
  // truss under the mask + two spotlights aiming up at it
  R(345, 57, met[2], 21, 1);
  for (let x = 345; x < 366; x += 4) { R(x, 58, met[1]); R(x + 1, 59, met[1]); }
  for (const sx of [344, 365]) {
    R(sx, 58, met[1], 3, 2); R(sx, 57, lt(P.LIGHT.lampCool, 0.2), 3, 1);
    L.cone(env.glow, sx + 1, 57, 270, 34, 20, P.LIGHT.lampCool, 0.22, { hold: 0.1 });
  }
  L.glow(env.glow, mC, 50, 18, '#bfe0ff', 0.12, { squash: 0.6 });
  R(373, 54, met[1], 1, 6); R(372, 53, met[1], 2, 1); // power cable

  // ---- parapet + sign
  R(x0, 60, dk(st[1], 0.2), w, 53); // facade base
  R(x0, 60, lt(st[4], 0.35, key), w, 1); R(x0, 61, st[2], w, 1);
  R(x0, 62, st[1], w, 11);
  const bx = x0 + 3; const bw = w - 6; // sign board 317..382
  box(bx, 62, bw, 9, '#161c38', met[4], met[1]);
  R(bx + 1, 63, '#1b2244', bw - 2, 3);
  R(bx, 71, dk(st[1], 0.4), bw, 1); // board shadow on the fascia
  const name = env.T.fit(env.T.shop('mask').name, w - 10);
  const nx = Math.round(x0 + (w - tw(name)) / 2);
  L.neonText(k.ctx, fl.neon, name, nx, 64, neon); k.inval();
  // little mask icons either side of the name
  for (const ix of [bx + 4, bx + bw - 11]) {
    R(ix + 1, 64, neonCore, 5, 1); R(ix + 1, 68, neonCore, 5, 1); R(ix, 65, neonCore, 1, 3); R(ix + 6, 65, neonCore, 1, 3);
    R(ix + 2, 66, dk(neon, 0.2), 3, 1); L.bar(fl.neon, ix, 64, 7, 5, neon, 0.3, 2);
  }

  // ---- awning: blue + white stripes, scalloped valance
  const stripes = [['#b4c4d6', '#a0b0c4', '#8a9ab0', '#74849c', '#5c6a82'], ['#4e7cae', '#43709f', '#3a6290', '#30527c', '#263f62']];
  for (let i = 0; i < w - 2; i += 1) {
    const x = x0 + 1 + i; const sc = stripes[(i >> 2) & 1]; const q = i & 3;
    R(x, 73, dk(sc[3], 0.4)); // tucked under the sign
    for (let y = 74; y < 79; y += 1) R(x, y, sc[Math.min(4, (y - 74) >> 1) + (q === 3 ? 1 : 0)]); // slope: lit at the top, a fold at each seam
    R(x, 79, lt(sc[0], 0.25)); // front edge piping
    R(x, 80, sc[2]); if (q > 0 && q < 3) R(x, 81, sc[3]); if (q === 0 || q === 3) R(x, 81, dk(sc[4], 0.2)); if (q === 1 || q === 2) R(x, 82, dk(sc[4], 0.25)); // scallops
  }
  R(x0 + 1, 74, '#3a4660', 1, 7); R(x1 - 2, 74, '#2a3248', 1, 7); // side flaps
  for (let x = x0 + 2; x < x1 - 2; x += 1) if (K.bayer4(x, 74) < 0.3) R(x, 74, k.mx(stripes[((x - x0 - 1) >> 2) & 1][0], P.NEON.blue, 0.35)); // blue sign light on the top edge
  L.shade(k.ctx, x0, 83, w, 7, '#14101c', 0.45, 0, 'down');

  // ---- piers + bulkhead: white tile
  const tileLit = lt(st[3], 0.15, key);
  const tile = (x, y, ww, hh) => {
    const tb = k.buf(x, y, ww, hh);
    for (let j = 0; j < hh; j += 1) for (let i = 0; i < ww; i += 1) {
      const gx = (x + i) % 3 === 0; const gy = (y + j) % 3 === 0;
      tb.set(x + i, y + j, gx || gy ? st[2] : hash(x + i, y + j, 7) < 0.12 ? tileLit : st[3]);
    }
    tb.flush();
  };
  tile(x0, 81, 4, 32); tile(x1 - 4, 81, 4, 32);
  R(x0 + 3, 81, dk(st[2], 0.3), 1, 32); R(x1 - 4, 81, lt(st[3], 0.1, key), 1, 32);
  tile(318, 108, 51, 5); R(317, 107, lt(st[4], 0.3, key), 53, 1);
  R(x1 - 4, 92, '#d8e4ea', 3, 5); R(x1 - 4, 92, '#f4fbff', 3, 1); R(x1 - 3, 90, '#8a96a4', 1, 2); R(x1 - 4, 90, '#8a96a4', 2, 1); R(x1 - 4, 94, '#7fd0e8', 3, 1); // sanitizer pump on the pier

  // ---- display window: pegboard wall of masks, the mannequin, the card
  const gx0 = 318; const gx1 = 368; const gy0 = 83; const gy1 = 107;
  box(gx0, gy0, gx1 - gx0 + 1, gy1 - gy0, met[2], met[3], met[1]);
  const wall = P.mix(P.windowAt(t), '#24304a', 0.7);
  for (let y = gy0 + 1; y < gy1 - 1; y += 1) R(gx0 + 1, y, k.mx(wall, '#151a2e', (y - gy0) / 30), gx1 - gx0 - 1, 1);
  for (let y = gy0 + 3; y < gy1 - 2; y += 2) for (let x = gx0 + 2; x < gx1 - 1; x += 2) R(x, y, dk(wall, 0.22)); // pegboard holes
  R(gx0 + 1, gy0 + 1, lt(wall, 0.35, P.windowAt(t)), gx1 - gx0 - 1, 1); // ceiling tube spill
  const maskCols = [['#7fb0d8', '#5d8cb6'], ['#d8e0e6', '#a9b4be'], ['#2a2a36', '#1a1a24'], ['#d98aa8', '#b26a88'], ['#7c6aa8', '#5a4c84'], ['#8fc9a8', '#6aa286'], ['#e0b860', '#b08a40']];
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const qx = gx0 + 3 + c * 6; const qy = gy0 + 3 + r * 6; const [m0, m1] = maskCols[(c * 3 + r * 5) % maskCols.length];
      const a = 0.35; // seen through the glass
      R(qx + 1, qy, k.mx(m0, wall, a), 3, 1); R(qx, qy + 1, k.mx(m0, wall, a), 5, 1); R(qx + 1, qy + 2, k.mx(m1, wall, a), 3, 1);
      R(qx - 1, qy + 1, k.mx('#c8d0d8', wall, 0.55)); R(qx + 5, qy + 1, k.mx('#c8d0d8', wall, 0.55)); // ear loops
      R(qx + 2, qy - 1, dk(wall, 0.45)); // hook
    }
  }
  // the card, taped inside the glass (upper right)
  const card = TEXT.maskCard; const cw = 33; const cxx = gx1 - cw - 1; const cy = gy0 + 2;
  R(cxx, cy, '#b4aa8e', cw, 13); R(cxx, cy, '#b4404a', cw, 1); R(cxx, cy + 12, '#8c836c', cw, 1); R(cxx + cw - 1, cy, '#9a9078', 1, 13);
  card.forEach((l, i) => T(l, cxx + Math.round((cw - tw(l)) / 2), cy + 2 + i * 6, i === 1 ? '#8e2430' : '#22223e'));
  R(cxx + 2, cy - 1, 'rgba(200,196,176,0.6)', 4, 2); R(cxx + cw - 6, cy - 1, 'rgba(200,196,176,0.6)', 4, 2); // tape
  // mannequin (bust on a stand): goggles, three masks, a face shield
  const mx = 322; const skin = '#c0b2a2'; const skinLo = '#958879'; const cloth = '#55607a';
  R(mx + 5, 103, met[3], 1, 3); R(mx + 2, 105, met[2], 7, 1); // stand
  k.spans([[97, mx + 3, mx + 7], [98, mx + 1, mx + 9], [99, mx, mx + 10], [100, mx, mx + 10], [101, mx, mx + 10], [102, mx + 1, mx + 9]], cloth);
  R(mx + 1, 99, lt(cloth, 0.2), 3, 1); R(mx + 4, 96, skinLo, 3, 1);
  k.spans([[85, mx + 3, mx + 7], [86, mx + 2, mx + 8], [87, mx + 1, mx + 9], [88, mx + 1, mx + 9], [89, mx + 1, mx + 9], [90, mx + 1, mx + 9], [91, mx + 1, mx + 9], [92, mx + 2, mx + 8], [93, mx + 2, mx + 8], [94, mx + 3, mx + 7], [95, mx + 4, mx + 6]], skin);
  R(mx + 1, 87, skinLo, 1, 5); // shading on the far cheek
  R(mx + 1, 88, '#1b1b26', 9, 1); R(mx + 2, 87, '#2a2a3a', 3, 1); R(mx + 6, 87, '#2a2a3a', 3, 1); // goggles: strap + frames
  R(mx + 2, 88, '#8ff0e8', 3, 1); R(mx + 6, 88, '#8ff0e8', 3, 1); R(mx + 2, 89, '#2a2a3a', 3, 1); R(mx + 6, 89, '#2a2a3a', 3, 1);
  R(mx + 1, 90, '#20202a', 9, 5); // black cloth mask (innermost: shows at the chin)
  R(mx + 1, 90, '#dfe6ea', 9, 4); // white N95 (middle)
  R(mx + 2, 90, '#7fb0d8', 7, 3); R(mx + 2, 91, '#5d8cb6', 7, 1); // blue surgical (outer)
  R(mx, 90, '#dfe6ea'); R(mx + 10, 90, '#dfe6ea'); R(mx, 92, '#9fb4c4'); R(mx + 10, 92, '#9fb4c4'); R(mx, 94, '#555566'); R(mx + 10, 94, '#555566'); // three sets of loops
  const shield = P.mix('#bff6f0', wall, 0.25);
  R(mx, 84, '#3a3f58', 11, 1); R(mx - 1, 85, shield, 1, 11); R(mx + 11, 85, shield, 1, 11); R(mx - 1, 96, shield, 13, 1); // headband + visor rim
  R(mx + 8, 85, 'rgba(230,255,252,0.55)', 1, 2); R(mx + 9, 87, 'rgba(230,255,252,0.4)'); R(mx + 3, 93, 'rgba(230,255,252,0.25)', 2, 1); // glint
  // glass: sheen + calm it down
  L.shade(k.ctx, gx0 + 1, gy0 + 1, gx1 - gx0 - 1, gy1 - gy0 - 2, '#101828', 0.12, 0.42, 'down');
  for (let i = 0; i < 8; i += 1) { R(gx0 + 16 + i, gy1 - 3 - i, 'rgba(200,230,255,0.08)'); R(gx0 + 19 + i, gy1 - 3 - i, 'rgba(200,230,255,0.06)'); }
  L.litWindow(k.ctx, env.glow, gx0 + 1, gy0 + 1, gx1 - gx0 - 1, 2, P.windowAt(t), { a: 0.25, halo: 0.12, bleed: 3 });

  // ---- door (recessed, glass)
  const dx = 371;
  R(dx - 1, 83, dk(st[1], 0.35), 11, 30); // recess
  box(dx, 84, 9, 29, met[2], met[3], met[1]);
  R(dx + 2, 86, P.mix(wall, '#151a2e', 0.55), 5, 21);
  R(dx + 2, 86, lt(wall, 0.1), 5, 1);
  R(dx + 1, 97, met[4], 7, 1); // push bar
  R(dx + 3, 89, '#d8c890', 3, 4); R(dx + 3, 89, '#a83a44', 3, 1); // hours sticker
}

// ------------------------------------------------------------------------------------ FACT CHECK 24H
// Two storeys of red-violet brick with a stone cornice. Ground floor: a fluorescent-lit office behind a
// steel canopy, a giant rubber stamp on the counter and its framed imprint "MISSING CONTEXT". Upstairs: the
// classic video call: shirt and tie on top, striped boxers and bunny slippers below, laptop propped on
// books, ring light; he keeps adjusting his tie (sprite). Next window: TRACK & TRACE in gold leaf.
function brickWall(k, x, y, w, h, ramp, seed) {
  const { R, hash } = k; // ramp: [mortar, dark, base, light]
  R(x, y, ramp[0], w, h);
  for (let row = 0, yy = y; yy < y + h; row += 1, yy += 3) {
    const off = (row & 1) ? 3 : 0;
    for (let bx = x - off; bx < x + w; bx += 6) {
      const a = Math.max(x, bx); const b = Math.min(x + w, bx + 5);
      if (b <= a) continue;
      const v = hash(bx, row, seed); const c = v < 0.16 ? ramp[1] : v > 0.86 ? ramp[3] : ramp[2];
      R(a, yy, c, b - a, Math.min(2, y + h - yy));
      if (v > 0.5 && v < 0.62) R(a, yy, ramp[3], 1, 1); // worn corner catching light
    }
  }
}

function drawTieGuy(g, f) { // 11 x 17 (one spare row on top), facing right toward his laptop
  const P = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y + 1, w, h); };
  const hair = '#3a2a2a'; const skin = '#e6b190'; const skinLo = '#bf8c6e'; const shirt = '#f0f4f8'; const shirtLo = '#b4c0cc'; const sleeve = '#c8d2dc';
  const tie = '#d8323e'; const tieLo = '#94202c'; const lit = '#d4ecff';
  const up = f === 2 ? -1 : 0; // chin up while he pulls the knot
  P(3, 0 + up, hair, 4, 1); P(2, 1 + up, hair, 2, 2); P(4, 1 + up, skin, 4, 3); P(3, 3 + up, skin); P(3, 2 + up, skinLo); // head
  P(6, 2 + up, '#2a1c20'); P(7, 1 + up, lit, 1, 3); // eye, laptop light on the face
  P(2, 4, shirt, 6, 5); P(2, 5, shirtLo, 1, 4); P(7, 4, lit, 1, 5); // shirt, lit from the laptop side
  const dn = f === 1 ? 1 : 0;
  P(5, 4 + dn, tie); P(5, 5 + dn, tie, 1, 3 - dn); P(5, 8, tieLo); P(4, 4, '#ffffff'); P(6, 4, '#ffffff'); // knot, tie, collar points
  P(1, 5, sleeve, 1, 3); P(1, 8, skin); // hanging arm
  const hy = f === 1 ? 5 : f === 2 ? 3 : 4; // raised arm: elbow out, hand on the knot
  P(8, 5, sleeve, 1, 2); P(7, hy + 1, sleeve, 1, Math.max(1, 6 - hy - 1)); P(6, hy, skin); P(6, hy + (f === 2 ? 1 : 0), skin);
  for (let x = 2; x < 8; x += 1) P(x, 9, x % 2 ? '#2f5fae' : '#f4f6fa', 1, 3); // striped boxers
  P(2, 9, '#d8dde6', 6, 1); // waistband
  P(3, 12, skin, 1, 2); P(6, 12, skin, 1, 2); P(3, 13, skinLo); P(6, 13, skinLo); // bare legs
  P(2, 15, '#f2a4c6', 3, 1); P(6, 15, '#f2a4c6', 3, 1); P(3, 14, '#fff2f8'); P(4, 14, '#f2a4c6'); P(7, 14, '#fff2f8'); P(8, 14, '#f2a4c6'); // bunny slippers
  P(4, 13, '#fff2f8'); P(8, 13, '#fff2f8'); P(4, 15, '#3a2030'); P(8, 15, '#3a2030'); // ears, eyes
}

function paintFactCheck(k, s, fl) {
  const { R, P, L, env, dk, lt, T, tw, box, hash } = k;
  const x0 = s.x; const w = s.w; const x1 = x0 + w; const top = s.roof; // 386..462, 36
  const t = env.t(x0 + w / 2); const key = P.keyAt(t); const win = P.windowAt(t);
  const br = [P.lean('#2e1a2a', t, 0.15), P.lean('#45233a', t, 0.15), P.lean('#55293f', t, 0.15), P.lean('#6c3448', t, 0.15)];
  const sto = P.R.stone.map((c) => P.lean(c, t, 0.25));
  const met = P.R.metal.map((c) => P.lean(c, t, 0.25));
  const neon = P.NEON.green; const neonCore = lt(neon, 0.55);

  // ---- walls
  brickWall(k, x0, top + 5, w, 113 - top - 5, br, 41);
  L.shade(k.ctx, x0, top + 5, w, 20, '#0c0a18', 0.35, 0, 'down'); // under the cornice
  R(x0, top, lt(sto[4], 0.45, key), w, 1); R(x0, top + 1, sto[3], w, 2); R(x0, top + 3, sto[2], w, 1); // cornice
  for (let x = x0 + 1; x < x1 - 1; x += 3) { R(x, top + 4, sto[3], 2, 1); R(x, top + 5, dk(sto[1], 0.3), 2, 1); } // dentils
  R(x0, top + 6, dk(br[0], 0.4), w, 1);
  R(x0, top, lt(sto[5], 0.3, key), 1, 24); // west edge stands against the sky above the mask depot
  for (let y = top + 6; y < 113; y += 4) { R(x1 - 5, y, y % 8 ? sto[3] : sto[2], 5, 3); R(x1 - 5, y + 3, dk(sto[1], 0.2), 5, 1); } // corner quoins
  R(x1 - 1, top + 6, dk(sto[1], 0.3), 1, 113 - top - 6);
  // downpipe on the west edge
  R(x0 + 1, top + 5, met[1], 3, 3); R(x0 + 1, top + 5, met[3], 3, 1); R(x0 + 2, top + 8, met[2], 2, 105 - top); R(x0 + 2, top + 8, met[3], 1, 105 - top);
  for (let y = top + 14; y < 110; y += 14) R(x0 + 1, y, met[1], 4, 1);

  // ---- upstairs: the video-call window
  const vx = x0 + 3; const vy = top + 6; const vw = 33; const vh = 19; // frame 389..421, 42..60
  R(vx - 1, vy - 1, sto[4], vw + 2, 1); R(vx + 14, vy - 2, sto[4], 5, 2); // lintel + keystone
  box(vx, vy, vw, vh, '#2a2236', '#3e3550', '#1a1424');
  const gx = vx + 1; const gy = vy + 1; const gw = vw - 2; const gh = vh - 2; // glass 390..420, 43..59
  const room = P.mix(win, '#ffcf96', 0.55);
  for (let y = gy; y < gy + gh; y += 1) R(gx, y, k.mx(room, '#3a2638', 0.3 + 0.25 * ((y - gy) / gh)), gw, 1);
  R(gx, gy + gh - 2, P.mix('#6b4a3a', room, 0.25), gw, 2); // floorboards
  R(gx + 3, gy + 3, '#5a4030', 5, 4); R(gx + 4, gy + 4, '#8ec0a0', 3, 2); // framed picture
  R(gx, gy, '#7a2e3e', 2, gh); R(gx + gw - 2, gy, '#7a2e3e', 2, gh); R(gx + 1, gy, '#9a4050', 1, gh); R(gx + gw - 2, gy, '#9a4050', 1, gh); // curtains
  // books, stool, laptop, ring light (right half of the room)
  const lx = gx + 18;
  R(lx, gy + 11, '#4a3428', 7, 1); R(lx + 1, gy + 12, '#3a281e', 1, 3); R(lx + 5, gy + 12, '#3a281e', 1, 3); // stool
  [['#3e6a9a', 7], ['#9a3e4a', 6], ['#d0b048', 7], ['#5a8a5a', 6]].forEach(([c, bw], i) => { R(lx + (i & 1), gy + 10 - i, c, bw, 1); R(lx + (i & 1) + bw - 1, gy + 10 - i, '#e8dcc0'); }); // books
  R(lx - 1, gy + 6, '#9aa0b0', 7, 1); R(lx, gy + 7, '#6a7080', 6, 1); // laptop base
  R(lx + 5, gy + 1, '#4a5060', 1, 5); R(lx + 3, gy + 1, '#cfe8ff', 2, 5); R(lx + 3, gy + 2, '#7fb0e0', 1, 1); R(lx + 4, gy + 4, '#f0a8c0', 1, 1); R(lx + 3, gy + 4, '#8fd0a0', 1, 1); // lid + screen: a grid of tiny faces
  R(lx + 4, gy + 1, '#6fe08a'); // webcam light
  R(lx + 9, gy + 1, '#f4f8ff', 3, 1); R(lx + 8, gy + 2, '#f4f8ff', 1, 3); R(lx + 12, gy + 2, '#f4f8ff', 1, 3); R(lx + 9, gy + 5, '#f4f8ff', 3, 1); // ring light
  R(lx + 10, gy + 6, '#4a4a58', 1, 8); R(lx + 8, gy + 14, '#4a4a58', 5, 1);
  L.litWindow(k.ctx, env.glow, gx, gy, gw, gh, room, { a: 0, halo: 0.2, bleed: 3 });
  L.glow(env.glow, lx + 10, gy + 3, 6, '#e8f4ff', 0.5); L.glow(env.glow, lx + 4, gy + 4, 5, '#9fd0ff', 0.45);
  R(vx - 1, vy + vh, lt(sto[4], 0.35, key), vw + 2, 1); R(vx - 1, vy + vh + 1, dk(sto[1], 0.3), vw + 2, 1); // sill
  // the man (sprite)
  const frames = k.strip(3, 11, 17, drawTieGuy);
  env.sprite({ id: 'westB-tieguy', frames, x: gx + 8, y: gy, fps: 5, seq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 2, 2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] });

  // ---- upstairs: TRACK & TRACE in gold leaf (blinds down)
  const ux = vx + vw + 4; const uw = 21; // frame 425..445
  R(ux - 1, vy - 1, sto[4], uw + 2, 1);
  box(ux, vy, uw, vh, '#2a2236', '#3e3550', '#1a1424');
  for (let y = gy; y < gy + gh; y += 1) R(ux + 1, y, (y - gy) % 2 ? k.mx(win, '#2a2030', 0.7) : k.mx(win, '#2a2030', 0.58), uw - 2, 1); // blinds
  L.litWindow(k.ctx, env.glow, ux + 1, gy, uw - 2, gh, P.mix(win, '#2a2030', 0.4), { a: 0, halo: 0.1, bleed: 2 });
  const up = env.T.shop('factcheck').upstairs || TEXT.fallback.factUp;
  const lines = env.T.wrap(up, 5, 3);
  const gold = '#e8c060';
  lines.forEach((l, i) => { const lx2 = ux + 1 + Math.round((uw - 2 - tw(l)) / 2); T(l, lx2, gy + 1 + i * 6 - (lines.length === 3 ? 1 : 0), dk(gold, 0.45)); T(l, lx2, gy + i * 6 - (lines.length === 3 ? 1 : 0), gold); });
  R(ux - 1, vy + vh, lt(sto[4], 0.35, key), uw + 2, 1); R(ux - 1, vy + vh + 1, dk(sto[1], 0.3), uw + 2, 1);

  // ---- sign: dark board, green neon, a check mark; the 24H part buzzes on the tired-neon group
  const bx = x0 + 3; const bw = w - 6;
  box(bx, 62, bw, 9, '#0c1a18', met[4], met[1]); R(bx + 1, 63, '#10221e', bw - 2, 2);
  R(bx, 71, dk(br[0], 0.45), bw, 1);
  const name = env.T.fit(env.T.shop('factcheck').name, w - 10);
  const nx = Math.round(x0 + (w - tw(name)) / 2);
  const cut = name.lastIndexOf(' ');
  const head = cut > 0 ? name.slice(0, cut + 1) : name; const tail = cut > 0 ? name.slice(cut + 1) : '';
  L.neonText(k.ctx, fl.neon, head, nx, 64, neon); k.inval();
  if (tail) { const tx = nx + tw(head) + 1; L.neonText(k.ctx, fl.bad, tail, tx, 64, neon, { core: lt(neon, 0.3) }); k.inval(); }
  const ck = [[5, 0], [4, 1], [0, 2], [3, 2], [1, 3], [2, 3], [1, 4]]; // check mark
  for (const [cx, cy] of ck) R(bx + 2 + cx, 64 + cy, neonCore);
  L.bar(fl.neon, bx + 2, 64, 6, 5, neon, 0.3, 2);
  L.bar(env.glow, bx, 62, bw, 9, neon, 0.07, 7); // green spill on the brick

  // ---- steel canopy with downlights
  R(x0 + 1, 73, lt(met[4], 0.25, key), w - 2, 1); R(x0 + 1, 74, met[2], w - 2, 2); R(x0 + 1, 76, met[1], w - 2, 1);
  L.shade(k.ctx, x0, 77, w - 5, 8, '#0c0a18', 0.45, 0, 'down');

  // ---- shopfront: aluminium frame, office interior, the stamp, its imprint
  const fx0 = x0 + 3; const fx1 = x1 - 6; // 389..456
  box(fx0, 77, fx1 - fx0 + 1, 30, met[3], met[4], met[1]);
  const gx0 = fx0 + 1; const gx1 = fx0 + 52; const gy0 = 78; const gy1 = 106; // glass 390..441
  const off = P.mix(P.LIGHT.winCool, '#dff0e0', 0.5); // fluorescent office light
  for (let y = gy0; y < gy1; y += 1) R(gx0, y, k.mx(off, '#1c2a30', 0.58 + 0.26 * ((y - gy0) / (gy1 - gy0))), gx1 - gx0, 1);
  R(gx0 + 4, gy0, P.mix(off, '#ffffff', 0.2), gx1 - gx0 - 8, 1); // the tube
  // framed imprint on the back wall
  const ix = gx0 + 2; const iy = gy0 + 1; const iw = 31; const ih = 16;
  R(ix - 1, iy - 1, '#3e3028', iw + 2, ih + 2); R(ix, iy, '#b2a68c', iw, ih);
  const ink = '#a82634';
  R(ix + 1, iy + 1, ink, iw - 2, 1); R(ix + 1, iy + ih - 2, ink, iw - 2, 1); R(ix + 1, iy + 1, ink, 1, ih - 2); R(ix + iw - 2, iy + 1, ink, 1, ih - 2);
  TEXT.stamp.forEach((l, i) => T(l, ix + 1 + Math.round((iw - 2 - tw(l)) / 2), iy + 3 + i * 6, ink));
  for (let i = 0; i < 6; i += 1) { const hx = ix + 1 + Math.floor(hash(i, 3, 9) * (iw - 2)); R(hx, i & 1 ? iy + 1 : iy + ih - 2, '#b2a68c'); } // worn rubber
  // the giant stamp on the counter
  const sx = gx0 + 37;
  k.spans([[gy0 + 3, sx + 5, sx + 8], [gy0 + 4, sx + 4, sx + 9], [gy0 + 5, sx + 4, sx + 9], [gy0 + 6, sx + 5, sx + 8]], '#8a5a3a'); // knob
  R(sx + 5, gy0 + 3, '#b07a50', 2, 1); R(sx + 4, gy0 + 4, '#a06a44', 1, 2);
  R(sx + 6, gy0 + 7, '#6a4228', 2, 3); // neck
  box(sx, gy0 + 10, 14, 5, '#7a4e30', '#a06a44', '#4e3020'); R(sx + 3, gy0 + 11, '#d8ccb0', 8, 2); R(sx + 4, gy0 + 11, '#c4303c', 6, 1); // block + label
  R(sx, gy0 + 15, '#9a2a34', 14, 3); R(sx, gy0 + 15, '#c4404a', 14, 1); // red rubber
  // counter
  R(gx0, gy0 + 18, P.mix('#c8c0b0', off, 0.2), gx1 - gx0, 1); R(gx0, gy0 + 19, '#3a3a4a', gx1 - gx0, gy1 - gy0 - 19);
  for (let x = gx0 + 6; x < gx1; x += 12) R(x, gy0 + 20, '#2e2e3c', 1, gy1 - gy0 - 21);
  // card on the glass
  const card = TEXT.factCard;
  R(gx0 + 1, gy1 - 8, '#8e866e', tw(card) + 4, 7); R(gx0 + 1, gy1 - 8, '#a49a80', tw(card) + 4, 1); T(card, gx0 + 3, gy1 - 7, '#163828');
  L.shade(k.ctx, gx0, gy0, gx1 - gx0, gy1 - gy0, '#0a1418', 0.1, 0.3, 'down');
  for (let i = 0; i < 10; i += 1) R(gx0 + 30 + i, gy1 - 2 - i, 'rgba(220,255,240,0.07)', 2, 1); // glass sheen
  R(gx1, gy0, met[3], 2, gy1 - gy0); // mullion
  L.litWindow(k.ctx, env.glow, gx0, gy0, gx1 - gx0, gy1 - gy0, off, { a: 0, halo: 0.1, bleed: 3 });
  L.bar(env.flick('tube', 25), gx0 + 4, gy0, gx1 - gx0 - 8, 2, off, 0.25, 3);
  // door
  const dx = gx1 + 2; const dw = fx1 - dx; // 443..455
  R(dx, gy0, P.mix(off, '#141c24', 0.72), dw, gy1 - gy0 + 6); R(dx, gy0 + 18, met[4], dw, 1);
  R(dx + 1, gy0 + 1, 'rgba(220,255,240,0.08)', 2, 26);
  const mark = (mx0, my0) => { R(mx0, my0, '#a02834', 7, 1); R(mx0, my0 + 4, '#a02834', 7, 1); R(mx0, my0, '#a02834', 1, 5); R(mx0 + 6, my0, '#a02834', 1, 5); for (let i = 0; i < 2; i += 1) R(mx0 + 2, my0 + 1 + i * 2, '#a02834', 3, 1); };
  mark(dx + 3, gy0 + 6); // they stamped their own door
  mark(gx0 + 38, gy0 + 21); // and the counter
  R(fx0, 107, lt(sto[3], 0.2, key), gx1 - fx0 + 1, 1); R(fx0, 108, sto[1], gx1 - fx0 + 1, 5); // plinth
  R(dx - 1, 112, met[1], dw + 2, 1);
  for (const dlx of [x0 + 12, x0 + 28, x0 + 44, x0 + 60]) { R(dlx, 77, '#fff2d0', 2, 1); L.cone(env.glow, dlx + 1, 77, 90, 54, 14, '#fff2d0', 0.25, { hold: 0.1 }); }
}

// ------------------------------------------------------------------------------------ streetW
// The cross street PEER REVIEW LN, seen in perspective through the gap. At its far end an EMPTY
// building (boarded up, FOR LEASE, nobody in or near it) has small flames flickering in a few windows
// (sprite + a fire-light flicker group, mirrored on the wet road); its smoke drifts east behind the
// news crew that covers it from the T.P. roof next door (see paintTP). No crowd, no police, no injuries.
const FIRE_WIN = [[0, 1], [1, 2], [1, 3], [2, 0], [2, 2], [0, 3]]; // [row, col] of the burning windows
const farWin = (r, c) => ({ x: 467 + c * 6, y: 57 + r * 9 }); // 3 x 5 windows of the far building

function drawFlames(g, f, ox, oy) { // flame tongues in the burning windows, frame f
  const P = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x - ox, y - oy, w, h); };
  const H = (a, b, c) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  FIRE_WIN.forEach(([r, c], i) => {
    const { x, y } = farWin(r, c);
    for (let k = 0; k < 3; k += 1) {
      const hgt = 2 + Math.floor(H(i, k, f) * 4); // flame column height inside the 3 x 5 opening
      for (let j = 0; j < hgt; j += 1) P(x + k, y + 4 - j, j === hgt - 1 ? '#ff7a2a' : j > hgt - 3 ? '#ffb347' : '#ffe08a');
    }
    const lick = Math.floor(H(i, 9, f) * 3); // a tongue licking up out of the window head
    if (lick) { const lx = x + Math.floor(H(i, 7, f) * 3); P(lx, y - lick, '#ff8a32', 1, lick); P(lx, y - lick, '#ffcf6a'); }
  });
}

function paintStreetW(k, s, fl) {
  const { R, P, L, K, env, dk, T, tw, dith, hash } = k;
  const x0 = s.x; const x1 = s.x + s.w; // 462..494
  const t = env.t(x0 + 16); const amb = P.ambientAt(t);
  const fire = '#ff9a40';
  // far building: 4 storeys, x 464..492, roof 52, base 94
  const bTop = 52; const bBase = 94;
  const fb = [P.mix('#2a2034', amb, 0.3), P.mix('#352638', amb, 0.3), P.mix('#47303e', amb, 0.25)];
  R(x0, bTop, fb[1], s.w, bBase - bTop);
  for (let y = bTop + 3; y < bBase; y += 3) R(x0, y, fb[0], s.w, 1); // brick courses
  R(x0, bTop - 1, fb[2], s.w, 1); R(x0, bTop, dk(fb[1], 0.2), s.w, 1);
  R(482, bTop - 8, fb[0], 7, 7); R(481, bTop - 9, fb[1], 9, 1); R(483, bTop - 1, fb[0], 1, 1); R(487, bTop - 1, fb[0], 1, 1); // water tank
  R(484, bTop - 10, fb[0], 3, 1);
  for (let r = 0; r < 3; r += 1) for (let c = 0; c < 4; c += 1) {
    const { x, y } = farWin(r, c); const burning = FIRE_WIN.some(([a, b]) => a === r && b === c);
    R(x - 1, y - 1, fb[0], 5, 7);
    if (burning) {
      R(x, y, '#7a2a18', 3, 5); R(x, y + 2, '#c4521c', 3, 3); R(x, y + 4, '#ffb347', 3, 1); // glowing room (static base)
      R(x - 1, y - 1, P.mix(fb[2], fire, 0.45), 5, 1); R(x - 1, y + 5, P.mix(fb[2], fire, 0.6), 5, 1); // lit reveals
    } else {
      R(x, y, '#141220', 3, 5); if (hash(r, c, 5) < 0.5) R(x + 1, y + 1, '#2a2a40', 1, 2); // dark, a broken pane
    }
  }
  // ground floor boarded up
  R(x0, bBase - 10, fb[0], s.w, 10);
  for (const bx of [465, 474, 483]) { R(bx, bBase - 9, '#6a5640', 7, 8); R(bx, bBase - 9, '#7e684c', 7, 1); R(bx + 3, bBase - 9, '#54442e', 1, 8); }
  R(475, bBase - 7, '#c8c0b0', 5, 3); R(475, bBase - 7, '#b83a40', 5, 1); // a FOR LEASE sign on the plywood (empty building)
  // fire light on the facade (base, so quality 'low' still reads)
  FIRE_WIN.forEach(([r, c]) => { const { x, y } = farWin(r, c); dith(x - 3, y - 4, 9, 12, P.mix(fb[2], fire, 0.35), (i, j) => 0.45 - Math.hypot(i - 4, j - 6) / 14); });
  // smoke plume: rises off the roof and drifts east, behind the crew on the T.P. roof
  const sb = k.buf(470, 16, 64, 42);
  const disc = (cx, cy, r, c, edge) => { // filled disc with a dithered rim
    for (let j = -r; j <= r; j += 1) for (let i = -r; i <= r; i += 1) {
      const d = Math.hypot(i, j * 1.15) / r; if (d > 1) continue;
      if (d > 0.78 && K.bayer4(cx + i, cy + j) > edge) continue;
      sb.set(cx + i, cy + j, c);
    }
  };
  const puffs = [[480, 50, 3], [482, 46, 4], [485, 42, 5], [489, 38, 5], [494, 35, 6], [500, 32, 6], [507, 29, 6], [515, 27, 5], [522, 26, 4]];
  const sDark = P.mix('#3a3446', amb, 0.3); const sMid = P.mix('#575168', amb, 0.2); const sTop = P.mix('#7a7690', '#9aa0c0', 0.3); const sFire = P.mix('#8a4a30', '#ff8a3a', 0.25);
  puffs.forEach(([x, y, r], i) => disc(x, y, r, sDark, 0.55 - i * 0.03));
  puffs.forEach(([x, y, r], i) => disc(x + 1, y - 1, r - 1, sMid, 0.5 - i * 0.03));
  puffs.forEach(([x, y, r], i) => { if (r > 3) disc(x + 2, y - 2, r - 3, sTop, 0.45); });
  puffs.slice(0, 5).forEach(([x, y, r], i) => disc(x - 1, y + 1, Math.max(1, r - 2), sFire, 0.4 - i * 0.05)); // underlit by the fire
  sb.flush();
  // the cross street itself: side walls in perspective, the road, kerbs
  const yF = bBase; // far end of the street
  for (let y = 40; y < 113; y += 1) { // left wall: flank of the fact-check building
    const d = Math.max(0, Math.min(1, (y - 40) / 72)); const wL = y < yF ? 4 : Math.max(0, Math.round(4 * (113 - y) / (113 - yF)));
    if (wL > 0) { R(x0, y, k.mx(dk(amb, 0.1), fire, 0.12 * d), wL, 1); R(x0 + wL - 1, y, k.mx(amb, fire, 0.25 * d)); }
  }
  for (let y = 58; y < 113; y += 1) { // right wall: flank of the T.P. building
    const d = Math.max(0, Math.min(1, (y - 58) / 55)); const wR = y < yF ? 4 : Math.max(0, Math.round(4 * (113 - y) / (113 - yF)));
    if (wR > 0) { R(x1 - wR, y, k.mx(dk(amb, 0.2), fire, 0.1 * d), wR, 1); R(x1 - wR, y, k.mx(amb, fire, 0.22 * d)); }
  }
  for (let y = 44; y < 92; y += 6) { R(x0 + 1, y, dk(amb, 0.35), 2, 1); } // fire-escape treads on the left flank
  for (let y = yF; y < 113; y += 1) { // road + sidewalks
    const u = (y - yF) / (113 - yF); const half = 12 + Math.round(4 * u); const cx = 478;
    R(cx - half, y, k.mx(k.mx(P.R.asphalt[1], amb, 0.25), P.R.asphalt[2], u), half * 2, 1); // meets the ground's asphalt at the mouth
    R(cx - half, y, P.R.walk[1], 2 + Math.round(u * 2), 1); R(cx + half - 2 - Math.round(u * 2), y, P.R.walk[1], 2 + Math.round(u * 2), 1); // side-street pavements
  }
  for (let y = yF + 2; y < 113; y += 4) R(477, y, P.mix(P.R.cream[2], P.R.asphalt[2], 0.6), 1, 2); // centre dashes
  FIRE_WIN.forEach(([r, c], i) => { if (r > 0) L.streak(k.ctx, farWin(r, c).x + 1, yF + 1, 2, 16, '#ffb460', 0.65, { seed: 30 + i, op: 'source-over' }); }); // wet road mirrors the fire
  FIRE_WIN.forEach(([r, c], i) => { if (r > 0) L.streak(fl.fire, farWin(r, c).x + 1, yF + 1, 2, 14, '#ff9a40', 0.5, { seed: 40 + i }); }); // ...and flickers with it
  // flames (sprite) + the fire light (flicker group)
  const fx = 463; const fy = 50; const frames = k.strip(4, 30, 40, (g, f) => drawFlames(g, f, fx, fy));
  env.sprite({ id: 'westB-flames', frames, x: fx, y: fy, fps: 9, seq: [0, 1, 2, 3, 1, 0, 2, 3, 0, 2] });
  FIRE_WIN.forEach(([r, c]) => { const { x, y } = farWin(r, c); L.glow(fl.fire, x + 1, y + 3, 9, fire, 0.42); });
  L.glow(fl.fire, 479, 62, 26, '#ff8a3a', 0.16, { squash: 0.9 }); L.glow(fl.fire, 482, 36, 16, '#ff7a3a', 0.12); // sky + smoke glow
  L.pool(fl.fire, 478, yF + 8, 14, 5, fire, 0.25);
  // street sign on its pole at the corner
  const pole = P.R.metal[2]; R(x0 + 1, 27, pole, 1, 86); R(x0 + 2, 27, P.R.metal[1], 1, 86); R(x0, 111, P.R.metal[1], 4, 2);
  const lines = env.T.wrap(env.T.street(s.id) || TEXT.fallback.street, 9, 2);
  const bw = Math.max(...lines.map((l) => tw(l))) + 4; const by = 25; const bh = lines.length * 6 + 2;
  R(x0 + 1, by - 1, P.R.metal[1], bw + 1, bh + 2); R(x0 + 2, by, '#1a5a3e', bw - 1, bh); R(x0 + 2, by, '#2a7a54', bw - 1, 1); R(x0 + 2, by + bh - 1, '#124430', bw - 1, 1);
  lines.forEach((l, i) => T(l, x0 + 4, by + 2 + i * 6, '#d4e2d0'));
  R(x0 + 2, by + bh + 1, P.R.metal[1], 2, 1); // clamp
}

// ------------------------------------------------------------------------------------ T.P. EMPORIUM
// One storey of dusty-rose stucco; the awning is a giant roll of toilet paper unrolling over the window.
// Inside: bare shelves, a shopper with a heaped cart, card "LIMIT 1 ROLL". In the door a shopper leaves
// behind a teetering tower of rolls (it sways: sprite). On the roof: the TV crew doing a calm live
// shot, with their chyron board below them: FIERY BUT MOSTLY PEACEFUL PROTESTS.
function drawTower(g, f) { // 8 x 38 tower of rolls; f = sway frame (0..4 -> -2..+2 at the top)
  const lean = f - 2; const n = 9;
  for (let i = 0; i < n; i += 1) {
    const y = 38 - (i + 1) * 4; const dx = 1 + Math.round(lean * Math.pow(i / (n - 1), 1.6));
    const P = (x, yy, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x + dx, yy, w, h); };
    P(0, y, '#e8e4dc', 6, 1); P(0, y + 1, '#d4cec4', 6, 1); P(0, y + 2, '#b8b0a6', 6, 1); P(0, y + 3, '#8a8078', 6, 1);
    P(0, y, '#f8f4ec', 2, 1); P(5, y + 1, '#a49c92', 1, 2); // highlight, shade
  }
}

function paintTP(k, s, fl) {
  const { R, P, L, K, env, dk, lt, T, tw, box, hash } = k;
  const x0 = s.x; const w = s.w; const x1 = x0 + w; // 494..562
  const t = env.t(x0 + w / 2); const key = P.keyAt(t);
  const st = [P.lean('#3a2836', t, 0.1), P.lean('#4e3646', t, 0.1), P.lean('#664656', t, 0.1), P.lean('#80606c', t, 0.1), P.lean('#9a7a82', t, 0.1)];
  const met = P.R.metal.map((c) => P.lean(c, t, 0.15));

  // ---- the TV crew on the roof (behind their chyron board)
  const skin = '#e0ae8c'; const skinLo = '#b0846a';
  // reporter, facing the camera (east), mic up
  const rx = 504;
  R(rx + 1, 27, '#3a2a24', 5, 1); R(rx, 28, '#3a2a24', 3, 2); R(rx + 2, 28, skin, 4, 4); R(rx + 1, 30, skinLo, 1, 2); R(rx + 5, 29, '#2a1c20'); // hair, face
  R(rx + 3, 32, skin, 2, 1); // chin/neck
  R(rx, 33, '#2c3a5a', 7, 12); R(rx + 3, 33, '#e8eef2', 2, 2); R(rx + 3, 34, '#7a2a3a', 1, 3); R(rx, 33, '#22304c', 1, 12); // suit, shirt, tie
  R(rx + 6, 33, '#3e5078', 1, 12); R(rx + 6, 34, '#2c3a5a', 2, 3); R(rx + 8, 34, skin, 1, 2); // near arm up to the mic
  R(rx + 9, 32, '#2a2a30', 1, 3); R(rx + 9, 30, '#4a4a52', 2, 2); R(rx + 9, 30, '#6a6a72'); // mic
  R(rx + 8, 33, '#d84a3a', 3, 3); R(rx + 9, 34, '#f4e9c9'); // mic flag
  R(rx, 28, P.mix('#3a2a24', '#ff9a40', 0.35), 1, 2); R(rx - 1, 33, P.mix('#2c3a5a', '#ff9a40', 0.3), 1, 12); // warm rim from the fire behind him
  R(rx + 5, 30, P.mix(skin, '#ffffff', 0.35), 1, 2); // camera light on his face
  // camera operator, facing west, camera on the shoulder
  const cx = 532;
  R(cx + 3, 27, '#2a3a3a', 5, 2); R(cx + 2, 29, skin, 4, 4); R(cx + 6, 29, '#2a3a3a', 1, 3); R(cx + 6, 29, '#1a1a20', 2, 2); // beanie, face, headphones
  R(cx + 2, 30, '#2a1c20'); R(cx + 4, 33, skinLo, 2, 1);
  R(cx + 1, 34, '#3a3a30', 9, 11); R(cx + 8, 34, '#2a2a24', 2, 11); R(cx + 1, 34, '#4a4a40', 1, 11); // jacket
  R(cx - 9, 30, '#2a2a34', 10, 4); R(cx - 9, 30, '#4a4a58', 10, 1); R(cx - 2, 29, '#3a3a44', 3, 1); // camera body, handle
  R(cx - 12, 31, '#1a1a22', 3, 2); R(cx - 13, 31, '#5a7aa0', 1, 2); // lens + glass
  R(cx - 7, 28, '#f4f8ff', 3, 2); R(cx - 7, 27, '#5a5a66', 3, 1); // on-camera light
  R(cx - 9, 29, '#ff4d5a'); // tally light
  R(cx - 1, 34, skin, 2, 1); R(cx, 33, '#3a3a30', 2, 1); // hand on the camera
  L.glow(env.glow, cx - 6, 28, 5, '#ffffff', 0.55); L.cone(env.glow, cx - 7, 29, 180, 34, 30, '#e8f4ff', 0.3, { hold: 0.15 });
  L.glow(env.glow, cx - 9, 29, 2, '#ff4d5a', 0.6);
  // ---- chyron board, on the parapet below them
  const cxL = x0 - 4; const cxR = x1 - 1; const cy0 = 44; // board 490..561 x 44..59
  R(cxL, cy0, '#c8202e', cxR - cxL, 2); R(cxL, cy0, '#e83a44', cxR - cxL, 1); // red top bar
  R(cxL, cy0 + 2, '#e8ecf0', cxR - cxL, 13); R(cxL, cy0 + 14, '#b8c0cc', cxR - cxL, 1); // white panel
  R(cxL, cy0 + 15, '#1c2a4a', cxR - cxL, 1); // navy foot
  TEXT.chyron.forEach((l, i) => T(l, cxL + 2, cy0 + 3 + i * 6, '#16203c'));
  R(cxL + 1, cy0 + 16, met[1], 2, 3); R(cxR - 4, cy0 + 16, met[1], 2, 2); // legs
  L.bar(env.glow, cxL, cy0, cxR - cxL, 16, '#e8f0ff', 0.18, 4);

  // ---- facade
  R(x0, 58, st[1], w, 55);
  const gb = k.buf(x0, 62, w, 51);
  for (let y = 62; y < 113; y += 1) for (let x = x0; x < x1; x += 1) { const v = hash(x, y, 77); if (v < 0.07) gb.set(x, y, st[0]); else if (v > 0.95) gb.set(x, y, st[2]); } // stucco grain
  gb.flush();
  L.shade(k.ctx, x0, 72, w, 41, '#120e1c', 0.0, 0.45, 'down'); // facade falls off toward the street
  R(x0, 58, lt(st[4], 0.4, key), w, 1); R(x0, 59, st[3], w, 1); R(x0, 60, st[2], w, 1); R(x0, 61, dk(st[0], 0.3), w, 1); // parapet
  R(x0, 62, st[2], 3, 51); R(x1 - 3, 62, st[2], 3, 51); R(x0 + 2, 62, st[0], 1, 51); R(x1 - 3, 62, st[3], 1, 51); // piers
  // ---- sign: white neon channel letters on a raceway, straight on the stucco fascia
  R(x0 + 3, 62, st[2], w - 6, 1); R(x0 + 3, 63, dk(st[0], 0.25), w - 6, 8); R(x0 + 3, 63, dk(st[0], 0.45), w - 6, 1); // recessed fascia panel
  R(x0 + 3, 71, st[3], w - 6, 1); R(x0 + 3, 72, dk(st[0], 0.35), w - 6, 1); // mouldings
  const name = env.T.fit(env.T.shop('tp').name, w - 14); const nx = Math.min(Math.round(x0 + (w - tw(name)) / 2), x0 + 55 - tw(name)); // keep clear of the tower
  R(nx - 2, 66, '#2a2030', tw(name) + 4, 2); R(nx - 2, 66, '#4a3e4c', tw(name) + 4, 1); // raceway
  for (let i = 0; i < name.length; i += 1) if (name[i] !== ' ') R(nx + i * 4 + 1, 69, dk(st[1], 0.45), 3, 1); // letter shadows on the wall
  L.neonText(k.ctx, fl.neon, name, nx, 64, P.NEON.white, { core: '#ffffff' }); k.inval();
  // ---- awning: a giant roll of toilet paper, unrolling
  const ax0 = x0 + 2; const ax1 = x1 - 2;
  const roll = ['#f0ebe2', '#dcd5ca', '#c2b9ac', '#9e9488', '#6e665e'];
  roll.forEach((c, i) => R(ax0, 73 + i, c, ax1 - ax0, 1));
  for (let x = ax0; x < ax1; x += 1) { if (K.bayer4(x, 74) < 0.5) R(x, 74, roll[0]); if (K.bayer4(x, 76) < 0.35) R(x, 76, roll[3]); } // cylinder
  for (let x = ax0 + 5; x < ax1; x += 9) R(x, 75, '#d2cabc', 3, 1); // quilting
  R(ax0 - 1, 73, '#c8bca8', 2, 5); R(ax0 - 1, 75, '#7a5a3a', 1, 1); R(ax1 - 1, 73, '#c8bca8', 2, 5); R(ax1, 75, '#7a5a3a', 1, 1); // ends, cardboard core
  for (let x = ax0 + 2; x < ax1 - 2; x += 1) {
    const hang = 6 + ((x * 7) % 3 === 0 ? 1 : 0); // ragged torn edge
    for (let y = 78; y < 78 + hang; y += 1) {
      const sh = (y - 78) / 7; const q = K.bayer4(x, y) < 0.25 && (x + y) % 4 === 0;
      R(x, y, q ? '#8e867a' : k.mx('#bdb6aa', '#4a4446', sh * 0.6));
    }
    if (x % 2) R(x, 81, '#8a8276'); // perforation
  }
  L.shade(k.ctx, x0, 84, w, 7, '#14101c', 0.4, 0, 'down');
  // ---- window: bare shelves, a shopper with a heaped cart, the card
  const gx0 = x0 + 3; const gx1 = x0 + 48; const gy0 = 85; const gy1 = 107;
  box(gx0, gy0 - 1, gx1 - gx0 + 1, gy1 - gy0 + 1, met[2], met[3], met[1]);
  const fluo = P.mix(P.LIGHT.winCool, '#fffaf0', 0.6);
  for (let y = gy0; y < gy1; y += 1) R(gx0 + 1, y, k.mx(fluo, '#2a2838', 0.48 + 0.3 * ((y - gy0) / (gy1 - gy0))), gx1 - gx0 - 1, 1);
  for (const sy of [91, 97, 103]) { R(gx0 + 1, sy, P.mix(fluo, '#3a3848', 0.2), gx1 - gx0 - 1, 1); R(gx0 + 1, sy + 1, P.mix(fluo, '#14101c', 0.7), gx1 - gx0 - 1, 1); for (let x = gx0 + 4; x < gx1 - 2; x += 7) R(x, sy + 1, '#d8b040'); }
  const pd = gx0 + 29; // the last roll, displayed like a museum piece
  R(pd, 99, '#5a5468', 5, 7); R(pd, 99, '#7a748a', 5, 1); R(pd - 1, 98, '#8a849a', 7, 1); // pedestal
  R(pd + 1, 95, '#f4f0e8', 3, 3); R(pd + 1, 97, '#c8c0b4', 3, 1); R(pd + 2, 96, '#8a8278'); // the roll
  L.cone(env.glow, pd + 2, gy0, 90, 40, 14, '#fff6e0', 0.3, { hold: 0.2 }); R(pd + 1, gy0, '#fff6e0', 3, 1); // spotlight
  // shopper inside with a heaped cart (dim)
  const sx = gx0 + 34; const sil = P.mix('#2a2a3c', fluo, 0.12);
  R(sx + 6, 89, sil, 3, 3); R(sx + 5, 92, sil, 5, 8); R(sx + 5, 100, sil, 2, 6); R(sx + 8, 100, sil, 2, 6); // shopper
  R(sx - 4, 98, '#5a6070', 9, 1); R(sx - 4, 99, '#4a5060', 9, 4); R(sx - 3, 103, '#3a3a48', 1, 3); R(sx + 3, 103, '#3a3a48', 1, 3); R(sx + 4, 97, '#5a6070', 2, 1); // cart
  for (let r = 0; r < 4; r += 1) for (let c = 0; c < 4 - r; c += 1) R(sx - 4 + r + c * 2 + Math.floor(r / 2), 95 - r * 2, (r + c) % 2 ? '#d8d2c6' : '#c4bcb0', 2, 2); // heap of rolls
  // the card
  const card = TEXT.tpCard; const cwd = 25; const ccx = gx0 + 2; const ccy = gy0 + 1;
  R(ccx, ccy, '#b4a886', cwd, 13); R(ccx, ccy, '#b83440', cwd, 1); R(ccx, ccy + 12, '#8a805e', cwd, 1);
  card.forEach((l, i) => T(l, ccx + Math.round((cwd - tw(l)) / 2), ccy + 2 + i * 6, i ? '#962232' : '#22223e'));
  L.shade(k.ctx, gx0 + 1, gy0, gx1 - gx0 - 1, gy1 - gy0, '#101828', 0.08, 0.3, 'down');
  L.litWindow(k.ctx, env.glow, gx0 + 1, gy0, gx1 - gx0 - 1, gy1 - gy0, fluo, { a: 0, halo: 0.1, bleed: 3 });
  // ---- door: open, the shopper leaving with the tower
  const dx = gx1 + 3; const dw = x1 - 4 - dx; // 545..558
  R(dx - 1, 84, dk(st[0], 0.3), dw + 2, 29);
  R(dx, 85, P.mix(fluo, '#3a3848', 0.35), dw, 28); // lit doorway
  R(dx, 85, '#2a2e3a', 2, 28); // the open door leaf, edge-on
  const sh = '#2a2436'; const shLo = '#1e1a2a';
  R(dx + 5, 86, '#c08a6a', 3, 3); R(dx + 4, 86, '#3a2a2a', 2, 2); // head peeking round the tower
  R(dx + 3, 89, sh, 9, 14); R(dx + 4, 103, shLo, 3, 10); R(dx + 8, 103, shLo, 3, 10); R(dx + 3, 89, P.mix(sh, fluo, 0.3), 1, 14); // body, legs
  R(dx + 6, 98, '#c08a6a', 2, 2); R(dx + 11, 97, '#c08a6a', 2, 2); // hands under the tower
  R(x0 + 3, 107, lt(st[3], 0.2, key), gx1 - x0 - 2, 1); R(x0 + 3, 108, st[0], gx1 - x0 - 2, 5); // bulkhead
  // the tower (sprite: sways)
  const frames = k.strip(5, 10, 38, drawTower);
  env.sprite({ id: 'westB-tower', frames, x: dx + 6, y: 61, fps: 3, seq: [2, 2, 3, 4, 4, 3, 2, 2, 1, 0, 0, 1] });
}

// ------------------------------------------------------------------------------------ THE BIG SCREEN
// A two-storey Art Deco picture house, closed. Chase-light marquee: TIGER DOC 9 / NOW STREAMING ONLY
// (bulbs on a sprite), amber neon name, a big-cat-in-a-mullet one-sheet, a WENT REMOTE one-sheet, the
// popcorn machine dark behind the doors. Upstairs someone has turned the old office into a HOME GYM.
function bulbList(x0, x1, y0, y1) {
  const out = [];
  for (let x = x0; x <= x1; x += 2) { out.push([x, y0]); out.push([x, y1]); }
  for (let y = y0 + 2; y < y1; y += 2) { out.push([x0, y]); out.push([x1, y]); }
  return out;
}

function paintCinema(k, s, fl) {
  const { R, P, L, env, dk, lt, T, tw, box, hash } = k;
  const x0 = s.x; const w = s.w; const x1 = x0 + w; const top = s.roof; // 562..640, 30
  const t = env.t(x0 + w / 2); const key = P.keyAt(t); const win = P.windowAt(t);
  const sd = [P.mix('#3e3040', '#2a2440', 0.2), '#56444e', '#6e5a5e', '#8a7470', '#a89082', '#c8b098'];
  const gold = ['#5a3a1c', '#8a6030', '#c8963e', '#f0c870'];
  const amber = P.NEON.amber;

  // ---- walls + deco crown
  R(x0, top + 3, sd[2], w, 113 - top - 3);
  for (let x = x0; x < x1; x += 1) { const v = hash(x, 5, 61); if (v < 0.3) R(x, top + 3, sd[1], 1, 113 - top - 3); } // weathered vertical streaks
  R(x0, top + 3, sd[2], w, 1);
  const pier = (px0, y0, y1) => { R(px0, y0, sd[4], 1, y1 - y0); R(px0 + 1, y0, sd[2], 1, y1 - y0); R(px0 + 2, y0, sd[3], 1, y1 - y0); R(px0 + 3, y0, sd[1], 1, y1 - y0); }; // fluted
  pier(x0, top, 113); pier(x1 - 4, top, 113); pier(x0 + 22, top + 4, 56); pier(x1 - 26, top + 4, 56);
  R(x0 - 0, top, lt(sd[4], 0.3, key), 4, 1); R(x1 - 4, top, lt(sd[4], 0.3, key), 4, 1); // pylon caps
  R(x0 + 4, top + 3, sd[3], w - 8, 2); R(x0 + 4, top + 3, lt(sd[4], 0.25, key), w - 8, 1); R(x0 + 4, top + 5, dk(sd[1], 0.3), w - 8, 1); // parapet band
  // central crest with a sunburst
  const cx = x0 + 39; R(cx - 10, top + 1, sd[3], 21, 3); R(cx - 10, top + 1, lt(sd[4], 0.3, key), 21, 1);
  R(cx - 6, top, lt(sd[4], 0.35, key), 13, 1);
  for (let a = 0; a < 7; a += 1) { const ang = Math.PI * (0.12 + 0.76 * a / 6); for (let r = 2; r < 7; r += 1) R(Math.round(cx - Math.cos(ang) * r * 1.4), Math.round(top + 6 - Math.sin(ang) * r * 0.7), r < 3 ? gold[3] : gold[2]); }
  R(cx - 1, top + 5, gold[3], 3, 1);
  for (let x = x0 + 6; x < x1 - 6; x += 4) R(x, top + 6, gold[1], 2, 1); // chevron frieze
  L.shade(k.ctx, x0, top + 6, w, 50 - top, '#ffb868', 0.32, 0, 'up'); // warm uplight from the marquee
  // ---- upstairs: three deco windows, the HOME GYM
  const wins = [[x0 + 6, 13, true], [x0 + 28, 22, true], [x1 - 20, 14, false]];
  for (const [wx, ww, lit] of wins) {
    const wy = top + 8; const wh = wx === x0 + 28 ? 10 : 16;
    box(wx - 1, wy - 1, ww + 2, wh + 2, sd[1], dk(sd[1], 0.3), sd[4]);
    if (lit) L.litWindow(k.ctx, env.glow, wx, wy, ww, wh, P.mix(win, '#ffc890', 0.5), { halo: 0.18, bleed: 3, falloff: 0.5 });
    else { R(wx, wy, '#1a1626', ww, wh); R(wx + 2, wy + wh - 4, '#2a2436', 8, 1); R(wx + 2, wy + wh - 5, '#2a2436', 2, 3); R(wx + 8, wy + wh - 5, '#2a2436', 2, 3); } // a dumbbell in the dark
    const bar = dk(sd[1], 0.15); const mid = wx + (ww >> 1); // deco glazing: mullion, transom, a small-paned head
    R(mid, wy, bar, 1, wh); R(wx, wy + 4, bar, ww, 1); for (let x = wx + 2; x < wx + ww - 1; x += 3) R(x, wy, bar, 1, 4);
    if (wx === x0 + 6) for (let y = wy; y < wy + 7; y += 2) R(wx, y, P.mix(win, '#4a3a3a', 0.45), ww, 1); // half-down blinds
  }
  // home-gym silhouette in the centre window: a lifter pressing a barbell overhead
  const bxg = x0 + 39; const byg = top + 9; const sil = '#2a1e2a';
  R(bxg - 7, byg, sil, 15, 1); R(bxg - 8, byg - 1, sil, 2, 3); R(bxg + 7, byg - 1, sil, 2, 3); // bar + plates
  R(bxg - 3, byg + 1, sil, 1, 2); R(bxg + 3, byg + 1, sil, 1, 2); R(bxg - 2, byg + 3, sil, 1, 1); R(bxg + 2, byg + 3, sil, 1, 1); // arms
  R(bxg - 1, byg + 2, sil, 3, 2); R(bxg - 2, byg + 4, sil, 5, 4); R(bxg - 2, byg + 8, sil, 2, 1); R(bxg + 1, byg + 8, sil, 2, 1); // head, torso, legs (cut by the sill)
  // HOME GYM banner below it, tied to the piers
  const up = env.T.shop('cinema').upstairs || TEXT.fallback.cinemaUp;
  const ub = env.T.fit(up, 44); const bw = tw(ub) + 4; const bx = Math.round(x0 + (w - bw) / 2); const by = top + 19; // tucked behind the marquee
  R(bx, by, '#e8e2d4', bw, 7); R(bx, by + 6, '#b8ae9c', bw, 1); T(ub, bx + 2, by + 1, '#b0303c');
  R(bx - 2, by, '#8a8070', 2, 1); R(bx + bw, by, '#8a8070', 2, 1); R(bx - 2, by + 6, '#8a8070', 2, 1); R(bx + bw, by + 6, '#8a8070', 2, 1);
  // ---- marquee
  const mx0 = x0 + 1; const mx1 = x1 - 2; const my0 = 56; const my1 = 79; // bulbs frame
  R(mx0 - 1, my0 - 1, gold[0], mx1 - mx0 + 3, my1 - my0 + 3); R(mx0 - 1, my0 - 1, gold[2], mx1 - mx0 + 3, 1);
  R(mx0 + 1, my0 + 1, '#241610', mx1 - mx0 - 1, 7); // name band
  const name = env.T.fit(env.T.shop('cinema').name, w - 10); const nx = Math.round(x0 + (w - tw(name)) / 2);
  L.neonText(k.ctx, fl.neon, name, nx, my0 + 2, amber); k.inval();
  R(mx0 + 1, my0 + 8, gold[1], mx1 - mx0 - 1, 1);
  const lb0 = my0 + 9; const lbh = 14; // letter board 65..78
  for (let y = 0; y < lbh; y += 1) R(mx0 + 1, lb0 + y, k.mx('#e6d8b4', '#b8a07a', y / lbh), mx1 - mx0 - 1, 1);
  const [l1, l2] = TEXT.marquee;
  T(l1, Math.round(x0 + (w - tw(l1)) / 2), lb0 + 2, '#140c10'); T(env.T.fit(l2, mx1 - mx0 - 2), Math.round(x0 + (w - tw(l2)) / 2), lb0 + 8, '#a8202c');
  for (let x = mx0 + 2; x < mx1; x += 6) R(x, lb0 + 7, 'rgba(120,90,60,0.25)', 3, 1); // letter rails
  L.bar(env.glow, mx0, lb0, mx1 - mx0, lbh, '#fff0c8', 0.08, 4);
  R(mx0 - 1, my1 + 2, gold[1], mx1 - mx0 + 3, 1); R(mx0 - 1, my1 + 3, '#1a120c', mx1 - mx0 + 3, 2); // soffit
  for (let x = mx0 + 2; x < mx1; x += 5) R(x, my1 + 4, '#ffd890');
  L.cone(env.glow, x0 + 39, my1 + 4, 90, 120, 26, '#ffcf80', 0.28, { hold: 0.1 });
  R(mx1 - 9, my0 - 4, '#5a5a6a', 4, 2); R(mx1 - 10, my0 - 5, '#6a6a7c', 2, 2); R(mx1 - 11, my0 - 4, '#c8a040'); R(mx1 - 6, my0 - 3, '#4a4a58', 2, 1); R(mx1 - 8, my0 - 2, '#c86a50', 1, 1); // a pigeon on the marquee
  const bulbs = bulbList(mx0, mx1, my0, my1).concat(Array.from({ length: Math.floor((mx1 - mx0) / 2) }, (_, i) => [mx0 + 1 + i * 2, my0 + 8]).filter(([x]) => x % 4 === 1));
  for (const [x, y] of bulbs) R(x, y, '#b07a34');
  const bf = k.strip(2, mx1 - mx0 + 3, my1 - my0 + 3, (g, f) => {
    for (const [x, y] of bulbs) {
      if (((x + y) >> 1) % 2 !== f) continue;
      const lx = x - mx0 + 1; const ly = y - my0 + 1;
      g.fillStyle = 'rgba(255,200,110,0.35)'; g.fillRect(lx - 1, ly, 3, 1); g.fillRect(lx, ly - 1, 1, 3);
      g.fillStyle = '#ffe6a8'; g.fillRect(lx, ly, 1, 1);
    }
  });
  env.sprite({ id: 'westB-chase', frames: bf, x: mx0 - 1, y: my0 - 1, fps: 3.8, blend: 'add', quality: 'high' });
  L.bar(env.glow, mx0 - 1, my0 - 1, mx1 - mx0 + 3, my1 - my0 + 3, '#ffb860', 0.08, 6);

  // ---- entrance: one-sheets either side of the doors, popcorn machine in the dark lobby
  const ey = 83;
  R(x0 + 4, ey, dk(sd[1], 0.25), w - 8, 113 - ey);
  L.shade(k.ctx, x0, ey, w, 6, '#14101c', 0.45, 0, 'down');
  const caseAt = (cx0, cw, draw) => {
    box(cx0, ey + 1, cw, 24, gold[1], gold[2], gold[0]);
    R(cx0 + 1, ey + 2, '#1a1018', cw - 2, 22); draw(cx0 + 1, ey + 2, cw - 2);
    L.bar(env.glow, cx0, ey + 1, cw, 24, '#ffd8a0', 0.05, 3);
  };
  caseAt(x0 + 2, 22, (px0, py0, pw) => { // TIGER DOC 9: a big cat with a mullet
    for (let y = 0; y < 11; y += 1) R(px0, py0 + y, k.mx('#5a1a2a', '#2a0e1a', y / 11), pw, 1);
    const tx = px0 + 4; const ty = py0 + 1; const fur = '#e88a2a'; const furLo = '#b05a1a'; const mul = '#f0c860';
    R(tx + 7, ty + 2, mul, 5, 2); R(tx + 9, ty + 4, mul, 4, 4); R(tx + 10, ty + 8, mul, 3, 2); R(tx + 12, ty + 5, '#c89a40', 1, 4); // the mullet: party in the back
    R(tx + 1, ty + 1, fur, 2, 2); R(tx + 6, ty + 1, fur, 2, 2); // ears
    R(tx, ty + 2, fur, 9, 6); R(tx + 1, ty + 8, fur, 7, 1); R(tx + 2, ty + 2, mul, 4, 1); // head, short front
    R(tx + 2, ty + 4, '#1a1418'); R(tx + 6, ty + 4, '#1a1418'); R(tx + 2, ty + 4, '#f0e060'); // eyes
    R(tx + 3, ty + 6, '#f4ece0', 3, 2); R(tx + 4, ty + 6, '#3a2020'); // muzzle, nose
    R(tx, ty + 5, furLo, 1, 1); R(tx + 8, ty + 5, furLo, 1, 1); R(tx + 1, ty + 3, '#2a1a18'); R(tx + 7, ty + 3, '#2a1a18'); R(tx + 4, ty + 2, '#2a1a18', 1, 1); // stripes
    TEXT.tigerSheet.forEach((l, i) => T(l, px0 + Math.round((pw - tw(l)) / 2), py0 + 12 + i * 5, i ? '#beb49a' : '#c89c4c'));
  });
  caseAt(x1 - 28, 26, (px0, py0, pw) => { // WENT REMOTE: the TV remote
    for (let y = 0; y < 11; y += 1) R(px0, py0 + y, k.mx('#1a2a4a', '#0e1428', y / 11), pw, 1);
    const rx = px0 + 6; const ry = py0 + 3;
    R(rx, ry, '#2a2a34', 12, 5); R(rx, ry, '#4a4a58', 12, 1); R(rx + 1, ry + 1, '#e83a44', 2, 1);
    for (let i = 0; i < 4; i += 1) { R(rx + 4 + i * 2, ry + 2, '#9aa0b0'); R(rx + 4 + i * 2, ry + 3, '#6a7080'); }
    R(rx - 3, ry + 1, '#ffe08a', 2, 1); R(rx - 5, ry + 1, 'rgba(255,224,138,0.5)', 2, 1); // the beam
    TEXT.remoteSheet.forEach((l, i) => T(l, px0 + Math.round((pw - tw(l)) / 2), py0 + 12 + i * 5, i ? '#5cb0aa' : '#beb49a'));
  });
  // doors: dark lobby, popcorn machine
  const dx0 = x0 + 26; const dx1 = x1 - 30; // 588..610
  box(dx0, ey + 1, dx1 - dx0 + 1, 113 - ey - 1, gold[1], gold[2], gold[0]);
  R(dx0 + 1, ey + 2, '#120c14', dx1 - dx0 - 1, 113 - ey - 3); R(Math.round((dx0 + dx1) / 2), ey + 2, gold[1], 1, 113 - ey - 3);
  const pm = dx0 + 13; // popcorn machine, unlit
  R(pm, ey + 9, '#3a1a1e', 7, 1); R(pm, ey + 10, '#2a2430', 7, 7); R(pm + 1, ey + 11, '#3a3440', 5, 5); R(pm + 2, ey + 14, '#6a5a3a', 3, 2); // cabinet + old kernels
  R(pm, ey + 17, '#4a1a20', 7, 6); R(pm + 1, ey + 23, '#2a1a1a', 1, 3); R(pm + 5, ey + 23, '#2a1a1a', 1, 3); R(pm + 1, ey + 18, '#6a5a30', 5, 1); // cart
  R(pm + 6, ey + 9, 'rgba(200,200,220,0.35)', 2, 1); R(pm + 7, ey + 10, 'rgba(200,200,220,0.25)', 1, 2); // cobweb
  R(dx0 + 3, ey + 14, gold[2], 7, 1); R(dx1 - 9, ey + 14, gold[2], 7, 1); // push bars
  R(dx0 + 1, ey + 3, 'rgba(255,220,180,0.10)', 2, 18); R(dx1 - 4, ey + 3, 'rgba(255,220,180,0.08)', 2, 18); // glass sheen
  R(x0 + 2, 107, lt(sd[3], 0.2, key), w - 4, 1); R(x0 + 2, 108, sd[1], dx0 - x0 - 2, 5); R(dx1 + 1, 108, sd[1], x1 - dx1 - 3, 5); // terrazzo base
}

// ------------------------------------------------------------------------------------ entry
export function paintWestB(ctx, env) {
  const k = makeKit(ctx, env);
  const fl = { neon: env.flick('neon', 23), bad: env.flick('neonBad', 24), fire: env.flick('fire', 26) };
  const S = (id) => env.layout.slot(id);
  paintMask(k, S('mask'), fl);
  paintFactCheck(k, S('factcheck'), fl);
  paintStreetW(k, S('streetW'), fl);
  paintTP(k, S('tp'), fl);
  paintCinema(k, S('cinema'), fl);
}

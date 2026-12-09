// Storefront-row section "westA": slots institute, alleyW, plexi, booster (art x 0..313). Owner: westA artist.
//   paintWestA(ctx, env)   near row   f 1.0   canvas 1280 x 180 (the framework clips each half at the seam)
//
// Build: every base pixel goes into one RGBA buffer (plain loops, no canvas readback); pixel.js helpers draw
// into it through a tiny fillRect adapter, and the buffer lands on the near canvas with ONE drawImage.
// Light that glows sits on env.glow (steady) and env.flick (buzzing neon); the base already reads with
// every overlay off (quality 'low'). Animated objects: 8 (3 neon groups + 5 sprites, see paintLife()).
// Words: env.T (src/content/stageText.js) for shop names, the plexi window card and the HQ lettering;
// the banner's version number starts from the 'TRUST THE SCIENCE (V..)' billboard. Art-owned lines: TXT.
// Plan (art px): Institute portico centred on x 110 = the Fauci goal arch (props.js buildGoal stands in
// front of x 82..138, y 61..130: the lit doorway x 96..123 sits inside it); wing x 0..65 with the banner,
// the guard booth and the sanitizer on its plinth; alley x 152..159; Plexi Palace; Booster Bar.
import { pixelText, pixelTextWidth } from '../../pixel.js';

export const SLOT_IDS = ['institute', 'alleyW', 'plexi', 'booster'];
const SW = 314; // this section paints art x 0..313 (westB owns 314..639)
const SH = 180;
const TXT = {
  banner: ['TRUST', 'THE', 'SCIENCE'],
  card: 'NOW 40% GLARE', // used when stageText.js has no '...GLARE' window sign
  chalk: ['V6 ON TAP', '10TH', 'BOOSTER', 'FREE']
};
const SEED = { plexi: 4101, martini: 4102, booster: 4103 }; // flicker seeds (groups are shared by id across the near row)

// ------------------------------------------------------------------------------------ raster
// A w x h RGBA buffer with the few operations the painters need. Colours are '#rrggbb'.
function raster(w, h) {
  const img = new ImageData(w, h); const d = img.data; const u = new Uint32Array(d.buffer);
  const rgbM = new Map(); const pkM = new Map();
  const rgb = (c) => {
    let v = rgbM.get(c);
    if (!v) { const n = parseInt(c.slice(1, 7), 16); v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; rgbM.set(c, v); }
    return v;
  };
  const pk = (c) => {
    let v = pkM.get(c);
    if (v === undefined) { const [r, g, b] = rgb(c); v = (r | (g << 8) | (b << 16) | 0xff000000) >>> 0; pkM.set(c, v); }
    return v;
  };
  const over = (x, y, r, g, b, a) => {
    if (x < 0 || y < 0 || x >= w || y >= h || a <= 0) return;
    const o = (y * w + x) << 2; const A = d[o + 3] / 255; const oa = a + A * (1 - a);
    d[o] = (r * a + d[o] * A * (1 - a)) / oa; d[o + 1] = (g * a + d[o + 1] * A * (1 - a)) / oa;
    d[o + 2] = (b * a + d[o + 2] * A * (1 - a)) / oa; d[o + 3] = oa * 255;
  };
  const rect = (x, y, ww, hh, c) => {
    x = Math.round(x); y = Math.round(y);
    const x0 = Math.max(0, x); const y0 = Math.max(0, y); const x1 = Math.min(w, x + ww); const y1 = Math.min(h, y + hh);
    if (x1 <= x0 || y1 <= y0) return;
    const v = pk(c);
    for (let j = y0; j < y1; j += 1) u.fill(v, j * w + x0, j * w + x1);
  };
  const R = {
    w, h, d, rgb, rect, over,
    dot(x, y, c) { if (x >= 0 && y >= 0 && x < w && y < h) u[y * w + x] = pk(c); },
    on(x, y) { return x >= 0 && y >= 0 && x < w && y < h && d[((y * w + x) << 2) + 3] > 0; },
    blend(x, y, ww, hh, c, a) { const [r, g, b] = rgb(c); for (let j = y; j < y + hh; j += 1) for (let i = x; i < x + ww; i += 1) over(i, j, r, g, b, a); },
    // fn(x, y, o) for every painted pixel of the box (o = byte offset into d)
    pass(x0, y0, ww, hh, fn) {
      const xa = Math.max(0, x0); const ya = Math.max(0, y0); const xb = Math.min(w, x0 + ww); const yb = Math.min(h, y0 + hh);
      for (let y = ya; y < yb; y += 1) for (let x = xa; x < xb; x += 1) { const o = (y * w + x) << 2; if (d[o + 3]) fn(x, y, o); }
    },
    // A fillRect-only 2D context so pixel.js / lighting.js text helpers can draw into the buffer.
    ctx() {
      let cur = '#000000'; let alpha = 1;
      return {
        set fillStyle(v) {
          if (v[0] === '#') { cur = v.length === 4 ? `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}` : v; alpha = 1; } else {
            const m = String(v).match(/[\d.]+/g) || [0, 0, 0];
            cur = `#${[0, 1, 2].map((k) => Math.round(+m[k]).toString(16).padStart(2, '0')).join('')}`; alpha = m[3] === undefined ? 1 : +m[3];
          }
        },
        get fillStyle() { return cur; },
        fillRect(x, y, ww, hh) { if (alpha >= 1) rect(x, y, ww, hh, cur); else R.blend(Math.round(x), Math.round(y), ww, hh, cur, alpha); }
      };
    },
    canvas() { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(img, 0, 0); return c; }
  };
  return R;
}

// Quantised light: amt(x, y) -> 0..1 strength, rounded to multiples of `step` with an ordered dither
// so falloffs read as crisp pixel-art bands. mode 'add' (light) or 'mix' (tint / shade toward hex).
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16); // = kit.js bayer4
function lightPass(R, K, x0, y0, w, h, hex, amt, o = {}) {
  const [lr, lg, lb] = R.rgb(hex); const step = o.step || 0.08; const mix = o.mode === 'mix'; const d = R.d;
  R.pass(x0, y0, w, h, (x, y, i) => {
    const a = amt(x, y); if (a <= 0.004) return;
    const q = Math.floor(a / step + B4[((y & 3) << 2) | (x & 3)]) * step; if (q <= 0) return;
    if (mix) { const k = Math.min(1, q); d[i] += (lr - d[i]) * k; d[i + 1] += (lg - d[i + 1]) * k; d[i + 2] += (lb - d[i + 2]) * k; } else {
      d[i] = Math.min(255, d[i] + lr * q); d[i + 1] = Math.min(255, d[i + 1] + lg * q); d[i + 2] = Math.min(255, d[i + 2] + lb * q);
    }
  });
}
const ell = (cx, cy, rx, ry, a, pw = 1.6) => (x, y) => { const q = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; return q >= 1 ? 0 : a * Math.pow(1 - Math.sqrt(q), pw); };

// ------------------------------------------------------------------------------------ palette
function palette(P) {
  return {
    // Institute marble at blue hour: cool, lean teal. 0 = deepest porch shadow .. 11 = floodlit edge
    M: ['#151b2e', '#1b2339', '#232d46', '#2d3953', '#394862', '#485a74', '#5b6e88', '#71869e', '#8ca1b4', '#abc0cc', '#cbdde0', '#e8f4f0'],
    TL: ['#0e2a33', '#123a42', '#174f50', '#1c6764', '#23857f', '#2ea69e', '#45c4ba', '#74ddd2', '#a9efe6', '#d8fff8'], // teal light
    BZ: ['#231a1e', '#352626', '#4f3a2e', '#6e5236', '#937046', '#bb9459', '#e0be7a'], // bronze / brass
    BN: ['#0d3237', '#12474b', '#185d5e', '#1f7674', '#29908a', '#38aba2'], // banner cloth
    AL: ['#10131e', '#141826', '#191e2e', '#20273a', '#283047', '#323b55'], // alley dark
    AM: ['#1c1f31', '#262a40', '#31364e', '#3f455d', '#515870', '#676e86', '#828aa0', '#a3abbb', '#cad0da'], // aluminium
    PV: ['#14162a', '#1a1e37', '#222846', '#2b3256', '#363f68', '#46527e', '#5c6a98', '#7e8cb6'], // anodized plexi-shop cladding
    BR: ['#26192b', '#311e31', '#3e2537', '#4c2b3d', '#5c3443', '#6e3e4a', '#814b52'], // red-violet brick
    GW: ['#0c191b', '#112423', '#17312d', '#1f413a', '#295449', '#36695b', '#4a8170'], // bar woodwork, bottle green paint
    AW: ['#0f201e', '#152e29', '#1c3d36', '#255044', '#316453', '#3f7a64'], // awning canvas
    WM: ['#21150f', '#352115', '#4e311b', '#6e4523', '#94602d', '#bd8139', '#e6a84e', '#ffd389'], // warm bar light
    neon: P.NEON, cream: P.R.cream
  };
}

// ------------------------------------------------------------------------------------ text helpers
const tw = (s) => pixelTextWidth(s);
// Pixel text into the raster with a custom word gap (px between words; the font's own gap is 4).
function words(R, s, x, y, col, gap = 4) {
  const g = R.ctx(); let cx = x;
  for (const wd of String(s).split(' ')) { if (wd) { pixelText(g, wd, cx, y, col); cx += tw(wd) + gap; } }
  return cx - gap - x;
}
const wordsW = (s, gap = 4) => String(s).split(' ').filter(Boolean).reduce((a, wd) => a + tw(wd) + gap, -gap);
// Incised lettering: dark cut + a 1 px lit lower lip, as carved into lit stone.
function carve(R, s, x, y, dark, lip, gap = 4) { words(R, s, x, y + 1, lip, gap); words(R, s, x, y, dark, gap); }

// ------------------------------------------------------------------------------------ INSTITUTE
const PED = { peak: 24, base: 40, x0: 68, x1: 152, cx: 110 };
const rake = (x) => PED.peak + Math.round(Math.abs(x - PED.cx) * (PED.base - PED.peak) / (PED.cx - PED.x0));
const COLS = [74, 87, 133, 146]; // column centres: 87 / 133 sit right behind the goal arch's posts

// Returns where the frieze inscription landed (the glow pass haloes it).
function paintInstitute(R, env, C) {
  const { M, TL, BZ, BN } = C; const K = env.K; const { rect, dot } = R; const T = env.T;
  const hq = T.hq.institute;

  // ---- wing (x 0..65): wall, balustrade, entablature, windows, rustication
  rect(0, 40, 66, 72, M[5]);
  // upper floor ashlar (y 54..80): fine joints, staggered
  for (let y = 54; y < 81; y += 1) {
    const r = (y - 54) % 4; const off = Math.floor((y - 54) / 4) & 1 ? 5 : 0;
    if (r === 3) { rect(0, y, 66, 1, M[4]); continue; }
    for (let x = (9 - off + 10) % 10; x < 66; x += 10) dot(x, y, M[4]);
    if (r === 0) for (let x = 0; x < 66; x += 1) if (K.hash2(x, y, 3) < 0.25 && (x + off) % 10 !== 9) dot(x, y, M[6]);
  }
  // string course (y 81..83) and rusticated ground floor (y 84..111)
  rect(0, 81, 66, 1, M[9]); rect(0, 82, 66, 1, M[6]); rect(0, 83, 66, 1, M[2]);
  for (let y = 84; y < 112; y += 1) { // blocks 12 x 6: lit top-left bevel, shaded lower-right, deep channels
    const k = (y - 84) % 6; const course = Math.floor((y - 84) / 6); const off = course & 1 ? 6 : 0;
    if (k === 5) { rect(0, y, 66, 1, M[1]); continue; }
    rect(0, y, 66, 1, k === 0 ? M[5] : k === 4 ? M[3] : M[4]);
    for (let bx = -off; bx < 66; bx += 12) {
      dot(bx + 11, y, M[1]);
      if (k > 0) { dot(bx, y, M[5]); if (k < 4) dot(bx + 10, y, M[3]); }
      if (k > 0 && k < 4) { const hh = K.hash2(bx, course * 8 + k, 9); if (hh < 0.45) dot(bx + 2 + Math.floor(hh * 16), y, M[3]); }
    }
  }
  // corner quoins (x 0..3) up the upper floor
  for (let y = 54; y < 81; y += 1) { const q = Math.floor((y - 54) / 4); const wq = q & 1 ? 3 : 5; dot(0, y, M[7]); if ((y - 54) % 4 === 3) rect(0, y, wq, 1, M[3]); else rect(1, y, wq - 1, 1, M[6]); }
  // wing entablature: architrave 51..53, frieze 44..50, cornice 40..43 (continues over the portico)
  rect(0, 51, 66, 1, M[8]); rect(0, 52, 66, 1, M[6]); rect(0, 53, 66, 1, M[2]);
  rect(0, 44, 66, 7, M[7]); rect(0, 44, 66, 1, M[4]);
  // balustrade on the wing (y 30..39): rail, balusters with sky between, three pedestals with flask finials
  rect(0, 38, 66, 2, M[7]); rect(0, 39, 66, 1, M[5]);
  rect(0, 31, 66, 1, M[9]); rect(0, 32, 66, 1, M[6]);
  for (let x = 1; x < 64; x += 3) {
    if (x < 5 || (x >= 29 && x < 37) || x >= 60) continue;
    rect(x, 33, 2, 1, M[6]); dot(x, 34, M[8]); dot(x + 1, 34, M[5]); rect(x, 35, 2, 2, M[7]); dot(x + 1, 35, M[5]); dot(x + 1, 36, M[5]); rect(x, 37, 2, 1, M[5]);
  }
  for (const px0 of [0, 30, 61]) {
    rect(px0, 31, 5, 8, M[7]); rect(px0, 31, 5, 1, M[10]); rect(px0 + 4, 32, 1, 6, M[5]); rect(px0, 30, 5, 1, M[9]);
    // stone Erlenmeyer flask finial (y 24..29): neck, cone, base
    rect(px0 + 2, 24, 1, 2, M[8]); rect(px0 + 1, 24, 3, 1, M[9]);
    rect(px0 + 1, 26, 3, 1, M[8]); rect(px0, 27, 5, 1, M[8]); rect(px0, 28, 5, 1, M[7]); rect(px0, 29, 5, 1, M[6]);
    dot(px0 + 3, 26, M[6]); dot(px0 + 4, 27, M[6]); dot(px0 + 4, 28, M[5]);
  }

  // ---- portico (x 66..153)
  // cella wall in the porch shade, darker toward the ceiling
  rect(66, 54, 86, 3, M[1]); rect(66, 62, 86, 41, M[2]);
  for (let y = 57; y < 62; y += 1) for (let x = 66; x < 152; x += 1) dot(x, y, B4[((y & 3) << 2) | (x & 3)] > (y - 56) / 6 ? M[1] : M[2]);
  // antae (pilasters at both ends of the porch)
  rect(66, 54, 4, 49, M[6]); rect(66, 54, 1, 49, M[8]); rect(69, 54, 1, 49, M[4]);
  rect(150, 54, 2, 49, M[4]); rect(150, 54, 1, 49, M[6]);
  // tall slit windows between the outer column pairs
  for (const wx of [79, 138]) {
    rect(wx - 1, 61, 6, 36, M[1]);
    for (let y = 62; y < 96; y += 1) { const t = (y - 62) / 33; rect(wx, y, 4, 1, t < 0.3 ? TL[5] : t < 0.7 ? TL[6] : TL[7]); }
    rect(wx, 62, 4, 1, TL[4]); rect(wx + 3, 62, 1, 34, TL[5]);
    for (const ty of [73, 85]) rect(wx, ty, 4, 1, TL[2]);
    rect(wx - 1, 96, 6, 1, M[6]);
  }
  // doorway: surround, hood, lit lobby, open bronze leaves
  rect(93, 61, 34, 42, M[7]); rect(94, 62, 32, 41, M[5]); rect(95, 63, 30, 40, M[3]);
  rect(93, 61, 1, 42, M[9]); rect(126, 61, 1, 42, M[4]);
  rect(91, 58, 38, 1, M[10]); rect(91, 59, 38, 1, M[7]); rect(92, 60, 36, 1, M[3]);
  rect(92, 61, 2, 4, M[6]); rect(126, 61, 2, 4, M[5]); // consoles under the hood
  // lobby: back wall teal gradient, checker floor, the curve chart, a desk
  for (let y = 64; y < 103; y += 1) {
    const t = (y - 64) / 38;
    for (let x = 96; x < 124; x += 1) {
      const e = Math.abs(x - 109.5) / 14;
      const v = 3 + t * 3.2 - e * e * 1.6 + (K.bayer4(x, y) - 0.5) * 0.9;
      dot(x, y, TL[Math.max(1, Math.min(8, Math.round(v)))]);
    }
  }
  for (let y = 96; y < 103; y += 1) for (let x = 96; x < 124; x += 1) if ((((x + (y >> 1)) >> 1) + (y >> 1)) & 1) dot(x, y, TL[Math.min(7, 5 + ((y - 96) >> 2))]);
  rect(96, 95, 28, 1, TL[4]);
  // the curve chart on the back wall (visible under the arch's lintel)
  rect(103, 74, 14, 11, BZ[4]); rect(104, 75, 12, 9, '#cfe9e0');
  for (let i = 0; i < 12; i += 1) { const yy = 83 - Math.round(Math.pow(i / 11, 2.6) * 7); dot(104 + i, yy, '#e0504a'); }
  rect(104, 79, 12, 1, '#7fb8b0'); // capacity line
  // reception desk
  rect(101, 89, 18, 6, M[9]); rect(101, 89, 18, 1, M[11]); rect(101, 94, 18, 1, M[6]); rect(101, 91, 18, 1, TL[5]);
  // bronze door leaves swung open
  for (const [lx, dir] of [[96, 1], [121, -1]]) {
    rect(lx, 64, 3, 39, BZ[1]); rect(dir > 0 ? lx : lx + 2, 64, 1, 39, BZ[3]); rect(dir > 0 ? lx + 2 : lx, 64, 1, 39, TL[4]);
    for (const py of [70, 84, 97]) rect(lx, py, 3, 1, BZ[0]);
    for (const py of [71, 85, 98]) dot(lx + 1, py, BZ[4]);
  }
  // portico entablature + pediment
  rect(66, 51, 88, 1, M[9]); rect(66, 52, 88, 1, M[7]); rect(66, 53, 88, 1, M[3]); // architrave
  rect(66, 44, 88, 7, M[4]); rect(66, 44, 88, 1, M[2]); rect(66, 50, 88, 1, M[6]); // frieze band, in the cornice's shadow
  for (let y = 0; y < 4; y += 1) rect(0, 40 + y, 154, 1, [M[10], M[7], M[5], M[2]][y]); // cornice, whole facade
  for (let x = 0; x < 154; x += 2) dot(x, 42, M[8]); // dentils
  for (let x = PED.x0; x <= PED.x1; x += 1) {
    const top = rake(x);
    for (let y = top + 2; y < PED.base; y += 1) dot(x, y, y < top + 4 ? M[2] : M[3]); // tympanum, shaded under the raking cornice
    dot(x, top, M[11]); dot(x, top + 1, M[7]);
  }
  rect(66, 38, 3, 2, M[9]); rect(151, 38, 3, 2, M[7]); // corner blocks (acroteria plinths)
  rect(23, 37, 4, 2, '#5a6276'); dot(27, 37, '#4a5064'); dot(27, 36, '#6a7288'); dot(28, 37, '#c8a050'); dot(22, 38, '#3e4458'); dot(25, 39, '#c87a5a'); // a pigeon on the cornice
  dot(67, 37, M[10]); dot(152, 37, M[8]);
  // TEAM FAUCI set into the tympanum (teal-lit letters), a small medallion at the apex
  const team = T.fit(hq.team, 40);
  const tx = Math.round(PED.cx - tw(team) / 2);
  pixelText(R.ctx(), team, tx, 35, TL[1]);
  pixelText(R.ctx(), team, tx, 34, '#dcfff8');
  rect(108, 28, 5, 3, TL[3]); rect(109, 27, 3, 5, TL[3]); dot(110, 28, TL[8]); rect(109, 29, 3, 1, TL[7]); rect(109, 30, 3, 1, TL[6]); // flask emblem
  // frieze: the name, halo-lit, under the pediment (word gap 3 when 4 does not fit the 86 px frieze)
  const ng = wordsW(hq.name, 4) > 84 ? 3 : 4; const name = wordsW(hq.name, ng) > 86 ? T.fit(hq.name, 86) : hq.name;
  const nx = Math.round(PED.cx - wordsW(name, ng) / 2);
  words(R, name, nx, 46, TL[1], ng); words(R, name, nx, 45, '#e6fff8', ng);
  rect(65, 44, 1, 7, M[4]); // the portico frieze projects from the wing's
  // wing frieze: a running meander
  const KEY = ['111110', '000010', '111010', '100010', '101111'];
  for (let x = 2; x < 64; x += 1) for (let j = 0; j < 5; j += 1) if (KEY[j][(x - 2) % 6] === '1') { dot(x, 45 + j, M[4]); if (j === 4 || KEY[j + 1][(x - 2) % 6] !== '1') dot(x, 46 + j, M[9]); }
  // cornerstone at the foot of the wing: the founding date, carved
  cornerstone(R, C, T, hq.plaque);

  // ---- columns (Ionic, 7 px shafts lit from the upper left)
  const shaft = [M[7], M[9], M[8], M[7], M[6], M[5], M[3]];
  for (const c of COLS) {
    for (let i = 0; i < 7; i += 1) rect(c - 3 + i, 58, 1, 42, shaft[i]);
    for (let y = 58; y < 100; y += 1) if ((y & 1) === 0) dot(c - 1, y, M[7]); // fluting hint
    rect(c - 3, 58, 7, 1, M[4]); rect(c - 2, 59, 5, 1, M[6]); // shadow under the capital
    // capital
    rect(c - 5, 54, 11, 1, M[10]);
    rect(c - 4, 55, 9, 1, M[8]); dot(c - 5, 55, M[9]); dot(c + 5, 55, M[6]);
    dot(c - 5, 56, M[6]); dot(c - 4, 56, M[3]); dot(c + 4, 56, M[3]); dot(c + 5, 56, M[4]); // volute eyes
    for (let i = -3; i <= 3; i += 1) dot(c + i, 56, i & 1 ? M[5] : M[8]);
    rect(c - 3, 57, 7, 1, M[6]);
    // base
    rect(c - 4, 100, 9, 1, M[8]); dot(c + 4, 100, M[5]);
    rect(c - 3, 101, 7, 1, M[4]);
    rect(c - 5, 102, 11, 1, M[8]); rect(c + 2, 102, 4, 1, M[6]);
  }
  // steps (y 103..111): lit treads, shaded risers
  for (let s = 0; s < 3; s += 1) {
    const y = 103 + s * 3; const x0 = 64; const x1 = 152;
    rect(x0, y, x1 - x0, 1, M[9]); rect(x0, y + 1, x1 - x0, 1, M[5]); rect(x0, y + 2, x1 - x0, 1, M[4]);
    rect(x0, y, 1, 3, M[6]);
  }

  // ---- the banner on the wing: TRUST / THE / SCIENCE / version
  const bx = 18; const bw = 31; const by = 55;
  rect(bx - 2, 54, bw + 4, 1, BZ[5]); rect(bx - 2, 55, bw + 4, 1, BZ[2]); dot(bx - 3, 54, BZ[6]); dot(bx + bw + 2, 54, BZ[6]); // rod + finials
  rect(bx + 2, 53, 1, 2, BZ[3]); rect(bx + bw - 3, 53, 1, 2, BZ[3]); // brackets
  for (let x = bx; x < bx + bw; x += 1) {
    const f = Math.sin((x - bx) * 0.62 + 0.7); const k = 2 + (f > 0.55 ? 1 : f < -0.6 ? -1 : 0); // hanging folds
    rect(x, by + 1, 1, 30, BN[k]);
    for (let y = 80; y < 86; y += 1) if (B4[((y & 3) << 2) | (x & 3)] < (y - 79) / 10) dot(x, y, BN[Math.max(0, k - 1)]);
  }
  rect(bx, by + 1, bw, 1, BN[4]); rect(bx, by + 2, bw, 1, BN[1]); rect(bx, by + 1, 1, 30, BN[1]); rect(bx + bw - 1, by + 1, 1, 30, BN[0]);
  // swallowtail
  for (let k = 0; k < 4; k += 1) {
    const yy = 86 + k; const notch = 3 + k * 3;
    rect(bx + k, yy, Math.floor(bw / 2) - Math.floor(notch / 2) - k, 1, BN[1]);
    rect(bx + Math.ceil(bw / 2) + Math.floor(notch / 2), yy, Math.floor(bw / 2) - Math.floor(notch / 2) - k, 1, BN[0]);
  }
  const bt = bannerWords(T);
  bt.lines.forEach((ln, i) => { const lx = Math.round(bx + (bw - tw(ln)) / 2); pixelText(R.ctx(), ln, lx, 60 + i * 6, BN[0]); pixelText(R.ctx(), ln, lx, 59 + i * 6, C.cream[3]); });
  versionBox(R, VER.x, VER.y, verText(bt.major, bt.minor), C);

  // ---- wing windows: tall lit lab windows upstairs
  for (const [wx, scene] of [[5, 'lab'], [54, 'doc']]) {
    rect(wx - 2, 56, 13, 1, M[10]); rect(wx - 1, 57, 11, 1, M[4]); // hood
    rect(wx - 1, 58, 11, 22, M[8]); rect(wx + 9, 58, 1, 22, M[4]); // surround
    for (let y = 59; y < 79; y += 1) { const t = (y - 59) / 19; rect(wx, y, 9, 1, t < 0.25 ? TL[5] : t < 0.6 ? TL[6] : TL[7]); }
    if (scene === 'lab') { // a rack of flasks in silhouette, one bubbling green
      for (const sy of [68, 76]) rect(wx, sy, 9, 1, TL[1]);
      for (const [fx, sy, k] of [[wx + 1, 68, 0], [wx + 6, 68, 1], [wx + 2, 76, 1], [wx + 7, 76, 0]]) {
        rect(fx, sy - 4, 1, 2, TL[1]); rect(fx - 1, sy - 2, 3, 2, k ? '#6fe08a' : TL[1]); if (k) dot(fx, sy - 5, '#bff5c8');
      }
    } else { // someone still at it: a silhouette with a clipboard
      rect(wx + 3, 63, 3, 3, TL[1]); rect(wx + 2, 66, 5, 13, TL[1]); rect(wx + 1, 68, 1, 6, TL[1]);
      rect(wx + 4, 67, 1, 12, '#cfe8e2'); rect(wx + 6, 70, 2, 3, '#e6f2ee'); dot(wx + 6, 69, TL[1]);
    }
    rect(wx + 4, 59, 1, 20, M[5]); rect(wx, 65, 9, 1, M[5]); rect(wx, 72, 9, 1, M[5]); // mullion + transoms
    rect(wx - 2, 79, 13, 1, M[10]); rect(wx - 2, 80, 13, 1, M[5]); // sill
  }

  // ---- guard booth (x 33..50) and the hand sanitizer on its museum plinth (x 52..63)
  booth(R, C);
  plinth(R, C);
  return { name: { x: nx, gap: ng, text: name } };
}

function cornerstone(R, C, T, text) {
  const { M } = C; const s = String(text || '').trim();
  const m = s.match(/^(EST\.?)\s+(.*)$/);
  const lines = (m ? [m[1], ...T.wrap(m[2], 7, 2)] : T.wrap(s, 7, 3)).map((l) => T.fit(l, 28));
  const h = lines.length * 6 + 3; const y0 = 107 - h;
  R.rect(1, y0, 31, h, M[7]); R.rect(1, y0, 31, 1, M[9]); R.rect(1, y0, 1, h, M[8]); R.rect(31, y0 + 1, 1, h - 1, M[4]); R.rect(2, y0 + h - 1, 29, 1, M[5]);
  R.rect(0, y0 - 1, 33, 1, M[2]);
  lines.forEach((l, i) => { const x = Math.round(16.5 - tw(l) / 2); carve(R, l, x, y0 + 2 + i * 6, M[3], M[9]); });
}

function bannerWords(T) {
  const hit = (T.data.billboards || []).find((s) => /TRUST THE SCIENCE/.test(s));
  const m = hit && hit.match(/V(\d+)\.(\d+)/);
  return { lines: TXT.banner, major: m ? +m[1] : 14, minor: m ? +m[2] : 2 };
}
const verText = (major, minor) => `V${major}.${minor}`;
const VER = { x: 22, y: 77 }; // the version patch on the banner (23 x 7)
function versionBox(R, x, y, s, C) { // 23 x 7: a darker patch with the version in signal yellow
  R.rect(x, y, 23, 7, C.BN[0]); R.rect(x, y, 23, 1, C.BN[1]);
  pixelText(R.ctx(), s, Math.round(x + (23 - tw(s)) / 2), y + 1, C.neon.yellow);
}

const GUARD = { x: 37, y: 97, w: 10, h: 8 }; // the guard's window pane
function booth(R, C) {
  const { M, TL } = C; const { rect, dot } = R;
  // a miniature of the institute: pediment roof on two pilasters
  for (let k = 0; k < 4; k += 1) rect(40 - k * 2, 89 + k, 4 + k * 4, 1, k === 3 ? M[10] : k === 0 ? M[9] : M[8]);
  for (let k = 1; k < 3; k += 1) rect(41 - k * 2 + 2, 89 + k, k * 4 - 2, 1, M[5]);
  rect(33, 93, 18, 1, M[11]); rect(33, 94, 18, 1, M[5]); rect(34, 95, 16, 1, M[2]);
  rect(34, 96, 16, 16, M[7]); rect(34, 96, 1, 16, M[9]); rect(48, 96, 2, 16, M[5]); rect(49, 96, 1, 16, M[4]);
  // window (warm desk lamp) + the guard
  rect(GUARD.x - 1, GUARD.y - 1, GUARD.w + 2, GUARD.h + 2, M[3]);
  guardFace(R, GUARD.x, GUARD.y, 0);
  rect(35, 105, 14, 1, M[11]); rect(35, 106, 14, 1, M[4]); // counter ledge
  rect(38, 107, 8, 5, M[6]); rect(40, 108, 4, 3, TL[4]); rect(41, 108, 2, 3, TL[6]); dot(41, 108, TL[8]); rect(41, 111, 2, 1, TL[3]); // teal shield badge
}
// The guard in his window (10 x 8): cap, face, mask, shoulders. look -1 / 0 / 1.
function guardFace(R, x, y, look) {
  const { rect, dot } = R;
  const cap = '#1e2a4a'; const skin = '#d9a07a'; const mask = '#d6ecf4'; const uni = '#26345a';
  for (let j = 0; j < 8; j += 1) rect(x, y + j, 10, 1, j < 3 ? '#7a6e58' : '#9a8a68'); // lamp-lit back wall
  dot(x + 8, y + 1, '#ffe6a8'); rect(x + 7, y + 2, 3, 1, '#c8a060'); // the desk lamp
  const hx = x + 3 + look;
  rect(hx, y, 5, 2, cap); dot(hx + 2, y, '#e0be7a'); // cap + badge
  rect(look < 0 ? hx - 1 : hx, y + 2, 6, 1, '#111827'); // visor, toward where he looks
  rect(hx, y + 3, 5, 2, skin);
  dot(hx + 1 + (look > 0 ? 1 : 0), y + 3, '#2a1a1a'); dot(hx + 3 + (look > 0 ? 1 : 0) - (look < 0 ? 1 : 0), y + 3, '#2a1a1a');
  rect(hx, y + 5, 5, 1, mask); dot(look < 0 ? hx + 4 : hx, y + 5, '#a8c4d0');
  rect(x + 1, y + 6, 8, 2, uni); rect(x + 2, y + 6, 6, 1, '#34447a'); dot(x + 3, y + 7, '#e0be7a'); // shoulders + badge
}

function plinth(R, C) {
  const { M, BZ } = C; const { rect, dot } = R;
  // museum plinth
  rect(52, 108, 12, 4, M[6]); rect(52, 108, 12, 1, M[9]); rect(60, 109, 4, 3, M[4]);
  rect(54, 101, 8, 7, M[7]); rect(54, 101, 1, 7, M[9]); rect(59, 101, 3, 7, M[5]);
  rect(56, 104, 3, 2, BZ[4]); dot(56, 104, BZ[6]); // little bronze label
  rect(53, 99, 10, 2, M[9]); rect(53, 99, 10, 1, M[11]); rect(60, 100, 3, 1, M[6]);
  // the exhibit: a pump bottle of hand sanitizer
  rect(55, 91, 6, 8, '#7fcfe0'); rect(55, 91, 1, 8, '#d8f6ff'); rect(56, 91, 1, 8, '#a8e6f2'); rect(60, 91, 1, 8, '#4f9fb8');
  rect(55, 94, 6, 3, '#eef6f6'); rect(57, 95, 2, 1, '#2ec4c6'); dot(60, 94, '#b0c4c8'); // label with a teal drop
  rect(56, 90, 4, 1, '#a8e6f2'); rect(57, 89, 2, 1, '#e8f4f6');
  rect(57, 88, 2, 1, '#f4fbfb'); rect(56, 87, 4, 1, '#ffffff'); rect(60, 87, 2, 1, '#dfe8ea'); // pump head + nozzle
  // spot lamp on the string course
  rect(57, 84, 2, 2, '#1a1e2a'); dot(57, 86, '#fff2d0');
  // velvet rope on brass stanchions
  for (const sx of [50, 65]) { rect(sx - 1, 99, 3, 1, BZ[5]); dot(sx, 98, BZ[6]); rect(sx, 100, 1, 10, BZ[4]); rect(sx - 1, 110, 3, 2, BZ[3]); }
  for (let x = 51; x < 65; x += 1) { const t = (x - 50.5) / 14.5; const yy = 101 + Math.round(Math.sin(t * Math.PI) * 3); dot(x, yy, '#c0384e'); dot(x, yy + 1, '#7a1830'); }
}

// ------------------------------------------------------------------------------------ ALLEY (x 152..159)
function paintAlley(R, env, C) {
  const { AL } = C; const K = env.K; const { rect, dot } = R;
  for (let y = 46; y < 112; y += 1) {
    const top = y < 54 ? 154 : 152;
    for (let x = top; x < 160; x += 1) {
      const v = 1.2 + (y - 46) / 66 * 1.6 + (K.bayer4(x, y) - 0.5) * 0.8 - (x === 152 || x === 159 ? 0.6 : 0);
      dot(x, y, AL[Math.max(0, Math.min(4, Math.round(v)))]);
    }
  }
  rect(154, 46, 6, 1, AL[5]); // the back building's ledge catches the sky
  rect(152, 58, 3, 4, '#6a5440'); dot(152, 58, '#8a6c4e'); // a far window down the alley
  rect(158, 83, 2, 3, AL[5]); dot(158, 83, '#56627c'); rect(158, 86, 2, 1, AL[1]); // the vent the steam comes out of
  // a kitchen door ajar at the back: warm light for the cat to sit against
  rect(152, 81, 4, 17, '#2a2018');
  for (let y = 82; y < 98; y += 1) rect(152, y, 4, 1, y < 86 ? '#8a5a32' : y < 92 ? '#b07440' : '#c98a4a');
  rect(155, 82, 1, 16, '#6a4428');
  // dumpster
  rect(149, 99, 7, 13, '#1d3634'); rect(149, 99, 7, 1, '#4d7672'); rect(149, 100, 7, 1, '#2a4a48'); rect(149, 104, 7, 1, '#162a29'); dot(149, 99, '#7aa8a0');
  rect(150, 106, 2, 2, '#2a4a48');
  // the stray cat on the lid, silhouetted against the door, with a tiny mask
  const fur = '#1b1922'; const rim = '#4a5470';
  for (const [x, y, w] of [[152, 89, 1], [154, 89, 1], [152, 90, 3], [152, 91, 3], [152, 92, 3], [153, 93, 1], [152, 94, 3], [151, 95, 5], [151, 96, 5], [151, 97, 5], [151, 98, 5]]) rect(x, y, w, 1, fur);
  dot(152, 91, '#d4f070'); dot(154, 91, '#d4f070'); // eyes
  rect(152, 92, 3, 1, '#e6f2f8'); // the tiny mask
  dot(154, 89, rim); dot(155, 95, rim); dot(155, 96, rim); // lamp light on the ear and flank
  dot(150, 97, fur); dot(149, 96, fur); dot(149, 95, fur); // tail up
  // a round bin tucked behind the lamp post
  rect(158, 103, 2, 9, '#2a3040'); rect(158, 103, 2, 1, '#4a5468');
}

// ------------------------------------------------------------------------------------ PLEXI PALACE (x 160..235)
function paintPlexi(R, env, C) {
  const { AM, PV } = C; const K = env.K; const { rect, dot } = R; const P = env.P;
  const x0 = 160; const x1 = 236;
  // anodized cladding y 58..111, panels with glossy sheen
  rect(x0, 58, 76, 54, PV[3]);
  for (let x = x0 + 2; x < x1 - 2; x += 1) {
    if ((x - x0) % 12 === 0) rect(x, 60, 1, 14, PV[1]);
    else if ((x - x0) % 12 === 1) rect(x, 60, 1, 14, PV[5]);
  }
  rect(x0 - 1, 58, 78, 1, PV[7]); rect(x0, 59, 76, 1, PV[5]); rect(x0, 60, 76, 1, PV[1]); // coping
  rect(x0, 58, 2, 54, PV[2]); rect(x1 - 2, 58, 2, 54, PV[1]); // party walls
  // battlements of clear acrylic: the "palace" (sky shows through, edges catch the light)
  for (let mx = x0; mx < x1 - 2; mx += 10) {
    if (mx > 188 && mx < 204) continue; // the crown stands in the middle
    if (mx >= 210 && mx < 230) continue; // the AC unit
    R.pass(mx, 52, 6, 6, (x, y, o) => { const d = R.d; d[o] += (170 - d[o]) * 0.25; d[o + 1] += (230 - d[o + 1]) * 0.25; d[o + 2] += (250 - d[o + 2]) * 0.28; });
    for (let y = 52; y < 58; y += 1) for (let x = mx; x < mx + 6; x += 1) if (!R.on(x, y)) R.over(x, y, 150, 220, 240, 0.22);
    rect(mx, 52, 6, 1, '#d6faff'); rect(mx, 52, 1, 6, '#9fe4f0'); rect(mx + 5, 53, 1, 5, '#4fa8bc'); dot(mx + 1, 53, '#ffffff');
  }
  // rooftop: AC unit, vent, the plexi crown
  rect(212, 50, 15, 8, AM[4]); rect(212, 50, 15, 1, AM[7]); rect(226, 51, 1, 7, AM[2]);
  for (let y = 52; y < 57; y += 1) rect(214, y, 7, 1, y & 1 ? AM[2] : AM[5]);
  rect(222, 52, 3, 4, AM[3]); dot(222, 52, AM[6]);
  rect(229, 53, 2, 5, AM[4]); rect(228, 52, 4, 1, AM[6]);
  // clear acrylic sign panel with edge-lit cyan lettering
  const sx0 = 168; const sw = 61; const sy0 = 63; const sh = 10;
  rect(x0 + 2, 62, 72, 12, AM[1]); rect(x0 + 2, 62, 72, 1, AM[4]); rect(x0 + 2, 73, 72, 1, AM[2]); // dark fascia
  R.pass(sx0, sy0, sw, sh, (x, y, o) => { const d = R.d; d[o] += (120 - d[o]) * 0.08; d[o + 1] += (200 - d[o + 1]) * 0.08; d[o + 2] += (220 - d[o + 2]) * 0.1; });
  rect(sx0, sy0, sw, 1, '#c6f8ff'); rect(sx0, sy0 + sh - 1, sw, 1, '#62cfe0'); rect(sx0, sy0, 1, sh, '#8fe6f2'); rect(sx0 + sw - 1, sy0, 1, sh, '#4fb4c8');
  for (const [bx, by] of [[sx0 + 2, sy0 + 2], [sx0 + sw - 3, sy0 + 2], [sx0 + 2, sy0 + sh - 3], [sx0 + sw - 3, sy0 + sh - 3]]) dot(bx, by, AM[8]);
  for (let i = 0; i < 4; i += 1) dot(sx0 + 40 + i, sy0 + 1 + i, '#e6fcff'); // a glint across the acrylic
  // the crown on the parapet (acrylic, cyan edges)
  const cx = 198;
  for (const [dx, dy] of [[-5, 0], [-5, -1], [-5, -2], [-5, -3], [-4, -2], [-3, -1], [-2, -2], [-1, -3], [0, -4], [1, -3], [2, -2], [3, -1], [4, -2], [5, -3], [5, -2], [5, -1], [5, 0]]) dot(cx + dx, 57 + dy, '#7fe9f6');
  rect(cx - 5, 57, 11, 1, '#bff6ff'); dot(cx, 52, '#e6fdff');
  // clear acrylic canopy (y 74..78) on tie rods: you see the cladding through it, its edges glow, rain beads on it
  rect(x0 + 1, 74, 74, 1, AM[6]);
  R.pass(x0, 75, 76, 3, (x, y, o) => { const d = R.d; const k = 0.34 - (y - 75) * 0.08; d[o] += (175 - d[o]) * k; d[o + 1] += (232 - d[o + 1]) * k; d[o + 2] += (250 - d[o + 2]) * k; });
  rect(x0, 78, 76, 1, '#d2f6fc'); rect(x0, 75, 1, 4, '#9fe0ec'); rect(x1 - 1, 75, 1, 4, '#6fbccc'); dot(x0, 78, '#ffffff'); dot(x1 - 1, 78, '#ffffff');
  for (let x = x0 + 3; x < x1 - 2; x += 1) { const h = K.hash2(x, 77, 41); if (h < 0.1) dot(x, 79, '#8fcfdf'); else if (h > 0.93) dot(x, 76, '#e6fbff'); } // drips + beads
  for (let i = 0; i < 4; i += 1) { R.over(x0 + 14 + i * 2, 75 + (i >> 1), 255, 255, 255, 0.45); R.over(x0 + 50 + i * 2, 75 + (i >> 1), 255, 255, 255, 0.3); }
  for (const rx of [163, 232]) { rect(rx, 63, 1, 12, AM[6]); dot(rx, 62, AM[8]); }
  // shopfront frame y 79..111
  rect(x0 + 2, 79, 2, 27, AM[5]); rect(217, 79, 3, 33, AM[5]); rect(x1 - 3, 79, 1, 33, AM[4]);
  rect(x0 + 2, 104, 56, 2, AM[6]); rect(x0 + 2, 105, 56, 1, AM[3]);
  rect(x0 + 2, 106, 56, 6, PV[2]); for (let x = x0 + 4; x < 216; x += 6) rect(x, 106, 1, 6, PV[1]); // stall riser panels
  // interior: dim cool shop, fluorescent tube, counter, cashier inside five nested plexi boxes
  for (let y = 79; y < 104; y += 1) rect(164, y, 53, 1, y < 81 ? '#3a5570' : y < 90 ? '#24384f' : '#1f3045');
  rect(168, 80, 44, 1, '#e8fdff'); rect(168, 79, 44, 1, '#4a6a84');
  // counter + register
  rect(165, 99, 40, 1, '#7a8ea6'); rect(165, 100, 40, 4, '#2c3e55'); rect(165, 103, 40, 1, '#223246');
  rect(188, 96, 5, 3, '#1a2232'); rect(189, 96, 3, 1, '#6fe08a');
  // the cashier, masked and face-shielded
  const cx2 = 182;
  rect(cx2 - 2, 88, 5, 2, '#4a3028'); rect(cx2 - 2, 90, 5, 3, '#c9926e'); dot(cx2 - 1, 91, '#2a1a1a'); dot(cx2 + 1, 91, '#2a1a1a');
  rect(cx2 - 2, 93, 5, 1, '#bcd6ec'); rect(cx2 - 4, 94, 9, 5, '#2a8f9a'); rect(cx2 - 4, 94, 9, 1, '#3aa8b2'); rect(cx2, 95, 1, 4, '#1f6f78');
  rect(cx2 - 3, 89, 7, 1, '#bfeaf4'); rect(cx2 - 3, 89, 1, 4, '#9fd8e6'); rect(cx2 + 3, 89, 1, 4, '#9fd8e6'); // face shield
  // ...inside five nested plexi boxes on the counter: bright edges, each layer hazes what is inside
  for (let k = 4; k >= 0; k -= 1) {
    const hw = 5 + k * 3; const top = 87 - k * 2; const bx = cx2 - hw; const bw = hw * 2 + 1; const bh = 99 - top;
    R.pass(bx, top, bw, bh, (x, y, o) => { const d = R.d; d[o] += (160 - d[o]) * 0.08; d[o + 1] += (215 - d[o + 1]) * 0.08; d[o + 2] += (235 - d[o + 2]) * 0.09; });
    const e = k & 1 ? '#8fc8da' : '#b4e4ee';
    rect(bx, top, bw, 1, e); rect(bx, top, 1, bh, e); rect(bx + bw - 1, top, 1, bh, P.mix(e, '#24384f', 0.3));
    rect(bx + 1, top + 1, bw - 2, 1, P.mix(e, '#24384f', 0.55));
    dot(bx, top, '#f0fdff'); dot(bx + bw - 1, top, '#d6f4fb');
  }
  for (let i = 0; i < 6; i += 1) R.over(cx2 + 7 + i, 82 + i, 230, 250, 255, 0.55); // glare streaks
  for (let i = 0; i < 4; i += 1) R.over(cx2 + 4 + i, 85 + i, 230, 250, 255, 0.35);
  // sneeze guards on display (bottom right) with price tags
  rect(201, 99, 15, 5, '#33465e'); rect(201, 99, 15, 1, '#7a8ea6');
  for (const [gx, gh] of [[203, 7], [210, 5]]) { rect(gx, 99 - gh, 1, gh, '#a8dcea'); rect(gx, 99 - gh, 4, 1, '#d6f4fb'); rect(gx + 4, 99 - gh + 1, 1, gh - 2, '#7fb8cc'); dot(gx + 2, 101, '#f4e9c9'); }
  // the window card, taped to the glass, top right
  const card = glareCard(env.T); const cl = env.T.wrap(card, 7, 2);
  const cw = Math.max(...cl.map(tw)) + 2; const ch = cl.length * 6 + 1; const ccx = 216 - cw;
  rect(ccx, 80, cw, ch, '#bdb197'); rect(ccx, 80, cw, 1, '#d8ccb0'); rect(ccx, 80 + ch - 1, cw, 1, '#8f8472');
  dot(ccx, 80, '#e6f6fa'); dot(ccx + cw - 1, 80, '#e6f6fa'); // tape
  cl.forEach((l, i) => pixelText(R.ctx(), l, Math.round(ccx + (cw - tw(l)) / 2), 81 + i * 6, '#2a2030'));
  // glass reflections: two faint diagonal sweeps
  for (const gx of [170, 206]) for (let i = 0; i < 16; i += 1) { const xx = gx + i; const yy = 103 - i; if (xx < 217 && yy > 89) R.over(xx, yy, 190, 235, 250, 0.18); }
  // door: aluminium frame, glass, push bar
  rect(220, 79, 13, 33, AM[5]); rect(222, 81, 9, 29, '#1f3045'); rect(222, 81, 9, 1, '#30465e');
  rect(222, 95, 9, 1, AM[7]); dot(231, 95, AM[8]); rect(222, 108, 9, 2, AM[4]);
  rect(224, 84, 5, 6, '#bdb197'); rect(225, 85, 3, 1, '#5a5048'); rect(225, 87, 3, 1, '#5a5048'); // hours sticker
  rect(223, 99, 7, 4, '#2b4058'); rect(223, 99, 7, 1, '#9fd8e6'); rect(223, 99, 1, 4, '#7fc4d4'); rect(225, 101, 3, 2, '#162232'); // a plexi pass-through slot
  for (let i = 0; i < 6; i += 1) R.over(223 + i, 104 - i * 2, 190, 235, 250, 0.2);
}
function glareCard(T) {
  const hit = (T.data.windowSigns || []).find((s) => /GLARE/.test(s));
  return hit || TXT.card;
}

// ------------------------------------------------------------------------------------ BOOSTER BAR (x 236..313)
function paintBooster(R, env, C) {
  const { BR, GW, AW, WM, BZ, M } = C; const K = env.K; const { rect, dot } = R;
  const x0 = 236; const x1 = 314;
  // brick (y 32..111) with soft mortar
  for (let y = 32; y < 112; y += 1) { // 4 x 1 bricks on 1 px mortar, every course shifted
    if (y & 1) { rect(x0, y, 78, 1, BR[2]); continue; }
    const row = y >> 1; const off = row & 1 ? 2 : 0;
    for (let jx = x0 - ((x0 + off) % 5); jx < x1; jx += 5) {
      const h1 = K.hash2(jx, row, 11);
      dot(jx, y, BR[2]);
      rect(Math.max(x0, jx + 1), y, Math.min(x1, jx + 5) - Math.max(x0, jx + 1), 1, BR[3 + (h1 < 0.2 ? 1 : 0) - (h1 > 0.88 ? 1 : 0)]);
      if (h1 > 0.4 && h1 < 0.5 && jx + 2 >= x0) dot(jx + 2, y, BR[5]); // a chipped, lighter brick face
    }
  }
  rect(x0, 32, 2, 80, BR[1]); rect(x1 - 2, 32, 2, 80, BR[0]);
  // bracketed sheet-metal cornice (y 32..37)
  rect(x0 - 1, 32, 79, 1, GW[6]); rect(x0 - 1, 33, 79, 2, GW[4]); rect(x0, 35, 78, 1, GW[2]);
  for (let x = x0; x < x1; x += 2) dot(x, 35, GW[4]);
  rect(x0, 36, 78, 1, GW[1]); rect(x0, 37, 78, 1, BR[1]);
  for (const bx of [x0 + 1, x0 + 37, x1 - 4]) { rect(bx, 35, 3, 4, GW[3]); dot(bx, 35, GW[5]); dot(bx + 1, 39, GW[2]); }
  // upstairs: the video-call window
  rect(242, 38, 41, 2, M[8]); rect(242, 39, 41, 1, M[5]); rect(261, 37, 3, 3, M[9]); // stone lintel + keystone
  rect(244, 40, 37, 19, '#0b1018');
  callGrid(R, CALL.x, CALL.y);
  rect(242, 59, 41, 1, M[9]); rect(242, 60, 41, 1, M[5]); // sill
  // the neon syringe-martini (cores; halo on its flicker group)
  martini(R, C);
  // shopfront cornice + black-glass fascia (sign band y 62..73)
  rect(x0 + 1, 61, 76, 1, GW[5]); rect(x0 + 2, 62, 74, 11, '#0a1114'); rect(x0 + 2, 62, 74, 1, BZ[4]); rect(x0 + 2, 72, 74, 1, GW[2]);
  for (const bx of [x0 + 4, x1 - 6]) dot(bx, 67, BZ[5]);
  // awning (y 73..81): canvas with folds and a scalloped valance
  rect(x0 + 1, 73, 76, 1, GW[4]);
  for (let y = 74; y < 79; y += 1) {
    for (let x = x0 + 1; x < x1 - 1; x += 1) {
      const f = (x - x0 + 2) % 8; const lv = 4 - Math.floor((y - 74) * 0.7) + (f === 0 ? 1 : f === 7 ? -1 : 0);
      dot(x, y, AW[Math.max(0, Math.min(5, lv - (K.bayer4(x, y) < ((y - 74) % 2) * 0.25 ? 1 : 0)))]);
    }
  }
  rect(x0 + 1, 79, 76, 1, '#d8cba8');
  for (let x = x0 + 1; x < x1 - 1; x += 1) { const f = (x - x0 + 2) % 8; dot(x, 80, AW[3]); if (f > 0 && f < 7) dot(x, 81, AW[2]); if (f > 1 && f < 6) dot(x, 82, AW[1]); }
  rect(x0, 83, 78, 1, '#0e1c1c');
  // shopfront woodwork y 83..111
  rect(x0, 83, 78, 29, GW[2]);
  rect(x0, 83, 4, 29, GW[3]); rect(x0, 83, 1, 29, GW[4]); rect(x1 - 4, 83, 4, 29, GW[3]); rect(x1 - 1, 83, 1, 29, GW[1]);
  rect(x0, 84, 4, 1, BZ[4]); rect(x1 - 4, 84, 4, 1, BZ[4]);
  // door (x 241..253) with a porthole and a brass kick plate
  rect(240, 83, 15, 29, GW[1]); rect(241, 84, 13, 28, GW[3]); rect(241, 84, 1, 28, GW[4]);
  rect(244, 87, 7, 7, GW[1]); rect(245, 88, 5, 5, WM[5]); rect(246, 88, 3, 1, WM[6]); rect(245, 90, 1, 1, WM[4]);
  dot(244, 87, GW[3]); dot(250, 87, GW[3]); dot(244, 93, GW[3]); dot(250, 93, GW[3]);
  rect(242, 106, 11, 4, BZ[3]); rect(242, 106, 11, 1, BZ[5]); dot(252, 98, BZ[6]);
  // window (x 257..309): the bar inside, warm
  rect(256, 83, 55, 23, GW[1]);
  for (let y = 84; y < 104; y += 1) rect(257, y, 53, 1, y < 88 ? WM[2] : y < 96 ? WM[1] : WM[2]);
  for (const sy of [88, 94]) { // back-bar shelves, bottles backlit
    rect(258, sy, 51, 1, WM[4]); rect(258, sy + 1, 51, 1, WM[6]);
    for (let x = 259; x < 308; x += 2) { if (K.hash2(x, sy, 5) < 0.25) continue; const hh = 2 + Math.floor(K.hash2(x, sy, 6) * 3); const col = ['#8fd8b0', '#e6a84e', '#a8f0ea', '#c87a5a', '#ffd389'][Math.floor(K.hash2(x, sy, 7) * 5)]; rect(x, sy - hh, 1, hh, col); dot(x, sy - hh, '#fff1c8'); }
  }
  for (const lx of [266, 283, 300]) { rect(lx, 83, 1, 2, '#2a1a12'); rect(lx - 1, 85, 3, 1, BZ[5]); dot(lx, 86, '#fff0c0'); } // pendants
  // bartender (shaking) at the right end of the counter
  rect(300, 87, 1, 3, '#c9c0b0'); rect(299, 86, 3, 1, '#e6e0d4'); // shaker held high
  rect(302, 88, 4, 4, '#b07a58'); rect(302, 88, 4, 1, '#2a1a14'); rect(302, 91, 4, 1, '#cfe0e8'); // head, hair, mask
  rect(301, 92, 6, 5, '#efe6d6'); rect(303, 92, 2, 5, '#1a1416'); rect(301, 90, 1, 3, '#b07a58'); // shirt + waistcoat, arm up
  rect(257, 97, 53, 1, WM[5]); rect(257, 98, 53, 6, WM[2]); rect(257, 103, 53, 1, WM[1]); // counter
  // punch card taped in the corner of the glass: 9 of 10 punched
  rect(298, 98, 11, 6, '#e6dcc2'); rect(298, 98, 11, 1, '#f6eed8'); dot(298, 98, '#c8e0e8'); dot(308, 98, '#c8e0e8');
  for (let i = 0; i < 10; i += 1) { const hx = 299 + (i % 5) * 2; const hy = 100 + Math.floor(i / 5) * 2; dot(hx, hy, i < 9 ? '#3a2a24' : '#ff5fa2'); }
  rect(256, 104, 55, 2, GW[4]); rect(256, 105, 55, 1, GW[1]); rect(256, 106, 55, 6, GW[2]);
  for (let x = 260; x < 309; x += 8) rect(x, 107, 6, 4, GW[3]);
  // the A-frame chalkboard on the sidewalk, in front of the window
  aframe(R, C, 258, 87);
}

// Video-call grid: 3 x 2 tiles of 11 x 8 with 1 px gutters. One frozen mid-sneeze; the cat is animated.
const CALL = { x: 245, y: 41 };
function callGrid(R, x, y) {
  const tiles = [tileBooks, tileTalker, tileSneeze, tileCat, tileBeach, tileDad];
  tiles.forEach((fn, i) => { const tx = x + (i % 3) * 12; const ty = y + Math.floor(i / 3) * 9; fn(R, tx, ty, 0); });
  // the active speaker's tile gets the highlight frame
  const ax = x + 12; const ay = y;
  R.rect(ax - 1, ay - 1, 13, 1, '#ffd23f'); R.rect(ax - 1, ay + 8, 13, 1, '#ffd23f'); R.rect(ax - 1, ay - 1, 1, 10, '#ffd23f'); R.rect(ax + 11, ay - 1, 1, 10, '#ffd23f');
}
function head(R, x, y, skin, hair, shirt, o = {}) { // a 5 px head on 9 px shoulders in an 11 x 8 tile, origin = tile top-left
  R.rect(x + 1, y + 6, 9, 2, shirt); R.rect(x + 2, y + 5, 7, 1, shirt);
  R.rect(x + 3, y + 1, 5, 5, skin);
  if (hair) R.rect(x + 3, y + 1, 5, 1, hair);
  R.dot(x + 4, y + 3, '#1a1418'); R.dot(x + 6, y + 3, '#1a1418');
  if (o.glasses) { R.rect(x + 3, y + 3, 5, 1, '#1a1418'); R.dot(x + 4, y + 3, '#cfe6f0'); R.dot(x + 6, y + 3, '#cfe6f0'); }
}
function tileBooks(R, x, y) {
  R.rect(x, y, 11, 8, '#4a3a30'); R.rect(x, y + 3, 11, 1, '#2e231d');
  for (let i = 0; i < 11; i += 1) R.dot(x + i, y + 2, ['#c85a4a', '#4a8ac8', '#e6c05a', '#6fb07a'][i % 4]);
  head(R, x, y, '#e0a888', '#3a2620', '#b0506a'); R.rect(x + 4, y, 3, 1, '#3a2620'); // bun
}
function tileTalker(R, x, y) { R.rect(x, y, 11, 8, '#c8b89a'); R.rect(x + 9, y + 2, 1, 4, '#5a8a4a'); R.dot(x + 8, y + 2, '#6fa85a'); head(R, x, y, '#c48866', null, '#4a6aa8', { glasses: 1 }); R.rect(x + 4, y + 5, 3, 1, '#7a3a3a'); }
function tileSneeze(R, x, y) {
  R.rect(x, y, 11, 8, '#6a7a8c');
  R.rect(x + 1, y + 6, 9, 2, '#8a6a9a'); R.rect(x + 2, y + 5, 7, 1, '#8a6a9a');
  R.rect(x + 2, y + 1, 6, 5, '#e0b090'); R.rect(x + 2, y + 1, 6, 1, '#6a4a3a'); // head tipped back
  R.rect(x + 3, y + 2, 2, 1, '#1a1418'); R.rect(x + 6, y + 2, 1, 1, '#1a1418'); // squeezed eyes
  R.rect(x + 4, y + 4, 3, 2, '#5a1a24'); // ah-
  R.dot(x + 8, y + 4, '#cfe6f0'); R.dot(x + 9, y + 3, '#cfe6f0'); R.dot(x + 9, y + 5, '#cfe6f0'); R.dot(x + 10, y + 4, '#a8c8d8'); // the spray, frozen mid-air
  R.rect(x, y + 2, 2, 1, '#6a7a8c'); R.rect(x + 2, y + 2, 7, 1, '#e0b090'); R.dot(x + 4, y + 2, '#1a1418'); R.dot(x + 7, y + 2, '#1a1418'); // a torn scanline
  R.rect(x + 1, y + 5, 2, 2, '#8a7a9a'); R.rect(x + 7, y + 6, 2, 1, '#c0a0b0'); // blocky frozen-frame artifacts
}
function tileCat(R, x, y, f = 0) {
  R.rect(x, y, 11, 8, '#2e3a4a'); R.rect(x, y + 6, 11, 2, '#3a4658');
  const c = '#d08848'; const cd = '#9a5a30';
  const ear = f === 2 ? 1 : 0;
  R.rect(x + 2, y + 2, 7, 6, c); R.dot(x + 2, y + 1 + ear, c); R.dot(x + 8, y + 1, c); R.dot(x + 2, y + ear, c); R.dot(x + 8, y, c);
  R.rect(x + 4, y + 2, 3, 1, cd); R.dot(x + 5, y + 3, cd);
  if (f === 1) { R.rect(x + 3, y + 4, 2, 1, '#5a3418'); R.rect(x + 6, y + 4, 2, 1, '#5a3418'); } else { R.dot(x + 3, y + 4, '#8fe06a'); R.dot(x + 7, y + 4, '#8fe06a'); R.dot(x + 4, y + 4, '#1a1418'); R.dot(x + 6, y + 4, '#1a1418'); }
  R.dot(x + 5, y + 5, '#ff8a9a');
  if (f === 3) R.rect(x + 4, y + 6, 3, 1, '#5a1a24'); else R.rect(x + 4, y + 6, 3, 1, '#e6b07a');
  R.dot(x + 1, y + 5, '#f0d0a0'); R.dot(x + 9, y + 5, '#f0d0a0');
}
function tileBeach(R, x, y) {
  R.rect(x, y, 11, 3, '#7ac8e8'); R.rect(x, y + 3, 11, 2, '#3a8ab8'); R.rect(x, y + 5, 11, 3, '#e8d090'); R.dot(x + 9, y + 1, '#fff0a0');
  head(R, x, y, '#a86a4a', '#1a1418', '#e06a4a');
  R.dot(x + 2, y + 2, '#3a8ab8'); R.dot(x + 8, y + 3, '#7ac8e8'); // virtual-background fringe eating the ears
}
function tileDad(R, x, y) {
  R.rect(x, y, 11, 8, '#181c26');
  R.rect(x + 3, y + 1, 5, 6, '#4a5a9a'); R.rect(x + 2, y + 2, 7, 4, '#4a5a9a');
  pixelText(R.ctx(), 'D', x + 4, y + 2, '#e6ecf8');
  R.dot(x + 9, y + 6, '#ff4d5a'); // muted
}

function martini(R, C) {
  const mint = C.neon.mint; const pink = C.neon.pink; const green = C.neon.green;
  const core = (c) => mixHex(c, '#ffffff', 0.45); const sh = (c) => mixHex(c, '#14101c', 0.6);
  const line = (pts, c) => { for (const [x, y] of pts) { R.dot(x, y + 1, sh(c)); } for (const [x, y] of pts) R.dot(x, y, core(c)); };
  // glass: rim, bowl sides, stem, foot, and the drink's surface
  const g = [];
  for (let x = 289; x <= 307; x += 1) g.push([x, 48]);
  for (let k = 1; k <= 8; k += 1) { g.push([289 + k, 48 + k]); g.push([307 - k, 48 + k]); }
  for (let y = 57; y <= 59; y += 1) g.push([298, y]);
  for (let x = 294; x <= 302; x += 1) g.push([x, 60]);
  line(g, mint);
  for (let x = 292; x <= 304; x += 1) R.dot(x, 51, mixHex(mint, '#2a3a40', 0.45));
  // the syringe stands in the drink like a cocktail pick: thumb rest, plunger, flange, barrel, needle
  const sx = 302;
  line([[sx - 2, 38], [sx - 1, 38], [sx, 38], [sx + 1, 38], [sx + 2, 38], [sx, 39]], pink);
  line([[sx - 3, 40], [sx - 2, 40], [sx - 1, 40], [sx, 40], [sx + 1, 40], [sx + 2, 40], [sx + 3, 40]], pink);
  for (let y = 41; y <= 47; y += 1) { R.dot(sx - 1, y, core(pink)); R.dot(sx + 1, y, core(pink)); R.dot(sx, y, y & 1 ? mixHex(pink, '#ffffff', 0.8) : mixHex(pink, '#3a1a2a', 0.35)); }
  R.dot(sx - 1, 48, sh(pink)); R.dot(sx + 1, 48, sh(pink));
  for (let y = 49; y <= 54; y += 1) R.dot(sx, y, '#eef8fa'); // needle into the drink
  R.dot(sx - 1, 53, core(green)); R.dot(sx - 2, 53, core(green)); R.dot(sx - 1, 54, sh(green)); R.dot(sx - 2, 54, core(green)); // the olive on the needle
}
const mixHex = (a, b, t) => { const n = parseInt(a.slice(1), 16); const m = parseInt(b.slice(1), 16); const f = (s) => Math.round(((n >> s) & 255) * (1 - t) + ((m >> s) & 255) * t); return `#${[16, 8, 0].map((s) => f(s).toString(16).padStart(2, '0')).join('')}`; };

function aframe(R, C, x, y) { // 39 x 25 chalkboard, legs hidden by the sidewalk
  const lines = TXT.chalk; const w = 39; const h = 25;
  R.rect(x, y, w, h, '#5a3a28'); R.rect(x, y, w, 1, '#8a5e3c'); R.rect(x, y, 1, h, '#7a5034');
  R.rect(x + 1, y + 1, w - 2, h - 1, '#1d2a26');
  for (let i = 0; i < 18; i += 1) R.dot(x + 2 + ((i * 7) % (w - 4)), y + 2 + ((i * 5) % (h - 3)), '#26352f'); // smudges
  lines.forEach((ln, i) => { const lx = Math.round(x + (w - tw(ln)) / 2); pixelText(R.ctx(), ln, lx, y + 2 + i * 6, i === 0 ? '#dfe6da' : '#aebcb2'); });
  R.rect(x + 3, y + 7, w - 6, 1, '#3e5048');
}

// ------------------------------------------------------------------------------------ light passes on the base
function paintLightBase(R, env, C) {
  const K = env.K; const { TL } = C;
  // floodlit from across the street: the upper facade glows, fading toward the base; sky light on top
  const rowA = new Float32Array(SH); const colA = new Float32Array(154);
  for (let y = 22; y < 92; y += 1) rowA[y] = 0.2 * Math.max(0, 1 - Math.abs(y - 44) / 40) + (y >= 30 && y < 60 ? 0.08 * (1 - (y - 30) / 30) : 0);
  for (let x = 0; x < 154; x += 1) colA[x] = 1 - 0.25 * Math.abs(x - 90) / 90;
  lightPass(R, K, 0, 22, 154, 70, '#d2eeee', (x, y) => rowA[y] * colA[x], { step: 0.04 });
  lightPass(R, K, 0, 84, 66, 28, '#141a2c', (x, y) => 0.42 * Math.pow((y - 84) / 28, 1.4), { step: 0.07, mode: 'mix' });
  lightPass(R, K, 66, 58, 86, 54, '#141a2c', (x, y) => (Math.abs(x - 110) > 22 ? 0.3 : 0) * Math.pow(Math.max(0, (y - 70) / 42), 1.3), { step: 0.06, mode: 'mix' });
  // the lobby lights the porch ceiling: teal on the capitals and the door hood
  lightPass(R, K, 66, 50, 86, 14, TL[6], ell(110, 60, 52, 12, 0.22, 1.2), { step: 0.05 });
  // the lobby's teal light on the steps, the door surround and the inner faces of the porch
  lightPass(R, K, 64, 56, 88, 56, TL[6], ell(110, 104, 46, 42, 0.3, 1.5), { step: 0.06 });
  // street lamps (heads at x 165 and x 323, y 50): cool light on the institute's east end, the plexi
  // parapet and the bar's east edge (their glow overlays live in the ground package)
  lightPass(R, K, 130, 24, 80, 60, env.P.lampAt(env.t(156)), ell(165, 50, 34, 30, 0.3, 1.8), { step: 0.06 });
  lightPass(R, K, 286, 24, 28, 60, env.P.lampAt(env.t(314)), ell(323, 52, 36, 30, 0.24, 1.8), { step: 0.06 });
  // plexi sign wash on the aluminium around it
  lightPass(R, K, 160, 56, 76, 22, '#5ff0ff', ell(198, 68, 46, 12, 0.12, 1.4), { step: 0.04 });
  // martini neon wash on the brick
  lightPass(R, K, 284, 36, 30, 26, '#ff5fa2', ell(302, 43, 12, 10, 0.12, 1.4), { step: 0.04 });
  lightPass(R, K, 280, 38, 34, 24, '#a8f0ea', ell(298, 54, 16, 10, 0.1, 1.4), { step: 0.04 });
  // booster sign wash on the awning top
  lightPass(R, K, 236, 72, 78, 6, '#a8f0ea', ell(275, 70, 40, 8, 0.12, 1.2), { step: 0.04 });
  // video-call screens light the lintel and sill
  for (const [yy, hh] of [[36, 4], [59, 3]]) lightPass(R, K, 240, yy, 46, hh, '#86a8ff', ell(262, 49, 26, 14, 0.2, 1.1), { step: 0.04 });
  // sanitizer spotlight on the plinth top and the wall behind
  lightPass(R, K, 48, 84, 20, 20, '#fff2d0', ell(58, 92, 8, 9, 0.35, 1.3), { step: 0.07 });
  // after the rain: wet glints on the ledges, streaks under the sills (not on what hangs or stands in front)
  const front = [[17, 53, 49, 91], [32, 89, 52, 112], [49, 83, 67, 112], [0, 87, 33, 107]];
  const clear = (x, y) => !front.some(([a, b, c, e]) => x >= a && x < c && y >= b && y < e);
  for (const [ga, gb, gy, s] of [[0, 154, 40, 1], [0, 66, 31, 2], [0, 66, 81, 3], [64, 152, 103, 4], [64, 152, 106, 5], [64, 152, 109, 6], [3, 16, 79, 7], [52, 65, 79, 8], [242, 283, 59, 9], [33, 51, 93, 10], [53, 63, 99, 11], [237, 313, 32, 12], [159, 236, 58, 13]]) {
    for (let x = ga; x < gb; x += 1) if (K.hash2(x, gy, s) < 0.13 && (s > 9 || clear(x, gy))) R.over(x, gy, 232, 252, 250, 0.75);
  }
  for (const [sa, sb, sy, len, s] of [[0, 66, 84, 10, 21], [0, 18, 82, 10, 22], [48, 66, 82, 8, 23], [3, 16, 81, 6, 24], [52, 65, 81, 6, 25], [0, 66, 54, 6, 26]]) {
    for (let x = sa; x < sb; x += 1) {
      if (K.hash2(x, sy, s) > 0.16) continue;
      const l = 3 + Math.floor(K.hash2(x, s, 3) * len);
      for (let j = 0; j < l; j += 1) if (clear(x, sy + j) && K.bayer4(x, sy + j) < 1 - j / l) R.over(x, sy + j, 20, 26, 44, 0.22);
    }
  }
}

// neon cores that must sit on top of the light passes
function paintNeonCores(R, env, C) {
  const { L, T } = env;
  const g = R.ctx();
  const pl = T.shop('plexi'); const pname = T.fit(pl.name, 66);
  L.neonText(g, env.flick('neon', SEED.plexi), pname, Math.round(160 + (76 - tw(pname)) / 2), 65, C.neon[pl.neon] || C.neon.cyan);
  const bo = T.shop('booster'); const bname = T.fit(bo.name, 70);
  L.neonText(g, env.flick('neon', SEED.booster), bname, Math.round(236 + (78 - tw(bname)) / 2), 65, C.neon[bo.neon] || C.neon.mint);
}

// ------------------------------------------------------------------------------------ glow overlays
function paintGlow(env, C, info) {
  const { L } = env; const g = env.glow; const { TL } = C;
  // institute
  L.bar(g, 96, 64, 28, 39, TL[6], 0.2, 6);
  L.glow(g, 110, 100, 26, TL[7], 0.2, { squash: 0.45 });
  L.spill(g, 96, 103, 28, 9, TL[7], 0.22, { spread: 0.6 });
  for (const wx of [79, 138]) L.bar(g, wx, 62, 4, 34, TL[7], 0.14, 3);
  for (const wx of [5, 54]) L.bar(g, wx, 59, 9, 20, TL[7], 0.16, 3);
  const team = env.T.fit(env.T.hq.institute.team, 40);
  L.haloText(g, team, Math.round(110 - tw(team) / 2), 34, TL[7], 1, 0.62, 3);
  L.glow(g, 110, 34, 30, TL[6], 0.16, { squash: 0.3 });
  L.glow(g, 110, 29, 5, TL[7], 0.35);
  const nm = info.name; let cx = nm.x;
  for (const wd of nm.text.split(' ').filter(Boolean)) { L.haloText(g, wd, cx, 45, TL[7], 1, 0.4, 2); cx += tw(wd) + nm.gap; }
  L.bar(g, 38, 97, 8, 6, '#ffe0a8', 0.12, 2);
  L.cone(g, 58, 86, 90, 70, 14, '#fff2d0', 0.3, { hold: 0.3 });
  L.glow(g, 58, 93, 6, '#e8fbff', 0.3);
  // alley cat's eyes
  L.glow(g, 153, 91, 3, '#d4f070', 0.35, { power: 2.5 });
  L.bar(g, 152, 82, 4, 16, '#ffb866', 0.12, 2);
  // plexi interior + tube
  L.bar(g, 164, 79, 53, 25, '#bfefff', 0.06, 3);
  L.bar(g, 168, 80, 44, 1, '#e8fdff', 0.3, 2);
  // booster: call screens, bar warmth, pendants, porthole
  L.bar(g, 245, 41, 35, 17, '#86a8ff', 0.2, 4);
  L.bar(g, 257, 84, 53, 20, '#ffbf6b', 0.08, 3);
  for (const lx of [266, 283, 300]) L.glow(g, lx, 87, 5, '#ffd090', 0.3);
  L.glow(g, 247, 90, 4, '#ffbf6b', 0.25);
}

function paintNeonGlow(env, C) {
  const { L } = env;
  const pf = env.flick('neon', SEED.plexi);
  L.bar(pf, 168, 63, 61, 10, C.neon.cyan, 0.1, 3);
  L.glow(pf, 198, 54, 8, C.neon.cyan, 0.3);
  const mf = env.flick('neonBad', SEED.martini);
  L.glow(mf, 298, 52, 15, C.neon.mint, 0.26);
  L.bar(mf, 301, 40, 3, 8, C.neon.pink, 0.4, 3);
  L.bar(mf, 300, 38, 5, 1, C.neon.pink, 0.3, 2);
  L.bar(mf, 289, 48, 19, 1, C.neon.mint, 0.35, 3);
  L.bar(mf, 298, 57, 1, 3, C.neon.mint, 0.35, 3);
  L.bar(mf, 294, 60, 9, 1, C.neon.mint, 0.3, 2);
}

// ------------------------------------------------------------------------------------ animated life (5 sprites)
function paintLife(env, C) {
  const T = env.T;
  // every sprite is one horizontal strip of frames (one canvas each)
  const strip = (fw, fh, n, draw) => { const R = raster(fw * n, fh); for (let i = 0; i < n; i += 1) draw(R, i * fw, i); return { canvas: R.canvas(), fw, fh }; };
  // 1. the banner's version number ticks up
  const bt = bannerWords(T);
  const ver = strip(23, 7, 12, (R, x, k) => { const minor = bt.minor + k; versionBox(R, x, 0, verText(bt.major + Math.floor(minor / 10), minor % 10), C); });
  env.sprite({ id: 'westA:version', frames: ver, x: VER.x, y: VER.y, fps: 0.55, order: 2 });
  // 2. the cat in the video call: idle, blink, ear flick, yawn
  const cat = strip(11, 8, 4, (R, x, f) => tileCat(R, x, 0, f));
  env.sprite({ id: 'westA:callcat', frames: cat, x: CALL.x, y: CALL.y + 9, fps: 3, seq: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2, 2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 3, 3, 3, 0, 0, 0], order: 2 });
  // 3. the guard keeps an eye on the sanitizer (frames: looking left, ahead, right)
  const guard = strip(GUARD.w, GUARD.h, 3, (R, x, i) => guardFace(R, x, 0, i - 1));
  env.sprite({ id: 'westA:guard', frames: guard, x: GUARD.x, y: GUARD.y, fps: 1.2, seq: [1, 1, 1, 2, 2, 2, 2, 2, 1, 1, 0, 1, 1, 2, 2, 2, 2, 2, 2] });
  // 4. the alley cat blinks (high only)
  const blink = strip(3, 1, 2, (R, x, f) => { if (f) { R.dot(x, 0, '#1b1922'); R.dot(x + 2, 0, '#1b1922'); } });
  env.sprite({ id: 'westA:alleycat', frames: blink, x: 152, y: 91, fps: 8, seq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0], quality: 'high' });
  // 5. steam out of the alley (high only)
  env.sprite({ id: 'westA:steam', frames: steamStrip(env.K), x: 149, y: 29, fps: 7, alpha: 0.75, quality: 'high', order: 1 });
}

function steamStrip(K) {
  const n = 8; const w = 16; const h = 56; // source at (10, 55); the wind leans it west
  const N = new Float32Array(w * h); // noise that tiles in y (period h): shifting it by h / n per frame loops seamlessly
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) N[y * w + x] = K.fbm(y / 8, x / 4, 31, 3, h / 8);
  const R = raster(w * n, h);
  for (let f = 0; f < n; f += 1) {
    const ph = f / n; const shift = f * (h / n); const fx = f * w;
    for (let y = 0; y < h; y += 1) {
      const rise = (h - 1 - y) / h; // 0 at the source, 1 at the top
      const cx = 10 - rise * 3.5 + Math.sin((rise * 3 - ph) * Math.PI * 2) * (0.5 + rise * 1.6);
      const rad = 1.2 + rise * 3.6;
      for (let x = 0; x < w; x += 1) {
        const dx = (x - cx) / rad; if (dx * dx > 1) continue;
        const n2 = N[((y + shift) % h) * w + x];
        let a = (1 - dx * dx) * (n2 - 0.22) * 2.6 * Math.min(1, (1 - rise) * 1.5) * Math.min(1, (h - y) / 6);
        if (y > h - 8) a *= (h - y) / 8;
        const q = Math.floor(a * 3 + B4[((y & 3) << 2) | (x & 3)]) / 3;
        if (q > 0) R.over(fx + x, y, 220, 238, 244, Math.min(0.9, q));
      }
    }
  }
  return { canvas: R.canvas(), fw: w, fh: h };
}

// ------------------------------------------------------------------------------------ entry point
export function paintWestA(ctx, env) {
  const C = palette(env.P);
  const R = raster(SW, SH);
  const info = paintInstitute(R, env, C);
  paintAlley(R, env, C);
  paintPlexi(R, env, C);
  paintBooster(R, env, C);
  paintLightBase(R, env, C);
  paintNeonCores(R, env, C);
  ctx.drawImage(R.canvas(), 0, 0);
  paintGlow(env, C, info);
  paintNeonGlow(env, C);
  paintLife(env, C);
}

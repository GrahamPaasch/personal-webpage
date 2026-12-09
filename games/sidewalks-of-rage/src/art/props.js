// Errand props, THE BANDWAGON and the goal arches: procedural pixel art on the 320x180 art-pixel grid.
// Contract: specs/007-v3-curve-heroes-skill/client-contracts.md, section `src/art/props.js`.
// Style (matches src/art/chars): #14101c outline, 4-tone hue-shifted ramps (cool shadow -> warm highlight), light
// from the upper left, chunky shapes, one joke per object. All coordinates below are INCLUSIVE art pixels.
import { makeCanvas, outline, pixelText, pixelTextWidth, OUTLINE } from './pixel.js';

const INK = OUTLINE;
// ramps: [deep shadow, shadow, base, highlight]
const TEAL = ['#0e5560', '#1a8f96', '#2ec4c6', '#8af0e6'];
const ORANGE = ['#7c3316', '#bd5a1c', '#f0842c', '#ffc27a'];
const WHITE = ['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff'];
const STEEL = ['#3a4258', '#6f7a92', '#a3aec4', '#dfe6f0'];
const IRON = ['#191a2c', '#2a2e48', '#444b6a', '#737c9e'];
const POST = ['#102a36', '#1b4654', '#2c6a74', '#56a09e'];
const NAVY = ['#141830', '#232a4a', '#36426c', '#5364a0'];
const WOOD = ['#4a2632', '#80473a', '#b97a45', '#e3b06a'];
const CARD = ['#6e4a3c', '#a87a50', '#d2a66c', '#efd09a'];
const PAPER = ['#8f8194', '#cdbfa6', '#f4e9c9', '#fffaea'];
const RED = ['#6a1632', '#a8243a', '#dc3c44', '#ff8a72'];
const GOLD = ['#8a5418', '#cc8a1e', '#ffd23f', '#fff4a8'];
const GREEN = ['#1a6a5a', '#2a9a6c', '#4fd68a', '#b4f7c4'];
const BLUE = ['#243a8c', '#3a6ad0', '#62a4f4', '#b4dcff'];
const ICE = ['#4a68b0', '#86b4e6', '#c4e6fa', '#f2fcff'];
const PINK = ['#9c3068', '#e0589a', '#ff94c0', '#ffd4e4'];
const MASK = ['#3f6cb4', '#6c9ede', '#a4ccf4', '#dcefff'];
const SHADOW = 'rgba(20,16,28,0.34)';

// ---- primitives -------------------------------------------------------------------------------------------------
const R = (g, x0, y0, x1, y1, c) => { g.fillStyle = c; g.fillRect(x0, y0, x1 - x0 + 1, y1 - y0 + 1); };
const P = (g, x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
const H = (g, x0, x1, y, c) => R(g, x0, y, x1, y, c);
const V = (g, x, y0, y1, c) => R(g, x, y0, x, y1, c);
const cut = (g, ...pts) => { for (let i = 0; i < pts.length; i += 2) g.clearRect(pts[i], pts[i + 1], 1, 1); };

// ellipse inscribed in the box x0..x1, y0..y1 (odd or even sizes, always symmetric)
function oval(g, x0, y0, x1, y1, c) {
  const rx = (x1 - x0 + 1) / 2; const ry = (y1 - y0 + 1) / 2;
  const cx = x0 + rx; const cy = y0 + ry;
  g.fillStyle = c;
  for (let y = y0; y <= y1; y += 1) {
    const t = (y + 0.5 - cy) / ry;
    const hw = rx * Math.sqrt(Math.max(0, 1 - t * t));
    const xa = Math.floor(cx - hw + 0.5); const xb = Math.ceil(cx + hw - 0.5) - 1;
    if (xb >= xa) g.fillRect(xa, y, xb - xa + 1, 1);
  }
}
const disc = (g, cx, cy, r, c) => oval(g, cx - r, cy - r, cx + r, cy + r, c);

// flat-fronted slab: lit top and left edges, shaded right and bottom edges
function slab(g, x0, y0, x1, y1, m) {
  R(g, x0, y0, x1, y1, m[2]);
  H(g, x0, x1, y0, m[3]); V(g, x0, y0, y1, m[3]);
  V(g, x1, y0, y1, m[1]); H(g, x0, x1, y1, m[1]);
  P(g, x1, y1, m[0]);
}
// upright cylinder shaded across its width
function tubeV(g, x0, y0, x1, y1, m) {
  const w = x1 - x0 + 1;
  for (let i = 0; i < w; i += 1) {
    const t = (i + 0.5) / w;
    V(g, x0 + i, y0, y1, t < 0.14 && w > 3 ? m[2] : t < 0.4 ? m[3] : t < 0.68 ? m[2] : t < 0.9 || w < 5 ? m[1] : m[0]);
  }
}
// lying cylinder shaded down its height
function tubeH(g, x0, y0, x1, y1, m) {
  const h = y1 - y0 + 1;
  for (let i = 0; i < h; i += 1) {
    const t = (i + 0.5) / h;
    H(g, x0, x1, y0 + i, t < 0.3 ? m[3] : t < 0.62 ? m[2] : t < 0.88 || h < 5 ? m[1] : m[0]);
  }
}
// bitmap from strings: pal maps a character to a colour, anything else is transparent
function stamp(g, x, y, rows, pal) {
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i += 1) if (pal[row[i]]) P(g, x + i, y + j, pal[row[i]]); });
}
const text = (g, s, x, y, c) => pixelText(g, s, x, y, c);
const textC = (g, s, x0, x1, y, c) => pixelText(g, s, x0 + Math.floor((x1 - x0 + 1 - pixelTextWidth(s)) / 2), y, c);
// paint BEHIND what is already there (ground shadows, floor stickers, glows): call after outline()
function under(g, fn) { g.save(); g.globalCompositeOperation = 'destination-over'; fn(); g.restore(); }
// shaded ball / egg inscribed in a box
function orb(g, x0, y0, x1, y1, m) {
  const rx = (x1 - x0 + 1) / 2; const ry = (y1 - y0 + 1) / 2;
  const cx = x0 + rx; const cy = y0 + ry;
  for (let y = y0; y <= y1; y += 1) {
    const t = (y + 0.5 - cy) / ry;
    const hw = rx * Math.sqrt(Math.max(0, 1 - t * t));
    const xa = Math.floor(cx - hw + 0.5); const xb = Math.ceil(cx + hw - 0.5) - 1;
    for (let x = xa; x <= xb; x += 1) {
      const d = Math.hypot((x + 0.5 - cx) / rx + 0.4, t + 0.45);
      P(g, x, y, d < 0.34 ? m[3] : d < 1.02 ? m[2] : d < 1.36 ? m[1] : m[0]);
    }
  }
}
// paint only where something is already drawn (details clipped to a shape)
function atop(g, fn) { g.save(); g.globalCompositeOperation = 'source-atop'; fn(); g.restore(); }
const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;

// ---- errand props -----------------------------------------------------------------------------------------------
// 44 x 52 canvas. The lowest solid row is BASE, its outline lands on BASE + 1 (= ay, like the fighters' AY) and the
// rows below hold the baked contact shadow.
const PW = 44; const PH = 52; const BASE = 48;

// Fauci 0: rapid-test kiosk. Giant swab parked in a bucket; "RESULTS IN 15 MIN-ISH".
function testKiosk(g, used) {
  // carcass + plinth
  R(g, 2, 9, 32, 47, WHITE[2]); V(g, 2, 9, 47, WHITE[3]); V(g, 32, 9, 47, WHITE[1]);
  H(g, 2, 32, 48, TEAL[0]);
  // header board
  R(g, 6, 1, 28, 7, TEAL[2]); H(g, 6, 28, 1, TEAL[3]); H(g, 6, 28, 7, TEAL[1]); V(g, 28, 1, 7, TEAL[1]);
  V(g, 9, 2, 6, WHITE[3]); H(g, 7, 11, 4, WHITE[3]);
  text(g, 'TEST', 13, 2, PAPER[3]);
  // striped awning with a scalloped hem
  for (let x = 1; x <= 33; x += 1) {
    const m = Math.floor((x - 1) / 3) % 2 === 0 ? TEAL : WHITE;
    P(g, x, 8, m[3]); V(g, x, 9, 12, m[2]); P(g, x, 13, m[1]);
    if ((x - 1) % 3 === 1) P(g, x, 14, m[1]);
  }
  // window
  R(g, 5, 15, 29, 24, NAVY[0]);
  if (!used) {
    R(g, 5, 16, 29, 24, NAVY[1]); H(g, 5, 29, 15, NAVY[0]);
    // hourglass
    H(g, 7, 11, 17, WOOD[3]); H(g, 7, 11, 24, WOOD[2]);
    R(g, 8, 18, 10, 19, ICE[3]); P(g, 9, 20, ICE[2]); P(g, 9, 21, ICE[2]); R(g, 8, 22, 10, 23, ICE[3]);
    P(g, 9, 19, GOLD[2]); P(g, 9, 21, GOLD[1]); H(g, 8, 10, 23, GOLD[2]); P(g, 9, 22, GOLD[2]);
    // the test cassette: one line (squint)
    R(g, 14, 16, 19, 24, WHITE[3]); V(g, 19, 16, 24, WHITE[1]); cut(g, 14, 16, 19, 16);
    R(g, 16, 18, 17, 21, ICE[2]); H(g, 16, 17, 19, RED[2]); H(g, 16, 17, 23, NAVY[2]);
    // box of kits
    slab(g, 22, 19, 28, 24, TEAL); V(g, 25, 20, 22, WHITE[3]); H(g, 24, 26, 21, WHITE[3]);
  } else {
    for (let y = 15; y <= 24; y += 1) H(g, 5, 29, y, y % 2 ? STEEL[2] : STEEL[1]);
    H(g, 5, 29, 15, STEEL[0]); H(g, 5, 29, 16, STEEL[3]);
    R(g, 15, 23, 19, 24, STEEL[0]); H(g, 16, 18, 23, STEEL[3]);
  }
  // counter
  H(g, 1, 33, 25, WHITE[3]); H(g, 1, 33, 26, WHITE[1]);
  // the sign
  R(g, 2, 27, 32, 47, TEAL[1]); V(g, 2, 27, 47, TEAL[2]); H(g, 2, 32, 47, TEAL[0]); V(g, 32, 27, 47, TEAL[0]);
  R(g, 3, 28, 31, 46, PAPER[2]); H(g, 3, 31, 28, PAPER[1]);
  text(g, 'RESULTS', 4, 29, INK);
  if (!used) {
    text(g, 'IN', 8, 35, INK); text(g, '15', 20, 35, TEAL[0]);
    text(g, 'MIN', 4, 41, INK); text(g, '-ISH', 16, 42, RED[2]);
  } else {
    text(g, 'PENDING', 4, 35, RED[2]);
    H(g, 8, 12, 41, WOOD[1]); H(g, 8, 12, 45, WOOD[1]); H(g, 9, 11, 42, GOLD[1]); P(g, 10, 43, GOLD[1]); H(g, 9, 11, 44, GOLD[1]);
    P(g, 16, 45, INK); P(g, 20, 45, INK); P(g, 24, 45, INK);
  }
  // swab bucket (and, when stocked, the swab)
  H(g, 36, 42, 42, TEAL[3]); R(g, 37, 43, 41, 48, TEAL[2]); V(g, 41, 43, 48, TEAL[1]); H(g, 37, 41, 45, WHITE[3]); P(g, 41, 45, WHITE[1]);
  if (!used) {
    V(g, 39, 9, 41, PAPER[3]); V(g, 40, 9, 41, PAPER[1]);
    R(g, 37, 2, 42, 7, WHITE[3]); H(g, 38, 41, 1, WHITE[3]); H(g, 38, 41, 8, WHITE[1]);
    V(g, 42, 3, 7, WHITE[1]); V(g, 41, 5, 7, WHITE[2]); P(g, 41, 8, WHITE[0]); P(g, 42, 7, WHITE[0]);
  } else {
    H(g, 37, 41, 43, TEAL[0]);
  }
}

// Fauci 1: pop-up vaccine tent. Cooler of doses on ice and the real draw: FREE DONUT.
function vaxTent(g, used) {
  // back wall in the canopy's shade
  R(g, 3, 19, 40, 48, WHITE[1]); R(g, 3, 19, 40, 20, WHITE[0]);
  // canopy: lit west face, shaded east face, two teal gores
  for (let y = 3; y <= 11; y += 1) {
    const hw = 1 + Math.round(((y - 3) * 19) / 8);
    for (let x = 21 - hw; x <= 22 + hw; x += 1) {
      const u = Math.abs(x - 21.5) / (hw + 0.5);
      const m = u > 0.4 && u < 0.76 ? TEAL : WHITE;
      P(g, x, y, x < 22 ? (m === WHITE && y < 11 ? m[3] : m[2]) : m[1]);
    }
  }
  R(g, 21, 1, 22, 2, TEAL[2]); P(g, 21, 1, TEAL[3]); P(g, 22, 2, TEAL[1]);
  // valance
  R(g, 1, 12, 42, 18, TEAL[2]); H(g, 1, 42, 12, TEAL[3]); H(g, 1, 42, 18, TEAL[1]); V(g, 42, 12, 18, TEAL[1]);
  textC(g, 'VACCINES', 1, 42, 13, PAPER[3]);
  // legs
  tubeV(g, 1, 19, 2, 48, STEEL); tubeV(g, 41, 19, 42, 48, STEEL);
  if (!used) {
    R(g, 3, 34, 40, 48, NAVY[2]);
    // cooler: doses on ice
    slab(g, 7, 25, 21, 31, TEAL); H(g, 7, 21, 24, WHITE[3]); P(g, 21, 24, WHITE[1]);
    V(g, 14, 26, 30, WHITE[3]); H(g, 12, 16, 28, WHITE[3]);
    H(g, 8, 20, 23, ICE[2]); H(g, 9, 12, 22, ICE[2]); H(g, 15, 19, 22, ICE[2]);
    P(g, 9, 22, ICE[3]); P(g, 11, 23, ICE[3]); P(g, 16, 22, ICE[3]); P(g, 19, 23, ICE[3]); P(g, 13, 23, ICE[1]); P(g, 18, 22, ICE[1]);
    R(g, 10, 18, 11, 21, ICE[3]); R(g, 10, 20, 11, 21, GREEN[2]); H(g, 9, 12, 17, STEEL[3]); V(g, 10, 15, 16, STEEL[1]); H(g, 9, 11, 14, TEAL[2]);
    R(g, 16, 19, 18, 21, ICE[3]); R(g, 16, 20, 18, 21, GREEN[2]); H(g, 16, 18, 18, STEEL[1]);
    // box of donuts
    R(g, 25, 21, 37, 26, PINK[1]); H(g, 25, 37, 21, PINK[2]);
    slab(g, 25, 28, 37, 31, PINK);
    [PINK[3], WOOD[1], GOLD[2]].forEach((c, i) => { const x = 26 + i * 4; R(g, x, 25, x + 2, 26, c); H(g, x, x + 2, 27, CARD[2]); P(g, x + 1, 26, PINK[0]); });
    // table + the sign that does the recruiting
    H(g, 4, 39, 32, WHITE[3]); H(g, 4, 39, 33, WHITE[1]);
    R(g, 6, 34, 37, 46, PAPER[2]); H(g, 6, 37, 34, PAPER[1]); V(g, 37, 34, 46, PAPER[1]);
    text(g, 'FREE', 8, 35, RED[2]); text(g, 'DONUT', 8, 41, PINK[0]);
    donut(g, 32, 40);
    V(g, 7, 47, 48, STEEL[1]); V(g, 36, 47, 48, STEEL[1]);
  } else {
    // flap zipped shut
    R(g, 3, 19, 40, 46, WHITE[2]); R(g, 3, 19, 40, 20, WHITE[1]);
    for (const x of [8, 14, 28, 35]) { V(g, x, 21, 46, WHITE[1]); V(g, x + 1, 21, 46, WHITE[3]); }
    for (let y = 21; y <= 46; y += 1) P(g, 21, y, y % 2 ? STEEL[1] : STEEL[3]);
    V(g, 22, 21, 46, WHITE[1]);
    H(g, 3, 40, 46, WHITE[1]); R(g, 3, 47, 40, 48, NAVY[1]);
    R(g, 9, 25, 34, 39, PAPER[2]); H(g, 9, 34, 25, PAPER[3]); H(g, 9, 34, 39, PAPER[1]); V(g, 34, 25, 39, PAPER[1]);
    textC(g, 'OUT OF', 9, 34, 27, INK); textC(g, 'DONUTS', 9, 34, 33, PINK[0]);
    R(g, 8, 24, 11, 25, GOLD[2]); R(g, 32, 24, 35, 25, GOLD[2]);
  }
}
// 9 x 9 frosted donut centred on (cx, cy)
function donut(g, cx, cy) {
  disc(g, cx, cy, 4, CARD[2]);
  oval(g, cx - 4, cy - 4, cx + 4, cy + 2, PINK[2]);
  P(g, cx - 3, cy + 3, PINK[2]); P(g, cx + 1, cy + 3, PINK[2]); H(g, cx - 2, cx + 2, cy + 4, CARD[1]);
  H(g, cx - 2, cx - 1, cy - 3, PINK[3]); P(g, cx - 3, cy - 2, PINK[3]);
  R(g, cx - 1, cy - 1, cx + 1, cy + 1, PAPER[2]); H(g, cx - 1, cx + 1, cy - 1, CARD[1]);
  P(g, cx + 2, cy - 2, TEAL[2]); P(g, cx - 3, cy, GOLD[2]); P(g, cx + 3, cy, WHITE[3]); P(g, cx, cy - 3, GOLD[2]); P(g, cx + 2, cy + 2, TEAL[2]); P(g, cx - 2, cy + 2, WHITE[3]);
}

// Fauci 2: hand-sanitizer station. One comically large pump bottle and the dots you are told to stand on.
const GLASS = ['#7fa8c8', '#b2d6e6', '#def3f5', '#ffffff'];
function sanitizer(g, used) {
  const d = used ? 3 : 0; // pressed dry: the pump head stays down
  R(g, 15, 1 + d, 27, 4 + d, WHITE[2]); H(g, 16, 26, 1 + d, WHITE[3]); H(g, 15, 27, 4 + d, WHITE[1]); cut(g, 15, 1 + d, 27, 1 + d);
  R(g, 5, 2 + d, 14, 3 + d, WHITE[2]); H(g, 5, 14, 2 + d, WHITE[3]); R(g, 5, 4 + d, 6, 5 + d, WHITE[1]);
  if (!used) { R(g, 20, 5, 22, 8, WHITE[1]); V(g, 20, 5, 8, WHITE[2]); }
  tubeV(g, 17, 9, 25, 12, WHITE); for (const x of [19, 21, 23]) V(g, x, 10, 12, WHITE[1]);
  // bottle and gel
  const top = used ? 43 : 15;
  for (let y = 13; y <= 46; y += 1) {
    const [x0, x1] = { 13: [15, 27], 14: [12, 30], 15: [10, 32], 16: [9, 33], 46: [9, 33] }[y] || [8, 34];
    const m = y >= top ? TEAL : GLASS;
    H(g, x0, x1, y, m[2]); H(g, x1 - 2, x1, y, m[1]); P(g, x1, y, m === TEAL ? m[0] : m[1]);
    if (y > 15) P(g, x0 + 2, y, m[3]);
    if (y === top) H(g, x0 + 1, x1 - 1, y, TEAL[3]);
    if (y === 46) H(g, x0, x1, y, m[1]);
  }
  if (!used) { P(g, 14, 18, TEAL[3]); P(g, 27, 17, TEAL[3]); P(g, 22, 18, TEAL[3]); P(g, 18, 44, TEAL[3]); P(g, 28, 45, TEAL[3]); }
  // label
  R(g, 10, 20, 32, 42, WHITE[3]); H(g, 10, 32, 21, TEAL[1]); H(g, 10, 32, 41, TEAL[1]); V(g, 32, 20, 42, WHITE[1]);
  text(g, 'KILLS', 12, 23, INK); text(g, '99.9%', 12, 29, TEAL[0]); text(g, 'OF', 11, 35, RED[2]); text(g, 'FUN', 20, 35, RED[2]);
  if (!used) { P(g, 5, 6, TEAL[3]); R(g, 5, 7, 6, 8, TEAL[2]); P(g, 5, 7, TEAL[3]); } else {
    V(g, 16, 10, 12, RED[1]); V(g, 26, 10, 12, RED[1]);
    R(g, 11, 13, 31, 19, PAPER[2]); H(g, 11, 31, 13, PAPER[3]); H(g, 11, 31, 19, PAPER[1]);
    text(g, 'EMPTY', 12, 14, RED[2]);
  }
  return {
    shadow: [[6, 37]],
    floor: (c) => { for (const x of [0, 33]) { oval(c, x, 45, x + 10, 48, TEAL[0]); oval(c, x, 45, x + 10, 47, TEAL[2]); H(c, x + 3, x + 4, 46, WHITE[3]); H(c, x + 6, x + 7, 46, WHITE[3]); } }
  };
}

// Fauci 3: mask dispenser on a lamppost. Even the lamp masks up; when the box is empty it dozes off.
const LAMP_ON = ['#f0a030', '#ffd23f', '#fff4a8', '#ffffff'];
const LAMP_OFF = ['#4a5878', '#7f8cab', '#b4bfd6', '#e4eaf4'];
function maskPost(g, used) {
  // post and foot
  tubeV(g, 20, 14, 23, 43, POST); tubeV(g, 18, 42, 25, 44, POST); tubeV(g, 16, 45, 27, 48, POST); H(g, 16, 27, 45, POST[3]);
  R(g, 18, 14, 25, 15, POST[2]); H(g, 18, 25, 14, POST[3]); P(g, 25, 15, POST[1]);
  // lamp
  R(g, 19, 1, 24, 2, POST[1]); H(g, 19, 23, 1, POST[3]);
  orb(g, 16, 3, 27, 13, used ? LAMP_OFF : LAMP_ON);
  atop(g, () => { R(g, 16, 8, 27, 13, MASK[2]); H(g, 16, 27, 8, WHITE[3]); H(g, 16, 27, 10, MASK[1]); H(g, 16, 27, 12, MASK[1]); R(g, 25, 9, 27, 13, MASK[1]); H(g, 16, 27, 13, MASK[0]); });
  V(g, 16, 5, 7, WHITE[3]); V(g, 27, 5, 7, WHITE[1]);
  if (!used) { R(g, 19, 5, 20, 6, INK); R(g, 23, 5, 24, 6, INK); } else { H(g, 18, 20, 6, INK); H(g, 23, 25, 6, INK); }
  // dispenser box
  slab(g, 10, 18, 33, 36, WHITE); cut(g, 10, 18, 33, 18);
  R(g, 11, 19, 32, 25, TEAL[2]); H(g, 11, 32, 19, TEAL[3]); H(g, 11, 32, 25, TEAL[1]);
  textC(g, 'MASKS', 11, 32, 20, PAPER[3]);
  R(g, 12, 27, 31, 33, NAVY[0]);
  H(g, 14, 29, 35, INK);
  if (!used) {
    for (let y = 28; y <= 32; y += 1) H(g, 13, 30, y, y % 2 ? MASK[1] : MASK[2]);
    H(g, 13, 30, 28, MASK[3]);
    // one hangs out of the slot
    R(g, 16, 36, 26, 42, MASK[2]); H(g, 16, 26, 36, MASK[3]); H(g, 16, 26, 38, MASK[1]); H(g, 16, 26, 40, MASK[1]); H(g, 16, 26, 42, MASK[1]); V(g, 26, 36, 42, MASK[1]);
    P(g, 15, 37, WHITE[3]); V(g, 14, 38, 39, WHITE[3]); P(g, 15, 40, WHITE[3]);
    P(g, 27, 37, WHITE[3]); V(g, 28, 38, 39, WHITE[3]); P(g, 27, 40, WHITE[3]);
  } else {
    textC(g, 'EMPTY', 12, 31, 28, RED[2]);
    H(g, 30, 34, 47, MASK[2]); H(g, 30, 34, 48, MASK[1]); P(g, 29, 46, WHITE[3]); P(g, 35, 46, WHITE[3]);
  }
  return {
    shadow: [[13, 31]],
    glow: used ? null : (c) => { oval(c, 12, 0, 31, 17, rgba(LAMP_ON[2], 0.26)); oval(c, 8, 0, 35, 22, rgba(LAMP_ON[1], 0.13)); }
  };
}

// Rogan 0: feed-store pallet of horse paste. The box says HORSES ONLY. Nobody reads the box.
const HORSE = [
  '....kb.....',
  '...hbbb....',
  '..mhbbbb...',
  '.mmbWKbbb..',
  '.mmbbbbbbb.',
  'mmmbbbbhbbb',
  'mmbbbbbbbNb',
  'mmbbbbTTTTb',
  '.mbbbb.ddd.',
  '.bbbbbb....',
  '.bbbbbd....'
];
function horsePaste(g, used) {
  // pallet
  R(g, 2, 45, 41, 47, '#2a1a2a');
  R(g, 2, 43, 41, 44, WOOD[2]); H(g, 2, 41, 43, WOOD[3]); P(g, 14, 44, WOOD[1]); P(g, 28, 44, WOOD[1]);
  for (const x of [2, 19, 37]) { R(g, x, 45, x + 4, 47, WOOD[1]); V(g, x, 45, 47, WOOD[2]); }
  H(g, 2, 41, 48, WOOD[1]);
  // two plain cartons
  for (const [x0, x1] of [[2, 20], [22, 41]]) {
    slab(g, x0, 33, x1, 42, CARD);
    const mid = Math.floor((x0 + x1) / 2);
    V(g, mid, 34, 39, CARD[3]); V(g, mid + 1, 34, 39, CARD[1]);
    R(g, x0 + 1, 40, x1 - 1, 41, ORANGE[2]); P(g, x1 - 1, 40, ORANGE[1]); P(g, x1 - 1, 41, ORANGE[1]);
  }
  V(g, 21, 33, 42, CARD[0]);
  if (!used) {
    // the carton with the warning on it
    slab(g, 2, 16, 41, 32, CARD);
    R(g, 3, 18, 40, 30, PAPER[2]); H(g, 3, 40, 18, ORANGE[2]); H(g, 3, 40, 30, ORANGE[2]); P(g, 40, 18, ORANGE[1]); P(g, 40, 30, ORANGE[1]);
    stamp(g, 4, 19, HORSE.slice(0, 11), { b: WOOD[2], h: WOOD[3], d: WOOD[1], m: WOOD[0], k: WOOD[0], K: INK, W: '#ffffff', N: WOOD[0], T: '#ffffff' });
    text(g, 'HORSES', 16, 19, INK); textC(g, 'ONLY!', 16, 38, 25, RED[2]);
    // the tube: apple flavour
    R(g, 2, 7, 4, 15, STEEL[2]); V(g, 2, 7, 15, STEEL[3]); V(g, 4, 7, 15, STEEL[1]);
    tubeH(g, 5, 8, 32, 14, WHITE); V(g, 32, 8, 14, GREEN[2]); V(g, 31, 8, 14, GREEN[1]);
    tubeH(g, 33, 9, 34, 13, WHITE); tubeH(g, 35, 9, 40, 13, ORANGE); V(g, 36, 10, 12, ORANGE[1]); V(g, 38, 10, 12, ORANGE[1]);
    disc(g, 9, 11, 2, RED[2]); P(g, 8, 10, RED[3]); P(g, 10, 13, RED[1]); P(g, 11, 12, RED[1]); P(g, 10, 8, GREEN[1]); P(g, 9, 9, WOOD[0]);
    text(g, 'APPLE', 13, 9, GREEN[0]);
  } else {
    // sold through: flaps up, one tube squeezed flat and rolled
    H(g, 3, 19, 33, CARD[0]); H(g, 23, 40, 33, CARD[0]);
    R(g, 2, 29, 4, 32, CARD[2]); V(g, 2, 29, 32, CARD[3]); R(g, 18, 30, 20, 32, CARD[1]);
    R(g, 22, 30, 24, 32, CARD[2]); R(g, 39, 29, 41, 32, CARD[1]);
    disc(g, 28, 30, 2, STEEL[2]); P(g, 28, 30, STEEL[0]); P(g, 27, 29, STEEL[3]); H(g, 27, 29, 32, STEEL[1]);
    R(g, 31, 31, 35, 32, WHITE[2]); H(g, 31, 35, 31, WHITE[3]); R(g, 36, 30, 38, 32, ORANGE[2]); V(g, 38, 30, 32, ORANGE[1]);
    V(g, 20, 21, 34, WOOD[2]); V(g, 21, 21, 34, WOOD[1]);
    R(g, 4, 12, 38, 20, PAPER[2]); H(g, 4, 38, 12, ORANGE[2]); H(g, 4, 38, 20, ORANGE[1]); V(g, 38, 13, 19, PAPER[1]);
    text(g, 'SOLD OUT', 6, 14, RED[2]);
  }
}

// Rogan 1: a phone the size of a person. One post, an impossible number of thumbs.
const THUMB = ['....hb...', '....bb...', '...hbb...', 'cc.hbbbbb', 'cc.bbbbbb', 'cc.bbbbbd', 'cc.bbbbbd', 'cc.bbbbd.'];
const WARN = ['....g....', '...ggg...', '...gkg...', '..ggkgg..', '..ggggg..', '.gggkggg.', 'ggggggggg'];
function boldText(g, s, x, y, c) { [...s].forEach((ch, i) => { text(g, ch, x + i * 5, y, c); text(g, ch, x + i * 5 + 1, y, c); }); }
function bigPhone(g, used) {
  slab(g, 13, 45, 29, 48, IRON);
  R(g, 2, 1, 40, 44, ORANGE[2]); V(g, 2, 1, 44, ORANGE[3]); H(g, 2, 40, 1, ORANGE[3]); V(g, 40, 1, 44, ORANGE[1]); H(g, 2, 40, 44, ORANGE[1]);
  cut(g, 2, 1, 3, 1, 2, 2, 40, 1, 39, 1, 40, 2, 2, 44, 3, 44, 2, 43, 40, 44, 39, 44, 40, 43);
  R(g, 4, 3, 38, 42, NAVY[0]); H(g, 5, 37, 2, NAVY[0]); H(g, 5, 37, 43, NAVY[0]); V(g, 3, 4, 41, NAVY[0]); V(g, 39, 4, 41, NAVY[0]);
  H(g, 18, 24, 3, IRON[2]); P(g, 26, 3, BLUE[1]); H(g, 17, 25, 42, STEEL[1]);
  if (!used) {
    R(g, 5, 5, 37, 40, '#f4f8ff');
    disc(g, 8, 8, 2, ORANGE[2]); P(g, 8, 7, PAPER[3]); H(g, 7, 9, 9, PAPER[3]);
    H(g, 12, 25, 7, NAVY[2]); H(g, 12, 20, 9, STEEL[2]);
    text(g, 'DO YOUR', 6, 12, INK); text(g, 'OWN', 6, 18, INK); text(g, 'RESEARCH', 6, 24, INK);
    H(g, 6, 36, 30, STEEL[3]);
    stamp(g, 6, 32, THUMB, { h: BLUE[3], b: BLUE[2], d: BLUE[1], c: BLUE[0] });
    boldText(g, '9.9B', 17, 34, BLUE[1]);
    H(g, 31, 41, 1, RED[3]); R(g, 30, 2, 42, 6, RED[2]); H(g, 31, 41, 7, RED[1]); text(g, '99+', 31, 2, PAPER[3]);
  } else {
    R(g, 5, 5, 37, 40, NAVY[1]);
    for (let i = 0; i < 12; i += 1) { P(g, 26 + i, 5 + i, NAVY[2]); P(g, 27 + i, 5 + i, NAVY[2]); if (i < 7) P(g, 31 + i, 5 + i, NAVY[2]); }
    stamp(g, 17, 11, WARN, { g: GOLD[2], k: INK });
    textC(g, 'POST', 5, 37, 21, STEEL[2]); textC(g, 'REMOVED', 5, 37, 27, STEEL[2]);
    H(g, 12, 30, 35, NAVY[2]); H(g, 16, 26, 37, NAVY[2]);
  }
  return { shadow: [[9, 33]] };
}

// Rogan 2: the bodega ice freezer, now a cold plunge. Somebody is still in there.
const COLD = ['#4a6aa8', '#7fa2d8', '#b4d2f2', '#e2f2ff'];
const FIST = ['hb....', 'hb....', 'hbb...', 'hbbbbb', 'hbbbbd', 'hbkbkd', 'hbbbbd', '.bbbd.', '.bbbd.'];
function icePlunge(g, used) {
  R(g, 4, 47, 7, 48, IRON[1]); R(g, 36, 47, 39, 48, IRON[1]);
  slab(g, 2, 24, 41, 46, WHITE); R(g, 3, 44, 40, 45, ICE[1]); H(g, 3, 40, 44, ICE[2]);
  H(g, 1, 42, 22, STEEL[3]); H(g, 1, 42, 23, STEEL[1]);
  // ICE, with snow on the letters
  pixelText(g, 'ICE', 12, 27, BLUE[1], 2);
  for (const x of [12, 20, 28]) {
    R(g, x - 1, 26, x + 6, 27, ICE[1]); R(g, x - 1, 25, x + 6, 26, WHITE[3]);
    P(g, x, 27, WHITE[3]); V(g, x + 4, 27, 28, WHITE[3]); P(g, x + 2, 27, WHITE[3]);
  }
  // thermometer
  R(g, 35, 26, 39, 43, PAPER[3]); V(g, 39, 26, 43, PAPER[1]); V(g, 35, 26, 43, STEEL[2]);
  V(g, 37, 28, 38, STEEL[2]);
  for (let y = 29; y <= 37; y += 2) P(g, 36, y, STEEL[1]);
  const hot = used ? RED : BLUE;
  R(g, 36, 39, 38, 41, hot[used ? 2 : 1]); P(g, 36, 39, hot[3]); V(g, 37, used ? 29 : 36, 38, hot[used ? 2 : 1]);
  // towel over the rim
  R(g, 3, 21, 9, 32, ORANGE[2]); V(g, 3, 21, 32, ORANGE[3]); V(g, 9, 21, 32, ORANGE[1]); H(g, 3, 9, 29, PAPER[3]); H(g, 3, 9, 31, PAPER[3]);
  for (const x of [3, 5, 7, 9]) P(g, x, 33, ORANGE[1]);
  if (!used) {
    // ice heap
    [[10, 38, 21], [11, 37, 20], [13, 35, 19], [15, 32, 18]].forEach(([x0, x1, y]) => H(g, x0, x1, y, ICE[2]));
    [[11, 19, 4, 3], [15, 16, 4, 4], [20, 17, 4, 3], [28, 17, 5, 3], [33, 19, 4, 3], [19, 20, 3, 2], [29, 20, 3, 2], [24, 19, 3, 3]].forEach(([x, y, w, h]) => {
      R(g, x, y, x + w - 1, y + h - 1, ICE[2]); H(g, x, x + w - 1, y, ICE[3]); V(g, x, y, y + h - 1, ICE[3]);
      V(g, x + w - 1, y, y + h - 1, ICE[1]); H(g, x, x + w - 1, y + h - 1, ICE[1]);
    });
    // snorkel
    V(g, 25, 6, 18, ORANGE[3]); V(g, 26, 6, 18, ORANGE[1]); H(g, 22, 25, 4, ORANGE[3]); H(g, 21, 26, 5, ORANGE[2]); R(g, 21, 6, 22, 6, WHITE[3]);
    H(g, 25, 26, 9, WHITE[3]);
    // thumbs up from the deep
    stamp(g, 14, 8, FIST, { h: COLD[3], b: COLD[2], d: COLD[1], k: COLD[0] });
  } else {
    slab(g, 1, 17, 42, 21, WHITE); R(g, 17, 20, 26, 21, STEEL[1]); H(g, 17, 26, 20, STEEL[3]);
    R(g, 3, 16, 9, 21, ORANGE[2]); V(g, 3, 16, 21, ORANGE[3]); V(g, 9, 16, 21, ORANGE[1]);
    R(g, 10, 37, 35, 43, PAPER[2]); H(g, 10, 35, 37, PAPER[3]); H(g, 10, 35, 43, PAPER[1]);
    text(g, 'MELTED', 12, 38, RED[2]);
    P(g, 10, 36, GOLD[2]); P(g, 35, 36, GOLD[2]);
  }
  return {
    shadow: [[1, 42]],
    floor: used ? (c) => { oval(c, 5, 47, 32, 50, rgba(ICE[1], 0.75)); H(c, 10, 15, 48, ICE[3]); } : null,
    over: used ? null : (c) => { for (const [x, y] of [[19, 6], [18, 5], [17, 3], [16, 2], [18, 3]]) P(c, x, y, rgba(ICE[3], 0.85)); }
  };
}

// Rogan 3: the meat cart. CARNIVORE: NO BUN.
const STEAK = ['..rrrrrr...', '.rhhrrrrrr.', 'frhwrrgrrrr', 'frrwwwwrrrd', 'frrwrrgrrd.', '.frrrrrrd..', '..ffddd....'];
function meatCart(g, used) {
  // wheels and the gas bottle
  for (const cx of [8, 35]) { disc(g, cx, 45, 3, IRON[0]); disc(g, cx, 45, 2, STEEL[1]); P(g, cx, 45, STEEL[3]); P(g, cx - 1, 44, STEEL[2]); P(g, cx + 1, 46, STEEL[0]); }
  tubeV(g, 17, 44, 26, 47, WHITE); P(g, 21, 45, ORANGE[2]); P(g, 22, 46, ORANGE[2]); P(g, 22, 45, GOLD[2]);
  // body: the whole front is the sign
  R(g, 1, 28, 42, 43, ORANGE[2]); H(g, 1, 42, 28, ORANGE[3]); H(g, 1, 42, 43, ORANGE[1]); V(g, 42, 28, 43, ORANGE[1]); H(g, 1, 42, 29, ORANGE[2]);
  R(g, 2, 30, 41, 42, PAPER[2]); H(g, 2, 41, 30, PAPER[1]);
  H(g, 1, 42, 25, STEEL[3]); H(g, 1, 42, 26, STEEL[2]); H(g, 1, 42, 27, STEEL[1]);
  if (!used) {
    text(g, 'CARNIVORE', 3, 31, INK); P(g, 39, 32, INK); P(g, 39, 34, INK);
    text(g, 'NO BUN', 5, 37, RED[2]);
    H(g, 32, 36, 37, CARD[3]); R(g, 31, 38, 37, 39, CARD[2]); H(g, 31, 37, 40, CARD[1]);
    for (let i = 0; i < 6; i += 1) { P(g, 31 + i, 41 - i, RED[2]); P(g, 32 + i, 41 - i, RED[2]); }
    // umbrella
    [[17, 26], [11, 32], [7, 36], [4, 39], [2, 41], [1, 42], [1, 42], [1, 42]].forEach(([x0, x1], i) => {
      for (let x = x0; x <= x1; x += 1) {
        const m = Math.min(5, Math.floor(((x - x0) / (x1 - x0 + 1)) * 6)) % 2 ? PAPER : ORANGE;
        P(g, x, 2 + i, m[i === 0 ? 3 : x > 31 ? 1 : i < 3 && x < 24 ? 3 : 2]);
      }
    });
    for (let x = 1; x <= 42; x += 1) if ((x - 1) % 7 !== 0 && (x - 1) % 7 !== 6) P(g, x, 10, (Math.floor((x - 1) / 7) % 2 ? PAPER : ORANGE)[1]);
    P(g, 21, 1, STEEL[3]); P(g, 22, 1, STEEL[1]);
    V(g, 21, 11, 24, STEEL[3]); V(g, 22, 11, 24, STEEL[1]);
    // the menu
    stamp(g, 4, 18, STEAK, { r: '#dc5a52', h: '#ff9a86', d: '#a83238', g: '#6a1a2a', w: PAPER[3], f: PAPER[3] });
    H(g, 26, 37, 21, '#f08a5a'); H(g, 25, 38, 22, '#d8603c'); H(g, 26, 37, 23, '#a03c30'); P(g, 29, 22, '#a03c30'); P(g, 33, 22, '#a03c30');
    H(g, 24, 39, 24, WHITE[3]);
  } else {
    // furled umbrella, lid down, card out
    [[21, 22], [20, 23], [20, 23], [20, 23], [19, 24], [19, 24], [19, 24], [19, 24], [19, 24], [19, 24], [19, 24], [19, 24], [19, 24], [19, 24], [20, 23], [20, 23], [21, 22]].forEach(([x0, x1], i) => {
      for (let x = x0; x <= x1; x += 1) P(g, x, 2 + i, x <= 20 ? ORANGE[x === 19 ? 3 : 2] : x <= 22 ? PAPER[2] : ORANGE[1]);
    });
    H(g, 19, 24, 11, WOOD[0]); P(g, 21, 1, STEEL[3]); P(g, 22, 1, STEEL[1]);
    V(g, 21, 19, 24, STEEL[3]); V(g, 22, 19, 24, STEEL[1]);
    [[12, 31], [8, 35], [6, 37], [5, 38], [5, 38], [5, 38]].forEach(([x0, x1], i) => { H(g, x0, x1, 19 + i, STEEL[2]); H(g, x1 - 4, x1, 19 + i, STEEL[1]); });
    H(g, 13, 22, 20, STEEL[3]); H(g, 8, 13, 21, STEEL[3]); H(g, 7, 9, 22, STEEL[3]); H(g, 5, 38, 24, STEEL[1]);
    R(g, 20, 17, 23, 18, IRON[1]); H(g, 20, 22, 17, IRON[3]);
    R(g, 3, 32, 40, 40, WHITE[3]); H(g, 3, 40, 32, RED[2]); H(g, 3, 40, 40, RED[2]); V(g, 3, 32, 40, RED[2]); V(g, 40, 32, 40, RED[1]);
    text(g, 'BACK IN 5', 5, 34, RED[1]);
    P(g, 10, 31, INK); P(g, 33, 31, INK);
  }
  return {
    shadow: [[1, 42]],
    over: used ? null : (c) => { for (const [x, y] of [[8, 16], [9, 15], [9, 14], [8, 13], [12, 15], [13, 14], [30, 19], [31, 18], [31, 17], [30, 16], [34, 18], [35, 17]]) P(c, x, y, rgba('#ffffff', 0.7)); }
  };
}

const PROPS = { fauci: [testKiosk, vaxTent, sanitizer, maskPost], rogan: [horsePaste, bigPhone, icePlunge, meatCart] };

function renderProp(draw, used) {
  const { c, ctx } = makeCanvas(PW, PH);
  const extra = draw(ctx, used) || {};
  outline(ctx, PW, PH);
  under(ctx, () => {
    if (extra.floor) extra.floor(ctx);
    for (const [x0, x1] of extra.shadow || [[1, 42]]) oval(ctx, x0, BASE, x1, BASE + 3, SHADOW);
    if (extra.glow) extra.glow(ctx);
  });
  if (extra.over) extra.over(ctx);
  return c;
}

export function buildProp(faction, kind) {
  const draw = (PROPS[faction] || PROPS.fauci)[kind] || PROPS.fauci[0];
  return { ready: renderProp(draw, false), used: renderProp(draw, true), w: PW, h: PH, ax: PW / 2, ay: BASE + 1 };
}

// ---- THE BANDWAGON --------------------------------------------------------------------------------------------------
// A circus band wagon in royal purple and gold on four spoked wheels: a tiny brass band (a trumpet, a sousaphone and a
// bass drummer peeking over THE big drum), EVERYONE AGREES NOW down the side, a ME TOO! garland on the rail, a cushioned
// bench at the front for the runner and a weathervane that points wherever the wind blows.
// Sheet: WCOLS columns x 3 rows of WF x WH frames. Row 0 neutral (parked, band idle), row 1 fauci, row 2 rogan (rolling:
// the spokes turn, the band plays, bunting, uniforms and the crest on the drum in the rider's colours). Every cell is a
// real frame, so either column list works on any row. Drawn FACING RIGHT; GameScene flips the sprite when a Rogan runner
// rolls it left, so the rogan row carries its lettering PRE-MIRRORED: it reads the right way round on screen.
const WF = 100; const WH = 76; const WAX = WF / 2; const WAY = 72; // anchor: centre column / outline row under the wheels
const WCOLS = 6;
// the rider's feet anchor (= its AY: the outline row under the soles): the step's top is the row below, the cushion's
// top 6 rows above (where a seated runner's seat sits in the rig's ride0/ride1 frames)
const BENCH_X = 86; const BENCH_Y = 43;
const PLUM = ['#2a1238', '#4a1c5e', '#7a2e8e', '#b062c2'];
const VELVET = ['#4c0f24', '#801c38', '#b8304c', '#ec7480'];
const SHOE = '#221c2e';
const SKINS = [['#6e3c2c', '#ac684c', '#dc9870', '#f6c89e'], ['#3c2018', '#6c3e28', '#9a6440', '#c68e60'], ['#7c4a38', '#c08060', '#ecb890', '#ffe0bc']];
const LOOKS = {
  neutral: { team: GOLD, alt: WHITE, coat: WHITE, plume: GOLD, ink: [PLUM[1], PLUM[1]], crest: null },
  fauci: { team: TEAL, alt: WHITE, coat: TEAL, plume: WHITE, ink: ['#ffffff', TEAL[0]], crest: 'fauci' },
  rogan: { team: ORANGE, alt: WHITE, coat: ORANGE, plume: WHITE, ink: ['#ffffff', ORANGE[0]], crest: 'rogan' }
};

// The whole sheet is composed on CPU-backed canvases: outline() reads every part back (~200 times per sheet), and
// mixing them with GPU canvases would pay an upload per composite. Phaser uploads the finished sheet once.
function cpuCanvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}
// every part is outlined on its own and stacked back to front, so overlapping parts stay separated by a dark line
let wScratch = null;
function part(g, fn) {
  if (!wScratch) wScratch = cpuCanvas(WF, WH);
  const s = wScratch.ctx;
  s.clearRect(0, 0, WF, WH);
  fn(s);
  outline(s, WF, WH);
  g.drawImage(wScratch.c, 0, 0);
}
// lettering that survives GameScene's flipX: when `mir`, the block is drawn mirrored in place
function letters(g, s, x, y, col, mir) {
  if (!mir) { text(g, s, x, y, col); return; }
  const w = pixelTextWidth(s);
  const { c, ctx } = cpuCanvas(w, 5);
  text(ctx, s, 0, 0, col);
  g.save(); g.translate(x + w, y); g.scale(-1, 1); g.drawImage(c, 0, 0); g.restore();
}
// 1 px line (DDA), inclusive of both ends
function seg(g, x0, y0, x1, y1, c) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
  for (let i = 0; i <= n; i += 1) P(g, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
}

// spoked wheel centred on pixel (cx, cy): iron tyre, gold felloe and spokes, velvet hub; `a` turns it (clockwise)
function spokeWheel(g, cx, cy, r, n, a) {
  for (let y = cy - r; y <= cy + r; y += 1) {
    for (let x = cx - r; x <= cx + r; x += 1) {
      const dx = x - cx; const dy = y - cy; const d = Math.hypot(dx, dy);
      if (d > r + 0.4 || d <= r - 1.7) continue;
      const lit = dx + dy < -r * 0.5 ? 3 : dx + dy > r * 0.5 ? 1 : 2;
      P(g, x, y, d > r - 0.6 ? IRON[lit] : GOLD[lit]);
    }
  }
  for (let k = 0; k < n; k += 1) {
    const t = a + (k * 2 * Math.PI) / n; const ux = Math.cos(t); const uy = Math.sin(t);
    const lit = ux + uy < -0.7 ? 3 : ux + uy > 0.7 ? 1 : 2;
    for (let s = 2; s <= r - 1.5; s += 0.5) P(g, Math.round(cx + ux * s), Math.round(cy + uy * s), GOLD[lit]);
  }
  disc(g, cx, cy, 2, VELVET[2]); P(g, cx - 1, cy - 1, VELVET[3]); P(g, cx - 1, cy, VELVET[3]); P(g, cx, cy - 1, VELVET[3]);
  P(g, cx + 1, cy + 1, VELVET[1]); P(g, cx, cy, GOLD[3]);
}

// crests for the drum: Institute = a flask, Studio = a broadcast mic, neutral = an empty slot with a question mark
const CREST = {
  fauci: ['.wwwww.', '..w.w..', '..w.w..', '.w...w.', '.w...w.', 'w.lll.w', 'wlllllw', 'wwwwwww'],
  rogan: ['..www..', '.wkkkw.', '.wwwww.', '.wkkkw.', '.wwwww.', '..www..', 'g..w..g', '.ggwgg.', '...g...', '..ggg..'],
  neutral: ['.qqq.', 'q...q', '....q', '..qq.', '..q..', '.....', '..q..']
};
function bassDrum(g, cx, cy, r, crest) {
  for (let y = cy - r; y <= cy + r; y += 1) {
    for (let x = cx - r; x <= cx + r; x += 1) {
      const dx = x - cx; const dy = y - cy; const d = Math.hypot(dx, dy);
      if (d > r + 0.4) continue;
      const lit = dx + dy < -r * 0.55 ? 3 : dx + dy > r * 0.55 ? 1 : 2;
      if (d > r - 2.2) P(g, x, y, PLUM[lit]);
      else P(g, x, y, d > r - 3 && dx + dy > 0 ? PAPER[1] : dx + dy < -r * 0.6 ? PAPER[3] : PAPER[2]);
    }
  }
  for (let k = 0; k < 8; k += 1) {
    const t = (k * Math.PI) / 4 + Math.PI / 8;
    P(g, Math.round(cx + Math.cos(t) * (r - 1)), Math.round(cy + Math.sin(t) * (r - 1)), GOLD[k === 5 ? 3 : 2]);
  }
  if (crest) {
    const m = crest === 'fauci' ? TEAL : ORANGE;
    disc(g, cx, cy, 6, m[1]); oval(g, cx - 6, cy - 6, cx + 5, cy + 5, m[2]); P(g, cx - 4, cy - 4, m[3]); P(g, cx - 3, cy - 5, m[3]); P(g, cx - 5, cy - 3, m[3]);
    const rows = CREST[crest];
    stamp(g, cx - 3, cy - Math.floor(rows.length / 2), rows, crest === 'fauci'
      ? { w: '#ffffff', l: ICE[2] } : { w: '#ffffff', k: IRON[2], g: GOLD[3] });
  } else {
    disc(g, cx, cy, 6, PAPER[1]); disc(g, cx, cy, 5, PAPER[2]); P(g, cx - 3, cy - 3, PAPER[3]);
    stamp(g, cx - 2, cy - 3, CREST.neutral, { q: GOLD[1] });
  }
}

// a bandsman facing right: soles on row fy, fx = the middle column; bob (0/1) sinks the upper body. 27 rows tall.
function bandsman(g, fx, fy, L, sk, bob) {
  const t = fy + bob; const C = L.coat;
  H(g, fx - 2, fx + 4, fy, SHOE); P(g, fx - 2, fy, IRON[1]);
  R(g, fx - 2, t - 5, fx, fy - 1, NAVY[1]); R(g, fx + 1, t - 5, fx + 2, fy - 1, NAVY[2]); V(g, fx + 2, t - 5, fy - 1, GOLD[1]);
  R(g, fx - 3, t - 13, fx + 3, t - 6, C[2]); V(g, fx - 3, t - 13, t - 6, C[3]); V(g, fx - 2, t - 13, t - 6, C[3]); V(g, fx + 3, t - 12, t - 6, C[1]);
  H(g, fx - 3, fx + 3, t - 6, PAPER[3]); P(g, fx + 3, t - 6, PAPER[1]); P(g, fx, t - 6, GOLD[2]);
  for (const y of [t - 11, t - 9]) { H(g, fx, fx + 2, y, GOLD[3]); }
  H(g, fx - 3, fx - 1, t - 13, GOLD[3]); P(g, fx - 3, t - 12, GOLD[2]);
  R(g, fx - 2, t - 18, fx + 2, t - 14, sk[2]); V(g, fx - 2, t - 18, t - 14, sk[1]); H(g, fx - 1, fx + 2, t - 18, sk[3]);
  P(g, fx + 3, t - 16, sk[2]); P(g, fx + 3, t - 15, sk[1]); P(g, fx + 1, t - 17, INK); P(g, fx - 1, t - 16, sk[1]);
  R(g, fx - 2, t - 23, fx + 2, t - 19, PLUM[2]); V(g, fx - 2, t - 23, t - 19, PLUM[3]); V(g, fx + 2, t - 23, t - 19, PLUM[1]);
  H(g, fx - 2, fx + 2, t - 23, PLUM[3]); H(g, fx - 2, fx + 3, t - 19, INK); P(g, fx, t - 21, GOLD[3]); P(g, fx + 1, t - 21, GOLD[2]);
  V(g, fx - 1, t - 26, t - 24, L.plume[2]); V(g, fx, t - 25, t - 24, L.plume[1]); P(g, fx - 1, t - 26, L.plume[3]); P(g, fx - 2, t - 25, L.plume[3]);
  return { mouth: [fx + 3, t - 15], t };
}

// the trumpeter's body and arms; his trumpet is a separate part (trumpet()) so it gets its own outline over the coat
function trumpeter(g, fx, fy, L, playing, bob, up) {
  const k = bandsman(g, fx, fy, L, SKINS[0], bob);
  const [, my] = k.mouth; const t = k.t; const C = L.coat;
  if (playing) {
    const y = my - up;
    R(g, fx + 1, t - 12, fx + 3, t - 10, C[1]); R(g, fx + 4, y + 1, fx + 5, t - 11, C[2]); P(g, fx + 5, y + 1, SKINS[0][3]);
  } else {
    R(g, fx + 1, t - 12, fx + 2, t - 10, C[1]); P(g, fx + 3, t - 10, C[1]);
  }
}
function trumpet(g, fx, fy, playing, bob, up) {
  const t = fy + bob;
  if (playing) {
    const mx = fx + 3; const y = t - 15 - up;
    H(g, mx, mx + 8, y, GOLD[2]); H(g, mx + 2, mx + 5, y - 1, GOLD[3]); P(g, mx + 3, y - 2, GOLD[1]); P(g, mx + 5, y - 2, GOLD[1]);
    H(g, mx + 1, mx + 6, y + 1, GOLD[1]);
    V(g, mx + 9, y - 2, y + 2, GOLD[2]); V(g, mx + 10, y - 3, y + 3, GOLD[3]); V(g, mx + 11, y - 3, y + 3, GOLD[1]); P(g, mx + 10, y, NAVY[0]);
    P(g, fx + 5, y + 1, SKINS[0][3]);
  } else {
    // resting: tucked under the arm, bell forward
    const y = t - 9;
    H(g, fx, fx + 6, y, GOLD[2]); H(g, fx + 1, fx + 4, y - 1, GOLD[3]); P(g, fx + 2, y - 2, GOLD[1]); H(g, fx + 1, fx + 5, y + 1, GOLD[1]);
    V(g, fx + 7, y - 2, y + 2, GOLD[3]); V(g, fx + 8, y - 2, y + 2, GOLD[1]); P(g, fx + 7, y, NAVY[0]);
    P(g, fx + 3, y + 1, SKINS[0][2]); P(g, fx + 4, y + 1, SKINS[0][2]);
  }
}

function sousaphonist(g, fx, fy, L, playing, bob) {
  const t = fy + bob;
  // the coil around the body (a brass ring), drawn first so the player stands inside it
  oval(g, fx - 7, t - 16, fx + 5, t - 4, GOLD[1]); oval(g, fx - 7, t - 16, fx + 4, t - 6, GOLD[2]);
  g.save(); g.globalCompositeOperation = 'destination-out'; oval(g, fx - 5, t - 14, fx + 3, t - 6, '#000'); g.restore();
  bandsman(g, fx, fy, L, SKINS[1], bob);
  // front run of the coil over the near shoulder down to the hip
  for (let i = 0; i <= 7; i += 1) { const x = fx + 3 - i; const y = t - 14 + i; P(g, x, y, GOLD[i < 3 ? 3 : 2]); P(g, x, y + 1, GOLD[1]); }
  // leadpipe to the mouth, neck up behind the head, and the big bell facing the front
  if (playing) { H(g, fx + 3, fx + 4, t - 15, GOLD[2]); P(g, fx + 3, t - 15, SKINS[1][3]); }
  const bx = fx + 4; const by = t - 25;
  V(g, fx - 3, by + 2, t - 14, GOLD[2]); V(g, fx - 4, by + 3, t - 15, GOLD[1]);
  H(g, fx - 3, bx - 3, by + 2, GOLD[2]);
  oval(g, bx - 4, by - 6, bx + 5, by + 6, GOLD[2]); oval(g, bx - 4, by - 6, bx + 2, by + 3, GOLD[3]);
  oval(g, bx - 1, by - 4, bx + 4, by + 5, NAVY[1]); oval(g, bx, by - 3, bx + 4, by + 4, playing ? INK : NAVY[0]);
  V(g, bx + 5, by - 3, by + 3, GOLD[1]); P(g, bx - 2, by - 4, '#ffffff');
}

function drummer(g, fx, fy, L, phase) {
  bandsman(g, fx, fy, L, SKINS[2], phase === 0 ? 1 : 0);
}
// his near arm reaches over the rim of the drum: 0 = mallet on the head, 1 = half way, 2 = raised, 3 = resting
function drumMallet(g, fx, fy, L, phase) {
  if (phase === 3) return; // resting: the arm hangs behind the drum
  const t = fy + (phase === 0 ? 1 : 0); const sk = SKINS[2]; const C = L.coat;
  const [hand, tip] = [[[fx + 5, t - 11], [fx + 8, t - 6]], [[fx + 5, t - 14], [fx + 9, t - 16]], [[fx + 4, t - 17], [fx + 6, t - 23]], [[fx + 4, t - 11], [fx + 7, t - 6]]][phase];
  seg(g, fx + 2, t - 12, hand[0] - 1, hand[1], C[1]); seg(g, fx + 2, t - 13, hand[0] - 1, hand[1] - 1, C[2]);
  R(g, hand[0], hand[1] - 1, hand[0] + 1, hand[1], sk[2]); P(g, hand[0], hand[1] - 1, sk[3]);
  seg(g, hand[0] + 1, hand[1], tip[0], tip[1], WOOD[3]);
  R(g, tip[0] - 1, tip[1] - 1, tip[0] + 1, tip[1] + 1, WHITE[2]); P(g, tip[0] - 1, tip[1] - 1, '#ffffff'); P(g, tip[0] + 1, tip[1] + 1, WHITE[1]);
}

// the weathervane: a rooster on an arrow, spinning about its pole. c = cos of its angle to the viewer's right
// (1 = side on, pointing right; 0 = edge on; -1 = pointing left). Its pennant streams back from the same pole.
const ROOSTER = ['.....r..', '....rgg.', 'd...ggge', 'dd..ggg.', 'ddgggggg', '.dgggggd', '..dgggd.', '...g.g..'];
function weathervane(g, x, y, c, flagPhase, m) {
  V(g, x, y + 1, 38, STEEL[1]); V(g, x - 1, y + 10, 38, STEEL[3]);
  const k = Math.abs(c); const s = c < 0 ? -1 : 1;
  // rooster (8 x 8 above the arrow), squeezed to k of its width and mirrored when the vane points left
  const w = Math.max(2, Math.round(8 * k)); const x0 = x - Math.floor(w / 2);
  const pal = { r: VELVET[2], g: GOLD[2], d: GOLD[1], e: GOLD[3] };
  for (let j = 0; j < w; j += 1) {
    const sx = Math.min(7, Math.floor(((s > 0 ? j : w - 1 - j) + 0.5) / (w / 8)));
    for (let i = 0; i < 8; i += 1) { const ch = ROOSTER[i][sx]; if (pal[ch]) P(g, x0 + j, y - 8 + i, j === 0 && ch === 'g' ? GOLD[3] : pal[ch]); }
  }
  // the arrow
  const a = Math.round(7 * k);
  if (a < 1) { V(g, x - 1, y - 1, y + 1, GOLD[3]); V(g, x + 1, y - 1, y + 1, GOLD[1]); P(g, x, y, GOLD[2]); } else {
    H(g, x - a, x + a, y, GOLD[2]); H(g, x - a, x + a, y + 1, GOLD[1]);
    const hx = x + s * a; const tx = x - s * a;
    V(g, hx, y - 1, y + 2, GOLD[3]); V(g, hx + s, y, y + 1, GOLD[2]); if (a > 3) V(g, hx - s, y - 2, y + 3, GOLD[2]);
    V(g, tx, y - 2, y + 3, GOLD[2]); P(g, tx - s, y - 2, GOLD[3]); P(g, tx - s, y + 3, GOLD[1]); if (a > 3) V(g, tx + s, y - 1, y + 2, GOLD[1]);
  }
  // compass arms
  H(g, x - 3, x + 3, y + 5, STEEL[2]); P(g, x - 4, y + 5, GOLD[3]); P(g, x + 4, y + 5, GOLD[1]);
  // pennant
  const py = y + 8;
  const wave = [[0, 0, 1, 1, 1, 0, 0, -1, -1], [0, 1, 1, 1, 0, -1, -1, -1, 0], [0, 0, 0, -1, -1, -1, 0, 1, 1]][flagPhase];
  for (let i = 1; i <= 9; i += 1) {
    const top = py + wave[i - 1];
    if (i < 8) { V(g, x - i, top, top + 5, m[2]); P(g, x - i, top, m[3]); P(g, x - i, top + 5, m[1]); if (i % 3 === 0) P(g, x - i, top + 2, m[3]); } else {
      V(g, x - i, top, top + 1, m[2]); V(g, x - i, top + 4, top + 5, m[1]);
    }
  }
}

// letter flags strung along the rail: M E _ T O O !, sagging in the middle, swinging a pixel while rolling
const GARLAND = ['M', 'E', '', 'T', 'O', 'O', '!'];
const SAG = [0, 1, 0, 1, 1, 0, 0];
function garland(g, sw, L, mir) {
  // drawn on its own layer: on the rogan row the whole garland (flags AND letters) is mirrored as a block, so after
  // GameScene's flip it reads exactly like the fauci one
  const { c: lc, ctx: lg } = cpuCanvas(WF, WH);
  let x = 31;
  GARLAND.forEach((ch, i) => {
    if (!ch) { x += 3; return; }
    const y = 34 + SAG[i]; const m = i % 2 ? L.alt : L.team;
    R(lg, x, y, x + 4, y + 5, m[2]); H(lg, x, x + 4, y, m[3]); V(lg, x + 4, y + 1, y + 5, m[1]); P(lg, x + 2 - (sw ? 1 : 0), y + 6, m[1]);
    text(lg, ch, x + 1, y + 1, L.ink[i % 2]);
    x += 6;
  });
  const x0 = 31; const x1 = x - 2; const w = x1 - x0 + 1;
  if (mir) { g.save(); g.translate(x0 + x1 + 1, 0); g.scale(-1, 1); g.drawImage(lc, x0, 0, w, WH, x0, 0, w, WH); g.restore(); } else g.drawImage(lc, 0, 0);
}

function wagonFrame(g, v, f) {
  const roll = v !== 'neutral'; const mir = v === 'rogan'; const L = LOOKS[v];
  const deg = Math.PI / 180;
  // timing (roll: 110 ms frames, idle: 420 ms frames)
  const mallet = roll ? [0, 1, 2, 0, 1, 2][f] : [3, 3, 3, 1, 0, 3][f];
  const tubaBob = roll ? [1, 0, 0, 1, 0, 0][f] : [0, 0, 1, 1, 0, 0][f];
  const trumpBob = roll ? [0, 1, 0, 0, 1, 0][f] : [0, 1, 1, 0, 0, 0][f];
  const toot = roll ? [0, 1, 1, 0, 1, 1][f] : 0;
  const vane = Math.cos((roll ? f * 60 : [0, 20, 40, 55, 40, 20][f]) * deg);
  const flag = f % 3;

  // weathervane + pennant (furthest back)
  part(g, (c) => weathervane(c, 10, 10, vane, flag, L.team));
  // the drummer stands on a riser behind the drum
  part(g, (c) => drummer(c, 17, 31, L, mallet));
  // body: deck, panel with the slogan, dash, step, fringe, undercarriage
  part(g, (c) => {
    // undercarriage: reach pole and leaf springs
    H(c, 22, 80, 59, IRON[2]); H(c, 22, 80, 60, IRON[1]);
    H(c, 15, 29, 53, IRON[3]); H(c, 13, 31, 54, IRON[2]); H(c, 74, 86, 53, IRON[3]); H(c, 72, 88, 54, IRON[2]);
    // deck top face
    H(c, 3, 85, 39, WOOD[3]); H(c, 3, 85, 40, WOOD[2]);
    // panel: gold mouldings, a lit strip, the slogan band, a shaded strip
    R(c, 4, 41, 84, 52, PLUM[2]); H(c, 4, 84, 41, GOLD[3]); H(c, 4, 84, 42, GOLD[1]); H(c, 5, 83, 43, PLUM[3]);
    H(c, 5, 83, 49, PLUM[1]); H(c, 4, 84, 50, GOLD[2]); H(c, 4, 84, 51, GOLD[1]); H(c, 4, 84, 52, PLUM[0]);
    V(c, 4, 41, 51, GOLD[3]); V(c, 84, 41, 51, GOLD[1]);
    for (let x = 36; x <= 66; x += 6) { P(c, x, 52, GOLD[2]); P(c, x + 1, 53, GOLD[2]); P(c, x + 2, 52, GOLD[2]); }
    // the slogan
    letters(c, 'EVERYONE AGREES NOW', 7, 44, GOLD[3], mir);
    // front: carved scroll and the step the rider rests their feet on
    R(c, 85, 38, 87, 47, PLUM[2]); V(c, 87, 38, 47, PLUM[1]); P(c, 86, 37, GOLD[3]); P(c, 87, 36, GOLD[3]); P(c, 88, 35, GOLD[2]);
    H(c, BENCH_X - 3, BENCH_X + 10, BENCH_Y + 1, WOOD[3]); H(c, BENCH_X - 3, BENCH_X + 10, BENCH_Y + 2, WOOD[1]);
    P(c, BENCH_X + 10, BENCH_Y + 2, WOOD[0]);
    for (let i = 0; i < 4; i += 1) P(c, BENCH_X + 6 - i, BENCH_Y + 3 + i, IRON[2]);
    // rear scroll
    R(c, 1, 37, 3, 47, PLUM[2]); V(c, 1, 37, 47, PLUM[3]); P(c, 2, 36, GOLD[3]); P(c, 1, 35, GOLD[2]);
    // fringe of gold tassels under the panel
    for (let x = 35; x <= 68; x += 2) { V(c, x, 53, 54 + (x % 4 ? 0 : 1), GOLD[x % 4 ? 2 : 1]); }
  });
  // the big drum (crest slot faces the street)
  part(g, (c) => bassDrum(c, 16, 29, 10, L.crest));
  part(g, (c) => drumMallet(c, 17, 31, L, mallet));
  // bench: a gold-trimmed backrest with a scroll top, and a velvet cushion for the runner
  part(g, (c) => {
    const bx = BENCH_X - 15; const sy = BENCH_Y - 6; // backrest column, cushion top row
    R(c, bx, sy - 11, bx + 2, sy + 1, PLUM[2]); V(c, bx, sy - 11, sy + 1, PLUM[3]); V(c, bx + 2, sy - 10, sy + 1, PLUM[1]);
    V(c, bx + 1, sy - 9, sy - 1, GOLD[2]);
    H(c, bx - 1, bx + 3, sy - 12, GOLD[3]); P(c, bx + 4, sy - 11, GOLD[2]); P(c, bx + 4, sy - 10, GOLD[1]); P(c, bx - 1, sy - 11, GOLD[1]);
    R(c, bx + 3, sy, BENCH_X - 2, sy + 1, VELVET[2]); H(c, bx + 3, BENCH_X - 2, sy, VELVET[3]); P(c, BENCH_X - 2, sy + 1, VELVET[1]);
    H(c, bx + 3, BENCH_X - 2, sy + 2, GOLD[2]); V(c, BENCH_X - 2, sy + 2, sy + 3, GOLD[1]);
  });
  // the band
  part(g, (c) => trumpeter(c, 37, 38, L, roll, trumpBob, toot));
  part(g, (c) => trumpet(c, 37, 38, roll, trumpBob, toot));
  part(g, (c) => sousaphonist(c, 59, 38, L, roll, tubaBob));
  // low rail in front of the band, a ME TOO! garland hanging from it (letters pre-mirrored on the rogan row)
  part(g, (c) => {
    H(c, 28, 70, 32, GOLD[3]); H(c, 28, 70, 33, GOLD[1]);
    for (const x of [28, 70]) { V(c, x, 32, 38, x === 70 ? GOLD[1] : GOLD[2]); P(c, x, 31, GOLD[3]); }
    garland(c, roll ? f % 2 : 0, L, mir);
  });
  // wheels in front of the panel
  part(g, (c) => {
    spokeWheel(c, 22, 60, 11, 8, roll ? f * 15 * deg : 0);
    spokeWheel(c, 80, 62, 9, 6, roll ? f * 20 * deg : 0);
  });
  // contact shadow
  under(g, () => oval(g, 6, WAY - 2, 94, WAY + 2, SHADOW));
}

export function buildWagon() {
  const variants = { neutral: 0, fauci: 1, rogan: 2 };
  const { c, ctx } = cpuCanvas(WF * WCOLS, WH * 3);
  const frame = cpuCanvas(WF, WH);
  for (const [v, row] of Object.entries(variants)) {
    for (let f = 0; f < WCOLS; f += 1) {
      frame.ctx.clearRect(0, 0, WF, WH);
      wagonFrame(frame.ctx, v, f);
      ctx.drawImage(frame.c, f * WF, row * WH);
    }
  }
  const cols = [...Array(WCOLS).keys()];
  return {
    sheet: c, fw: WF, fh: WH, ax: WAX, ay: WAY, frames: { idle: cols, roll: cols },
    bench: [BENCH_X - WAX, BENCH_Y - WAY], variants, rows: variants,
    flipX: true // the rogan row is shown mirrored (GameScene: setFlipX when a Rogan runner rides); its text is pre-mirrored
  };
}

// ---- finish arches -------------------------------------------------------------------------------------------------
// A parade finish gate at a team's HQ door (the ENEMY's bandwagon has to reach it), in that team's colour: two
// candy-striped posts, a gold-trimmed banner with FINISH and a chequered strip, marquee bulbs, crossed chequered flags,
// balloons and a row of pennants. Open in the middle: fighters walk through (GameScene draws it behind them).
const GW = 56; const GH = 70;
const chequer = (g, x0, y0, x1, y1, n) => { for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) P(g, x, y, (Math.floor((x - x0) / n) + Math.floor((y - y0) / n)) % 2 ? INK : '#ffffff'); };
export function buildGoal(faction) {
  const m = faction === 'fauci' ? TEAL : ORANGE;
  const { c, ctx: g } = makeCanvas(GW, GH);
  const base = GH - 3; // lowest solid row; ay = base + 1, the rows below hold the contact shadow
  const T = 10; // banner top row (balloons and flags above it)
  // posts: white with a team-colour spiral, gold collars, team-colour plinths
  for (const x0 of [4, 46]) {
    tubeV(g, x0, T + 13, x0 + 5, base - 4, WHITE);
    for (let y = T + 14; y <= base - 5; y += 1) for (let x = x0; x <= x0 + 5; x += 1) if (((y - (x - x0) + 66) % 6) < 2) P(g, x, y, x - x0 < 2 ? m[3] : x - x0 < 4 ? m[2] : m[1]);
    H(g, x0, x0 + 5, T + 18, GOLD[3]); H(g, x0, x0 + 5, T + 19, GOLD[1]); H(g, x0, x0 + 5, base - 5, GOLD[2]);
    slab(g, x0 - 1, base - 4, x0 + 6, base, m); H(g, x0 - 1, x0 + 6, base - 4, GOLD[3]);
  }
  // banner: gold frame, team colour, FINISH between two gold studs, chequered strip
  R(g, 0, T, GW - 1, T + 17, GOLD[2]); H(g, 0, GW - 1, T, GOLD[3]); H(g, 0, GW - 1, T + 17, GOLD[1]); V(g, GW - 1, T, T + 17, GOLD[1]);
  R(g, 1, T + 1, GW - 2, T + 11, m[2]); H(g, 1, GW - 2, T + 1, m[3]); H(g, 1, GW - 2, T + 11, m[1]);
  textC(g, 'FINISH', 0, GW - 1, T + 5, m[0]); textC(g, 'FINISH', 0, GW - 1, T + 4, '#ffffff');
  for (const x of [7, GW - 8]) { P(g, x, T + 5, GOLD[3]); P(g, x - 1, T + 6, GOLD[2]); P(g, x + 1, T + 6, GOLD[1]); P(g, x, T + 7, GOLD[1]); P(g, x, T + 6, GOLD[2]); }
  chequer(g, 1, T + 12, GW - 2, T + 16, 2);
  // marquee bulbs on the top edge
  for (let x = 2; x < GW - 1; x += 4) { R(g, x, T - 2, x + 1, T - 1, x % 8 === 2 ? GOLD[3] : '#fff8d8'); P(g, x + 1, T - 1, GOLD[1]); }
  // crossed chequered flags on top
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 7; i += 1) P(g, 28 + s * (i - 1) - (s < 0 ? 1 : 0), T - 2 - i, WOOD[1]);
    const fx = s < 0 ? 16 : 33; chequer(g, fx, 1, fx + 6, 4, 1);
  }
  // balloons on the corners (tied to the banner)
  for (const [bx, by, col] of [[3, 3, m], [8, 2, WHITE], [GW - 4, 3, m], [GW - 9, 2, GOLD]]) {
    orb(g, bx - 2, by - 2, bx + 2, by + 3, col); P(g, bx, by + 4, col[1]); P(g, bx, by + 5, STEEL[2]);
  }
  // pennants under the banner
  for (let x = 12; x <= GW - 15; x += 4) { const pm = (x / 4) % 2 ? m : WHITE; H(g, x, x + 2, T + 18, pm[2]); P(g, x + 1, T + 19, pm[1]); }
  outline(g, GW, GH);
  under(g, () => { oval(g, 1, base - 1, 12, base + 2, SHADOW); oval(g, 43, base - 1, GW - 2, base + 2, SHADOW); });
  return { canvas: c, ax: GW / 2, ay: base + 1 };
}

// Procedural stage art: a dry dusk street (no wet reflections). Built from scratch in code.
// Layers (art px; shown at 3x): sky (fixed), far skyline (0.2), mid blocks (0.45), and the near
// row (storefronts + billboards + sidewalk + street) at 1.0 = the play field.
import { makeCanvas, px, blob, pixelText, pixelTextWidth, outline } from './pixel.js';
import { SATIRE } from '../content/satire.js';

export const NEAR_W = 1600; // art px (= STAGE.WIDTH / 3)
export const H = 180;
export const SIDEWALK_TOP = 113;
export const CURB_Y = 139;

const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export function sky() {
  const { c, ctx } = makeCanvas(320, H);
  const bands = ['#1b1440', '#24174a', '#3a1e5c', '#52245f', '#6b2a6e', '#8a3368', '#a83e62', '#c45258', '#e0684a', '#f7a85a'];
  const bh = 11;
  bands.forEach((col, i) => px(ctx, 0, i * bh, col, 320, bh + 1));
  px(ctx, 0, bands.length * bh, '#f7a85a', 320, H);
  // dithered band edges
  for (let i = 1; i < bands.length; i += 1) {
    for (let x = (i % 2); x < 320; x += 2) px(ctx, x, i * bh - 1, bands[i]);
  }
  const r = rng(7);
  for (let i = 0; i < 40; i += 1) px(ctx, Math.floor(r() * 320), Math.floor(r() * 40), r() > 0.7 ? '#ffffff' : '#b9a8e8');
  blob(ctx, 230, 104, 14, 14, '#ffd27a'); // low sun
  blob(ctx, 230, 104, 10, 10, '#ffe6a8');
  for (const [x, y, w] of [[20, 62, 70], [120, 74, 54], [250, 58, 46], [170, 88, 80]]) {
    px(ctx, x, y, '#c2557a', w, 2);
    px(ctx, x + 6, y - 1, '#c2557a', w - 14, 1);
  }
  return c;
}

export function farSkyline() {
  const W = 640;
  const { c, ctx } = makeCanvas(W, H);
  const r = rng(11);
  let x = 0;
  while (x < W) {
    const w = 18 + Math.floor(r() * 34);
    const h = 30 + Math.floor(r() * 60);
    const top = 120 - h;
    px(ctx, x, top, '#2a1b47', w, H - top);
    if (r() > 0.7) { px(ctx, x + 4, top - 6, '#2a1b47', 5, 6); px(ctx, x + 3, top - 7, '#2a1b47', 7, 1); } // water tower
    if (r() > 0.85) { px(ctx, x + Math.floor(w / 2), top - 16, '#2a1b47', 1, 16); px(ctx, x + Math.floor(w / 2), top - 17, '#ff4d5a'); }
    if (r() > 0.6) px(ctx, x + 2, top - 3, '#2a1b47', w - 4, 3);
    x += w;
  }
  return c;
}

export function midBlocks() {
  const W = 800;
  const { c, ctx } = makeCanvas(W, H);
  const r = rng(23);
  const cols = ['#3b2a52', '#4a3160', '#33405e'];
  let x = 0;
  while (x < W) {
    const w = 40 + Math.floor(r() * 50);
    const h = 50 + Math.floor(r() * 60);
    const top = 132 - h;
    const col = cols[Math.floor(r() * cols.length)];
    if (x + w > W) { px(ctx, x, top, col, W - x, H - top); break; }
    px(ctx, x, top, col, w, H - top);
    px(ctx, x, top, '#5a4278', w, 1);
    for (let wy = top + 5; wy < 128; wy += 7) {
      for (let wx = x + 4; wx < x + w - 4; wx += 6) {
        px(ctx, wx, wy, r() < 0.3 ? '#ffc86b' : '#241a38', 2, 3);
      }
    }
    if (r() > 0.5) { // fire escape
      const fx = x + 6 + Math.floor(r() * (w - 20));
      for (let fy = top + 10; fy < 124; fy += 10) px(ctx, fx, fy, '#1c1430', 12, 1);
      px(ctx, fx, top + 10, '#1c1430', 1, 114 - top);
    }
    x += w + (r() > 0.7 ? 4 : 0);
  }
  return c;
}

const FAUCI_SHOPS = ['PLEXI PALACE', 'BOOSTER BAR', 'MASK DEPOT', 'PEER REVIEWED', 'FACT CHECK 24H', "SWAB 'N' GO"];
const ROGAN_SHOPS = ['RAW MILK BAR', 'ELK & CO.', 'PLUNGE & SAUNA', 'BRO SCIENCE', 'SUBSTACK SHACK', 'INFRARED SPA'];
const FAUCI_ADS = ['TRUST THE SCIENCE (V14.2)', 'DAY 2,461 OF 15 DAYS', "PLEXIGLASS. IT'S SOMETHING.", 'MASKS: NO. WAIT, YES. TWO.',
  'THIS AD WAS FACT-CHECKED', '6 FEET APART (SOURCE: VIBES)', 'NEW GUIDANCE DROPS FRIDAY', 'MISINFORMATION? REPORT A BRO'];
const ROGAN_ADS = ['IVERMECTIN: ASK YOUR VET', 'RAW MILK: UDDERLY UNTESTED', 'USE CODE BRO FOR 20% OFF', 'SEED OILS ARE WATCHING YOU',
  'DID MY OWN RESEARCH: 1 VIDEO', 'GREEN POWDER. TASTES: LAWN.', 'COLD PLUNGE YOUR PROBLEMS', '3 HOURS. NO NOTES. NO EDITS.'];
void SATIRE;

function wrap2(text, max) {
  const words = text.split(' ');
  const lines = [''];
  for (const w of words) {
    const cur = lines[lines.length - 1];
    if ((cur + ' ' + w).trim().length > max && cur) lines.push(w); else lines[lines.length - 1] = (cur + ' ' + w).trim();
  }
  return lines;
}

function billboard(ctx, x, baseY, text, faction) {
  const lines = wrap2(text, 15);
  const w = Math.max(...lines.map((l) => pixelTextWidth(l))) + 10;
  const h = lines.length * 7 + 10;
  const top = baseY - h - 8;
  px(ctx, x + 6, top + h, '#1e1a2b', 2, 8); // legs
  px(ctx, x + w - 8, top + h, '#1e1a2b', 2, 8);
  px(ctx, x + 2, top + h + 4, '#1e1a2b', w - 4, 1);
  px(ctx, x - 1, top - 1, '#1e1a2b', w + 2, h + 2); // frame
  px(ctx, x, top, '#f4e9c9', w, h);
  px(ctx, x, top, faction === 'fauci' ? '#2ec4c6' : '#f0842c', w, 3); // header strip
  px(ctx, x, top + h - 1, '#d8ccb0', w, 1);
  lines.forEach((l, i) => pixelText(ctx, l, x + Math.floor((w - pixelTextWidth(l)) / 2), top + 6 + i * 7, '#1e1a2b'));
  for (let lx = x + 4; lx < x + w - 2; lx += 8) { px(ctx, lx, top - 3, '#1e1a2b', 1, 2); px(ctx, lx - 1, top - 4, '#ffe9a8', 3, 1); } // lamp row
  return w;
}

function brick(ctx, x, top, w, bottom, base, mortar) {
  px(ctx, x, top, base, w, bottom - top);
  for (let y = top + 3; y < bottom; y += 4) {
    px(ctx, x, y, mortar, w, 1);
    const off = (Math.floor(y / 4) % 2) * 4;
    for (let bx = x + off; bx < x + w; bx += 8) px(ctx, bx, y - 3, mortar, 1, 3);
  }
}

function storefront(ctx, x, w, name, faction, r) {
  const groundTop = 78;
  const awn = faction === 'fauci' ? ['#2ec4c6', '#eef3f5'] : faction === 'rogan' ? ['#f0842c', '#1c1c22'] : ['#d9b23a', '#f4e9c9'];
  // sign board
  const sw = Math.min(w - 6, pixelTextWidth(name) + 8);
  const sx = x + Math.floor((w - sw) / 2);
  px(ctx, sx - 1, groundTop - 1, '#f4e9c9', sw + 2, 11);
  px(ctx, sx, groundTop, '#1e1a2b', sw, 9);
  pixelText(ctx, name, sx + Math.floor((sw - pixelTextWidth(name)) / 2), groundTop + 2, faction === 'fauci' ? '#a8f0ea' : faction === 'rogan' ? '#ffc27a' : '#ffe9a8');
  // awning
  for (let i = 0; i < w - 4; i += 1) px(ctx, x + 2 + i, groundTop + 11, awn[Math.floor(i / 4) % 2], 1, 6);
  for (let i = 0; i < w - 4; i += 4) px(ctx, x + 2 + i, groundTop + 17, awn[Math.floor(i / 4) % 2], 4, i % 8 ? 1 : 2);
  // window with warm glow + door
  const doorW = 10;
  const winW = w - doorW - 12;
  px(ctx, x + 4, groundTop + 20, '#2c4a5e', winW, SIDEWALK_TOP - groundTop - 21);
  px(ctx, x + 7, groundTop + 24, '#ffdf9a', winW - 6, SIDEWALK_TOP - groundTop - 30);
  px(ctx, x + 4, groundTop + 20, '#4a6a80', winW, 1);
  // window props: silhouettes of products
  for (let i = 0; i < Math.floor((winW - 10) / 8); i += 1) {
    const ix = x + 9 + i * 8;
    px(ctx, ix, SIDEWALK_TOP - 11, faction === 'rogan' ? '#9c4a12' : '#156e7a', 4, 5);
    if (r() > 0.5) px(ctx, ix + 1, SIDEWALK_TOP - 13, '#f4e9c9', 2, 2);
  }
  px(ctx, x + w - doorW - 4, groundTop + 22, '#3a2a22', doorW, SIDEWALK_TOP - groundTop - 22);
  px(ctx, x + w - 7, groundTop + 32, '#d9b23a');
}

// Left end: the Institute (columns); right end: the Studio (ON AIR). Faction HQs.
function institute(ctx) {
  px(ctx, 0, 30, '#d8dde2', 130, SIDEWALK_TOP - 30);
  px(ctx, 0, 24, '#eef3f5', 136, 8);
  for (let i = 0; i < 14; i += 1) px(ctx, 0, 24 - i * 0.6, '#eef3f5', 136 - i * 9, 1);
  px(ctx, 0, 14, '#eef3f5', 70, 10);
  for (let cx = 8; cx < 128; cx += 16) { px(ctx, cx, 34, '#f4f7fa', 6, SIDEWALK_TOP - 38); px(ctx, cx + 4, 34, '#c3ced6', 2, SIDEWALK_TOP - 38); }
  px(ctx, 0, SIDEWALK_TOP - 4, '#c3ced6', 136, 4);
  px(ctx, 10, 40, '#156e7a', 110, 12);
  pixelText(ctx, 'INSTITUTE OF', 14, 42, '#eef3f5');
  pixelText(ctx, 'EXPERTISE', 74, 46, '#a8f0ea');
  px(ctx, 40, 64, '#156e7a', 50, 9);
  pixelText(ctx, 'TEAM FAUCI', 44, 66, '#eef3f5');
}
function studio(ctx) {
  const x = NEAR_W - 140;
  brick(ctx, x, 26, 140, SIDEWALK_TOP, '#2b2b33', '#1c1c22');
  px(ctx, x + 20, 36, '#1c1c22', 100, 20);
  px(ctx, x + 22, 38, '#d8343f', 96, 16);
  pixelText(ctx, 'ON AIR', x + 36, 41, '#fff6dc', 2);
  px(ctx, x + 28, 64, '#9c4a12', 84, 9);
  pixelText(ctx, 'THE STUDIO', x + 50, 66, '#ffc27a');
  px(ctx, x + 30, 80, '#f0842c', 80, 2);
  pixelText(ctx, 'TEAM ROGAN', x + 50, 86, '#f0842c');
  px(ctx, x + 60, 94, '#3a2a22', 20, SIDEWALK_TOP - 94);
  blob(ctx, x + 70, 18, 6, 6, '#2b2b33'); // giant mic on the roof
  px(ctx, x + 69, 24, '#8a909c', 2, 4);
}

export function nearRow() {
  const { c, ctx } = makeCanvas(NEAR_W, H);
  const r = rng(42);
  const facades = [['#7a3b3b', '#5e2c33'], ['#8c7a5c', '#776649'], ['#5a4a6a', '#4a3a5a'], ['#6b4a3a', '#563a2c'], ['#40566a', '#33465a']];
  let x = 140;
  let fi = 0;
  let ri = 0;
  let ai = 0;
  const end = NEAR_W - 140;
  const fAds = [...FAUCI_ADS].sort(() => r() - 0.5);
  const rAds = [...ROGAN_ADS].sort(() => r() - 0.5);
  while (x < end) {
    const w = Math.min(end - x, 96 + Math.floor(r() * 36));
    if (w < 60) { brick(ctx, x, 40, end - x, SIDEWALK_TOP, '#4a3a3a', '#3a2c2c'); break; }
    const top = 20 + Math.floor(r() * 36);
    const [base, mortar] = facades[Math.floor(r() * facades.length)];
    if (r() > 0.4) brick(ctx, x, top, w, SIDEWALK_TOP, base, mortar);
    else { px(ctx, x, top, base, w, SIDEWALK_TOP - top); for (let i = 0; i < 40; i += 1) px(ctx, x + Math.floor(r() * w), top + Math.floor(r() * (78 - top)), mortar); }
    px(ctx, x, top, '#1e1a2b', w, 2); // cornice
    px(ctx, x - 1, top + 2, '#1e1a2b', 1, SIDEWALK_TOP - top - 2);
    for (let wy = top + 8; wy < 70; wy += 14) { // upper windows
      for (let wx = x + 8; wx < x + w - 10; wx += 16) {
        px(ctx, wx - 1, wy - 1, '#1e1a2b', 10, 10);
        px(ctx, wx, wy, r() < 0.4 ? '#ffc86b' : '#2c3a4e', 8, 8);
        px(ctx, wx + 4, wy, '#1e1a2b', 1, 8);
      }
    }
    const mid = x + w / 2;
    const side = mid < NEAR_W / 2 ? 'fauci' : 'rogan';
    const shopList = side === 'fauci' ? FAUCI_SHOPS : ROGAN_SHOPS;
    storefront(ctx, x, w, side === 'fauci' ? shopList[fi++ % shopList.length] : shopList[ri++ % shopList.length], side, r);
    // billboard on the roof of every building; ads from both camps, mixed
    if (top > 26) {
      const ad = ai % 2 ? rAds[Math.floor(ai / 2) % rAds.length] : fAds[Math.floor(ai / 2) % fAds.length];
      billboard(ctx, x + 6, top, ad, ai % 2 ? 'rogan' : 'fauci');
      ai += 1;
    }
    x += w + 1;
  }
  institute(ctx);
  studio(ctx);

  // sidewalk
  px(ctx, 0, SIDEWALK_TOP, '#b0a493', NEAR_W, CURB_Y - SIDEWALK_TOP);
  px(ctx, 0, SIDEWALK_TOP, '#c9bead', NEAR_W, 1);
  px(ctx, 0, SIDEWALK_TOP + 1, '#8f8474', NEAR_W, 1); // building shadow line
  for (let sx = 0; sx < NEAR_W; sx += 32) px(ctx, sx, SIDEWALK_TOP + 2, '#8f8474', 1, CURB_Y - SIDEWALK_TOP - 2);
  px(ctx, 0, SIDEWALK_TOP + 13, '#a59985', NEAR_W, 1);
  for (let i = 0; i < 260; i += 1) px(ctx, Math.floor(r() * NEAR_W), SIDEWALK_TOP + 2 + Math.floor(r() * 24), r() > 0.5 ? '#a59985' : '#bdb2a0');
  // curb
  px(ctx, 0, CURB_Y, '#d6ccba', NEAR_W, 1);
  px(ctx, 0, CURB_Y + 1, '#6e665c', NEAR_W, 3);
  // asphalt
  px(ctx, 0, CURB_Y + 4, '#3a3a44', NEAR_W, H - CURB_Y - 4);
  for (let i = 0; i < 1400; i += 1) px(ctx, Math.floor(r() * NEAR_W), CURB_Y + 4 + Math.floor(r() * (H - CURB_Y - 4)), r() > 0.5 ? '#33333c' : '#44444f');
  px(ctx, 0, CURB_Y + 4, '#2e2e36', NEAR_W, 2); // gutter
  for (let lx = 0; lx < NEAR_W; lx += 32) px(ctx, lx, 162, '#d9b23a', 16, 2);
  for (let i = 0; i < 6; i += 1) { // manholes + cracks
    const mx = 120 + Math.floor(r() * (NEAR_W - 240));
    blob(ctx, mx, 172, 8, 2, '#2a2a31');
    px(ctx, mx - 5, 172, '#3e3e48', 10, 1);
    const cx = Math.floor(r() * NEAR_W);
    for (let k = 0; k < 8; k += 1) px(ctx, cx + k * 2, 150 + Math.floor(Math.sin(k) * 2), '#2a2a31', 2, 1);
  }
  // sidewalk props: lamp posts, hydrants, trash cans, newspaper boxes (dry street: halos in the air only)
  for (let lx = 60; lx < NEAR_W; lx += 180) {
    px(ctx, lx, 52, '#2b2b33', 2, CURB_Y - 52);
    px(ctx, lx - 2, CURB_Y - 2, '#2b2b33', 6, 2);
    px(ctx, lx, 50, '#2b2b33', 10, 2);
    px(ctx, lx + 7, 52, '#ffe9a8', 4, 2);
    for (let k = 1; k <= 3; k += 1) {
      ctx.globalAlpha = 0.12;
      blob(ctx, lx + 9, 54, 3 + k * 3, 2 + k * 2, '#ffe9a8');
    }
    ctx.globalAlpha = 1;
  }
  for (let hx = 150; hx < NEAR_W; hx += 260) {
    px(ctx, hx, CURB_Y - 9, '#c23b2e', 4, 8); px(ctx, hx - 1, CURB_Y - 7, '#c23b2e', 6, 2); px(ctx, hx + 1, CURB_Y - 10, '#e05a4a', 2, 1);
    const tx = hx + 90;
    px(ctx, tx, CURB_Y - 12, '#3a4a3a', 7, 11); px(ctx, tx - 1, CURB_Y - 13, '#2a3a2a', 9, 2);
    const nx = hx + 140;
    px(ctx, nx, SIDEWALK_TOP - 1, '#2e6ab0', 8, 10); px(ctx, nx + 1, SIDEWALK_TOP + 1, '#f4e9c9', 6, 3);
  }
  return c;
}

// A faction-colored banner flag for the moving front (drawn once, positioned per frame).
export function frontFlag() {
  const { c, ctx } = makeCanvas(24, 64);
  px(ctx, 11, 4, '#d6ccba', 2, 60);
  px(ctx, 13, 6, '#2ec4c6', 10, 12);
  px(ctx, 1, 6, '#f0842c', 10, 12);
  pixelText(ctx, 'VS', 7, 9, '#fff6dc');
  outline(ctx, 24, 64);
  return c;
}

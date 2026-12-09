// Storefront-row section "eastB": slots plunge bro alleyE studio (art x 972..1280). Owner: one artist, this file only.
//   paintEastB(ctx, env)   near row   f 1.0   canvas 1280 x 180 (the framework clips each half at the seam)
//
// West -> east:
//   PLUNGE & SAUNA  ice-blue tiled plunge shop under a charred-timber sauna box. Window: a towel-draped regular
//                   stands in a misting ice tank giving a shivering, blue-lipped thumbs-up; card "38 DEGREES" is
//                   zip-tied to the tank. Upstairs the sauna glows orange, steam leaks out of the tilted top pane,
//                   the enamel thermometer has burst its top, a chiller unit drips on the wall.
//   BRO SCIENCE     supplement shop: giant tubs, card "POWDER POWDER"; the SCIENCE half of the neon keeps
//                   failing; rooftop billboard "SEED OILS ARE WATCHING YOU" whose eye follows the camera.
//   alleyE          the tenement behind the alley has a foil-lined window (and a foil-wrapped aerial); a
//                   cardboard "5G-FREE ZONE" sign is zip-tied to the alley gate.
//   THE STUDIO      Team Rogan HQ, a converted brick warehouse: ON AIR light box straight over the doorway where
//                   the finish arch stands (props.js buildGoal: art x 1142..1197, y 61..130; nothing important
//                   behind its posts or crossbar), lit open doorway under a bulb canopy, the two hosts at their
//                   mics behind the upstairs window, neon mic blade sign, "3 HOURS..." poster, merch table.
// Animated objects (7 of the section budget of 8): flicks onair:0 (in step with the ground's ON AIR reflection),
// neon (steady halos), neonBad (the failing SCIENCE); sprites: SCIENCE core, plunge life (shiver, tub mist,
// sauna steam), billboard eye (follows the camera, blinks), hosts window (gesture, nod, level meters).
import { px, pixelText, pixelTextWidth, thick } from '../../pixel.js';

export const SLOT_IDS = ['plunge', 'bro', 'alleyE', 'studio'];

const X0 = 972; const X1 = 1280; // this section's columns: every stroke (base and light) stays inside
const SEED = 9720; // flicker seeds of this section (unique on the near layer)
const OUT = '#1b1220'; // outline of background things: softer than the fighters' ink
// Lettering that belongs to this section's own gags (shop names, cards and posters come from env.T).
const TEXT = { fiveG: ['5G-FREE', 'ZONE'], merch: 'MERCH', tub: 'MASS' };

const tw = (s, k = 1) => pixelTextWidth(s, k);
const find = (list, re, d) => (Array.isArray(list) && list.find((s) => re.test(s))) || d;

// ------------------------------------------------------------------------------------ helpers
// Running-bond courses (bricks, tiles, boards) on a global grid, so neighbouring walls line up.
// tone = { base, joint, lite, dark }; ch / bl = course height / unit length, joint included.
function courses(ctx, K, x, y, w, h, tone, seed, o = {}) {
  const ch = o.ch || 3; const bl = o.bl || 6; const pd = o.pd ?? 0.16; const pl = o.pl ?? 0.12;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  px(ctx, x, y, tone.base, w, h);
  for (let cy = y - (((y % ch) + ch) % ch); cy < y + h; cy += ch) {
    const row = Math.floor(cy / ch);
    px(ctx, x, cy + ch - 1, tone.joint, w, 1);
    const off = (row & 1) ? (bl >> 1) : 0;
    for (let bx = x - ((((x - off) % bl) + bl) % bl); bx < x + w; bx += bl) {
      if (!o.noHead) px(ctx, bx + bl - 1, cy, tone.joint, 1, ch - 1);
      const r = K.hash2(bx, cy, seed);
      if (r < pd) px(ctx, bx, cy, tone.dark, bl - 1, ch - 1);
      else if (r > 1 - pl) px(ctx, bx, cy, tone.lite, bl - 1, ch - 1);
    }
  }
  ctx.restore();
}
// Soft light baked into what is already painted (source-atop): the look that survives quality 'low'.
function wash(ctx, P, x, y, r, color, a, squash = 1) {
  ctx.save(); ctx.globalCompositeOperation = 'source-atop';
  ctx.translate(x + 0.5, y + 0.5); ctx.scale(1, squash);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, P.rgba(color, a)); g.addColorStop(0.45, P.rgba(color, a * 0.45)); g.addColorStop(1, P.rgba(color, 0));
  ctx.fillStyle = g; ctx.fillRect(-r - 1, -r - 1, r * 2 + 2, r * 2 + 2);
  ctx.restore();
}
// Two diagonal streaks of reflected light across a pane.
function sheen(ctx, P, x, y, w, h, color, a = 0.1, at = 0.35) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = P.rgba(color, a);
  const sx = x + Math.round(w * at);
  for (let j = 0; j < h; j += 1) { ctx.fillRect(sx + h - j, y + j, 3, 1); ctx.fillRect(sx + h - j + 6, y + j, 1, 1); }
  ctx.restore();
}
const canvas = (K, w, h, draw) => { const { c, ctx } = K.makeCanvas(w, h); if (draw) draw(ctx); return c; };
// Soft coloured halo around whatever is opaque in `src` (a small stamp), drawn additively into a light canvas.
function halo(K, g, src, x, y, color, a = 0.5, bleed = 3) {
  const tc = canvas(K, src.width, src.height, (t) => { t.drawImage(src, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = color; t.fillRect(0, 0, src.width, src.height); });
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let dy = -bleed; dy <= bleed; dy += 1) {
    for (let dx = -bleed; dx <= bleed; dx += 1) {
      const d = Math.hypot(dx, dy) / (bleed + 1);
      if (d >= 1) continue;
      g.globalAlpha = (a * (1 - d) * (1 - d)) / (bleed * 1.2);
      g.drawImage(tc, x + dx, y + dy);
    }
  }
  g.restore();
}
// The palette with a memoised perceptual mix (the painters mix the same pairs many times).
function memoPalette(P) {
  const memo = new Map();
  return { ...P, mix: (a, b, t) => { const key = `${a}${b}${t}`; let v = memo.get(key); if (v === undefined) { v = P.mix(a, b, t); memo.set(key, v); } return v; } };
}
// Sprite frames painted side by side into one strip (the life runner takes { canvas, fw, fh } as is).
function strip(K, fw, fh, n, draw) {
  const { c, ctx } = K.makeCanvas(fw * n, fh);
  for (let f = 0; f < n; f += 1) { ctx.save(); ctx.beginPath(); ctx.rect(f * fw, 0, fw, fh); ctx.clip(); ctx.translate(f * fw, 0); draw(ctx, f); ctx.restore(); }
  return { canvas: c, fw, fh };
}
// Draw a list of [x, y, w?, h?] cells in one colour.
function cells(ctx, list, c, ox = 0, oy = 0) { ctx.fillStyle = c; for (const [x, y, w = 1, h = 1] of list) ctx.fillRect(ox + x, oy + y, w, h); }

// ------------------------------------------------------------------------------------ entry
export function paintEastB(ctx, env) {
  const S = {};
  for (const s of env.layout.SLOTS) if (SLOT_IDS.includes(s.id)) S[s.id] = s;
  if (!S.plunge || !S.bro || !S.alleyE || !S.studio) return;
  const opened = [];
  const clip = (c) => { c.save(); c.beginPath(); c.rect(X0, 0, X1 - X0, env.H); c.clip(); opened.push(c); return c; };
  const k = {
    ctx: clip(ctx), env, P: memoPalette(env.P), L: env.L, K: env.K, low: env.quality === 'low',
    glow: clip(env.glow), neon: clip(env.flick('neon', SEED + 1)), onair: clip(env.flick('onair', 0)), bad: clip(env.flick('neonBad', SEED + 2))
  };
  const D = env.T.data;
  const text = {
    cold: find(D.windowSigns, /\b38\b/, '38 DEGREES'),
    powder: find(D.windowSigns, /POWDER/, 'POWDER POWDER'),
    seed: find(D.billboards, /SEED OIL/, 'SEED OILS ARE WATCHING YOU'),
    hours: find(D.billboards, /^3 HOURS/, '3 HOURS. NO NOTES. NO EDITS.')
  };
  paintAlleyBack(k, S.alleyE);
  paintBro(k, S.bro, text);
  paintPlunge(k, S.plunge, text);
  paintStudio(k, S.studio, text);
  paintAlleyFront(k, S.alleyE);
  for (let i = opened.length - 1; i >= 0; i -= 1) opened[i].restore();
}

// ------------------------------------------------------------------------------------ PLUNGE & SAUNA
function paintPlunge(k, s, text) {
  const { ctx, env, P, L, K, glow: G } = k;
  const x0 = s.x; const w = s.w; const top = s.roof; // 972, 74, 32
  const t = env.t(x0 + w / 2);
  const key = P.keyAt(t); const lamp = P.lampAt(t);
  const cyan = P.NEON[env.T.shop(s.id).neon] || P.NEON.cyan;
  const ember = '#ff8a3c';

  // ---- upper storey: a sauna box clad in charred timber, vertical boards (y top..58)
  const cd = '#2c2428';
  const boards = ['#221a20', '#272026', '#2c2428', '#322a30', '#382f35'].map((b) => [b, P.mix(b, '#6a5a62', 0.4)]);
  for (let i = 0; i < w; i += 4) {
    const [base, edge] = boards[Math.floor(K.hash2(i >> 2, 3, 51) * 5)]; const bh = 59 - top - 2;
    px(ctx, x0 + i, top + 2, '#120c12', 1, bh); px(ctx, x0 + i + 1, top + 2, edge, 1, bh); px(ctx, x0 + i + 2, top + 2, base, Math.min(2, w - i - 2), bh);
  }
  if (!k.low) for (let j = top + 2; j < 59; j += 1) for (let i = 1; i < w; i += 1) { const h = K.hash2(x0 + i, j, 52); if ((i & 3) && h > 0.93) px(ctx, x0 + i, j, h > 0.975 ? '#4e4248' : '#18121a'); }
  px(ctx, x0, top, P.mix(P.R.metal[3], key, 0.4), w, 1); px(ctx, x0, top + 1, P.R.metal[1], w, 1); // coping
  L.shade(ctx, x0, top + 2, w, 4, OUT, 0.5, 0, 'down');
  px(ctx, x0 + w - 1, top + 2, P.mix('#3a3036', key, 0.35), 1, 57 - top); // dawn rim on the east edge
  // the sauna stove's flue on the roof: steel pipe, rain cap, scorched collar
  const fx = 1031;
  px(ctx, fx - 2, top - 1, P.R.metal[1], 7, 1); px(ctx, fx - 1, top - 2, '#4a2a24', 5, 1);
  px(ctx, fx, top - 8, P.R.metal[2], 3, 6); px(ctx, fx, top - 8, P.mix(P.R.metal[4], key, 0.35), 1, 6); px(ctx, fx + 2, top - 8, P.R.metal[1], 1, 6);
  px(ctx, fx - 2, top - 10, P.mix(P.R.metal[3], key, 0.4), 7, 1); px(ctx, fx - 1, top - 9, P.R.metal[1], 5, 1);
  px(ctx, x0, 58, '#0e0a10', w, 1); // underside of the box

  // sauna window: orange box of heat, top pane tilted open
  const SW = { x: 998, y: 39, w: 42, h: 16 };
  wash(ctx, P, SW.x + SW.w / 2, SW.y + SW.h / 2, 40, ember, 0.3, 0.6);
  px(ctx, SW.x - 2, SW.y - 2, P.mix(cd, OUT, 0.5), SW.w + 4, 1);
  px(ctx, SW.x - 1, SW.y - 1, OUT, SW.w + 2, SW.h + 2);
  paintSaunaInside(k, SW);
  px(ctx, SW.x - 2, SW.y + SW.h + 1, P.mix(P.R.sand[4], ember, 0.3), SW.w + 4, 1); // sill
  px(ctx, SW.x - 2, SW.y + SW.h + 2, P.mix(cd, OUT, 0.45), SW.w + 4, 1);
  L.bar(G, SW.x, SW.y, SW.w, SW.h, ember, 0.32, 5);
  L.glow(G, SW.x + 6, SW.y + 12, 16, '#ffb060', 0.18);

  // the thermometer has given up (enamel board, mercury out of the top)
  const TX = 988; const TY = 35;
  px(ctx, TX, TY, OUT, 7, 22);
  px(ctx, TX + 1, TY + 1, P.mix('#d8c8ae', lamp, 0.2), 5, 20);
  px(ctx, TX + 1, TY + 1, P.mix('#f0e4cc', lamp, 0.25), 1, 20);
  for (let y = TY + 3; y < TY + 16; y += 2) { px(ctx, TX + 1, y, '#6a5a50'); px(ctx, TX + 5, y, '#6a5a50'); }
  px(ctx, TX + 2, TY + 2, '#7a3030', 3, 15); px(ctx, TX + 3, TY + 2, '#ff4a3a', 1, 15);
  px(ctx, TX + 2, TY + 16, '#c8302a', 3, 3); px(ctx, TX + 1, TY + 17, '#c8302a', 5, 1); px(ctx, TX + 2, TY + 16, '#ff7a5a');
  cells(ctx, [[TX + 3, TY - 1], [TX + 2, TY - 2], [TX + 4, TY - 3], [TX + 1, TY - 3], [TX + 5, TY - 1]], '#ff4a3a');
  L.glow(G, TX + 3, TY - 1, 4, '#ff6a4a', 0.3);
  // the lamp beside it warms the timber
  wash(ctx, P, 981, 51, 24, lamp, 0.2);
  // a wall-mounted condenser (the plunge's chiller), its drip stain, its pipe
  const AX = 975; const AY = 37;
  L.shade(ctx, AX + 5, AY + 8, 2, 10, '#0a0608', 0.5, 0, 'down');
  px(ctx, AX, AY, OUT, 11, 8); px(ctx, AX + 1, AY + 1, '#6c7284', 9, 6); px(ctx, AX + 1, AY + 1, '#8e94a4', 9, 1);
  cells(ctx, [[2, 2, 5, 4], [1, 3, 7, 2]], '#3a3e4c', AX + 1, AY);
  cells(ctx, [[3, 3, 3, 2], [4, 2, 1, 4]], '#5a5e6e', AX + 1, AY); px(ctx, AX + 5, AY + 4, '#2a2c38');
  px(ctx, AX + 9, AY + 2, '#4a4e5c', 1, 4); px(ctx, AX + 1, AY + 8, P.R.metal[1], 1, 2); px(ctx, AX + 9, AY + 8, P.R.metal[1], 1, 2); // fins, brackets
  px(ctx, AX + 10, AY + 4, '#7ec8d8', 1, 1); // a frosty pipe joint

  // ---- ground floor: ice-blue subway tile
  const tl = P.mix('#557d8e', P.ambientAt(t), 0.2);
  const tile = { base: tl, joint: P.mix(tl, '#101a26', 0.4), lite: P.mix(tl, '#a2d0dc', 0.3), dark: P.mix(tl, '#101a26', 0.18) };
  courses(ctx, K, x0, 59, w, 54, tile, 61, { ch: 3, bl: 5, pd: 0.1, pl: 0.12 });
  L.shade(ctx, x0, 59, w, 4, OUT, 0.6, 0.1, 'down');

  // ---- sign: navy board, cyan neon, snow on top
  const bx = x0 + 1; const bw = w - 2;
  px(ctx, bx - 1, 61, OUT, bw + 2, 13);
  px(ctx, bx, 62, '#0d1828', bw, 11);
  px(ctx, bx, 62, P.mix('#5ab0c4', '#0d1828', 0.35), bw, 1); px(ctx, bx, 72, '#1a3044', bw, 1);
  for (let x = bx - 1; x < bx + bw + 1; x += 1) { const h = K.hash2(x, 5, 71); if (h > 0.3) px(ctx, x, h > 0.78 ? 59 : 60, h > 0.6 ? '#e8f8fc' : '#b8dce6', 1, h > 0.78 ? 2 : 1); }
  const name = env.T.fit(env.T.shop(s.id).name, w - 10);
  const nx = Math.round(x0 + (w - tw(name)) / 2);
  L.neonText(ctx, k.neon, name, nx, 64, cyan, { halo: 0.6, bleed: 3 });
  // snowflake + flame: cold and hot
  const nEnd = nx + tw(name);
  if (nx - bx >= 8 && bx + bw - nEnd >= 7) {
    const ix0 = Math.round((bx + 1 + nx - 1) / 2) - 2; const ix1 = Math.round((nEnd + bx + bw - 1) / 2) - 2;
    cells(ctx, [[0, 0], [2, 0], [4, 0], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [3, 2], [4, 2], [1, 3], [2, 3], [3, 3], [0, 4], [2, 4], [4, 4]], '#c8f6ff', ix0, 64);
    px(ctx, ix0 + 2, 66, cyan);
    cells(ctx, [[2, 0], [1, 1], [2, 1], [1, 2], [2, 2], [3, 2], [0, 3], [1, 3], [3, 3], [4, 3], [1, 4], [2, 4], [3, 4]], '#ff9a3c', ix1, 64);
    cells(ctx, [[2, 2], [2, 3]], '#ffe0a0', ix1, 64);
    L.glow(k.neon, ix0 + 2, 66, 5, cyan, 0.35); L.glow(k.neon, ix1 + 2, 67, 5, '#ff9a3c', 0.35);
  }
  L.bar(G, bx, 62, bw, 11, cyan, 0.08, 4);

  // ---- canopy with icicles
  px(ctx, x0 + 2, 74, '#d4f0f6', w - 4, 1);
  px(ctx, x0 + 2, 75, '#3c4e64', w - 4, 2); px(ctx, x0 + 2, 77, '#1a2232', w - 4, 1);
  for (let x = x0 + 3; x < x0 + w - 3; x += 1) {
    const h = K.hash2(x, 9, 73); if (h < 0.42) continue;
    const len = h > 0.9 ? 4 : h > 0.7 ? 3 : 2;
    px(ctx, x, 78, '#9ed2e0', 1, len - 1); px(ctx, x, 78 + len - 1, '#e8faff');
  }
  L.shade(ctx, x0, 78, w, 6, OUT, 0.5, 0, 'down');

  // ---- window: the ice bath (the guy and the mist are a sprite)
  const WN = { x: 977, y: 81, w: 52, h: 26 };
  px(ctx, WN.x - 1, WN.y - 1, OUT, WN.w + 2, WN.h + 2);
  const tank = paintIceRoom(k, WN, text.cold);
  sheen(ctx, P, WN.x, WN.y, WN.w, WN.h, '#dff8ff', 0.06, 0.62);
  // frost creeping in from the corners of the glass
  if (!k.low) for (let j = 0; j < WN.h; j += 1) {
    for (let i = 0; i < WN.w; i += 1) {
      const dx = Math.min(i, WN.w - 1 - i); const dy = Math.min(j, WN.h - 1 - j);
      const f = 1.25 - Math.hypot(dx, dy * 1.3) / 6 + (K.hash2(WN.x + i, WN.y + j, 77) - 0.5) * 0.7;
      if (f > 0.62 && !(i + WN.x >= tank.card.x && i + WN.x < tank.card.x + tank.card.w && j + WN.y >= tank.card.y && j + WN.y < tank.card.y + tank.card.h)) px(ctx, WN.x + i, WN.y + j, f > 1.05 ? '#b4dcea' : '#6c96aa');
    }
  }
  px(ctx, WN.x - 1, WN.y + WN.h, P.mix(P.R.sand[4], '#9ad8e8', 0.25), WN.w + 2, 1); // sill
  px(ctx, WN.x - 1, WN.y + WN.h + 1, P.mix(tl, OUT, 0.4), WN.w + 2, 1);
  L.bar(G, WN.x, WN.y, WN.w, WN.h, '#9fe8f0', 0.1, 4);

  // ---- door: frosted glass
  const DX = 1031;
  px(ctx, DX, 80, OUT, 13, 33);
  px(ctx, DX + 1, 81, P.R.metal[2], 11, 32);
  ctx.fillStyle = '#4e7484'; ctx.fillRect(DX + 2, 82, 9, 22);
  for (let j = 0; j < 22; j += 1) for (let i = 0; i < 9; i += 1) if (K.bayer4(i, j) < 0.25 + j / 60) px(ctx, DX + 2 + i, 82 + j, '#6e98a6');
  px(ctx, DX + 2, 82, '#9cc8d4', 9, 1);
  px(ctx, DX + 3, 89, P.R.metal[5], 1, 8); px(ctx, DX + 4, 89, P.R.metal[3], 1, 8); // pull handle
  px(ctx, DX + 2, 105, P.R.metal[3], 9, 6); px(ctx, DX + 2, 105, P.R.metal[4], 9, 1); // kick plate
  L.bar(G, DX + 2, 82, 9, 22, '#9fe8f0', 0.05, 2);

  // ---- life: shivering thumbs-up guy, tub mist, sauna steam (one sprite)
  plungeLife(k, WN, SW, tank);
}

function paintSaunaInside(k, SW) {
  const { ctx, P } = k;
  const { x, y, w, h } = SW;
  // tilted top pane (hopper): dark gap, glass catching the glow
  px(ctx, x, y, '#5a2a1a', w, 3); px(ctx, x, y, '#2a1410', w, 1); px(ctx, x, y + 2, '#ffbe7a', w, 1);
  // panelled walls lit by the stove
  for (let i = 0; i < w; i += 1) {
    const d = Math.abs(i - 5) / w;
    const c = P.mix('#ffa255', '#b4541e', Math.min(1, d * 1.6));
    px(ctx, x + i, y + 3, (i % 4 === 3) ? P.mix(c, '#5a2410', 0.35) : c, 1, h - 3);
  }
  // benches (two tiers)
  px(ctx, x + 14, y + 8, '#ffc88a', w - 14, 1); px(ctx, x + 14, y + 9, '#8a3c16', w - 14, 2);
  px(ctx, x + 9, y + 12, '#ffbf80', w - 9, 1); px(ctx, x + 9, y + 13, '#7a3412', w - 9, 3);
  for (let i = x + 16; i < x + w; i += 6) px(ctx, i, y + 10, '#6a2c10', 1, 2);
  // stove: stones glowing on a steel box
  px(ctx, x + 1, y + 9, '#3a2422', 7, 7); px(ctx, x + 2, y + 10, '#5a3a32', 5, 1);
  cells(ctx, [[1, 7, 2, 2], [3, 6, 2, 3], [5, 7, 2, 2], [2, 8, 4, 1]], '#7a5a50', x, y);
  cells(ctx, [[3, 6], [1, 7], [5, 7], [4, 8]], '#ffcf7a', x, y);
  // bucket + ladle
  px(ctx, x + 10, y + 9, '#7a3a18', 3, 3); px(ctx, x + 10, y + 10, '#c0702a', 3, 1); px(ctx, x + 13, y + 7, '#5a2a12', 1, 3); px(ctx, x + 12, y + 6, '#5a2a12', 2, 1);
  // the regular, towel on his head, melting on the top bench
  const g = x + 26;
  const sk = '#7a3420'; const tw0 = '#ffe6c8';
  px(ctx, g, y + 3, tw0, 5, 2); px(ctx, g + 1, y + 2, tw0, 3, 1); // towel turban
  px(ctx, g, y + 5, sk, 5, 3); px(ctx, g + 5, y + 6, sk); // head (looking right)
  px(ctx, g - 1, y + 8, sk, 7, 4); // slumped torso
  px(ctx, g + 4, y + 9, '#ffd7a8'); // shine of sweat
  px(ctx, g - 1, y + 7, '#ffcf9a', 1, 3); // rim light from the stove
  px(ctx, g - 2, y + 11, tw0, 9, 2); // towel on the lap
  px(ctx, g, y + 13, sk, 2, 3); px(ctx, g + 4, y + 13, sk, 2, 3); // legs to the lower bench
  // steam haze
  ctx.save(); ctx.globalAlpha = 0.18; px(ctx, x, y + 3, '#fff0e0', w, 3); ctx.globalAlpha = 0.1; px(ctx, x, y + 6, '#fff0e0', w, 3); ctx.restore();
  sheen(ctx, P, x, y, w, h, '#fff4e0', 0.12, 0.5);
}

// The cold room behind the plunge window: a galvanised stock tank full of ice with the "38 DEGREES" card
// zip-tied to it. Returns the tank and card rects (the life sprite stands the guy in the tank).
function paintIceRoom(k, WN, txt) {
  const { ctx, env, P } = k;
  const { x, y, w, h } = WN;
  for (let j = 0; j < h; j += 1) px(ctx, x, y + j, P.mix('#162a38', '#244858', j / h), w, 1);
  for (let j = 4; j < h - 8; j += 4) px(ctx, x, y + j, P.rgba('#0e1c26', 0.45), w, 1);
  for (let i = 3; i < w; i += 6) px(ctx, x + i, y + 2, P.rgba('#0e1c26', 0.3), 1, h - 10);
  px(ctx, x, y, '#7fe3dc', w, 1); px(ctx, x, y + 1, '#3a7e88', w, 1); // LED strip
  // tank
  const T = { x: x + 2, y: y + 14, w: w - 4, h: h - 14 };
  px(ctx, T.x + 1, T.y - 1, '#7ccbe0', T.w - 2, 1); // water line
  px(ctx, T.x + 1, T.y, '#a8bcc8', T.w - 2, 1); px(ctx, T.x, T.y + 1, '#7e92a2', T.w, 1);
  px(ctx, T.x, T.y + 2, '#5e7486', T.w, T.h - 3); px(ctx, T.x + 1, T.y + T.h - 1, '#34465a', T.w - 2, 1);
  for (let i = 2; i < T.w - 1; i += 3) px(ctx, T.x + i, T.y + 2, '#4a5e70', 1, T.h - 3);
  px(ctx, T.x + 1, T.y + 2, '#8ea6b4', 1, T.h - 3); px(ctx, T.x + T.w - 2, T.y + 2, '#3a4c5e', 1, T.h - 3);
  cells(ctx, [[3, -3, 3, 2], [9, -2, 2, 1], [32, -3, 3, 2], [39, -2, 3, 1], [44, -2, 2, 1]], '#e4fbff', T.x, T.y);
  cells(ctx, [[5, -2], [33, -2], [34, -2], [40, -2]], '#94d2e6', T.x, T.y);
  // the card, zip-tied across the tank's belly
  let lines = [env.T.fit(txt, T.w - 8)];
  if (lines[0] !== txt) lines = env.T.wrap(txt, Math.floor((T.w - 7) / 4), 2).map((l) => env.T.fit(l, T.w - 8));
  const cw = Math.max(...lines.map((l) => tw(l))) + 5; const ch = lines.length * 6 + 1;
  const card = { x: T.x + Math.round((T.w - cw) / 2), y: T.y + T.h - ch - 2, w: cw, h: ch };
  px(ctx, card.x, card.y, '#8296a2', card.w, card.h); px(ctx, card.x, card.y, '#a8bac4', card.w, 1); px(ctx, card.x, card.y + card.h - 1, '#6c8290', card.w, 1);
  px(ctx, card.x - 1, card.y + 1, '#d8e0e4'); px(ctx, card.x + card.w, card.y + 1, '#d8e0e4'); // zip ties
  lines.forEach((l, i) => pixelText(ctx, l, card.x + 3, card.y + 1 + i * 6, '#142438'));
  ctx.save(); ctx.beginPath(); ctx.rect(card.x + 3, card.y + 1, tw(lines[0].split(' ')[0]), 5); ctx.clip(); pixelText(ctx, lines[0], card.x + 3, card.y + 1, '#1e58b0'); ctx.restore(); // the number in blue
  // a pool thermometer clipped to the rim, bulb in the ice
  const th = T.x + T.w - 7;
  px(ctx, th - 1, T.y - 8, '#2a3644', 3, 9); px(ctx, th, T.y - 7, '#dfe8ee', 1, 7); px(ctx, th, T.y - 3, '#3a7ad8', 1, 4);
  px(ctx, th - 1, T.y, '#9aacb8', 3, 2);
  return { ...T, card };
}

function plungeLife(k, WN, SW, tank) {
  const { env, K } = k;
  const ox = 977; const oy = 25; const fw = 64; const fh = 82; const N = 8;
  const frames = strip(K, fw, fh, N, (c, f) => {
    // sauna steam: thin wisps leaking from the tilted pane, curling up the wall
    c.fillStyle = '#fff0e0';
    for (let p = 0; p < 5; p += 1) {
      const ph = ((f / N) + p / 5) % 1;
      const sx = SW.x - ox + 4 + p * 8;
      const sy = SW.y - oy - 1 - Math.round(ph * 12);
      const sway = Math.round(Math.sin((ph * 2 + p * 0.7) * Math.PI) * 1.4);
      c.globalAlpha = 0.5 * (1 - ph) * (ph < 0.12 ? ph / 0.12 : 1);
      c.fillRect(sx + sway, sy, 1, 3); c.fillRect(sx + sway + (p & 1 ? 1 : -1), sy - 2, 1, 2);
    }
    c.globalAlpha = 1;
    // the guy, standing in the ice to the waist: towel round the shoulders, blue lips, thumbs up, shivering
    const jit = [0, 1, 0, -1, 1, 0, -1, 0][f];
    const gx = tank.x + Math.round(tank.w / 2) - 3 - ox + jit; const gy = WN.y + 2 - oy;
    const skin = '#b88e82'; const shade = '#7c6a7a'; const hair = '#3a2a2a'; const towel = '#dcd6cc';
    cells(c, [[0, 1, 7, 5], [1, 6, 5, 1]], skin, gx, gy);
    cells(c, [[1, 0, 5, 1], [0, 1, 7, 1], [0, 2, 1, 1], [6, 2, 1, 1]], hair, gx, gy);
    cells(c, [[0, 3, 1, 3], [1, 6, 1, 1]], shade, gx, gy);
    cells(c, [[2, 3], [4, 3]], '#1c1a22', gx, gy);
    cells(c, [[2, 5, 3, 1]], '#f2f2f4', gx, gy); cells(c, [[1, 5], [5, 5]], '#5a6ec8', gx, gy); // chattering grin, blue lips
    cells(c, [[2, 7, 3, 1]], shade, gx, gy); // neck
    cells(c, [[-2, 8, 11, 2], [-2, 10, 3, 2], [6, 10, 3, 2]], towel, gx, gy);
    cells(c, [[-2, 9, 11, 1]], '#58b4cc', gx, gy);
    cells(c, [[1, 10, 5, 2]], skin, gx, gy); cells(c, [[2, 11, 3, 1]], shade, gx, gy);
    cells(c, [[-3, 7, 1, 2], [-4, 4, 2, 3], [-4, 2, 1, 2]], skin, gx, gy); cells(c, [[-3, 5], [-3, 6]], shade, gx, gy); // thumbs up
    // ice mist: soft wisps off the water, either side of the guy, spilling over the rim
    c.fillStyle = '#d8f4ff';
    for (let p = 0; p < 6; p += 1) {
      const ph = ((f / N) + p / 6) % 1;
      const side = p % 2 ? 1 : -1;
      const mx = tank.x + tank.w / 2 - ox + side * (7 + ((p * 5) % 13)) + Math.round(ph * 2 * side);
      const my = tank.y - 2 - oy - Math.round(ph * 9);
      c.globalAlpha = 0.36 * Math.sin(ph * Math.PI);
      c.fillRect(mx - 2, my, 5, 1); c.fillRect(mx - 1, my - 1, 3, 1);
    }
    c.globalAlpha = 0.24;
    c.fillRect(tank.x - ox + 1 + (f % 3), tank.y - oy + 1, 7, 1); c.fillRect(tank.x + tank.w - 10 - ox - (f % 2), tank.y - oy + 1, 6, 1);
    c.globalAlpha = 1;
    // the cold is visible on the water around him
    c.fillStyle = '#e4fbff'; c.globalAlpha = 0.8; c.fillRect(gx - 2, tank.y - oy - 1, 1, 1); c.fillRect(gx + 8, tank.y - oy - 1, 1, 1); c.globalAlpha = 1;
  });
  env.sprite({ id: 'eastB:plunge', frames, x: ox, y: oy, fps: 7, order: 4 });
}

// ------------------------------------------------------------------------------------ BRO SCIENCE
function paintBro(k, s, text) {
  const { ctx, env, P, L, K, glow: G } = k;
  const x0 = s.x; const w = s.w; const top = s.roof; // 1046, 74, 60
  const t = env.t(x0 + w / 2);
  const key = P.keyAt(t); const lamp = P.lampAt(t);
  const pink = P.NEON[env.T.shop(s.id).neon] || P.NEON.pink;

  billboard(k, s, text);

  // ---- wall: black-painted brick
  const wb = '#2c2234';
  const wall = { base: wb, joint: P.mix(wb, '#0c0810', 0.45), lite: P.mix(wb, '#463a4e', 0.5), dark: P.mix(wb, '#0c0810', 0.22) };
  courses(ctx, K, x0, top + 2, w, 113 - top - 2, wall, 41, { pd: 0.12, pl: 0.1 });
  px(ctx, x0, top, P.mix('#5a4a5c', key, 0.35), w, 1); px(ctx, x0, top + 1, '#1a1420', w, 1); // coping
  px(ctx, x0 + w - 3, top + 2, P.mix(wb, '#463a4e', 0.6), 3, 51); px(ctx, x0 + w - 1, top + 2, P.mix(wb, key, 0.25), 1, 51); // east pier
  px(ctx, x0, top + 2, '#221a28', 2, 51);
  wash(ctx, P, 1115, 64, 22, lamp, 0.22, 1.2); // the street lamp at the alley

  // ---- fascia: glossy black, pink neon; the SCIENCE half is unreliable
  const fx = x0 + 3; const fw = w - 6;
  px(ctx, fx - 1, 61, OUT, fw + 2, 13);
  px(ctx, fx, 62, '#15101a', fw, 11);
  px(ctx, fx, 62, '#4a3448', fw, 1); px(ctx, fx + 1, 63, '#3a1830', fw - 2, 1); px(ctx, fx + 1, 71, '#3a1830', fw - 2, 1);
  const name = env.T.fit(env.T.shop(s.id).name, w - 10);
  const nx = Math.round(x0 + (w - tw(name)) / 2);
  const cut = name.lastIndexOf(' ');
  const steady = cut > 0 ? name.slice(0, cut) : name; const flaky = cut > 0 ? name.slice(cut + 1) : '';
  L.neonText(ctx, k.neon, steady, nx, 64, pink, { halo: 0.6, bleed: 3 });
  if (flaky) {
    const fx2 = nx + (cut + 1) * 4;
    pixelText(ctx, flaky, fx2, 65, P.mix(pink, OUT, 0.7)); // tube shadow
    pixelText(ctx, flaky, fx2, 64, P.mix(pink, '#2a1a26', 0.62)); // unlit glass
    L.haloText(k.bad, flaky, fx2, 64, pink, 1, 0.6, 3);
    pixelText(k.bad, flaky, fx2, 64, P.rgba(pink, 0.35));
    env.sprite({ id: 'eastB:science', frames: canvas(env.K, tw(flaky), 5, (c) => pixelText(c, flaky, 0, 0, P.mix(pink, '#ffffff', 0.5))), x: fx2, y: 64, flicker: 'neonBad', seed: SEED + 2, order: 6 });
  }
  // dumbbells either side
  const bell = [[0, 0, 2, 5], [6, 0, 2, 5], [2, 2, 4, 1]];
  for (const dx of [fx + 2, fx + fw - 10]) {
    if ((dx < nx && dx + 8 > nx - 2) || (dx > nx && dx < nx + tw(name) + 2)) continue;
    cells(ctx, bell, P.mix(pink, OUT, 0.35), dx, 66); cells(ctx, bell, P.mix(pink, '#ffffff', 0.35), dx, 65);
    L.glow(k.neon, dx + 4, 67, 6, pink, 0.3);
  }
  L.bar(G, fx, 62, fw, 11, pink, 0.07, 4);

  // ---- awning: black + pink stripes, scalloped valance, folds
  const ax = x0 + 2; const aw = 1110 - ax;
  for (let i = 0; i < aw; i += 1) {
    const st = (i >> 2) & 1; const base = st ? '#7a2654' : '#1e1824';
    const fold = (i % 8 === 7) ? 0.35 : (i % 8 === 0) ? -0.14 : 0;
    const c0 = fold > 0 ? P.mix(base, OUT, fold) : fold < 0 ? P.mix(base, '#ffffff', -fold) : base;
    px(ctx, ax + i, 73, P.mix(c0, '#ff9ac8', 0.35), 1, 1); // top edge lit by the neon above
    px(ctx, ax + i, 74, P.mix(c0, '#ff9ac8', 0.12), 1, 1);
    px(ctx, ax + i, 75, c0, 1, 2);
    px(ctx, ax + i, 77, P.mix(c0, OUT, 0.2), 1, 1);
    px(ctx, ax + i, 78, P.mix(c0, OUT, 0.4), 1, 1); // the turn into the valance
    const sc = i & 3; px(ctx, ax + i, 79, P.mix(c0, '#ffffff', 0.06), 1, sc === 0 || sc === 3 ? 1 : 2);
  }
  L.shade(ctx, x0, 81, w, 6, OUT, 0.5, 0, 'down');

  // ---- window: a pyramid of tubs, one GIANT tub, the card (kept dim: fighters stand in front of it)
  const WN = { x: 1064, y: 82, w: 51, h: 25 };
  px(ctx, WN.x - 1, WN.y - 1, OUT, WN.w + 2, WN.h + 2);
  for (let j = 0; j < WN.h; j += 1) px(ctx, WN.x, WN.y + j, P.mix('#2e1626', '#4a2238', j / WN.h), WN.w, 1);
  px(ctx, WN.x, WN.y, '#9a3a70', WN.w, 1); px(ctx, WN.x, WN.y + 1, '#5a2444', WN.w, 1); // pink strip light
  px(ctx, WN.x, WN.y + WN.h - 2, '#24121e', WN.w, 2); // display plinth
  const tubs = [['#1a1620', '#a83a76'], ['#bcb2ac', '#c0662a'], ['#1a1620', '#76a83a'], ['#2a2a3a', '#bcb2ac']];
  const tub = (x, y, i) => {
    const [b, l] = tubs[i % tubs.length];
    px(ctx, x, y, P.mix(b, '#ffffff', 0.12), 5, 1); px(ctx, x, y + 1, b, 5, 5); px(ctx, x, y + 2, l, 5, 2);
    px(ctx, x, y + 1, P.mix(b, '#ffffff', 0.18), 1, 5); px(ctx, x + 4, y + 1, P.mix(b, OUT, 0.35), 1, 5);
  };
  for (let i = 0; i < 4; i += 1) tub(WN.x + 2 + i * 6, WN.y + 17, i);
  for (let i = 0; i < 3; i += 1) tub(WN.x + 5 + i * 6, WN.y + 11, i + 1);
  tub(WN.x + 11, WN.y + 5, 2);
  // the GIANT tub: a cylinder seen a little from above (ridged screw lid), a label band
  const gx = WN.x + 29; const gy = WN.y + 3; const gw = 20; const gh = WN.h - 5;
  px(ctx, gx + 3, gy - 2, '#5a4e68', gw - 6, 1); px(ctx, gx + 1, gy - 1, '#6e6280', gw - 2, 1); // lid top, seen from a little above
  px(ctx, gx + 4, gy - 1, '#9a8eac', 6, 1); // shine
  for (let i = -1; i <= gw; i += 1) px(ctx, gx + i, gy, (i & 1) ? '#2a2234' : '#4a4058', 1, 3); // ridged screw lid
  px(ctx, gx - 1, gy, '#5a5068', gw + 2, 1);
  px(ctx, gx - 1, gy + 3, '#120e16', gw + 2, 1); // lid rim shadow
  for (let i = 0; i < gw; i += 1) {
    const u = i / (gw - 1); const sh = u < 0.18 ? 0.25 : u > 0.82 ? -0.45 : u > 0.6 ? -0.2 : 0;
    const body = sh > 0 ? P.mix('#1e1824', '#5a5068', sh) : P.mix('#1e1824', '#08060a', -sh);
    const band = sh > 0 ? P.mix('#7a2452', '#c0609a', sh * 1.4) : P.mix('#7a2452', '#2a0a1c', -sh);
    px(ctx, gx + i, gy + 4, body, 1, gh - 4); px(ctx, gx + i, gy + 7, band, 1, 9);
  }
  px(ctx, gx, gy + 7, P.rgba('#ffffff', 0.12), gw, 1); px(ctx, gx, gy + 15, P.rgba('#000000', 0.3), gw, 1);
  const lbl = env.T.fit(TEXT.tub, gw - 4);
  pixelText(ctx, lbl, gx + Math.round((gw - tw(lbl)) / 2), gy + 9, '#e8c4d8');
  px(ctx, gx + 1, gy + gh - 1, '#0a080c', gw - 2, 1);
  // "POWDER POWDER" card on the glass
  const lines = env.T.wrap(text.powder, 6, 2).map((l) => env.T.fit(l, 26));
  const cw = Math.max(...lines.map((l) => tw(l))) + 4; const chh = lines.length * 6 + 1;
  const cx = WN.x + 2; const cy = WN.y + 3;
  px(ctx, cx, cy, '#94868c', cw, chh); px(ctx, cx, cy, '#b0a2a6', cw, 1); px(ctx, cx, cy + chh - 1, '#76686e', cw, 1);
  px(ctx, cx + cw - 3, cy - 1, '#c8c0c0', 3, 1); px(ctx, cx, cy - 1, '#c8c0c0', 2, 1); // tape
  lines.forEach((l, i) => pixelText(ctx, l, cx + 2, cy + 1 + i * 6, i ? '#4a1230' : '#1e1018'));
  sheen(ctx, P, WN.x, WN.y, WN.w, WN.h, '#ffe0f0', 0.05, 0.62);
  L.bar(G, WN.x, WN.y, WN.w, WN.h, '#ff8ac0', 0.07, 4);
  px(ctx, WN.x - 1, WN.y + WN.h, '#4a3e52', WN.w + 2, 1);

  // ---- door
  const DX = 1049;
  px(ctx, DX, 81, OUT, 13, 32);
  px(ctx, DX + 1, 82, '#24202c', 11, 31);
  px(ctx, DX + 2, 83, '#2e1a2a', 9, 20); px(ctx, DX + 2, 83, '#5a3050', 9, 1);
  px(ctx, DX + 2, 94, P.R.metal[4], 9, 1); px(ctx, DX + 2, 95, P.R.metal[2], 9, 1); // push bar
  px(ctx, DX + 2, 104, '#3a3444', 9, 7);
  sheen(ctx, P, DX + 2, 83, 9, 20, '#ffe0f0', 0.06, 0.1);

  // ---- bulkhead: black tile with a pink kick line
  px(ctx, 1063, 108, '#1c1622', 53, 5); px(ctx, 1063, 108, '#3a2a3c', 53, 1);
  for (let x = 1066; x < 1116; x += 5) px(ctx, x, 109, '#120e16', 1, 4);
}

// Rooftop billboard on bro's roof: a propaganda-style poster; its eye follows the camera.
function billboard(k, s, text) {
  const { ctx, env, P, L, K, glow: G } = k;
  const t = env.t(s.x + s.w / 2); const key = P.keyAt(t);
  const all = env.T.wrap(text.seed, 13, 3).map((l) => env.T.fit(l, 60));
  const above = all.length > 1 ? all.slice(0, all.length - 1) : all; const below = all.length > 1 ? [all[all.length - 1]] : [];
  const inner = Math.max(40, ...all.map((l) => tw(l))) + 6;
  const cx = 1076; const bx = Math.round(cx - inner / 2) - 1; const bw = inner + 2;
  const eyeH = 9;
  const by = 28; const bh = 3 + above.length * 6 + eyeH + 2 + below.length * 6 + 2;
  const legY = by + bh;
  // legs, strut, catwalk
  const legs = [bx + 8, bx + bw - 10];
  for (const lx of legs) { px(ctx, lx, legY, P.R.metal[1], 2, s.roof - legY); px(ctx, lx + 1, legY, P.R.metal[2], 1, s.roof - legY); }
  px(ctx, legs[0], legY + 3, P.R.metal[1], legs[1] - legs[0] + 2, 1);
  for (let i = 0; i < legs[1] - legs[0]; i += 4) px(ctx, legs[0] + 2 + i, legY + 1 + ((i >> 2) & 1), P.R.metal[1], 2, 1); // bracing
  px(ctx, bx - 1, legY, P.R.metal[3], bw + 2, 1); px(ctx, bx - 1, legY + 1, P.R.metal[0], bw + 2, 1);
  // board: frame, a dark red border band, ochre field
  px(ctx, bx, by, OUT, bw, bh);
  const pi = { x: bx + 1, y: by + 1, w: bw - 2, h: bh - 2 };
  px(ctx, pi.x, pi.y, '#4a1612', pi.w, pi.h);
  const fld = { x: pi.x + 1, y: pi.y + 1, w: pi.w - 2, h: pi.h - 2 };
  for (let j = 0; j < fld.h; j += 1) px(ctx, fld.x, fld.y + j, P.mix('#7a5420', '#c4942e', Math.pow(j / (fld.h - 1), 1.3)), fld.w, 1);
  // words: black block capitals, the first line red
  const ey = fld.y + 1 + above.length * 6 + Math.floor(eyeH / 2);
  above.forEach((l, i) => pixelText(ctx, l, Math.round(cx - tw(l) / 2), fld.y + 1 + i * 6, i === 0 ? '#5a0c08' : '#1e0e0a'));
  below.forEach((l, i) => pixelText(ctx, l, Math.round(cx - tw(l) / 2), ey + Math.ceil(eyeH / 2) + 1 + i * 6, '#1e0e0a'));
  // the eye (base copy looks straight ahead; the sprite on top moves the iris and blinks)
  const eye = eyeFrames(K);
  ctx.drawImage(eye.frames.canvas, 2 * eye.W, 0, eye.W, eye.H, cx - eye.cx, ey - eye.cy, eye.W, eye.H);
  env.sprite({
    id: 'eastB:eye', frames: eye.frames, x: cx - eye.cx, y: ey - eye.cy, order: 5,
    tick: (sp, c) => {
      const look = Math.max(-2, Math.min(2, Math.round((c.scroll + 160 - cx) / 40)));
      const blink = (c.time % 5300) < 140 || ((c.time + 260) % 5300) < 70;
      sp.frame = blink ? 5 : look + 2;
    }
  });
  // two floodlights on the catwalk throw light up the poster
  for (const lx of [bx + 13, bx + bw - 16]) {
    px(ctx, lx, legY - 1, P.R.metal[3], 3, 1); px(ctx, lx + 1, legY - 1, '#fff0c8', 1, 1); px(ctx, lx + 1, legY, P.R.metal[1], 1, 2);
    L.cone(G, lx + 1, legY - 1, 270, 64, 24, '#ffe2a8', 0.28, { hold: 0.12 });
  }
  px(ctx, bx, by, P.mix(P.R.metal[3], key, 0.45), bw, 1); // top edge catches the dawn
  px(ctx, bx + bw - 1, by + 1, P.mix(P.R.metal[2], key, 0.3), 1, bh - 1);
}

// Eye stamps: frames 0..4 = iris looking -2..+2 px, frame 5 = blink. cx/cy = centre inside the stamp.
function eyeFrames(K) {
  const W = 27; const H = 9; const cx = 13; const cy = 4;
  const half = [6, 10, 12, 13, 13, 12, 11, 9, 5]; // almond: heavier, longer upper lid
  const ink = '#1a0c08';
  const make = (c, look, shut) => {
    for (let j = 0; j < H; j += 1) { c.fillStyle = ink; c.fillRect(cx - half[j], j, half[j] * 2 + 1, 1); }
    const open = (j) => { const h = half[j] - (j === 0 || j === H - 1 ? 9 : 1); return h; };
    if (shut) {
      for (let j = 1; j < H - 1; j += 1) { const h = open(j); c.fillStyle = j < 5 ? '#a8803a' : '#8a6626'; c.fillRect(cx - h, j, h * 2 + 1, 1); }
      c.fillStyle = ink; c.fillRect(cx - 11, 5, 23, 1);
      for (const lx of [-8, -4, 0, 4, 8]) c.fillRect(cx + lx, 6, 1, 2);
      return;
    }
    for (let j = 2; j < H - 1; j += 1) { const h = open(j); c.fillStyle = j < 3 ? '#b8aa8a' : '#efe4c8'; c.fillRect(cx - h, j, h * 2 + 1, 1); }
    const ix = cx + look * 2;
    c.save(); c.beginPath();
    for (let j = 2; j < H - 1; j += 1) { const h = open(j); c.rect(cx - h, j, h * 2 + 1, 1); }
    c.clip();
    c.fillStyle = '#3e4a10'; c.fillRect(ix - 3, 1, 7, 8); c.fillRect(ix - 4, 2, 9, 6);
    c.fillStyle = '#8a9a22'; c.fillRect(ix - 2, 2, 5, 6); c.fillRect(ix - 3, 3, 7, 4);
    c.fillStyle = '#c4c43c'; c.fillRect(ix - 2, 6, 5, 1);
    c.fillStyle = '#080404'; c.fillRect(ix - 1, 3, 3, 3);
    c.fillStyle = '#ffffff'; c.fillRect(ix - 2, 3, 1, 1);
    c.restore();
    c.fillStyle = ink; c.fillRect(cx - 12, 1, 25, 1); // the heavy upper lid
  };
  return { cx, cy, W, H, frames: strip(K, W, H, 6, (c, f) => make(c, f < 5 ? f - 2 : 0, f === 5)) };
}

// ------------------------------------------------------------------------------------ the alley
// Back tenement seen over bro's roof and down the alley: foil-lined window, foil-wrapped aerial.
function paintAlleyBack(k, s) {
  const { ctx, env, P, K } = k;
  const t = env.t(s.x);
  const bx = 1097; const bw = s.x + s.w - bx; const top = 30; // 1097..1127
  const hz = P.horizonAt(t);
  const base = P.mix(P.mix(P.R.brick[1], hz, 0.14), P.ambientAt(t), 0.25);
  const tone = { base, joint: P.mix(base, OUT, 0.35), lite: P.mix(base, P.R.brick[2], 0.45), dark: P.mix(base, OUT, 0.18) };
  courses(ctx, K, bx, top + 2, bw, 113 - top - 2, tone, 31, { bl: 5, pd: 0.2, pl: 0.14 });
  px(ctx, bx, top, P.mix(base, P.keyAt(t), 0.45), bw, 1); px(ctx, bx, top + 1, P.mix(base, OUT, 0.3), bw, 1);
  // aerial, wrapped in foil
  const ax = 1121;
  px(ctx, ax, 22, P.R.metal[2], 1, top - 22);
  px(ctx, ax - 4, 24, P.R.metal[2], 9, 1); px(ctx, ax - 3, 27, P.R.metal[2], 7, 1);
  cells(ctx, [[ax - 4, 23, 2, 2], [ax + 3, 23, 2, 2], [ax - 1, 22, 3, 2], [ax - 3, 26, 2, 2]], '#a8a8b8');
  cells(ctx, [[ax - 4, 23], [ax + 4, 24], [ax, 22], [ax - 2, 27]], '#e8e4f0');
  // the foil-lined window: crumpled kitchen foil, taped in, glinting in the sodium light from below
  const W = { x: 1109, y: 34, w: 12, h: 11 };
  px(ctx, W.x - 1, W.y - 1, OUT, W.w + 2, W.h + 2);
  px(ctx, W.x, W.y, '#85839a', W.w, W.h);
  ctx.save(); ctx.beginPath(); ctx.rect(W.x, W.y, W.w, W.h); ctx.clip();
  const r = K.rng(1113);
  for (let i = 0; i < 12; i += 1) {
    const x = W.x + r() * W.w; const y = W.y + r() * W.h; const a = r() * Math.PI; const l = 2 + r() * 4;
    thick(ctx, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, 1, i % 3 === 0 ? '#4c4a62' : i % 3 === 1 ? '#bdb8cc' : '#e4e0ee');
  }
  ctx.restore();
  for (let j = 0; j < W.h; j += 1) for (let i = 0; i < W.w; i += 1) { const h = K.hash2(W.x + i, W.y + j, 5); if (h > 0.88) px(ctx, W.x + i, W.y + j, j > W.h / 2 ? '#ffe6bc' : '#ffffff'); else if (h < 0.08) px(ctx, W.x + i, W.y + j, '#3e3c50'); }
  px(ctx, W.x, W.y + W.h - 1, '#c8a880', W.w, 1); // warm light along the bottom edge
  px(ctx, W.x, W.y, '#8c8c98', W.w, 1); px(ctx, W.x, W.y, '#8c8c98', 1, W.h); // tape
  px(ctx, W.x + 5, W.y, '#2a2434', 1, W.h); px(ctx, W.x, W.y + 5, '#2a2434', W.w, 1); // glazing bars
  px(ctx, W.x - 1, W.y + W.h + 1, P.mix(base, P.keyAt(t), 0.3), W.w + 2, 1);
  // a dark second window, half behind the billboard
  px(ctx, 1099, 34, OUT, 7, 11); px(ctx, 1100, 35, '#1c1a2c', 5, 9);
  // fire-escape ladder down the alley side
  for (let y = 47; y < 112; y += 3) px(ctx, 1125, y, P.mix(P.R.metal[1], base, 0.3), 2, 1);
  px(ctx, 1124, 47, P.R.metal[1], 1, 65); px(ctx, 1127, 47, P.R.metal[1], 1, 65);
}

// The alley gap: shade, chain-link gate, the cardboard sign.
function paintAlleyFront(k, s) {
  const { ctx, P, L, K } = k;
  const x = s.x; const w = s.w; // 1120..1127
  L.shade(ctx, x, 60, w, 53, '#0a0812', 0.55, 0.8, 'down');
  // gate
  const gy = 76;
  for (let yy = gy + 1; yy < 112; yy += 1) for (let xx = x; xx < x + w; xx += 1) if ((xx + yy) % 4 === 0 || (xx - yy + 1024) % 4 === 0) px(ctx, xx, yy, '#3a3a4e');
  px(ctx, x, gy, P.R.metal[3], w, 1); px(ctx, x, gy, P.R.metal[2], 1, 112 - gy); px(ctx, x + w - 1, gy, P.R.metal[2], 1, 112 - gy);
  // cardboard sign, hand-lettered (the lamp post passes in front of it at x 1123..1124: the dash sits there)
  const [l1, l2] = TEXT.fiveG;
  const sx = 1111; const sy = 78; const sw = 31; const sh = 13;
  px(ctx, sx, sy, '#5a4030', sw, sh);
  px(ctx, sx + 1, sy + 1, '#9a7650', sw - 2, sh - 2);
  for (let i = 0; i < sw - 2; i += 1) if (K.hash2(i, 2, 88) > 0.6) px(ctx, sx + 1 + i, sy + 1 + Math.floor(K.hash2(i, 3, 88) * (sh - 2)), '#a88660');
  px(ctx, sx + 1, sy + 1, '#b08a5e', sw - 2, 1);
  px(ctx, sx + sw - 4, sy + sh - 3, '#7a5a3c', 3, 2); px(ctx, sx + sw - 2, sy + sh - 2, '#3a2a22', 1, 1); // dog-eared corner
  pixelText(ctx, l1, 1113, sy + 2, '#1e1418');
  pixelText(ctx, l2, 1125, sy + 7, '#1e1418');
  cells(ctx, [[1, 0, 3, 1], [0, 1, 1, 3], [4, 1, 1, 3], [1, 4, 3, 1], [1, 1], [2, 2], [3, 3]], '#a8262a', 1114, sy + 7); // no signal, hand drawn
  px(ctx, 1116, sy + 8, '#1e1418'); px(ctx, 1115, sy + 9, '#1e1418'); px(ctx, 1117, sy + 9, '#1e1418');
  cells(ctx, [[sx + 1, sy - 1], [sx + sw - 2, sy - 1], [sx + 1, sy + sh], [sx + sw - 2, sy + sh]], '#e8e8ec'); // zip ties
}

// ------------------------------------------------------------------------------------ THE STUDIO
function paintStudio(k, s, text) {
  const { ctx, env, P, L, K, glow: G } = k;
  const x0 = s.x; const w = s.w; const x1 = x0 + w; const top = s.roof; // 1128, 152, 1280, 24
  const t = env.t(x0 + w / 2);
  const key = P.keyAt(t); const warm = P.windowAt(t); const red = P.NEON.red;
  const bB = P.lean(P.R.brick[2], t, 0.2);
  const brick = { base: bB, joint: P.mix(bB, '#150b16', 0.42), lite: P.mix(bB, P.R.brick[3], 0.45), dark: P.mix(bB, P.R.brick[1], 0.55) };
  const pB = P.mix(bB, P.R.brick[3], 0.25);
  const pier = { base: pB, joint: P.mix(pB, '#150b16', 0.38), lite: P.mix(pB, P.R.brick[4], 0.3), dark: P.mix(pB, P.R.brick[1], 0.5) };
  const st = P.lean(P.R.sand[2], t, 0.2); const stHi = P.mix(st, key, 0.35); const stLo = P.mix(st, OUT, 0.5);
  const M = P.R.metal;

  // ---- wall, piers, cornice, belt, plinth
  courses(ctx, K, x0, top + 3, w, 113 - top - 3, brick, 11);
  const piers = [[x0, 5], [1206, 5], [1274, 6]];
  for (const [qx, qw] of piers) {
    courses(ctx, K, qx, 41, qw, 67, pier, 12, { pd: 0.1, pl: 0.2 });
    px(ctx, qx + qw - 1, 41, P.mix(pB, key, 0.3), 1, 67);
    if (qx > x0) px(ctx, qx - 1, 41, P.mix(bB, OUT, 0.4), 1, 67);
  }
  L.shade(ctx, x0, top + 3, w, 16, OUT, 0.3, 0, 'down');
  px(ctx, x0, top, stHi, w, 1); px(ctx, x0, top + 1, st, w, 1); px(ctx, x0, top + 2, stLo, w, 1);
  px(ctx, x0, 37, P.mix(bB, P.R.brick[3], 0.6), w, 1);
  for (let x = x0 + 1; x < x1; x += 4) { px(ctx, x, 38, P.mix(bB, P.R.brick[3], 0.5), 2, 2); px(ctx, x + 2, 38, brick.joint, 2, 2); }
  px(ctx, x0, 40, P.mix(bB, OUT, 0.5), w, 1);
  px(ctx, x0, 59, stHi, w, 1); px(ctx, x0, 60, st, w, 1); px(ctx, x0, 61, stLo, w, 1);
  px(ctx, x0, 108, P.mix(st, '#ffffff', 0.08), w, 1); px(ctx, x0, 109, stLo, w, 4);
  // weathering: soot run-off under the cornice, salt bloom along the plinth, tie-rod anchor plates
  for (const [sx, sw, sl] of [[1141, 3, 16], [1187, 2, 10], [1219, 4, 12], [1262, 2, 18]]) L.shade(ctx, sx, 41, sw, sl, '#140a12', 0.35, 0, 'down');
  if (!k.low) for (let x = x0 + 1; x < x1 - 1; x += 1) for (let y = 100; y < 108; y += 1) { const h = K.hash2(x, y, 19); if (h > 0.9 - (y - 100) * 0.025) px(ctx, x, y, P.mix(bB, '#b8a0a0', 0.22)); }
  for (const ax of [x0 + 9, 1202, 1240, 1270]) {
    cells(ctx, [[ax - 1, 63, 3, 1], [ax, 62, 1, 3]], '#1a1016'); px(ctx, ax, 63, P.mix(M[3], key, 0.3));
  }

  // ---- THE STUDIO: lit channel letters on the parapet
  const name = env.T.fit(env.T.hq.studio.name, w - 16, 2);
  const nw = tw(name, 2); const nx = Math.round(x0 + (w - nw) / 2); const ny = 27;
  wash(ctx, P, nx + nw / 2, ny + 5, nw * 0.62, P.R.ember[4], 0.24, 0.28);
  pixelText(ctx, name, nx + 1, ny + 1, P.mix(P.R.ember[1], OUT, 0.3), 2);
  pixelText(ctx, name, nx, ny, P.R.ember[4], 2);
  ctx.save(); ctx.beginPath(); ctx.rect(nx, ny, nw, 4); ctx.clip(); pixelText(ctx, name, nx, ny, P.R.ember[5], 2); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(nx, ny, nw, 2); ctx.clip(); pixelText(ctx, name, nx, ny, P.R.ember[6], 2); ctx.restore();
  L.haloText(k.neon, name, nx, ny, P.R.ember[4], 2, 0.55, 4);

  // ---- ON AIR light box, straight over the doorway / finish arch
  const OA = { x: 1142, y: 41, w: 56, h: 18 };
  wash(ctx, P, OA.x + OA.w / 2, OA.y + OA.h / 2, 50, red, 0.3, 0.6);
  px(ctx, OA.x + 7, OA.y - 2, M[2], 2, 2); px(ctx, OA.x + OA.w - 9, OA.y - 2, M[2], 2, 2); // mounting stubs
  px(ctx, OA.x + OA.w - 3, 38, M[1], 1, 3); px(ctx, OA.x + OA.w - 3, 38, M[1], 7, 1); // conduit
  px(ctx, OA.x, OA.y, OUT, OA.w, OA.h);
  px(ctx, OA.x + 1, OA.y + 1, '#4c1820', OA.w - 2, OA.h - 2);
  px(ctx, OA.x + 1, OA.y + 1, '#7a2c34', OA.w - 2, 1);
  const pn = { x: OA.x + 2, y: OA.y + 2, w: OA.w - 4, h: OA.h - 4 };
  for (let j = 0; j < pn.h; j += 1) { const d = Math.abs(j - (pn.h - 1) / 2) / ((pn.h - 1) / 2); px(ctx, pn.x, pn.y + j, P.mix('#e8202e', '#8c0c1c', d * d), pn.w, 1); }
  L.shade(ctx, pn.x, pn.y, 8, pn.h, '#3a0610', 0.45, 0, 'right'); L.shade(ctx, pn.x + pn.w - 8, pn.y, 8, pn.h, '#3a0610', 0, 0.45, 'right');
  const on = env.T.fit(env.T.hq.studio.onAir, pn.w - 4, 2); const ow = tw(on, 2);
  const lx = Math.round(pn.x + (pn.w - ow) / 2); const ly = pn.y + 2;
  pixelText(ctx, on, lx + 1, ly + 1, '#5a0814', 2);
  pixelText(ctx, on, lx, ly, '#ffd2cc', 2);
  ctx.save(); ctx.beginPath(); ctx.rect(lx, ly, ow, 5); ctx.clip(); pixelText(ctx, on, lx, ly, '#fff4ee', 2); ctx.restore();
  // its light: a wide breathing halo round the box (kept off the panel so the letters stay crisp)
  const F = k.onair;
  L.glow(F, OA.x + OA.w / 2, OA.y + OA.h / 2, 46, red, 0.2, { squash: 0.62 });
  L.bar(F, OA.x, OA.y, OA.w, OA.h, red, 0.42, 9);
  F.save(); F.globalCompositeOperation = 'destination-out'; F.fillStyle = 'rgba(0,0,0,0.85)'; F.fillRect(pn.x, pn.y, pn.w, pn.h); F.restore();
  L.haloText(F, on, lx, ly, '#ff3a4a', 2, 0.32, 2);

  // ---- the doorway the bandwagon is heading for
  const D = { x: 1156, y: 80, w: 29, h: 113 - 80 };
  wash(ctx, P, D.x + D.w / 2, D.y + 18, 34, warm, 0.26, 0.9);
  paintDoorway(k, D, warm);
  // canopy with a row of bulbs
  const C = { x: 1150, y: 72, w: 41 };
  px(ctx, C.x, C.y, P.mix(M[3], red, 0.35), C.w, 1);
  px(ctx, C.x, C.y + 1, '#2a1a22', C.w, 4); px(ctx, C.x, C.y + 5, OUT, C.w, 1);
  for (let i = 0; i < 13; i += 1) {
    const bxx = C.x + 2 + i * 3;
    px(ctx, bxx, C.y + 2, '#ffe2a6', 1, 2); px(ctx, bxx, C.y + 2, '#fff6dc');
    L.glow(k.neon, bxx, C.y + 3, 3, '#ffcc80', 0.5);
  }
  L.shade(ctx, C.x - 2, C.y + 6, C.w + 4, 3, OUT, 0.55, 0, 'down');
  L.bar(G, C.x + 1, C.y + 2, C.w - 2, 2, '#ffc070', 0.12, 3);

  // ---- west strip by the alley: downpipe, camera, meter box
  const dp = 1136;
  px(ctx, dp - 1, 38, M[1], 4, 3); px(ctx, dp - 1, 38, M[2], 4, 1); // hopper head
  px(ctx, dp, 41, M[1], 2, 67); px(ctx, dp + 1, 41, M[2], 1, 67);
  for (let y = 48; y < 106; y += 12) px(ctx, dp - 1, y, M[3], 4, 1);
  px(ctx, dp, 107, M[2], 3, 1);
  px(ctx, 1133, 45, M[2], 2, 1); px(ctx, 1134, 43, M[3], 5, 2); px(ctx, 1134, 43, M[4], 5, 1); px(ctx, 1138, 44, '#ff4a4a'); // CCTV
  px(ctx, 1132, 93, OUT, 9, 9); px(ctx, 1133, 94, M[2], 7, 7); px(ctx, 1134, 95, '#c8d0b0', 5, 2); px(ctx, 1133, 94, M[3], 7, 1);

  // ---- the hosts, live, behind the upstairs window
  const HW = { x: 1214, y: 41, w: 45, h: 17 };
  px(ctx, HW.x - 2, HW.y - 2, stLo, HW.w + 4, 1);
  px(ctx, HW.x - 1, HW.y - 1, OUT, HW.w + 2, HW.h + 2);
  const hostsFrame = (c, ox, oy, f) => paintHosts(k, c, ox, oy, HW, f, warm);
  hostsFrame(ctx, HW.x, HW.y, 0);
  px(ctx, HW.x - 2, HW.y + HW.h + 1, stHi, HW.w + 4, 1); px(ctx, HW.x - 2, HW.y + HW.h + 2, stLo, HW.w + 4, 1);
  L.bar(G, HW.x, HW.y, HW.w, HW.h, warm, 0.24, 5);
  G.save(); G.globalCompositeOperation = 'destination-out'; G.fillStyle = 'rgba(0,0,0,0.9)'; G.fillRect(HW.x, HW.y, HW.w, HW.h); G.restore(); // keep the silhouettes dark
  wash(ctx, P, HW.x + HW.w / 2, HW.y + HW.h, 34, warm, 0.14, 0.5);
  const hf = strip(K, HW.w, HW.h, 4, (c, f) => hostsFrame(c, 0, 0, f));
  env.sprite({ id: 'eastB:hosts', frames: hf, x: HW.x, y: HW.y, fps: 2.5, seq: [0, 0, 1, 2, 1, 0, 3, 3, 0, 2, 0, 1], order: 5 });

  // ---- neon mic blade sign on the east corner
  paintNeonMic(k, 1262, 44, 17, 34);

  // ---- a picture light over the poster; a velvet rope for the queue that never forms
  paintHoursPoster(k, 1214, 63, text.hours);
  px(ctx, 1222, 61, M[1], 23, 1); px(ctx, 1223, 62, '#ffe8b8', 21, 1); px(ctx, 1222, 61, M[3], 2, 1); px(ctx, 1243, 61, M[3], 2, 1);
  L.cone(G, 1233, 62, 90, 110, 18, warm, 0.22, { hold: 0.3 });
  for (const sx of [1198, 1206]) { px(ctx, sx, 101, '#d8b060', 1, 11); px(ctx, sx - 1, 100, '#f0d080', 3, 1); px(ctx, sx - 1, 111, '#8a6a30', 3, 1); }
  cells(ctx, [[1199, 102, 2, 1], [1201, 103, 3, 1], [1204, 102, 2, 1]], '#a8182a');
  cells(ctx, [[1201, 104, 3, 1]], '#5a0c16');

  // ---- merch
  paintMerch(k, warm);
}

function paintDoorway(k, D, warm) {
  const { ctx, P, L, glow: G } = k; const M = P.R.metal;
  px(ctx, D.x - 3, D.y - 3, OUT, D.w + 6, D.h + 3);
  px(ctx, D.x - 2, D.y - 2, M[2], D.w + 4, D.h + 2); px(ctx, D.x - 2, D.y - 2, M[3], D.w + 4, 1);
  px(ctx, D.x + D.w + 1, D.y - 1, M[1], 1, D.h + 1);
  // hallway in perspective: ceiling, side walls, lit back wall, floor with a red runner
  const bx0 = D.x + 8; const bx1 = D.x + D.w - 8; const by0 = D.y + 6; const by1 = D.y + 24;
  px(ctx, D.x, D.y, P.mix(warm, '#5a2418', 0.55), D.w, D.h);
  for (let j = 0; j <= by0 - D.y; j += 1) { const ins = Math.round((j / (by0 - D.y)) * 8); px(ctx, D.x + ins, D.y + j, P.mix(warm, '#4a1c14', 0.62), D.w - ins * 2, 1); }
  for (let j = 0; j <= D.y + D.h - 1 - by1; j += 1) { const ins = 8 - Math.round((j / (D.y + D.h - 1 - by1)) * 8); px(ctx, D.x + ins, by1 + j, P.mix(warm, '#7a3420', 0.28 - j * 0.02), D.w - ins * 2, 1); }
  px(ctx, D.x, by0, P.mix(warm, '#7a3420', 0.4), 8, by1 - by0); px(ctx, bx1, by0, P.mix(warm, '#7a3420', 0.25), 8, by1 - by0);
  px(ctx, bx0, by0, P.mix(warm, '#ffffff', 0.12), bx1 - bx0, by1 - by0);
  // runner
  for (let j = 0; j <= D.y + D.h - 1 - by1; j += 1) { const hw = 2 + Math.round(j * 0.7); px(ctx, D.x + Math.floor(D.w / 2) - hw, by1 + j, j % 3 === 2 ? '#8a1c24' : '#b02a30', hw * 2 + 1, 1); }
  // a framed gold mic on the back wall, a ceiling light
  px(ctx, D.x + 12, by0 + 4, '#5a2a1a', 5, 7); px(ctx, D.x + 13, by0 + 5, '#e0a040', 3, 5); px(ctx, D.x + 14, by0 + 5, '#fff0b0', 1, 3);
  px(ctx, D.x + 13, D.y + 2, '#fff6dc', 3, 1);
  // door leaves swung in
  px(ctx, D.x + 1, D.y + 1, M[1], 3, D.h - 3); px(ctx, D.x + 3, D.y + 1, P.mix(M[3], warm, 0.4), 1, D.h - 3);
  px(ctx, D.x + D.w - 4, D.y + 1, M[1], 3, D.h - 3); px(ctx, D.x + D.w - 4, D.y + 1, P.mix(M[3], warm, 0.4), 1, D.h - 3);
  L.bar(G, D.x, D.y, D.w, D.h - 1, warm, 0.22, 6);
  L.glow(G, D.x + D.w / 2, D.y + 14, 22, warm, 0.1);
}

function paintHosts(k, c, ox, oy, HW, f, warm) {
  const { P } = k;
  const W = HW.w; const H = HW.h; const lampX = Math.floor(W / 2);
  // acoustic foam wall, backlit warm by the pendant: the hosts read as silhouettes against it
  const lit = P.mix(warm, '#ffffff', 0.12);
  const ramp = []; for (let q = 0; q <= 12; q += 1) { const b = P.mix(lit, '#5a2422', 0.04 + (q / 12) * 0.62); ramp.push([b, P.mix(b, '#3a1418', 0.22)]); }
  for (let j = 0; j < H; j += 1) {
    for (let i = 0; i < W; i += 3) {
      const q = Math.round(Math.min(1, Math.hypot(i + 1 - lampX, (j - 8) * 1.5) / 25) * 12);
      px(c, ox + i, oy + j, ramp[q][(((i / 3) | 0) + (j >> 2)) & 1], Math.min(3, W - i), 1);
    }
  }
  // pendant lamp + its cone
  px(c, ox + lampX, oy, '#1e1216', 1, 3);
  px(c, ox + lampX - 2, oy + 3, '#2a1a1e', 5, 1); px(c, ox + lampX - 3, oy + 4, '#3a262a', 7, 1);
  px(c, ox + lampX - 2, oy + 5, '#fff4d0', 5, 1);
  c.save(); c.globalAlpha = 0.2; c.fillStyle = '#fff0c0';
  for (let j = 6; j < 12; j += 1) { const hw = 2 + (j - 6); c.fillRect(ox + lampX - hw, oy + j, hw * 2 + 1, 1); }
  c.restore();
  // two hosts in silhouette behind the desk: headphones on, one making a point
  const sil = '#1c0c12'; const rim = P.mix(warm, '#ffffff', 0.35);
  const host = (cx, dir, nod, arm) => {
    const hy = oy + 5 + nod;
    px(c, cx - 1, hy, sil, 3, 1); px(c, cx - 2, hy + 1, sil, 5, 3); px(c, cx - 1, hy + 4, sil, 3, 1); // head
    px(c, cx + dir * 3, hy + 2, sil, 1, 1); px(c, cx + dir * 2, hy + 4, sil, 1, 1); // nose, chin
    px(c, cx - dir, hy - 1, sil, 1, 2); // headphones in profile: the band over the crown...
    px(c, cx - dir * 3, hy + 1, sil, 1, 3); // ...and the cup over the ear
    px(c, cx - dir, hy - 1, rim); px(c, cx - dir * 3, hy + 1, rim); // the lamp glints on both
    px(c, cx - 1, hy + 5, sil, 3, 1); px(c, cx - 4, hy + 6, sil, 9, Math.max(1, oy + H - hy - 6)); // neck, shoulders
    px(c, cx - 4, hy + 6, rim, 2, 1);
    if (arm) { px(c, cx + dir * 4 + (dir > 0 ? 0 : -1), hy, sil, 2, 6); px(c, cx + dir * 5 + (dir > 0 ? 0 : -1), hy - 1, sil, 1, 2); }
  };
  host(ox + 8, 1, 0, f === 1 || f === 2);
  host(ox + W - 9, -1, f === 3 ? 1 : 0, false);
  // desk + mixing desk with live level meters, mics on boom arms
  px(c, ox + 1, oy + 12, '#c08a5a', W - 2, 1); px(c, ox + 1, oy + 13, '#3a2026', W - 2, H - 13);
  px(c, ox + lampX - 6, oy + 10, '#2a2430', 13, 2); px(c, ox + lampX - 6, oy + 10, '#5a5262', 13, 1);
  const lv = [[3, 2, 4, 1], [2, 4, 1, 3], [4, 1, 3, 2], [1, 3, 2, 4]][f];
  for (let i = 0; i < 4; i += 1) px(c, ox + lampX - 5 + i * 3, oy + 11, lv[i] >= 4 ? '#ff5a4a' : lv[i] >= 3 ? '#ffd23f' : '#6fe08a', 2, 1);
  for (const [cx, dir] of [[ox + 8, 1], [ox + W - 9, -1]]) {
    const mx = cx + dir * 5;
    px(c, mx, oy + 6, '#4a4452', 1, 3); px(c, mx, oy + 6, '#9a94a4'); px(c, mx - dir, oy + 9, '#2a2430', 1, 3);
  }
  // steel glazing bars + a faint reflection
  const bar = '#1c1418';
  px(c, ox + 15, oy, bar, 1, H); px(c, ox + W - 16, oy, bar, 1, H);
  sheen(c, P, ox, oy, W, H, '#ffe8c8', 0.06, 0.6);
}

function paintNeonMic(k, x, y, w, h) {
  const { ctx, P, L, K } = k; const M = P.R.metal;
  const amber = P.NEON.amber;
  // bracket from the east pier, two rods
  px(ctx, x - 1, y - 3, M[3], w + 2, 1); px(ctx, x - 1, y - 2, M[1], w + 2, 1);
  px(ctx, x + 3, y - 1, M[2], 1, 1); px(ctx, x + w - 4, y - 1, M[2], 1, 1);
  px(ctx, x, y, OUT, w, h); px(ctx, x + 1, y + 1, '#24121c', w - 2, h - 2);
  px(ctx, x + 1, y + 1, '#4a2a34', w - 2, 1); px(ctx, x + w - 2, y + 1, '#3a2028', 1, h - 2);
  // the microphone, drawn once as a stamp, used for tube shadow, core and halo
  const mic = canvas(K, w, h, (c) => {
    const cx = Math.floor(w / 2); const t0 = 4;
    c.fillStyle = '#ffffff';
    c.fillRect(cx - 2, t0, 4, 1); c.fillRect(cx - 3, t0 + 1, 1, 10); c.fillRect(cx + 2, t0 + 1, 1, 10); c.fillRect(cx - 2, t0 + 11, 4, 1);
    for (let j = t0 + 3; j < t0 + 10; j += 2) c.fillRect(cx - 2, j, 4, 1);
    c.fillRect(cx - 5, t0 + 6, 1, 8); c.fillRect(cx + 4, t0 + 6, 1, 8); c.fillRect(cx - 4, t0 + 14, 8, 1);
    c.fillRect(cx - 1, t0 + 15, 2, 7); c.fillRect(cx - 4, t0 + 22, 8, 1);
    c.fillRect(cx - 7, t0 + 2, 1, 3); c.fillRect(cx + 6, t0 + 2, 1, 3); // sound waves
  });
  const tint = (col) => canvas(K, w, h, (c) => { c.drawImage(mic, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, w, h); });
  ctx.drawImage(tint(P.mix(amber, OUT, 0.55)), x, y + 1);
  ctx.drawImage(tint(P.mix(amber, '#ffffff', 0.45)), x, y);
  halo(K, k.neon, mic, x, y, amber, 0.6, 3);
  L.bar(k.glow, x, y, w, h, amber, 0.06, 3);
}

function paintHoursPoster(k, x, y, txt) {
  const { ctx, env, P, L } = k;
  const lines = env.T.wrap(txt, 9, 3).map((l) => env.T.fit(l, 37));
  const pw = Math.max(...lines.map((l) => tw(l))) + 4; const ph = lines.length * 6 + 1;
  // an older poster underneath, torn
  px(ctx, x - 2, y + 2, '#5a7a8a', 4, ph - 2); px(ctx, x - 2, y + 4, '#3a5060', 4, 2);
  // paper
  px(ctx, x, y, '#cbb99c', pw, ph); px(ctx, x, y, '#ddd0b4', pw, 1);
  px(ctx, x, y + ph - 1, '#a89878', pw, 1);
  px(ctx, x + pw - 3, y + ph - 3, '#5a2c38', 3, 3); px(ctx, x + pw - 3, y + ph - 3, '#a89878', 1, 1); // torn corner
  px(ctx, x + 1, y - 1, '#e8e0d0', 3, 1); px(ctx, x + pw - 4, y - 1, '#e8e0d0', 3, 1); // tape
  lines.forEach((l, i) => pixelText(ctx, l, x + 2, y + 1 + i * 6, i === 0 ? '#a8281c' : '#24161a'));
  L.bar(k.glow, x, y, pw, ph, P.windowAt(1), 0.06, 3);
}

function paintMerch(k, warm) {
  const { ctx, env, P, L } = k; const M = P.R.metal;
  // tee rail + three tees
  px(ctx, 1215, 82, M[3], 37, 1); px(ctx, 1215, 81, M[2], 1, 1); px(ctx, 1251, 81, M[2], 1, 1);
  const tees = [['#1e1a24', '#f0842c'], ['#a84818', '#1e1a24'], ['#cdbfa4', '#a8281c']];
  const tee = [[1, 0, 3, 1], [5, 0, 3, 1], [0, 1, 9, 2], [0, 3, 2, 1], [7, 3, 2, 1], [2, 3, 5, 7]];
  tees.forEach(([b, p], i) => {
    const tx = 1216 + i * 12; const ty = 84;
    px(ctx, tx + 4, ty - 2, M[4], 1, 1); px(ctx, tx + 2, ty - 1, M[3], 5, 1); // hanger
    cells(ctx, tee, b, tx, ty);
    cells(ctx, [[0, 1, 9, 1]], P.mix(b, '#ffffff', 0.16), tx, ty); cells(ctx, [[6, 3, 1, 7], [8, 1, 1, 3]], P.mix(b, OUT, 0.3), tx, ty);
    px(ctx, tx + 4, ty, P.mix(b, OUT, 0.45)); // neckline
    px(ctx, tx + 3, ty + 3, p, 3, 2); px(ctx, tx + 3, ty + 5, P.mix(p, b, 0.5), 3, 1); // small chest logo
  });
  // table with a cloth, folded stacks, mugs, a cap
  px(ctx, 1213, 97, '#5a4048', 41, 1); px(ctx, 1213, 98, '#3a2830', 41, 1);
  for (let i = 0; i < 41; i += 1) {
    const c = (i % 7 === 3) ? '#4a1a12' : (i % 7 === 4) ? '#7a3018' : '#6a2614';
    px(ctx, 1213 + i, 99, c, 1, 9);
    if (i % 2 === 0) px(ctx, 1213 + i, 108, c, 1, 1);
  }
  const merch = env.T.fit(TEXT.merch, 37);
  pixelText(ctx, merch, Math.round(1233.5 - tw(merch) / 2), 101, '#e8b080');
  px(ctx, 1214, 109, OUT, 1, 3); px(ctx, 1252, 109, OUT, 1, 3);
  const stacks = [['#1e1a24', 4], ['#a84818', 3], ['#cdbfa4', 3]];
  stacks.forEach(([c, n], i) => { for (let j = 0; j < n; j += 1) { px(ctx, 1216 + i * 8, 96 - j, j % 2 ? P.mix(c, '#ffffff', 0.12) : c, 6, 1); } });
  px(ctx, 1241, 94, '#e8e0d0', 3, 3); px(ctx, 1244, 95, '#e8e0d0'); px(ctx, 1246, 94, '#1e1a24', 3, 3); px(ctx, 1249, 95, '#1e1a24'); // mugs
  // road cases at the corner
  const rc = (x, y, w, h) => { px(ctx, x, y, OUT, w, h); px(ctx, x + 1, y + 1, '#24222e', w - 2, h - 2); px(ctx, x + 1, y + 1, M[3], w - 2, 1); cells(ctx, [[x + 1, y + 1, 2, 2], [x + w - 3, y + 1, 2, 2], [x + 1, y + h - 3, 2, 2], [x + w - 3, y + h - 3, 2, 2]], M[4]); px(ctx, x + Math.floor(w / 2) - 1, y + 4, M[5], 2, 1); };
  rc(1257, 99, 16, 13); rc(1259, 90, 12, 9);
  px(ctx, 1261, 104, '#c8c0b0', 2, 1); px(ctx, 1265, 104, '#c8c0b0', 4, 1); // stencil
  L.glow(k.glow, 1233, 92, 20, warm, 0.06);
}

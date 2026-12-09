// BLOCKOUT painters: grey-box stand-ins that keep the stage running end to end until the real
// art lands. They follow the plan (layout.js), the palette and the value budget, so a blockout
// already shows the right silhouette, colour temperature and readability. Replace call by call:
// an artist paints one slot for real and leaves the rest on its blockout.
import { px, pixelText, pixelTextWidth } from '../pixel.js';
import { Y } from './layout.js';
import { fit, wrap } from './text.js';

const centerText = (ctx, text, x, w, y, color, scale = 1) => pixelText(ctx, text, Math.round(x + (w - pixelTextWidth(text, scale)) / 2), y, color, scale);

// ------------------------------------------------------------------------------------ storefront row
export function blockShop(ctx, env, s) {
  const { P, L, T } = env; const t = env.t(s.x + s.w / 2);
  const txt = T.shop(s.id);
  const mat = s.side === 'fauci' ? P.R.stone : s.side === 'rogan' ? P.R.brick : P.R.sand;
  const wall = P.lean(mat[2], t, 0.3); const hi = P.lean(mat[3], t, 0.3); const lo = mat[1];
  const neon = P.NEON[txt.neon] || P.NEON.white; const win = P.windowAt(t);
  const x = s.x; const w = s.w; const top = s.roof;
  px(ctx, x, top, wall, w, Y.SIDEWALK - top);
  for (let y = top + 5; y < Y.SIGN_TOP - 1; y += 4) px(ctx, x + 2, y, lo, w - 4, 1); // courses
  px(ctx, x - 1, top, hi, w + 2, 2); px(ctx, x, top + 2, lo, w, 1); // parapet
  px(ctx, x, top + 3, lo, 2, Y.SIDEWALK - top - 3); px(ctx, x + w - 2, top + 3, P.R.dusk[1], 2, Y.SIDEWALK - top - 3); // party walls
  if (s.storeys === 2) { // upper floor: windows + the upstairs business
    const n = Math.max(2, Math.floor((w - 12) / 18)); const gap = (w - n * 12) / (n + 1);
    for (let i = 0; i < n; i += 1) {
      const wx = Math.round(x + gap + i * (12 + gap)); const wy = top + 8; const lit = (i + s.x) % 3 !== 0;
      px(ctx, wx - 1, wy - 1, lo, 14, 17);
      if (lit) L.litWindow(ctx, env.glow, wx, wy, 12, 15, P.mix(win, '#1d1b3a', 0.25), { halo: 0.16, bleed: 3 });
      else px(ctx, wx, wy, P.R.glass[1], 12, 15);
      px(ctx, wx + 5, wy, lo, 1, 15); px(ctx, wx, wy + 7, lo, 12, 1);
      px(ctx, wx - 1, wy + 16, hi, 14, 1);
    }
    if (txt.upstairs) centerText(ctx, fit(txt.upstairs, w - 6), x, w, top + 27, P.mix(P.R.cream[3], wall, 0.25));
  }
  // sign band: the joke
  px(ctx, x + 3, Y.SIGN_TOP - 1, P.R.dusk[0], w - 6, Y.SIGN_BOTTOM - Y.SIGN_TOP + 1);
  px(ctx, x + 3, Y.SIGN_TOP - 1, hi, w - 6, 1);
  const name = fit(txt.name, w - 10);
  L.neonText(ctx, env.flick((s.x >> 4) % 3 === 0 ? 'neonBad' : 'neon', s.x % 5), name, Math.round(x + (w - pixelTextWidth(name)) / 2), Y.SIGN_TOP + 2, neon);
  // awning
  const stripe = s.side === 'fauci' ? [P.R.teal[3], P.R.stone[4]] : s.side === 'rogan' ? [P.R.ember[3], P.R.dusk[1]] : [P.R.sand[3], P.R.sand[5]];
  for (let i = 0; i < w - 4; i += 1) {
    const c = stripe[(i >> 2) & 1];
    px(ctx, x + 2 + i, Y.AWNING_TOP, c, 1, 6); px(ctx, x + 2 + i, Y.AWNING_TOP + 6, P.mix(c, '#14101c', 0.35), 1, (i >> 2) & 1 ? 1 : 2);
  }
  px(ctx, x + 2, Y.AWNING_TOP, P.mix(stripe[1], '#ffffff', 0.2), w - 4, 1);
  // glass + door (kept dim: this is the band the fighters stand in front of)
  const doorW = 12; const gx = x + 5; const gw = w - doorW - 13;
  px(ctx, gx - 1, Y.SHOP_TOP + 2, lo, gw + 2, Y.SILL - Y.SHOP_TOP);
  L.litWindow(ctx, env.glow, gx, Y.SHOP_TOP + 3, gw, Y.SILL - Y.SHOP_TOP - 3, P.mix(win, '#28254c', 0.42), { halo: 0.12, bleed: 4, falloff: 0.5 });
  for (let i = 0; i < Math.floor(gw / 9); i += 1) px(ctx, gx + 3 + i * 9, Y.SILL - 8, P.mix(win, '#14101c', 0.62), 5, 8); // goods
  px(ctx, gx + Math.floor(gw / 2), Y.SHOP_TOP + 3, lo, 1, Y.SILL - Y.SHOP_TOP - 3);
  px(ctx, gx - 1, Y.SILL, hi, gw + 2, 1); px(ctx, gx - 1, Y.SILL + 1, lo, gw + 2, Y.SIDEWALK - Y.SILL - 1);
  const dx = x + w - doorW - 5;
  px(ctx, dx - 1, Y.SHOP_TOP + 1, lo, doorW + 2, Y.SIDEWALK - Y.SHOP_TOP - 1);
  px(ctx, dx, Y.SHOP_TOP + 2, P.R.wood[2], doorW, Y.SIDEWALK - Y.SHOP_TOP - 2);
  px(ctx, dx + 2, Y.SHOP_TOP + 5, P.mix(win, '#28254c', 0.55), doorW - 4, 12);
  px(ctx, dx + doorW - 3, Y.SHOP_TOP + 20, P.R.metal[5]);
  L.shade(ctx, x, Y.AWNING_BOTTOM, w, 8, '#14101c', 0.35, 0); // awning shadow
}

export function blockHQ(ctx, env, s) {
  const { P, L, T } = env; const fauci = s.side === 'fauci'; const t = fauci ? 0 : 1;
  const txt = fauci ? T.hq.institute : T.hq.studio; const x = s.x; const w = s.w;
  if (fauci) {
    const m = P.R.stone;
    px(ctx, x, 40, m[3], w - 6, Y.SIDEWALK - 40);
    for (let i = 0; i < 16; i += 1) px(ctx, x, 40 - i, m[4], w - 6 - i * 8, 1); // pediment
    px(ctx, x, 40, m[5], w - 4, 3); px(ctx, x, 43, m[2], w - 6, 10);
    centerText(ctx, fit(txt.name, w - 12), x, w - 6, 46, P.R.teal[6]);
    for (let cx = x + 8; cx < x + w - 16; cx += 18) { // columns
      px(ctx, cx, 55, m[4], 7, Y.SIDEWALK - 58); px(ctx, cx + 5, 55, m[2], 2, Y.SIDEWALK - 58); px(ctx, cx - 1, 54, m[5], 9, 2); px(ctx, cx - 1, Y.SIDEWALK - 4, m[5], 9, 2);
      px(ctx, cx + 8, 58, m[1], 10, Y.SIDEWALK - 62); // shade between columns
    }
    px(ctx, x, Y.SIDEWALK - 3, m[4], w - 2, 3);
    L.litWindow(ctx, env.glow, x + 62, 70, 28, 40, P.mix(P.LIGHT.winCool, '#28254c', 0.35), { halo: 0.2, bleed: 5 });
    px(ctx, x + 40, 60, P.R.teal[2], 72, 8); centerText(ctx, txt.team, x + 40, 72, 62, P.R.teal[6]);
    L.bar(env.flick('tube', 1), x + 40, 60, 72, 8, P.R.teal[4], 0.25, 4);
  } else {
    const m = P.R.brick;
    px(ctx, x + 6, s.roof + 6, m[1], w - 6, Y.SIDEWALK - s.roof - 6);
    for (let y = s.roof + 10; y < Y.SIDEWALK; y += 4) px(ctx, x + 6, y, m[0], w - 6, 1);
    px(ctx, x + 5, s.roof + 6, m[3], w - 5, 2);
    px(ctx, x + 30, 38, P.R.dusk[0], 92, 22); px(ctx, x + 32, 40, '#8a1c2c', 88, 18);
    L.neonText(ctx, env.flick('onair', 0), txt.onAir, x + 52, 44, P.NEON.red, { scale: 2, bleed: 4, halo: 0.7 });
    L.bar(env.flick('onair', 0), x + 32, 40, 88, 18, P.NEON.red, 0.3, 6);
    centerText(ctx, txt.name, x + 6, w - 6, 66, P.R.ember[5], 2);
    centerText(ctx, txt.team, x + 6, w - 6, 82, P.R.ember[4]);
    L.litWindow(ctx, env.glow, x + 20, 90, 36, 18, P.mix(P.LIGHT.winWarm, '#28254c', 0.4), { halo: 0.2, bleed: 5 });
    px(ctx, x + 96, 84, P.R.wood[1], 18, Y.SIDEWALK - 84);
  }
  void t;
}

export function blockGap(ctx, env, s) {
  const { P } = env;
  if (s.kind === 'alley') { // dark slot between party walls
    px(ctx, s.x, 44, P.R.dusk[0], s.w, Y.SIDEWALK - 44); px(ctx, s.x + 2, 96, P.R.metal[1], s.w - 3, 17);
    return;
  }
  if (s.kind === 'street') { // side street: receding roadway wedge + a low wall where it turns
    for (let i = 0; i < 12; i += 1) px(ctx, s.x + i, Y.SIDEWALK - 1 - i, P.R.asphalt[2], s.w - i * 2, 1);
    px(ctx, s.x + 11, Y.SIDEWALK - 15, P.R.dusk[2], s.w - 22, 3);
    const sign = fit(env.T.street(s.id), s.w - 5);
    if (sign) { px(ctx, s.x + 1, 66, P.R.metal[3], 1, 47); px(ctx, s.x + 2, 66, P.R.leaf[3], pixelTextWidth(sign) + 3, 7); pixelText(ctx, sign, s.x + 3, 67, P.R.cream[4]); }
    return;
  }
  // open lot: chain-link fence, tent, sign: the big sky window in the middle of the street
  const txt = env.T.shop(s.id);
  px(ctx, s.x, Y.SIDEWALK - 4, P.R.asphalt[3], s.w, 4);
  for (let fx = s.x; fx < s.x + s.w; fx += 1) { if ((fx + 0) % 12 === 0) px(ctx, fx, s.roof, P.R.metal[3], 1, Y.SIDEWALK - s.roof); }
  for (let fy = s.roof + 2; fy < Y.SIDEWALK - 2; fy += 2) for (let fx = s.x + ((fy >> 1) & 1); fx < s.x + s.w; fx += 2) px(ctx, fx, fy, P.R.metal[2]);
  px(ctx, s.x, s.roof, P.R.metal[4], s.w, 1);
  px(ctx, s.x + 30, 74, P.R.cream[2], 36, 4); px(ctx, s.x + 28, 78, P.R.cream[3], 40, 14); px(ctx, s.x + 30, 92, P.R.metal[2], 1, 21); px(ctx, s.x + 65, 92, P.R.metal[2], 1, 21); // tent
  centerText(ctx, fit(txt.name, 38), s.x + 28, 40, 82, P.R.teal[2]);
}

// ------------------------------------------------------------------------------------ city layers
// Generic skyline: boxes with a window grid. o = { seed, wMin, wMax, topMin, topMax, gap, win, baseY, mat }
export function blockSkyline(ctx, env, o) {
  const { P, K } = env; const r = K.rng(o.seed); const W = env.W;
  const lit = [];
  let x = -Math.floor(r() * 10);
  while (x < W) {
    const w = K.irange(r, o.wMin, o.wMax);
    if (r() < o.gap) { x += Math.floor(w * 0.7); continue; }
    const top = K.irange(r, o.topMin, o.topMax); const t = env.t(x + w / 2);
    const base = P.lean(o.mat[K.irange(r, 1, 2)], t, 0.35);
    px(ctx, x, top, base, w, env.H - top);
    px(ctx, x, top, P.mix(base, P.keyAt(t), 0.25), w, 1); // roof edge catches the sky
    px(ctx, x + w - 2, top + 1, P.mix(base, '#14101c', 0.25), 2, env.H - top); // shaded flank
    if (r() < 0.4) { const tx = x + 3 + Math.floor(r() * Math.max(1, w - 12)); px(ctx, tx, top - o.win * 2, base, o.win * 2 + 2, o.win * 2); px(ctx, tx + 1, top - o.win * 2 - 2, base, o.win * 2, 2); } // roof box / tank
    const ww = o.win; const wh = o.win + 1; const stepX = ww + Math.max(2, ww); const stepY = wh + Math.max(2, ww);
    for (let wy = top + 4; wy < o.baseY - wh; wy += stepY) {
      for (let wx = x + 3; wx < x + w - ww - 2; wx += stepX) {
        if (r() < o.lit) lit.push([wx, wy, ww, wh, t, r()]);
        else px(ctx, wx, wy, P.mix(base, '#14101c', 0.3), ww, wh);
      }
    }
    x += w + (r() < 0.3 ? 2 : 0);
  }
  px(ctx, 0, o.baseY, P.lean(o.mat[1], 0.5, 0), W, env.H - o.baseY);
  // lit windows go on after the haze pass so they punch through it
  env.post((c) => { for (const [wx, wy, ww, wh, t, k] of lit) px(c, wx, wy, k < 0.15 ? P.LIGHT.tv : P.mix(P.windowAt(t), '#28254c', 0.15 + k * 0.3), ww, wh); });
  return lit;
}

export function blockBillboard(ctx, env, x, baseY, text, side) {
  const { P, L } = env; const lines = wrap(text, 15, 3);
  const w = Math.max(...lines.map((l) => pixelTextWidth(l))) + 8; const h = lines.length * 7 + 6; const top = baseY - h - 7;
  px(ctx, x + 5, top + h, P.R.metal[1], 2, 7); px(ctx, x + w - 7, top + h, P.R.metal[1], 2, 7);
  px(ctx, x - 1, top - 1, P.R.metal[1], w + 2, h + 2);
  px(ctx, x, top, P.R.cream[2], w, h); px(ctx, x, top, side === 'fauci' ? P.R.teal[4] : side === 'rogan' ? P.R.ember[4] : P.NEON.yellow, w, 2);
  lines.forEach((l, i) => centerText(ctx, l, x, w, top + 5 + i * 7, P.R.dusk[1]));
  L.bar(env.glow, x, top, w, h, P.LIGHT.lampNeutral, 0.12, 4);
  return w;
}

export { centerText };

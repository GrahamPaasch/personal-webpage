// PACKAGE P4 "GROUND + FOREGROUND": sidewalk, curb, wet street, street lamps, puddles and their
// reflections, light pools, floor gags, and the near-side silhouette strip. Owner: one artist, this file.
//   paintGround(ctx, env)   ground   f 1.0    canvas 1280 x 180 (paints y >= 112, plus the lamps above)
//   paintFore(ctx, env)     fore     f 1.35   canvas 1616 x 180 (bottom ~12 px and the far corners only)
//
// How the ground is built (paintGround):
//   A. MATERIALS  per-pixel into an RGBA buffer: slabs / granite flags / brick pavers, curb, gutter,
//                 asphalt, puddles. Every pixel also gets a wetness value.
//   B. DECALS     crisp fillRect work on top: lane paint, zebras, covers, cracks, stickers, chalk, litter.
//   C. LIGHT      the street is WET: every light above it (shop signs, windows, sky, lamps) is mirrored
//                 about the building line (y 113) and smeared toward the camera, then broken into
//                 one-pixel dashes by the wetness of the surface. Steady light is baked into the base
//                 (so quality 'low' still reads as a wet street); lamp and ON AIR light is half baked
//                 and half on flicker overlays.
//   D. FURNITURE  lamp posts and the few low things that stand on the back strip, then the sprites.
// Hierarchy rule: the walkable band (y 120..176) stays mid-to-dark, low contrast, low saturation.
import { px, blob, pixelText, pixelTextWidth } from '../pixel.js';

// Lettering that belongs to this file's own gags (the sticker list comes from env.T.floorSticker).
// Pixel font: 3x5 capitals, 4 px per character.
const TEXT = {
  chalk: 'THANK YOU HEROES',
  drain: 'DRAINS TO COMMENTS',
  bag: 'ETA?',
  flyer: ['MAND', 'ATE'],
  hotAir: 'HOT AIR',
  fiveG: '5G',
  parkW: 'EXPERTS ONLY',
  parkE: '3 HR PARKING'
};

const Y0 = 112; // first ground row (one translucent contact row over the building base)
const NT = 49; // west -> east palette steps
const NL = 13; // ramp levels: value 0..6 in half steps

// ------------------------------------------------------------------------------------ ground
export function paintGround(ctx, env) {
  const { P, L, K, T, layout } = env; const { Y, LAMPS, PUDDLES, SLOTS, lampHead } = layout;
  const W = env.W; const H = env.H; const GH = H - Y0; const N = W * GH;
  const hash = K.hash2; const fbm = K.fbm; const bayer = K.bayer4; const smooth = K.smooth; const clamp = K.clamp;
  const tx = new Float32Array(W); const ti = new Uint8Array(W);
  for (let x = 0; x < W; x += 1) { tx[x] = env.t(x); ti[x] = Math.round(tx[x] * (NT - 1)); }
  const slotOf = (id) => SLOTS.find((s) => s.id === id);
  const XI = slotOf('institute').x + slotOf('institute').w; // granite forecourt ends
  const XS = slotOf('studio').x; // brick forecourt starts
  const MOUTHS = SLOTS.filter((s) => s.kind === 'street').map((s) => [s.x, s.x + s.w]);
  const inMouth = (x) => MOUTHS.some(([a, b]) => x >= a && x < b);

  // ---------------------------------------------------------------- palette: leaned ramps as byte LUTs
  const ext = (ramp, more) => { const full = ramp.concat(more); const o = []; for (let i = 0; i < full.length - 1; i += 1) o.push(full[i], P.mix(full[i], full[i + 1], 0.5)); o.push(full[full.length - 1]); return o; };
  const S = P.R.walk; const A = P.R.asphalt; const ST = P.R.stone; const BR = P.R.brick;
  const RAMPS = [
    { stops: ext(S, ['#67648a', '#7c79a0']), lean: 0.2 }, // 0 concrete slabs
    { stops: ext(A, ['#474a66', '#555875']), lean: 0.17 }, // 1 asphalt
    { stops: ext(S.map((c, i) => P.mix(c, ST[i], 0.5)), ['#646e8e', '#7a84a2']), lean: 0.22 }, // 2 granite flags
    { stops: ext([P.mix(S[0], BR[0], 0.5), P.mix(S[1], BR[1], 0.55), P.mix(S[2], BR[2], 0.5), P.mix(S[3], BR[3], 0.42), P.mix(S[4], BR[4], 0.38)], ['#76586c', '#8a6a7a']), lean: 0.14 }, // 3 brick pavers
    { stops: ext([S[0], S[1], P.mix(S[2], ST[2], 0.6), P.mix(S[3], ST[3], 0.6), P.mix(S[4], ST[4], 0.6)], ['#7884a0', '#929db4']), lean: 0.2 } // 4 curb granite
  ];
  const LUT = new Uint8Array(RAMPS.length * NT * NL * 3);
  RAMPS.forEach((rp, ri) => {
    for (let k = 0; k < NT; k += 1) for (let lv = 0; lv < NL; lv += 1) {
      const [r, g, b] = P.hex2rgb(P.lean(rp.stops[lv], k / (NT - 1), rp.lean));
      const o = ((ri * NT + k) * NL + lv) * 3; LUT[o] = r; LUT[o + 1] = g; LUT[o + 2] = b;
    }
  });
  // hex of a ramp value at a column (for the fillRect phases)
  const col = (ri, v, x) => { const o = ((ri * NT + ti[clamp(Math.round(x), 0, W - 1)]) * NL + clamp(Math.round(v * 2), 0, NL - 1)) * 3; return P.rgb2hex(LUT[o], LUT[o + 1], LUT[o + 2]); };

  // ---------------------------------------------------------------- plan: curb line, slabs, puddles, seams
  const edge = new Int16Array(W).fill(Y.CURB); // row of the curb's top edge; 0 = no sidewalk (street mouth)
  const faceH = new Uint8Array(W).fill(3); // visible height of the curb face
  const kerbCol = new Uint8Array(W); // kerbstones running up the side street
  const CR = 6; const CRY = 4;
  for (const [a, b] of MOUTHS) {
    for (let x = a; x < b; x += 1) { edge[x] = 0; faceH[x] = 0; }
    for (let k = 0; k < CR; k += 1) { // rounded corners
      const u = (k + 1) / CR; const e = Y.CURB - CRY + Math.round(CRY * Math.sqrt(1 - u * u)); const fh = Math.max(1, Math.round(3 * Math.sqrt(1 - u * u * 0.9)));
      edge[a - CR + k] = e; faceH[a - CR + k] = fh; edge[b + CR - 1 - k] = e; faceH[b + CR - 1 - k] = fh;
    }
    kerbCol[a - 1] = kerbCol[a - 2] = kerbCol[b] = kerbCol[b + 1] = 1;
  }
  // the test lot's driveway: dropped curb
  const lot = slotOf('lot'); const APRON = [lot.x + 34, lot.x + 76];
  for (let x = APRON[0] - 3; x < APRON[1] + 3; x += 1) faceH[x] = x < APRON[0] || x >= APRON[1] ? 2 : 1;

  // slab courses: back 113..117, mid 119..125, front 127..134 (joints at 118, 126, seam at edge-4)
  const slabTone = [new Float32Array(W), new Float32Array(W), new Float32Array(W)];
  const slabKind = [new Uint8Array(W), new Uint8Array(W), new Uint8Array(W)]; // 0 plain, 1 fresh concrete, 2 asphalt fill
  const vJoint = [new Uint8Array(W), new Uint8Array(W), new Uint8Array(W)];
  const slabX0 = [new Int16Array(W), new Int16Array(W), new Int16Array(W)];
  for (let c = 0; c < 3; c += 1) {
    let x = 0; let k = 0;
    while (x < W) {
      let w; const t = tx[Math.min(W - 1, x)];
      if (x < XI) w = k === 0 ? 8 : Math.min(32, XI - x); // granite flags, stack bond
      else if (x >= XS) w = W - x; // brick zone has its own pattern
      else {
        const rough = smooth(0.34, 0.8, t); // joints wander more toward the Studio
        w = 24 + Math.round((hash(k, c, 21) - 0.5) * 5 * rough);
        if (x === XI) w = 8 + (c === 1 ? 12 : 0); // start the running bond after the alley strip
        if (x + w > XS - 6) w = XS - x;
      }
      const h1 = hash(k, c, 5); const h2 = hash(k, c, 6); const dev = 0.08 + 0.1 * smooth(0.3, 0.7, t);
      const tone = h1 < dev ? -0.5 : h1 > 1 - dev ? 0.5 : 0;
      let kind = 0;
      if (x >= XI && x < XS) { if (h2 < 0.035 + 0.03 * t) kind = 1; else if (h2 > 0.985 - 0.05 * smooth(0.4, 0.9, t)) kind = 2; }
      for (let i = x; i < Math.min(W, x + w); i += 1) { slabTone[c][i] = tone; slabKind[c][i] = kind; slabX0[c][i] = x; }
      if (x > 0 && x < W) vJoint[c][x] = 1;
      x += w; k += 1;
    }
  }

  // puddles: organic sheets around the layout rects, plus small satellites. 2 = water, 1 = damp rim.
  const pud = new Uint8Array(N);
  const addPuddle = (cx, cy, w, h, seed) => {
    const lobes = [[0, 0, w / 2, h / 2 + 0.6], [-w * 0.26, 1, w * 0.27, h / 2], [w * 0.3, -1, w * 0.24, h / 2 - 0.4], [w * 0.05, 1, w * 0.36, h / 2 + 0.2]];
    for (let yy = Math.floor(cy - h); yy <= cy + h; yy += 1) {
      if (yy < Y0 + 1 || yy >= H) continue;
      for (let x = Math.floor(cx - w * 0.6); x <= cx + w * 0.6; x += 1) {
        if (x < 0 || x >= W) continue;
        let q = 9;
        for (const [ox, oy, rx, ry] of lobes) { const dx = (x - cx - ox) / rx; const dy = (yy - cy - oy) / Math.max(0.8, ry); q = Math.min(q, dx * dx + dy * dy); }
        if (q < 0.82 + (K.vnoise(x / 4, yy / 1.5, seed) - 0.5) * 0.6) pud[(yy - Y0) * W + x] = 2;
      }
    }
  };
  PUDDLES.forEach((p, i) => addPuddle(p.x, p.y, p.w, p.h + 1, 300 + i));
  for (const [cx, cy, w, h] of [[188, 174, 16, 2], [338, 153, 12, 2], [478, 166, 18, 2], [540, 155, 14, 2], [652, 172, 20, 2], [802, 160, 16, 2], [930, 174, 18, 2], [960, 156, 10, 1], [1100, 168, 16, 2], [1250, 154, 18, 2], [36, 168, 20, 2]]) addPuddle(cx, cy, w, h, 500 + cx);
  for (let i = W; i < N - W; i += 1) if (!pud[i] && (pud[i - 1] === 2 || pud[i + 1] === 2 || pud[i - W] === 2 || pud[i + W] === 2)) pud[i] = 1;

  // tar seams (crack sealant) and utility-cut patches on the road
  const seam = new Uint8Array(N); const patch = new Uint8Array(N);
  const seamLine = (pts) => { // polyline in art px, wobbled, 1 px
    for (let s = 0; s < pts.length - 1; s += 1) {
      const [x0, y0] = pts[s]; const [x1, y1] = pts[s + 1]; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
      for (let k = 0; k <= n; k += 1) {
        const f = k / Math.max(1, n); const x = Math.round(x0 + (x1 - x0) * f + (K.vnoise((y0 + (y1 - y0) * f) / 2.2, x0 * 0.1, 7) - 0.5) * 3); const yy = Math.round(y0 + (y1 - y0) * f + (K.vnoise((x0 + (x1 - x0) * f) / 9, y0 * 0.1, 8) - 0.5) * 2.4);
        if (x >= 0 && x < W && yy > Y.STREET + 2 && yy < H) seam[(yy - Y0) * W + x] = 1;
      }
    }
  };
  for (const [x, top, bot, lean] of [[70, 147, 179, 5], [214, 147, 166, -4], [372, 150, 179, 7], [556, 147, 179, -6], [742, 147, 170, 4], [906, 148, 179, -5], [1064, 147, 179, 6], [1228, 147, 172, -3], [1150, 158, 179, 3], [830, 160, 179, 4]]) seamLine([[x, top], [x + lean * 0.4, (top + bot) / 2], [x + lean, bot]]);
  seamLine([[170, 156], [236, 155], [300, 157]]); seamLine([[514, 171], [600, 172], [690, 170], [780, 171]]); seamLine([[880, 156], [960, 157], [1040, 155]]); seamLine([[1100, 172], [1180, 171], [1270, 173]]); seamLine([[20, 170], [90, 171], [160, 169]]);
  const PATCHES = [[292, 148, 36, 7], [512, 164, 54, 6], [744, 147, 30, 8], [1070, 164, 44, 7], [596, 148, 22, 5], [1196, 149, 34, 6], [396, 168, 40, 6]];
  for (const [x0, y0, w, h] of PATCHES) {
    for (let yy = y0; yy < y0 + h && yy < H; yy += 1) for (let x = x0; x < x0 + w; x += 1) {
      const border = yy === y0 || yy === y0 + h - 1 || x === x0 || x === x0 + w - 1;
      patch[(yy - Y0) * W + x] = border ? (hash(x >> 1, yy, 44) < 0.8 ? 2 : 1) : 1;
    }
  }

  // one-pixel-tall runs of equal "sparkle": what breaks every reflection into dashes
  const runU = new Float32Array(N);
  for (let y = 0; y < GH; y += 1) {
    const yy = y + Y0; let x = 0; let k = 0; const road = yy >= Y.STREET;
    while (x < W) {
      const len = 2 + Math.floor(hash(k, yy, 61) * (road ? 7 : 4)); const u = hash(k, yy, 62);
      for (let i = x; i < Math.min(W, x + len); i += 1) runU[y * W + i] = u;
      x += len; k += 1;
    }
  }

  // ---------------------------------------------------------------- A. materials
  const img = ctx.createImageData(W, GH); const d = img.data;
  const wetA = new Uint8Array(N); const water = new Uint8Array(N);
  const wheel = (yy) => Math.max(0, 1 - Math.abs(yy - 150.5) / 2.2, 1 - Math.abs(yy - 157) / 2.2, 1 - Math.abs(yy - 168) / 2.4, 1 - Math.abs(yy - 176) / 2.6);
  for (let y = 0; y < GH; y += 1) {
    const yy = y + Y0;
    for (let x = 0; x < W; x += 1) {
      const i = y * W + x; const o = i * 4; const e = edge[x]; const t = tx[x];
      let ri = 1; let v = 2; let wet = 0.3; let alpha = 255;
      const fBot = e + faceH[x]; // last row of the curb face
      if (yy === Y0) { // contact shadow over the building base
        if (e) { ri = 0; v = 0; alpha = 150; wet = 0; } else { ri = 1; v = 1.5; wet = 0.2; }
      } else if (e && yy <= fBot) {
        // ------------------------------------------------ sidewalk + curb
        if (yy > e) { // curb face
          ri = 4; v = [2, 1.5, 1][yy - e - 1] ?? 1; wet = 0.12;
          if (faceH[x] < 3) v = 2;
          if ((x + 7) % 22 === 0) v -= 0.5;
          else if (hash(x, yy, 81) < 0.1) v -= 0.5;
        } else if (yy === e) { // the lit top edge
          ri = 4; v = 4.5; wet = 0.55;
          const hc = hash(x, 3, 83); const chipRate = 0.05 + 0.12 * smooth(0.3, 0.95, t);
          if (hc < chipRate) v = 2.5; else if (hc < chipRate * 1.8) v = 3.5; else if (hc > 0.9) v = 5;
          if ((x + 7) % 22 === 0) v = 2.5;
        } else if (yy >= e - 3 || kerbCol[x]) { // curb stone top
          ri = 4; v = yy === e - 1 ? 3.5 : 3; wet = 0.32;
          if (kerbCol[x]) v = 3.5;
          if ((x + 7) % 22 === 0 && !kerbCol[x]) v = 2;
          else { const hs = hash(x, yy, 85); if (hs < 0.09) v -= 0.5; else if (hs > 0.93) v += 0.5; }
        } else if (yy === e - 4) { // seam between the slabs and the curb stone
          ri = x < XI ? 2 : x >= XS ? 3 : 0; v = 1 + (hash(x >> 1, yy, 3) < 0.3 ? 0.5 : 0); wet = 0.7;
        } else {
          const c = yy <= 117 ? 0 : yy <= 125 ? 1 : 2; const hj = yy === 118 || yy === 126;
          if (x >= XS) {
            // ---------------- Studio forecourt: brick pavers, running bond, soldier course at the curb
            ri = 3; const row = Math.floor((yy - 113) / 3); const inRow = (yy - 113) % 3; const off = (row & 1) * 4;
            if (yy >= e - 6) { // soldier course
              v = (x % 3 === 0) ? 1.5 : 2 + (hash(Math.floor(x / 3), 9, 31) < 0.3 ? 0.5 : 0); wet = 0.3;
              if (yy === e - 6 && hash(x >> 1, yy, 32) < 0.8) v = 1.5;
            } else if (inRow === 2) { v = 1.5 - (hash(x >> 2, yy, 33) < 0.25 ? 0.5 : 0); wet = 0.55; } else if ((x + off) % 8 === 0) { v = 1.5; wet = 0.5; } else {
              const hb = hash(Math.floor((x + off) / 8), row, 34);
              v = hb < 0.2 ? 1.5 : hb > 0.82 ? 2.5 : 2; wet = 0.22 + (hb > 0.6 ? 0.1 : 0);
              if (hb > 0.94 && inRow === 0) v = 3; // a brick with a worn, lighter top
            }
            const n = fbm(x / 24, yy / 6, 47, 3); if (n > 0.63) v -= 0.5;
          } else if (x < XI) {
            // ---------------- Institute forecourt: honed granite flags, tight joints
            ri = 2;
            if (hj || vJoint[c][x]) { v = 1.5; wet = 0.75; } else {
              v = 2.5 + slabTone[c][x] * 0.5; wet = 0.44;
              const hs = hash(x, yy, 36); if (hs < 0.08) v += 0.5; else if (hs > 0.9) v -= 0.5;
              if ((yy === 119 || yy === 127) && hash(x >> 1, yy, 7) < 0.6) v += 0.5;
            }
            if (x >= XI - 2) { v = x === XI - 2 ? 4 : 1.5; wet = 0.6; } // brass strip at the property line
          } else {
            // ---------------- concrete slabs
            ri = 0; const kind = slabKind[c][x];
            if (hj || vJoint[c][x]) { v = 1 + (hash(x, yy, 3) < 0.3 ? 0.5 : 0); wet = 0.7; } else if (kind === 2) { // slab replaced by an asphalt fill
              ri = 1; v = 2 + (hash(x, yy, 13) < 0.07 ? 0.5 : 0) - (hash(x, yy, 14) < 0.07 ? 0.5 : 0); wet = 0.3;
            } else {
              v = 2 + slabTone[c][x] + (kind === 1 ? 0.5 : 0); wet = 0.26;
              const n = fbm(x / 22, yy / 5, 41, 3);
              if (kind !== 1) { if (n > 0.63) v -= 0.5; else if (n < 0.27) v += 0.5; }
              if ((yy === 119 || yy === 127) && hash(x >> 1, yy, 7) < 0.65) v += 0.5; // bevel under the joint
              if (x - slabX0[c][x] === 1 && hash(x, yy >> 1, 8) < 0.5) v += 0.5;
              wet += (fbm(x / 40, yy / 9, 77, 2) - 0.5) * 0.5 + (yy >= 121 && yy <= 132 ? 0.05 : 0);
              const hg = hash(x, yy, 9); if (hg < 0.004 + 0.012 * smooth(0.35, 0.95, t)) v -= 1; // gum spots
            }
          }
          // the wall's shadow and grime on the back strip
          if (yy === 113) v -= 1; else if (yy === 114) v -= ((x + yy) & 1) ? 1 : 0.5; else if (yy === 115) v -= 0.5; else if (yy === 116) v -= ((x + yy) & 1) ? 0.5 : 0;
          if (pud[i] === 2) { v = 1; wet = 1; water[i] = 1; }
        }
      } else {
        // ------------------------------------------------ road: gutter, asphalt, puddles
        ri = 1; const g0 = fBot + 1; const mouth = !e;
        if (!mouth && yy >= g0 && yy <= g0 + 2 && !(yy === g0 + 2 && hash(x >> 1, 9, 51) < 0.3)) {
          v = [0, 0.5, 1][yy - g0]; wet = 0.95; water[i] = 1;
        } else {
          const n = fbm(x / 30, yy / 6, mouth && yy < Y.STREET ? 191 : 91, 3); const wt = wheel(yy);
          v = 2; wet = 0.3 + (fbm(x / 44, yy / 8, 78, 2) - 0.5) * 0.44;
          if (n > 0.61) { v -= 0.5; wet -= 0.08; }
          if (yy >= Y.STREET && wt > 0.25 + bayer(x, yy) * 0.9) { v += 0.5; wet += 0.2; }
          const hs = hash(x, yy, 13); const rough = 0.02 + 0.05 * smooth(0.45, 0.7, n);
          if (hs < rough) v += hs < rough * 0.3 ? 1 : 0.5; else if (hs > 1 - rough * 0.8) v -= 0.5;
          if (!mouth && yy <= g0 + 4 && hash(x >> 2, yy, 17) < 0.65) v -= 0.5; // damp band by the gutter
          if (patch[i]) { v = patch[i] === 2 ? 0.5 : 1.5 + (hs < 0.03 ? 0.5 : 0); wet = patch[i] === 2 ? 0.85 : 0.42; }
          if (seam[i]) { v = 0.5 + (hash(x, yy, 19) < 0.2 ? 0.5 : 0); wet = 0.88; }
          if (pud[i] === 2) { v = 0.5; wet = 1; water[i] = 1; } else if (pud[i] === 1) { v -= 0.5; wet += 0.25; }
          if (mouth && yy < 116) v -= yy === 113 ? 1 : 0.5; // the side street recedes into shade
        }
      }
      const lo = ((ri * NT + ti[x]) * NL + clamp(Math.round(v * 2), 0, NL - 1)) * 3;
      d[o] = LUT[lo]; d[o + 1] = LUT[lo + 1]; d[o + 2] = LUT[lo + 2]; d[o + 3] = alpha;
      wetA[i] = clamp(wet, 0, 1) * 255;
    }
  }
  ctx.putImageData(img, 0, Y0);

  // ---------------------------------------------------------------- B. decals (albedo, before the light)
  // lane dashes: worn yellow, chipped
  for (let x0 = 8; x0 < W; x0 += 38) {
    if (inMouth(x0 + 7) || inMouth(x0 - 6) || inMouth(x0 + 20)) continue;
    for (let i = 0; i < 15; i += 1) for (let j = 0; j < 2; j += 1) {
      const x = x0 + i; const hw = hash(x, j, 71); const endWear = i < 2 || i > 12 ? 0.35 : 0.14;
      if (hw < endWear || seam[(161 + j - Y0) * W + x]) continue;
      px(ctx, x, 161 + j, P.mix(P.NEON.yellow, col(1, 2, x), j ? 0.76 : 0.7));
    }
  }
  // zebras across the side-street mouths: PEER REVIEW LN is regulation, DO YOUR OWN RD is home-made
  MOUTHS.forEach(([a], mi) => {
    const bars = mi === 0 ? [[2, 4], [10, 4], [18, 4], [26, 4]] : [[2, 3], [8, 5], [16, 2], [21, 4], [27, 3]];
    bars.forEach(([bx, bw], bi) => {
      for (let yy = 121; yy <= 137; yy += 1) for (let k = 0; k < bw; k += 1) {
        const slant = mi === 1 ? Math.round((yy - 121) * (bi === 2 ? 0.2 : bi === 4 ? -0.12 : 0.04) + (K.vnoise(yy / 3, bi, 5) - 0.5) * 1.6) : 0;
        const x = a + bx + k + slant; const wear = fbm(x / 5, yy / 3, 300 + mi, 2);
        if (wear > (mi === 0 ? 0.62 : 0.56) || hash(x, yy, 72) < 0.08) continue;
        px(ctx, x, yy, P.mix(P.R.cream[3], col(1, 2, x), wear > 0.48 ? 0.74 : 0.62));
      }
    });
  });

  // ---------------------------------------------------------------- C. light
  // Sources are described on the facade (x range, rows) and mirrored about y 113 onto the wet ground.
  const FS = new Float32Array(N * 3); // steady: signs, windows, HQ lights
  const FL = new Float32Array(N * 3); // healthy lamps
  const FB = new Float32Array(N * 3); // the dying globe lamp
  const FO = new Float32Array(N * 3); // ON AIR
  const DF = new Float32Array(N * 3); // diffuse light (multiplies the albedo)
  const BASE = 2 * Y.SIDEWALK; // mirror: facade row r lands on ground row BASE - r
  const column = (F, prof, x0, r0, r1, hex, k, o = {}) => { // facade rows r0..r1 (top..bottom) of a light as wide as prof
    const [cr, cg, cb] = P.hex2rgb(hex); const m0 = BASE - r1; const m1 = BASE - r0; const up = o.up ?? 15; const down = o.down ?? 7; const seed = o.seed ?? 0;
    for (let y = 1; y < GH; y += 1) {
      const yy = y + Y0; let I = yy < m0 ? Math.exp(-(m0 - yy) / up) : yy > m1 ? Math.exp(-(yy - m1) / down) : 1;
      if (I < 0.03) continue;
      I *= k;
      for (let i = 0; i < prof.length; i += 1) {
        if (prof[i] <= 0) continue;
        const hj = hash(yy, (x0 + i) >> 3, 90 + seed); const x = x0 + i + (hj < 0.22 ? -1 : hj > 0.78 ? 1 : 0);
        if (x < 0 || x >= W) continue;
        const q = (y * W + x) * 3; const a = I * prof[i]; F[q] += cr * a; F[q + 1] += cg * a; F[q + 2] += cb * a;
      }
    }
  };
  const box = (w, soft = 3) => { const p = new Float32Array(w); for (let i = 0; i < w; i += 1) p[i] = Math.min(1, (i + 1) / soft, (w - i) / soft); return p; };
  const scratch = K.makeCanvas(220, 8);
  const glyphs = (text) => { // lit pixels of a line of pixel text: [[x, y], ...]
    const w = Math.max(1, pixelTextWidth(text)); scratch.ctx.clearRect(0, 0, 220, 8); pixelText(scratch.ctx, text, 0, 0, '#fff');
    const id = scratch.ctx.getImageData(0, 0, Math.min(220, w), 5).data; const pts = [];
    for (let yq = 0; yq < 5; yq += 1) for (let xq = 0; xq < Math.min(220, w); xq += 1) if (id[(yq * Math.min(220, w) + xq) * 4 + 3] > 127) pts.push([xq, yq]);
    return { w, pts };
  };
  const textProfile = (text) => { const g = glyphs(text); const p = new Float32Array(g.w + 2); for (const [xq] of g.pts) { p[xq + 1] += 0.2; p[xq] += 0.05; p[xq + 2] += 0.05; } return p; };

  for (const s of SLOTS) {
    const t = tx[Math.min(W - 1, s.x + (s.w >> 1))];
    if (s.kind === 'shop' || s.kind === 'lot') {
      const info = T.shop(s.id); const neon = P.NEON[info.neon] || P.NEON.white;
      const name = T.fit(info.name, s.w - 10); const prof = textProfile(name);
      const sx = Math.round(s.x + (s.w - pixelTextWidth(name)) / 2) - 1;
      if (s.kind === 'shop') {
        column(FS, prof, sx, Y.SIGN_TOP + 2, Y.SIGN_TOP + 7, neon, 0.62, { up: 17, down: 8, seed: s.x });
        column(FS, box(prof.length + 6, 5), sx - 3, Y.SIGN_TOP, Y.SIGN_BOTTOM, neon, 0.07, { up: 14, down: 6, seed: s.x + 1 });
        const win = P.windowAt(t);
        column(FS, box(s.w - 12, 4), s.x + 6, Y.SHOP_TOP + 3, Y.SILL, win, 0.15, { up: 5, down: 9, seed: s.x + 2 });
        if (s.storeys === 2) for (let k = 0; k < 3; k += 1) if ((k + s.x) % 3 !== 0) column(FS, box(11, 2), Math.round(s.x + 8 + k * (s.w - 28) / 2), s.roof + 9, s.roof + 23, P.mix(win, '#1d1b3a', 0.2), 0.2, { up: 22, down: 5, seed: s.x + 3 + k });
      } else {
        column(FS, prof, s.x + 28 + Math.round((40 - pixelTextWidth(name)) / 2), 82, 88, P.R.cream[3], 0.2, { up: 10, down: 8, seed: s.x });
      }
    } else if (s.id === 'institute') {
      column(FS, box(30, 5), s.x + 61, 70, 110, P.LIGHT.winCool, 0.26, { up: 4, down: 14, seed: 1 });
      column(FS, box(72, 6), s.x + 40, 60, 68, P.R.teal[4], 0.3, { up: 16, down: 8, seed: 2 });
    } else if (s.id === 'studio') {
      column(FO, box(88, 6), s.x + 32, 40, 58, P.NEON.red, 0.4, { up: 30, down: 6, seed: 3 });
      column(FO, textProfile('ON AIR ON AIR'), s.x + 50, 44, 54, P.NEON.red, 0.5, { up: 26, down: 6, seed: 4 });
      column(FS, textProfile(T.hq.studio.name), s.x + 6 + Math.round((s.w - 6 - pixelTextWidth(T.hq.studio.name, 2)) / 2) + 18, 66, 76, P.R.ember[4], 0.42, { up: 16, down: 8, seed: 5 });
      column(FS, box(36, 4), s.x + 20, 90, 108, P.LIGHT.winWarm, 0.2, { up: 5, down: 10, seed: 6 });
    }
  }
  for (const l of LAMPS) {
    const hd = lampHead(l); const lc = P.lampAt(tx[l.x]); const F = l.flicker === 'lampBad' ? FB : FL;
    column(F, new Float32Array([0.12, 0.3, 0.7, 1, 1, 0.7, 0.3, 0.12]), hd.x - 4, hd.y, hd.y + 4, lc, 0.85, { up: 24, down: 4, seed: l.x });
    column(F, box(22, 9), hd.x - 11, hd.y - 2, hd.y + 6, lc, 0.1, { up: 28, down: 4, seed: l.x + 1 });
    // diffuse pool under the lamp (baked share)
    const [cr, cg, cb] = P.hex2rgb(lc); const rx = l.kind === 'sodium' ? 46 : 40; const ry = 11; const bake = l.flicker === 'lampBad' ? 0.1 : 0.22;
    for (let yy = 113; yy <= 142; yy += 1) for (let x = Math.max(0, hd.x - rx); x <= Math.min(W - 1, hd.x + rx); x += 1) {
      const q2 = ((x - hd.x) / rx) ** 2 + ((yy - 126) / ry) ** 2; if (q2 >= 1) continue;
      const a = bake * (1 - q2) ** 1.4; const q = ((yy - Y0) * W + x) * 3; DF[q] += a * cr / 255; DF[q + 1] += a * cg / 255; DF[q + 2] += a * cb / 255;
    }
  }
  // sky above each column of the street: where the row of buildings is low or open, the wet road shows it
  const skyRow = new Float32Array(W); // first ground row that mirrors open sky
  for (const s of SLOTS) for (let x = s.x; x < s.x + s.w; x += 1) skyRow[x] = BASE - (s.kind === 'alley' ? 30 : s.roof);
  const skyRowS = new Float32Array(W);
  for (let x = 0; x < W; x += 1) { let a = 0; let n = 0; for (let k = -7; k <= 7; k += 1) { const q = x + k; if (q >= 0 && q < W) { a += skyRow[q]; n += 1; } } skyRowS[x] = a / n; }
  const skyC = new Float32Array(W * 3); const ambC = new Float32Array(W * 3);
  for (let x = 0; x < W; x += 1) {
    const s = P.skyRgb(tx[x], 84); skyC[x * 3] = s[0] * 0.2; skyC[x * 3 + 1] = s[1] * 0.2; skyC[x * 3 + 2] = s[2] * 0.2;
    const k = P.hex2rgb(P.keyAt(tx[x])); const dawn = smooth(0.7, 1, tx[x]); const [sr, sg, sb] = P.hex2rgb(P.LIGHT.sun);
    ambC[x * 3] = k[0] * 0.06 + sr * 0.1 * dawn; ambC[x * 3 + 1] = k[1] * 0.06 + sg * 0.085 * dawn; ambC[x * 3 + 2] = k[2] * 0.06 + sb * 0.07 * dawn;
  }
  // window light spilling onto the back strip (diffuse), cool shade toward the Institute
  for (const s of SLOTS) {
    if (s.kind !== 'shop') continue;
    const [cr, cg, cb] = P.hex2rgb(P.windowAt(tx[s.x + (s.w >> 1)]));
    for (let yy = 113; yy <= 127; yy += 1) for (let x = s.x + 4; x < s.x + s.w - 4; x += 1) {
      const a = 0.2 * Math.min(1, (x - s.x - 3) / 5, (s.x + s.w - 4 - x) / 5) * (1 - (yy - 113) / 15) ** 1.5; const q = ((yy - Y0) * W + x) * 3;
      DF[q] += a * cr / 255; DF[q + 1] += a * cg / 255; DF[q + 2] += a * cb / 255;
    }
  }

  const lit = ctx.getImageData(0, Y0, W, GH); const ld = lit.data;
  const aLv = new Float32Array(N); const QL = 6;
  for (let y = 1; y < GH; y += 1) {
    const yy = y + Y0;
    for (let x = 0; x < W; x += 1) {
      const i = y * W + x; const o = i * 4; const q = i * 3; const u = runU[i]; const wet = wetA[i] / 255;
      let a;
      if (water[i]) a = u < 0.1 ? 0.4 : u < 0.22 ? 0.9 : 1.3;
      else { const p3 = wet * wet * 0.5; const p2 = wet * 0.25; const p1 = wet * 0.4; a = u > 1 - p3 ? 1 : u > 1 - p3 - p2 ? 0.6 : u > 1 - p3 - p2 - p1 ? 0.3 : 0.06; }
      aLv[i] = a;
      const m0 = skyRowS[x]; const vis = yy >= m0 ? 1 : Math.exp(-(m0 - yy) / 12);
      const shade = 1 - 0.1 * (1 - smooth(0.02, 0.34, tx[x])); // cool shadow toward the Institute
      const bq = bayer(x, yy);
      for (let c = 0; c < 3; c += 1) {
        let add = a * (FS[q + c] + ambC[x * 3 + c] + skyC[x * 3 + c] * vis + FL[q + c] * 0.5 + FB[q + c] * 0.25 + FO[q + c] * 0.45);
        add = Math.floor(add / QL + bq) * QL;
        const df = Math.floor(DF[q + c] / 0.035 + bq) * 0.035;
        ld[o + c] = Math.min(255, ld[o + c] * (1 + df) * shade + add);
      }
    }
  }
  ctx.putImageData(lit, 0, Y0);

  // ---------------------------------------------------------------- D. lamps + flicker overlays
  const overlay = (F, gain) => { // a reflection field as an additive canvas (alpha = strength)
    const { c, ctx: g } = K.makeCanvas(W, GH); const im = g.createImageData(W, GH); const od = im.data;
    for (let i = W; i < N; i += 1) {
      const a = aLv[i] * gain; const r = F[i * 3] * a; const gg = F[i * 3 + 1] * a; const b = F[i * 3 + 2] * a; const mx = Math.max(r, gg, b);
      if (mx < 3) continue;
      const o = i * 4; od[o] = (r / mx) * 255; od[o + 1] = (gg / mx) * 255; od[o + 2] = (b / mx) * 255; od[o + 3] = Math.min(255, mx);
    }
    g.putImageData(im, 0, 0); return c;
  };
  const addTo = (fx, canvas) => { fx.save(); fx.globalCompositeOperation = 'lighter'; fx.drawImage(canvas, 0, Y0); fx.restore(); };
  addTo(env.flick('lamp', 0), overlay(FL, 0.6));
  addTo(env.flick('lampBad', 0), overlay(FB, 0.85));
  addTo(env.flick('onair', 0), overlay(FO, 0.6));
  for (const l of LAMPS) drawLamp(ctx, env, l);
}

// A street lamp: post on the back strip (base y 118), fixture, and its light on the flicker overlay.
function drawLamp(ctx, env, l) {
  const { P, L, layout } = env; const t = env.t(l.x); const hd = layout.lampHead(l); const a = l.arm;
  const M = P.R.metal.map((c) => P.lean(c, t, 0.22)); const lc = P.lampAt(t); const hot = P.mix(lc, '#ffffff', 0.55);
  const fx = env.flick(l.flicker, 0);
  const r = (dx, y, c, w = 1, h = 1) => px(ctx, a > 0 ? l.x + dx : l.x - dx - w + 1, y, c, w, h); // mirrored by the arm side
  const cyl = (dx, y, w, h, tones) => { for (let k = 0; k < w; k += 1) r(dx + k, y, tones[k], 1, h); };
  const top = hd.y;
  if (l.kind === 'led') {
    cyl(0, top - 1, 2, 99 - top, [M[1], M[2]]); r(1, top + 3, M[3], 1, 20); r(0, top - 2, M[3], 2, 1);
    cyl(-1, 98, 4, 15, [M[1], M[2], M[3], M[1]]); r(-1, 97, M[3], 4, 1); r(-1, 98, M[1], 4, 1); // sleeve + collar
    cyl(-2, 113, 6, 4, [M[1], M[1], M[2], M[3], M[2], M[1]]); r(-2, 113, M[3], 6, 1); r(-3, 117, M[1], 8, 2); r(-3, 117, M[2], 8, 1);
    r(0, 104, M[0], 1, 5); // access door seam
    r(2, top, M[2], 3, 1); r(2, top + 1, M[1], 2, 1); r(2, top + 2, M[1]); // arm + gusset
    r(5, top - 1, M[3], 9, 1); r(5, top, M[1], 9, 1); r(13, top - 1, M[2], 1, 2); r(11, top - 2, M[2]); // head + photocell
    r(6, top + 1, hot, 7, 1);
  } else if (l.kind === 'sodium') {
    cyl(0, top + 7, 2, 86 - top, [M[1], M[2]]); r(1, top + 9, M[3], 1, 16); r(0, top + 6, M[3], 2, 1);
    cyl(-1, 92, 4, 19, [M[1], M[2], M[3], M[1]]); r(-1, 91, M[3], 4, 1);
    cyl(-2, 110, 6, 7, [M[1], M[1], M[2], M[3], M[2], M[1]]); r(-2, 110, M[3], 6, 1); r(-3, 117, M[1], 8, 2); r(-3, 117, M[2], 8, 1);
    for (const [dx, y] of [[1, top + 7], [2, top + 6], [2, top + 5], [3, top + 4], [3, top + 3], [4, top + 2], [5, top + 1], [6, top + 1]]) { r(dx, y, M[2]); r(dx, y + 1, M[1]); } // upswept mast arm
    r(7, top - 1, M[3], 6, 1); r(6, top, M[2], 8, 1); r(6, top + 1, M[1], 2, 1); r(13, top + 1, M[1]); // cobra head
    r(8, top + 1, hot, 5, 1); r(9, top + 2, P.mix(lc, '#ffffff', 0.25), 3, 1);
  } else { // globe on a crook
    cyl(0, top - 5, 2, 109 - top, [M[1], M[2]]); r(1, top - 3, M[3], 1, 14);
    for (const y of [top + 18, top + 44]) { r(-1, y, M[3], 4, 1); r(-1, y + 1, M[1], 4, 1); } // collars
    r(-3, top + 10, M[2], 8, 1); r(-3, top + 11, M[1], 8, 1); r(-4, top + 10, M[3]); r(5, top + 10, M[3]); // ladder rest
    cyl(-1, 104, 4, 6, [M[1], M[2], M[3], M[1]]); r(-1, 104, M[3], 4, 1);
    cyl(-2, 110, 6, 5, [M[1], M[1], M[2], M[3], M[2], M[1]]); r(-2, 110, M[3], 6, 1);
    r(-3, 115, M[1], 8, 2); r(-3, 115, M[3], 8, 1); r(-4, 117, M[1], 10, 2); r(-4, 117, M[2], 10, 1);
    for (const [dx, y] of [[1, top - 6], [2, top - 7], [3, top - 8], [4, top - 9], [5, top - 9], [6, top - 9], [7, top - 9], [8, top - 8], [9, top - 7], [9, top - 6]]) { r(dx, y, M[2]); if (dx > 3 && dx < 8) r(dx, y + 1, M[1]); }
    for (const [dx, y] of [[3, top - 5], [4, top - 6], [5, top - 6], [6, top - 5], [5, top - 4]]) r(dx, y, M[1]); // scroll
    r(8, top - 5, M[3], 3, 1); r(8, top - 4, M[1], 3, 1);
    const glass = P.mix(lc, M[2], 0.45); const fill = P.mix(lc, '#8a7f78', 0.25);
    [[8, 3], [7, 5], [6, 7], [6, 7], [6, 7], [7, 5], [8, 3]].forEach(([dx, w], k) => { r(dx, top - 3 + k, glass, w, 1); if (w > 3) r(dx + 1, top - 3 + k, fill, w - 2, 1); });
    r(8, top - 1, hot, 3, 3); r(9, top + 4, M[2]);
  }
  if (l.kind === 'globe') {
    L.glow(fx, hd.x, hd.y, 7, '#ffffff', 0.5, { power: 2.4 }); L.glow(fx, hd.x, hd.y, 15, lc, 0.55); L.glow(fx, hd.x, hd.y, 34, lc, 0.26, { power: 1.7 });
    L.pool(fx, hd.x - 3, 126, 42, 10, lc, 0.13);
  } else {
    const sod = l.kind === 'sodium';
    L.lampLight(fx, hd.x, hd.y + 2, lc, sod ? 28 : 22, 1, { len: sod ? 80 : 76, spread: sod ? 66 : 56 });
    L.pool(fx, hd.x, 126, sod ? 46 : 40, 10, lc, sod ? 0.13 : 0.12);
  }
}

// ------------------------------------------------------------------------------------ foreground
export function paintFore(ctx, env) {
  const { P, K } = env; const W = env.W;
  const dark = (x) => P.lean('#15122a', env.t(x), 0.25);
  for (let x = 0; x < W; x += 1) { const h = K.hash2(x >> 1, 1, 3); px(ctx, x, 177 + (h < 0.3 ? 1 : 0), dark(x), 1, 3); }
  void blob;
}

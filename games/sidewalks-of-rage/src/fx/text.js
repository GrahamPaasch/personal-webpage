// Lettering that floats over the fight: damage numbers, callout plates and the KO burst.
//   numbers  small, colour-coded (gold = dealt by the local player, red = dealt to them, dim cream = everyone else),
//            rapid hits on one victim merge into ONE number that counts up; never more than MAX_NUM on screen and
//            the local player's always win a slot.
//   callouts one short word in a small plate; at most 3; a new one near an old one replaces it.
//   KO       a comic burst carrying the caller's word; one per victim.
import { PIXEL } from '../shared/tuning.js';
import { FONT } from './art.js';
import { C, makeCanvas, px, poly, burstPts, outline, pixelText, pixelTextWidth, rng } from './draw.js';
import { caps, capsWidth } from './font.js';

const P = PIXEL;
const snap = (v) => Math.round(v / P) * P;
const MAX_NUM = 6;
const NUM_HOLD = 560;      // ms a number stays after its last bump...
const NUM_FADE = 140;      // ...then this long fading
const NUM_MERGE = 900;     // hits on the same victim within this window add to the same number
const NUM_STR = [];
for (let i = 0; i < 1000; i += 1) NUM_STR.push(String(i));
const CLS = { BY_ME: 0, TO_ME: 1, OTHER: 2 };
const CLS_FONT = [FONT.gold, FONT.red, FONT.dim];
const CLS_FLASH = [FONT.white, FONT.white, FONT.dimWhite];

const CALL_W = 132; const CALL_H = 15; const MAX_CALL = 3; const CALL_MS = 950;
const KO_W = 132; const KO_H = 52; const MAX_KO = 3; const KO_MS = 1050;

export { CLS };

export default class TextFx {
  constructor(fx) {
    this.fx = fx;
    const scene = fx.scene;
    this.nums = [];
    for (let i = 0; i < MAX_NUM; i += 1) {
      const txt = scene.add.bitmapText(0, 0, FONT.gold, '', 9 * P).setOrigin(0, 0).setDepth(1560).setVisible(false);
      this.nums.push({ txt, on: false, key: 0, cls: 2, value: 0, shown: 0, x: 0, y: 0, lift: 0, born: 0, bump: 0, tick: 0, rec: null, side: 1, flash: false, big: true });
    }
    this.calls = [];
    for (let i = 0; i < MAX_CALL; i += 1) {
      const key = `fx_call_${fx.uid}_${i}`;
      const tex = scene.textures.createCanvas(key, CALL_W, CALL_H);
      const img = scene.add.image(0, 0, key).setScale(P).setDepth(1580).setVisible(false);
      this.calls.push({ key, tex, img, on: false, x: 0, y: 0, t0: 0, w: 0, text: '' });
    }
    this.kos = [];
    for (let i = 0; i < MAX_KO; i += 1) {
      const key = `fx_ko_${fx.uid}_${i}`;
      const tex = scene.textures.createCanvas(key, KO_W, KO_H * 2);
      tex.add('flash', 0, 0, 0, KO_W, KO_H);
      tex.add('full', 0, 0, KO_H, KO_W, KO_H);
      const img = scene.add.image(0, 0, key, 'full').setScale(P).setDepth(1590).setVisible(false);
      this.kos.push({ key, tex, img, on: false, x: 0, y: 0, t0: 0, who: 0, frame: '' });
    }
    this.scratch = makeCanvas(KO_W, KO_H);
  }

  destroy() {
    const scene = this.fx.scene;
    for (const n of this.nums) n.txt.destroy();
    for (const c of this.calls) { c.img.destroy(); if (scene.textures.exists(c.key)) scene.textures.remove(c.key); }
    for (const k of this.kos) { k.img.destroy(); if (scene.textures.exists(k.key)) scene.textures.remove(k.key); }
  }

  // ------------------------------------------------------------------ damage numbers
  // key: victim id (or a position bucket), cls: CLS.*, rec: the victim's fighter record (may be null), side: +-1
  number(key, cls, dmg, x, y, rec, side) {
    const now = this.fx.now;
    const add = Math.max(1, Math.round(dmg));
    let n = null;
    for (const q of this.nums) if (q.on && q.key === key && q.cls === cls && now - q.bump < NUM_MERGE) { n = q; break; }
    if (n) {
      n.value = Math.min(999, n.value + add);
      n.bump = now;
      n.side = side;
      n.flash = true;
      return;
    }
    for (const q of this.nums) if (!q.on) { n = q; break; }
    if (!n) {
      // full: the local player's numbers push out the oldest bystander number; bystander numbers only replace
      // other bystander numbers that have had most of their time
      let oldest = null;
      for (const q of this.nums) if (q.cls === CLS.OTHER && (!oldest || q.bump < oldest.bump)) oldest = q;
      if (cls !== CLS.OTHER) {
        if (!oldest) for (const q of this.nums) if (!oldest || q.bump < oldest.bump) oldest = q;
        n = oldest;
      } else if (oldest && now - oldest.bump > NUM_HOLD * 0.5) n = oldest;
      if (!n) return;
    }
    n.on = true; n.key = key; n.cls = cls; n.value = Math.min(999, add); n.shown = n.value; n.rec = rec; n.side = side;
    n.born = now; n.bump = now; n.tick = now; n.flash = true; n.big = cls !== CLS.OTHER;
    n.x = x; n.y = y; n.lift = 0;
    // don't sit on top of another number
    for (const q of this.nums) if (q !== n && q.on && Math.abs(q.x - n.x) < 40 && Math.abs((q.y - q.lift) - n.y) < 24) n.y -= 27;
    n.txt.setFont(CLS_FLASH[cls], (n.big ? 9 : 7) * P).setText(NUM_STR[n.shown]).setAlpha(1).setVisible(true);
    n.txt.setDepth(n.big ? 1565 : 1555);
  }

  updateNumbers(now, dt) {
    const k = 1 - Math.exp(-dt / 70);
    for (const n of this.nums) {
      if (!n.on) continue;
      const since = now - n.bump;
      if (since > NUM_HOLD + NUM_FADE) { n.on = false; n.txt.setVisible(false); n.rec = null; continue; }
      // count up toward the merged total
      if (n.shown < n.value && now - n.tick >= 28) {
        n.tick = now;
        n.shown += Math.max(1, Math.ceil((n.value - n.shown) * 0.34));
        n.txt.setText(NUM_STR[n.shown]);
      }
      // follow the victim loosely so a carried combo keeps its number
      const r = n.rec;
      if (r && r.alive) {
        const tx = r.x + n.side * 16 * P;
        const ty = r.hy - 3 * P;
        n.x += (tx - n.x) * k; n.y += (ty - n.y) * k * 0.6;
      }
      const pop = since < 60;
      if (pop !== n.flash) { n.flash = pop; n.txt.setFont(pop ? CLS_FLASH[n.cls] : CLS_FONT[n.cls], (n.big ? 9 : 7) * P); }
      else if (pop && n.txt.font !== CLS_FLASH[n.cls]) n.txt.setFont(CLS_FLASH[n.cls], (n.big ? 9 : 7) * P);
      const age = now - n.born;
      n.lift = Math.min(1, age / 380) * 7 * P;
      const len = n.shown > 99 ? 3 : n.shown > 9 ? 2 : 1;
      const w = (n.big ? 6 * len + 1 : 4 * len + 1) * P;
      n.txt.setPosition(snap(n.x - w / 2), snap(n.y - n.lift - (pop ? P : 0)) - (n.big ? 9 : 7) * P);
      const fade = since - NUM_HOLD;
      n.txt.setAlpha(fade <= 0 ? 1 : fade < NUM_FADE * 0.5 ? 0.6 : 0.3);
    }
  }

  // ------------------------------------------------------------------ callout plates
  callout(x, y, text, color) {
    const now = this.fx.now;
    const str = String(text || '').toUpperCase().slice(0, 30);
    if (!str) return;
    let c = null;
    for (const q of this.calls) if (q.on && Math.abs(q.x - x) < 150 && Math.abs(q.y - y) < 66) { c = q; break; }
    if (!c) for (const q of this.calls) if (!q.on) { c = q; break; }
    if (!c) { c = this.calls[0]; for (const q of this.calls) if (q.t0 < c.t0) c = q; }
    const col = typeof color === 'string' && color[0] === '#' ? color : C.text;
    const ctx = c.tex.context;
    ctx.clearRect(0, 0, CALL_W, CALL_H);
    const tw = pixelTextWidth(str);
    const w = tw + 10;
    const x0 = Math.floor((CALL_W - w) / 2);
    // plate: ink slab with clipped corners, coloured keyline, hard shadow underneath
    px(ctx, x0 + 1, 13, 'rgba(20,16,28,0.55)', w, 1);
    px(ctx, x0 + 2, 2, C.ink, w - 4, 11); px(ctx, x0 + 1, 3, C.ink, w - 2, 9); px(ctx, x0, 4, C.ink, w, 7);
    px(ctx, x0 + 3, 3, col, w - 6, 1); px(ctx, x0 + 3, 11, col, w - 6, 1);
    px(ctx, x0 + 2, 4, col, 1, 1); px(ctx, x0 + w - 3, 4, col, 1, 1); px(ctx, x0 + 2, 10, col, 1, 1); px(ctx, x0 + w - 3, 10, col, 1, 1);
    px(ctx, x0 + 1, 5, col, 1, 5); px(ctx, x0 + w - 2, 5, col, 1, 5);
    pixelText(ctx, str, x0 + 5, 5, col);
    c.tex.refresh();
    c.on = true; c.x = x; c.y = y; c.t0 = now; c.w = w; c.text = str;
    c.img.setOrigin(0.5, 7 / CALL_H).setVisible(true).setAlpha(1);
  }

  updateCallouts(now) {
    for (const c of this.calls) {
      if (!c.on) continue;
      const age = now - c.t0;
      if (age > CALL_MS) { c.on = false; c.img.setVisible(false); continue; }
      const slit = age < 45 || age > CALL_MS - 60;
      if (slit) c.img.setCrop(0, 6, CALL_W, 3); else c.img.setCrop();
      const hop = age >= 45 && age < 110 ? -2 : 0;
      const rise = Math.min(4, Math.floor(age / 160));
      c.img.setPosition(snap(c.x), snap(c.y - 22) + (hop - rise) * P);
    }
  }

  // ------------------------------------------------------------------ KO burst
  ko(who, x, y, faction, word, small = false) {
    const now = this.fx.now;
    let k = null;
    for (const q of this.kos) if (q.on && q.who === who) { k = q; break; }
    if (!k) for (const q of this.kos) if (!q.on) { k = q; break; }
    if (!k) { k = this.kos[0]; for (const q of this.kos) if (q.t0 < k.t0) k = q; }
    const ctx = k.tex.context;
    ctx.clearRect(0, 0, KO_W, KO_H * 2);
    const s = this.scratch;
    for (const flash of [true, false]) {
      s.ctx.clearRect(0, 0, KO_W, KO_H);
      paintKo(s.ctx, String(word || 'KO').toUpperCase().slice(0, 26), faction === 'rogan' ? 'rogan' : 'fauci', flash, (Math.abs(Number(who) || 0) * 31 + String(word || '').length) | 0, small);
      ctx.drawImage(s.c, 0, flash ? 0 : KO_H);
    }
    k.tex.refresh();
    k.on = true; k.who = who; k.x = x; k.y = y; k.t0 = now; k.frame = ''; k.small = small;
    k.img.setVisible(true).setAlpha(small ? 0.85 : 1).setDepth(small ? 1585 : 1590);
  }

  updateKos(now) {
    for (const k of this.kos) {
      if (!k.on) continue;
      const age = now - k.t0;
      const life = k.small ? KO_MS - 250 : KO_MS;
      if (age > life) { k.on = false; k.img.setVisible(false); continue; }
      const frame = 'full';
      if (frame !== k.frame) { k.frame = frame; k.img.setFrame(frame); }
      const hop = age < 50 ? 2 : age < 130 ? -3 : age < 170 ? 1 : 0;
      const shake = age >= 130 && age < 250 ? (Math.floor(age / 30) % 2 ? 1 : -1) : 0;
      const rise = Math.min(5, Math.floor(age / 150));
      k.img.setPosition(snap(k.x) + shake * P, snap(k.y) + (hop - rise) * P);
      k.img.setVisible(age < life - 150 || Math.floor(age / 45) % 2 === 0);
    }
  }

  update(now, dt) {
    this.updateNumbers(now, dt);
    this.updateCallouts(now);
    this.updateKos(now);
  }

  get live() { let n = 0; for (const q of this.nums) if (q.on) n += 1; return n; }

  clear() {
    for (const n of this.nums) { n.on = false; n.rec = null; n.txt.setVisible(false); }
    for (const c of this.calls) { c.on = false; c.img.setVisible(false); }
    for (const k of this.kos) { k.on = false; k.img.setVisible(false); }
  }
}

// The comic burst: jagged star in the scoring team's colour, paper centre, the word in ink.
function paintKo(ctx, word, fac, flash, seed, small = false) {
  const T = C[fac];
  // layout: bold on one line if it fits, else two bold lines, else regular; bystander KOs use the 3x5 face
  let lines = [word];
  let bold = true;
  const fits = (ls, b, max) => ls.every((l) => capsWidth(l, b) <= max);
  if (small) {
    bold = null;
    if (pixelTextWidth(word) > 60) lines = splitMid(word) || [word];
  } else if (!fits(lines, true, 44)) {
    const sp = splitMid(word);
    if (fits(lines, false, 66)) bold = false;
    else if (sp && fits(sp, false, 66)) { lines = sp; bold = false; }
    else { lines = sp || [word]; bold = null; } // tiny fallback
  }
  const widthOf = (l) => (bold === null ? pixelTextWidth(l) : capsWidth(l, bold));
  const lh = bold === null ? 5 : 7;
  const tw = Math.max(...lines.map(widthOf));
  const th = lines.length * lh + (lines.length - 1) * 2;
  const cx = KO_W / 2; const cy = KO_H / 2;
  const rx = Math.min(KO_W / 2 - 3, tw / 2 + (small ? 7 : 9)); const ry = Math.min(KO_H / 2 - 3, th / 2 + (small ? 6 : 8));
  const n = Math.max(9, Math.min(17, Math.round((rx + ry) / 3.6)));
  const rot = 0.3 + (seed % 7) * 0.11;
  if (flash) {
    poly(ctx, burstPts(cx, cy, n, rx, ry, rx - 7, ry - 6, rot, 0.16, seed + 3), C.white);
    outline(ctx, KO_W, KO_H, C.ink);
    return;
  }
  poly(ctx, burstPts(cx + 1, cy + 2, n, rx, ry, rx - 7, ry - 6, rot, 0.16, seed + 3), T.dark);
  poly(ctx, burstPts(cx, cy, n, rx, ry, rx - 7, ry - 6, rot, 0.16, seed + 3), T.main);
  poly(ctx, burstPts(cx, cy, n, rx - 3, ry - 3, rx - 8, ry - 7, rot, 0.16, seed + 3), T.light);
  poly(ctx, burstPts(cx, cy, n, rx - 5, ry - 4, rx - 9, ry - 8, rot + 0.02, 0.1, seed + 3), C.paper);
  // the word
  let y = Math.round(cy - th / 2);
  for (const l of lines) {
    const x = Math.round(cx - widthOf(l) / 2);
    if (bold === null) pixelText(ctx, l, x, y, C.ink);
    else { caps(ctx, l, x + 1, y + 1, T.light, bold); caps(ctx, l, x, y, C.ink, bold); }
    y += lh + 2;
  }
  outline(ctx, KO_W, KO_H, C.ink);
  // loose impact ticks outside the outline
  const r = rng(seed + 11);
  for (let i = 0; i < 5; i += 1) {
    const a = r() * Math.PI * 2;
    const x0 = cx + Math.cos(a) * (rx + 2); const y0 = cy + Math.sin(a) * (ry + 2);
    if (x0 < 2 || x0 > KO_W - 3 || y0 < 2 || y0 > KO_H - 3) continue;
    px(ctx, x0, y0, T.light, 2, 1);
  }
}

function splitMid(word) {
  const mid = word.length / 2;
  let best = -1;
  for (let i = 0; i < word.length; i += 1) if ((word[i] === ' ' || word[i] === '-') && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  if (best < 0) return null;
  return [word.slice(0, word[best] === '-' ? best + 1 : best).trim(), word.slice(best + 1).trim()];
}


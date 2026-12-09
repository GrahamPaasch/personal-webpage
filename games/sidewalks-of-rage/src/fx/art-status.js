// Status overlays: what a fighter WEARS while a status is on. Each must read at a glance on a 30x50 px fighter with
// a 24 px bobblehead and be unmistakable next to the others. Everything faces +x; the runtime mirrors it.
// Pivots: head pieces pivot on the head centre (headX, headY); floor pieces on the feet.
import { C, px, line, poly, ring, blob, twinkle, stamp, makeCanvas, pixelText } from './draw.js';

export function defineStatus(A) {
  const T = {};

  // ------------------------------------------------------------------ silence: mask after mask strapped across the face
  // 26x20, pivot = head centre at (11, 5). Three masks stacked (white N95, blue surgical, black cloth) + crossed straps.
  T.mask = A.anim('mask_', 2, 28, 22, (ctx, i) => {
    const ox = 12; const oy = 6;
    const b = i; // frame 1 = breathing out: the stack bulges 1 px
    // straps round the back of the head (two per mask, fanned)
    line(ctx, ox - 11, oy - 3, ox - 1, oy + 2, '#f4f4f8'); line(ctx, ox - 11, oy + 1, ox - 1, oy + 5, '#c9c9d6');
    line(ctx, ox - 10, oy + 6, ox - 1, oy + 8, '#f4f4f8'); line(ctx, ox - 9, oy + 10, ox - 1, oy + 11, '#3a3550');
    // black cloth mask (peeks out below and in front)
    poly(ctx, [ox - 1, oy + 4, ox + 12 + b, oy + 5, ox + 13 + b, oy + 11, ox + 8, oy + 15, ox, oy + 13], '#3a3550');
    // white N95 (peeks out above)
    poly(ctx, [ox - 2, oy + 1, ox + 10 + b, oy, ox + 13 + b, oy + 4, ox + 12 + b, oy + 10, ox - 1, oy + 10], '#f4f4f8');
    px(ctx, ox + 4, oy, '#aab0c0', 6, 1);
    // blue surgical mask on top, pleated
    poly(ctx, [ox - 2, oy + 3, ox + 11 + b, oy + 2, ox + 12 + b, oy + 7, ox + 10 + b, oy + 12, ox - 1, oy + 12], '#6fc3e8');
    px(ctx, ox - 1, oy + 3, '#c9eefb', 11 + b, 1);
    px(ctx, ox, oy + 6, '#3f93c4', 11 + b, 1); px(ctx, ox, oy + 9, '#3f93c4', 10 + b, 1);
    px(ctx, ox + 10 + b, oy + 4, '#c9eefb', 1, 3);
  }, { ox: 12, oy: 6, ol: true });

  // ------------------------------------------------------------------ hijack: antenna + signal bars ("connected")
  // 24x18, pivot = antenna foot at (6, 17): sits on top of the head. 4 frames: bars fill up, then a ping.
  T.hijack = A.anim('hijack_', 4, 26, 20, (ctx, i) => {
    const ax = 6; const by = 18;
    px(ctx, ax - 2, by - 1, '#8a8f9c', 5, 1); // foot
    line(ctx, ax, by - 2, ax, by - 10, '#c9ceda');
    blob(ctx, ax, by - 12, 1, 1, i % 2 ? C.white : C.chip);
    // bars
    for (let k = 0; k < 4; k += 1) {
      const h = 3 + k * 3;
      const lit = k <= i;
      px(ctx, ax + 5 + k * 4, by - h, lit ? C.chip : C.chipDeep, 3, h);
      if (lit) px(ctx, ax + 5 + k * 4, by - h, C.chipLight, 1, h);
    }
    if (i === 3) { px(ctx, ax - 4, by - 15, C.chip); px(ctx, ax - 5, by - 13, C.chip); px(ctx, ax - 4, by - 11, C.chip); px(ctx, ax + 3, by - 16, C.chipLight); }
  }, { ox: 6, oy: 18, ol: true });

  // ------------------------------------------------------------------ horse: a horse head over theirs
  // 40x38, pivot = head centre at (16, 18). 2 frames: mouth shut / neighing.
  const HC = { coat: '#b0703c', shade: '#7c4826', light: '#d79a62', mane: '#3b2418', maneHi: '#5e3c26', muzzle: '#e0b8a0', blaze: '#f8eed6', pink: '#c9786c' };
  T.horse = A.anim('horse_', 2, 40, 38, (ctx, i) => {
    const ox = 16; const oy = 18;
    const P = (pts, col) => poly(ctx, pts.map((v, k) => v + (k % 2 ? oy : ox)), col);
    const jaw = i === 1 ? 2 : 0;
    // neck
    P([-13, 2, -3, 6, 2, 13, -2, 18, -14, 18], HC.coat);
    P([-13, 8, -8, 12, -6, 18, -14, 18], HC.shade);
    // lower jaw (drops when neighing)
    P([1, 8 + jaw, 17, 9 + jaw, 18, 12 + jaw, 13, 15 + jaw, 4, 13 + jaw], HC.shade);
    if (i === 1) { px(ctx, ox + 9, oy + 10, '#5a1c24', 8, 2); px(ctx, ox + 11, oy + 10, C.white, 2, 1); px(ctx, ox + 14, oy + 10, C.white, 2, 1); }
    // skull + long nose
    P([-10, -13, -2, -16, 6, -13, 12, -6, 18, 0, 21, 5, 21, 10, 17, 11, 6, 10, 0, 12, -6, 9, -12, 0], HC.coat);
    P([-2, -16, 6, -13, 12, -6, 18, 0, 16, 0, 8, -8, 1, -12], HC.light);
    // cheek disc
    blob(ctx, ox - 1, oy + 3, 6, 6, HC.coat); ring(ctx, ox - 1, oy + 3, 6, 6, HC.shade, 1, (a) => a > 0.05 && a < 0.45);
    // muzzle
    P([14, 1, 18, 0, 21, 5, 21, 10, 15, 11, 13, 6], HC.muzzle);
    px(ctx, ox + 19, oy + 5, '#5a2c28', 1, 2); px(ctx, ox + 14, oy + 9, HC.pink, 6, 1);
    // blaze down the nose
    P([4, -11, 7, -11, 14, -2, 15, 2, 13, 2, 9, -3], HC.blaze);
    // ears
    P([-6, -14, -5, -20, -1, -15], HC.coat); P([1, -15, 4, -21 + i, 6, -14], HC.coat);
    px(ctx, ox - 4, oy - 17, HC.pink, 1, 2); px(ctx, ox + 3, oy - 17 + i, HC.pink, 1, 2);
    // mane down the back of the neck + forelock
    P([-12, -14, -8, -15, -9, -10, -13, -8, -11, -4, -15, -1, -12, 3, -16, 7, -13, 11, -16, 16, -12, 18, -10, 2, -8, -8], HC.mane);
    P([-5, -16, 2, -17, 4, -12, 0, -10, -1, -13, -4, -11], HC.mane);
    px(ctx, ox - 11, oy - 6, HC.maneHi, 1, 3); px(ctx, ox - 12, oy + 4, HC.maneHi, 1, 3); px(ctx, ox - 2, oy - 15, HC.maneHi, 2, 1);
    // big goofy eye
    blob(ctx, ox + 4, oy - 4, 2, 2, C.white); px(ctx, ox + 5, oy - 4 + i, C.ink, 2, 2); px(ctx, ox + 3, oy - 6, HC.shade, 4, 1);
  }, { ox: 16, oy: 18, ol: true });

  // ------------------------------------------------------------------ quarantine: a little bungalow with a plexiglass front
  // 48x66, pivot = bottom centre (feet) at (24, 65). Back = the dim room behind the fighter; front = plexi, frame, roof.
  const HW = 48; const HH = 66; const WALL_T = 19; const FLOOR_Y = 63;
  T.houseBack = A.add('houseBack', HW, HH, (ctx) => {
    ctx.globalAlpha = 0.62; px(ctx, 5, WALL_T, '#232a44', 38, FLOOR_Y - WALL_T); ctx.globalAlpha = 1;
    // back-wall details: a window with a blind and a wall clock, barely visible
    ctx.globalAlpha = 0.5; px(ctx, 9, 26, '#6f86b8', 8, 8); px(ctx, 9, 29, '#232a44', 8, 1); px(ctx, 13, 26, '#232a44', 1, 8); ctx.globalAlpha = 1;
    px(ctx, 5, FLOOR_Y - 2, '#5b5468', 38, 3); px(ctx, 5, FLOOR_Y - 2, '#7d7590', 38, 1);
  }, { ox: 24, oy: 65 });
  T.houseFront = A.anim('houseFront_', 3, HW, HH, (ctx, i) => {
    // plexi pane
    ctx.globalAlpha = 0.2; px(ctx, 6, WALL_T + 2, '#c8ecff', 36, FLOOR_Y - WALL_T - 4); ctx.globalAlpha = 1;
    // glints (sweep across over the frames)
    ctx.globalAlpha = 0.75;
    const gx = [10, 20, 30][i];
    for (let k = 0; k < 12; k += 1) { px(ctx, gx + 8 - k, WALL_T + 5 + k, C.white, 2, 1); if (k < 7) px(ctx, gx + 12 - k, WALL_T + 12 + k, C.white, 1, 1); }
    ctx.globalAlpha = 1;
    // frame: posts, top beam, sill
    px(ctx, 4, WALL_T, '#eef2f6', 2, FLOOR_Y - WALL_T); px(ctx, 42, WALL_T, '#c3ccd6', 2, FLOOR_Y - WALL_T);
    px(ctx, 4, WALL_T, '#eef2f6', 40, 2);
    px(ctx, 3, FLOOR_Y - 1, '#c3ccd6', 42, 3); px(ctx, 3, FLOOR_Y - 1, '#eef2f6', 42, 1);
    // hazard tape across the pane
    for (let x = 6; x < 42; x += 1) { const d = (x + 100) % 6 < 3; px(ctx, x, 46, d ? C.gold : C.ink, 1, 3); }
    px(ctx, 6, 45, C.ink, 36, 1); px(ctx, 6, 49, C.ink, 36, 1);
    // roof: gable with shingles, overhanging the walls; chimney
    px(ctx, 33, 3, '#8a3a2c', 5, 9); px(ctx, 32, 2, '#c9ceda', 7, 2);
    for (let y = 0; y <= 17; y += 1) {
      const half = Math.round(4 + (y / 17) * 20);
      px(ctx, 24 - half, 2 + y, y % 4 === 3 ? '#a8402a' : '#d2613c', half * 2, 1);
      px(ctx, 24 - half, 2 + y, '#f29468', 2, 1);
    }
    px(ctx, 0, 19, '#7c2c20', 48, 2); px(ctx, 0, 19, '#f29468', 48, 1);
    // attic vent
    blob(ctx, 24, 11, 2, 2, '#4a1c18'); px(ctx, 23, 11, '#f29468', 3, 1);
  }, { ox: 24, oy: 65, ol: true });

  // ------------------------------------------------------------------ stun: stars circling the head
  T.star = A.add('star', 9, 9, (ctx) => {
    stamp(ctx, 1, 1, ['...Y...', '..YWY..', 'YYYWYYY', '.YYYYY.', '..YYY..', '.YY.YY.', '.Y...Y.'], { Y: C.gold, W: C.goldLight });
  }, { ol: true });
  T.starBack = A.add('starBack', 7, 7, (ctx) => {
    stamp(ctx, 1, 1, ['..y..', 'yyyyy', '.yyy.', '.y.y.'], { y: C.goldDark });
  }, { ol: true });

  // ------------------------------------------------------------------ slow: a snail riding on the head
  T.snail = A.anim('snail_', 2, 15, 11, (ctx, i) => {
    const B = '#c9dc62'; const Bd = '#8fa83a'; const S1 = '#d98a3e'; const S2 = '#8a4a1c'; const S3 = '#f2b46a';
    // body
    px(ctx, 2 - i, 8, B, 11 + i, 2); px(ctx, 2 - i, 9, Bd, 10 + i, 1);
    px(ctx, 10, 5, B, 3, 3);
    // eye stalks
    px(ctx, 11, 2, B, 1, 3); px(ctx, 13, 3 - i, B, 1, 3 + i); px(ctx, 11, 1, C.ink); px(ctx, 13, 2 - i, C.ink);
    // shell
    blob(ctx, 6, 5, 4, 3, S1); px(ctx, 4, 3, S3, 3, 1);
    px(ctx, 5, 5, S2, 3, 1); px(ctx, 7, 4, S2, 1, 2); px(ctx, 4, 6, S2, 1, 1); px(ctx, 5, 7, S2, 4, 1); px(ctx, 9, 5, S2, 1, 2);
  }, { ox: 7, oy: 10, ol: true });

  // ------------------------------------------------------------------ dmgUp: flame tongues (behind the head) ; dmgDown: droop arrow
  T.flame = A.anim('flame_', 3, 9, 13, (ctx, i) => {
    const R = C.danger; const O = '#ff9a3c'; const Y = C.sun;
    const rows = [
      ['....R....', '...RR....', '...ROR...', '..RROR...', '..ROORR..', '.RROYOR..', '.ROYYOR..', '.ROYYORR.', 'RROYYYOR.', 'ROYYWYOR.', '.ROYYOR..', '..RRRR...'],
      ['.....R...', '....RR...', '...ROR...', '...RORR..', '..RROOR..', '..ROYOR..', '.RROYORR.', '.ROYYYOR.', '.ROYWYOR.', 'RROYYYOR.', '.RROYOR..', '..RRRR...'],
      ['...R.....', '...RR.R..', '..RORRR..', '..ROOR...', '.RROYOR..', '.ROYYOR..', '.ROYYORR.', 'RROYYYOR.', 'ROYYWYOR.', 'ROYYYYOR.', '.RROYOR..', '..RRRR...']
    ][i];
    stamp(ctx, 0, 0, rows, { R, O, Y, W: C.white });
  }, { ox: 4, oy: 12 });
  T.droop = A.add('droop', 9, 10, (ctx) => {
    stamp(ctx, 1, 1, ['..BBB..', '..BLB..', '..BLB..', 'BBBLBBB', '.BLLLB.', '..BLB..', '...B...'], { B: C.guardDark, L: C.guard });
  }, { ol: true });

  // ------------------------------------------------------------------ shield: a curved pane held in front
  T.shield = A.anim('shield_', 3, 12, 40, (ctx, i) => {
    for (let y = 0; y < 38; y += 1) {
      const k = (y - 18.5) / 19;
      const x = Math.round(7 - 5 * (1 - k * k) * 0 + 4 * (1 - k * k)) - 3;
      ctx.globalAlpha = 0.3; px(ctx, x - 3, 1 + y, C.guard, 3, 1); ctx.globalAlpha = 1;
      px(ctx, x, 1 + y, C.guardLight, 1, 1);
      px(ctx, x + 1, 1 + y, C.guard, 1, 1);
      const g = [6, 16, 26][i];
      if (y >= g && y < g + 6) px(ctx, x - 1, 1 + y, C.white, 2, 1);
    }
  }, { ox: 6, oy: 20 });

  // ------------------------------------------------------------------ regen: rising plus signs
  T.plus = [
    A.add('plus0', 7, 7, (ctx) => { px(ctx, 3, 1, '#7dffa0', 1, 5); px(ctx, 1, 3, '#7dffa0', 5, 1); px(ctx, 3, 3, C.white); }, { ol: '#116a34' }),
    A.add('plus1', 5, 5, (ctx) => { px(ctx, 2, 1, '#3fd46e', 1, 3); px(ctx, 1, 2, '#3fd46e', 3, 1); }, { ol: '#116a34' })
  ];

  // ------------------------------------------------------------------ armor: a glow BEHIND the sprite that rims its outline
  // head disc (pivot head centre) and body slab (pivot feet). 2 frames each: steady / flared.
  // (fallback for when GameScene does not hand over the sprite: a gold rim around a generic bobblehead silhouette,
  // only a faint wash inside so it never reads as a blob)
  T.armorHead = A.anim('armorH_', 2, 34, 34, (ctx, i) => {
    ctx.globalAlpha = 0.2; blob(ctx, 17, 17, 14, 14, C.goldLight); ctx.globalAlpha = 1;
    ring(ctx, 17, 17, 15, 15, C.gold, 1, i ? (a) => Math.floor(a * 28) % 2 === 0 : null);
  }, { ox: 17, oy: 17 });
  T.armorBody = A.anim('armorB_', 2, 34, 36, (ctx, i) => {
    for (let y = 0; y < 34; y += 1) {
      const k = y / 33; const hw = Math.round(10 + 3 * k);
      ctx.globalAlpha = 0.2; px(ctx, 17 - hw, 1 + y, C.goldLight, hw * 2, 1); ctx.globalAlpha = 1;
      if (!i || y % 2) { px(ctx, 16 - hw, 1 + y, C.gold, 1, 1); px(ctx, 17 + hw, 1 + y, C.gold, 1, 1); }
    }
    px(ctx, 4, 35, C.gold, 27, 1);
  }, { ox: 17, oy: 35 });

  // ------------------------------------------------------------------ meterFreeze: a frozen debit card over the head
  // 19x17, pivot = bottom centre (15). 2 frames (frost twinkle).
  T.card = A.anim('card_', 2, 21, 18, (ctx, i) => {
    // card
    px(ctx, 2, 2, '#9ccdf8', 17, 11); px(ctx, 2, 2, C.iceLight, 17, 1); px(ctx, 2, 12, C.iceDark, 17, 1);
    px(ctx, 2, 4, '#2c4f86', 17, 2);              // magnetic stripe
    px(ctx, 4, 7, C.gold, 4, 3); px(ctx, 5, 8, C.goldDark, 2, 1); // chip
    px(ctx, 10, 8, C.iceLight, 2, 1); px(ctx, 13, 8, C.iceLight, 2, 1); px(ctx, 16, 8, C.iceLight, 2, 1); // numbers
    px(ctx, 10, 10, '#5f93d8', 6, 1);
    // frost cap + icicles
    px(ctx, 1, 1, C.white, 8, 1); px(ctx, 1, 2, C.white, 3, 1); px(ctx, 13, 1, C.white, 7, 1); px(ctx, 17, 2, C.white, 3, 1);
    px(ctx, 4, 13, C.iceLight, 1, 3); px(ctx, 8, 13, C.iceLight, 1, 2); px(ctx, 12, 13, C.iceLight, 1, 4); px(ctx, 16, 13, C.iceLight, 1, 2);
    px(ctx, 5, 13, C.ice, 1, 1); px(ctx, 13, 13, C.ice, 1, 2);
    if (i === 1) twinkle(ctx, 17, 4, 2, C.white);
    else px(ctx, 17, 4, C.white);
  }, { ox: 10, oy: 17, ol: true });

  // the ice block a freshly stamped fighter stands in (stun + meterFreeze): a debit-card-shaped slab, portrait.
  // 40x58, pivot = bottom centre (20, 57).
  T.iceBlock = A.anim('ice_', 2, 40, 58, (ctx, i) => {
    const w = 40; const h = 58;
    const { c: m, ctx: mc } = makeCanvas(w, h);
    // rounded card silhouette
    px(mc, 4, 1, '#fff', w - 8, h - 2); px(mc, 2, 3, '#fff', w - 4, h - 6); px(mc, 3, 2, '#fff', w - 6, h - 4);
    ctx.globalAlpha = 0.42; ctx.drawImage(m, 0, 0); ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = C.ice; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    // rim
    const rim = (col, x0, y0, x1, y1) => line(ctx, x0, y0, x1, y1, col);
    rim(C.iceLight, 4, 1, w - 5, 1); rim(C.iceLight, 1, 4, 1, h - 5); rim(C.iceDark, 4, h - 2, w - 5, h - 2); rim(C.iceDark, w - 2, 4, w - 2, h - 5);
    px(ctx, 2, 2, C.iceLight, 2, 2); px(ctx, w - 4, 2, C.iceLight, 2, 2); px(ctx, 2, h - 4, C.iceDark, 2, 2); px(ctx, w - 4, h - 4, C.iceDark, 2, 2);
    // card furniture, ghosted: chip, stripe, number dots
    ctx.globalAlpha = 0.7;
    px(ctx, 6, 8, C.gold, 7, 5); px(ctx, 8, 10, C.goldDark, 3, 1);
    for (let k = 0; k < 4; k += 1) px(ctx, 6 + k * 7, h - 12, C.iceLight, 5, 2);
    px(ctx, 6, h - 8, C.iceLight, 14, 1);
    ctx.globalAlpha = 1;
    // glints
    const g = i ? 6 : 0;
    for (let k = 0; k < 14; k += 1) { px(ctx, 30 - k + g, 6 + k, C.white, 2, 1); if (k < 8) px(ctx, 34 - k, 22 + k + g, C.white, 1, 1); }
    // frost teeth along the bottom
    for (let x = 3; x < w - 3; x += 4) px(ctx, x, h - 4 - ((x * 7) % 3), C.white, 2, 2 + ((x * 7) % 3));
  }, { ox: 20, oy: 57 });

  // ------------------------------------------------------------------ gain of function: up arrows (stack gained)
  T.upArrow = A.add('upArrow', 9, 10, (ctx) => {
    stamp(ctx, 1, 1, ['...G...', '..GLG..', '.GLLLG.', 'GGGLGGG', '..GLG..', '..GLG..', '..GGG..'], { G: '#62d43a', L: '#d6ff8a' });
  }, { ol: '#1c5a14' });

  // ------------------------------------------------------------------ counter-stance bubble (rodgers): 44x60, pivot = feet (22, 59)
  T.bubble = A.anim('bubble_', 2, 44, 62, (ctx, i) => {
    const { c: m, ctx: mc } = makeCanvas(44, 62);
    blob(mc, 22, 31, 20, 29, '#fff');
    ctx.globalAlpha = i ? 0.1 : 0.2; ctx.drawImage(m, 0, 0); ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = '#bfe6ff'; ctx.fillRect(0, 0, 44, 62); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (i === 0) { ring(ctx, 22, 31, 20, 29, '#dff3ff', 1); ring(ctx, 22, 31, 21, 30, '#7cc4ff', 1); }
    else ring(ctx, 22, 31, 21, 30, '#dff3ff', 1, (a) => Math.floor(a * 28) % 2 === 0);
    // glints upper-left
    for (let k = 0; k < 7; k += 1) px(ctx, 9 + (i ? 1 : 0) - Math.round(k * 0.4), 14 + k, C.white, k > 1 && k < 5 ? 2 : 1, 1);
    px(ctx, 13, 10, C.white, 2, 1);
    px(ctx, 33, 47, '#dff3ff', 1, 3);
  }, { ox: 22, oy: 60 });

  // ------------------------------------------------------------------ dmgUp: a flexed arm with a spark (beside the head)
  // 13x11, pivot centre. 2 frames: flexed / flexed harder with a glint.
  T.flex = A.anim('flex_', 2, 17, 14, (ctx, i) => {
    const pal = { R: C.dangerDark, O: '#ff6a4a', L: '#ffb49a', W: C.white };
    stamp(ctx, 1, 1, i === 0
      ? ['.RRR..........', 'ROOOR.........', 'ROLOR.........', 'ROOOR.........', '.ROR....RRR...', '.ROR...ROOOR..', '.ROR..ROLLOOR.', '.ROORROLLLOOR.', '.ROOOOOOOOOOR.', '..ROOOOOOOOR..', '...RRRRRRRR...']
      : ['.RRR..........', 'ROOOR...RRR...', 'ROLOR..ROOOR..', 'ROOOR.ROLLOOR.', '.ROR.ROLWLLOOR', '.ROR.ROLLLLOOR', '.ROR.ROOOOOOOR', '.ROORROOOOOOOR', '.ROOOOOOOOOOR.', '..ROOOOOOOOR..', '...RRRRRRRR...'], pal);
    if (i === 1) { px(ctx, 15, 0, C.goldLight); px(ctx, 14, 1, C.goldLight); px(ctx, 16, 1, C.goldLight); px(ctx, 15, 2, C.goldLight); }
  }, { ol: true });

  // ------------------------------------------------------------------ hedged: a grey thought-cloud over the head
  // 23x19, pivot = bottom centre (the trailing bubbles point down at the head). 2 frames: '?' and '*'.
  T.hedge = A.anim('hedge_', 2, 23, 19, (ctx, i) => {
    const Cl = '#e6ecf3'; const Sh = '#b4c1d1'; const In = '#55637a';
    blob(ctx, 7, 7, 4, 3, Cl); blob(ctx, 12, 5, 4, 4, Cl); blob(ctx, 16, 7, 4, 3, Cl); blob(ctx, 11, 9, 8, 3, Cl);
    px(ctx, 5, 11, Sh, 13, 1); px(ctx, 4, 10, Sh, 2, 1); px(ctx, 17, 10, Sh, 3, 1);
    px(ctx, 10, 2, C.white, 3, 1); px(ctx, 5, 5, C.white, 2, 1);
    if (i === 0) stamp(ctx, 10, 5, ['###', '..#', '.#.', '...', '.#.'], { '#': In });
    else stamp(ctx, 9, 5, ['#.#.#', '.###.', '#####', '.###.', '#.#.#'].map((r) => r), { '#': In });
    blob(ctx, 10, 15, 1, 1, Cl); px(ctx, 9, 17, Cl, 1, 1);
  }, { ox: 11, oy: 18, ol: '#3a4458' });
  // a tiny hourglass beside it: 3 frames (sand up top, running, all down), 9x11, pivot centre
  T.glass = A.anim('glass_', 3, 9, 11, (ctx, i) => {
    const Wd = C.goldDark; const G = '#dbe8ff'; const Sd = C.sand;
    px(ctx, 1, 1, Wd, 7, 1); px(ctx, 1, 9, Wd, 7, 1);
    stamp(ctx, 2, 2, ['GGGGG', '.GGG.', '..G..', '.GGG.', 'GGGGG', '.....', '.....'].slice(0, 7), { G });
    px(ctx, 2, 2, G, 5, 1); px(ctx, 3, 3, G, 3, 1); px(ctx, 4, 4, G, 1, 1); px(ctx, 3, 5, G, 3, 1); px(ctx, 2, 6, G, 5, 1); px(ctx, 2, 7, G, 5, 1); px(ctx, 2, 8, G, 5, 1);
    if (i === 0) { px(ctx, 2, 2, Sd, 5, 1); px(ctx, 3, 3, Sd, 3, 1); px(ctx, 2, 8, Sd, 5, 1); }
    else if (i === 1) { px(ctx, 3, 3, Sd, 3, 1); px(ctx, 4, 4, Sd, 1, 2); px(ctx, 3, 7, Sd, 3, 1); px(ctx, 2, 8, Sd, 5, 1); }
    else { px(ctx, 4, 4, Sd, 1, 1); px(ctx, 3, 6, Sd, 3, 1); px(ctx, 2, 7, Sd, 5, 2); }
  }, { ol: true });

  // ------------------------------------------------------------------ certain: a gold "100%" badge, polished
  // 23x13, pivot = bottom centre. 2 frames: plain / a shine sweeping across.
  T.cert = A.anim('cert_', 2, 23, 13, (ctx, i) => {
    px(ctx, 2, 1, C.gold, 19, 9); px(ctx, 1, 2, C.gold, 21, 7);
    px(ctx, 2, 1, C.goldLight, 19, 1); px(ctx, 1, 2, C.goldLight, 1, 3);
    px(ctx, 2, 9, C.goldDark, 19, 1); px(ctx, 21, 5, C.goldDark, 1, 4);
    pixelText(ctx, '100%', 4, 3, C.ink);
    if (i === 1) { px(ctx, 15, 1, C.white, 2, 1); px(ctx, 14, 2, C.white, 2, 1); px(ctx, 16, 7, C.white, 1, 1); }
    // ribbon tails
    px(ctx, 6, 10, C.danger, 2, 2); px(ctx, 15, 10, C.danger, 2, 2); px(ctx, 6, 11, C.dangerDark, 1, 1); px(ctx, 16, 11, C.dangerDark, 1, 1);
  }, { ox: 11, oy: 12, ol: true });

  // the badge when certainty faceplants (a blocked or whiffed charge): dulled, cracked, falling off. 23x13.
  T.certCrack = A.add('certCrack', 23, 13, (ctx) => {
    px(ctx, 2, 1, '#cdb56e', 19, 9); px(ctx, 1, 2, '#cdb56e', 21, 7); px(ctx, 2, 9, '#8a7440', 19, 1);
    pixelText(ctx, '100%', 4, 3, '#5a4c3c');
    line(ctx, 12, 0, 10, 3, C.ink); line(ctx, 10, 3, 13, 6, C.ink); line(ctx, 13, 6, 11, 10, C.ink);
    px(ctx, 6, 10, '#8a5050', 2, 2); px(ctx, 15, 10, '#8a5050', 2, 2);
  }, { ox: 11, oy: 12, ol: true });

  return T;
}

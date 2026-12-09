// Character select overlay (spec 007, client-contracts.md "src/ui/Select.js").
//
//   const select = new Select(scene, { onChoose(type, confirm) });
//   select.open({ faction, current, mode: 'join' | 'respawn', ms });   // may be called again while open
//   select.update(now, msLeft); select.nav(dx, dy); select.confirm(); select.close(); select.isOpen
//
// Shown on join and again on every respawn (about 3 s), so it is built for speed: one highlight that IS the pick
// (every move calls onChoose(type, false)), Enter / attack / a second tap confirms (onChoose(type, true)), and the
// highlighted fighter is confirmed when the countdown reaches zero. Sound and network belong to the caller.
//
// Layout (960x540): header strip, roster panel on the left (heroes 2x5, runners below), preview + text panel on
// the right. Everything stops at y = 330 so the street below stays visible (dimmed, never blacked out) and the
// touch controls in the bottom corners stay free. The chrome is pixel art on a 2 px grid: portraits (32x32) are
// shown at 2x and the previewed fighter at 4x, so every art pixel is a whole number of screen pixels.
import { buildPortrait, buildSheet, FW, FH, AX, AY, COLS, FRAMES, FI } from '../art/sprites.js';
import { makeCanvas, pixelText, pixelTextWidth } from '../art/pixel.js';
import { SATIRE, TYPE_INFO } from '../content/satire.js';
import { HEROES, RUNNERS, LEAD } from '../shared/roster.js';
import { ERRANDS } from '../shared/tuning.js';

const VW = 960;
const VH = 540;
const U = 2;           // one chrome pixel = 2 screen px
const DEPTH = 2100;    // contract: overlays at 2100+
const FONT = '"Courier New", Courier, monospace';
const INK = '#14101c';
const PAPER = '#f4e9c9';
const TEXT = '#fff6dc';
const GOLD = '#ffd23f';
const DANGER = '#ff4d5a';
const MUTED = '#b3a9cc';
const TEAM = {
  fauci: { main: '#2ec4c6', dark: '#156e7a', light: '#a8f0ea' },
  rogan: { main: '#f0842c', dark: '#9c4a12', light: '#ffc27a' }
};

// Numbers the role lines quote come from the tuning, so the screen never lies after a balance pass.
const half = (v) => String(Math.round(v * 2) / 2);
const ERRAND_X = ERRANDS && ERRANDS.CHANNEL_MS ? half(ERRANDS.CHANNEL_MS.hero / ERRANDS.CHANNEL_MS.runner) : '2.5';
const PROMOTE_N = ERRANDS && ERRANDS.RUNNER_METER ? Math.ceil(100 / ERRANDS.RUNNER_METER) : 3;

// Chrome strings. Character text comes from TYPE_INFO; a SATIRE.select block (if the writers add one) overrides these.
const STR = {
  choose: 'CHOOSE YOUR FIGHTER',
  heroes: 'HEROES',
  heroesLine: 'FIGHTERS · EACH HAS A UNIQUE SPECIAL MOVE',
  runners: 'RUNNERS',
  runnersLine: `FAST BUT FRAGILE · ERRANDS ${ERRAND_X}X FASTER\nONLY THEY RIDE THE BANDWAGON · ${PROMOTE_N} ERRANDS = HERO`,
  hero: 'HERO',
  runner: 'RUNNER',
  heroRole: 'A FIGHTER WITH A UNIQUE SPECIAL MOVE.',
  runnerRole: `FAST BUT FRAGILE. ERRANDS ${ERRAND_X}X FASTER. ONLY RUNNERS CAN RIDE THE BANDWAGON.`,
  special: 'SPECIAL:',
  tip: 'TIP:',
  keys: 'ARROWS / WASD: BROWSE · ENTER / J: FIGHT',
  touchKeys: 'TAP A FACE · TAP IT AGAIN TO FIGHT',
  go: 'ENTER: FIGHT!',
  touchGo: 'TAP AGAIN: FIGHT!',
  deploy: 'DEPLOY',
  respawn: 'RESPAWN',
  you: 'YOU',
  ...(SATIRE.select || {})
};

// ---- layout (screen px)
const HDR = { x: 12, y: 6, w: 936, h: 28 };
const PL = { x: 12, y: 40, w: 388, h: 290 };    // roster panel
const PR = { x: 408, y: 40, w: 540, h: 290 };   // preview + text panel
const PER_ROW = 5;
const CELL = 68;                                 // tile size: 2 px border + the 64 px portrait
const PITCH = 74;                                // tile + gap = the touch target (>= 56)
const GRID_X = 24;
const HERO_Y = 70;
const RUN_Y = 256;
const PV = { x: 500, y: 298, scale: 4 };         // feet of the previewed fighter
const COL = { x: 664, w: 272, y: 86, bottom: 306 }; // text column
const BAR = { y: 313, h: 10 };

// ---- preview animation: idle, the light chain, idle, the win pose (about 8 fps)
const IDLE = ['idle0', 'idle1', 'idle2', 'idle3'];
const FRAME_MS = (f) => (f.startsWith('idle') ? 140 : f.startsWith('win') ? 240 : f === 'lr' ? 160 : f.endsWith('w') ? 100 : 140);
function sequence(role) {
  // runners only chain two hits in the game, so their preview stops there too
  const chain = role === 'runner' ? ['l1w', 'l1s', 'l2w', 'l2s', 'lr'] : ['l1w', 'l1s', 'l2w', 'l2s', 'l3w', 'l3s', 'lr'];
  const names = [...IDLE, ...chain, ...IDLE, 'win0', 'win1', 'win0', 'win1'].filter((f) => FI[f] !== undefined);
  const ends = [];
  let total = 0;
  for (const f of names) { total += FRAME_MS(f); ends.push(total); }
  return { frames: names.map((f) => FI[f]), ends, total };
}

// ---- colour helpers
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => { const A = rgb(a); const B = rgb(b); return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
const rgba = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
const num = (h) => parseInt(h.slice(1), 16);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const up = (s) => String(s == null ? '' : s).toUpperCase();
const palette = (fac) => {
  const t = TEAM[fac];
  return { ...t, deep: mix(t.dark, INK, 0.5), dusk: mix(t.dark, INK, 0.72), glow: mix(t.light, '#ffffff', 0.55) };
};

// ---- pixel helpers (all in chrome pixels)
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
// Paint the pixels of a rect whose density (0..1) beats the ordered-dither threshold.
function dither(ctx, x0, y0, w, h, color, density) {
  ctx.fillStyle = color;
  for (let y = y0; y < y0 + h; y += 1) for (let x = x0; x < x0 + w; x += 1) if (density(x, y) > bayer(x, y)) ctx.fillRect(x, y, 1, 1);
}
// A rectangle with its corners cut by c px: filled, or as a 1 px outline.
function cutFill(ctx, x, y, w, h, c, color) {
  ctx.fillStyle = color;
  for (let j = 0; j < h; j += 1) { const k = Math.max(0, c - j, c - (h - 1 - j)); ctx.fillRect(x + k, y + j, w - 2 * k, 1); }
}
function cutRing(ctx, x, y, w, h, c, color) {
  ctx.fillStyle = color;
  for (let j = 0; j < h; j += 1) {
    const k = Math.max(0, c - j, c - (h - 1 - j));
    if (j === 0 || j === h - 1) ctx.fillRect(x + k, y + j, w - 2 * k, 1);
    else { ctx.fillRect(x + k, y + j, 1, 1); ctx.fillRect(x + w - 1 - k, y + j, 1, 1); }
  }
}
function ellipse(ctx, cx, cy, rx, ry, color, rowOk) {
  ctx.fillStyle = color;
  for (let y = -ry; y <= ry; y += 1) {
    if (rowOk && !rowOk(y)) continue;
    const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.5) * (ry + 0.5)))));
    ctx.fillRect(cx - span, cy + y, span * 2 + 1, 1);
  }
}
function texture(scene, key, w, h, draw) {
  if (!scene.textures.exists(key)) {
    const { c, ctx } = makeCanvas(w, h);
    draw(ctx, w, h);
    scene.textures.addCanvas(key, c);
  }
  return key;
}

// ---- chrome textures (built once per scene, per team)
// The street stays visible: darkest behind the panels, lightest over the fight at the bottom.
const dimTexture = (scene) => texture(scene, 'sel_dim', 1, VH / U, (ctx, w, h) => {
  const edge = Math.round((PL.y + PL.h) / U);
  for (let y = 0; y < h; y += 1) {
    const a = y <= edge ? 0.66 - 0.06 * (y / edge) : 0.6 - 0.34 * Math.pow((y - edge) / (h - 1 - edge), 0.7);
    ctx.fillStyle = `rgba(14,10,22,${a.toFixed(3)})`;
    ctx.fillRect(0, y, 1, 1);
  }
});

function panelBase(ctx, w, h, C) {
  cutFill(ctx, 0, 0, w, h, 3, rgba(INK, 0.9));
  dither(ctx, 2, 2, w - 4, 40, rgba(C.dusk, 0.95), (x, y) => 0.75 * (1 - (y - 2) / 40)); // team wash from the top
}
function panelFrame(ctx, w, h, C) {
  cutRing(ctx, 0, 0, w, h, 3, INK);
  cutRing(ctx, 1, 1, w - 2, h - 2, 2, C.main);
  cutRing(ctx, 2, 2, w - 4, h - 4, 1, C.deep);
  // lit top edge
  ctx.fillStyle = C.light;
  ctx.fillRect(4, 1, Math.round(w * 0.3), 1);
  dither(ctx, 4 + Math.round(w * 0.3), 1, Math.round(w * 0.2), 1, C.light, (x) => 1 - (x - 4 - w * 0.3) / (w * 0.2));
}
const rosterPanel = (scene, fac, C) => texture(scene, `sel_pl_${fac}`, PL.w / U, PL.h / U, (ctx, w, h) => {
  panelBase(ctx, w, h, C);
  // dashed divider above the runner row
  const y = Math.round((RUN_Y - 37 - PL.y) / U);
  ctx.fillStyle = C.deep;
  for (let x = 6; x < w - 6; x += 6) ctx.fillRect(x, y, 4, 1);
  panelFrame(ctx, w, h, C);
});
const previewPanel = (scene, fac, C) => texture(scene, `sel_pr_${fac}`, PR.w / U, PR.h / U, (ctx, w, h) => {
  panelBase(ctx, w, h, C);
  // name banner: a team-coloured plate fading out to the right, with a hard underline
  dither(ctx, 3, 3, w - 6, 18, C.deep, (x) => 1.2 - (x / w) * 1.5);
  dither(ctx, 3, 3, w - 6, 18, mix(C.dark, INK, 0.2), (x, y) => 0.9 - (x / w) * 2.2 - (y - 3) / 40);
  ctx.fillStyle = C.main;
  ctx.fillRect(3, 21, Math.round(w * 0.42), 1);
  dither(ctx, 3 + Math.round(w * 0.42), 21, Math.round(w * 0.3), 1, C.main, (x) => 1 - (x - 3 - w * 0.42) / (w * 0.3));
  ctx.fillStyle = INK;
  ctx.fillRect(3, 22, w - 6, 1);
  panelFrame(ctx, w, h, C);
});
const headerStrip = (scene, fac, C) => texture(scene, `sel_hd_${fac}`, HDR.w / U, HDR.h / U, (ctx, w, h) => {
  cutFill(ctx, 0, 0, w, h, 2, rgba(INK, 0.92));
  // slanted team stripes at both ends, dissolving toward the middle
  const stripe = (x, y, lean) => (((x + lean * y) >> 2) & 1 ? C.main : C.dark);
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < 30; x += 1) {
      if (1.6 - x / 18 <= bayer(x, y)) continue;
      ctx.fillStyle = stripe(x, y, 1); ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = stripe(x, y, -1); ctx.fillRect(w - 1 - x, y, 1, 1);
    }
  }
  cutRing(ctx, 0, 0, w, h, 2, INK);
  ctx.fillStyle = C.main;
  ctx.fillRect(2, h - 2, w - 4, 1);
  ctx.fillStyle = C.deep;
  ctx.fillRect(2, 1, w - 4, 1);
});
// Portrait tile: off (in the roster), on (highlighted). Runner tiles are slate so the two sections read apart.
const tileTexture = (scene, fac, C, kind, on) => texture(scene, `sel_tile_${fac}_${kind}_${on ? 1 : 0}`, CELL / U, CELL / U, (ctx, w, h) => {
  const top = on ? mix(C.main, C.light, 0.45) : kind === 'runner' ? '#453c63' : mix(C.dark, INK, 0.12);
  const bot = on ? mix(C.dark, C.main, 0.25) : kind === 'runner' ? '#241d36' : mix(C.dark, INK, 0.7);
  ctx.fillStyle = bot;
  ctx.fillRect(1, 1, w - 2, h - 2);
  dither(ctx, 1, 1, w - 2, h - 2, top, (x, y) => 1.1 - (y - 1) / (h * 0.7));
  ctx.fillStyle = on ? C.glow : mix(top, '#ffffff', 0.22);
  ctx.fillRect(1, 1, w - 2, 1);                       // lit top edge
  ctx.fillStyle = on ? C.dark : mix(bot, INK, 0.5);
  ctx.fillRect(1, h - 2, w - 2, 1);                   // shaded bottom edge
  cutRing(ctx, 0, 0, w, h, 1, INK);
});
// The cursor: a bright frame with heavy corners and a YOU flag; two phases (tight / flared) make it breathe.
const CUR = 44;
const cursorTexture = (scene, fac, C, phase) => texture(scene, `sel_cur_${fac}_${phase}`, CUR, CUR, (ctx) => {
  const o = phase ? 2 : 3;                            // inset of the bright frame's outer edge
  const bright = phase ? '#ffffff' : C.glow;
  for (let i = o - 1; i < 5; i += 1) cutRing(ctx, i, i, CUR - 2 * i, CUR - 2 * i, i === o - 1 ? 2 : 0, INK);
  cutRing(ctx, o, o, CUR - 2 * o, CUR - 2 * o, 1, bright);
  cutRing(ctx, o + 1, o + 1, CUR - 2 * o - 2, CUR - 2 * o - 2, 0, phase ? C.glow : C.main);
  // heavy corners
  const L = 9;
  ctx.fillStyle = bright;
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const x0 = sx ? CUR - o - L : o;
    const y0 = sy ? CUR - o - L : o;
    ctx.fillRect(x0 + (sx ? 0 : 1), sy ? CUR - o - 2 : o, L - 1, 2);
    ctx.fillRect(sx ? CUR - o - 2 : o, y0 + (sy ? 0 : 1), 2, L - 1);
  }
  // YOU flag on the top-left corner
  const tw = pixelTextWidth(STR.you) + 4;
  ctx.fillStyle = INK;
  ctx.fillRect(o - 1, o - 1, tw + 2, 10);
  ctx.fillStyle = bright;
  ctx.fillRect(o, o, tw, 8);
  pixelText(ctx, STR.you, o + 2, o + 2, INK);
});
// Gold dog-ear: the fighter you had when the screen opened.
const markTexture = (scene) => texture(scene, 'sel_mark', 12, 12, (ctx) => {
  for (let y = 0; y < 12; y += 1) for (let x = 0; x < 12; x += 1) {
    if (x - y < 0) continue;
    ctx.fillStyle = x - y === 0 ? INK : x - y === 1 ? '#fff3b0' : GOLD;
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.fillStyle = INK;                                 // tick
  for (const [x, y] of [[6, 2], [7, 3], [8, 2], [9, 1], [7, 4], [8, 3], [9, 2], [10, 1]]) ctx.fillRect(x, y, 1, 1);
});
// Campaign-poster sunburst behind the fighter: 8 phases side by side, played as a slow rotation.
const BURST = 100;
const BURST_N = 8;
const burstTexture = (scene, fac, C) => {
  const key = `sel_burst_${fac}`;
  if (scene.textures.exists(key)) return key;
  const { c, ctx } = makeCanvas(BURST * BURST_N, BURST);
  const img = ctx.createImageData(BURST * BURST_N, BURST);
  const d = img.data;
  const tones = [mix(C.dark, INK, 0.34), mix(C.dark, INK, 0.6), mix(C.dark, C.main, 0.3), mix(C.dark, INK, 0.3)].map(rgb);
  const R = 48;
  for (let p = 0; p < BURST_N; p += 1) {
    for (let y = 0; y < BURST; y += 1) {
      for (let x = 0; x < BURST; x += 1) {
        const dx = x - 49.5; const dy = y - 49.5; const r = Math.hypot(dx, dy);
        if (r > R || (R - r) / 12 < bayer(x, y)) continue;                      // dithered rim
        const ray = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * 24 + p / 4) & 1;
        const core = (27 - r) / 12 > bayer(x + 2, y + 1) ? 2 : 0;               // brighter heart
        const t = tones[core + ray];
        const i = (y * BURST * BURST_N + p * BURST + x) * 4;
        d[i] = t[0]; d[i + 1] = t[1]; d[i + 2] = t[2]; d[i + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = scene.textures.addCanvas(key, c);
  for (let p = 0; p < BURST_N; p += 1) tex.add(p, 0, p * BURST, 0, BURST, BURST);
  return key;
};
// The small ground ring the fighter stands on.
const RING = { w: 78, h: 20 };
const ringTexture = (scene, fac, C) => texture(scene, `sel_ring_${fac}`, RING.w, RING.h, (ctx) => {
  const cx = 38; const cy = 9;
  ellipse(ctx, cx, cy + 1, 38, 9, rgba(INK, 0.55));                  // soft drop
  ellipse(ctx, cx, cy, 37, 8, INK);
  ellipse(ctx, cx, cy, 36, 7, C.main);
  ellipse(ctx, cx, cy, 36, 7, C.light, (y) => y >= 3);                // front edge catches the light
  ellipse(ctx, cx, cy, 32, 5, C.deep);
  dither(ctx, cx - 26, cy - 3, 53, 7, C.dark, (x, y) => 0.7 - Math.hypot((x - cx) / 26, (y - cy) / 3.5) * 0.7);
  ellipse(ctx, cx, cy + 1, 13, 2, rgba(INK, 0.7));                    // contact shadow
});
const sparkTexture = (scene) => texture(scene, 'sel_spark', 3, 3, (ctx) => {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1, 0, 1, 3);
  ctx.fillRect(0, 1, 3, 1);
});

const textStyle = (size, color, extra = {}) => ({ fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: INK, strokeThickness: 3, ...extra });
const plateStyle = (size, bg) => ({ fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color: INK, backgroundColor: bg, padding: { x: 5, y: 2 } });

let tipCursor = Math.floor(Math.random() * 97);

export default class Select {
  constructor(scene, { onChoose, touch } = {}) {
    this.scene = scene;
    this.onChoose = typeof onChoose === 'function' ? onChoose : () => {};
    this.touch = touch !== undefined ? Boolean(touch)
      : scene.isTouch !== undefined ? Boolean(scene.isTouch)
        : typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    this.isOpen = false;
    this.faction = null;
    this.mode = 'join';
    this.objs = [];       // every display object of the built team
    this.fades = [];      // the ones that take part in the fade-in
    this.zones = [];
    this.cells = [];
    this.rows = [];
    this.sheets = {};     // type -> sheet texture key (built lazily, kept)
    this.hi = -1;
    this.now = 0;
    this.webgl = Boolean(scene.sys && scene.sys.game && scene.sys.game.renderer && scene.sys.game.renderer.type === 2);
    if (scene.events) scene.events.once('shutdown', () => this.destroy());
  }

  // ------------------------------------------------------------------ public API
  open({ faction, current, mode = 'join', ms } = {}) {
    const fac = TEAM[faction] ? faction : 'fauci';
    if (this.faction !== fac || !this.objs.length) this.build(fac);
    this.mode = mode === 'respawn' ? 'respawn' : 'join';
    this.total = Number.isFinite(ms) && ms > 0 ? ms : 0;
    this.msLeft = this.total;
    this.armed = this.total > 0;
    this.fired = false;
    this.isOpen = true;
    this.now = this.scene.time ? this.scene.time.now : 0;
    this.t0 = this.now;
    this.fade = -1;
    this.secs = null;
    this.blink = -1;
    this.low = null;
    for (const o of this.objs) o.setVisible(true);
    for (const c of this.cells) c.tile.setTexture(c.keys[0]);
    for (const z of this.zones) z.setInteractive({ useHandCursor: true });
    const types = this.cells.map((c) => c.type);
    this.current = types.includes(current) ? current : types.includes(LEAD[fac]) ? LEAD[fac] : types[0];
    const i = types.indexOf(this.current);
    this.mark.setPosition(this.cells[i].x + CELL - 2 - 24, this.cells[i].y + 2);
    this.prefCol = this.cells[i].col;
    this.hi = -1;
    this.highlight(i, false, true);
    this.setHeader();
    this.cdLabel.setText(this.mode === 'respawn' ? STR.respawn : STR.deploy);
    this.cdX = this.cdLabel.x + this.cdLabel.width + 8;
    this.paint(this.now);
  }

  update(now, msLeft) {
    if (!this.isOpen) return;
    this.now = now;
    if (Number.isFinite(msLeft)) {
      this.msLeft = Math.max(0, msLeft);
      if (this.msLeft > this.total) this.total = this.msLeft;
      if (this.msLeft > 0) this.armed = true;
      else if (this.armed && !this.fired) {            // time is up: the highlighted fighter goes in
        this.fired = true;
        this.confirm();
        if (!this.isOpen) return;
      }
    }
    this.paint(now);
  }

  // Arrows / WASD: left-right wraps inside a row, up-down cycles hero row 1 -> hero row 2 -> runners -> hero row 1,
  // remembering the column you came from across the shorter runner row.
  nav(dx, dy) {
    if (!this.isOpen || this.hi < 0) return;
    const c = this.cells[this.hi];
    let row = c.row;
    let col = c.col;
    if (dx) {
      const n = this.rows[row].length;
      col = (col + Math.sign(dx) + n) % n;
      this.prefCol = col;
    }
    if (dy) {
      row = (row + Math.sign(dy) + this.rows.length) % this.rows.length;
      col = Math.min(this.prefCol, this.rows[row].length - 1);
    }
    this.highlight(this.rows[row][col], true);
  }

  confirm() {
    if (!this.isOpen || this.hi < 0) return;
    this.onChoose(this.cells[this.hi].type, true);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    for (const z of this.zones) z.disableInteractive();
    for (const o of this.objs) o.setVisible(false);
    if (this.bar) this.bar.clear();
    const m = this.scene.input && this.scene.input.manager;
    if (m && m.canvas) m.canvas.style.cursor = m.defaultCursor || '';
  }

  destroy() {
    this.isOpen = false;
    for (const o of this.objs) o.destroy();
    this.objs = []; this.fades = []; this.zones = []; this.cells = []; this.rows = [];
    this.faction = null;
  }

  // ------------------------------------------------------------------ building
  build(fac) {
    this.destroy();
    this.faction = fac;
    const s = this.scene;
    const C = this.C = palette(fac);
    const keep = (o, depth, fades = true) => {
      o.setScrollFactor(0).setDepth(DEPTH + depth);
      this.objs.push(o);
      if (fades) this.fades.push(o);
      return o;
    };
    const img = (x, y, key, depth, frame) => keep(s.add.image(x, y, key, frame).setOrigin(0).setScale(U), depth);
    const txt = (x, y, str, depth, style) => keep(s.add.text(x, y, str, style), depth);

    // backdrop and chrome
    img(0, 0, dimTexture(s), 0).setScale(VW, U);
    img(HDR.x, HDR.y, headerStrip(s, fac, C), 1);
    img(PL.x, PL.y, rosterPanel(s, fac, C), 1);
    img(PR.x, PR.y, previewPanel(s, fac, C), 1);
    this.hdA = txt(0, HDR.y + 5, '', 8, textStyle(16, TEXT));
    this.hdB = txt(0, HDR.y + 5, '', 8, textStyle(16, C.main));

    // section labels
    const hl = txt(GRID_X, HERO_Y - 22, STR.heroes, 8, plateStyle(12, C.main));
    txt(hl.x + hl.width + 8, HERO_Y - 21, STR.heroesLine, 8, textStyle(10, TEXT));
    const rl = txt(GRID_X, RUN_Y - 27, STR.runners, 8, plateStyle(12, PAPER));
    txt(rl.x + rl.width + 8, RUN_Y - 33, STR.runnersLine, 8, textStyle(10, TEXT, { lineSpacing: -1 }));

    // the roster: heroes in rows of five, then the runners
    const heroes = HEROES[fac] || [];
    const lists = [];
    for (let i = 0; i < heroes.length; i += PER_ROW) lists.push({ kind: 'hero', types: heroes.slice(i, i + PER_ROW) });
    lists.push({ kind: 'runner', types: (RUNNERS[fac] || []).slice(0, PER_ROW) });
    const tile = { hero: [tileTexture(s, fac, C, 'hero', false), tileTexture(s, fac, C, 'hero', true)], runner: [tileTexture(s, fac, C, 'runner', false), tileTexture(s, fac, C, 'runner', true)] };
    lists.forEach((list, row) => {
      const y = list.kind === 'runner' ? RUN_Y : HERO_Y + row * PITCH;
      this.rows.push([]);
      list.types.forEach((type, col) => {
        const x = GRID_X + col * PITCH;
        const index = this.cells.length;
        const cell = { type, kind: list.kind, row, col, x, y, keys: tile[list.kind] };
        cell.tile = img(x, y, cell.keys[0], 3);
        cell.face = img(x + 2, y + 2, this.faceFor(type), 4);
        cell.zone = keep(s.add.zone(x - 3, y - 3, PITCH, PITCH).setOrigin(0), 12, false);
        cell.zone.on('pointerdown', () => { if (this.hi === index) this.confirm(); else this.highlight(index, true); });
        cell.zone.on('pointerover', (pointer) => { if (!pointer.wasTouch) this.highlight(index, true); }); // mouse: hover previews, click confirms
        this.zones.push(cell.zone);
        this.cells.push(cell);
        this.rows[row].push(index);
      });
    });
    this.mark = img(0, 0, markTexture(s), 5);
    this.curKeys = [cursorTexture(s, fac, C, 0), cursorTexture(s, fac, C, 1)];
    this.cursor = img(0, 0, this.curKeys[0], 7);

    // preview stage
    this.burst = img(PV.x + 4 - BURST, PV.y - 86 - BURST, burstTexture(s, fac, C), 2, 0);
    this.ring = img(PV.x + 4 - RING.w, PV.y - 18, ringTexture(s, fac, C), 3);
    this.fighter = keep(s.add.image(PV.x, PV.y, '__DEFAULT').setOrigin(AX / FW, AY / FH).setScale(PV.scale), 4, false);
    this.sparks = [];
    for (let i = 0; i < 7; i += 1) {
      const sp = keep(s.add.image(0, 0, sparkTexture(s)).setScale(U).setTint(num(i % 3 ? C.light : '#ffffff')), 5, false);
      this.sparks.push({ o: sp, x: ((i * 53) % 150) - 75, period: 1900 + ((i * 331) % 900), off: i * 577, sway: 3 + (i % 3) * 2 });
    }

    // who they are
    this.name = txt(PR.x + 12, PR.y + 6, '', 8, textStyle(28, this.webgl ? '#ffffff' : C.light, { strokeThickness: 6, shadow: { offsetX: 0, offsetY: 3, color: INK, blur: 0, stroke: true, fill: true }, padding: { x: 1, y: 3 } }));
    if (this.webgl) this.name.setTint(num(C.glow), num(C.glow), num(C.main), num(C.main));
    this.tag = txt(COL.x, COL.y, '', 8, plateStyle(12, GOLD));
    this.title = txt(COL.x, COL.y, '', 8, textStyle(12, GOLD));
    this.blurb = txt(COL.x, 0, '', 8, textStyle(12, TEXT, { wordWrap: { width: COL.w }, lineSpacing: 1 }));
    this.specLabel = txt(COL.x, 0, STR.special, 8, textStyle(13, C.light));
    this.spec = txt(COL.x, 0, '', 8, textStyle(13, GOLD));
    this.how = txt(COL.x, 0, '', 8, textStyle(12, PAPER, { wordWrap: { width: COL.w }, lineSpacing: 1 }));
    this.role = txt(COL.x, 0, '', 8, textStyle(10, MUTED, { wordWrap: { width: COL.w } }));
    this.cta = txt(COL.x + COL.w, COL.bottom, this.touch ? STR.touchGo : STR.go, 8, plateStyle(12, GOLD)).setOrigin(1, 1);

    // countdown
    this.cdLabel = txt(PR.x + 12, BAR.y - 3, STR.deploy, 8, textStyle(11, TEXT));
    this.cdSecs = txt(PR.x + PR.w - 12, BAR.y - 4, '', 8, textStyle(13, TEXT)).setOrigin(1, 0);
    this.bar = keep(s.add.graphics(), 6);
    this.hint = txt((PL.x + PR.x + PR.w) / 2 - 32, PL.y + PL.h + 3, '', 8, textStyle(10, TEXT)).setOrigin(0.5, 0);

    // tapping the right-hand panel confirms too (a big target for thumbs)
    const go = keep(s.add.zone(PR.x, PR.y, PR.w, PR.h).setOrigin(0), 11, false);
    go.on('pointerdown', () => this.confirm());
    this.zones.push(go);
    for (const o of this.objs) o.setVisible(false);
  }

  faceFor(type) {
    const s = this.scene;
    if (s.textures.exists(`face_${type}`)) return `face_${type}`;            // GameScene's copy
    const key = `sel_face_${type}`;
    if (!s.textures.exists(key)) s.textures.addCanvas(key, buildPortrait(type));
    return key;
  }

  // A full sheet costs 30-80 ms to draw, so one is only built for a fighter that is actually previewed, and kept.
  // GameScene builds the same sheets for the fight ('ch_<type>', frames by index): use its copy when there is one.
  sheetReady(type) {
    return Boolean(this.sheets[type]) || this.sharedSheet(type) !== null;
  }

  sharedSheet(type) {
    const t = this.scene.textures;
    const key = `ch_${type}`;
    return t.exists(key) && t.get(key).has(FI.idle0) && t.get(key).has(FRAMES.length - 1) ? key : null;
  }

  sheetFor(type) {
    if (this.sheets[type]) return this.sheets[type];
    const s = this.scene;
    let key = this.sharedSheet(type);
    if (!key && typeof s.ensureSheet === 'function') {
      try { s.ensureSheet(type); } catch { /* fall back to a private copy */ }
      key = this.sharedSheet(type);
    }
    if (!key) {
      key = `sel_ch_${type}`;
      if (!s.textures.exists(key)) {
        const tex = s.textures.addCanvas(key, buildSheet(type).canvas);
        for (let i = 0; i < FRAMES.length; i += 1) tex.add(i, 0, (i % COLS) * FW, Math.floor(i / COLS) * FH, FW, FH);
      }
    }
    this.sheets[type] = key;
    return key;
  }

  // ------------------------------------------------------------------ state changes
  highlight(index, fromUser, now = false) {
    if (index === this.hi || !this.cells[index]) return;
    const old = this.cells[this.hi];
    if (old) old.tile.setTexture(old.keys[0]);
    this.hi = index;
    const c = this.cells[index];
    c.tile.setTexture(c.keys[1]);
    for (const k of this.cells) k.face.setTint(k === c ? 0xffffff : 0xc9c4dc);
    this.cursor.setPosition(c.x - (CUR * U - CELL) / 2, c.y - (CUR * U - CELL) / 2);
    this.popAt = this.now;
    this.showInfo(c.type);
    // preview: at once when the sheet exists, otherwise after the cursor has rested a moment (no hitch per step)
    this.seq = sequence(c.kind);
    this.pvType = c.type;
    this.pvKey = null;
    if (now || this.sheetReady(c.type)) this.showFighter();
    else { this.fighter.setVisible(false); this.pvAt = this.now + 70; }
    if (fromUser) this.onChoose(c.type, false);
  }

  showFighter() {
    this.pvKey = this.sheetFor(this.pvType);
    this.pvT0 = this.now;
    this.fighter.setTexture(this.pvKey, this.seq.frames[0]).setVisible(this.isOpen);
  }

  showInfo(type) {
    const info = TYPE_INFO[type] || {};
    const runner = info.role === 'runner';
    const fit = (t, size, min, width) => { let z = size; t.setFontSize(z); while (z > min && t.width > width) { z -= 1; t.setFontSize(z); } };
    this.name.setText(up(info.name || type));
    fit(this.name, 28, 16, PR.w - 24);
    const tag = runner ? STR.runner : STR.hero;
    this.tag.setText(tag).setBackgroundColor(runner ? PAPER : GOLD);
    const title = up(info.title);
    this.title.setText(title === up(tag) ? '' : title);
    fit(this.title, 12, 9, COL.w - this.tag.width - 8);
    this.blurb.setText(up(info.blurb));
    this.spec.setText(up(info.special));
    fit(this.spec, 13, 9, COL.w - this.specLabel.width - 7);
    this.how.setText(up(info.how));
    this.role.setText(runner ? STR.runnerRole : STR.heroRole);
    // flow the column; if the copy runs long, step the body text down a size, then drop the role line
    const limit = COL.bottom - this.cta.height - 6;
    for (const size of [12, 11, 10]) {
      this.blurb.setFontSize(size);
      this.how.setFontSize(size);
      this.role.setVisible(this.isOpen);
      if (this.flow() <= limit) return;
      this.role.setVisible(false);
      if (this.flow() <= limit) return;
    }
  }

  flow() {
    let y = COL.y;
    this.tag.setPosition(COL.x, y);
    this.title.setPosition(COL.x + this.tag.width + 8, y + (this.tag.height - this.title.height) / 2 + 1);
    y += this.tag.height + 7;
    if (this.blurb.text) { this.blurb.setPosition(COL.x, y); y += this.blurb.height + 5; }
    this.specLabel.setPosition(COL.x, y);
    this.spec.setPosition(COL.x + this.specLabel.width + 7, y + (this.specLabel.height - this.spec.height) / 2);
    y += this.specLabel.height;
    if (this.how.text) { this.how.setPosition(COL.x, y); y += this.how.height + 6; }
    if (this.role.visible) { this.role.setPosition(COL.x, y + 1); y += this.role.height + 1; }
    return y;
  }

  setHeader() {
    const C = this.C;
    const mid = HDR.y + HDR.h / 2;
    if (this.mode === 'respawn') {
      const r = SATIRE.respawn || {};
      const tips = Array.isArray(r.tips) ? r.tips.filter(Boolean) : [];
      tipCursor += 1;
      this.tipAt = this.now;
      this.hdA.setText(up(r.title || 'KO')).setColor(DANGER).setFontSize(16);
      const tip = tips.length ? `${STR.tip} ${up(tips[tipCursor % tips.length])}` : up(r.pick);
      this.hdB.setText(tip).setColor(TEXT).setFontSize(11);
      const x0 = HDR.x + 72;
      const room = 792 - x0 - this.hdA.width - 16;      // the MUTE / PICK chips sit over the far right on phones
      for (let z = 11; z > 8 && this.hdB.width > room; z -= 1) this.hdB.setFontSize(z - 1);
      this.hdA.setPosition(x0, mid - this.hdA.height / 2);
      this.hdB.setPosition(x0 + this.hdA.width + 16, mid - this.hdB.height / 2);
      this.hint.setText(`${up(r.pick)}${r.pick ? ' · ' : ''}${this.touch ? STR.touchKeys : STR.keys}`);
    } else {
      const team = (SATIRE.factions && SATIRE.factions[this.faction] && SATIRE.factions[this.faction].name) || `TEAM ${this.faction}`;
      this.hdA.setText(`${STR.choose} —`).setColor(TEXT).setFontSize(16);
      this.hdB.setText(up(team)).setColor(C.main).setFontSize(16);
      const w = this.hdA.width + 8 + this.hdB.width;
      this.hdA.setPosition(Math.round(VW / 2 - w / 2), mid - this.hdA.height / 2);
      this.hdB.setPosition(this.hdA.x + this.hdA.width + 8, mid - this.hdB.height / 2);
      this.hint.setText(this.touch ? STR.touchKeys : STR.keys);
    }
  }

  // ------------------------------------------------------------------ per-frame painting
  paint(now) {
    const C = this.C;
    // quick fade-in (the screen has to be usable at once, so it is short and input is live throughout)
    const fade = clamp((now - this.t0) / 110, 0, 1);
    if (fade !== this.fade) { this.fade = fade; for (const o of this.fades) o.setAlpha(fade); }

    // countdown
    const g = this.bar;
    g.clear();
    const has = this.total > 0;
    this.cdLabel.setVisible(has);
    this.cdSecs.setVisible(has);
    if (has) {
      const x = this.cdX;
      const w = Math.floor((PR.x + PR.w - 12 - 44 - x) / 2) * 2;
      const frac = clamp(this.msLeft / this.total, 0, 1);
      const low = this.msLeft < 1300;
      const col = low ? (Math.floor(now / 110) & 1 ? DANGER : '#ffb3a8') : this.mode === 'join' && this.msLeft < 4000 ? GOLD : C.main;
      const fw = Math.round((w * frac) / 2) * 2;
      g.fillStyle(num(INK), 1).fillRect(x - 2, BAR.y - 2, w + 4, BAR.h + 4);
      g.fillStyle(num(C.dusk), 1).fillRect(x, BAR.y, w, BAR.h);
      g.fillStyle(num(col), 1).fillRect(x, BAR.y, fw, BAR.h);
      g.fillStyle(num(mix(col, '#ffffff', 0.5)), 1).fillRect(x, BAR.y, fw, 2);
      g.fillStyle(num(mix(col, INK, 0.35)), 1).fillRect(x, BAR.y + BAR.h - 2, fw, 2);
      g.fillStyle(num(INK), 1);
      for (let t = 1000; t < this.total - 1; t += 1000) g.fillRect(x + Math.round((w * t) / this.total / 2) * 2 - 1, BAR.y, 2, BAR.h); // one notch per second
      const secs = this.msLeft >= 9950 ? String(Math.ceil(this.msLeft / 1000)) : (this.msLeft / 1000).toFixed(1);
      if (secs !== this.secs) { this.secs = secs; this.cdSecs.setText(secs); }
      if (low !== this.low) { this.low = low; this.cdSecs.setColor(low ? DANGER : TEXT); }
    }

    // cursor: flares for a beat when it lands, then breathes
    const phase = now - this.popAt < 80 ? 1 : Math.floor((now - this.popAt) / 260) & 1;
    this.cursor.setTexture(this.curKeys[phase]);
    const blink = Math.floor(now / 420) & 1;
    if (blink !== this.blink) { this.blink = blink; this.cta.setBackgroundColor(blink ? '#fff3b0' : GOLD); }

    // preview
    this.burst.setFrame(Math.floor(now / 130) % BURST_N);
    if (!this.pvKey && now >= this.pvAt) this.showFighter();
    if (this.pvKey) {
      const seq = this.seq;
      const t = (now - this.pvT0) % seq.total;
      let i = 0;
      while (i < seq.ends.length - 1 && t >= seq.ends[i]) i += 1;
      this.fighter.setFrame(seq.frames[i]);
      const drop = Math.round((1 - clamp((now - this.pvT0) / 90, 0, 1)) * 3) * PV.scale; // lands in three art-pixel steps
      this.fighter.setPosition(PV.x, PV.y - drop).setAlpha(fade);
      if (now - this.pvT0 < 70 && fade === 1) this.ring.setTintFill(num(C.glow)); else this.ring.clearTint();
    }
    for (const sp of this.sparks) {
      const u = ((now + sp.off) % sp.period) / sp.period;
      const a = u < 0.15 ? u / 0.15 : u > 0.6 ? (1 - u) / 0.4 : 1;
      sp.o.setPosition(Math.round((PV.x + 4 + sp.x + Math.sin(u * 6.283 + sp.off) * sp.sway) / 2) * 2, Math.round((PV.y - 6 - u * 170) / 2) * 2).setAlpha(a * 0.9 * fade);
    }

    // respawn tips rotate if the screen stays up
    if (this.mode === 'respawn' && now - this.tipAt > 4500) this.setHeader();
  }
}

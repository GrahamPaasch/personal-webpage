// Props preview: plain 2D canvas, no Phaser. See props.html for the query params.
// Not part of the production build (vite only bundles index.html).
import { buildProp, buildWagon, buildGoal } from '../src/art/props.js';
import { pixelText, pixelTextWidth } from '../src/art/pixel.js';

const q = new URLSearchParams(window.location.search);
const int = (k, d) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Math.round(Number(q.get(k))) : d);
const only = (q.get('only') || '').split(',').filter(Boolean);
const single = only.length === 1 && /^(fauci|rogan)[0-3]$|^wagon$|^goal$/.test(only[0]) && q.has('zoom') ? only[0] : null;
const Z = Math.max(1, int('zoom', 3));
const DUSK = q.get('bg') === 'dusk';
const BG = DUSK
  ? { walk: '#4b4a68', joint: '#3f3e5a', curbTop: '#6a6a8c', curb: '#34334c', road: '#272638', lane: '#3a3950', ink: '#c9c4e6' }
  : { walk: '#b0a493', joint: '#9c907f', curbTop: '#c9bfae', curb: '#7d7468', road: '#3a3a44', lane: '#4a4a56', ink: '#4a4038' };
const SHOW_RIDER = q.get('rider') !== '0';
const LABELS = q.get('labels') !== '0';
const FREEZE = q.has('frame') ? int('frame', 0) : null;

// the character sheet is another author's module: the page still works when it is mid-edit
const sprites = await import('../src/art/sprites.js').catch((e) => { console.warn(`sprites.js not loadable: ${e.message}`); return null; });
const sheets = {};
// riders are RUNNERS (only they ride the bandwagon); while a runner is not registered in chars/index.js yet, its spec is
// rendered straight through the rig. Override with rf=<key> / rr=<key>.
const RIDER = { fauci: q.get('rf') || 'f_checker', rogan: q.get('rr') || 'r_carnivore' };
const rig = await import('../src/art/rig.js').catch(() => null);
const RUNNER_SPECS = {
  f_checker: () => import('../src/art/chars/f_checker.js'), f_enforcer: () => import('../src/art/chars/f_enforcer.js'),
  f_reviewer: () => import('../src/art/chars/f_reviewer.js'), f_dashboard: () => import('../src/art/chars/f_dashboard.js'),
  r_substack: () => import('../src/art/chars/r_substack.js'), r_carnivore: () => import('../src/art/chars/r_carnivore.js'),
  r_plunger: () => import('../src/art/chars/r_plunger.js'), r_promo: () => import('../src/art/chars/r_promo.js')
};
const runnerSpec = {};
for (const key of new Set(Object.values(RIDER))) {
  if (RUNNER_SPECS[key]) runnerSpec[key] = await RUNNER_SPECS[key]().then((m) => m.default).catch((e) => { console.warn(`${key}: ${e.message}`); return null; });
}
const sheetOf = (key) => {
  if (!sprites) return null;
  if (!(key in sheets)) {
    try {
      sheets[key] = !sprites.hasArt(key) && runnerSpec[key] && rig ? rig.toCanvas(rig.renderSheet(runnerSpec[key])) : sprites.buildSheet(key).canvas;
    } catch (e) { console.warn(`buildSheet(${key}) failed: ${e.message}`); sheets[key] = null; }
  }
  return sheets[key];
};

const FACTIONS = ['fauci', 'rogan'];
const props = {};
for (const f of FACTIONS) for (let k = 0; k < 4; k += 1) props[`${f}${k}`] = buildProp(f, k);
const wagon = buildWagon();
const goals = { fauci: buildGoal('fauci'), rogan: buildGoal('rogan') };
const ROWS = wagon.rows || wagon.variants;
const benchOf = (v) => (wagon.benches && wagon.benches[v]) || wagon.bench;
window.__props = { props, wagon, goals };

// ---- drawing in art px ------------------------------------------------------------------------------------------
function street(ctx, y0, h, walkH, w) {
  ctx.fillStyle = BG.walk; ctx.fillRect(0, y0, w, walkH);
  ctx.fillStyle = BG.joint;
  for (let x = 14; x < w; x += 40) ctx.fillRect(x, y0, 1, walkH - 3);
  ctx.fillRect(0, y0 + walkH - 12, w, 1);
  ctx.fillStyle = BG.curbTop; ctx.fillRect(0, y0 + walkH - 3, w, 1);
  ctx.fillStyle = BG.curb; ctx.fillRect(0, y0 + walkH - 2, w, 2);
  ctx.fillStyle = BG.road; ctx.fillRect(0, y0 + walkH, w, h - walkH);
  if (h - walkH > 30) { ctx.fillStyle = BG.lane; for (let x = 6; x < w; x += 36) ctx.fillRect(x, y0 + walkH + Math.round((h - walkH) * 0.72), 16, 1); }
}
const caption = (ctx, text, x, y) => { if (LABELS) pixelText(ctx, text, x, y, BG.ink); };
function fighter(ctx, key, frame, x, feetY, flip = false) {
  const sheet = sheetOf(key);
  if (!sheet) { ctx.fillStyle = '#d8343f'; ctx.fillRect(x - 6, feetY - 50, 12, 50); return; }
  const { FW, FH, AX, AY, COLS, FI } = sprites;
  const i = FI[frame] ?? 0;
  ctx.save();
  if (flip) { ctx.translate(x * 2, 0); ctx.scale(-1, 1); }
  ctx.drawImage(sheet, (i % COLS) * FW, Math.floor(i / COLS) * FH, FW, FH, x - AX, feetY - AY, FW, FH);
  ctx.restore();
}
const drawProp = (ctx, p, state, x, feetY) => ctx.drawImage(p[state], x - p.ax, feetY - p.ay);
// like GameScene: the sheet faces right and a Rogan rider rolls it LEFT, so that row is shown mirrored about the anchor
// (ax is the frame's centre column). raw=1 shows the sheet as stored instead.
const RAW = q.get('raw') === '1';
function drawWagon(ctx, variant, col, x, feetY, t, riderOn = SHOW_RIDER) {
  const row = ROWS[variant];
  const flip = variant === 'rogan' && wagon.flipX && !RAW;
  ctx.save();
  if (flip) { ctx.translate(x * 2, 0); ctx.scale(-1, 1); }
  ctx.drawImage(wagon.sheet, col * wagon.fw, row * wagon.fh, wagon.fw, wagon.fh, x - wagon.ax, feetY - wagon.ay, wagon.fw, wagon.fh);
  ctx.restore();
  if (riderOn && variant !== 'neutral') {
    const b = benchOf(variant);
    const dx = wagon.benches ? b[0] : (flip ? -b[0] : b[0]);
    fighter(ctx, RIDER[variant] || variant, Math.floor(t / 260) % 2 ? 'ride1' : 'ride0', x + dx, feetY + b[1], variant === 'rogan');
  }
}
const wagonCol = (seq, t, ms) => (FREEZE !== null ? Math.min(FREEZE, Math.round(wagon.sheet.width / wagon.fw) - 1) : seq[Math.floor(t / ms) % seq.length]);

// ---- bands ------------------------------------------------------------------------------------------------------
const W = 320;
const bands = [];
for (const f of FACTIONS) {
  for (const state of ['ready', 'used']) {
    bands.push({
      id: f, h: 76,
      draw(ctx, y0) {
        street(ctx, y0, 76, 64, W);
        caption(ctx, `${f} props: ${state}`, 3, y0 + 3);
        fighter(ctx, 'fauci', 'idle0', 26, y0 + 60);
        for (let k = 0; k < 4; k += 1) drawProp(ctx, props[`${f}${k}`], state, 84 + k * 60, y0 + 57);
      }
    });
  }
}
for (const mode of ['idle', 'roll']) {
  bands.push({
    id: 'wagon', h: 104,
    draw(ctx, y0, t) {
      street(ctx, y0, 104, 22, W);
      caption(ctx, `the bandwagon: ${mode} (neutral, fauci, rogan)`, 3, y0 + 3);
      ['neutral', 'fauci', 'rogan'].forEach((v, i) => {
        const col = wagonCol(wagon.frames[mode], t, mode === 'roll' ? 110 : 420);
        drawWagon(ctx, v, col, 58 + i * 103, y0 + 92, t);
      });
      if (mode === 'idle') fighter(ctx, 'fauci', 'idle0', 22, y0 + 100);
    }
  });
}
bands.push({
  id: 'goal', h: 100,
  draw(ctx, y0) {
    street(ctx, y0, 100, 88, W);
    caption(ctx, 'goal arches: fauci hq, rogan hq', 3, y0 + 3);
    ctx.drawImage(goals.fauci.canvas, 84 - goals.fauci.ax, y0 + 82 - goals.fauci.ay);
    ctx.drawImage(goals.rogan.canvas, 236 - goals.rogan.ax, y0 + 82 - goals.rogan.ay);
    fighter(ctx, 'fauci', 'idle0', 30, y0 + 84);
    fighter(ctx, 'fauci', 'idle0', 84, y0 + 86);
    fighter(ctx, 'rogan', 'idle0', 236, y0 + 86, true);
  }
});

// ---- close-up of one object -------------------------------------------------------------------------------------
function closeUp() {
  const id = single;
  if (id === 'wagon') {
    const rows = q.has('row') ? [['neutral', 'fauci', 'rogan'][int('row', 0)]] : ['neutral', 'fauci', 'rogan'];
    const cols = q.get('sheet') === '1' ? Math.round(wagon.sheet.width / wagon.fw) : 1;
    const w = (cols > 1 ? cols : rows.length) * (wagon.fw + 6) + 6;
    const h = (cols > 1 ? rows.length : 1) * (wagon.fh + 22);
    return {
      w, h,
      draw(ctx, t) {
        const mode = q.get('anim') === 'idle' ? 'idle' : 'roll';
        if (cols > 1) {
          rows.forEach((v, r) => {
            street(ctx, r * (wagon.fh + 22), wagon.fh + 22, 14, w);
            for (let c = 0; c < cols; c += 1) drawWagon(ctx, v, c, 6 + c * (wagon.fw + 6) + wagon.ax, r * (wagon.fh + 22) + 12 + wagon.ay, 0);
          });
        } else {
          street(ctx, 0, h, 14, w);
          rows.forEach((v, i) => drawWagon(ctx, v, wagonCol(wagon.frames[mode], t, mode === 'roll' ? 110 : 420), 6 + i * (wagon.fw + 6) + wagon.ax, 12 + wagon.ay, t));
        }
      }
    };
  }
  if (id === 'goal') {
    const g = goals.fauci.canvas;
    return {
      w: g.width * 2 + 30, h: g.height + 16,
      draw(ctx) {
        street(ctx, 0, g.height + 16, g.height + 8, g.width * 2 + 30);
        ctx.drawImage(goals.fauci.canvas, 8, 4); ctx.drawImage(goals.rogan.canvas, g.width + 22, 4);
        if (q.get('who') === '1') { fighter(ctx, 'fauci', 'idle0', 8 + goals.fauci.ax, 6 + goals.fauci.ay); fighter(ctx, 'rogan', 'idle0', g.width + 22 + goals.rogan.ax, 6 + goals.rogan.ay, true); }
      }
    };
  }
  const p = props[id];
  return {
    w: p.w * 2 + 18, h: p.h + 14,
    draw(ctx) {
      street(ctx, 0, p.h + 14, p.ay + 9, p.w * 2 + 18);
      ctx.drawImage(p.ready, 6, 5); ctx.drawImage(p.used, p.w + 12, 5);
    }
  };
}

// ---- contact sheet (final=1): every wagon frame as the game shows it, the three states ridden, both arches --------
function finalSheet() {
  const fw = wagon.fw; const fh = wagon.fh; const cols = Math.round(wagon.sheet.width / fw);
  const w = cols * (fw + 4) + 4; const band = fh + 16; const sceneH = 104;
  const names = { neutral: 'neutral: parked, band idle (frames.idle)', fauci: 'fauci runner riding: rolls right (frames.roll)', rogan: 'rogan runner riding: rolls left (row shown mirrored, as GameScene does)' };
  return {
    w, h: band * 3 + sceneH,
    draw(ctx, t) {
      ['neutral', 'fauci', 'rogan'].forEach((v, r) => {
        const y0 = r * band;
        street(ctx, y0, band, 13, w);
        caption(ctx, `${names[v]}  cols 0-${cols - 1}`, 3, y0 + 3);
        for (let c = 0; c < cols; c += 1) drawWagon(ctx, v, c, 4 + c * (fw + 4) + wagon.ax, y0 + 12 + wagon.ay, 0, false);
      });
      const y0 = band * 3;
      street(ctx, y0, sceneH, 22, w);
      caption(ctx, 'in the street with riders (runners) + the finish arches, fauci for scale', 3, y0 + 3);
      const feet = y0 + 96;
      const col = (seq) => seq[Math.floor(t / 110) % seq.length];
      drawWagon(ctx, 'neutral', wagon.frames.idle[Math.floor(t / 420) % wagon.frames.idle.length], 62, feet, t, false);
      fighter(ctx, 'fauci', 'idle0', 128, feet + 2, true);
      drawWagon(ctx, 'fauci', col(wagon.frames.roll), 196, feet, t, true);
      drawWagon(ctx, 'rogan', col(wagon.frames.roll), 322, feet, t, true);
      ctx.drawImage(goals.fauci.canvas, 436 - goals.fauci.ax, feet - 6 - goals.fauci.ay);
      ctx.drawImage(goals.rogan.canvas, 520 - goals.rogan.ax, feet - 6 - goals.rogan.ay);
      fighter(ctx, 'fauci', 'idle0', 436, feet - 4);
      fighter(ctx, 'rogan', 'idle0', 520, feet - 4, true);
    }
  };
}

// ---- page -------------------------------------------------------------------------------------------------------
const view = document.getElementById('view');
let scene;
if (q.get('final') === '1') {
  const f = finalSheet();
  scene = { w: f.w, h: f.h, draw: (ctx, t) => f.draw(ctx, t) };
} else if (single) {
  const c = closeUp();
  scene = { w: c.w, h: c.h, draw: (ctx, t) => c.draw(ctx, t) };
} else {
  const shown = bands.filter((b) => !only.length || only.includes(b.id));
  scene = {
    w: W, h: shown.reduce((s, b) => s + b.h, 0),
    draw(ctx, t) { let y = 0; for (const b of shown) { b.draw(ctx, y, t); y += b.h; } }
  };
}
const art = document.createElement('canvas');
art.width = scene.w; art.height = scene.h;
const actx = art.getContext('2d');
view.width = scene.w * Z; view.height = scene.h * Z;
view.style.width = `${view.width}px`; view.style.height = `${view.height}px`;
const vctx = view.getContext('2d');
function frame(t) {
  actx.clearRect(0, 0, art.width, art.height);
  scene.draw(actx, t);
  vctx.imageSmoothingEnabled = false;
  vctx.clearRect(0, 0, view.width, view.height);
  vctx.drawImage(art, 0, 0, view.width, view.height);
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);
void pixelTextWidth;

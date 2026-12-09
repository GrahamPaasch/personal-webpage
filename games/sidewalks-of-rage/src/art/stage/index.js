// The street. One entry point for the game:
//
//   const stage = createStage(scene, { quality: 'high' | 'low' });
//   stage.update(time, delta, camera, { curve: 0..100, wagonX: worldPx });   // every frame
//   stage.setQuality('low');   stage.destroy();
//
// Depth contract: background layers -100..-1, ground decals 0..1, foreground + atmosphere
// 1700..1799. Fighters (depth = their y, 360..528) and the HUD (2000+) belong to the game.
// Parallax is done with Phaser scroll factors (exact, no one-frame lag); update() only moves
// what drifts or animates. Art bible: specs/007-v3-curve-heroes-skill/stage-bible.md
import Phaser from 'phaser';
import * as P from './palette.js';
import * as L from './lighting.js';
import * as K from './kit.js';
import * as LAYOUT from './layout.js';
import { makeText } from './text.js';
import { paintSkyBank, mountSky } from './sky.js';
import { paintFar, paintMid, paintRear } from './city.js';
import { paintNearWest } from './nearWest.js';
import { paintNearEast } from './nearEast.js';
import { paintGround, paintFore } from './ground.js';
import { createLife } from './life.js';

const { PX, VIEW_H, LAYERS, SEAM, ART_W, WORLD_W, BUDGET, layerW, toLayerX, tOf } = LAYOUT;
const KEY = 'stg:';
const ADD = Phaser.BlendModes.ADD;
const BANKS = new WeakMap(); // painted canvases, one set per Phaser.Game (survives scene restarts)

// ------------------------------------------------------------------------------------ painting
// The `env` a painter receives. See the bible ("Painter contract") for the long form.
function makeEnv(layerId, W, H, out, pkg, text) {
  const spec = LAYERS[layerId];
  const overlay = () => { const { c, ctx } = K.makeCanvas(W, H); return { canvas: c, ctx }; };
  return {
    layer: layerId, pkg, W, H, f: spec.f,
    P, L, K, T: text, layout: LAYOUT,
    rng: K.rng,
    t: (x) => tOf(x, spec.f), // west -> east position (0..1) of a pixel column of THIS canvas
    lx: (worldX) => toLayerX(worldX, spec.f), // where to paint so it lines up with a world art x
    // Additive overlay for steady light. Created on first use.
    get glow() { if (!out.glow) out.glow = overlay(); return out.glow.ctx; },
    // Additive overlay whose alpha is animated as ONE object by a FLICKER pattern (+ optional GATE).
    flick(kind = 'neon', seed = 0, gate = null) {
      const id = `${kind}:${seed}:${typeof gate === 'string' ? gate : ''}`;
      let g = out.flicks.find((fl) => fl.id === id);
      if (!g) { g = { id, kind, seed, gate, pkg, ...overlay() }; out.flicks.push(g); }
      return g.ctx;
    },
    // Animated sprite (see life.js for the descriptor).
    sprite(desc) { out.sprites.push({ ...desc, pkg }); },
    // Runs after the automatic aerial-haze pass: for things that must stay crisp (lit windows, signs).
    post(fn) { out.posts.push(fn); }
  };
}

function paintLayer(layerId, painters, text) {
  const spec = LAYERS[layerId];
  const W = layerW(spec.f); const H = VIEW_H;
  const { c, ctx } = K.makeCanvas(W, H);
  const out = { id: layerId, W, H, base: c, glow: null, flicks: [], sprites: [], posts: [] };
  for (const { pkg, fn, clip } of painters) {
    ctx.save();
    if (clip) { ctx.beginPath(); ctx.rect(clip[0], 0, clip[1] - clip[0], H); ctx.clip(); }
    fn(ctx, makeEnv(layerId, W, H, out, pkg, text));
    ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  if (spec.haze) L.aerial(ctx, W, H, (x) => P.horizonAt(tOf(x, spec.f)), spec.haze, { amountTop: spec.hazeTop, yTop: 30, yBase: 108 });
  for (const fn of out.posts) fn(ctx);
  // crop the animated overlays to their content: less memory, less overdraw
  out.flicks = out.flicks.map((fl) => {
    const box = K.contentBox(fl.canvas);
    return box ? { ...fl, canvas: K.cropCanvas(fl.canvas, box), x: box.x, y: box.y, ctx: null } : null;
  }).filter(Boolean);
  if (out.glow) { const box = K.contentBox(out.glow.canvas); out.glow = box ? { canvas: K.cropCanvas(out.glow.canvas, box), x: box.x, y: box.y } : null; }
  return out;
}

function paintBank(text) {
  const t0 = performance.now();
  const times = {};
  const timed = (name, fn) => { const a = performance.now(); const r = fn(); times[name] = Math.round(performance.now() - a); return r; };
  const bank = {
    sky: timed('sky', () => paintSkyBank(text)),
    layers: {
      far: timed('far', () => paintLayer('far', [{ pkg: 'city', fn: paintFar }], text)),
      mid: timed('mid', () => paintLayer('mid', [{ pkg: 'city', fn: paintMid }], text)),
      rear: timed('rear', () => paintLayer('rear', [{ pkg: 'city', fn: paintRear }], text)),
      near: timed('near', () => paintLayer('near', [
        { pkg: 'nearWest', fn: paintNearWest, clip: [0, SEAM] },
        { pkg: 'nearEast', fn: paintNearEast, clip: [SEAM, ART_W] }
      ], text)),
      ground: timed('ground', () => paintLayer('ground', [{ pkg: 'ground', fn: paintGround }], text)),
      fore: timed('fore', () => paintLayer('fore', [{ pkg: 'ground', fn: paintFore }], text))
    }
  };
  bank.genMs = Math.round(performance.now() - t0);
  bank.times = times;
  return bank;
}

// ------------------------------------------------------------------------------------ mounting
function mount(scene, bank, quality, only) {
  const high = quality !== 'low';
  const want = (id) => !only || only.includes(id); // debug filter (preview page: ?only=sky,far)
  const objs = []; const lights = L.createLightRig(); const life = createLife(scene);
  const used = { sky: 0, city: 0, nearWest: 0, nearEast: 0, ground: 0 };
  const tex = (key, canvas) => { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas); return key; };
  const place = (key, x, y, f, depth) => {
    const o = scene.add.image(x * PX, y * PX, key).setOrigin(0).setScale(PX).setScrollFactor(f, 0).setDepth(depth);
    objs.push(o); return o;
  };

  const sky = want('sky') ? mountSky(scene, bank.sky, quality) : { animated: 0, update() {}, destroy() {} };
  used.sky = sky.animated;

  for (const id of ['far', 'mid', 'rear', 'near', 'ground', 'fore']) {
    if (!want(id)) continue;
    const spec = LAYERS[id]; const lay = bank.layers[id];
    place(tex(`${KEY}${id}`, lay.base), 0, 0, spec.f, spec.depth);
    // ground light pools are ground decals (depth 0..1); every other overlay rides just above its layer
    const lightDepth = id === 'ground' ? 0 : spec.depth + 0.2;
    if (high && lay.glow) place(tex(`${KEY}${id}:glow`, lay.glow.canvas), lay.glow.x, lay.glow.y, spec.f, lightDepth).setBlendMode(ADD);
    if (high) {
      lay.flicks.forEach((fl, i) => {
        const o = place(tex(`${KEY}${id}:fl:${fl.id}`, fl.canvas), fl.x, fl.y, spec.f, lightDepth + 0.1 + i * 0.01).setBlendMode(ADD);
        lights.add(o, fl.kind, fl.seed, 1, fl.gate);
        used[fl.pkg] += 1;
      });
    }
    lay.sprites.forEach((desc, i) => {
      const depth = id === 'ground' ? 0 : spec.depth;
      if (life.add(desc, { f: spec.f, depth }, `${KEY}${id}:sp:${desc.id || i}`, quality)) used[desc.pkg] += 1;
    });
  }

  const total = Object.values(used).reduce((a, b) => a + b, 0);
  for (const k of Object.keys(used)) {
    if (used[k] > BUDGET[k]) console.warn(`[stage] package "${k}" animates ${used[k]} objects, budget is ${BUDGET[k]}`);
  }
  return {
    sky, lights, life, used, total,
    destroy() { sky.destroy(); life.destroy(); lights.clear(); for (const o of objs) o.destroy(); objs.length = 0; }
  };
}

// ------------------------------------------------------------------------------------ public API
const DEFAULT_STATE = { curve: 50, wagonX: WORLD_W / 2 };

export function createStage(scene, opts = {}) {
  let quality = opts.quality === 'low' ? 'low' : 'high';
  let bank = BANKS.get(scene.game);
  if (!bank) { bank = paintBank(makeText(opts.text)); BANKS.set(scene.game, bank); } // opts.text: raw STAGE_TEXT-shaped override
  const only = Array.isArray(opts.only) && opts.only.length ? opts.only : null;
  let m = mount(scene, bank, quality, only);
  const state = { ...DEFAULT_STATE };

  return {
    WORLD_W,
    // time, delta in ms (as Phaser passes them to Scene.update); cam = the camera that shows the street
    update(time, delta, cam, st) {
      if (st) {
        if (Number.isFinite(st.curve)) state.curve = st.curve;
        if (Number.isFinite(st.wagonX)) state.wagonX = st.wagonX;
      }
      m.sky.update(time, delta, cam, state);
      m.lights.update(time, state);
      m.life.update(time, delta, cam, state);
    },
    setQuality(q) {
      const next = q === 'low' ? 'low' : 'high';
      if (next === quality) return;
      quality = next; m.destroy(); m = mount(scene, bank, quality, only);
    },
    destroy() { m.destroy(); },
    // for the preview page and for tests
    get stats() { return { quality, genMs: bank.genMs, times: bank.times, animated: m.total, byPackage: { ...m.used } }; }
  };
}

export { LAYOUT };

// Animated life runner. Painters never touch Phaser: they hand a plain descriptor to
// `env.sprite({...})` and this module turns it into one display object and animates it.
//
// Descriptor (all positions in ART px of the layer the painter is painting):
//   frames   canvas | canvas[] (same size) | { canvas, fw, fh } horizontal strip      (required)
//   x, y     top-left position                                                         (required)
//   fps      frame rate; 0 / omitted = hold frame 0. seq = optional array of frame indices
//   blend    'normal' (default) | 'add' | 'screen'
//   alpha    base opacity (default 1)
//   flicker  a FLICKER pattern name from lighting.js (+ seed) multiplying the alpha
//   gate     'alarm' | 'calm' | 'tense' | (state) => 0..1 : fades the sprite with the round state
//   path     { x1, speed, wait: [min, max], pingpong, flip } : glide from x to x1 at speed px/s,
//            hide for a random wait (seconds), start again (or turn round if pingpong)
//   bob      { ax, ay, period } : sine offset in px, period in seconds
//   quality  'high' = dropped on quality 'low' (use for additive / decorative sprites)
//   order    0..9 : paint order among the sprites of the same layer (default 5)
//   tick     (s, c) => void : escape hatch, runs every frame after the built-in motion.
//            s = { x, y, frame, alpha, visible, flipX } (art px, mutable),
//            c = { time, dt, state, scroll, t } (ms, s, round state, camera art px, 0..1 west-east)
import Phaser from 'phaser';
import { makeCanvas, hash2 } from './kit.js';
import { FLICKER, GATE } from './lighting.js';
import { PX, TRAVEL } from './layout.js';

const BLEND = { normal: Phaser.BlendModes.NORMAL, add: Phaser.BlendModes.ADD, screen: Phaser.BlendModes.SCREEN };

// Normalise `frames` to a single strip canvas.
function toStrip(frames) {
  if (Array.isArray(frames)) {
    const fw = frames[0].width; const fh = frames[0].height;
    const { c, ctx } = makeCanvas(fw * frames.length, fh);
    frames.forEach((f, i) => ctx.drawImage(f, i * fw, 0));
    return { canvas: c, fw, fh, n: frames.length };
  }
  if (frames && frames.canvas) return { canvas: frames.canvas, fw: frames.fw, fh: frames.fh, n: Math.floor(frames.canvas.width / frames.fw) };
  return { canvas: frames, fw: frames.width, fh: frames.height, n: 1 };
}

export function createLife(scene) {
  const items = [];
  const ctx = { time: 0, dt: 0, state: null, scroll: 0, t: 0 };

  return {
    // desc from a painter, layer = { f, depth }, key = unique texture key
    add(desc, layer, key, quality) {
      if (desc.quality === 'high' && quality === 'low') return null;
      const sheet = toStrip(desc.frames);
      if (!scene.textures.exists(key)) {
        const t = scene.textures.addCanvas(key, sheet.canvas);
        for (let i = 0; i < sheet.n; i += 1) t.add(i, 0, i * sheet.fw, 0, sheet.fw, sheet.fh);
      }
      const obj = scene.add.image(0, 0, key, 0).setOrigin(0).setScale(PX).setScrollFactor(layer.f, 0)
        .setDepth(layer.depth + 0.5 + (desc.order ?? 5) * 0.04).setBlendMode(BLEND[desc.blend] ?? BLEND.normal);
      const it = {
        obj, desc, sheet, n: sheet.n,
        s: { x: desc.x, y: desc.y, frame: 0, alpha: desc.alpha ?? 1, visible: true, flipX: false },
        px: desc.x, dir: 1, wait: desc.path && desc.path.delay ? desc.path.delay : 0, lap: 0,
        flick: desc.flicker ? (FLICKER[desc.flicker] || FLICKER.steady) : null,
        gate: typeof desc.gate === 'string' ? GATE[desc.gate] : desc.gate || null
      };
      items.push(it);
      return obj;
    },
    update(time, delta, cam, state) {
      const dt = Math.min(100, delta) / 1000;
      ctx.time = time; ctx.dt = dt; ctx.state = state; ctx.scroll = cam.scrollX / PX; ctx.t = Math.min(1, Math.max(0, ctx.scroll / TRAVEL));
      for (let i = 0; i < items.length; i += 1) {
        const it = items[i]; const d = it.desc; const s = it.s;
        s.visible = true; s.y = d.y; s.alpha = d.alpha ?? 1;
        if (d.path) {
          const p = d.path;
          if (it.wait > 0) { it.wait -= dt; s.visible = false; } else {
            const target = it.dir > 0 ? p.x1 : d.x;
            const step = p.speed * dt * Math.sign(target - it.px || 1);
            it.px += step;
            if ((step > 0 && it.px >= target) || (step < 0 && it.px <= target)) {
              it.lap += 1;
              const w = p.wait || [0, 0];
              it.wait = w[0] + hash2(it.lap, i, 77) * (w[1] - w[0]);
              if (p.pingpong) { it.px = target; it.dir = -it.dir; } else it.px = d.x;
            }
          }
          s.x = it.px;
          s.flipX = !!(p.flip && it.dir < 0);
        } else s.x = d.x;
        if (d.bob) {
          const ph = (time / 1000 / (d.bob.period || 2)) * Math.PI * 2 + (d.seed || 0);
          s.x += Math.round(Math.sin(ph) * (d.bob.ax || 0)); s.y += Math.round(Math.cos(ph) * (d.bob.ay || 0));
        }
        if (d.fps) {
          const k = Math.floor((time / 1000) * d.fps + (d.seed || 0) * 3);
          s.frame = d.seq ? d.seq[k % d.seq.length] : k % it.n;
        }
        if (it.flick) s.alpha *= it.flick(time, d.seed || 0);
        if (it.gate) s.alpha *= it.gate(state);
        if (d.tick) d.tick(s, ctx);
        const o = it.obj;
        const vis = s.visible && s.alpha > 0.004;
        if (o.visible !== vis) o.setVisible(vis);
        if (!vis) continue;
        o.x = Math.round(s.x * PX); o.y = Math.round(s.y * PX);
        o.alpha = s.alpha;
        if (o.flipX !== s.flipX) o.setFlipX(s.flipX);
        const fr = ((s.frame % it.n) + it.n) % it.n;
        if (o.frame.name !== fr) o.setFrame(fr);
      }
    },
    get count() { return items.length; },
    destroy() { for (const it of items) it.obj.destroy(); items.length = 0; }
  };
}

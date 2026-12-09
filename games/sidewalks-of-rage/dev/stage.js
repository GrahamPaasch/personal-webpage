// Stage preview: boots Phaser with nothing but createStage(). See stage.html for the query params.
// Not part of the production build (vite only bundles index.html).
import Phaser from 'phaser';
import { createStage, LAYOUT } from '../src/art/stage/index.js';
import { makeCanvas, px, blob, trap, outline } from '../src/art/pixel.js';

const q = new URLSearchParams(window.location.search);
const num = (k, d) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Number(q.get(k)) : d);
const opt = {
  x: num('x', 1440), t: num('t', 0), curve: num('curve', 50), wagon: num('wagon', NaN), pan: num('pan', 0),
  quality: q.get('q') === 'low' ? 'low' : 'high',
  only: q.get('only') ? q.get('only').split(',') : null,
  dummies: q.get('dummies') === '1', zones: q.get('zones') === '1', hud: q.get('hud') === '1', clean: q.get('clean') === '1'
};
if (opt.clean) document.body.classList.add('clean');
const info = document.getElementById('info');
const VIEW_W = 960; const VIEW_H = 540; const PX = LAYOUT.PX;

// A fighter-sized stand-in: bobblehead proportions, 50 art px tall, bright fills, #14101c outline.
function dummyTexture(scene, key, coat, trim, skin, hair) {
  if (scene.textures.exists(key)) return key;
  const { c, ctx } = makeCanvas(40, 54);
  const cx = 20;
  px(ctx, cx - 7, 40, '#2a2540', 5, 11); px(ctx, cx + 2, 40, '#2a2540', 5, 11); // legs
  px(ctx, cx - 8, 50, '#f4e9c9', 7, 2); px(ctx, cx + 2, 50, '#f4e9c9', 7, 2); // shoes
  trap(ctx, cx, 24, 8, cx, 41, 7, coat); // torso
  px(ctx, cx - 1, 25, trim, 2, 15);
  px(ctx, cx - 12, 26, coat, 4, 11); px(ctx, cx + 9, 26, coat, 4, 11); px(ctx, cx - 12, 37, skin, 4, 3); px(ctx, cx + 9, 37, skin, 4, 3); // arms
  blob(ctx, cx, 13, 10, 11, skin); // big head
  blob(ctx, cx, 6, 10, 4, hair); px(ctx, cx - 10, 6, hair, 3, 8);
  px(ctx, cx + 2, 12, '#14101c', 2, 3); px(ctx, cx + 7, 12, '#14101c', 2, 3); px(ctx, cx + 3, 19, '#a8403a', 5, 1);
  outline(ctx, 40, 54);
  scene.textures.addCanvas(key, c);
  return key;
}

class Preview extends Phaser.Scene {
  create() {
    this.stage = createStage(this, { quality: opt.quality, only: opt.only });
    this.maxX = this.stage.WORLD_W - VIEW_W;
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.stage.WORLD_W, VIEW_H);
    cam.scrollX = Phaser.Math.Clamp(opt.x, 0, this.maxX);
    this.state = { curve: Phaser.Math.Clamp(opt.curve, 0, 100), wagonX: Number.isFinite(opt.wagon) ? opt.wagon : this.stage.WORLD_W / 2 };
    this.extras = { dummies: [], zones: null, hud: null };
    if (opt.dummies) this.toggleDummies(true);
    if (opt.zones) this.toggleZones(true);
    if (opt.hud) this.toggleHud(true);
    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,Q,D,Z,SHIFT');
    this.input.keyboard.on('keydown-Q', () => { opt.quality = opt.quality === 'low' ? 'high' : 'low'; this.stage.setQuality(opt.quality); });
    this.input.keyboard.on('keydown-D', () => this.toggleDummies(!this.extras.dummies.length));
    this.input.keyboard.on('keydown-Z', () => this.toggleZones(!this.extras.zones));
    this.born = null; this.frames = 0; this.panDir = 1;
    window.__preview = {
      setX: (x) => { cam.scrollX = Phaser.Math.Clamp(x, 0, this.maxX); },
      setCurve: (c) => { this.state.curve = Phaser.Math.Clamp(c, 0, 100); },
      setQuality: (ql) => { opt.quality = ql; this.stage.setQuality(ql); },
      stats: () => ({ ...this.stage.stats, fps: Math.round(this.game.loop.actualFps), objects: this.children.length })
    };
  }

  toggleDummies(on) {
    for (const o of this.extras.dummies) o.destroy();
    this.extras.dummies = [];
    if (!on) return;
    const teal = dummyTexture(this, 'dummy:f', '#2ec4c6', '#fff6dc', '#f0b890', '#d8dde2');
    const orange = dummyTexture(this, 'dummy:r', '#f0842c', '#14101c', '#d99a6c', '#5a3a2a');
    const white = dummyTexture(this, 'dummy:w', '#fff6dc', '#ff4d5a', '#f0b890', '#2a2540');
    const base = this.cameras.main.scrollX;
    // back of the sidewalk -> front of the street, spread across the screen
    [[90, 362, teal, 0], [215, 392, orange, 1], [330, 418, white, 0], [455, 446, teal, 1], [575, 474, orange, 0], [700, 500, teal, 1], [830, 526, orange, 1]].forEach(([dx, y, key, flip]) => {
      const ring = this.add.ellipse(base + dx, y, 66, 16).setStrokeStyle(3, key === orange ? 0xf0842c : 0x2ec4c6, 0.9).setDepth(2);
      const s = this.add.image(base + dx, y + 3, key).setOrigin(0.5, 1).setScale(PX).setFlipX(!!flip).setDepth(y);
      this.extras.dummies.push(ring, s);
    });
  }

  toggleZones(on) {
    if (this.extras.zones) { this.extras.zones.forEach((o) => o.destroy()); this.extras.zones = null; }
    if (!on) return;
    const g = this.add.graphics().setScrollFactor(0).setDepth(2100);
    g.lineStyle(1, 0xff4d5a, 0.9); g.lineBetween(0, LAYOUT.Y.HUD * PX, VIEW_W, LAYOUT.Y.HUD * PX);
    g.lineStyle(1, 0xffd23f, 0.9); g.lineBetween(0, LAYOUT.Y.WALK_TOP * PX, VIEW_W, LAYOUT.Y.WALK_TOP * PX); g.lineBetween(0, LAYOUT.Y.WALK_BOTTOM * PX, VIEW_W, LAYOUT.Y.WALK_BOTTOM * PX);
    g.lineStyle(1, 0x6fe08a, 0.6); g.lineBetween(0, LAYOUT.Y.SIGN_TOP * PX, VIEW_W, LAYOUT.Y.SIGN_TOP * PX); g.lineBetween(0, LAYOUT.Y.SIGN_BOTTOM * PX, VIEW_W, LAYOUT.Y.SIGN_BOTTOM * PX);
    const w = this.add.graphics().setDepth(2100); // slot boundaries live in the world
    const labels = [];
    for (const s of LAYOUT.SLOTS) {
      w.lineStyle(1, s.x === LAYOUT.SEAM ? 0xff4d5a : 0xa8f0ea, 0.8); w.lineBetween(s.x * PX, 70, s.x * PX, LAYOUT.Y.SIDEWALK * PX);
      labels.push(this.add.text(s.x * PX + 3, 70, `${s.id} x${s.x} w${s.w}`, { font: '10px monospace', color: '#a8f0ea', backgroundColor: '#14101c' }).setDepth(2100));
    }
    this.extras.zones = [g, w, ...labels];
  }

  toggleHud(on) {
    if (this.extras.hud) { this.extras.hud.destroy(); this.extras.hud = null; }
    if (!on) return;
    const g = this.add.graphics().setScrollFactor(0).setDepth(2050);
    g.fillStyle(0x14101c, 0.82);
    for (const r of LAYOUT.HUD_RECTS) g.fillRect(r.x, r.y, r.w, r.h);
    g.lineStyle(2, 0xf4e9c9, 0.9);
    for (const r of LAYOUT.HUD_RECTS) g.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    this.extras.hud = g;
  }

  update(time, delta) {
    if (this.born === null) this.born = time;
    const cam = this.cameras.main; const k = this.keys;
    const speed = (k.SHIFT.isDown ? 1400 : 420) * (delta / 1000);
    if (k.LEFT.isDown) cam.scrollX = Math.max(0, cam.scrollX - speed);
    if (k.RIGHT.isDown) cam.scrollX = Math.min(this.maxX, cam.scrollX + speed);
    if (k.UP.isDown) this.state.curve = Math.min(100, this.state.curve + delta * 0.03);
    if (k.DOWN.isDown) this.state.curve = Math.max(0, this.state.curve - delta * 0.03);
    if (opt.pan) {
      cam.scrollX += this.panDir * opt.pan * (delta / 1000);
      if (cam.scrollX >= this.maxX) { cam.scrollX = this.maxX; this.panDir = -1; }
      if (cam.scrollX <= 0) { cam.scrollX = 0; this.panDir = 1; }
    }
    this.stage.update(time, delta, cam, this.state);
    this.frames += 1;
    if (!window.__stageReady && this.frames > 3 && time - this.born >= opt.t * 1000) window.__stageReady = true;
    if (!opt.clean && this.frames % 20 === 0) {
      const s = this.stage.stats;
      info.textContent = `x ${Math.round(cam.scrollX)} / ${this.maxX}   curve ${Math.round(this.state.curve)}   q ${s.quality}   ${Math.round(this.game.loop.actualFps)} fps\n`
        + `painted in ${s.genMs} ms ${JSON.stringify(s.times)}\nanimated objects ${s.animated} / 60 ${JSON.stringify(s.byPackage)}   display objects ${this.children.length}`;
    }
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: VIEW_W,
  height: VIEW_H,
  parent: 'game-container',
  backgroundColor: '#14101c',
  pixelArt: true,
  disableVisibilityChange: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [Preview]
});
window.__game = game;

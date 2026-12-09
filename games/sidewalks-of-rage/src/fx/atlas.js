// One texture for every effect sprite. Painters register small art-resolution canvases; build() shelf-packs them
// into a single canvas texture (one WebGL batch for all effects) and gives every frame a pivot, so a flipped image
// mirrors around its anchor and callers never juggle origins.
import { makeCanvas, outline, C } from './draw.js';

export const ATLAS_KEY = 'fx_atlas';
const PAD = 1;
const WIDTH = 1024;

export class Atlas {
  constructor() { this.items = []; this.fonts = []; }

  // paint(ctx, w, h). opt: ox / oy = pivot in art px (default: centre), ol = outline colour (true = ink).
  add(name, w, h, paint, opt = {}) {
    const { c, ctx } = makeCanvas(w, h);
    paint(ctx, w, h);
    if (opt.ol) outline(ctx, w, h, opt.ol === true ? C.ink : opt.ol);
    if (opt.post) opt.post(ctx, w, h);
    this.items.push({ name, c, w, h, ox: opt.ox ?? Math.floor(w / 2), oy: opt.oy ?? Math.floor(h / 2) });
    return name;
  }

  // n frames named `${name}${i}`; paint(ctx, i, w, h). Returns the list of frame names (a sequence).
  anim(name, n, w, h, paint, opt = {}) {
    const names = [];
    for (let i = 0; i < n; i += 1) names.push(this.add(`${name}${i}`, w, h, (ctx) => paint(ctx, i, w, h), opt));
    return names;
  }

  // A fixed-cell glyph strip that becomes a Phaser bitmap font: chars[i] is painted by paint(ctx, ch, x0).
  // adv = { ch: advance } overrides the default advance (cell width - 1, so neighbouring outlines share a column).
  font(key, chars, cw, ch, paint, adv = {}) {
    const name = `__font_${key}`;
    this.add(name, cw * chars.length, ch, (ctx) => { for (let i = 0; i < chars.length; i += 1) paint(ctx, chars[i], i * cw); }, { ox: 0, oy: 0 });
    this.fonts.push({ key, name, chars, cw, ch, adv });
  }

  build(scene, key = ATLAS_KEY) {
    if (scene.textures.exists(key)) return;
    const items = [...this.items].sort((a, b) => b.h - a.h || b.w - a.w);
    let x = PAD;
    let y = PAD;
    let rowH = 0;
    for (const it of items) {
      if (x + it.w + PAD > WIDTH) { x = PAD; y += rowH + PAD; rowH = 0; }
      it.x = x; it.y = y;
      x += it.w + PAD;
      rowH = Math.max(rowH, it.h);
    }
    const height = y + rowH + PAD;
    const { c, ctx } = makeCanvas(WIDTH, height);
    for (const it of items) ctx.drawImage(it.c, it.x, it.y);
    const tex = scene.textures.addCanvas(key, c);
    for (const it of items) {
      const f = tex.add(it.name, 0, it.x, it.y, it.w, it.h);
      f.customPivot = true;
      f.pivotX = it.ox / it.w;
      f.pivotY = it.oy / it.h;
    }
    for (const fn of this.fonts) {
      const it = this.items.find((q) => q.name === fn.name);
      const chars = {};
      for (let i = 0; i < fn.chars.length; i += 1) {
        const gx = it.x + i * fn.cw;
        chars[fn.chars.charCodeAt(i)] = {
          x: gx, y: it.y, width: fn.cw, height: fn.ch, centerX: Math.floor(fn.cw / 2), centerY: Math.floor(fn.ch / 2),
          xOffset: 0, yOffset: 0, xAdvance: fn.adv[fn.chars[i]] ?? fn.cw - 1, data: {}, kerning: {},
          u0: gx / WIDTH, v0: it.y / height, u1: (gx + fn.cw) / WIDTH, v1: (it.y + fn.ch) / height
        };
      }
      scene.cache.bitmapFont.add(fn.key, { data: { font: fn.key, size: fn.ch, lineHeight: fn.ch, retroFont: true, chars }, frame: null, texture: key });
    }
    this.size = [WIDTH, height];
  }
}

// Speech bubbles. Owner feedback (v2): "screen gets too BUSY; fighter quips are impossible to read (overlapping,
// too fast)". So this module rations them:
//   - at most MAX bubbles at once; a new line only displaces a bubble of lower priority (or an equal one that has
//     already had its minimum reading time);
//   - priority: the player's own fighter > lines aimed at the player > special-move shouts > nearby fighters > ambience;
//   - hold time scales with the length of the line (reading speed), never shorter than MIN_MS;
//   - bubbles never overlap each other, never leave the screen and never sit under the top HUD: a bubble that cannot
//     be placed cleanly waits invisibly for a slot instead of piling up.
// GameScene decides WHO says WHAT and when; this class only shows it. World-space objects (they scroll with the street).
import { STAGE } from '../shared/tuning.js';

const FONT = '"Courier New", Courier, monospace';
const MAX = 3;            // simultaneous bubbles
const MIN_MS = 1900;      // shortest hold
const MAX_MS = 4600;
const MS_PER_CHAR = 62;   // + reading time per character
const MIN_SHOW_MS = 1100; // a bubble is safe from equal-priority displacement for this long
const WRAP = 204;         // text wrap width (px)
const HUD_BOTTOM = 74;    // keep clear of the curve chart
const GAP = 5;
const INK = 0x14101c;
const STYLE = {
  normal: { fill: 0xf4e9c9, text: '#14101c' },
  loud: { fill: 0xffd23f, text: '#14101c' },   // special-move shouts
  mine: { fill: 0xffffff, text: '#14101c' }    // the local player's own fighter
};
const EDGE = { fauci: 0x156e7a, rogan: 0x9c4a12 };

export const PRIO = { AMBIENT: 0, NEAR: 1, EVENT: 2, SHOUT: 3, MINE: 4 };

export default class Bubbles {
  constructor(scene) {
    this.scene = scene;
    this.active = []; // { view, text, g, w, h, until, since, prio, kind, x, y, alpha }
    this.pool = [];
  }

  holdFor(text) { return Math.min(MAX_MS, Math.max(MIN_MS, 1250 + text.length * MS_PER_CHAR)); }

  // view: { id, x, top, r: { faction } } (GameScene's fighter view; x / top are updated every frame by the scene)
  // Returns true when the line will be shown.
  say(view, text, { prio = PRIO.NEAR, loud = false, mine = false, ms = 0 } = {}) {
    if (!text || !view) return false;
    const now = this.scene.time.now;
    let b = this.active.find((o) => o.view === view);
    if (b) {
      if (prio < b.prio && now < b.until - 300) return false; // don't cut off something more important
    } else {
      if (this.active.length >= MAX) {
        // displace the least important bubble, if we outrank it (or tie with one that has been read)
        let worst = null;
        for (const o of this.active) if (!worst || o.prio < worst.prio || (o.prio === worst.prio && o.since < worst.since)) worst = o;
        const beat = prio > worst.prio || (prio === worst.prio && now - worst.since > MIN_SHOW_MS && prio >= PRIO.EVENT);
        if (!beat) return false;
        this.release(worst);
      }
      b = this.pool.pop() || this.make();
      b.view = view; b.alpha = 0; b.y = null;
      this.active.push(b);
    }
    const kind = mine ? 'mine' : loud ? 'loud' : 'normal';
    b.kind = kind; b.prio = prio; b.since = now; b.until = now + (ms || this.holdFor(text));
    b.text.setColor(STYLE[kind].text).setFontSize(loud ? 14 : 13).setText(loud ? text.toUpperCase() : text);
    b.w = Math.ceil(b.text.width) + 16; b.h = Math.ceil(b.text.height) + 10;
    b.edge = EDGE[view.r?.faction] ?? INK;
    b.dirty = true;
    return true;
  }

  make() {
    const g = this.scene.add.graphics().setDepth(1650);
    const text = this.scene.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#14101c', align: 'center', wordWrap: { width: WRAP }, lineSpacing: 1
    }).setOrigin(0.5, 0).setDepth(1651);
    return { g, text, view: null, w: 0, h: 0, until: 0, since: 0, prio: 0, kind: 'normal', x: 0, y: null, alpha: 0, tail: 0, edge: INK, dirty: true };
  }

  release(b) {
    const i = this.active.indexOf(b);
    if (i >= 0) this.active.splice(i, 1);
    b.g.setVisible(false); b.text.setVisible(false); b.view = null;
    this.pool.push(b);
  }

  drop(view) { const b = this.active.find((o) => o.view === view); if (b) this.release(b); }
  has(view) { return this.active.some((o) => o.view === view); }
  get count() { return this.active.length; }
  clear() { for (const b of [...this.active]) this.release(b); }

  // alive(view) -> false hides that fighter's bubble at once (dead, off the field)
  update(now, alive) {
    const cam = this.scene.cameras.main;
    const left = cam.scrollX + 8; const right = cam.scrollX + STAGE.VIEW_W - 8;
    for (const b of [...this.active]) if (now > b.until || (alive && !alive(b.view))) this.release(b);
    // most important first: they get the natural spot right above their speaker, the rest stack above them
    const order = [...this.active].sort((a, c) => c.prio - a.prio || a.since - c.since);
    const placed = [];
    for (const b of order) {
      const v = b.view;
      const onScreen = v.x > cam.scrollX - 30 && v.x < cam.scrollX + STAGE.VIEW_W + 30;
      let x = Math.min(right - b.w / 2, Math.max(left + b.w / 2, v.x));
      let y = (v.bubbleTop ?? v.top ?? v.y - 150) - 10 - b.h; // top edge of the bubble
      let ok = onScreen;
      for (let pass = 0; ok && pass < 4; pass += 1) {
        const hit = placed.find((p) => x - b.w / 2 < p.x + p.w / 2 + GAP && x + b.w / 2 > p.x - p.w / 2 - GAP && y < p.y + p.h + GAP && y + b.h > p.y - GAP);
        if (!hit) break;
        y = hit.y - b.h - GAP; // stack above the bubble we collided with
        if (pass === 3) ok = false;
      }
      if (y < HUD_BOTTOM) ok = false; // would sit under the HUD: wait instead
      const target = ok ? 1 : 0;
      b.alpha += (target - b.alpha) * 0.3;
      const fade = Math.min(1, (b.until - now) / 220);
      const a = Math.max(0, Math.min(b.alpha, fade));
      if (b.y === null || !ok) { b.x = x; b.y = y; } else { b.x += (x - b.x) * 0.45; b.y += (y - b.y) * 0.35; }
      if (ok) placed.push({ x: b.x, y: b.y, w: b.w, h: b.h });
      const tail = Math.min(b.w / 2 - 9, Math.max(-b.w / 2 + 9, v.x - b.x));
      const bx = Math.round(b.x); const by = Math.round(b.y);
      if (b.dirty || Math.abs(tail - b.tail) > 1.5) { b.tail = tail; b.dirty = false; this.draw(b); }
      b.g.setPosition(bx, by).setAlpha(a).setVisible(a > 0.02);
      b.text.setPosition(bx, by + 5).setAlpha(a).setVisible(a > 0.02);
    }
  }

  draw(b) {
    const g = b.g; const w = b.w; const h = b.h; const s = STYLE[b.kind];
    const x0 = -Math.round(w / 2); const t = Math.round(b.tail);
    g.clear();
    // drop shadow, team-coloured edge, paper
    g.fillStyle(INK, 0.35).fillRect(x0 + 2, 3, w, h);
    g.fillStyle(INK, 1).fillRect(x0 - 2, -2, w + 4, h + 4);
    g.fillStyle(b.edge, 1).fillRect(x0 - 1, -1, w + 2, h + 2);
    g.fillStyle(s.fill, 1).fillRect(x0 + 1, 1, w - 2, h - 2);
    // pixel tail pointing at the speaker
    g.fillStyle(INK, 1).fillRect(t - 5, h + 1, 10, 2).fillRect(t - 3, h + 3, 6, 2).fillRect(t - 1, h + 5, 2, 2);
    g.fillStyle(s.fill, 1).fillRect(t - 3, h - 1, 6, 3).fillRect(t - 1, h + 2, 2, 2);
  }
}

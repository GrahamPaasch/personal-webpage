// Unified input (Constitution IV): keyboard and on-screen touch controls feed ONE state.
// Every action is reachable from both paths:
//   action        keyboard                 touch
//   move          WASD / arrows            D-pad (analog)
//   attack        J / Z / Space            HIT
//   special       K / X                    SPEC
//   block (hold)  L / C                    BLOCK (hold)
//   dodge         Shift / V / ;            DODGE
//   jump          I / U / F                JUMP
//   join/confirm  Enter (Space/J too)      tap
//   pick fighter  Tab / P opens the picker; arrows/WASD + Enter choose      tap a portrait
//   mute          M                        (the MUTE corner button)
import { BTN } from '../shared/roster.js';

export default class Input {
  constructor(scene) {
    this.scene = scene;
    this.actions = [];
    this.touch = { mx: 0, my: 0, active: false, id: null, block: false };
    const kb = scene.input.keyboard;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,J,Z,K,X,L,C,SHIFT,V,SEMICOLON,I,U,F,ENTER,M,TAB,P');
    const on = (names, ...acts) => names.forEach((n) => this.keys[n].on('down', () => acts.forEach((a) => this.actions.push(a))));
    on(['SPACE', 'J', 'Z'], 'light', 'confirm');
    on(['K', 'X'], 'special');
    on(['SHIFT', 'V', 'SEMICOLON'], 'dodge');
    on(['I', 'U', 'F'], 'jump');
    on(['ENTER'], 'join', 'confirm');
    on(['M'], 'mute');
    on(['TAB', 'P'], 'picker');
    on(['A', 'LEFT'], 'nav_left');
    on(['D', 'RIGHT'], 'nav_right');
    on(['W', 'UP'], 'nav_up');
    on(['S', 'DOWN'], 'nav_down');
    kb.addCapture('SPACE,UP,DOWN,LEFT,RIGHT,TAB,SHIFT');
    this.setupTouch();
  }

  setupTouch() {
    const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    if (!isTouch) return;
    document.body.classList.add('touch-enabled');
    const pad = document.getElementById('dpad');
    const knob = document.getElementById('dpad-knob');
    const update = (e) => {
      const r = pad.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const len = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, len) / len;
      const nx = Math.abs(dx * k) > 0.2 ? dx * k : 0;
      const ny = Math.abs(dy * k) > 0.2 ? dy * k : 0;
      // a fresh flick past the threshold also counts as a menu step (so the picker works on touch)
      if (Math.abs(nx) > 0.6 && Math.abs(this.touch.mx) <= 0.6) this.actions.push(nx > 0 ? 'nav_right' : 'nav_left');
      if (Math.abs(ny) > 0.6 && Math.abs(this.touch.my) <= 0.6) this.actions.push(ny > 0 ? 'nav_down' : 'nav_up');
      this.touch.mx = nx;
      this.touch.my = ny;
      if (knob) knob.style.transform = `translate(${dx * k * 35}%, ${dy * k * 35}%)`;
    };
    if (pad) {
      pad.addEventListener('pointerdown', (e) => {
        this.touch.active = true; this.touch.id = e.pointerId;
        pad.setPointerCapture(e.pointerId); update(e); e.preventDefault();
      });
      pad.addEventListener('pointermove', (e) => { if (this.touch.active && e.pointerId === this.touch.id) update(e); });
      const end = (e) => {
        if (e.pointerId !== this.touch.id) return;
        this.touch.active = false; this.touch.mx = 0; this.touch.my = 0;
        if (knob) knob.style.transform = '';
      };
      pad.addEventListener('pointerup', end);
      pad.addEventListener('pointercancel', end);
    }
    const tap = (id, ...acts) => {
      const b = document.getElementById(id);
      if (!b) return;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('down'); acts.forEach((a) => this.actions.push(a)); });
      const up = () => b.classList.remove('down');
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
    };
    tap('btn-attack', 'light', 'join', 'confirm');
    tap('btn-special', 'special', 'join');
    tap('btn-jump', 'jump', 'join');
    tap('btn-dodge', 'dodge', 'join');
    tap('btn-mute', 'mute');
    tap('btn-picker', 'picker');
    const blk = document.getElementById('btn-block');
    if (blk) {
      blk.addEventListener('pointerdown', (e) => { e.preventDefault(); blk.setPointerCapture(e.pointerId); blk.classList.add('down'); this.touch.block = true; this.actions.push('join'); });
      const up = () => { blk.classList.remove('down'); this.touch.block = false; };
      blk.addEventListener('pointerup', up);
      blk.addEventListener('pointercancel', up);
    }
  }

  get move() {
    const k = this.keys;
    let mx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let my = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (this.touch.active) { mx = this.touch.mx; my = this.touch.my; }
    return { mx, my };
  }

  // Held-button bits (roster.js BTN).
  get buttons() {
    return (this.keys.L.isDown || this.keys.C.isDown || this.touch.block) ? BTN.BLOCK : 0;
  }

  drain() {
    const a = this.actions;
    this.actions = [];
    return a;
  }
}

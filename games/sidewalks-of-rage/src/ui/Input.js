// Unified input (Constitution IV): keyboard and on-screen touch controls feed ONE state.
// Every action (move, attack, special, jump, join) is reachable from both paths.
//   Keyboard: WASD/arrows move · Space/J/Z attack · K/X special · Shift/L/C jump · Enter join
//   Touch:    virtual D-pad (analog) · ATTACK · SPECIAL · JUMP buttons (tap anywhere to join)
export default class Input {
  constructor(scene) {
    this.scene = scene;
    this.actions = [];
    this.touch = { mx: 0, my: 0, active: false, id: null };
    const kb = scene.input.keyboard;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,J,Z,K,X,SHIFT,L,C,ENTER,M');
    const on = (names, action) => names.forEach((n) => this.keys[n].on('down', () => this.actions.push(action)));
    on(['SPACE', 'J', 'Z'], 'light');
    on(['K', 'X'], 'special');
    on(['SHIFT', 'L', 'C'], 'jump');
    on(['ENTER'], 'join');
    on(['M'], 'mute');
    kb.addCapture('SPACE,UP,DOWN,LEFT,RIGHT');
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
      this.touch.mx = Math.abs(dx * k) > 0.2 ? dx * k : 0;
      this.touch.my = Math.abs(dy * k) > 0.2 ? dy * k : 0;
      if (knob) knob.style.transform = `translate(${dx * k * 35}%, ${dy * k * 35}%)`;
    };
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
    for (const [id, action] of [['btn-attack', 'light'], ['btn-special', 'special'], ['btn-jump', 'jump']]) {
      const b = document.getElementById(id);
      if (!b) continue;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('down'); this.actions.push(action); this.actions.push('join'); });
      const up = () => b.classList.remove('down');
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
    }
  }

  get move() {
    const k = this.keys;
    let mx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let my = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (this.touch.active) { mx = this.touch.mx; my = this.touch.my; }
    return { mx, my };
  }

  drain() {
    const a = this.actions;
    this.actions = [];
    return a;
  }
}

// Character-select test page: src/ui/Select.js over a stand-in street with a few brawling sprites, driven the way
// GameScene drives it (open / update / nav / confirm / close). See select.html for the URL params and keys.
// Not part of the production build (vite only bundles index.html).
import Phaser from 'phaser';
import Select from '../src/ui/Select.js';
import { buildSheet, FW, FH, AX, AY, COLS, FRAMES, FI } from '../src/art/sprites.js';
import { makeCanvas, px, pixelText } from '../src/art/pixel.js';
import { SATIRE, TYPE_INFO } from '../src/content/satire.js';
import { HEROES, RUNNERS, TYPES } from '../src/shared/roster.js';

const q = new URLSearchParams(window.location.search);
const num = (k, d) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Number(q.get(k)) : d);
const opt = {
  faction: q.get('faction') === 'rogan' ? 'rogan' : 'fauci',
  mode: q.get('mode') === 'respawn' ? 'respawn' : 'join',
  sel: q.get('sel') || undefined,
  hi: q.get('hi') || null,
  hold: q.get('hold') === '1',
  touch: q.get('touch') === '1' || (!q.has('touch') && ('ontouchstart' in window || navigator.maxTouchPoints > 0)),
  hud: q.get('hud') === '1',
  stage: q.get('stage') === 'real' ? 'real' : 'mock',
  shared: q.get('shared') === '1',
  fill: q.get('fill') !== '0',
  camx: num('camx', 1440)
};
opt.ms = num('ms', opt.mode === 'respawn' ? 3200 : 12000);
if (opt.touch) document.body.classList.add('touch-enabled');
const VIEW_W = 960; const VIEW_H = 540; const PIXEL = 3;

// The writers' copy is still landing in satire.js: give empty fields sample text of realistic (worst-case) length
// so the layout is judged with words in it. Display only; nothing is written back.
const SAMPLE = {
  fauci: ["Science's Talent Agent", 'Slow wind-up, narrow lane, instant KO*. *Void if blocked: needle bends.'],
  trump: ['Briefer-in-Chief', 'Grappler. His pill grab empties your special. Tremendous bedside manner.'],
  rogan: ['Doctor of Just Asking', 'Fast and reckless. Kicks like a champion, cites like a group chat.'],
  walensky: ['Guidance Subject to Change', 'Shoves all back, holds both teams six feet apart. Or three. Check back.'],
  rodgers: ['Reigning MVP of Semantics', 'Counter fighter. His bubble takes one hit and zero follow-up questions.']
};
if (opt.fill) {
  for (const [key, info] of Object.entries(TYPE_INFO)) {
    const s = SAMPLE[key] || ['Minister of Sample Titles', 'Sample blurb, as long as the longest real one, so three lines get tested.'];
    if (info.role === 'hero' && !info.title) info.title = s[0];
    if (!info.blurb) info.blurb = s[1];
  }
  if (SATIRE.respawn && SATIRE.respawn.tips && SATIRE.respawn.tips.length < 3) {
    SATIRE.respawn.tips.push('Hit them mid-swing for a counter. Cable news calls it debate.', 'Only runners ride the bandwagon. Heroes have brands to protect.');
  }
}

// ---- a stand-in dusk street (320x180 art px at 3x), enough to judge how much of the fight stays readable
function mockStreet() {
  const { c, ctx } = makeCanvas(320, 180);
  const sky = ['#1a1436', '#241a47', '#33215a', '#4a2a68', '#6b3570', '#934a70', '#c2646a', '#e58a5c', '#f2b266'];
  sky.forEach((col, i) => px(ctx, 0, i * 8, col, 320, 8));
  for (let i = 0; i < 60; i += 1) px(ctx, (i * 53) % 320, (i * 29) % 40, i % 5 ? '#8f86c4' : '#fff6dc');
  for (let x = 0; x < 320; x += 1) { // far skyline
    const h = 14 + ((Math.floor(x / 14) * 37) % 26);
    px(ctx, x, 72 - h, '#2a2148', 1, h + 10);
  }
  for (let i = 0; i < 90; i += 1) px(ctx, (i * 41) % 320, 50 + ((i * 17) % 22), i % 3 ? '#f2b266' : '#7fd4d8');
  const fronts = [['#5b4a78', '#2ec4c6', 'SWAB N GO'], ['#6d5a52', '#ffd23f', 'SOURDOUGH CO'], ['#4d5a78', '#f0842c', 'RAW MILK'], ['#62507a', '#ff4d5a', 'HOME GYM']];
  fronts.forEach(([wall, neon, name], i) => {
    const x = i * 80; const top = 40 + (i % 2) * 8;
    px(ctx, x + 2, top, wall, 76, 118 - top);
    px(ctx, x + 2, top, '#14101c', 76, 2);
    for (let wx = 0; wx < 3; wx += 1) px(ctx, x + 10 + wx * 22, top + 8, wx === i % 3 ? '#ffe9a8' : '#2a2540', 14, 14);
    px(ctx, x + 6, 88, '#14101c', 68, 12);
    pixelText(ctx, name, x + 10, 91, neon, 1);
    px(ctx, x + 6, 102, '#2a2540', 44, 16); px(ctx, x + 8, 104, '#8fb4ff', 40, 12);
    px(ctx, x + 56, 102, '#3a2a30', 16, 16);
    for (let s = 0; s < 68; s += 8) px(ctx, x + 6 + s, 100, s % 16 ? neon : '#f4e9c9', 8, 3);
  });
  px(ctx, 0, 118, '#77718f', 320, 10);                                    // sidewalk
  for (let x = 0; x < 320; x += 20) px(ctx, x, 118, '#5d5876', 1, 10);
  px(ctx, 0, 128, '#3a3550', 320, 2);                                      // curb
  px(ctx, 0, 130, '#2b2740', 320, 50);                                     // road
  for (let x = 6; x < 320; x += 34) px(ctx, x, 152, '#8a84a6', 16, 2);
  for (let i = 0; i < 160; i += 1) px(ctx, (i * 67) % 320, 131 + ((i * 23) % 48), i % 2 ? '#332e4a' : '#24203a');
  return c;
}

class Dev extends Phaser.Scene {
  create() {
    this.isTouch = opt.touch;
    const cam = this.cameras.main;
    cam.setBounds(0, 0, 3840, VIEW_H);
    cam.scrollX = opt.camx;
    this.log = [];
    this.fightersView = [];
    this.buildBackdrop();
    this.buildFight();
    if (opt.hud) this.buildHudMock();
    this.logText = this.add.text(448, 524, '', { fontFamily: '"Courier New", Courier, monospace', fontSize: '11px', fontStyle: 'bold', color: '#ffd23f', stroke: '#14101c', strokeThickness: 3 }).setOrigin(0.5, 0.5).setScrollFactor(0).setDepth(3000);

    this.select = new Select(this, { touch: opt.touch, onChoose: (type, confirm) => this.onChoose(type, confirm) });
    this.openSelect();
    if (opt.hi) this.browseTo(opt.hi);

    const kb = this.input.keyboard;
    const on = (keys, fn) => keys.split(',').forEach((k) => kb.on(`keydown-${k}`, fn));
    on('LEFT,A', () => this.select.nav(-1, 0));
    on('RIGHT,D', () => this.select.nav(1, 0));
    on('UP,W', () => this.select.nav(0, -1));
    on('DOWN,S', () => this.select.nav(0, 1));
    on('ENTER,SPACE,J,Z', () => this.select.confirm());
    on('TAB,P', () => this.openSelect());
    on('F', () => { opt.faction = opt.faction === 'fauci' ? 'rogan' : 'fauci'; opt.sel = undefined; this.openSelect(); });
    on('M', () => { opt.mode = opt.mode === 'join' ? 'respawn' : 'join'; opt.ms = opt.mode === 'respawn' ? 3200 : 12000; this.openSelect(); });
    on('H', () => { opt.hold = !opt.hold; });
    on('C', () => this.select.close());
    kb.addCapture('SPACE,UP,DOWN,LEFT,RIGHT,TAB');

    window.__dev = {
      game: this.game, scene: this, select: this.select, log: this.log, opt,
      open: (o = {}) => { Object.assign(opt, o); this.openSelect(); },
      browseTo: (type) => this.browseTo(type),
      // sizes for leak checks: display objects in the scene, textures in the manager
      stats: () => ({ open: this.select.isOpen, objects: this.children.length, textures: Object.keys(this.textures.list).length, fps: Math.round(this.game.loop.actualFps), highlighted: this.select.cells[this.select.hi] && this.select.cells[this.select.hi].type })
    };
  }

  buildBackdrop() {
    this.textures.addCanvas('mock_street', mockStreet());
    this.backdrop = this.add.image(0, 0, 'mock_street').setOrigin(0).setScale(PIXEL).setDepth(-10);
    this.stage = null;
    if (opt.stage === 'real') {
      import('../src/art/stage/index.js')
        .then((m) => { this.stage = m.createStage(this, { quality: 'high' }); this.backdrop.setVisible(false); })
        .catch((e) => console.warn('real stage unavailable, keeping the mock street:', e.message));
    }
  }

  // Six sprites trading blows in the walkable band (feet y 360..528), like the fight that goes on behind the overlay.
  buildFight() {
    for (const type of ['fauci', 'rogan']) {
      const key = opt.shared ? `ch_${type}` : `mock_${type}`; // 'ch_<type>' + integer frames is GameScene's naming
      const tex = this.textures.addCanvas(key, buildSheet(type).canvas);
      for (let i = 0; i < FRAMES.length; i += 1) tex.add(i, 0, (i % COLS) * FW, Math.floor(i / COLS) * FH, FW, FH);
    }
    const walk = ['walk0', 'walk1', 'walk2', 'walk3', 'walk4', 'walk5'].map((f) => FI[f]);
    const hit = ['l1w', 'l1s', 'l2w', 'l2s', 'l3w', 'l3s', 'lr'].map((f) => FI[f]);
    for (let i = 0; i < 6; i += 1) {
      const type = i % 2 ? 'rogan' : 'fauci';
      const sprite = this.add.sprite(0, 0, opt.shared ? `ch_${type}` : `mock_${type}`, 0).setScale(PIXEL);
      this.fightersView.push({ sprite, type, x0: 110 + i * 150, y: 380 + ((i * 59) % 140), span: 60 + (i % 3) * 30, speed: 0.0011 + i * 0.00017, phase: i * 1.7, walk, hit });
    }
  }

  buildHudMock() {
    const g = this.add.graphics().setScrollFactor(0).setDepth(2000);
    g.fillStyle(0x14101c, 0.85).fillRect(330, 6, 300, 84).lineStyle(2, 0xf4e9c9, 1).strokeRect(330, 6, 300, 84);
    g.lineStyle(3, 0x2ec4c6, 1).beginPath().moveTo(340, 80);
    for (let x = 0; x <= 280; x += 8) g.lineTo(340 + x, 80 - 50 * Math.exp(-((x - 140) ** 2) / 5000));
    g.strokePath();
    const y = opt.touch ? 250 : 456;
    g.fillStyle(0x14101c, 0.85).fillRect(10, y, 230, 74).lineStyle(2, 0xf4e9c9, 1).strokeRect(10, y, 230, 74);
    const style = { fontFamily: '"Courier New", Courier, monospace', fontSize: '10px', fontStyle: 'bold', color: '#fff6dc' };
    this.add.text(480, 94, 'HUD CHART (stand-in)', style).setOrigin(0.5, 0).setScrollFactor(0).setDepth(2000);
    this.add.text(20, y + 6, 'PLAYER CARD (stand-in)', style).setScrollFactor(0).setDepth(2000);
  }

  openSelect() {
    this.openedAt = this.time.now;
    this.select.open({ faction: opt.faction, current: opt.sel, mode: opt.mode, ms: opt.ms });
    this.say(`open({ faction: '${opt.faction}', current: ${opt.sel ? `'${opt.sel}'` : 'undefined'}, mode: '${opt.mode}', ms: ${opt.ms} })`);
  }

  // Walk the highlight to a fighter with nav() calls only (what a keyboard player would do).
  browseTo(type) {
    const fac = TYPES[type] && TYPES[type].faction;
    if (fac !== opt.faction) return false;
    const cells = this.select.cells;
    const target = cells.find((c) => c.type === type);
    for (let guard = 0; guard < 6 && cells[this.select.hi].row !== target.row; guard += 1) this.select.nav(0, 1);
    for (let guard = 0; guard < 6 && cells[this.select.hi].col !== target.col; guard += 1) this.select.nav(1, 0);
    return cells[this.select.hi].type === type;
  }

  onChoose(type, confirm) {
    this.log.push({ type, confirm, at: Math.round(this.time.now) });
    this.say(`onChoose('${type}', ${confirm})${confirm ? '  -> close()' : ''}`);
    if (!confirm) return;
    opt.sel = type;                 // GameScene remembers the pick and closes the screen
    this.select.close();
    if (opt.mode === 'respawn' && !opt.hold) this.time.delayedCall(1600, () => { if (!this.select.isOpen) this.openSelect(); }); // next "death"
  }

  say(line) {
    this.logText.setText(line);
  }

  update(time, delta) {
    if (this.stage && this.stage.update) this.stage.update(time, delta, this.cameras.main, { curve: 50, wagonX: 1920 });
    this.backdrop.x = this.cameras.main.scrollX;
    for (const f of this.fightersView) {
      const a = time * f.speed + f.phase;
      const x = this.cameras.main.scrollX + f.x0 + Math.sin(a) * f.span;
      const right = Math.cos(a) > 0;
      const swing = Math.abs(Math.cos(a)) < 0.35;       // turn-around = throw the combo
      const frames = swing ? f.hit : f.walk;
      f.sprite.setFrame(frames[Math.floor(time / (swing ? 110 : 95)) % frames.length]);
      f.sprite.setFlipX(!right).setOrigin((right ? AX : FW - AX) / FW, AY / FH).setPosition(x, f.y).setDepth(f.y);
    }
    if (this.select.isOpen) this.select.update(time, opt.hold ? opt.ms : Math.max(0, opt.ms - (time - this.openedAt)));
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
  scene: [Dev]
});
window.__game = game;
void HEROES; void RUNNERS;

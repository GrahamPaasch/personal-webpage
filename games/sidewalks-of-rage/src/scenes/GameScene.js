// The one scene: a live, server-run tug of war you watch from the title screen and join with a key/tap.
// Rendering only. Every outcome (hits, KOs, line, rounds) comes from the server (Constitution II);
// if the server is unreachable, the same simulation runs locally (offline vs-bots fallback).
import Phaser from 'phaser';
import Client from '../network/Client.js';
import { MESSAGE_TYPES as T } from '../network/protocol.js';
import { World } from '../shared/sim.js';
import { unpackRow } from '../shared/sim.js';
import { STAGE, SIM, FEEL, FIGHTER, ATTACKS, PIXEL, MOVE, frontX } from '../shared/tuning.js';
import { TYPES, ST, AK } from '../shared/roster.js';
import { buildSheet, FW, FH, AX, AY, FRAME_INDEX as FI, portrait } from '../art/characters.js';
import { sky, farSkyline, midBlocks, nearRow, frontFlag } from '../art/stage.js';
import { SATIRE, TYPE_INFO } from '../content/satire.js';
import Input from '../ui/Input.js';
import { play, toggleMute } from '../ui/sfx.js';

const FAC = { fauci: { main: '#2ec4c6', dark: '#156e7a', light: '#a8f0ea', hex: 0x2ec4c6 }, rogan: { main: '#f0842c', dark: '#9c4a12', light: '#ffc27a', hex: 0xf0842c } };
const FONT = '"Courier New", Courier, monospace';
const txt = (size, color = '#fff6dc', extra = {}) => ({
  fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#14101c', strokeThickness: Math.max(3, Math.round(size / 4)),
  shadow: { offsetX: 2, offsetY: 2, color: '#14101c', blur: 0, fill: true, stroke: true }, ...extra
});
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const lerp = (a, b, t) => a + (b - a) * t;

export default class GameScene extends Phaser.Scene {
  constructor() { super('GameScene'); }

  create() {
    this.cameras.main.setBounds(0, 0, STAGE.WIDTH, STAGE.VIEW_H);
    this.buildTextures();
    this.buildStage();
    this.fighters = new Map(); // id → view
    this.roster = new Map();
    this.snaps = [];
    this.line = 50;
    this.lineShown = 50;
    this.lastPush = 0;
    this.rs = { battleLine: 50, fauciPlayers: 0, roganPlayers: 0, fauciBots: 0, roganBots: 0 };
    this.score = { fauci: 0, rogan: 0 };
    this.me = null; // {id, faction, type}
    this.joinPending = false;
    this.pred = null;
    this.mode = 'connecting';
    this.lastInputSent = { mx: 9, my: 9, t: 0 };
    this.feed = [];
    this.input2 = new Input(this);
    this.isTouch = document.body.classList.contains('touch-enabled');
    this.buildHud();
    if (this.isTouch) {
      this.card.y = -378; // keep the player card clear of the on-screen D-pad
      this.toastText.y = 178;
      this.helpText.y = 204;
      this.statusText.y = 230;
      this.helpText.setText('D-PAD MOVE   HIT: COMBO   SPECIAL: BIG MOVE   JUMP (+HIT = JUMP KICK)');
    }
    this.buildTitle();
    this.connect();
    this.cameras.main.scrollX = frontX(50) - STAGE.VIEW_W / 2;
  }

  // ------------------------------------------------------------------ textures
  buildTextures() {
    const add = (key, canvas) => { if (!this.textures.exists(key)) this.textures.addCanvas(key, canvas); };
    add('sky', sky());
    add('far', farSkyline());
    add('mid', midBlocks());
    add('near', nearRow());
    add('flag', frontFlag());
    this.portraits = {};
    for (const key of Object.keys(TYPES)) {
      const { right, left } = buildSheet(key);
      for (const [suffix, canvas] of [['R', right], ['L', left]]) {
        const k = `${key}_${suffix}`;
        if (this.textures.exists(k)) continue;
        const tex = this.textures.addCanvas(k, canvas);
        for (let i = 0; i < canvas.width / FW; i += 1) tex.add(i, 0, i * FW, 0, FW, FH);
      }
      add(`${key}_face`, portrait(right));
    }
  }

  buildStage() {
    this.add.image(0, 0, 'sky').setOrigin(0).setScale(PIXEL).setScrollFactor(0).setDepth(-10);
    this.far = this.add.tileSprite(0, 0, 320, 180, 'far').setOrigin(0).setScale(PIXEL).setScrollFactor(0).setDepth(-9);
    this.mid = this.add.tileSprite(0, 0, 320, 180, 'mid').setOrigin(0).setScale(PIXEL).setScrollFactor(0).setDepth(-8);
    this.add.image(0, 0, 'near').setOrigin(0).setScale(PIXEL).setDepth(-5);
    this.frontGfx = this.add.graphics().setDepth(1);
    this.flag = this.add.image(0, STAGE.FLOOR_TOP + 6, 'flag').setOrigin(0.5, 1).setScale(PIXEL).setDepth(STAGE.FLOOR_TOP - 1);
    this.shadowGfx = this.add.graphics().setDepth(2);
    this.overlayGfx = this.add.graphics().setDepth(1500);
  }

  // ------------------------------------------------------------------ network
  connect() {
    const url = Client.defaultUrl();
    this.client = new Client({
      url,
      onOpen: () => { this.mode = 'online'; this.setStatus(''); },
      onClose: () => {
        if (this.mode === 'offline') return;
        if (this.mode === 'online' && this.me) this.toast('LOST THE SERVER. RECONNECTING...', '#ff4d5a');
        this.me = null; this.pred = null; this.joinPending = false;
        this.mode = 'connecting';
        this.retries = (this.retries || 0) + 1;
        if (this.retries >= 3) this.goOffline();
        else this.time.delayedCall(1500, () => this.client.connect());
      }
    });
    const c = this.client;
    c.on(T.SNAPSHOT, (p) => this.onSnapshot(p));
    c.on(T.ROSTER, (p) => this.onRoster(p.fighters || []));
    c.on(T.ROUND_STATE, (p) => { this.rs = p; });
    c.on(T.GLOBAL_SCORE, (p) => { this.score = p; });
    c.on(T.PLAYER_ID, (p) => this.onJoined(p));
    c.on(T.FACTION_ASSIGNED, () => {});
    c.on(T.HIT, (p) => this.onHit(p));
    c.on(T.KO, (p) => this.onKo(p));
    c.on(T.ROUND_END, (p) => this.onRoundEnd(p.winner));
    c.on(T.ERROR, (p) => this.toast(p.reason === 'full' ? 'SERVER FULL. WATCHING INSTEAD.' : String(p.reason), '#ff4d5a'));
    this.setStatus('CONNECTING TO THE WAR...');
    c.connect();
    this.time.delayedCall(6000, () => { if (this.mode === 'connecting') this.goOffline(); });
  }

  goOffline() {
    if (this.mode === 'offline') return;
    this.mode = 'offline';
    try { this.client.disconnect(); } catch { /* ignore */ }
    this.local = new World();
    this.localAcc = 0;
    this.onRoster(this.local.roster());
    this.setStatus('OFFLINE: SERVER UNREACHABLE. LOCAL WAR VS BOTS.');
  }

  stepOffline(dt) {
    const w = this.local;
    this.localAcc += dt;
    while (this.localAcc >= SIM.TICK_MS) {
      this.localAcc -= SIM.TICK_MS;
      for (const e of w.step(SIM.TICK_MS)) {
        if (e.type === 'HIT') this.onHit(e);
        else if (e.type === 'KO') this.onKo(e);
        else if (e.type === 'ROUND_END') this.onRoundEnd(e.winner);
      }
      if (w.rosterDirty) { w.rosterDirty = false; this.onRoster(w.roster()); }
      this.rs = w.roundState();
      this.score = { ...w.score };
      this.onSnapshot(w.snapshot());
    }
  }

  sendJoin() {
    if (this.me || this.joinPending) return;
    play('jump', 0.01); // unlock audio on a user gesture
    if (this.mode === 'online') { this.joinPending = true; this.client.join(''); }
    else if (this.mode === 'offline') {
      const f = this.local.addHuman('');
      if (f) { this.onRoster(this.local.roster()); this.onJoined({ id: f.id, faction: f.faction, type: f.type }); }
    }
  }

  sendInput(mx, my) {
    if (this.mode === 'offline') { this.local.setInput(this.me.id, mx, my); return; }
    const now = this.time.now;
    const L = this.lastInputSent;
    if (Math.abs(mx - L.mx) > 0.05 || Math.abs(my - L.my) > 0.05 || now - L.t > 250) {
      this.client.input(Math.round(mx * 100) / 100, Math.round(my * 100) / 100);
      this.lastInputSent = { mx, my, t: now };
    }
  }

  sendAction(a) {
    if (this.mode === 'offline') this.local.action(this.me.id, a);
    else this.client.action(a);
  }

  // ------------------------------------------------------------------ server messages
  onRoster(list) {
    const seen = new Set();
    for (const r of list) {
      seen.add(r.id);
      this.roster.set(r.id, r);
      if (!this.fighters.has(r.id)) this.fighters.set(r.id, this.makeView(r));
    }
    for (const [id, v] of this.fighters) {
      if (!seen.has(id)) { v.sprite.destroy(); v.tag?.destroy(); v.bubble?.destroy(); this.fighters.delete(id); this.roster.delete(id); }
    }
  }

  makeView(r) {
    const sprite = this.add.sprite(0, -200, `${r.type}_R`, 0).setScale(PIXEL).setOrigin(AX / FW, AY / FH);
    return { id: r.id, r, sprite, tag: null, bubble: null, bubbleUntil: 0, prev: null, cur: null, freezeUntil: 0, flashUntil: 0, lastState: -1, nextBark: this.time.now + 3000 + Math.random() * 9000 };
  }

  onSnapshot(p) {
    this.snaps.push({ at: this.time.now, t: p.t, line: p.line, rows: p.f });
    if (this.snaps.length > 30) this.snaps.shift();
    if (p.line !== this.line) this.lastPush = Math.sign(p.line - this.line);
    this.line = p.line;
  }

  onJoined(p) {
    this.joinPending = false;
    this.me = { id: p.id, faction: p.faction, type: p.type };
    this.pred = null;
    this.title.setVisible(false);
    this.card.setVisible(true);
    this.cardFace.setTexture(`${p.type}_face`);
    this.cardName.setText(TYPE_INFO[p.type].name).setColor(FAC[p.faction].main);
    this.cardFrame.setStrokeStyle(3, FAC[p.faction].hex);
    this.cardSpecial.setText(SATIRE.players[p.faction].special);
    this.toast(`DRAFTED: ${SATIRE.factions[p.faction].name}!  ${SATIRE.hud.join.toUpperCase()}`, FAC[p.faction].main, 3200);
    this.helpText.setVisible(true);
    this.time.delayedCall(9000, () => this.helpText.setVisible(false));
  }

  viewFor(id) { return this.fighters.get(id); }

  onHit(p) {
    const a = this.viewFor(p.a);
    const v = this.viewFor(p.v);
    const now = this.time.now;
    this.lastHitAt = now;
    const stop = p.heavy ? FEEL.HITSTOP_HEAVY_MS : FEEL.HITSTOP_MS;
    if (a) a.freezeUntil = now + stop;
    if (v) { v.freezeUntil = now + stop; v.flashUntil = now + FEEL.FLASH_MS; }
    const fac = a ? a.r.faction : 'fauci';
    const sx = v ? v.sprite.x : p.x;
    const sy = v ? v.sprite.y - 70 : p.y - 70;
    this.spark(sx + (a && a.sprite.x > sx ? 10 : -10), sy, fac, p.heavy);
    const num = this.add.text(sx, sy - 20, `-${p.dmg}`, txt(p.heavy ? 22 : 16, p.heavy ? '#ffd23f' : '#fff6dc')).setOrigin(0.5).setDepth(1600);
    this.tweens.add({ targets: num, y: sy - 70, alpha: 0, duration: 650, ease: 'Cubic.easeOut', onComplete: () => num.destroy() });
    const mine = this.me && (p.a === this.me.id || p.v === this.me.id);
    const cam = this.cameras.main;
    const onScreen = sx > cam.scrollX - 50 && sx < cam.scrollX + STAGE.VIEW_W + 50;
    if (mine || (p.heavy && onScreen)) cam.shake(FEEL.SHAKE_MS, p.heavy ? FEEL.SHAKE_HEAVY_AMT : FEEL.SHAKE_AMT);
    if (onScreen || mine) play(p.heavy ? 'heavy' : 'hit', mine ? 1 : 0.45);
  }

  spark(x, y, faction, heavy) {
    const g = this.add.graphics().setDepth(1400).setPosition(x, y);
    const c = FAC[faction].hex;
    g.fillStyle(0xffffff, 1);
    const n = heavy ? 10 : 6;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const r = heavy ? 30 : 20;
      g.fillRect(Math.cos(a) * r - 3, Math.sin(a) * r - 3, 6, 6);
    }
    g.fillStyle(c, 1);
    if (faction === 'fauci') { g.fillRect(-15, -4, 30, 8); g.fillRect(-4, -15, 8, 30); } // teal plus
    else { for (let i = 0; i < 8; i += 1) { const a = (i / 8) * Math.PI * 2; g.fillRect(Math.cos(a) * 12 - 4, Math.sin(a) * 12 - 4, 8, 8); } } // orange starburst
    g.fillStyle(0xffffff, 1).fillRect(-4, -4, 8, 8);
    this.tweens.add({ targets: g, scale: heavy ? 1.8 : 1.4, alpha: 0, duration: heavy ? 260 : 180, onComplete: () => g.destroy() });
  }

  onKo(p) {
    const a = this.viewFor(p.a);
    const v = this.viewFor(p.v);
    const fac = a ? a.r.faction : 'fauci';
    const x = v ? v.sprite.x : p.x;
    const word = this.add.text(x, (v ? v.sprite.y : p.y) - 150, SATIRE.hud.ko, txt(30, FAC[fac].main)).setOrigin(0.5).setDepth(1650).setAngle(-6).setScale(0.3);
    this.tweens.add({ targets: word, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: word, alpha: 0, y: word.y - 30, delay: 900, duration: 400, onComplete: () => word.destroy() });
    const mine = this.me && p.a === this.me.id;
    if (a) {
      const info = TYPE_INFO[a.r.type];
      if (mine || !a.r.human) this.say(a, pick(info.quips), mine ? 2600 : 1800);
    }
    const cam = this.cameras.main;
    if (mine || (x > cam.scrollX && x < cam.scrollX + STAGE.VIEW_W)) play('ko', mine ? 1 : 0.4);
    if (a && v) this.pushFeed(a, v);
  }

  pushFeed(a, v) {
    const name = (x) => (this.me && x.id === this.me.id ? SATIRE.hud.you : (x.r.human ? `P${x.id}` : TYPE_INFO[x.r.type].name));
    this.feed.unshift({ text: `${name(a)} > ${name(v)}`, color: FAC[a.r.faction].main, t: this.time.now });
    this.feed.length = Math.min(this.feed.length, 4);
    this.feedTexts.forEach((t, i) => {
      const f = this.feed[i];
      t.setText(f ? f.text : '').setColor(f ? f.color : '#fff');
    });
  }

  onRoundEnd(winner) {
    play('round', 0.8);
    const col = FAC[winner];
    const fromLeft = winner === 'fauci';
    this.banner.setVisible(true);
    this.bannerBg.setFillStyle(col.hex);
    this.bannerHead.setText(pick(SATIRE.roundWin[winner]));
    this.bannerSub.setText(`${SATIRE.factions[winner].name} TAKES THE STREET   ·   ROUNDS ${this.score.fauci ?? 0} - ${this.score.rogan ?? 0}`);
    this.banner.x = fromLeft ? -STAGE.VIEW_W : STAGE.VIEW_W;
    this.tweens.add({ targets: this.banner, x: 0, duration: 380, ease: 'Back.easeOut' });
    this.time.delayedCall(3600, () => this.tweens.add({ targets: this.banner, x: fromLeft ? STAGE.VIEW_W : -STAGE.VIEW_W, duration: 300, onComplete: () => this.banner.setVisible(false) }));
  }

  // ------------------------------------------------------------------ speech
  say(view, text, ms = 1600) {
    if (!view.bubble) {
      view.bubble = this.add.text(0, 0, '', {
        fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#14101c', backgroundColor: '#f4e9c9', padding: { x: 5, y: 3 }
      }).setOrigin(0.5, 1).setDepth(1550);
    }
    view.bubble.setText(text).setVisible(true);
    view.bubbleUntil = this.time.now + ms;
  }

  // ------------------------------------------------------------------ HUD
  buildHud() {
    const D = 2000;
    const fix = (o) => o.setScrollFactor(0).setDepth(D);
    const W = STAGE.VIEW_W;
    fix(this.add.rectangle(0, 0, W, 66, 0x14101c, 0.6).setOrigin(0));
    this.meter = fix(this.add.graphics());
    this.meterLabel = fix(this.add.text(W / 2, 6, SATIRE.hud.line, txt(14, '#ffd23f')).setOrigin(0.5, 0));
    this.leftTeam = fix(this.add.text(186, 48, '', txt(12, FAC.fauci.main)).setOrigin(0, 0));
    this.rightTeam = fix(this.add.text(W - 186, 48, '', txt(12, FAC.rogan.main)).setOrigin(1, 0));
    this.scoreText = fix(this.add.text(W / 2, 48, '', txt(12, '#fff6dc')).setOrigin(0.5, 0));
    fix(this.add.image(166, 30, 'fauci_face').setScale(2));
    fix(this.add.image(W - 166, 30, 'rogan_face').setScale(2).setFlipX(true));
    this.statusText = fix(this.add.text(W / 2, 96, '', txt(16, '#ffd23f')).setOrigin(0.5));
    this.toastText = fix(this.add.text(W / 2, 128, '', txt(18, '#fff6dc')).setOrigin(0.5).setAlpha(0));
    this.helpText = fix(this.add.text(W / 2, 156, 'MOVE: WASD/ARROWS   ATTACK: SPACE/J   SPECIAL: K   JUMP: SHIFT/L   MUTE: M', txt(12, '#fff6dc')).setOrigin(0.5).setVisible(false));
    this.respawnText = fix(this.add.text(W / 2, 250, '', txt(26, '#ff4d5a')).setOrigin(0.5));
    this.feedTexts = [0, 1, 2, 3].map((i) => fix(this.add.text(W - 10, 72 + i * 16, '', txt(11)).setOrigin(1, 0)));
    this.minimap = fix(this.add.graphics());
    // player card (bottom-left)
    this.card = this.add.container(0, 0).setScrollFactor(0).setDepth(D).setVisible(false);
    const bg = this.add.rectangle(12, 452, 300, 78, 0x14101c, 0.85).setOrigin(0).setStrokeStyle(2, 0xf4e9c9);
    this.cardFrame = this.add.rectangle(20, 460, 62, 62, 0x241a38).setOrigin(0).setStrokeStyle(3, 0x2ec4c6);
    this.cardFace = this.add.image(51, 491, 'fauci_face').setScale(3);
    this.cardName = this.add.text(92, 458, '', txt(16));
    this.cardHp = this.add.graphics();
    this.cardSpecial = this.add.text(92, 500, '', txt(11, '#fff6dc'));
    this.cardSpecialBar = this.add.graphics();
    this.card.add([bg, this.cardFrame, this.cardFace, this.cardName, this.cardHp, this.cardSpecial, this.cardSpecialBar]);
    // round banner
    this.banner = this.add.container(0, 0).setScrollFactor(0).setDepth(D + 10).setVisible(false);
    this.bannerBg = this.add.rectangle(0, 180, W, 120, 0x2ec4c6).setOrigin(0);
    const stripe = this.add.rectangle(0, 186, W, 4, 0x14101c).setOrigin(0);
    const stripe2 = this.add.rectangle(0, 290, W, 4, 0x14101c).setOrigin(0);
    const extra = this.add.text(W / 2, 196, 'EXTRA! EXTRA!', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#14101c' }).setOrigin(0.5, 0);
    this.bannerHead = this.add.text(W / 2, 236, '', { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#14101c', align: 'center' }).setOrigin(0.5);
    this.bannerSub = this.add.text(W / 2, 274, '', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#14101c' }).setOrigin(0.5);
    this.banner.add([this.bannerBg, stripe, stripe2, extra, this.bannerHead, this.bannerSub]);
  }

  buildTitle() {
    const W = STAGE.VIEW_W;
    this.title = this.add.container(0, 0).setScrollFactor(0).setDepth(1900);
    const dim = this.add.rectangle(0, 70, W, STAGE.VIEW_H - 70, 0x14101c, 0.5).setOrigin(0);
    const leftSlab = this.add.rectangle(28, 250, 210, 220, FAC.fauci.hex, 0.85).setOrigin(0).setAngle(-3);
    const rightSlab = this.add.rectangle(W - 238, 250, 210, 220, FAC.rogan.hex, 0.85).setOrigin(0).setAngle(3);
    const fau = this.add.image(112, 470, 'fauci_R', FI.ss).setScale(3).setOrigin(AX / FW, AY / FH);
    const rog = this.add.image(W - 118, 470, 'rogan_L', FI.ss).setScale(3).setOrigin((FW - AX) / FW, AY / FH);
    const fName = this.add.text(133, 262, SATIRE.players.fauci.name, txt(18, '#fff6dc')).setOrigin(0.5, 0);
    const rName = this.add.text(W - 133, 262, SATIRE.players.rogan.name, txt(18, '#fff6dc')).setOrigin(0.5, 0);
    const fMotto = this.add.text(133, 288, SATIRE.factions.fauci.motto, txt(11, '#fff6dc', { wordWrap: { width: 180 }, align: 'center' })).setOrigin(0.5, 0);
    const rMotto = this.add.text(W - 133, 288, SATIRE.factions.rogan.motto, txt(11, '#fff6dc', { wordWrap: { width: 180 }, align: 'center' })).setOrigin(0.5, 0);
    const small = this.add.text(W / 2, 104, 'SIDEWALKS OF', txt(28, '#fff6dc')).setOrigin(0.5);
    const rageShadow = this.add.text(W / 2 + 5, 168, 'RAGE', txt(88, '#d8343f', { strokeThickness: 10 })).setOrigin(0.5).setAngle(-3);
    const rage = this.add.text(W / 2, 162, 'RAGE', txt(88, '#ffd23f', { strokeThickness: 10 })).setOrigin(0.5).setAngle(-3);
    const vs = this.add.text(W / 2, 266, 'TEAM FAUCI  VS  TEAM ROGAN', txt(20, '#ffffff', { strokeThickness: 6 })).setOrigin(0.5);
    const tag = this.add.text(W / 2, 228, SATIRE.tagline, txt(15, '#fff6dc')).setOrigin(0.5);
    const panel = this.add.rectangle(W / 2, 334, 452, 84, 0x14101c, 0.9).setStrokeStyle(2, 0xf4e9c9);
    const blurb = this.add.text(W / 2, 334, SATIRE.titleBlurb.join('\n'), txt(13, '#fff6dc', { align: 'center', lineSpacing: 8, strokeThickness: 0, shadow: {} })).setOrigin(0.5);
    this.titleLive = this.add.text(W / 2, 392, '', txt(13, '#a8f0ea')).setOrigin(0.5);
    this.titlePrompt = this.add.text(W / 2, 424, 'PRESS ENTER OR SPACE  /  TAP TO JOIN', txt(20, '#ffd23f')).setOrigin(0.5);
    const touchUi = document.body.classList.contains('touch-enabled');
    if (touchUi) this.titlePrompt.setText('TAP TO JOIN THE WAR');
    const keys = this.add.text(W / 2, 456, touchUi ? 'D-PAD MOVE · HIT · SPECIAL · JUMP' : 'WASD/ARROWS MOVE · SPACE/J ATTACK · K SPECIAL · SHIFT/L JUMP · M MUTE', txt(11, '#fff6dc')).setOrigin(0.5);
    this.title.add([dim, leftSlab, rightSlab, fau, rog, fName, rName, fMotto, rMotto, small, rageShadow, rage, vs, tag, panel, blurb, this.titleLive, this.titlePrompt, keys]);
    this.tweens.add({ targets: this.titlePrompt, alpha: 0.25, duration: 600, yoyo: true, repeat: -1 });
    this.input.on('pointerdown', () => { if (!this.me) this.sendJoin(); });
  }

  setStatus(s) { this.statusText.setText(s); }

  toast(s, color = '#fff6dc', ms = 2200) {
    this.toastText.setText(s).setColor(color).setAlpha(1);
    this.tweens.killTweensOf(this.toastText);
    this.tweens.add({ targets: this.toastText, alpha: 0, delay: ms, duration: 400 });
  }

  // ------------------------------------------------------------------ frame logic
  frameFor(st, atk, stateT, z, now, type) {
    if (st === ST.KO) return stateT < 260 ? FI.ko0 : FI.ko1;
    if (st === ST.HURT) return FI.hurt;
    if (st === ST.WINDUP) {
      if (atk === AK.SPECIAL) return stateT < ATTACKS.special.windup / 2 ? FI.sw1 : FI.sw2;
      if (atk === AK.JUMPKICK) return FI.jk;
      return atk === AK.LIGHT1 ? FI.l1w : atk === AK.LIGHT2 ? FI.l2w : FI.l3w;
    }
    if (st === ST.STRIKE) {
      if (atk === AK.SPECIAL) return FI.ss;
      if (atk === AK.JUMPKICK) return FI.jk;
      return atk === AK.LIGHT1 ? FI.l1s : atk === AK.LIGHT2 ? FI.l2s : FI.l3s;
    }
    if (st === ST.RECOVER) return atk === AK.SPECIAL ? FI.sr : atk === AK.JUMPKICK ? FI.jump : FI.lr;
    if (z > 2) return FI.jump;
    if (st === ST.WALK) return FI.walk0 + (Math.floor(now / 120) % 4);
    void type;
    return Math.floor(now / 480) % 2 ? FI.idle1 : FI.idle0;
  }

  // interpolated fighter rows at render time
  sampleRows(now) {
    const s = this.snaps;
    if (!s.length) return new Map();
    const delay = this.mode === 'offline' ? 0 : FEEL.INTERP_DELAY_MS;
    const rt = now - delay;
    let i = s.length - 1;
    while (i > 0 && s[i - 1].at > rt) i -= 1;
    const b = s[i];
    const a = i > 0 ? s[i - 1] : b;
    const t = b.at === a.at ? 1 : Phaser.Math.Clamp((rt - a.at) / (b.at - a.at), 0, 1);
    const prev = new Map(a.rows.map((r) => [r[0], r]));
    const out = new Map();
    for (const r of b.rows) {
      const u = unpackRow(r);
      const p = prev.get(r[0]);
      if (p && Math.abs(p[1] - r[1]) < 200) { u.x = lerp(p[1], r[1], t); u.y = lerp(p[2], r[2], t); u.z = lerp(p[3], r[3], t); }
      out.set(u.id, u);
    }
    const latest = s[s.length - 1];
    if (this.me) {
      const mine = latest.rows.find((r) => r[0] === this.me.id);
      if (mine) out.set(this.me.id, { ...unpackRow(mine), latest: true });
    }
    return out;
  }

  update(time, delta) {
    const now = time;
    if (this.mode === 'offline') this.stepOffline(delta);

    // input
    const actions = this.input2.drain();
    if (actions.includes('mute')) this.toast(toggleMute() ? 'MUTED' : 'SOUND ON');
    if (!this.me && (actions.includes('join') || actions.includes('light'))) this.sendJoin();
    const mv = this.input2.move;
    if (this.me) {
      this.sendInput(mv.mx, mv.my);
      for (const a of actions) {
        if (a === 'light' || a === 'special' || a === 'jump') {
          this.sendAction(a);
          if (a === 'jump') play('jump', 0.5);
        }
      }
    }

    const rows = this.sampleRows(now);
    this.shadowGfx.clear();
    this.overlayGfx.clear();
    let meRow = null;
    for (const [id, v] of this.fighters) {
      const r = rows.get(id);
      const spr = v.sprite;
      if (!r || r.state === ST.DEAD) { spr.setVisible(false); v.tag?.setVisible(false); v.bubble?.setVisible(false); continue; }
      const frozen = now < v.freezeUntil;
      let x = r.x;
      let y = r.y;
      // own fighter: client-side prediction for movement, eased back to the server
      if (this.me && id === this.me.id) {
        meRow = r;
        if (!this.pred) this.pred = { x: r.x, y: r.y };
        const free = (r.state === ST.IDLE || r.state === ST.WALK);
        if (free && !frozen) {
          const t = TYPES[v.r.type];
          this.pred.x += mv.mx * MOVE.SPEED_X * t.speed * (delta / 1000);
          this.pred.y += mv.my * MOVE.SPEED_Y * t.speed * (delta / 1000);
          this.pred.y = Phaser.Math.Clamp(this.pred.y, STAGE.FLOOR_TOP, STAGE.FLOOR_BOTTOM);
          this.pred.x = Phaser.Math.Clamp(this.pred.x, 30, STAGE.WIDTH - 30);
        }
        const k = free ? 0.12 : 0.35;
        this.pred.x = lerp(this.pred.x, r.x, k);
        this.pred.y = lerp(this.pred.y, r.y, k);
        if (Math.abs(this.pred.x - r.x) > 160) this.pred.x = r.x;
        x = this.pred.x; y = this.pred.y;
      }
      if (!frozen) {
        const key = `${v.r.type}_${r.facing > 0 ? 'R' : 'L'}`;
        const fr = this.frameFor(r.state, r.atk, r.stateT, r.z, now, v.r.type);
        if (spr.texture.key !== key) {
          spr.setTexture(key, fr);
          spr.setOrigin((r.facing > 0 ? AX : FW - AX) / FW, AY / FH);
        } else spr.setFrame(fr);
        spr.setPosition(x, y - r.z);
        v.x = x; v.y = y;
        // sounds on state transitions
        if (r.state !== v.lastState) {
          const cam = this.cameras.main;
          const vis = x > cam.scrollX - 40 && x < cam.scrollX + STAGE.VIEW_W + 40;
          const mine = this.me && id === this.me.id;
          if (r.state === ST.STRIKE && (vis || mine)) play('swing', mine ? 0.9 : 0.3);
          if (r.state === ST.WINDUP && r.atk === AK.SPECIAL && (mine || vis)) play('charge', mine ? 1 : 0.3);
          v.lastState = r.state;
        }
      }
      spr.setVisible(true);
      spr.setDepth(y);
      if (now < v.flashUntil) spr.setTintFill(0xffffff); else spr.clearTint();
      const blinkKo = r.state === ST.KO && r.stateT > FIGHTER.KO_MS - 600 && Math.floor(now / 80) % 2;
      spr.setAlpha(blinkKo ? 0.15 : r.invuln ? (Math.floor(now / 90) % 2 ? 0.45 : 0.9) : 1);
      // shadow (flat, matte: the only thing on the ground under a fighter)
      const sw = Math.max(18, 34 - r.z / 8);
      this.shadowGfx.fillStyle(0x24242b, 0.6).fillEllipse(x, y + 1, sw * 2, 10);
      // overlay: hp bar when hurt, human marker
      const headY = y - r.z - 150;
      const mine = this.me && id === this.me.id;
      const fc = FAC[v.r.faction];
      if (r.hp < 100 && r.state !== ST.KO) {
        this.overlayGfx.fillStyle(0x14101c, 0.9).fillRect(x - 21, headY + 8, 42, 6);
        this.overlayGfx.fillStyle(r.hp > 35 ? fc.hex : 0xff4d5a, 1).fillRect(x - 20, headY + 9, 40 * (r.hp / 100), 4);
      }
      if (v.r.human) {
        const bob = Math.sin(now / 160) * 3;
        this.overlayGfx.fillStyle(mine ? 0xffffff : fc.hex, 1).fillTriangle(x - 8, headY - 4 + bob, x + 8, headY - 4 + bob, x, headY + 5 + bob);
        if (!v.tag) v.tag = this.add.text(0, 0, '', txt(12)).setOrigin(0.5, 1).setDepth(1560);
        v.tag.setText(mine ? SATIRE.hud.you : `P${id}`).setColor(mine ? '#ffffff' : fc.main).setPosition(x, headY - 6 + bob).setVisible(true);
      }
      // bot barks (cosmetic, client-side)
      if (!v.r.human && now > v.nextBark && r.state !== ST.KO) {
        v.nextBark = now + 6000 + Math.random() * 14000;
        const cam = this.cameras.main;
        if (x > cam.scrollX + 40 && x < cam.scrollX + STAGE.VIEW_W - 40 && Math.random() < 0.5) this.say(v, pick(SATIRE.bubbles[v.r.faction]));
      }
      if (v.bubble) {
        if (now > v.bubbleUntil) v.bubble.setVisible(false);
        else v.bubble.setPosition(x, headY - (v.r.human ? 24 : 2));
      }
    }

    this.updateCamera(meRow, delta);
    this.drawFront(now);
    this.drawHud(meRow, now);
  }

  updateCamera(meRow, delta) {
    const cam = this.cameras.main;
    let tx;
    if (this.me && this.pred) tx = this.pred.x - STAGE.VIEW_W / 2;
    else tx = frontX(this.lineShown) - STAGE.VIEW_W / 2 + Math.sin(this.time.now / 4000) * 160;
    const k = 1 - Math.pow(1 - FEEL.CAMERA_LERP, delta / 16.7);
    cam.scrollX = Phaser.Math.Clamp(lerp(cam.scrollX, tx, this.me ? k : k * 0.3), 0, STAGE.WIDTH - STAGE.VIEW_W);
    this.far.tilePositionX = (cam.scrollX * 0.2) / PIXEL;
    this.mid.tilePositionX = (cam.scrollX * 0.45) / PIXEL;
    void meRow;
  }

  drawFront(now) {
    this.lineShown = lerp(this.lineShown, this.line, 0.1);
    const fx = frontX(this.lineShown);
    const g = this.frontGfx;
    g.clear();
    // dithered light column: teal face on the left, orange on the right
    for (let y = STAGE.FLOOR_TOP - 12; y < STAGE.VIEW_H; y += 6) {
      const off = (y / 6) % 2 ? 3 : 0;
      g.fillStyle(0x2ec4c6, 0.22).fillRect(fx - 24 + off, y, 21, 3);
      g.fillStyle(0xf0842c, 0.22).fillRect(fx + 3 + off, y, 21, 3);
    }
    g.fillStyle(0xfff6dc, 0.5).fillRect(fx - 1, STAGE.FLOOR_TOP - 12, 3, STAGE.VIEW_H);
    // chevrons pointing the way it last moved
    if (this.lastPush) {
      const col = this.lastPush > 0 ? 0x2ec4c6 : 0xf0842c;
      const phase = (now / 120) % 3;
      for (let i = 0; i < 3; i += 1) {
        const cx = fx + this.lastPush * (30 + ((i * 14 + phase * 5) % 42));
        g.fillStyle(col, 0.8).fillTriangle(cx, STAGE.FLOOR_BOTTOM + 4, cx - this.lastPush * 9, STAGE.FLOOR_BOTTOM - 2, cx - this.lastPush * 9, STAGE.FLOOR_BOTTOM + 10);
      }
    }
    this.flag.setX(fx);
  }

  drawHud(meRow, now) {
    const W = STAGE.VIEW_W;
    const g = this.meter;
    g.clear();
    const x0 = 192;
    const w = 576;
    const y = 24;
    const h = 18;
    const ln = this.lineShown;
    const split = x0 + (w * ln) / 100;
    g.fillStyle(0x14101c, 0.85).fillRect(x0 - 4, y - 4, w + 8, h + 8);
    g.fillStyle(0x2ec4c6, 1).fillRect(x0, y, split - x0, h);
    g.fillStyle(0xf0842c, 1).fillRect(split, y, x0 + w - split, h);
    g.fillStyle(0x156e7a, 1).fillRect(x0, y + h - 4, split - x0, 4);
    g.fillStyle(0x9c4a12, 1).fillRect(split, y + h - 4, x0 + w - split, 4);
    for (const q of [25, 50, 75]) g.fillStyle(0x14101c, 0.6).fillRect(x0 + (w * q) / 100 - 1, y, 2, h);
    const danger = ln > 85 || ln < 15;
    if (danger && Math.floor(now / 200) % 2) g.lineStyle(2, 0xff4d5a, 1).strokeRect(x0 - 3, y - 3, w + 6, h + 6);
    else g.lineStyle(2, 0xf4e9c9, 1).strokeRect(x0 - 3, y - 3, w + 6, h + 6);
    const jit = this.time.now - (this.lastHitAt || 0) < 100 ? 2 : 0;
    g.fillStyle(0xffffff, 1).fillRect(split - 3 + jit, y - 6, 6, h + 12);
    g.fillStyle(0x14101c, 1).fillRect(split - 1 + jit, y - 4, 2, h + 8);
    const rs = this.rs;
    this.leftTeam.setText(`${SATIRE.factions.fauci.name}  ${rs.fauciPlayers} HUMAN${rs.fauciPlayers === 1 ? '' : 'S'} + ${rs.fauciBots} BOTS`);
    this.rightTeam.setText(`${rs.roganPlayers} HUMAN${rs.roganPlayers === 1 ? '' : 'S'} + ${rs.roganBots} BOTS  ${SATIRE.factions.rogan.name}`);
    this.scoreText.setText(`ROUNDS  ${this.score.fauci ?? 0} - ${this.score.rogan ?? 0}`);
    // feed fade
    this.feedTexts.forEach((t, i) => { const f = this.feed[i]; t.setAlpha(f ? Math.max(0, 1 - (now - f.t) / 6000) : 0); });
    // minimap strip
    const m = this.minimap;
    m.clear();
    const mx0 = 330;
    const mw = 300;
    const my = 530;
    m.fillStyle(0x14101c, 0.75).fillRect(mx0 - 4, my - 6, mw + 8, 12);
    const cam = this.cameras.main;
    m.lineStyle(1, 0xf4e9c9, 0.8).strokeRect(mx0 + (cam.scrollX / STAGE.WIDTH) * mw, my - 6, (STAGE.VIEW_W / STAGE.WIDTH) * mw, 12);
    for (const v of this.fighters.values()) {
      if (!v.sprite.visible) continue;
      const mine = this.me && v.id === this.me.id;
      m.fillStyle(mine ? 0xffffff : FAC[v.r.faction].hex, 1).fillRect(mx0 + (v.x / STAGE.WIDTH) * mw - 1, my - (mine ? 4 : 2), mine ? 3 : 2, mine ? 8 : 4);
    }
    m.fillStyle(0xffd23f, 1).fillRect(mx0 + (frontX(ln) / STAGE.WIDTH) * mw - 1, my - 7, 2, 14);
    // title live line
    if (!this.me) {
      const humans = rs.fauciPlayers + rs.roganPlayers;
      const live = this.mode === 'online' ? 'LIVE' : this.mode === 'offline' ? 'OFFLINE' : '...';
      this.titleLive.setText(`${live}: ${humans} HUMAN${humans === 1 ? '' : 'S'} · ${rs.fauciBots + rs.roganBots} BOTS FIGHTING · THE LINE IS AT ${Math.round(ln)}`);
      this.title.setVisible(true);
      this.card.setVisible(false);
      this.respawnText.setText('');
      return;
    }
    // player card
    const hp = meRow ? meRow.hp : 0;
    const cg = this.cardHp;
    cg.clear();
    for (let i = 0; i < 10; i += 1) {
      const on = hp > i * 10;
      cg.fillStyle(on ? (hp > 35 ? FAC[this.me.faction].hex : 0xff4d5a) : 0x3a3a44, 1).fillRect(92 + i * 20, 480, 17, 12);
    }
    const sb = this.cardSpecialBar;
    sb.clear();
    const f = this.local ? this.local.fighters.get(this.me.id) : null;
    // special readiness: estimated from the last time we saw our own special start (server owns the real cooldown)
    if (meRow && meRow.atk === AK.SPECIAL && meRow.state === ST.WINDUP) this.specialAt = now;
    const ready = Math.min(1, (now - (this.specialAt || -1e9)) / ATTACKS.special.cooldown);
    void f;
    sb.fillStyle(0x3a3a44, 1).fillRect(92, 516, 200, 6);
    sb.fillStyle(ready >= 1 ? 0xffd23f : 0x8a909c, 1).fillRect(92, 516, 200 * ready, 6);
    this.cardSpecial.setColor(ready >= 1 && Math.floor(now / 300) % 2 ? '#ffd23f' : '#fff6dc').setText(`${SATIRE.players[this.me.faction].special}${this.isTouch ? '' : '  [K]'}`);
    this.respawnText.setText(!meRow || meRow.state === ST.DEAD || meRow.state === ST.KO ? `${SATIRE.hud.ko}. RESPAWNING...` : '');
    void W;
  }
}

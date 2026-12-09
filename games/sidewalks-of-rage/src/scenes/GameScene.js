// The one scene: a live, server-run war you watch from the title screen and join with a key/tap.
// Rendering and input only. Every outcome (hits, KOs, the curve, errands, the bandwagon, rounds) comes from the
// server (Constitution II); if the server is unreachable or on another protocol version, the same simulation runs
// locally (offline vs-bots fallback).
//
// Modules it orchestrates (contracts: specs/007-v3-curve-heroes-skill/client-contracts.md):
//   art/sprites (character sheets), art/stage (the street), art/props (errand props, bandwagon), fx/Fx (effects),
//   ui/Hud (curve chart, player card, title), ui/Select (character select), ui/Input, audio.
import Phaser from 'phaser';
import Client from '../network/Client.js';
import { MESSAGE_TYPES as T, PROTOCOL_VERSION } from '../network/protocol.js';
import { World, unpackRow } from '../shared/sim.js';
import { STAGE, SIM, FEEL, PIXEL, MOVE, ERRANDS, WAGON, DIR } from '../shared/tuning.js';
import { TYPES, HEROES, RUNNERS, ST, AK, HF, RF, SB, STATUSES, ZONE_KINDS, PROJ_KINDS } from '../shared/roster.js';
import { buildSheet, buildPortrait, FW, FH, AX, AY, COLS, FRAMES, FI } from '../art/sprites.js';
import { frameFor, facingTransform } from '../art/frames.js';
import { createStage } from '../art/stage/index.js';
import { buildProp, buildWagon, buildGoal } from '../art/props.js';
import Fx from '../fx/Fx.js';
import Hud from '../ui/Hud.js';
import Select from '../ui/Select.js';
import Input from '../ui/Input.js';
import Bubbles, { PRIO } from '../ui/Bubbles.js';
import { audio } from '../audio/index.js';
import { SATIRE, TYPE_INFO, pick, line, koStamp } from '../content/satire.js';

const FAC = { fauci: { main: '#2ec4c6', dark: '#156e7a', light: '#a8f0ea', hex: 0x2ec4c6 }, rogan: { main: '#f0842c', dark: '#9c4a12', light: '#ffc27a', hex: 0xf0842c } };
const FONT = '"Courier New", Courier, monospace';
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = Phaser.Math.Clamp;
const STORE_KEY = 'sor.picks.v3';
// statuses that take control away, so local movement prediction must not run
const NO_PREDICT = SB.horse | SB.quarantine | SB.hijack;
const STATUS_TOAST = {
  silence: 'MUFFLED: NO SPECIALS FOR A BIT', hijack: 'HIJACKED: YOUR HITS HURT YOUR OWN TEAM', horse: 'HORSE MODE: NO CONTROL',
  quarantine: 'QUARANTINED: MASH TO BREAK OUT', flat: 'FLATTENED: SLOW, NO JUMP, NO DODGE', meterFreeze: 'ACCOUNT FROZEN: NO SPECIAL METER',
  hedged: 'HEDGED: SLOW, NO SPECIALS. WALK OUT OF THE CLOUD'
};
const STATUS_SFX = { horse: 'st_horse', quarantine: 'st_quarantine', silence: 'st_silence', hijack: 'st_hijack', flat: 'st_flat', meterFreeze: 'st_freeze', hedged: 'st_hedged' };

export default class GameScene extends Phaser.Scene {
  constructor() { super('GameScene'); }

  create() {
    this.cameras.main.setBounds(0, 0, STAGE.WIDTH, STAGE.VIEW_H);
    this.isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    this.input2 = new Input(this);
    this.sheetMeta = {};
    this.buildQueue = [...HEROES.fauci, ...HEROES.rogan, ...RUNNERS.fauci, ...RUNNERS.rogan];
    this.ensureSheet('fauci');
    this.ensureSheet('rogan');
    this.stage = createStage(this, { quality: this.isTouch ? 'low' : 'high' });
    this.groundGfx = this.add.graphics().setDepth(4);     // team rings and shadows
    this.overGfx = this.add.graphics().setDepth(1600);    // hp bars, markers
    this.fx = new Fx(this);
    this.bubbles = new Bubbles(this);
    this.hud = new Hud(this, { touch: this.isTouch });
    this.select = new Select(this, { onChoose: (type, confirm) => this.onChoose(type, confirm) });
    this.fighters = new Map(); // id → view
    this.roster = new Map();
    this.snaps = [];
    this.world = { width: STAGE.WIDTH, base: STAGE.BASE_X, goal: ERRANDS.GOAL, props: [] };
    this.propViews = [];
    this.curve = 50;
    this.stakes = 1;
    this.errands = { fauci: 0, rogan: 0 };
    this.wagon = { x: STAGE.WIDTH / 2, rider: 0, locked: false };
    this.rs = { fauciPlayers: 0, roganPlayers: 0, fauciBots: 0, roganBots: 0 };
    this.score = { fauci: 0, rogan: 0, season: 2 };
    this.me = null; // {id, faction, type}
    this.joinPending = false;
    this.pred = null;
    this.mode = 'connecting';
    this.status = '';
    this.lastInputSent = { mx: 9, my: 9, b: 9, t: 0 };
    this.lastPickSent = 0;
    this.tagAt = new Map();
    this.nextAmbientAt = 4000;   // global ration for idle chatter (see say / Bubbles)
    this.curveTrail = [];        // [time, curve] samples for the 'winning' / 'losing' lines
    this.nextSwingAt = 9000;
    this.picks = this.loadPicks();
    this.buildWorldObjects();
    this.connect();
    this.cameras.main.scrollX = STAGE.WIDTH / 2 - STAGE.VIEW_W / 2;
    audio.music.setScene('title');
    const unlock = () => audio.unlock();
    this.input.on('pointerdown', () => { unlock(); if (!this.me && !this.select.isOpen) this.sendJoin(); });
    this.input.keyboard.on('keydown', unlock);
  }

  // ------------------------------------------------------------------ textures
  ensureSheet(type) {
    const key = `ch_${type}`;
    if (this.textures.exists(key)) return key;
    const { canvas, meta } = buildSheet(type);
    const tex = this.textures.addCanvas(key, canvas);
    for (let i = 0; i < FRAMES.length; i += 1) tex.add(i, 0, (i % COLS) * FW, Math.floor(i / COLS) * FH, FW, FH);
    this.sheetMeta[type] = meta;
    if (!this.textures.exists(`face_${type}`)) this.textures.addCanvas(`face_${type}`, buildPortrait(type));
    return key;
  }

  buildWorldObjects() {
    // the bandwagon
    const w = buildWagon();
    this.wagonArt = w;
    const tex = this.textures.addCanvas('wagon', w.sheet);
    const cols = Math.round(w.sheet.width / w.fw);
    const rows = Math.round(w.sheet.height / w.fh);
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) tex.add(r * 100 + c, 0, c * w.fw, r * w.fh, w.fw, w.fh);
    this.wagonSprite = this.add.sprite(STAGE.WIDTH / 2, STAGE.WAGON_Y, 'wagon', 0).setScale(PIXEL).setOrigin(w.ax / w.fw, w.ay / w.fh).setDepth(STAGE.WAGON_Y - 1);
    this.wagonLabel = this.add.text(0, 0, '', this.txt(12, '#ffd23f')).setOrigin(0.5, 1).setDepth(1610);
    // goal arches at the HQ doors (the ENEMY's bandwagon has to reach yours)
    for (const fac of ['fauci', 'rogan']) {
      const g = buildGoal(fac);
      this.textures.addCanvas(`goal_${fac}`, g.canvas);
      this.add.image(STAGE.BASE_X[fac], STAGE.FLOOR_TOP + 30, `goal_${fac}`).setScale(PIXEL).setOrigin(g.ax / g.canvas.width, g.ay / g.canvas.height).setDepth(STAGE.FLOOR_TOP - 2);
    }
    // errand prop textures
    for (const fac of ['fauci', 'rogan']) {
      for (let kind = 0; kind < 4; kind += 1) {
        const p = buildProp(fac, kind);
        this.textures.addCanvas(`prop_${fac}_${kind}_r`, p.ready);
        this.textures.addCanvas(`prop_${fac}_${kind}_u`, p.used);
        (this.propArt ||= {})[`${fac}_${kind}`] = p;
      }
    }
  }

  setWorld(info) {
    this.world = info;
    for (const v of this.propViews) { v.img.destroy(); v.label.destroy(); }
    this.propViews = [];
    for (const p of info.props || []) {
      const art = this.propArt[`${p.faction}_${p.kind}`];
      const img = this.add.image(p.x, p.y, `prop_${p.faction}_${p.kind}_r`).setScale(PIXEL).setOrigin(art.ax / art.w, art.ay / art.h).setDepth(p.y - 1);
      const label = this.add.text(p.x, p.y - art.h * PIXEL - 4, '', this.txt(11, FAC[p.faction].light)).setOrigin(0.5, 1).setDepth(1605)
        .setPadding(4, 2, 4, 1).setBackgroundColor('#14101cc8'); // a dark pill: readable over busy shop signs
      this.propViews.push({ p, img, label, ready: true, nameAt: 0, name: '' });
    }
  }

  txt(size, color = '#fff6dc', extra = {}) {
    return { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#14101c', strokeThickness: Math.max(3, Math.round(size / 4)), ...extra };
  }

  loadPicks() {
    try { return JSON.parse(window.localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; }
  }

  savePick(type) {
    this.picks[TYPES[type].faction] = type;
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(this.picks)); } catch { /* private mode */ }
  }

  // ------------------------------------------------------------------ network
  connect() {
    const url = Client.defaultUrl();
    this.client = new Client({
      url,
      onOpen: () => {
        this.welcomed = false;
        // a server that never answers our HELLO is running another protocol version
        this.time.delayedCall(3500, () => { if (this.mode === 'connecting' && this.client.open && !this.welcomed) this.goOffline('SERVER IS UPDATING. PLAYING THE LOCAL WAR.'); });
      },
      onClose: () => {
        if (this.mode === 'offline') return;
        if (this.mode === 'online' && this.me) this.hud.toast('LOST THE SERVER. RECONNECTING...', '#ff4d5a');
        this.dropMe();
        this.mode = 'connecting';
        this.retries = (this.retries || 0) + 1;
        if (this.retries >= 3) this.goOffline('SERVER UNREACHABLE. PLAYING THE LOCAL WAR.');
        else this.time.delayedCall(1500, () => this.client.connect());
      }
    });
    const c = this.client;
    c.on(T.WELCOME, (p) => { if (p.v !== PROTOCOL_VERSION) return; this.welcomed = true; this.retries = 0; this.mode = 'online'; this.status = ''; this.setWorld(p.world); });
    c.on(T.SNAPSHOT, (p) => { if (this.welcomed) this.onSnapshot(p); });
    c.on(T.ROSTER, (p) => { if (this.welcomed) this.onRoster(p.fighters || []); });
    c.on(T.ROUND_STATE, (p) => { this.rs = p; });
    c.on(T.GLOBAL_SCORE, (p) => { this.score = p; });
    c.on(T.PLAYER_ID, (p) => this.onJoined(p));
    c.on(T.FACTION_ASSIGNED, () => {});
    c.on(T.HIT, (p) => this.onHit(p));
    c.on(T.KO, (p) => this.onKo(p));
    c.on(T.EVENT, (p) => this.onEvent(p));
    c.on(T.ROUND_END, (p) => this.onRoundEnd(p));
    c.on(T.ERROR, (p) => {
      if (p.reason === 'version' || /REFRESH/.test(String(p.reason))) { this.goOffline('NEW VERSION IS OUT: REFRESH THE PAGE. (LOCAL WAR MEANWHILE)'); return; }
      this.joinPending = false;
      this.hud.toast(p.reason === 'full' ? 'SERVER FULL. WATCHING INSTEAD.' : String(p.reason), '#ff4d5a');
    });
    this.status = 'CONNECTING TO THE WAR...';
    c.connect();
    this.time.delayedCall(7000, () => { if (this.mode === 'connecting') this.goOffline('SERVER UNREACHABLE. PLAYING THE LOCAL WAR.'); });
  }

  dropMe() {
    this.me = null;
    this.pred = null;
    this.joinPending = false;
    if (this.select.isOpen) this.select.close();
  }

  goOffline(why) {
    if (this.mode === 'offline') return;
    this.mode = 'offline';
    this.dropMe();
    try { this.client.disconnect(); } catch { /* ignore */ }
    for (const v of this.fighters.values()) this.destroyView(v);
    this.fighters.clear();
    this.roster.clear();
    this.snaps = [];
    this.local = new World();
    this.local.intermission = 4500;
    this.localAcc = 0;
    this.setWorld(this.local.worldInfo());
    this.onRoster(this.local.roster());
    this.status = why;
  }

  stepOffline(dt) {
    const w = this.local;
    this.localAcc += Math.min(dt, 200);
    let n = 0;
    while (this.localAcc >= SIM.STEP_MS) {
      this.localAcc -= SIM.STEP_MS;
      n += 1;
      for (const e of w.step(SIM.STEP_MS)) {
        if (e.type === 'HIT') this.onHit(e);
        else if (e.type === 'KO') this.onKo(e);
        else if (e.type === 'EVENT') this.onEvent(e);
        else if (e.type === 'ROUND_END') { this.score = { ...w.score, season: 0 }; this.onRoundEnd(e); }
      }
      if (w.rosterDirty) { w.rosterDirty = false; this.onRoster(w.roster()); }
    }
    if (n) {
      this.rs = w.roundState();
      this.score = { ...w.score, season: 0 };
      this.onSnapshot(w.snapshot());
    }
  }

  sendJoin() {
    if (this.me || this.joinPending) return;
    audio.unlock();
    if (this.mode === 'online') { this.joinPending = true; this.client.join('', this.picks, false); }
    else if (this.mode === 'offline') {
      const f = this.local.addHuman('', this.picks, true);
      if (f) { this.onRoster(this.local.roster()); this.onJoined({ id: f.id, faction: f.faction, type: f.type }); }
    }
  }

  sendInput(mx, my, b) {
    if (this.mode === 'offline') { this.local.setInput(this.me.id, mx, my, b); return; }
    const now = this.time.now;
    const L = this.lastInputSent;
    if (Math.abs(mx - L.mx) > 0.05 || Math.abs(my - L.my) > 0.05 || b !== L.b || now - L.t > 250) {
      this.client.input(Math.round(mx * 100) / 100, Math.round(my * 100) / 100, b);
      this.lastInputSent = { mx, my, b, t: now };
    }
  }

  sendAction(a) {
    if (this.mode === 'offline') this.local.action(this.me.id, a);
    else this.client.action(a);
  }

  sendPick(type, go) {
    if (!this.me) return;
    if (this.mode === 'offline') { this.local.setPick(this.me.id, type, go); if (this.local.rosterDirty) { this.local.rosterDirty = false; this.onRoster(this.local.roster()); } } else this.client.pick(type, go);
  }

  // Character select callback: a highlight is a provisional pick; confirm locks it in (and sends you in when joining).
  onChoose(type, confirm) {
    if (!this.me || !TYPES[type] || TYPES[type].faction !== this.me.faction) return;
    const now = this.time.now;
    if (confirm) {
      this.savePick(type);
      this.sendPick(type, true);
      audio.sfx('select_pick');
      this.select.close();
      this.pickedThisLife = true;
    } else if (now - this.lastPickSent > 120) {
      this.lastPickSent = now;
      this.sendPick(type, false);
      audio.sfx('select_move', { vol: 0.6 });
    } else this.queuedPick = type;
  }

  // ------------------------------------------------------------------ server messages
  onRoster(list) {
    const seen = new Set();
    for (const r of list) {
      seen.add(r.id);
      const old = this.roster.get(r.id);
      this.roster.set(r.id, r);
      let v = this.fighters.get(r.id);
      if (!v) {
        v = this.makeView(r);
        this.fighters.set(r.id, v);
        if (r.human && this.rosterReady && (!this.me || r.id !== this.me.id)) this.meeting('join', r);
      } else if (old && old.type !== r.type) {
        v.r = r;
        v.sprite.setTexture(this.ensureSheet(r.type), 0);
      } else v.r = r;
      if (this.me && r.id === this.me.id) this.me.type = r.type;
    }
    for (const [id, v] of this.fighters) {
      if (seen.has(id)) continue;
      if (v.r.human && this.rosterReady) this.meeting('leave', v.r);
      this.destroyView(v);
      this.fighters.delete(id);
      this.roster.delete(id);
    }
    this.rosterReady = true;
  }

  meeting(kind, r) {
    const name = r.name || `P${r.id}`;
    const tpl = pick(kind === 'join' ? SATIRE.meeting.joins : SATIRE.meeting.leaves) || SATIRE.meeting[kind];
    this.hud.toast(tpl.replace('{name}', name).toUpperCase(), FAC[r.faction].light, 2400);
    audio.sfx(kind);
  }

  makeView(r) {
    const sprite = this.add.sprite(0, -400, this.ensureSheet(r.type), 0).setScale(PIXEL).setOrigin(AX / FW, AY / FH).setVisible(false);
    return { id: r.id, r, sprite, tag: null, bubbleTop: 0, nextHitLine: 0, freezeUntil: 0, jitterUntil: 0, lastState: -1, lastAtk: 0, hurtAlt: 0, nextBark: this.time.now + 2500 + Math.random() * 9000, x: 0, y: 0, headX: 0, headY: 0, top: 0, lastMask: 0 };
  }

  destroyView(v) {
    v.sprite.destroy();
    v.tag?.destroy();
    this.bubbles.drop(v);
    this.fx.dropFighter(v.id);
  }

  onSnapshot(p) {
    this.snaps.push({ at: this.time.now, t: p.t, rows: p.f });
    if (this.snaps.length > 30) this.snaps.shift();
    if (p.c !== this.curve && this.time.now - (this.curveSfxAt || 0) > 260 && Math.abs(p.c - this.curve) >= 0.8) {
      this.curveSfxAt = this.time.now;
      audio.sfx(p.c > this.curve ? 'curve_up' : 'curve_down', { vol: 0.25 });
    }
    this.curve = p.c;
    this.stakes = p.k || 1;
    this.errands = { fauci: p.e[0], rogan: p.e[1] };
    this.wagon = { x: p.w[0], rider: p.w[1], locked: Boolean(p.w[2]) };
    this.propState = p.o;
    this.zones = p.z;
    this.projectiles = p.p;
    this.paused = Boolean(p.pz);
  }

  onJoined(p) {
    this.joinPending = false;
    this.me = { id: p.id, faction: p.faction, type: p.type };
    this.pred = null;
    this.pickedThisLife = false;
    this.hud.setTitleVisible(false);
    this.hud.toast(`DRAFTED: ${SATIRE.factions[p.faction].name}`, FAC[p.faction].main, 2600);
    this.select.open({ faction: p.faction, current: p.type, mode: 'join', ms: SIM.PICK_MS });
    this.selectOpenedAt = this.time.now;
    this.selectMs = SIM.PICK_MS;
    audio.sfx('join');
    audio.music.setScene('select');
  }

  viewFor(id) { return this.fighters.get(id); }
  onScreen(x, pad = 60) { const cam = this.cameras.main; return x > cam.scrollX - pad && x < cam.scrollX + STAGE.VIEW_W + pad; }
  pan(x) { return clamp((x - (this.cameras.main.scrollX + STAGE.VIEW_W / 2)) / (STAGE.VIEW_W / 2), -1, 1); }

  onHit(p) {
    const a = this.viewFor(p.a);
    const v = this.viewFor(p.v);
    const now = this.time.now;
    const f = p.f;
    const heavy = Boolean(f & (HF.HEAVY | HF.COUNTER | HF.KO | HF.GUARD_BREAK));
    const soft = Boolean(f & (HF.BLOCKED | HF.PARRY));
    const mine = Boolean(this.me && (p.a === this.me.id || p.v === this.me.id));
    const x = v ? v.x : p.x;
    const y = v ? v.y : p.y;
    const fac = a ? a.r.faction : (v ? (v.r.faction === 'fauci' ? 'rogan' : 'fauci') : 'fauci');
    const dir = a ? Math.sign(x - a.x) || 1 : 1;
    if (!(f & HF.GRAB)) {
      const stop = soft ? 40 : heavy ? FEEL.HITSTOP_HEAVY_MS : FEEL.HITSTOP_MS;
      if (a && !(f & HF.PROJECTILE)) a.freezeUntil = now + stop;
      if (v) { v.freezeUntil = now + stop; v.jitterUntil = now + stop + 60; v.hurtAlt ^= 1; }
    }
    const vis = this.onScreen(x);
    if (vis || mine) {
      this.fx.hit({ x, y, dir, dmg: p.d, flags: f, faction: fac, mine, victim: p.v, toMe: Boolean(this.me && p.v === this.me.id) });
      const vol = mine ? 1 : 0.4;
      const o = { vol, pan: this.pan(x) };
      if (f & HF.PARRY) audio.sfx('parry', o);
      else if (f & HF.GUARD_BREAK) audio.sfx('guard_break', o);
      else if (f & HF.BLOCKED) audio.sfx('block', o);
      else if (f & HF.KO) audio.sfx('hit_heavy', o);
      else if (f & HF.COUNTER) audio.sfx('hit_counter', o);
      else if (f & HF.GRAB) audio.sfx('hit_light', { ...o, vol: vol * 0.5, rate: 1.3 });
      else audio.sfx(f & HF.HEAVY ? 'hit_heavy' : 'hit_light', o);
      if (mine && !soft) this.cameras.main.shake(FEEL.SHAKE_MS, heavy ? FEEL.SHAKE_HEAVY_AMT : FEEL.SHAKE_AMT);
      else if (heavy && !soft && vis) this.cameras.main.shake(FEEL.SHAKE_MS * 0.7, FEEL.SHAKE_AMT);
    }
    // the special's own word, once per victim
    if (a && v && (f & HF.SPECIAL) && !soft && !(f & HF.KO) && p.d >= 0) {
      const key = `${p.a}:${p.v}`;
      if (now - (this.tagAt.get(key) || 0) > 900) {
        this.tagAt.set(key, now);
        const tag = pick(TYPE_INFO[a.r.type]?.stamps);
        if (tag && vis) this.fx.callout(x, y - 150, tag, FAC[fac].light);
        if (vis || mine) audio.sfx(`sp_${a.r.type}_hit`, { vol: mine ? 0.9 : 0.5, pan: this.pan(x) });
      }
    }
    // skill callouts (owner item 4: make skill visible), only for hits involving the local player (item 8: calm screen)
    if (mine && vis && !(f & HF.KO)) {
      const kind = f & HF.PARRY ? 'parry' : f & HF.GUARD_BREAK ? 'guardBreak' : f & HF.COUNTER ? 'counter' : (f & HF.BACK) && !(f & HF.BLOCKED) ? 'back' : null;
      const list = kind ? SATIRE.callouts?.[kind] : null;
      if (list && list.length && now - (this.skillCalloutAt || 0) > 450) {
        this.skillCalloutAt = now;
        this.fx.callout(x, y - 178, pick(list).toUpperCase(), kind === 'parry' ? '#a8f0ea' : kind === 'guardBreak' ? '#ff4d5a' : '#ffd23f');
      }
    }
    // a boast after a clean counter / heavy hit / parry (rationed per fighter)
    if (a && vis && !(f & HF.KO) && now > a.nextHitLine && ((f & (HF.COUNTER | HF.GUARD_BREAK)) || ((f & HF.HEAVY) && !soft))) {
      const own = Boolean(this.me && p.a === this.me.id);
      if (own || Math.random() < 0.3) { a.nextHitLine = now + 7000; this.say(a, line(a.r.type, 'hit')); }
    }
    if (v && vis && (f & HF.PARRY) && now > v.nextHitLine) { v.nextHitLine = now + 7000; if ((this.me && p.v === this.me.id) || Math.random() < 0.4) this.say(v, line(v.r.type, 'hit')); }
    if (mine && this.me && p.v === this.me.id && (f & HF.BLOCKED) && !(f & HF.PARRY) && !this.taughtParry) {
      this.taughtParry = true;
      this.hud.toast('BLOCKED. TAP BLOCK JUST BEFORE THE HIT TO PARRY!', '#a8f0ea', 2600);
    }
  }

  onKo(p) {
    const a = this.viewFor(p.a);
    const v = this.viewFor(p.v);
    const fac = a ? a.r.faction : (v && v.r.faction === 'fauci' ? 'rogan' : 'fauci');
    const x = v ? v.x : p.x;
    const y = v ? v.y : p.y;
    const mineKill = Boolean(this.me && p.a === this.me.id);
    const mineDeath = Boolean(this.me && p.v === this.me.id);
    const vis = this.onScreen(x);
    if (vis || mineKill || mineDeath) {
      this.fx.ko({ x, y, faction: fac, word: (a ? koStamp(a.r.type) : pick(SATIRE.koStamps)).toUpperCase(), victim: p.v, mine: mineKill || mineDeath });
      audio.sfx('ko', { vol: mineKill || mineDeath ? 1 : 0.45, pan: this.pan(x) });
      if (p.how === 'booster') audio.sfx('sp_fauci_hit', { vol: 0.9, pan: this.pan(x) });
    }
    if (a && this.onScreen(a.x)) this.say(a, line(a.r.type, 'ko', v ? v.r.type : null), { prio: mineKill ? PRIO.MINE : mineDeath ? PRIO.EVENT : undefined });
    if (v && vis && (mineDeath || Math.random() < 0.45)) this.say(v, line(v.r.type, 'ouch'));
    if (a && v) this.hud.feed(`${this.nameOf(a)} ${pick(SATIRE.feedVerbs)} ${this.nameOf(v)}`.toUpperCase(), FAC[a.r.faction].main);
    if (mineKill) audio.music.sting('ko_big');
  }

  nameOf(v) {
    if (this.me && v.id === this.me.id) return 'YOU';
    const n = TYPE_INFO[v.r.type]?.name || v.r.type;
    return v.r.human ? `${v.r.name || `P${v.id}`} (${n})` : n;
  }

  onEvent(e) {
    const v = e.id ? this.viewFor(e.id) : null;
    const mine = Boolean(this.me && e.id === this.me.id);
    const vis = v ? this.onScreen(v.x) : true;
    const o = v ? { vol: mine ? 1 : 0.4, pan: this.pan(v.x) } : { vol: 0.6 };
    switch (e.k) {
      case 'special':
        if (!v || !(vis || mine)) break;
        this.fx.special({ x: v.x, y: v.y, facing: v.facing || 1, type: v.r.type, faction: v.r.faction });
        this.say(v, line(v.r.type, 'special'), { loud: true });
        audio.sfx('special_start', { ...o, vol: o.vol * 0.6 });
        audio.sfx(`sp_${v.r.type}`, o);
        break;
      case 'dodge': if (v && (vis || mine)) { audio.sfx('dodge', o); this.fx.event('dodge', { x: v.x, y: v.y, facing: v.facing || 1, faction: v.r.faction }); } break;
      case 'dodged': if (v && mine) this.fx.callout(v.x, v.y - 150, pick(SATIRE.callouts.dodge).toUpperCase(), '#a8f0ea'); break;
      case 'jump': if (v && (vis || mine)) audio.sfx('jump', { ...o, vol: o.vol * 0.7 }); break;
      case 'tech': if (v && (vis || mine)) { audio.sfx('tech', o); this.fx.event('tech', { x: v.x, y: v.y, faction: v.r.faction }); if (mine) this.fx.callout(v.x, v.y - 150, pick(SATIRE.callouts.tech).toUpperCase(), '#ffd23f'); } break;
      case 'grab': { const t = this.viewFor(e.v); if (v && (vis || mine)) { audio.sfx('grab', o); this.fx.event('grab', { x: t ? t.x : v.x, y: v.y, faction: v.r.faction }); } if (this.me && e.v === this.me.id) this.hud.toast('GRABBED! MASH ANY BUTTON!', '#ff4d5a', 1400); break; }
      case 'release': { const t = this.viewFor(e.v); if (t && this.onScreen(t.x)) this.fx.callout(t.x, t.y - 150, pick(SATIRE.callouts.grabEscape).toUpperCase(), '#ffd23f'); break; }
      case 'throw': if (v && (vis || mine)) { audio.sfx('throw', o); this.fx.event('throw', { x: v.x, y: v.y, facing: v.facing || 1, faction: v.r.faction }); } break;
      case 'counter': if (v && (vis || mine)) { audio.sfx('parry', o); this.fx.event('counter', { x: v.x, y: v.y, faction: v.r.faction }); } break;
      case 'slam': if (this.onScreen(e.x, 200)) { audio.sfx('knockdown', { vol: 0.8, pan: this.pan(e.x) }); this.fx.event('slam', { x: e.x, y: e.y, r: e.r, faction: v ? v.r.faction : 'fauci' }); this.cameras.main.shake(140, FEEL.SHAKE_HEAVY_AMT); } break;
      case 'boom': {
        if (!this.onScreen(e.x, 220)) break;
        const kind = ZONE_KINDS[e.zk] || 'mark';
        this.fx.event('boom', { kind, x: e.x, y: e.y, r: e.r, n: e.n, zone: e.z });
        audio.sfx(kind === 'housemark' ? 'st_quarantine' : kind === 'freezemark' ? 'st_freeze' : kind === 'caveat' ? 'sp_hank_hit' : 'knockdown', { vol: 0.8, pan: this.pan(e.x) });
        if (e.n) this.cameras.main.shake(110, FEEL.SHAKE_AMT);
        break;
      }
      case 'status':
        if (v && (vis || mine) && STATUS_SFX[e.s]) audio.sfx(STATUS_SFX[e.s], o);
        if (mine && STATUS_TOAST[e.s]) this.hud.toast(STATUS_TOAST[e.s], '#ff4d5a', 2200);
        break;
      case 'debunk': { // D11: a Rodgers EXPRESS CERTAINTY charge blew a Hank caveat cloud away
        const dx = e.x ?? (v ? v.x : 0); const dy = e.y ?? (v ? v.y : 0);
        if (this.onScreen(dx, 200)) {
          this.fx.event('dispel', { x: dx, y: dy, zone: e.z, id: e.id });
          this.fx.callout(dx, dy - 170, pick(SATIRE.callouts.debunk || ['NUANCE: DEBUNKED', 'CAVEATS: DELETED', 'TL;DW', 'SOURCE: VIBES']).toUpperCase(), '#ffd23f');
          audio.sfx('dispel', { vol: 0.9, pan: this.pan(dx) });
        }
        break;
      }
      case 'stumble': // D11: a Rodgers EXPRESS CERTAINTY charge whiffed and faceplanted (a punish window)
        if (v && (vis || mine)) this.fx.callout(v.x, v.y - 170, pick(SATIRE.callouts.stumble || ['FACEPLANT!', 'CITATION NEEDED', 'SOURCE: TRUST ME', 'RESEARCH: INCONCLUSIVE']).toUpperCase(), '#ffd23f');
        break;
      case 'boxhit': if (v && vis) this.fx.event('boxhit', { id: e.id, x: v.x, y: v.y }); break;
      case 'use': if (v && mine) audio.sfx('errand_start', o); break;
      case 'errand': {
        if (!v) break;
        const prop = (this.world.props || [])[e.p];
        const txt = prop ? pick(SATIRE.errands[e.fac][prop.kind].done) : '+1';
        if (vis || mine) { this.fx.event('errand', { x: v.x, y: v.y, faction: e.fac, n: e.n }); audio.sfx(`errand_done_${e.fac}`, o); this.say(v, Math.random() < 0.35 ? txt : (line(v.r.type, 'errand') || txt)); }
        if (mine) this.hud.toast(`ERRAND ${e.n}/${this.world.goal}: ${txt.toUpperCase()}`, FAC[e.fac].light, 2000);
        else if (e.n === this.world.goal - 3) this.hud.toast(`${SATIRE.factions[e.fac].name}: 3 ERRANDS FROM WINNING!`, FAC[e.fac].main, 2400);
        break;
      }
      case 'mount':
        audio.sfx('wagon_mount', { vol: 0.8 });
        audio.music.setWagon(e.fac);
        this.hud.toast(`${SATIRE.factions[e.fac].name} IS ON THE BANDWAGON!`, FAC[e.fac].main, 1800);
        if (v) { this.fx.event('mount', { x: v.x, y: v.y, faction: e.fac }); this.say(v, line(v.r.type, 'wagon') || pick(SATIRE.wagonHud.rolling), { prio: PRIO.EVENT }); v.nextWagonLine = this.time.now + 6000; }
        break;
      case 'dismount':
        audio.music.setWagon(null);
        if (e.hit) { audio.sfx('wagon_dismount', { vol: 0.8 }); if (v && vis) { this.fx.callout(v.x, v.y - 150, pick(SATIRE.wagonHud.knocked).toUpperCase(), '#ffd23f'); this.fx.event('dismount', { x: v.x, y: v.y, faction: v.r.faction }); } }
        break;
      case 'promote':
        if (v) { this.ensureSheet(e.t); if (vis || mine) { this.fx.event('promote', { x: v.x, y: v.y, faction: v.r.faction }); audio.sfx('promote', o); this.say(v, line(v.r.type, 'promote') || pick(SATIRE.promote[v.r.faction]), { prio: PRIO.EVENT }); } }
        if (mine) { audio.music.sting('promote'); this.hud.toast(`PROMOTED: ${TYPE_INFO[e.t].name}!`, '#ffd23f', 2600); }
        break;
      case 'spawn': if (v && (vis || mine)) { this.fx.event('spawn', { x: v.x, y: v.y, faction: v.r.faction }); if (mine) audio.sfx('spawn'); if (mine || Math.random() < 0.25) this.say(v, line(v.r.type, 'spawn')); } break;
      default:
    }
  }

  onRoundEnd(p) {
    const winner = p.winner;
    const route = p.route || 'curve';
    audio.music.setWagon(null);
    audio.music.sting(route ? `win_${winner}_${route}` : `win_${winner}`);
    audio.sfx(winner === 'fauci' ? 'pots' : 'honk', { vol: 0.8 });
    const routeName = route === 'curve' ? SATIRE.curve.label : route === 'errands' ? SATIRE.errandsHud[winner] : SATIRE.wagonHud.label;
    this.hud.banner({
      winner, route, headline: pick(SATIRE.roundWin[winner][route]).toUpperCase(),
      sub: `${SATIRE.factions[winner].name} WINS BY ${String(routeName).toUpperCase()}   ·   ROUNDS ${this.score.fauci ?? 0} - ${this.score.rogan ?? 0}`
    });
    this.time.delayedCall(4300, () => { this.hud.toast(pick(SATIRE.roundStart).toUpperCase(), '#ffd23f', 2200); audio.music.sting('round_start'); });
  }

  // ------------------------------------------------------------------ speech
  // Who gets a bubble is rationed by Bubbles (max 3, no overlap). Priority: my own fighter > lines about me > special
  // shouts > fighters near me (or near the middle of the screen while spectating) > everyone else.
  say(view, text, { prio, loud = false } = {}) {
    if (!text || !view || !this.onScreen(view.x, -20)) return false;
    const mine = Boolean(this.me && view.id === this.me.id);
    let p = prio;
    if (p === undefined) {
      const cam = this.cameras.main;
      const focus = this.me && this.pred ? this.pred.x : cam.scrollX + STAGE.VIEW_W / 2;
      p = mine ? PRIO.MINE : loud ? PRIO.SHOUT : Math.abs(view.x - focus) < 300 ? PRIO.NEAR : PRIO.AMBIENT;
    }
    const shown = this.bubbles.say(view, text, { prio: p, loud, mine });
    if (shown) audio.blip(view.id * 7 + view.r.type.length * 13, Math.min(8, Math.ceil(text.length / 5)));
    return shown;
  }

  // Lines about the state of the war: when the curve has swung hard, someone on the winning side gloats or someone on
  // the losing side grumbles. Also announces each doubling of the stakes ("exponential growth").
  updateChatter(now) {
    const trail = this.curveTrail;
    if (!trail.length || now - trail[trail.length - 1][0] > 1000) { trail.push([now, this.curve]); if (trail.length > 8) trail.shift(); }
    // the sim's multiplier grows smoothly; players are told about each DOUBLING (x2, x4, x8, x16)
    const level = this.stakesLevel();
    if (level !== this.lastStakes) {
      if (this.lastStakes !== undefined && level > this.lastStakes) { this.hud.toast(`EXPONENTIAL x${level}: ${pick(SATIRE.curve.stakes)}`.toUpperCase(), '#ffd23f', 3200); audio.sfx('stakes', { vol: 0.8 }); audio.music.sting(`stakes_${Math.min(16, level)}`); }
      this.lastStakes = level;
    }
    if (now < this.nextSwingAt || trail.length < 6 || this.paused) return;
    const d = this.curve - trail[0][1];
    if (Math.abs(d) < 7) return;
    const up = d > 0; // up = Rogan's way
    const gloat = Math.random() < 0.55;
    const fac = (up === gloat) ? 'rogan' : 'fauci';
    const cands = [];
    for (const v of this.fighters.values()) if (!v.r.human && v.r.faction === fac && v.sprite.visible && this.onScreen(v.x, -60) && !this.bubbles.has(v)) cands.push(v);
    this.nextSwingAt = now + 9000;
    if (!cands.length) return;
    const sp = cands[Math.floor(Math.random() * cands.length)];
    this.say(sp, line(sp.r.type, gloat ? 'winning' : 'losing'));
  }

  // ------------------------------------------------------------------ frame sampling
  // Interpolated fighter rows at render time (remote fighters render INTERP_DELAY_MS in the past).
  sampleRows(now) {
    const s = this.snaps;
    if (!s.length) return new Map();
    const delay = this.mode === 'offline' ? 0 : FEEL.INTERP_DELAY_MS;
    const rt = now - delay;
    let i = s.length - 1;
    while (i > 0 && s[i - 1].at > rt) i -= 1;
    const b = s[i];
    const a = i > 0 ? s[i - 1] : b;
    const t = b.at === a.at ? 1 : clamp((rt - a.at) / (b.at - a.at), 0, 1);
    const prev = new Map(a.rows.map((r) => [r[0], r]));
    const out = new Map();
    for (const r of b.rows) {
      const u = unpackRow(r);
      const p = prev.get(r[0]);
      if (p && Math.abs(p[1] - r[1]) < 220) { u.x = lerp(p[1], r[1], t); u.y = lerp(p[2], r[2], t); u.z = lerp(p[3], r[3], t); }
      u.stateT += Math.max(0, rt - b.at); // keep animation time flowing between snapshots
      out.set(u.id, u);
    }
    if (this.me) {
      const latest = s[s.length - 1];
      const mine = latest.rows.find((r) => r[0] === this.me.id);
      if (mine) { const u = unpackRow(mine); u.stateT += Math.max(0, now - latest.at); out.set(this.me.id, u); }
    }
    return out;
  }

  // ------------------------------------------------------------------ main update
  update(time, delta) {
    const now = time;
    if (this.mode === 'offline') this.stepOffline(delta);
    // build one more character sheet per frame until the whole cast is cached (keeps first appearances hitch-free)
    if (this.buildQueue.length && this.game.loop.actualFps > 30) this.ensureSheet(this.buildQueue.shift());

    this.handleInput(now);
    const rows = this.sampleRows(now);
    const meRow = this.me ? rows.get(this.me.id) : null;
    this.groundGfx.clear();
    this.overGfx.clear();
    const dots = [];
    const mv = this.input2.move;

    for (const [id, v] of this.fighters) {
      const r = rows.get(id);
      const spr = v.sprite;
      if (!r || r.state === ST.DEAD) {
        if (spr.visible) { spr.setVisible(false); v.tag?.setVisible(false); this.fx.syncFighter(id, { alive: false, x: v.x, y: v.y, z: 0, headX: v.headX, headY: v.headY, facing: 1, state: ST.DEAD, statusMask: 0, stacks: 0, type: v.r.type, faction: v.r.faction }); }
        continue;
      }
      const mine = Boolean(this.me && id === this.me.id);
      const fc = FAC[v.r.faction];
      const frozen = now < v.freezeUntil;
      let x = r.x;
      let y = r.y;
      // own fighter: client-side prediction for walking, eased back to the server
      if (mine) {
        if (!this.pred) this.pred = { x: r.x, y: r.y };
        const free = (r.state === ST.IDLE || r.state === ST.WALK) && !(r.status & NO_PREDICT);
        if (free && !frozen && !this.select.isOpen) {
          let k = TYPES[v.r.type].speed;
          if (r.status & SB.slow) k *= 0.6;
          if (r.status & SB.haste) k *= 1.3;
          if (r.status & SB.flat) k *= 0.5;
          this.pred.x = clamp(this.pred.x + mv.mx * MOVE.SPEED_X * k * (delta / 1000), STAGE.EDGE, STAGE.WIDTH - STAGE.EDGE);
          this.pred.y = clamp(this.pred.y + mv.my * MOVE.SPEED_Y * k * (delta / 1000), STAGE.FLOOR_TOP, STAGE.FLOOR_BOTTOM);
        }
        const k = free ? 0.12 : 0.4;
        this.pred.x = lerp(this.pred.x, r.x, k);
        this.pred.y = lerp(this.pred.y, r.y, k);
        if (Math.abs(this.pred.x - r.x) > 170) { this.pred.x = r.x; this.pred.y = r.y; }
        x = this.pred.x; y = this.pred.y;
      }
      let z = r.z;
      // a rider sits on the bandwagon's bench
      // (the wagon art faces right; a Rogan rider rolls it left, so the bench and the rider mirror with it)
      const rideDir = r.state === ST.RIDE ? (v.r.faction === 'rogan' ? -1 : 1) : 0;
      if (rideDir) { x = this.wagon.x + rideDir * this.wagonArt.bench[0] * PIXEL; y = STAGE.WAGON_Y; z = -this.wagonArt.bench[1] * PIXEL; }
      if (!frozen) {
        const name = frameFor(r, now, v.r.type, v.hurtAlt);
        const fi = FI[name] ?? 0;
        const ft = facingTransform(rideDir || r.facing, AX, FW);
        spr.setFrame(fi);
        spr.setFlipX(ft.flipX);
        spr.setOrigin(ft.originX, AY / FH);
        // squash when flattened, grow with GAIN OF FUNCTION stacks
        let sx = PIXEL;
        let sy = PIXEL;
        if (r.status & SB.flat) { sx *= 1.28; sy *= 0.42; }
        if ((r.status & SB.gof) && r.stacks) { const g = 1 + 0.07 * r.stacks; sx *= g; sy *= g; }
        spr.setScale(sx, sy);
        const jit = now < v.jitterUntil ? (Math.floor(now / 30) % 2 ? 2 : -2) : 0;
        spr.setPosition(Math.round(x + jit), Math.round(y - z));
        v.x = x; v.y = y; v.facing = r.facing; v.fi = fi; v.sy = sy / PIXEL;
        const meta = this.sheetMeta[v.r.type];
        const h = meta?.head?.[fi] || [AX, AY - 40];
        v.headX = x + (ft.flipX ? -1 : 1) * (h[0] - AX) * sx;
        v.headY = y - z - (AY - h[1]) * sy;
        v.top = y - z - (AY - (meta?.top?.[fi] ?? (AY - 52))) * sy;
        // sounds on state transitions
        if (r.state !== v.lastState || r.atk !== v.lastAtk) {
          const vis = this.onScreen(x);
          if (r.state === ST.STRIKE && r.atk !== AK.SPECIAL && (vis || mine)) audio.sfx(r.atk === AK.LIGHT3 || r.atk === AK.JUMPKICK ? 'swing_heavy' : 'swing_light', { vol: mine ? 0.8 : 0.25, pan: this.pan(x) });
          if (r.state === ST.DOWN && (vis || mine)) audio.sfx('knockdown', { vol: mine ? 0.8 : 0.3, pan: this.pan(x) });
          if (r.state === ST.STUN && (vis || mine)) audio.sfx('stun', { vol: mine ? 0.8 : 0.3, pan: this.pan(x) });
          v.lastState = r.state; v.lastAtk = r.atk;
        }
      }
      spr.setVisible(true);
      spr.setDepth(r.state === ST.RIDE ? STAGE.WAGON_Y : y);
      if (r.status & SB.hijack) spr.setTint(0x9dffb0); else if (r.status & SB.meterFreeze) spr.setTint(0xb8dcff); else spr.clearTint();
      const blinkKo = r.state === ST.KO && r.stateT > 900 && Math.floor(now / 80) % 2;
      spr.setAlpha(blinkKo ? 0.2 : (r.flags & RF.INVULN) && r.state !== ST.DOWN && r.state !== ST.GETUP ? (Math.floor(now / 90) % 2 ? 0.5 : 0.92) : 1);
      const alive = r.state !== ST.KO;
      if (alive) dots.push({ x, faction: v.r.faction, me: mine, hero: TYPES[v.r.type].role === 'hero' });
      // ground: soft shadow + team ring (how you read teams in a pile-up)
      const g = this.groundGfx;
      const shw = Math.max(16, 30 - r.z / 8);
      g.fillStyle(0x14101c, 0.35).fillEllipse(x, y + 2, shw * 2, 11);
      if (alive && r.state !== ST.RIDE) {
        g.lineStyle(3, mine ? 0xffffff : fc.hex, mine ? 1 : 0.85).strokeEllipse(x, y + 2, 54, 14);
        if (v.r.human && !mine) g.lineStyle(1, 0xffffff, 0.9).strokeEllipse(x, y + 2, 60, 18);
      }
      // overhead: hp, guard while blocking, special-ready pip, channel progress, human tag
      const o = this.overGfx;
      const top = Math.min(v.top, y - z - 120) - 6;
      if (alive && (r.hp < 100 || mine)) {
        o.fillStyle(0x14101c, 0.9).fillRect(x - 22, top - 8, 44, 7);
        o.fillStyle(r.hp > 35 ? fc.hex : 0xff4d5a, 1).fillRect(x - 21, top - 7, Math.max(0, 42 * (r.hp / 100)), 5);
      }
      if (alive && r.state === ST.BLOCK) {
        o.fillStyle(0x14101c, 0.9).fillRect(x - 22, top - 1, 44, 4);
        o.fillStyle(r.guard > 30 ? 0x8fb4ff : 0xff4d5a, 1).fillRect(x - 21, top, Math.max(0, 42 * (r.guard / 100)), 2);
      }
      if (alive && r.meter >= 100 && TYPES[v.r.type].role === 'hero' && Math.floor(now / 160) % 2) o.fillStyle(0xffd23f, 1).fillRect(x + 25, top - 9, 6, 6);
      if (r.state === ST.USE) {
        o.fillStyle(0x14101c, 0.9).fillRect(x - 26, top - 22, 52, 9);
        o.fillStyle(0xffd23f, 1).fillRect(x - 25, top - 21, 50 * (r.aux / 100), 7);
      }
      if (v.r.human && alive) {
        const bob = Math.sin(now / 160) * 3;
        if (!v.tag) v.tag = this.add.text(0, 0, '', this.txt(12)).setOrigin(0.5, 1).setDepth(1620);
        o.fillStyle(mine ? 0xffffff : fc.hex, 1).fillTriangle(x - 7, top - 16 + bob, x + 7, top - 16 + bob, x, top - 8 + bob);
        v.tag.setText(mine ? 'YOU' : (v.r.name || `P${id}`)).setColor(mine ? '#ffffff' : fc.main).setPosition(x, top - 18 + bob).setVisible(true);
      } else v.tag?.setVisible(false);
      // status overlays and effects follow the fighter
      this.fx.syncFighter(id, { x, y, z, headX: v.headX, headY: v.headY, facing: r.facing, state: r.state, statusMask: r.status, stacks: r.stacks || 0, type: v.r.type, faction: v.r.faction, alive, sprite: spr });
      // bot barks (cosmetic, client-side)
      v.bubbleTop = top - (v.r.human ? 30 : 8);
      // idle chatter (cosmetic, client-side): rationed globally so the street never fills with bubbles
      if (!v.r.human && alive && now > v.nextBark) {
        v.nextBark = now + 9000 + Math.random() * 18000;
        if (now > this.nextAmbientAt && this.bubbles.count < 2 && this.onScreen(x, -60) && r.state !== ST.STUN && r.state !== ST.HELD) {
          if (this.say(v, r.state === ST.RIDE ? line(v.r.type, 'wagon') : Math.random() < 0.75 ? line(v.r.type, 'idle') : pick(SATIRE.teamBarks[v.r.faction]))) this.nextAmbientAt = now + 3600;
        }
      }
    }

    this.updateWorld(now, meRow);
    this.updateCamera(delta);
    this.stage.update(time, delta, this.cameras.main, { curve: this.curve, wagonX: this.wagon.x });
    this.fx.update(now, delta);
    this.updateChatter(now);
    this.bubbles.update(now, (view) => view.sprite.visible);
    this.updateHud(now, meRow, dots);
    this.updateAudio(meRow);
  }

  handleInput(now) {
    const actions = this.input2.drain();
    if (actions.includes('mute')) { const m = audio.toggleMute(); this.hud.toast((m ? SATIRE.meeting.mute : SATIRE.meeting.unmute).toUpperCase()); if (!m) audio.sfx('mute'); }
    if (this.queuedPick && now - this.lastPickSent > 120) { this.lastPickSent = now; this.sendPick(this.queuedPick, false); this.queuedPick = null; }
    if (!this.me) {
      if (actions.includes('join') || actions.includes('light')) this.sendJoin();
      return;
    }
    if (this.select.isOpen) {
      for (const a of actions) {
        if (a === 'nav_left') this.select.nav(-1, 0);
        else if (a === 'nav_right') this.select.nav(1, 0);
        else if (a === 'nav_up') this.select.nav(0, -1);
        else if (a === 'nav_down') this.select.nav(0, 1);
        else if (a === 'confirm') this.select.confirm();
      }
      this.sendInput(0, 0, 0);
      return;
    }
    const mv = this.input2.move;
    this.sendInput(mv.mx, mv.my, this.input2.buttons);
    for (const a of actions) {
      if (a === 'light' || a === 'special' || a === 'jump' || a === 'dodge') this.sendAction(a);
      else if (a === 'picker') this.hud.toast('YOU PICK AGAIN WHEN YOU RESPAWN', '#fff6dc', 1600);
    }
  }

  // props, the bandwagon, zones and projectiles
  updateWorld(now, meRow) {
    const myFac = this.me ? this.me.faction : null;
    const st = this.propState || [];
    for (const v of this.propViews) {
      const s = st[v.p.id] ?? 0;
      const ready = s === 0;
      if (ready !== v.ready) { v.ready = ready; v.img.setTexture(`prop_${v.p.faction}_${v.p.kind}_${ready ? 'r' : 'u'}`); }
      const names = SATIRE.errands[v.p.faction][v.p.kind].names;
      if (now > v.nameAt) { v.nameAt = now + 9000; v.name = pick(names).toUpperCase(); }
      const mineProp = myFac === v.p.faction;
      const bob = ready && mineProp ? Math.sin(now / 200 + v.p.id) * 3 : 0;
      // declutter (owner: "the screen gets too busy"): while playing, label only YOUR team's props near you (enemy props
      // are unusable, so their labels are noise) plus any prop being channelled; spectators see all of them, dimmed.
      const near = meRow ? Math.abs(v.p.x - meRow.x) < 620 : true;
      const show = s === -1 || (meRow ? mineProp && near : true);
      v.label.setVisible(show);
      if (!show) continue;
      v.label.setText(s === -1 ? '...' : ready ? v.name : `${Math.ceil(s / 10)}s`).setAlpha((ready ? 1 : 0.55) * (meRow ? 1 : 0.7)).setY(v.p.y - this.propArt[`${v.p.faction}_${v.p.kind}`].h * PIXEL - 4 + bob);
      v.label.setColor(mineProp && ready ? '#ffd23f' : FAC[v.p.faction].light);
    }
    // bandwagon
    const w = this.wagon;
    const rider = w.rider ? this.viewFor(w.rider) : null;
    const riderFac = rider ? rider.r.faction : null;
    const art = this.wagonArt;
    const rowMap = art.rows || art.variants; // row index per variant
    const row = rowMap ? (rowMap[riderFac || 'neutral'] ?? 0) : 0;
    const seq = riderFac ? art.frames.roll : art.frames.idle;
    const fi = seq[Math.floor(now / (riderFac ? 110 : 420)) % seq.length];
    this.wagonShown = lerp(this.wagonShown ?? w.x, w.x, 0.25);
    this.wagonSprite.setFrame(row * 100 + fi).setX(Math.round(this.wagonShown)).setFlipX(riderFac === 'rogan');
    const span = STAGE.BASE_X.rogan - STAGE.WIDTH / 2;
    const prog = Math.round((100 * Math.abs(w.x - STAGE.WIDTH / 2)) / span);
    const lead = w.x > STAGE.WIDTH / 2 + 8 ? 'fauci' : w.x < STAGE.WIDTH / 2 - 8 ? 'rogan' : null;
    this.wagonLabel.setPosition(this.wagonShown, STAGE.WAGON_Y - art.fh * PIXEL + 26 - (riderFac ? 36 : 0)) // clear the rider's head
      .setText(riderFac ? `${SATIRE.wagonHud.label} ${riderFac === 'fauci' ? '>>>' : '<<<'} ${prog}%` : lead ? `${SATIRE.wagonHud.label} ${prog}%` : SATIRE.wagonHud.label)
      .setColor(riderFac ? FAC[riderFac].main : lead ? FAC[lead].light : '#ffd23f');
    // zones and projectiles
    this.fx.syncZones((this.zones || []).map((z) => ({ id: z[0], kind: ZONE_KINDS[z[1]], x: z[2], y: z[3], r: z[4], msLeft: z[5], armMs: z[6], hurts: z[7] ? 'fauci' : 'rogan' })));
    this.fx.syncProjectiles((this.projectiles || []).map((p) => ({ id: p[0], kind: PROJ_KINDS[p[1]], x: p[2], y: p[3], z: p[4], dir: p[5] })));
    void meRow;
  }

  updateCamera(delta) {
    const cam = this.cameras.main;
    let tx;
    if (this.me && this.pred && !this.select.isOpen) tx = this.pred.x - STAGE.VIEW_W / 2;
    else tx = this.wagon.x - STAGE.VIEW_W / 2 + Math.sin(this.time.now / 4200) * 170; // spectating: drift around the brawl
    const k = 1 - Math.pow(1 - FEEL.CAMERA_LERP, delta / 16.7);
    cam.scrollX = clamp(lerp(cam.scrollX, tx, this.me ? k : k * 0.3), 0, STAGE.WIDTH - STAGE.VIEW_W);
  }

  // what the HUD shows this frame (contract: client-contracts.md)
  updateHud(now, meRow, dots) {
    const st = this.propState || [];
    const rider = this.wagon.rider ? this.viewFor(this.wagon.rider) : null;
    let me = null;
    if (this.me) {
      const T0 = TYPES[this.me.type];
      const r = meRow;
      const alive = Boolean(r && r.state !== ST.DEAD && r.state !== ST.KO);
      const statuses = r ? STATUSES.filter((s) => r.status & SB[s]) : [];
      let hint = null;
      if (r && alive) {
        if (r.state === ST.HELD) hint = 'held';
        else if (r.status & SB.quarantine) hint = 'boxed';
        else if (r.status & SB.horse) hint = 'horse';
        else if (T0.role === 'runner' && r.meter >= 100) hint = 'promote';
        else if (!this.wagon.rider && !this.wagon.locked && Math.abs(r.x - this.wagon.x) <= WAGON.MOUNT_RX + 30 && Math.abs(r.y - STAGE.WAGON_Y) <= WAGON.MOUNT_RY + 20) hint = T0.role === 'runner' ? 'wagon' : 'wagon-hero';
        else if ((this.world.props || []).some((p) => p.faction === this.me.faction && (st[p.id] ?? 0) === 0 && Math.abs(p.x - r.x) <= ERRANDS.RADIUS_X + 20 && Math.abs(p.y - r.y) <= ERRANDS.RADIUS_Y + 16)) hint = 'errand';
      }
      me = {
        id: this.me.id, type: this.me.type, faction: this.me.faction, role: T0.role,
        hp: r ? r.hp : 0, guard: r ? r.guard : 0, meter: r ? r.meter : 0, statuses, alive,
        respawnIn: r && !alive ? r.aux * 100 : 0, hint, useProgress: r && r.state === ST.USE ? r.aux : null
      };
      // character select follows your life: open while you're out, closed once you're back in
      if (r && !alive && !this.select.isOpen && !this.pickedThisLife && r.aux > 6) {
        this.select.open({ faction: this.me.faction, current: this.me.type, mode: 'respawn', ms: r.aux * 100 });
        this.selectOpenedAt = now; this.selectMs = r.aux * 100;
      }
      if (alive && this.select.isOpen) this.select.close();
      if (alive) this.pickedThisLife = false;
      if (this.select.isOpen) this.select.update(now, r && !alive ? r.aux * 100 : Math.max(0, this.selectMs - (now - this.selectOpenedAt)));
    }
    this.hud.setTitleVisible(!this.me);
    this.hud.update({
      mode: this.mode, status: this.status,
      curve: this.curve, stakes: this.stakesLevel(), errands: this.errands, goal: this.world.goal || ERRANDS.GOAL,
      wagon: { x: this.wagon.x, rider: rider ? rider.r.faction : null, locked: this.wagon.locked },
      base: this.world.base || STAGE.BASE_X, width: this.world.width || STAGE.WIDTH,
      score: this.score, counts: this.rs, camX: this.cameras.main.scrollX, dots,
      props: (this.world.props || []).map((p) => ({ x: p.x, faction: p.faction, ready: (st[p.id] ?? 0) === 0 })),
      me
    }, now);
  }

  updateAudio(meRow) {
    const m = audio.music;
    const want = !this.me ? 'title' : this.select.isOpen && !(meRow && meRow.state !== ST.DEAD) ? 'select' : 'fight';
    if (want !== this.musicScene) { this.musicScene = want; m.setScene(want); }
    m.setCurve(this.curve);
    const span = STAGE.BASE_X.rogan - STAGE.WIDTH / 2;
    const prog = Math.max(Math.abs(this.curve - 50) / 50, Math.max(this.errands.fauci, this.errands.rogan) / (this.world.goal || ERRANDS.GOAL), Math.abs(this.wagon.x - STAGE.WIDTH / 2) / span);
    m.setIntensity(clamp((prog - 0.45) / 0.45, 0, 1));
    void DIR;
  }

  // handy for headless checks
  // power-of-two level of the smooth stakes multiplier: 1, 2, 4, 8, 16
  stakesLevel() { return 2 ** Math.max(0, Math.floor(Math.log2(Math.max(1, this.stakes) + 1e-9))); }

  debugState() {
    return { mode: this.mode, me: this.me, fighters: this.fighters.size, curve: this.curve, errands: this.errands, wagonX: this.wagon.x, select: this.select.isOpen, score: this.score };
  }
}

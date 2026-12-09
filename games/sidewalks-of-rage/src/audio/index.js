// The game's single door to sound (spec D7: synthesized WebAudio only, no samples; M mutes).
//
//   audio.sfx(name, { vol, pan, rate })   a one-shot effect from src/audio/sfx.js (unknown names are ignored)
//   audio.blip(seed, n [, { vol, pan }])  speech-bubble babble: n syllables in the voice fixed by the character seed
//   audio.music.setScene('title' | 'select' | 'fight' | 'intermission')
//   audio.music.setIntensity(0..1)        fight layers 0..3; setCurve(0..100) lifts key and tempo near either goal
//   audio.music.setWagon(null | 'fauci' | 'rogan')   the marching band while a runner rides the bandwagon
//   audio.music.sting(name)               see STINGS in music.js (win_<team>[_<route>], ko_big, stakes_<n>, ...)
//   audio.unlock()                        call from a user gesture: creates / resumes the AudioContext
//   audio.toggleMute()                    persists in localStorage, returns the new muted state
//
// Safe everywhere: without WebAudio (Node, headless tests, old browsers) every call is a cheap no-op and nothing ever
// throws. Nothing is created before the first unlock() (browsers will not start audio without a user gesture), so
// calls made before it only record what the music should be doing once it can.
import { createEngine } from './engine.js';
import { SFX } from './sfx.js';
import { createMusic, STINGS } from './music.js';

const STORE_KEY = 'sor.muted';
const TICK_MS = 50;
const DEV = (() => { try { return Boolean(import.meta.env && import.meta.env.DEV); } catch (err) { return false; } })();

let ctx = null;
let engine = null;
let music = null;
let failed = false;
let primed = false;
let resuming = false;
let muted = readMuted();
const want = { scene: null, intensity: 0, curve: 50, wagon: null };
const said = new Set();

function readMuted() {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(STORE_KEY) === '1'; } catch (err) { return false; }
}
function saveMuted() {
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, muted ? '1' : '0'); } catch (err) { /* private mode */ }
}
// dev builds only, once per message, and as info (never a console error or warning)
function note(key, msg) {
  if (!DEV || said.has(key)) return;
  said.add(key);
  try { console.info(`[audio] ${msg}`); } catch (err) { /* no console */ }
}
// may we schedule sound right now? (a resume in flight counts: what we schedule plays the moment it lands)
const live = () => Boolean(engine && ctx && !muted && (ctx.state === 'running' || resuming));

function resume() {
  if (!ctx || muted || ctx.state === 'running' || resuming) return;
  resuming = true;
  ctx.resume().then(() => { resuming = false; tick(); }).catch(() => { resuming = false; });
}

function tick() {
  if (!music || !ctx || ctx.state !== 'running') return;
  try {
    const hidden = typeof document !== 'undefined' && document.hidden;
    music.advance(ctx.currentTime, hidden ? 1.5 : 0); // background tabs get slow timers: schedule further ahead
  } catch (err) { note('advance', `music: ${err && err.message}`); }
}

function boot() {
  if (ctx || failed) return Boolean(ctx);
  const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
  if (!AC) { failed = true; return false; }
  try {
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (err) { ctx = new AC(); }
    engine = createEngine(ctx);
    engine.setMuted(muted);
    music = createMusic(engine);
    music.setCurve(want.curve);
    music.setIntensity(want.intensity);
    music.setWagon(want.wagon);
    if (want.scene) music.setScene(want.scene);
    setInterval(tick, TICK_MS);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', tick);
    return true;
  } catch (err) {
    note('boot', `WebAudio unavailable: ${err && err.message}`);
    failed = true; ctx = null; engine = null; music = null;
    return false;
  }
}

function applyMute() {
  if (!engine || !ctx) return;
  engine.setMuted(muted);
  if (muted) {
    // let the master fade land, then stop the clock entirely (no CPU while muted)
    setTimeout(() => { if (muted && ctx.state === 'running') ctx.suspend().catch(() => {}); }, 120);
  } else resume();
}

export const audio = {
  sfx(name, o) {
    try {
      if (!SFX[name]) { note(`sfx:${name}`, `unknown sfx "${name}" (ignored)`); return; }
      if (live()) engine.sfx(name, o);
    } catch (err) { note('sfx', `sfx ${name}: ${err && err.message}`); }
  },

  blip(seed, n, o) {
    try { if (live()) engine.blip(seed, n, o || { vol: 0.9 }); } catch (err) { note('blip', `blip: ${err && err.message}`); }
  },

  unlock() {
    try {
      if (!boot()) return;
      if (!primed) {
        primed = true;
        // iOS: a silent one-sample buffer started inside the gesture unlocks the output for good
        const b = ctx.createBuffer(1, 1, ctx.sampleRate);
        const s = ctx.createBufferSource();
        s.buffer = b; s.connect(ctx.destination); s.start(0);
        if (muted) { ctx.resume().then(() => { if (muted) ctx.suspend().catch(() => {}); }).catch(() => {}); return; }
      }
      resume();
    } catch (err) { note('unlock', `unlock: ${err && err.message}`); }
  },

  toggleMute() {
    muted = !muted;
    saveMuted();
    try { applyMute(); } catch (err) { note('mute', `mute: ${err && err.message}`); }
    return muted;
  },

  isMuted() { return muted; },

  // for headless checks and debugging: what the audio is doing right now
  state() {
    try {
      return { ctx: ctx ? ctx.state : failed ? 'unavailable' : 'not-unlocked', time: ctx ? +ctx.currentTime.toFixed(2) : 0, muted, voices: engine ? engine.activeVoices() : 0, music: music ? music.info() : { scene: want.scene } };
    } catch (err) { return { error: String(err) }; }
  },

  // optional sliders (0..1 each); not wired to any UI yet
  setVolume(v) { try { if (engine) engine.setVolume(v); } catch (err) { /* ignore */ } },

  music: {
    setScene(name) {
      want.scene = name;
      try { if (music) music.setScene(name); } catch (err) { note('scene', `setScene: ${err && err.message}`); }
    },
    setIntensity(x) {
      want.intensity = x;
      try { if (music) music.setIntensity(x); } catch (err) { /* ignore */ }
    },
    setCurve(c) {
      want.curve = c;
      try { if (music) music.setCurve(c); } catch (err) { /* ignore */ }
    },
    setWagon(fac) {
      want.wagon = fac || null;
      try { if (music) music.setWagon(fac); } catch (err) { /* ignore */ }
    },
    sting(name) {
      try {
        if (typeof name !== 'string' || !/^(win_|ko_|stakes|intermission$|round_start$|promote$)/.test(name)) { note(`sting:${name}`, `unknown sting "${name}" (ignored); known: ${STINGS.join(', ')}`); return; }
        if (live() && music) music.sting(name);
      } catch (err) { note('sting', `sting ${name}: ${err && err.message}`); }
    },
  },
};

// Unlock from the browser's own gesture events too: Phaser hands input to the scene inside its game loop, which is
// outside the gesture as far as iOS Safari is concerned. Capture phase, passive, and cheap once running.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  const gesture = () => audio.unlock();
  for (const ev of ['pointerdown', 'touchend', 'keydown', 'mousedown']) {
    try { window.addEventListener(ev, gesture, { capture: true, passive: true }); } catch (err) { /* old browser */ }
  }
}

export default audio;

// Synthesis core for Sidewalks of Rage. Original audio, 100% synthesized: no samples, no files, no network.
//
// Everything in here takes a BaseAudioContext, so the same graph-building code runs on the live
// AudioContext (src/audio/index.js) and on an OfflineAudioContext (tools/audio/render.mjs measures it).
// Nothing touches `window` or `AudioContext` at module level: importing this file in Node is safe.
//
//   voices -> sfxBus ---------------\
//   music  -> musicBus -> duck ------+-> DC highpass -> compressor -> soft limiter -> master -> out
//   stings -> stingBus (not ducked) -+
//   sends  -> shared convolver ------/
import { SFX } from './sfx.js';

export const LIMITS = Object.freeze({
  sfxVoices: 12, // concurrent SFX instances; the music adds about 8-12 short note voices
  blips: 2, // concurrent speech babbles
  rateLimit: 0.04, // seconds between two identical SFX
  ceiling: 0.93, // hard output ceiling of the limiter (before the user's master volume)
});

// Bus trims, tuned with tools/audio/render.mjs (typical SFX peak about -8 dBFS, music RMS about 9 dB under).
const SFX_TRIM = 0.62;
const MUSIC_TRIM = 0.5;
const REVERB_RETURN = 0.55;

const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const NONE = Object.freeze({});

export function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Vowel formants in Hz (cartoon-generic; nobody in particular).
export const VOWELS = Object.freeze({
  a: [730, 1090, 2440], // "ah"
  e: [530, 1840, 2480], // "eh"
  i: [270, 2290, 3010], // "ee"
  o: [570, 840, 2410], // "aw"
  u: [300, 870, 2240], // "oo"
  E: [660, 1720, 2410], // "aa" as in "bat"
  '@': [500, 1500, 2500], // "uh"
  m: [250, 1050, 2100], // closed-mouth hum
});

function noiseBuffer(ctx, seconds, rnd, pink) {
  const n = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  if (!pink) {
    for (let i = 0; i < n; i += 1) d[i] = rnd() * 2 - 1;
    return buf;
  }
  let b0 = 0; let b1 = 0; let b2 = 0; let b3 = 0; let b4 = 0; let b5 = 0; let b6 = 0; // Kellet's pink filter
  for (let i = 0; i < n; i += 1) {
    const w = rnd() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return buf;
}

// Small bright room: a few early taps, then a darkening noise tail. Stereo, decorrelated.
function impulseResponse(ctx, rnd, seconds) {
  const sr = ctx.sampleRate;
  const n = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch += 1) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i += 1) {
      const t = i / sr;
      const w = rnd() * 2 - 1;
      lp += (w - lp) * 0.35;
      const dark = Math.min(1, t / (seconds * 0.6));
      const env = t < 0.008 ? 0 : Math.exp((-6.5 * (t - 0.008)) / seconds);
      d[i] = (w * (1 - dark * 0.85) + lp * dark * 1.6) * env * 0.5;
    }
    for (let k = 0; k < 7; k += 1) {
      const at = Math.floor((0.004 + rnd() * 0.05) * sr);
      d[at] += (k % 2 ? -1 : 1) * (0.9 - k * 0.09);
    }
    const fade = Math.floor(sr * 0.03);
    for (let i = 0; i < fade; i += 1) d[n - 1 - i] *= i / fade;
  }
  return buf;
}

// Input domain -1..1 stands for a signal of -2..2 (the node before it halves the level), so even a
// 6 dB overshoot lands on the curve; beyond that the WaveShaper clamps to the curve ends (= ceiling).
function limiterCurve() {
  const n = 8193;
  const knee = 0.6;
  const top = LIMITS.ceiling;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const x = ((i / (n - 1)) * 2 - 1) * 2;
    const a = Math.abs(x);
    const y = a <= knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee));
    c[i] = x < 0 ? -y : y;
  }
  return c;
}

function shaperCurve(kind) {
  const n = 2049;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const x = (i / (n - 1)) * 2 - 1;
    let y = x;
    if (kind === 'soft') y = Math.tanh(2.5 * x) / Math.tanh(2.5);
    else if (kind === 'stair') y = Math.round(x * 5) / 5; // 11-level staircase ("bitcrush")
    else if (kind === 'fold') y = Math.sin(x * Math.PI * 1.5);
    c[i] = y; // 'hard': identity, the WaveShaper itself clamps at +-1 (drive it with the input gain)
  }
  return c;
}

// Fourier series of a few non-standard oscillator shapes. All are DC-free.
function waveTable(kind) {
  const n = 48;
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  const pulse = (duty) => { for (let k = 1; k < n; k += 1) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty); };
  if (kind === 'pulse25') pulse(0.25);
  else if (kind === 'pulse12') pulse(0.125);
  else if (kind === 'pulse40') pulse(0.4);
  else if (kind === 'reed') { for (let k = 1; k < n; k += 2) im[k] = 1 / k ** 1.15; im[2] = 0.08; im[4] = 0.05; } // hollow, clarinet-like
  else if (kind === 'brass') { for (let k = 1; k < n; k += 1) im[k] = 1 / k ** 1.25; } // saw with rolled-off top
  else if (kind === 'organ') { im[1] = 1; im[2] = 0.6; im[3] = 0.35; im[4] = 0.3; im[6] = 0.12; im[8] = 0.1; }
  else if (kind === 'keys') { im[1] = 1; im[2] = 0.42; im[3] = 0.2; im[4] = 0.1; im[5] = 0.06; im[7] = 0.03; } // soft piano-ish
  else return null;
  return { re, im };
}

const NATIVE_WAVES = { sine: 1, square: 1, sawtooth: 1, triangle: 1 };

// One sounding thing (an SFX instance, a music note, a babble). Recipes build their graph through these
// helpers; times are seconds relative to the voice start, `rate` scales pitch up and time down together.
export class Voice {
  constructor(e, t0, rate, dest, gain) {
    this.e = e;
    this.ctx = e.ctx;
    this.t0 = t0;
    this.rate = rate || 1;
    this.out = e.ctx.createGain();
    this.out.gain.value = gain === undefined ? 1 : gain;
    this.out.connect(dest);
    this.send = null; // reverb send bus, set by the engine
    this.end = t0;
    this.tail = 0;
    this.srcs = [];
    this.aux = [];
    this.lastSrc = null;
    this.lastStop = 0;
    this.lvl = 1;
    this.name = '';
    this.dead = false;
  }

  T(x) { return this.t0 + x / this.rate; }

  r() { return this.e.rand(); }

  rr(a, b) { return a + (b - a) * this.e.rand(); }

  // Current loudness estimate for voice stealing: start level fading linearly to the scheduled end.
  level(now) {
    const span = this.end - this.t0;
    return span > 0 ? this.lvl * clamp((this.end - now) / span, 0, 1) : 0;
  }

  _reg(src, tStart, tStop, offset) {
    if (offset !== undefined) src.start(tStart, offset); else src.start(tStart);
    src.stop(tStop);
    this.srcs.push(src);
    if (tStop > this.lastStop) { this.lastStop = tStop; this.lastSrc = src; }
    if (tStop > this.end) this.end = tStop;
    const st = this.e.stats;
    if (st) st.src.push(tStart, tStop);
  }

  // spec: number | [v0, v1, ...] spread evenly over the duration | [[time, value], ...]
  _auto(p, spec, T, D, mul, lin, max, step) {
    const lo = lin || step ? 0 : 0.01;
    const hi = max || 24000;
    const m = mul === undefined ? 1 : mul;
    if (typeof spec === 'number') { p.setValueAtTime(clamp(spec * m, lo, hi), T); return; }
    const even = typeof spec[0] === 'number';
    const n = spec.length;
    for (let i = 0; i < n; i += 1) {
      const bt = even ? (n > 1 ? (D * i) / (n - 1) : 0) : spec[i][0] / this.rate;
      const val = clamp((even ? spec[i] : spec[i][1]) * m, lo, hi);
      if (i === 0) { p.setValueAtTime(val, T); if (bt > 0) p.setValueAtTime(val, T + bt); }
      else if (step) p.setValueAtTime(val, T + bt);
      else if (lin) p.linearRampToValueAtTime(val, T + bt);
      else p.exponentialRampToValueAtTime(val, T + bt);
    }
  }

  // Envelopes: default 'perc' (fast attack, exponential decay to -60 dB at the end), 'gate' (attack,
  // hold, release), 'swell' (exponential rise, quick release) or [[time, level], ...] breakpoints.
  _env(p, T, D, g, o) {
    const a = Math.min(o.a !== undefined ? o.a / this.rate : 0.003, D * 0.5);
    const env = o.env;
    p.setValueAtTime(0, T);
    if (Array.isArray(env)) {
      for (let i = 0; i < env.length; i += 1) p.linearRampToValueAtTime(env[i][1] * g, T + Math.min(env[i][0] / this.rate, D));
      p.linearRampToValueAtTime(0, T + D);
    } else if (env === 'gate') {
      const r = Math.min(o.r !== undefined ? o.r / this.rate : 0.03, D * 0.5);
      p.linearRampToValueAtTime(g, T + a);
      p.setValueAtTime(g, T + D - r);
      p.linearRampToValueAtTime(0, T + D);
    } else if (env === 'swell') {
      const r = Math.min(o.r !== undefined ? o.r / this.rate : 0.02, D * 0.3);
      p.setValueAtTime(g * 0.02, T);
      p.exponentialRampToValueAtTime(g, T + D - r);
      p.linearRampToValueAtTime(0, T + D);
    } else {
      p.linearRampToValueAtTime(g, T + a);
      p.exponentialRampToValueAtTime(g * (o.floor || 0.001), T + D);
      p.setValueAtTime(0, T + D);
    }
  }

  _bq(node, type, f, q, T, D) {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    // WebAudio takes low/highpass resonance in dB; recipes use an ordinary Q everywhere.
    b.Q.value = type === 'lowpass' || type === 'highpass' ? 20 * Math.log10(Math.max(q, 0.05)) : q;
    this._auto(b.frequency, f, T, D, this.rate, false, this.e.fmax);
    node.connect(b);
    return b;
  }

  _filters(node, o, T, D) {
    let n = node;
    if (o.hp !== undefined) n = this._bq(n, 'highpass', o.hp, o.hq || 0.707, T, D);
    if (o.bp !== undefined) n = this._bq(n, 'bandpass', o.bp, o.bq || 1, T, D);
    if (o.lp !== undefined) n = this._bq(n, 'lowpass', o.lp, o.lq || 0.707, T, D);
    return n;
  }

  // Envelope gain, plus optional tremolo: am = [rateHz | spec, depth 0..1, lfoType].
  _amp(node, T, D, g, o) {
    const c = this.ctx;
    const gn = c.createGain();
    this._env(gn.gain, T, D, g, o);
    node.connect(gn);
    if (!o.am) return gn;
    const depth = o.am[1];
    const am = c.createGain();
    am.gain.value = 1 - depth / 2;
    const l = c.createOscillator();
    if (o.am[2]) l.type = o.am[2];
    this._auto(l.frequency, o.am[0], T, D, this.rate, false, 2000);
    const lg = c.createGain();
    lg.gain.value = depth / 2;
    l.connect(lg); lg.connect(am.gain); gn.connect(am);
    this._reg(l, T, T + D + 0.004);
    return am;
  }

  // vib = [rateHz | spec, cents | spec, delaySeconds]
  _vib(detune, vib, T, D) {
    const c = this.ctx;
    const l = c.createOscillator();
    const lg = c.createGain();
    this._auto(l.frequency, vib[0], T, D, 1, false, 200);
    if (typeof vib[1] === 'number') {
      if (vib[2]) { lg.gain.setValueAtTime(0, T); lg.gain.setValueAtTime(0, T + vib[2] * 0.6); lg.gain.linearRampToValueAtTime(vib[1], T + vib[2] * 1.6); }
      else lg.gain.value = vib[1];
    } else this._auto(lg.gain, vib[1], T, D, 1, true, 4800);
    l.connect(lg); lg.connect(detune);
    this._reg(l, T, T + D + 0.004);
  }

  osc(type, f, t, d, g, o = NONE) {
    if (!(g > 0) || !(d > 0)) return null;
    const T = this.T(t);
    const D = d / this.rate;
    const s = this.ctx.createOscillator();
    this.e.setWave(s, type);
    this._auto(s.frequency, f, T, D, this.rate, o.lin, this.e.fmax, o.step);
    if (o.det) s.detune.value = o.det;
    if (o.vib) this._vib(s.detune, o.vib, T, D);
    this._amp(this._filters(s, o, T, D), T, D, g, o).connect(o.to || this.out);
    this._reg(s, T, T + D + 0.004);
    return s;
  }

  noise(t, d, g, o = NONE) {
    if (!(g > 0) || !(d > 0)) return null;
    const T = this.T(t);
    const D = d / this.rate;
    const s = this.ctx.createBufferSource();
    s.buffer = o.pink ? this.e.pink : this.e.white;
    s.loop = true;
    if (o.pr) s.playbackRate.value = o.pr;
    this._amp(this._filters(s, o, T, D), T, D, g, o).connect(o.to || this.out);
    this._reg(s, T, T + D + 0.004, this.e.rand() * 1.5);
    return s;
  }

  // Many tiny noise grains from ONE source (crackle, rattle, applause): n spikes on one gain.
  // o.len = [min, max] grain seconds, o.pow < 1 packs grains toward the end, o.times = explicit starts.
  grains(t, d, n, g, o = NONE) {
    if (!(g > 0) || !(d > 0)) return null;
    const c = this.ctx;
    const T = this.T(t);
    const D = d / this.rate;
    const s = c.createBufferSource();
    s.buffer = this.e.white;
    s.loop = true;
    const gn = c.createGain();
    gn.gain.setValueAtTime(0, T);
    const l0 = (o.len ? o.len[0] : 0.008) / this.rate;
    const l1 = (o.len ? o.len[1] : 0.016) / this.rate;
    let times;
    if (o.times) times = o.times.map((x) => x / this.rate);
    else {
      times = [];
      for (let i = 0; i < n; i += 1) times.push(D * Math.pow(this.e.rand(), o.pow || 1));
      times.sort((x, y) => x - y);
    }
    let free = 0;
    for (let i = 0; i < times.length; i += 1) {
      const st = Math.max(times[i], free);
      const len = l0 + (l1 - l0) * this.e.rand();
      if (st + len > D) break;
      const lv = Math.max(g * (o.jit ? 1 - o.jit * this.e.rand() : 1), 1e-4); // never ramp to exactly 0
      gn.gain.setValueAtTime(lv, T + st);
      gn.gain.exponentialRampToValueAtTime(lv * 0.02, T + st + len);
      gn.gain.setValueAtTime(0, T + st + len);
      free = st + len + 0.001;
    }
    this._filters(s, o, T, D).connect(gn);
    gn.connect(o.to || this.out);
    this._reg(s, T, T + D + 0.004, this.e.rand() * 1.5);
    return s;
  }

  // Two-operator FM. index = number | [start, end] (decays over o.id seconds, default the whole note).
  fm(f, ratio, index, t, d, g, o = NONE) {
    if (!(g > 0) || !(d > 0)) return null;
    const c = this.ctx;
    const T = this.T(t);
    const D = d / this.rate;
    const car = c.createOscillator();
    const mod = c.createOscillator();
    const mg = c.createGain();
    if (o.wave) this.e.setWave(car, o.wave);
    this._auto(car.frequency, f, T, D, this.rate, o.lin, this.e.fmax);
    this._auto(mod.frequency, f, T, D, this.rate * ratio, o.lin, this.e.fmax);
    const f0 = (typeof f === 'number' ? f : typeof f[0] === 'number' ? f[0] : f[0][1]) * this.rate * ratio;
    if (typeof index === 'number') mg.gain.value = index * f0;
    else {
      mg.gain.setValueAtTime(index[0] * f0, T);
      mg.gain.exponentialRampToValueAtTime(Math.max(index[1], 0.001) * f0, T + (o.id !== undefined ? o.id / this.rate : D));
    }
    mod.connect(mg); mg.connect(car.frequency);
    if (o.det) { car.detune.value = o.det; mod.detune.value = o.det; }
    if (o.vib) this._vib(car.detune, o.vib, T, D);
    this._amp(this._filters(car, o, T, D), T, D, g, o).connect(o.to || this.out);
    this._reg(car, T, T + D + 0.004);
    this._reg(mod, T, T + D + 0.004);
    return car;
  }

  // Cartoon formant voice: buzzy source into three parallel bandpasses plus a little low "body".
  // o.v = vowel key | [[time, key | [f1, f2, f3]], ...]; o.syl = [[start, length], ...] syllable gates;
  // o.fs = vocal-tract size (bigger = smaller creature); o.breath = added noise 0..1.
  vox(f, t, d, g, o = NONE) {
    if (!(g > 0) || !(d > 0)) return null;
    const c = this.ctx;
    const e = this.e;
    const T = this.T(t);
    const D = d / this.rate;
    const s = c.createOscillator();
    e.setWave(s, o.wave || 'sawtooth');
    this._auto(s.frequency, f, T, D, this.rate, o.lin, 4000, o.step);
    if (o.det) s.detune.value = o.det;
    if (o.vib) this._vib(s.detune, o.vib, T, D);
    const fs = (o.fs || 1) * Math.sqrt(this.rate);
    const sum = c.createGain();
    this._env(sum.gain, T, D, g, { env: o.env || 'gate', a: o.a === undefined ? 0.02 : o.a, r: o.r === undefined ? 0.04 : o.r });
    const seq = typeof o.v === 'string' || !o.v ? [[0, o.v || 'a']] : o.v;
    const fm = (key, k) => clamp((Array.isArray(key) ? key[k] : (VOWELS[key] || VOWELS.a)[k]) * fs, 80, e.fmax);
    let ng = null;
    if (o.breath) {
      const n = c.createBufferSource();
      n.buffer = e.white; n.loop = true;
      ng = c.createGain(); ng.gain.value = o.breath * 0.5;
      n.connect(ng);
      this._reg(n, T, T + D + 0.004, e.rand() * 1.5);
    }
    const amps = o.amps || [3.2, 1.9, 1.0];
    for (let k = 0; k < 3; k += 1) {
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = o.q || 7;
      bp.frequency.setValueAtTime(fm(seq[0][1], k), T);
      for (let i = 1; i < seq.length; i += 1) bp.frequency.setTargetAtTime(fm(seq[i][1], k), T + seq[i][0] / this.rate, 0.014);
      const gk = c.createGain();
      gk.gain.value = amps[k];
      s.connect(bp); if (ng) ng.connect(bp);
      bp.connect(gk); gk.connect(sum);
    }
    const body = o.body === undefined ? 0.3 : o.body;
    if (body > 0) {
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = clamp(420 * fs, 100, 2000); lp.Q.value = -3;
      const gb = c.createGain(); gb.gain.value = body;
      s.connect(lp); lp.connect(gb); gb.connect(sum);
    }
    let node = sum;
    if (o.syl) {
      const sg = c.createGain();
      sg.gain.setValueAtTime(0, T);
      for (let i = 0; i < o.syl.length; i += 1) {
        const on = T + o.syl[i][0] / this.rate;
        sg.gain.setTargetAtTime(1, on, 0.005);
        sg.gain.setTargetAtTime(0, on + o.syl[i][1] / this.rate, 0.01);
      }
      sum.connect(sg);
      node = sg;
    }
    node.connect(o.to || this.out);
    this._reg(s, T, T + D + 0.004);
    return s;
  }

  // Short high click (key, latch, pen, hammer).
  click(t, g, hp) { return this.noise(t, 0.006, g, { hp: hp || 3000, a: 0.0005 }); }

  bus(g, to) {
    const n = this.ctx.createGain();
    n.gain.value = g === undefined ? 1 : g;
    n.connect(to || this.out);
    this.aux.push(n);
    return n;
  }

  // A filter to route several sources through; pass t and d to sweep it.
  filt(type, f, q, to, t, d) {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    const qq = q === undefined ? 0.707 : q;
    b.Q.value = type === 'lowpass' || type === 'highpass' ? 20 * Math.log10(Math.max(qq, 0.05)) : qq;
    if (t !== undefined) this._auto(b.frequency, f, this.T(t), d / this.rate, this.rate, false, this.e.fmax);
    else b.frequency.value = clamp((typeof f === 'number' ? f : f[0]) * this.rate, 10, this.e.fmax);
    b.connect(to || this.out);
    this.aux.push(b);
    return b;
  }

  // Distortion bus: 'soft' (tanh), 'hard' (clip), 'stair' (bitcrush), 'fold'. Returns its input node.
  shape(kind, drive, to, post) {
    const c = this.ctx;
    const inp = c.createGain();
    inp.gain.value = drive || 1;
    const ws = c.createWaveShaper();
    ws.curve = this.e.curve(kind);
    inp.connect(ws);
    const pg = c.createGain();
    pg.gain.value = post === undefined ? 1 : post;
    ws.connect(pg); pg.connect(to || this.out);
    this.aux.push(inp, ws, pg);
    return inp;
  }

  // Feedback echo bus (dry passes through). Returns its input node.
  echo(time, fb, wet, to) {
    const c = this.ctx;
    const dt = time / this.rate;
    const inp = c.createGain();
    const dl = c.createDelay(Math.max(0.1, dt * 1.2));
    const f = c.createGain();
    const w = c.createGain();
    dl.delayTime.value = dt; f.gain.value = fb; w.gain.value = wet === undefined ? 0.5 : wet;
    const dest = to || this.out;
    inp.connect(dest); inp.connect(dl); dl.connect(f); f.connect(dl); dl.connect(w); w.connect(dest);
    this.tail = Math.max(this.tail, dt * Math.ceil(Math.log(0.01) / Math.log(clamp(fb, 0.05, 0.95))));
    this.aux.push(inp, dl, f, w);
    return inp;
  }

  // Send the whole voice to the shared room reverb.
  rev(amount) {
    if (!this.send || !(amount > 0)) return;
    const s = this.ctx.createGain();
    s.gain.value = amount;
    this.out.connect(s); s.connect(this.send);
    this.aux.push(s);
  }

  finish() {
    if (this.tail > 0) {
      // keep the voice alive (and counted) while an echo rings out: a silent sentinel source marks the end
      const c = this.ctx;
      const s = c.createConstantSource ? c.createConstantSource() : c.createOscillator();
      const z = c.createGain();
      z.gain.value = 0;
      s.connect(z); z.connect(this.out);
      this.aux.push(z);
      this._reg(s, this.t0, this.lastStop + this.tail);
    }
    const st = this.e.stats;
    if (st) st.voices.push(this.t0, this.end, this.name);
    if (!this.e.offline) {
      if (this.lastSrc) this.lastSrc.onended = () => this.dispose();
      else this.dispose(); // a recipe that made no sound: nothing will ever fire onended
    }
    return this;
  }

  // Steal: fade out in a few ms and stop everything.
  kill(t) {
    const tt = t + 0.03;
    try {
      this.out.gain.cancelScheduledValues(t);
      this.out.gain.setTargetAtTime(0, t, 0.006);
      for (let i = 0; i < this.srcs.length; i += 1) this.srcs[i].stop(tt);
    } catch (err) { /* already stopped */ }
    if (this.end > tt) this.end = tt;
  }

  dispose() {
    if (this.dead) return;
    this.dead = true;
    try { this.out.disconnect(); } catch (err) { /* ignore */ }
    for (let i = 0; i < this.aux.length; i += 1) { try { this.aux[i].disconnect(); } catch (err) { /* ignore */ } }
    this.srcs.length = 0;
    this.aux.length = 0;
  }
}

export function createEngine(ctx, opts = {}) {
  const offline = opts.offline !== undefined ? !!opts.offline : typeof ctx.startRendering === 'function';
  const rand = mulberry32(opts.seed !== undefined ? opts.seed : (Date.now() ^ 0x9e3779b9) >>> 0);
  const gain = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };

  // master chain
  const sum = gain(1);
  const dc = ctx.createBiquadFilter();
  dc.type = 'highpass'; dc.frequency.value = 28; dc.Q.value = -3;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -15; comp.knee.value = 9; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.14;
  const pre = gain(0.5);
  const clip = ctx.createWaveShaper();
  clip.curve = limiterCurve();
  const master = gain(1);
  // opts.bypass (tools only) skips the compressor and limiter so tools/audio/render.mjs can measure raw levels
  if (opts.bypass) { sum.connect(dc); dc.connect(master); } else { sum.connect(dc); dc.connect(comp); comp.connect(pre); pre.connect(clip); clip.connect(master); }
  master.connect(ctx.destination);

  // buses
  const sfxBus = gain(SFX_TRIM);
  const musicBus = gain(MUSIC_TRIM);
  const stingBus = gain(MUSIC_TRIM); // music stings: governed by the music volume but never ducked by the SFX they celebrate
  const duck = gain(1);
  sfxBus.connect(sum); musicBus.connect(duck); duck.connect(sum); stingBus.connect(sum);

  // one shared room reverb for everything (sends are per bus so the volume sliders govern the tails too)
  const conv = ctx.createConvolver();
  conv.buffer = impulseResponse(ctx, mulberry32(0xbadc0de), 0.75);
  const revSfx = gain(SFX_TRIM);
  const revMusic = gain(MUSIC_TRIM);
  const revOut = gain(REVERB_RETURN);
  revSfx.connect(conv); revMusic.connect(conv); conv.connect(revOut); revOut.connect(sum);

  const vol = { master: 1, music: 1, sfx: 1 };
  const ducking = { depth: 0, end: -1 };
  let muted = false;
  const curves = new Map();
  const waves = new Map();
  const active = [];
  const lastPlayed = new Map();

  const e = {
    ctx,
    offline,
    rand,
    cursor: 0, // offline "now": the renderer advances it
    fmax: ctx.sampleRate * 0.45,
    white: noiseBuffer(ctx, 2, rand, false),
    pink: noiseBuffer(ctx, 2, rand, true),
    sfxBus,
    musicBus,
    stingBus,
    revSfx,
    revMusic,
    master,
    stats: opts.stats ? { src: [], voices: [], played: 0, rateLimited: 0, dropped: 0, stolen: 0 } : null,

    now() { return offline ? e.cursor : ctx.currentTime; },

    curve(kind) {
      let c = curves.get(kind);
      if (!c) { c = shaperCurve(kind); curves.set(kind, c); }
      return c;
    },

    setWave(osc, type) {
      if (!type || NATIVE_WAVES[type]) { if (type) osc.type = type; return; }
      let w = waves.get(type);
      if (w === undefined) {
        const tb = waveTable(type);
        w = tb ? ctx.createPeriodicWave(tb.re, tb.im) : null;
        waves.set(type, w);
      }
      if (w) osc.setPeriodicWave(w); else osc.type = 'sawtooth';
    },

    // A voice routed anywhere (the music uses this for notes).
    voice(dest, t0, gainValue, rate) { return new Voice(e, t0, rate || 1, dest, gainValue); },

    // Play a named effect. opts: { vol = 1, pan = 0 (-1..1), rate = 1, when = absolute time (tools only) }.
    sfx(name, o) {
      const def = SFX[name];
      if (!def) return null;
      const now = e.now();
      const t = o && o.when > now ? o.when : now;
      const st = e.stats;
      const last = lastPlayed.get(name);
      if (last !== undefined && Math.abs(t - last) < LIMITS.rateLimit) { if (st) st.rateLimited += 1; return null; }
      let v0 = o && o.vol !== undefined ? +o.vol : 1;
      if (v0 !== v0) v0 = 1; // NaN (a caller's missing number) plays at full volume instead of vanishing
      if (!(v0 > 0.001)) return null;
      const volume = Math.min(v0, 2);
      const pan = o && o.pan ? clamp(+o.pan, -1, 1) || 0 : 0;
      const rate = o && o.rate ? clamp(+o.rate, 0.25, 4) || 1 : 1;
      const level = volume * def.pri;
      if (!e.admit(now, t, level)) { if (st) st.dropped += 1; return null; }
      lastPlayed.set(name, t);
      const v = e.sfxVoice(t, rate, volume * def.gain, pan);
      v.name = name;
      v.lvl = level;
      try { def.fn(v, e); } catch (err) { v.kill(t); v.dispose(); return null; }
      v.finish();
      active.push(v);
      if (def.duck) e.duck(def.duck * Math.min(1, volume), Math.min(v.end - t, 1.2), t); // quiet (far away) hits barely dip the music
      if (st) st.played += 1;
      return v;
    },

    // Polyphony cap: when full, steal the quietest voice, or drop the newcomer if IT is the quietest.
    admit(now, t, level) {
      let n = 0;
      for (let i = 0; i < active.length; i += 1) if (active[i].end > now) { active[n] = active[i]; n += 1; }
      active.length = n;
      if (n < LIMITS.sfxVoices) return true;
      let q = -1;
      let ql = Infinity;
      for (let i = 0; i < n; i += 1) { const l = active[i].level(now); if (l < ql) { ql = l; q = i; } }
      if (ql >= level) return false;
      active[q].kill(t);
      active.splice(q, 1);
      if (e.stats) e.stats.stolen += 1;
      return true;
    },

    sfxVoice(t, rate, gainValue, pan) {
      let dest = sfxBus;
      let p = null;
      if (pan && ctx.createStereoPanner) {
        p = ctx.createStereoPanner();
        p.pan.value = pan;
        p.connect(sfxBus);
        dest = p;
      }
      const v = new Voice(e, t, rate, dest, gainValue);
      v.send = revSfx;
      if (p) v.aux.push(p);
      return v;
    },

    // "Animalese" babble: n short pitched syllables; the integer seed fixes the character's voice
    // (pitch, buzz, mouth size, speed, lilt) while the syllables themselves vary from line to line.
    blip(seed, n, o) {
      const now = e.now();
      const t = o && o.when > now ? o.when : now;
      let talking = 0;
      for (let i = 0; i < active.length; i += 1) if (active[i].name === 'blip' && active[i].end > now) talking += 1;
      if (talking >= LIMITS.blips) return null;
      const volume = clamp(o && o.vol !== undefined ? +o.vol : 1, 0, 2) || 0;
      if (!(volume > 0.001) || !e.admit(now, t, volume * 0.6)) return null;
      const count = clamp(Math.round(+n) || 6, 1, 24);
      const rnd = mulberry32((Math.imul((seed | 0) ^ 0x51ed27, 0x9e3779b1) >>> 0) + 1);
      const base = 100 * Math.pow(2, rnd() * 1.75); // 100..336 Hz speaking pitch
      const wave = ['triangle', 'sawtooth', 'pulse25', 'pulse12', 'reed'][Math.floor(rnd() * 5)];
      const fs = 0.8 + rnd() * 0.6;
      const gap = 1 / (10.5 + rnd() * 6.5); // syllables per second
      const jitter = 1 + rnd() * 3.5; // semitones
      const keys = 'aeiouE@';
      const pool = [keys[Math.floor(rnd() * 7)], keys[Math.floor(rnd() * 7)], keys[Math.floor(rnd() * 7)], 'a'];
      const lilt = rnd() < 0.5 ? -3 : 3; // falls like a statement or rises like a question
      const syl = [];
      const pitch = [];
      const vowels = [];
      for (let i = 0; i < count; i += 1) {
        const at = i * gap;
        const semis = (rand() * 2 - 1) * jitter + (i === count - 1 ? lilt : 0);
        syl.push([at, gap * 0.6]);
        pitch.push([at, base * Math.pow(2, semis / 12)]);
        vowels.push([at, pool[Math.floor(rand() * pool.length)]]);
      }
      const pan = o && o.pan ? clamp(+o.pan, -1, 1) || 0 : 0;
      const v = e.sfxVoice(t, 1, volume * 0.5, pan);
      v.name = 'blip';
      v.lvl = volume * 0.6;
      try {
        v.vox(pitch, 0, count * gap + 0.04, 0.38, { step: true, v: vowels, syl, wave, fs, q: 5, body: 0.35 });
      } catch (err) { v.kill(t); v.dispose(); return null; }
      v.finish();
      active.push(v);
      if (e.stats) e.stats.played += 1;
      return v;
    },

    // Dip the music under a big effect (depth 0..1 = how much is taken away), then let it back.
    // A duck that arrives while a deeper or longer one is still holding merges with it instead of releasing it early.
    duck(depth, hold, when) {
      const t = when === undefined ? e.now() : when;
      let d = clamp(+depth || 0, 0, 0.9);
      let end = t + Math.max(0.05, hold || 0.2);
      if (ducking.end > t) { d = Math.max(d, ducking.depth); end = Math.max(end, ducking.end); }
      ducking.depth = d; ducking.end = end;
      const p = duck.gain;
      p.cancelScheduledValues(t);
      p.setTargetAtTime(1 - d, t, 0.012);
      p.setTargetAtTime(1, end, 0.14);
    },

    // Volumes are 0..1 slider positions; the gain is the square (feels even to the ear).
    setVolume(v) {
      if (!v) return;
      const t = e.now();
      const set = (key, x) => { if (x !== undefined && Number.isFinite(+x)) vol[key] = clamp(+x, 0, 1); };
      set('master', v.master); set('music', v.music); set('sfx', v.sfx);
      sfxBus.gain.setTargetAtTime(SFX_TRIM * vol.sfx * vol.sfx, t, 0.02);
      revSfx.gain.setTargetAtTime(SFX_TRIM * vol.sfx * vol.sfx, t, 0.02);
      musicBus.gain.setTargetAtTime(MUSIC_TRIM * vol.music * vol.music, t, 0.02);
      stingBus.gain.setTargetAtTime(MUSIC_TRIM * vol.music * vol.music, t, 0.02);
      revMusic.gain.setTargetAtTime(MUSIC_TRIM * vol.music * vol.music, t, 0.02);
      if (!muted) master.gain.setTargetAtTime(vol.master * vol.master, t, 0.02);
    },

    setMuted(b) {
      muted = !!b;
      master.gain.setTargetAtTime(muted ? 0 : vol.master * vol.master, e.now(), 0.015);
    },

    activeVoices() {
      const now = e.now();
      let n = 0;
      for (let i = 0; i < active.length; i += 1) if (active[i].end > now) n += 1;
      return n;
    },
  };
  return e;
}

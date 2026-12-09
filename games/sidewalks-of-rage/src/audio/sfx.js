// The SFX kit: every effect is a small synthesis recipe built from the Voice helpers in engine.js.
// Original sounds only: no samples, no imitation of any real app's chimes or any real person's voice.
//
//   SFX[name] = { fn(voice, engine), gain, pri, duck, cls }
//     gain  loudness trim (class target x the measured correction in trim.js, written by tools/audio/render.mjs)
//     pri   who survives when the 12-voice cap is hit (level = vol x pri)
//     duck  how much the music dips under it (0..1), scaled by the caller's volume
//     cls   loudness class: A = events, B = heavy combat, C = ordinary combat / chimes, D = whooshes / ticks, E = chart blips
//
// Times are seconds from the start of the effect; `rate` (engine) scales pitch up and time down together.
import { TRIM } from './trim.js';

export const SFX = {};
export const CLASS_DB = Object.freeze({ A: 0, B: -1.5, C: -4.5, D: -9, E: -11 });

function def(name, cls, pri, duck, fn) {
  SFX[name] = { fn, cls, pri, duck, gain: TRIM[name] === undefined ? 0.5 : TRIM[name] };
}
const alias = (name, of) => { SFX[name] = SFX[of]; };

// ---------------------------------------------------------------------------------------------- building blocks
// FM bell / ding. ratio 3.5 = glassy, 2 = phone ping, 2.76 = struck metal, 1.41 = pot.
const bell = (v, f, t, d, g, ratio = 3.5, idx = 4) => v.fm(f, ratio, [idx, 0.05], t, d, g, { id: d * 0.6 });
// Marimba-ish chime note for the video-call sounds (our own timbre: sine + soft octave + a 4th-harmonic tick).
const chime = (v, f, t, d, g) => {
  v.osc('sine', f, t, d, g);
  v.osc('triangle', f * 2, t, d * 0.5, g * 0.22);
  v.osc('sine', f * 4, t, 0.05, g * 0.18);
};
// Low body of an impact through the voice's soft clipper.
const thud = (v, t, f0, f1, d, g, to) => v.osc('sine', [f0, f1], t, d, g, { a: 0.002, to });
// Band-passed air: swells to its loudest at `peak` (0..1 of the duration), then dies.
const whoosh = (v, t, d, f0, f1, g, q = 3, peak = 0.5) => v.noise(t, d, g, { bp: [f0, f1], bq: q, env: [[d * peak, 1]] });
// Elastic mask-strap snap: a falling "thwip", a click and a short twang.
const twang = (v, t, g, p = 1) => {
  v.osc('triangle', [900 * p, 250 * p], t, 0.035, g * 0.8);
  v.click(t, g * 0.6, 3500);
  v.osc('triangle', 330 * p, t + 0.02, 0.1, g * 0.6, { vib: [30, 90] });
};
// Pump squirt: noise through a resonant lowpass that opens and closes, plus a bubble.
const squirt = (v, t, g, d = 0.16) => {
  v.noise(t, d, g, { lp: [[0, 300], [d * 0.45, 1800], [d, 500]], lq: 6, env: [[d * 0.3, 1]] });
  v.osc('sine', [200, 500], t + d * 0.5, 0.06, g * 0.4);
};
// Shockwave: a clipped sub drop under a closing noise burst.
const boom = (v, t, g, d = 0.5) => {
  const c = v.shape('soft', 2.2, undefined, 0.6);
  v.osc('sine', [115, 32], t, d, g, { to: c, a: 0.002 });
  v.noise(t, d * 0.6, g * 0.6, { lp: [2600, 200], to: c });
};
// Short section-brass note (two detuned rolled-off saws, the filter opens with the attack: "bwah").
const brass = (v, f, t, d, g) => {
  v.osc('brass', f, t, d, g * 0.62, { lp: [[0, f * 2], [0.04, f * 6], [d, f * 3]], lq: 1.2, env: 'gate', a: 0.02, r: 0.05 });
  v.osc('brass', f, t, d, g * 0.38, { det: 9, lp: f * 5, env: 'gate', a: 0.025, r: 0.05 });
};
// Wordless cartoon mumble: n syllables at sps per second around `base` Hz.
const babble = (v, t, n, base, sps, g, o = {}) => {
  const gap = 1 / sps;
  const keys = o.keys || 'aeiou@E';
  const syl = []; const pitch = []; const vow = [];
  for (let i = 0; i < n; i += 1) {
    const at = i * gap;
    syl.push([at, gap * 0.62]);
    pitch.push([at, base * 2 ** ((v.rr(-1, 1) * (o.jit === undefined ? 2 : o.jit) + (o.slope || 0) * i) / 12)]);
    vow.push([at, keys[Math.floor(v.r() * keys.length)]]);
  }
  v.vox(pitch, t, n * gap + 0.03, g, { step: true, v: vow, syl, wave: o.wave || 'sawtooth', fs: o.fs || 1, q: 5, body: 0.3, to: o.to });
};
// Synth horse whinny: a formant voice that climbs, shakes harder and harder, falls, and ends in a lip flutter.
const whinny = (v, t, g, d = 0.9) => {
  v.vox([[0, 520], [d * 0.18, 1150], [d * 0.55, 800], [d, 340]], t, d, g, {
    v: [[0, [900, 2400, 3300]]], q: 5, breath: 0.25, body: 0.1,
    vib: [[12, 15], [[0, 20], [d * 0.3, 70], [d, 170]]], env: [[0.05, 1], [d * 0.6, 0.8]],
  });
  v.noise(t + d * 0.92, 0.2, g * 0.45, { bp: 700, bq: 1, am: [28, 1, 'square'] });
};
const clop = (v, t, g) => {
  v.osc('sine', [1150, 700], t, 0.03, g, { bp: 900, bq: 3 });
  v.noise(t, 0.02, g * 0.6, { bp: 1300, bq: 4 });
};
// Raptor screech: a harsh falling whistle with a rattle in it.
const screech = (v, t, g, d = 0.55) => {
  const c = v.shape('soft', 2, undefined, 0.6);
  v.osc('sawtooth', [[0, 2500], [0.06, 3300], [d * 0.6, 2900], [d, 1900]], t, d, g, {
    to: c, bp: [3000, 2200], bq: 2.5, am: [[55, 38], 0.7, 'sawtooth'], env: [[0.03, 1], [d * 0.7, 0.8]],
  });
  v.noise(t, d, g * 0.25, { bp: [3600, 2400], bq: 3, env: [[0.05, 1]] });
};
// Kitchen percussion for the 7 pm applause: an inharmonic clang.
const clang = (v, f, t, g, d = 0.16) => {
  v.fm(f, 1.41, [3.2, 0.3], t, d, g, { id: d * 0.5 });
  v.osc('sine', f * 2.76, t, d * 0.4, g * 0.25);
};
// A crowd "woo": one rising and falling formant voice.
const woo = (v, t, f, d, g, to) => v.vox([[0, f * 0.8], [d * 0.35, f * 1.3], [d, f]], t, d, g, {
  v: [[0, 'u'], [d * 0.3, 'o']], fs: 1.1, q: 4, vib: [6, 30, 0.15], env: [[d * 0.25, 1], [d * 0.7, 0.7]], to,
});
// Steel-pan-ish pluck for the Florida jingle.
const pan = (v, f, t, d, g) => {
  v.fm(f, 2, [1.6, 0.2], t, d, g, { id: 0.08 });
  v.osc('sine', f * 4.02, t, d * 0.3, g * 0.12);
};
// Accelerating (or random) tick times for tape measures, typing and countdown clocks.
const ticks = (t0, t1, gap, mul, min = 0.005) => {
  const out = [];
  let t = t0; let g = gap;
  while (t < t1) { out.push(t); t += g; g = Math.max(min, g * mul); }
  return out;
};

// ---------------------------------------------------------------------------------------------- combat
def('swing_light', 'D', 0.3, 0, (v) => {
  const p = v.rr(0.9, 1.15);
  whoosh(v, 0, 0.1, 600 * p, 2400 * p, 0.6, 4, 0.45);
});

def('swing_heavy', 'D', 0.35, 0, (v) => {
  const p = v.rr(0.9, 1.1);
  whoosh(v, 0, 0.17, 350 * p, 1900 * p, 0.6, 3, 0.55);
  whoosh(v, 0.02, 0.14, 900, 3600, 0.25, 5, 0.6);
  v.osc('sine', [140, 230], 0, 0.15, 0.25, { env: [[0.08, 1]] });
});

// light: a slap layer, a "pok" body and a click
def('hit_light', 'C', 0.6, 0.12, (v) => {
  const p = v.rr(0.92, 1.08);
  v.noise(0, 0.03, 0.9, { bp: 1800 * p, bq: 1.2, a: 0.001 });
  v.osc('sine', [250 * p, 120 * p], 0, 0.06, 0.85, { a: 0.001 });
  v.click(0, 0.35, 4000);
});

// heavy: click, clipped sub body, crunch, smack, and a low tail for weight
def('hit_heavy', 'B', 0.8, 0.3, (v) => {
  const p = v.rr(0.94, 1.06);
  v.click(0, 0.5, 3500);
  const c = v.shape('soft', 2.2, undefined, 0.6);
  thud(v, 0, 175 * p, 42, 0.22, 0.9, c);
  v.noise(0, 0.11, 0.7, { lp: 900, to: c, a: 0.001 });
  v.noise(0.004, 0.05, 0.45, { bp: 2600 * p, bq: 0.9 });
  v.osc('triangle', [95, 60], 0.02, 0.18, 0.3);
});

// counter hit: the heavy body with a bright crack on top and a ringing "caught you" zing
def('hit_counter', 'B', 0.85, 0.32, (v) => {
  v.click(0, 0.6, 5000);
  v.noise(0, 0.045, 0.8, { hp: 2200, a: 0.0005 });
  const c = v.shape('soft', 2.5, undefined, 0.55);
  thud(v, 0, 200, 48, 0.2, 0.9, c);
  v.noise(0, 0.09, 0.6, { lp: 1100, to: c });
  v.fm(1480, 2.76, [5, 0.2], 0.01, 0.34, 0.32, { id: 0.2 });
  v.osc('square', [660, 1320], 0, 0.07, 0.16, { lp: 5000 });
  v.rev(0.25);
});

def('block', 'C', 0.55, 0.08, (v) => {
  const p = v.rr(0.95, 1.05);
  v.osc('square', 620 * p, 0, 0.045, 0.2, { hp: 500 });
  v.osc('square', 930 * p, 0, 0.045, 0.14, { hp: 500 });
  v.osc('sine', [140, 80], 0, 0.08, 0.8, { a: 0.001 });
  v.noise(0, 0.035, 0.4, { lp: 1400 });
});

// parry "ting": the bell lands on the frame, the sparkle follows
def('parry', 'B', 0.9, 0.35, (v) => {
  v.click(0, 0.5, 6000);
  v.fm(1320, 3.5, [8, 0.05], 0, 0.5, 0.6, { id: 0.3 });
  [1319, 1976, 2637].forEach((f, i) => v.osc('sine', f, 0.03 * (i + 1), 0.22, 0.2));
  v.noise(0, 0.05, 0.25, { hp: 5000 });
  v.rev(0.35);
});

// guard break: a pane of glass. Crack, a bit-crushed crunch falling away, a sub drop, then shards.
def('guard_break', 'A', 0.9, 0.38, (v) => {
  v.noise(0, 0.04, 0.9, { hp: 4000, a: 0.0005 });
  const st = v.shape('stair', 1.2, undefined, 0.5);
  v.osc('square', [880, 110], 0, 0.25, 0.5, { to: st, lp: 3000 });
  v.osc('sine', [85, 30], 0, 0.3, 0.7);
  v.grains(0.02, 0.5, 26, 0.5, { hp: 5000, len: [0.004, 0.02], pow: 2, jit: 0.6 });
  for (let i = 0; i < 5; i += 1) v.fm(v.rr(2200, 5200), 2.4, [3, 0.1], v.rr(0.03, 0.36), 0.18, 0.13);
  v.rev(0.3);
});

def('dodge', 'D', 0.4, 0, (v) => {
  v.noise(0, 0.07, 0.6, { hp: 2000, bp: [3000, 800], bq: 2.5, env: [[0.02, 1]] });
  v.osc('sine', [900, 1400], 0.01, 0.045, 0.3);
});

def('jump', 'D', 0.35, 0, (v) => {
  v.osc('triangle', [260, 540], 0, 0.11, 0.5, { env: [[0.02, 1], [0.07, 0.6]] });
  v.noise(0, 0.06, 0.15, { bp: [800, 2400], bq: 2 });
});

// grab: a fistful of cloth and a rubbery squeak
def('grab', 'C', 0.7, 0.1, (v) => {
  v.noise(0, 0.03, 0.55, { lp: 1200, a: 0.002 });
  v.noise(0.045, 0.03, 0.45, { lp: 1200, a: 0.002 });
  v.osc('sine', [520, 740], 0.02, 0.07, 0.35, { vib: [38, 40] });
  v.osc('sine', [135, 90], 0, 0.06, 0.5);
});

// throw: an effort grunt, then the victim goes by
def('throw', 'C', 0.7, 0.12, (v) => {
  v.vox([[0, 150], [0.09, 215]], 0, 0.1, 0.4, { v: [[0, '@'], [0.04, 'a']], fs: 0.95, env: 'perc' });
  whoosh(v, 0.06, 0.24, 400, 2800, 0.6, 2.5, 0.6);
  v.osc('sine', [230, 110], 0.08, 0.2, 0.3, { env: [[0.1, 1]] });
});

// knockdown: body on pavement, a slap, one small bounce, grit
def('knockdown', 'B', 0.75, 0.22, (v) => {
  const c = v.shape('soft', 1.8, undefined, 0.65);
  thud(v, 0, 125, 46, 0.2, 0.9, c);
  v.noise(0, 0.09, 0.6, { lp: 600, to: c });
  v.noise(0, 0.03, 0.3, { bp: 1500, bq: 1 });
  v.osc('sine', [90, 50], 0.14, 0.1, 0.35);
  v.noise(0.14, 0.04, 0.2, { lp: 500 });
  v.grains(0.03, 0.25, 6, 0.12, { hp: 3500 });
});

// tech roll: a quick two-step flip up and a swish
def('tech', 'C', 0.7, 0.05, (v) => {
  v.osc('triangle', [500, 1000], 0, 0.06, 0.45);
  v.osc('triangle', [750, 1500], 0.06, 0.07, 0.45);
  whoosh(v, 0, 0.12, 1500, 4500, 0.2, 3, 0.5);
  v.click(0, 0.2);
});

// KO: everything goes slow-motion (a closing filter over a falling saw), sub boom, crash
def('ko', 'A', 1, 0.5, (v) => {
  const lp = v.filt('lowpass', [8000, 300], 0.8, undefined, 0, 0.9);
  v.osc('sawtooth', [440, 55], 0, 0.9, 0.4, { to: lp, env: [[0.01, 1], [0.5, 0.6]] });
  v.osc('square', [220, 27.5], 0, 0.9, 0.2, { to: lp });
  const c = v.shape('soft', 2.5, undefined, 0.6);
  thud(v, 0, 150, 36, 0.5, 0.9, c);
  v.noise(0, 0.5, 0.5, { hp: 1800, lp: [9000, 1200] });
  v.click(0, 0.6, 3000);
  v.rev(0.5);
});

// stun: cartoon birds circling over a woozy wobble
def('stun', 'C', 0.6, 0, (v) => {
  for (let i = 0; i < 3; i += 1) v.osc('sine', [1900 + i * 180, 2500 + i * 150, 2000 + i * 100], i * 0.11, 0.09, 0.3, { vib: [28, 60] });
  v.osc('triangle', [600, 300], 0, 0.32, 0.22, { vib: [9, 120] });
});

// generic charge-up that sits under each hero's own special sound
def('special_start', 'C', 0.7, 0.15, (v) => {
  v.osc('sawtooth', [110, 880], 0, 0.4, 0.3, { lp: [600, 5000], env: 'swell', am: [[8, 32], 0.6, 'square'] });
  v.osc('pulse25', [165, 1320], 0, 0.4, 0.15, { env: 'swell' });
  v.noise(0.1, 0.3, 0.15, { hp: 6000, env: 'swell' });
});

// you are in: a rising "bwoop" and a sparkle
def('spawn', 'C', 0.9, 0.1, (v) => {
  v.osc('sine', [300, 900], 0, 0.18, 0.45, { env: [[0.03, 1], [0.12, 0.7]] });
  [784, 988, 1175, 1568].forEach((f, i) => bell(v, f, 0.12 + i * 0.05, 0.3, 0.22));
  v.noise(0, 0.25, 0.15, { hp: 5000, env: 'swell' });
  v.rev(0.3);
});

// ---------------------------------------------------------------------------------------------- UI and the "meeting"
def('select_move', 'D', 0.9, 0, (v) => {
  v.click(0, 0.4, 2500);
  v.osc('triangle', 880, 0, 0.04, 0.35);
});

def('select_pick', 'C', 0.95, 0.1, (v) => {
  v.click(0, 0.4, 2500);
  v.osc('triangle', 660, 0, 0.07, 0.4);
  v.osc('triangle', 990, 0.07, 0.15, 0.45);
  bell(v, 1980, 0.07, 0.3, 0.15);
  v.rev(0.2);
});

// "someone joined the call": our own two notes, a rising fourth
def('join', 'C', 0.95, 0.15, (v) => {
  chime(v, 880, 0, 0.3, 0.5);
  chime(v, 1174.7, 0.1, 0.46, 0.5);
  v.rev(0.3);
});

// "someone left": a falling minor third that droops at the end
def('leave', 'C', 0.9, 0.1, (v) => {
  chime(v, 1174.7, 0, 0.25, 0.42);
  v.osc('sine', [[0, 987.8], [0.2, 987.8], [0.5, 925]], 0.11, 0.5, 0.42);
  v.osc('triangle', 987.8 * 2, 0.11, 0.2, 0.09);
  v.rev(0.3);
});

// the unmute "bl-oop"
def('mute', 'C', 0.95, 0, (v) => {
  v.osc('sine', [440, 660], 0, 0.06, 0.5, { env: 'gate', a: 0.005, r: 0.02 });
  v.osc('sine', [660, 880], 0.09, 0.07, 0.45, { env: 'gate', a: 0.005, r: 0.03 });
  v.osc('triangle', 1320, 0.09, 0.12, 0.1);
});

// chart blips: up is a tense tritone, down a calm falling third
def('curve_up', 'E', 0.2, 0, (v) => {
  v.osc('square', 880, 0, 0.035, 0.3, { lp: 4000 });
  v.osc('square', 1244.5, 0.045, 0.05, 0.3, { lp: 4000 });
});

def('curve_down', 'E', 0.2, 0, (v) => {
  v.osc('triangle', 659.3, 0, 0.04, 0.45);
  v.osc('triangle', 523.3, 0.05, 0.08, 0.45);
});

// EXPONENTIAL x2 (the stakes double): pings in groups of 1, 2, 4, 8, each group faster and higher, then "ka-ching"
def('stakes', 'A', 0.95, 0.3, (v) => {
  v.noise(0, 0.66, 0.16, { bp: [400, 4200], bq: 1.5, env: 'swell' });
  [[0, 1, 440], [0.15, 2, 587.3], [0.3, 4, 784], [0.46, 8, 1046.5]].forEach(([t0, n, f]) => {
    const gap = 0.12 / n;
    for (let i = 0; i < n; i += 1) { v.osc('triangle', f, t0 + i * gap, Math.max(0.03, gap * 0.9), 0.32, { a: 0.002 }); v.osc('sine', f * 2, t0 + i * gap, 0.02, 0.08); }
  });
  v.osc('square', [110, 55], 0.64, 0.12, 0.3, { lp: 900 });
  bell(v, 1568, 0.64, 0.4, 0.3, 2, 2.5);
  bell(v, 2093, 0.7, 0.45, 0.26, 2, 2.5);
  v.grains(0.64, 0.22, 9, 0.25, { bp: 4200, bq: 2, len: [0.006, 0.012] });
  v.rev(0.25);
});

// ---------------------------------------------------------------------------------------------- errands, wagon, promotion
// every shop door in 2020: the thermometer-gun beep, then the sanitiser pump
def('errand_start', 'C', 0.8, 0, (v) => {
  v.osc('square', 2900, 0, 0.07, 0.25, { bp: 2900, bq: 8, env: 'gate', a: 0.002, r: 0.01 });
  squirt(v, 0.1, 0.7);
});

// Fauci errand done: swab squeak-squeak, the card gets stamped, a prim two-note "approved"
def('errand_done_fauci', 'B', 0.85, 0.2, (v) => {
  v.osc('sine', [1500, 2300], 0, 0.06, 0.28, { vib: [45, 50] });
  v.osc('sine', [1700, 2500], 0.08, 0.06, 0.28, { vib: [45, 50] });
  v.noise(0.16, 0.02, 0.3, { hp: 3000 });
  v.noise(0.24, 0.06, 0.6, { lp: 500 });
  v.osc('sine', [110, 70], 0.24, 0.09, 0.8);
  v.click(0.24, 0.3, 2500);
  bell(v, 784, 0.36, 0.25, 0.35);
  bell(v, 1046.5, 0.48, 0.45, 0.4);
  v.rev(0.25);
});

// Rogan errand done: an upvote pop, a notification ding of our own, the phone buzzes, something sizzles
def('errand_done_rogan', 'B', 0.85, 0.2, (v) => {
  v.osc('sine', [300, 900], 0, 0.05, 0.6);
  v.click(0, 0.3, 2000);
  v.fm(1174.7, 2, [3, 0.05], 0.09, 0.3, 0.4, { id: 0.12 });
  v.fm(1568, 2, [3, 0.05], 0.19, 0.45, 0.4, { id: 0.12 });
  v.osc('square', 160, 0.3, 0.16, 0.2, { am: [30, 1, 'square'], lp: 800 });
  v.noise(0.3, 0.4, 0.14, { hp: 4500, am: [23, 0.8, 'sawtooth'], env: [[0.05, 1]] });
  v.rev(0.2);
});

// hop on the bandwagon: slide whistle up, cymbal, a two-note "ta-da"
def('wagon_mount', 'A', 0.95, 0.3, (v) => {
  v.osc('sine', [400, 1200], 0, 0.2, 0.45, { env: 'gate', vib: [7, 15] });
  v.osc('triangle', [800, 2400], 0, 0.2, 0.08, { env: 'gate' });
  v.noise(0.18, 0.35, 0.3, { hp: 6000 });
  brass(v, 349.2, 0.2, 0.1, 0.5);
  brass(v, 523.3, 0.31, 0.3, 0.55);
  v.osc('sine', [75, 50], 0.2, 0.15, 0.6);
  v.rev(0.3);
});

// knocked off: slide whistle down, a sad tuba blat, things clatter
def('wagon_dismount', 'A', 0.95, 0.3, (v) => {
  v.osc('sine', [1200, 300], 0, 0.3, 0.45, { env: 'gate', vib: [7, 15] });
  v.osc('brass', [61, 55], 0.26, 0.32, 0.8, { lp: 420, env: 'gate', a: 0.02, r: 0.08 });
  v.osc('brass', [122, 110], 0.26, 0.32, 0.3, { lp: 700, env: 'gate', a: 0.02, r: 0.08 });
  v.grains(0.25, 0.4, 9, 0.3, { bp: 2400, bq: 1.5, len: [0.01, 0.03], pow: 1.6 });
  v.noise(0.26, 0.5, 0.2, { hp: 5000 });
});

// promotion: a whoosh up, four bells climbing an F major chord, a short brass "ta-daa"
def('promote', 'A', 0.95, 0.3, (v) => {
  v.noise(0, 0.3, 0.2, { bp: [500, 5000], bq: 2, env: 'swell' });
  [698.5, 880, 1046.5, 1396.9].forEach((f, i) => bell(v, f, 0.05 + i * 0.07, 0.5, 0.3));
  brass(v, 698.5, 0.33, 0.45, 0.4);
  brass(v, 880, 0.33, 0.45, 0.28);
  brass(v, 1046.5, 0.33, 0.45, 0.28);
  v.rev(0.35);
});

// ---------------------------------------------------------------------------------------------- round end
// The 7 pm applause: clapping swells from the windows, two pots and a pan lid on a spoon rhythm that almost
// lines up, a couple of distant "woo"s... and one pot that carries on alone after everyone has stopped.
def('pots', 'A', 1, 0.6, (v) => {
  const room = v.bus(1);
  v.noise(0, 3.1, 0.3, { pink: true, bp: 1900, bq: 0.6, env: [[1.1, 1], [2.3, 0.9]], to: room });
  v.grains(0, 3.0, 130, 0.5, { bp: 1500, bq: 0.9, len: [0.009, 0.018], pow: 0.8, jit: 0.6, to: room });
  v.grains(0.3, 2.6, 90, 0.4, { bp: 2600, bq: 1.1, len: [0.008, 0.015], jit: 0.6, to: room });
  for (let t = 0.12; t < 2.85; t += 0.215) clang(v, 523, t + v.rr(-0.012, 0.012), 0.5);
  for (let t = 0.2; t < 2.8; t += 0.262) clang(v, 698, t + v.rr(-0.012, 0.012), 0.42);
  for (let t = 0.45; t < 2.7; t += 0.43) clang(v, 1108, t + v.rr(-0.015, 0.015), 0.3, 0.22);
  woo(v, 0.7, 520, 0.5, 0.16, room);
  woo(v, 1.5, 660, 0.45, 0.14, room);
  woo(v, 2.1, 440, 0.55, 0.14, room);
  clang(v, 523, 3.2, 0.4);
  clang(v, 523, 3.46, 0.36);
  clang(v, 523, 3.75, 0.26);
  clang(v, 523, 4.2, 0.1); // "...oh. everyone stopped."
  v.rev(0.45);
});

// The convoy: air horns "baw-baw-baaaw" over a diesel idle, a train-horn cluster, whoops, an air brake,
// and one tiny apologetic "meep".
def('honk', 'A', 1, 0.6, (v) => {
  const sq = v.shape('soft', 3, v.filt('bandpass', 900, 0.7), 0.5);
  const horn = (t, d, g) => {
    v.osc('sawtooth', [[0, 296], [0.06, 311], [d, 309]], t, d, g, { to: sq, env: 'gate', a: 0.05, r: 0.07 });
    v.osc('sawtooth', [[0, 352], [0.06, 370], [d, 367]], t, d, g, { to: sq, env: 'gate', a: 0.05, r: 0.07 });
  };
  horn(0, 0.2, 0.5);
  horn(0.3, 0.2, 0.5);
  horn(0.6, 1.0, 0.5);
  const tr = v.shape('soft', 2.5, v.filt('bandpass', 700, 0.6), 0.4);
  [277.2, 329.6, 392, 466.2, 554.4].forEach((f) => v.osc('sawtooth', f, 0.75, 1.15, 0.16, { to: tr, env: 'gate', a: 0.08, r: 0.15 }));
  v.osc('sawtooth', 45, 0, 2.2, 0.3, { lp: 300, am: [12, 0.8], env: 'gate', a: 0.1, r: 0.3 });
  woo(v, 0.9, 480, 0.5, 0.14);
  woo(v, 1.4, 620, 0.45, 0.12);
  v.noise(2.05, 0.22, 0.3, { hp: 3500, env: [[0.02, 1]] });
  v.osc('pulse25', [880, 930], 2.55, 0.09, 0.18, { lp: 4000, env: 'gate', a: 0.01, r: 0.03 });
  v.rev(0.4);
});

// ---------------------------------------------------------------------------------------------- statuses
def('st_horse', 'B', 0.85, 0.2, (v) => {
  whinny(v, 0, 0.6, 0.8);
  [0.5, 0.58, 0.68, 0.84, 0.92, 1.02].forEach((t, i) => clop(v, t, i % 3 === 2 ? 0.5 : 0.35));
  v.rev(0.2);
});

// boxed in (also the bungalow landing): THUNK, the sheet wobbles, latch, deadbolt
def('st_quarantine', 'A', 0.85, 0.3, (v) => {
  const c = v.shape('soft', 2, undefined, 0.6);
  thud(v, 0, 140, 50, 0.25, 0.9, c);
  v.noise(0, 0.08, 0.6, { lp: 700, to: c });
  v.noise(0, 0.04, 0.35, { bp: 600, bq: 1 });
  v.osc('sine', 55, 0.05, 0.35, 0.3, { am: [9, 0.9] });
  v.osc('sine', [2200, 2500], 0.06, 0.05, 0.08);
  v.click(0.28, 0.5, 2500);
  v.osc('square', 1800, 0.28, 0.015, 0.2);
  v.click(0.36, 0.6, 1800);
  v.osc('sine', [300, 180], 0.36, 0.04, 0.3);
  v.rev(0.3);
});

// masked: the strap snaps on, then a muffled "mmmph!"
def('st_silence', 'B', 0.8, 0.15, (v) => {
  twang(v, 0, 0.8);
  v.vox([[0, 190], [0.08, 245], [0.3, 170]], 0.1, 0.32, 0.6, { v: 'm', q: 4, body: 0.6, to: v.filt('lowpass', 700, 0.8) });
});

// hijacked ("connected"): a modem-ish handshake of our own, signal bars climbing, one confirming ding
def('st_hijack', 'B', 0.8, 0.15, (v) => {
  const st = v.shape('stair', 1.5, undefined, 0.5);
  const f = [];
  for (let i = 0; i < 9; i += 1) f.push([i * 0.035, v.rr(900, 2600)]);
  v.osc('square', f, 0, 0.32, 0.3, { step: true, to: st, lp: 4500, env: 'gate' });
  v.noise(0.1, 0.2, 0.15, { bp: 2000, bq: 6, am: [60, 1, 'square'] });
  [660, 880, 1100, 1320].forEach((x, i) => v.osc('square', x, 0.32 + i * 0.05, 0.04, 0.22, { lp: 5000 }));
  bell(v, 1760, 0.54, 0.3, 0.25);
});

// flattened: a squash, then the line goes down and stays flat
def('st_flat', 'B', 0.8, 0.15, (v) => {
  v.noise(0, 0.07, 0.7, { lp: 900 });
  v.osc('sine', [160, 50], 0, 0.12, 0.8);
  v.noise(0.01, 0.05, 0.3, { bp: 2200, bq: 1 });
  v.osc('triangle', [[0, 700], [0.28, 180], [0.5, 170]], 0.05, 0.5, 0.35, { env: 'gate', vib: [11, 25], lp: [3000, 500] });
  v.noise(0.05, 0.4, 0.15, { bp: [2500, 500], bq: 2 });
});

// HEDGED ("pending peer review"): a plunger-muted "wahh" that sags like a slowing tape, three slow pending ticks,
// a small "?" at the end, all in a little fog
def('st_hedged', 'B', 0.8, 0.15, (v) => {
  v.noise(0, 0.95, 0.16, { pink: true, lp: 800, env: [[0.2, 1], [0.7, 0.7]] });
  v.osc('brass', [[0, 311], [0.12, 300], [0.48, 226]], 0, 0.5, 0.55, { bp: [[0, 520], [0.12, 1400], [0.48, 430]], bq: 2.5, env: 'gate', a: 0.025, r: 0.1, vib: [5, 22, 0.15] });
  [0.3, 0.5, 0.72].forEach((t) => { v.click(t, 0.35, 2000); v.osc('sine', 1320, t, 0.018, 0.16); });
  v.osc('sine', [[0, 660], [0.06, 660], [0.17, 990]], 0.8, 0.18, 0.28, { env: [[0.03, 1], [0.12, 0.8]] });
  v.rev(0.3);
});

// account frozen: the till drawer clunks shut, "declined" buzzes twice, ice creeps over it
def('st_freeze', 'A', 0.85, 0.25, (v) => {
  v.click(0, 0.5, 2000);
  v.osc('sine', [180, 80], 0, 0.08, 0.8);
  v.noise(0, 0.05, 0.5, { lp: 900 });
  v.osc('square', 150, 0.09, 0.09, 0.3, { lp: 900 });
  v.osc('square', 150, 0.21, 0.13, 0.3, { lp: 900 });
  v.grains(0.02, 0.5, 22, 0.35, { hp: 5500, len: [0.003, 0.012], pow: 1.8, jit: 0.5 });
  v.fm(3100, 1.6, [2, 0.1], 0.04, 0.5, 0.18);
  v.fm(4150, 1.6, [2, 0.1], 0.12, 0.5, 0.12);
  v.rev(0.3);
});

// ---------------------------------------------------------------------------------------------- specials: Team Fauci
// SAFE & EFFECTIVE*. The plunger draws back with a squeak while a four-note pharma-ad jingle plays...
def('sp_fauci_start', 'A', 0.95, 0.3, (v) => {
  v.osc('triangle', [[0, 190], [0.55, 540]], 0, 0.6, 0.3, { vib: [30, 25], env: 'gate', lp: 2500 });
  v.noise(0, 0.6, 0.12, { bp: [700, 2600], bq: 3, env: 'swell' });
  v.osc('sine', [1800, 2600], 0.6, 0.04, 0.4);
  [784, 1046.5, 1318.5, 1174.7].forEach((f, i) => bell(v, f, 0.3 + i * 0.09, 0.3, 0.24));
  v.rev(0.25);
});
// ...and when it lands: tsk, plink, squirt, a bright "all done!" and the speed-mumbled small print.
def('sp_fauci_hit', 'A', 1, 0.4, (v) => {
  v.noise(0, 0.02, 0.6, { hp: 5000 });
  v.osc('sine', [1800, 2600], 0.01, 0.04, 0.45);
  squirt(v, 0.03, 0.8, 0.2);
  v.osc('triangle', [320, 180], 0.03, 0.12, 0.35);
  bell(v, 1046.5, 0.24, 0.25, 0.32);
  bell(v, 1568, 0.36, 0.5, 0.36);
  babble(v, 0.5, 12, 150, 17, 0.28, { jit: 1.2, to: v.filt('highpass', 300, 0.7) });
  v.rev(0.25);
});

// PATIENCE WEARING THIN: a long tired "c'mooon" while the patience clock ticks faster and faster
def('sp_biden_start', 'A', 0.9, 0.25, (v) => {
  v.vox([[0, 95], [0.5, 110], [0.95, 150]], 0, 1.0, 0.5, { v: [[0, '@'], [0.4, 'o'], [0.8, 'a']], fs: 0.88, q: 4, vib: [5, 30], breath: 0.3, env: 'swell' });
  ticks(0, 0.95, 0.2, 0.82, 0.03).forEach((t, i) => { v.click(t, 0.35, 2200); v.osc('square', i % 2 ? 1500 : 1900, t, 0.012, 0.15); });
  v.osc('sine', [50, 80], 0, 1.0, 0.4, { env: 'swell' });
});
def('sp_biden_hit', 'A', 0.95, 0.4, (v) => {
  boom(v, 0, 0.9);
  twang(v, 0.05, 0.5);
  twang(v, 0.14, 0.4, 1.1);
  twang(v, 0.21, 0.35, 1.2);
  whoosh(v, 0, 0.5, 200, 4000, 0.3, 1.2, 0.2);
  v.rev(0.3);
});

// CHIP SHOT: a soft boot-up chord of our own (stacked fifths), a double click, the flick
def('sp_gates_start', 'A', 0.9, 0.2, (v) => {
  [392, 587.3, 880, 1318.5].forEach((f, i) => v.osc('triangle', f, i * 0.02, 0.4, 0.16, { env: [[0.08, 1]] }));
  v.click(0.02, 0.5, 2500);
  v.click(0.11, 0.5, 2500);
  v.osc('square', [900, 3200], 0.26, 0.06, 0.2, { lp: 6000 });
  v.rev(0.3);
});
def('sp_gates_hit', 'A', 0.9, 0.25, (v) => {
  v.osc('square', 2100, 0, 0.03, 0.3, { lp: 6000 });
  v.osc('square', 2800, 0.05, 0.03, 0.3, { lp: 6000 });
  const st = v.shape('stair', 1.5, undefined, 0.5);
  const f = [];
  for (let i = 0; i < 7; i += 1) f.push([i * 0.03, v.rr(1000, 3000)]);
  v.osc('square', f, 0.1, 0.22, 0.25, { step: true, to: st, lp: 5000, env: 'gate' });
  v.osc('sine', [140, 70], 0, 0.08, 0.6);
  bell(v, 1760, 0.34, 0.35, 0.3);
});

// SCARF OF THE DAY: the scarf flies out and cracks like a whip, silk hisses after it
def('sp_birx_start', 'A', 0.9, 0.25, (v) => {
  v.noise(0, 0.2, 0.45, { bp: [400, 3000], bq: 3, env: 'swell' });
  v.noise(0.2, 0.016, 0.42, { bp: 6000, bq: 1.5, a: 0.0005 });
  v.click(0.2, 0.35, 5000);
  v.noise(0.2, 0.12, 0.55, { lp: 2500 });
  v.noise(0.25, 0.3, 0.1, { hp: 7000 });
  v.osc('sine', [90, 60], 0.2, 0.06, 0.3);
});
def('sp_birx_hit', 'B', 0.85, 0.2, (v) => {
  for (let i = 0; i < 3; i += 1) v.osc('sine', [300 + i * 60, 420 + i * 90], i * 0.1, 0.09, 0.3, { vib: [40, 60], lp: 2000 });
  v.noise(0, 0.3, 0.25, { lp: 1500, am: [16, 0.9] });
  v.vox([[0, 260], [0.1, 200]], 0.28, 0.12, 0.4, { v: [[0, 'E'], [0.05, '@']], env: 'perc' });
});

// STAY-AT-HOME ORDER: a service bell "ting-ting", then something large comes whistling down
def('sp_newsom_start', 'A', 0.9, 0.2, (v) => {
  bell(v, 2093, 0, 0.3, 0.35, 2.76);
  bell(v, 2093, 0.12, 0.4, 0.35, 2.76);
  v.osc('sine', [[0, 1900], [0.7, 380]], 0.3, 0.7, 0.3, { env: [[0.1, 0.6], [0.65, 1]], vib: [6, 12] });
  v.noise(0.3, 0.7, 0.12, { bp: [3000, 600], bq: 2, env: 'swell' });
});
// (the landing itself is st_quarantine) meanwhile he dines out: a cork, two glasses, fizz
def('sp_newsom_hit', 'B', 0.85, 0.2, (v) => {
  v.osc('sine', [500, 1400], 0, 0.04, 0.6);
  v.noise(0, 0.03, 0.5, { bp: 1800, bq: 1 });
  bell(v, 2637, 0.1, 0.5, 0.3, 3.1);
  bell(v, 3136, 0.13, 0.5, 0.25, 3.1);
  v.noise(0.05, 0.3, 0.12, { hp: 5000, am: [35, 0.7] });
  v.rev(0.3);
});

// FLATTEN THE CURVE: slide projector "ka-chunk", then the leap
def('sp_cuomo_start', 'A', 0.9, 0.25, (v) => {
  v.click(0, 0.6, 1800);
  v.osc('sine', [180, 120], 0, 0.05, 0.6);
  v.click(0.07, 0.5, 2400);
  v.osc('sine', [240, 150], 0.07, 0.05, 0.5);
  v.osc('triangle', [[0, 130], [0.7, 520]], 0.1, 0.7, 0.3, { env: 'swell' });
  v.noise(0.1, 0.7, 0.3, { bp: [300, 2400], bq: 2, env: 'swell' });
});
def('sp_cuomo_hit', 'A', 0.95, 0.4, (v) => {
  v.noise(0, 0.12, 0.8, { lp: 700 });
  v.osc('sine', [130, 40], 0, 0.3, 0.9);
  v.noise(0, 0.25, 0.4, { bp: [1800, 300], bq: 1 });
  v.osc('triangle', [[0, 880], [0.35, 220], [0.6, 220]], 0.05, 0.6, 0.3, { env: 'gate', lp: [4000, 600] });
});

// CONSIDER THE FOLLOWING: a bright "ding!" and a bubbling flask
def('sp_nye_start', 'A', 0.9, 0.2, (v) => {
  bell(v, 1568, 0, 0.35, 0.4);
  for (let i = 0; i < 6; i += 1) { const f = v.rr(300, 700); v.osc('sine', [f, f * 1.9], 0.05 + i * 0.045, 0.04, 0.3); }
  whoosh(v, 0.25, 0.08, 1200, 3600, 0.3, 3, 0.5);
});
def('sp_nye_hit', 'B', 0.85, 0.2, (v) => {
  twang(v, 0, 0.7, 1);
  twang(v, 0.12, 0.7, 1.12);
  twang(v, 0.24, 0.7, 1.26);
  v.vox([[0, 200], [0.1, 250], [0.25, 180]], 0.3, 0.28, 0.55, { v: 'm', q: 4, body: 0.6, to: v.filt('lowpass', 650, 0.8) });
});

// EMERGENCIES ACT: the card reader goes "bip bip", frost forms, the stamp comes down...
def('sp_trudeau_start', 'A', 0.9, 0.2, (v) => {
  v.osc('square', 1960, 0, 0.05, 0.25, { lp: 6000 });
  v.osc('square', 1960, 0.09, 0.05, 0.25, { lp: 6000 });
  v.noise(0.15, 0.5, 0.25, { bp: [500, 3000], bq: 3, env: 'swell' });
  v.osc('sine', [[0, 900], [0.5, 250]], 0.15, 0.5, 0.2, { env: 'swell' });
  v.grains(0.2, 0.45, 10, 0.2, { hp: 6000, len: [0.003, 0.01], pow: 0.7 });
});
// ...ka-CHUNK: the till rings, the drawer rattles, DECLINED, ice.
def('sp_trudeau_hit', 'A', 0.95, 0.35, (v) => {
  v.click(0, 0.7, 2000);
  v.noise(0, 0.06, 0.7, { lp: 600 });
  v.osc('sine', [150, 60], 0, 0.12, 0.9);
  bell(v, 1244.5, 0.06, 0.35, 0.3, 2.4);
  v.grains(0.08, 0.14, 7, 0.3, { bp: 4000, bq: 2 });
  v.osc('square', 147, 0.28, 0.1, 0.35, { lp: 1000 });
  v.osc('square', 147, 0.42, 0.16, 0.35, { lp: 1000 });
  v.grains(0.02, 0.6, 24, 0.3, { hp: 5500, len: [0.003, 0.012], pow: 1.6, jit: 0.5 });
  v.rev(0.3);
});

// EXPRESS UNCERTAINTY ("Well... it's complicated"): a hesitant "hm... hmmm-uh" that wavers around its own pitch,
// swells into a soft fog whoosh as the caveat cloud rolls out, and trails off upward like a question.
def('sp_hank_start', 'A', 0.9, 0.25, (v) => {
  v.vox([[0, 150], [0.1, 141]], 0, 0.12, 0.45, { v: 'm', q: 4, body: 0.6, breath: 0.15, env: [[0.02, 1], [0.08, 0.7]] });
  v.vox([[0, 146], [0.09, 133], [0.19, 151], [0.27, 139], [0.34, 144]], 0.17, 0.36, 0.55, {
    v: [[0, 'm'], [0.24, '@']], q: 4, body: 0.55, breath: 0.2, vib: [4.5, 38, 0.06], env: [[0.12, 1], [0.28, 0.85]],
  });
  v.noise(0.32, 0.72, 0.5, { pink: true, lp: [[0, 350], [0.3, 1500], [0.72, 600]], env: [[0.3, 1], [0.5, 0.55]] });
  v.osc('sine', 220, 0.32, 0.7, 0.12, { am: [3.5, 0.6], env: 'swell', r: 0.25 });
  v.osc('sine', [[0, 392], [0.14, 392], [0.36, 587]], 0.56, 0.42, 0.3, { env: [[0.06, 1], [0.3, 0.8]], vib: [6, 18, 0.2] });
  v.osc('triangle', [[0, 784], [0.14, 784], [0.36, 1175]], 0.56, 0.42, 0.06, { env: [[0.06, 1], [0.3, 0.8]] });
  v.rev(0.4);
});
// the caveat cloud catches someone: a muffled fog puff, a small "hm?" that rises, a tiny footnote ping (the asterisk)
def('sp_hank_hit', 'B', 0.85, 0.2, (v) => {
  v.noise(0, 0.28, 0.7, { pink: true, lp: [1400, 500], a: 0.01 });
  v.osc('sine', [140, 90], 0, 0.08, 0.35);
  v.vox([[0, 165], [0.12, 152], [0.24, 215]], 0.04, 0.3, 0.5, { v: [[0, 'm'], [0.16, '@']], q: 4, body: 0.5, breath: 0.15, env: [[0.03, 1], [0.2, 0.8]] });
  bell(v, 2637, 0.34, 0.25, 0.2);
  v.rev(0.3);
});

// UPDATED GUIDANCE: the tape measure runs out over a PA "bing-bong"
def('sp_walensky_start', 'A', 0.9, 0.2, (v) => {
  v.grains(0, 0.32, 0, 0.5, { times: ticks(0, 0.3, 0.05, 0.8, 0.006), bp: 3500, bq: 3, len: [0.003, 0.006] });
  v.osc('sawtooth', [300, 1500], 0, 0.3, 0.14, { bp: [1200, 3800], bq: 4, env: 'swell' });
  bell(v, 880, 0.05, 0.25, 0.25);
  bell(v, 698.5, 0.2, 0.4, 0.25);
});
// six feet, everybody: shockwave, then the tape rattles home with a clack
def('sp_walensky_hit', 'A', 0.95, 0.35, (v) => {
  v.osc('sine', [70, 35], 0, 0.5, 0.9);
  whoosh(v, 0, 0.45, 200, 4000, 0.45, 1.5, 0.33);
  v.grains(0, 0.52, 0, 0.4, { times: ticks(0.25, 0.5, 0.05, 0.75), bp: 3500, bq: 3, len: [0.003, 0.006] });
  v.click(0.52, 0.8, 2000);
  v.osc('sine', [400, 200], 0.52, 0.04, 0.4);
});

// ---------------------------------------------------------------------------------------------- specials: Team Rogan
// SPINNING BACK KICK: the whoosh comes all the way round...
def('sp_rogan_start', 'A', 0.9, 0.2, (v) => {
  whoosh(v, 0, 0.14, 500, 1500, 0.3, 4, 0.5);
  whoosh(v, 0.1, 0.2, 400, 3200, 0.8, 3, 0.65);
  v.osc('sine', [90, 220], 0.1, 0.2, 0.3, { env: [[0.13, 1]] });
});
// ...and CRACK: shin, body, and a ringside bell.
def('sp_rogan_hit', 'A', 1, 0.45, (v) => {
  v.noise(0, 0.03, 1, { hp: 1800, a: 0.0005 });
  v.click(0, 0.9, 4000);
  const c = v.shape('soft', 2.6, undefined, 0.6);
  thud(v, 0, 190, 40, 0.28, 1, c);
  v.noise(0, 0.1, 0.7, { lp: 1000, to: c });
  v.fm(1046.5, 2.76, [4, 0.3], 0.02, 0.9, 0.22, { id: 0.5 });
  v.rev(0.35);
});

// WHAT DO YOU HAVE TO LOSE?: pill-bottle rattle, cap "click-click"
def('sp_trump_start', 'A', 0.9, 0.2, (v) => {
  v.grains(0, 0.3, 9, 0.6, { bp: 3200, bq: 8, len: [0.008, 0.015] });
  v.grains(0, 0.3, 7, 0.45, { bp: 1100, bq: 4, len: [0.008, 0.015] });
  v.osc('square', 2000, 0.3, 0.012, 0.3);
  v.osc('square', 2000, 0.36, 0.012, 0.3);
  v.click(0.3, 0.4);
  v.click(0.36, 0.4);
});
def('sp_trump_hit', 'B', 0.85, 0.2, (v) => {
  for (let i = 0; i < 3; i += 1) {
    const t = i * 0.12;
    v.osc('sine', [[0, 240], [0.04, 120], [0.09, 300]], t, 0.1, 0.5, { env: 'gate' });
    v.vox([[0, 130], [0.08, 100]], t, 0.09, 0.3, { v: [[0, 'u'], [0.04, 'o']], fs: 0.9 });
  }
  v.grains(0.05, 0.35, 8, 0.35, { bp: 3200, bq: 8, len: [0.008, 0.015] });
});

// FALCON STRIKE: the screech, wings circling
def('sp_rfk_start', 'A', 0.9, 0.25, (v) => {
  screech(v, 0, 0.55);
  v.noise(0.4, 0.5, 0.2, { bp: [3000, 600], bq: 2, env: 'swell' });
  v.rev(0.4);
});
def('sp_rfk_hit', 'A', 0.95, 0.35, (v) => {
  whoosh(v, 0, 0.18, 4000, 500, 0.6, 2.5, 0.65);
  v.osc('sine', [140, 50], 0.16, 0.15, 0.8);
  v.noise(0.16, 0.05, 0.6, { lp: 1500 });
  v.grains(0.18, 0.3, 10, 0.3, { bp: 2500, bq: 1.5, len: [0.01, 0.025] });
  screech(v, 0.2, 0.3, 0.3);
});

// EXPRESS CERTAINTY ("I've done my own research"): a confident brass "ta-DA!" with a cymbal, then the charge: a rumble
// that climbs and cleats hitting the turf faster and faster. 100%. No hedging.
def('sp_rodgers_start', 'A', 0.95, 0.3, (v) => {
  brass(v, 392, 0, 0.09, 0.45);
  brass(v, 293.7, 0, 0.09, 0.3);
  brass(v, 523.3, 0.12, 0.34, 0.5);
  brass(v, 392, 0.12, 0.34, 0.34);
  brass(v, 329.6, 0.12, 0.34, 0.3);
  v.noise(0.12, 0.55, 0.3, { hp: 5000, a: 0.002 });
  v.osc('sine', [110, 55], 0.12, 0.2, 0.6);
  v.osc('sawtooth', [[0, 55], [0.6, 110]], 0.36, 0.62, 0.32, { lp: [300, 700], env: 'swell', r: 0.06 });
  whoosh(v, 0.4, 0.58, 300, 1600, 0.3, 2, 0.8);
  [0.42, 0.57, 0.69, 0.79, 0.87, 0.94].forEach((t, i) => { v.osc('sine', [95, 55], t, 0.07, 0.45 + i * 0.05); v.click(t, 0.25, 2200); });
  v.rev(0.25);
});
// ...and the tackle: pad-on-pad crack, a heavy body thud, an "oof", a turf scuff, and the crowd goes "ooh"
def('sp_rodgers_hit', 'A', 1, 0.45, (v) => {
  v.noise(0, 0.025, 0.8, { bp: 1800, bq: 2, a: 0.0008 });
  v.osc('square', [760, 520], 0, 0.014, 0.25, { lp: 3000 });
  v.click(0, 0.5, 2500);
  const c = v.shape('soft', 2.4, undefined, 0.6);
  thud(v, 0.004, 135, 38, 0.32, 1, c);
  v.noise(0.004, 0.12, 0.65, { lp: 700, to: c });
  v.vox([[0, 175], [0.12, 118]], 0.06, 0.15, 0.5, { v: [[0, 'u'], [0.05, '@']], fs: 0.9, q: 4, breath: 0.3, env: 'perc' });
  v.noise(0.08, 0.28, 0.3, { bp: [2600, 800], bq: 1.2, env: [[0.04, 1]] });
  const crowd = v.bus(1);
  woo(v, 0.18, 250, 0.5, 0.12, crowd);
  woo(v, 0.21, 300, 0.48, 0.1, crowd);
  v.rev(0.3);
});

// NUANCE: DEBUNKED. A certainty charge blows a caveat cloud away: balloon pop, the fog scatters, rimshot "ba-dum-tss".
def('dispel', 'A', 0.95, 0.35, (v) => {
  v.noise(0, 0.006, 0.55, { hp: 900, a: 0.0004 });
  v.osc('sine', [1500, 650], 0, 0.022, 0.5);
  v.osc('sine', [190, 90], 0, 0.05, 0.6);
  v.noise(0.01, 0.3, 0.55, { pink: true, bp: [700, 6000], bq: 1.2, env: [[0.03, 1], [0.12, 0.6]] });
  v.osc('sine', [235, 185], 0.36, 0.13, 0.7);
  v.noise(0.36, 0.03, 0.4, { bp: 1500, bq: 1 });
  v.osc('sine', [160, 118], 0.53, 0.2, 0.8);
  v.noise(0.53, 0.04, 0.35, { bp: 900, bq: 1 });
  v.noise(0.53, 0.5, 0.32, { hp: 6000, a: 0.001 });
  v.rev(0.3);
});

// FREE AMERICA NOW: thumbs typing faster and faster, then the ALL-CAPS post goes out with a whoosh
def('sp_musk_start', 'A', 0.9, 0.2, (v) => {
  const times = [];
  let t = 0; let gap = 0.07;
  while (t < 0.42) { times.push(t); t += gap * v.rr(0.7, 1.2); gap *= 0.88; }
  v.grains(0, 0.45, 0, 0.5, { times, bp: 2600, bq: 2, len: [0.004, 0.008] });
  times.forEach((x, i) => { if (i % 2 === 0) v.osc('sine', 1200 + (i % 5) * 140, x, 0.015, 0.1); });
  whoosh(v, 0.42, 0.22, 600, 6000, 0.55, 2.5, 0.7);
  v.osc('sine', [500, 2000], 0.42, 0.2, 0.2, { env: 'swell' });
});
// the shockwave, and every phone in range lights up
def('sp_musk_hit', 'A', 0.95, 0.4, (v) => {
  boom(v, 0, 0.9);
  for (let i = 0; i < 7; i += 1) v.fm(1174.7 * 2 ** (i / 12), 2, [3, 0.05], 0.05 + i * 0.055 * (1 - i * 0.05), 0.18, 0.2, { id: 0.1 });
  v.rev(0.3);
});

// BULLHORN RANT: a huge breath, the trigger clicks, feedback squeals, and the rant comes out square
def('sp_jones_start', 'A', 0.9, 0.3, (v) => {
  v.noise(0, 0.4, 0.35, { bp: [500, 2200], bq: 1.5, env: 'swell' });
  v.click(0.42, 0.6, 2500);
  const sq = v.shape('hard', 3, undefined, 0.3);
  v.osc('sine', [[0, 2500], [0.1, 2750], [0.3, 2700]], 0.43, 0.32, 0.5, { to: sq, env: [[0.05, 1], [0.2, 0.5]] });
  const horn = v.shape('hard', 4, v.filt('bandpass', 1300, 0.9), 0.5);
  babble(v, 0.47, 6, 130, 13, 0.6, { to: horn, jit: 4, fs: 0.9 });
});
def('sp_jones_hit', 'A', 0.95, 0.35, (v) => {
  const horn = v.shape('hard', 5, v.filt('bandpass', 1400, 0.8), 0.5);
  v.vox([[0, 170], [0.12, 240], [0.25, 150]], 0, 0.28, 0.7, { v: [[0, 'a'], [0.15, 'E']], to: horn, fs: 0.9 });
  v.noise(0, 0.2, 0.3, { bp: [800, 3000], bq: 1 });
  v.osc('sine', 4100, 0.1, 0.7, 0.07, { env: [[0.05, 1]] });
  v.osc('sine', [120, 60], 0, 0.15, 0.5);
});

// GAIN OF FUNCTION: something in the lab climbs a diminished staircase and swells
def('sp_rand_start', 'A', 0.9, 0.2, (v) => {
  const st = v.shape('stair', 1.3, undefined, 0.5);
  const f = [];
  for (let i = 0; i < 8; i += 1) f.push([i * 0.04, 180 * 2 ** ((i * 3) / 12)]);
  v.osc('square', f, 0, 0.34, 0.3, { step: true, to: st, lp: 5000, env: 'gate' });
  v.osc('sine', [60, 120], 0, 0.4, 0.5, { env: 'swell' });
  for (let i = 0; i < 5; i += 1) { const b = v.rr(400, 900); v.osc('sine', [b, b * 1.8], v.r() * 0.3, 0.035, 0.18); }
});
def('sp_rand_hit', 'B', 0.85, 0.2, (v) => {
  v.osc('sine', [[0, 300], [0.05, 90], [0.2, 60]], 0, 0.22, 0.9);
  v.osc('square', [220, 660], 0.02, 0.12, 0.18, { lp: 3000 });
  v.noise(0, 0.06, 0.4, { lp: 1500 });
});

// DON'T FAUCI MY FLORIDA: the umbrella pops open, a sunny four-note lick, one gull
def('sp_desantis_start', 'A', 0.9, 0.2, (v) => {
  whoosh(v, 0, 0.14, 300, 1600, 0.5, 1.5, 0.65);
  v.click(0.14, 0.6, 2200);
  v.osc('sine', [220, 140], 0.14, 0.05, 0.4);
  [[587.3, 0.14], [740, 0.23], [880, 0.29], [1174.7, 0.41]].forEach(([f, t]) => pan(v, f, t, 0.35, 0.3));
  v.osc('sawtooth', [[0, 1500], [0.03, 2100], [0.16, 1100]], 0.5, 0.17, 0.12, { bp: 1900, bq: 3 });
  v.rev(0.3);
});
def('sp_desantis_hit', 'B', 0.85, 0.2, (v) => {
  v.osc('sine', [120, 50], 0, 0.15, 0.7);
  v.noise(0, 0.08, 0.5, { lp: 900 });
  v.noise(0.05, 0.9, 0.3, { pink: true, lp: [[0, 600], [0.35, 3500], [0.9, 500]], env: [[0.35, 1]] });
});

// HORSE PASTE: cap off, and the whole tube goes in one squeeze...
def('sp_bret_start', 'A', 0.9, 0.2, (v) => {
  v.click(0, 0.4, 3000);
  v.osc('square', 2400, 0, 0.012, 0.2);
  squirt(v, 0.06, 0.8, 0.26);
  v.osc('sine', [[0, 180], [0.12, 420], [0.26, 140]], 0.06, 0.26, 0.4, { vib: [24, 60], env: 'gate' });
  v.noise(0.2, 0.12, 0.3, { lp: [2400, 400], lq: 4 });
});
// ...and the victim finds their inner horse.
def('sp_bret_hit', 'A', 0.95, 0.3, (v) => {
  whinny(v, 0, 0.65, 0.85);
  [0.62, 0.7, 0.8].forEach((t, i) => clop(v, t, i === 2 ? 0.5 : 0.35));
  v.rev(0.2);
});

// MASS FORMATION PSYCHOSIS: a theremin spiral that wobbles wider and wider over a pocket watch
def('sp_malone_start', 'A', 0.9, 0.25, (v) => {
  const sp = [[4, 9], [[0, 40], [0.9, 260]]];
  v.osc('sine', [[0, 392], [0.9, 587]], 0, 0.95, 0.4, { vib: sp, env: [[0.15, 1], [0.8, 0.9]] });
  v.osc('triangle', [[0, 588], [0.9, 880]], 0, 0.95, 0.12, { vib: sp, env: [[0.15, 1], [0.8, 0.9]] });
  for (let i = 0; i < 5; i += 1) { v.click(i * 0.19, 0.3, 3500); v.osc('sine', i % 2 ? 2400 : 3000, i * 0.19, 0.01, 0.12); }
  v.rev(0.4);
});
// you are getting very sleepy: a gong, and the spiral winds down
def('sp_malone_hit', 'A', 0.9, 0.3, (v) => {
  v.fm(196, 1.41, [5, 0.5], 0, 0.9, 0.5, { id: 0.6 });
  v.osc('sine', [[0, 1200], [0.7, 300]], 0.05, 0.7, 0.25, { vib: [[14, 5], [[0, 200], [0.7, 60]]], env: [[0.05, 1]] });
  v.rev(0.45);
});

// ---------------------------------------------------------------------------------------------- aliases
// GameScene asks for `sp_<hero>` when a special's wind-up begins; `sp_<hero>_start` is the same sound.
export const HERO_KEYS = Object.freeze([
  'fauci', 'biden', 'gates', 'birx', 'newsom', 'cuomo', 'nye', 'trudeau', 'hank', 'walensky',
  'rogan', 'trump', 'rfk', 'rodgers', 'musk', 'jones', 'rand', 'desantis', 'bret', 'malone',
]);
for (const k of HERO_KEYS) alias(`sp_${k}`, `sp_${k}_start`);

export const SFX_NAMES = Object.freeze(Object.keys(SFX));

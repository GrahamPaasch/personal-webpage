// Music for Sidewalks of Rage: a small step sequencer on the synth engine (engine.js) and the whole soundtrack.
// Every melody here is original. The nods to 2020-21 live in the arrangement, never in a quoted tune or lyric:
//   title         "We're All In This Together": the earnest celebrity singalong (formant voices over a felt piano)
//   select        first join: the singalong keeps playing while you pick. On respawn: "Please Hold", the fight groove
//                 squeezed through a phone line until you pick and the call connects
//   fight         "Two Weeks (Extended Mix)": a dance-challenge beat, 4 intensity layers, a key/tempo lift near a goal
//   (wagon layer) "March of the Guidelines" (Fauci) / "Free-Range Oom-Pah" (Rogan): a marching band on the beat
//   intermission  "In These Uncertain Times": the every-2020-commercial felt piano
//   stings        round win per team and route, KO / KO streak, exponential stakes, promotion, intermission, round start
//
// createMusic(engine, { log }) -> { setScene, setIntensity, setCurve, setWagon, sting, advance, info, log, stop }
// advance(now) schedules every note that starts before now + LOOKAHEAD: the facade (index.js) calls it from a timer and
// tools/audio/render.mjs calls it with its offline clock. Nothing in here touches window, timers or the DOM.
import { mulberry32 } from './engine.js';

export const SCENES = Object.freeze(['title', 'select', 'fight', 'intermission']);
export const STINGS = Object.freeze([
  'win_fauci', 'win_fauci_curve', 'win_fauci_errands', 'win_fauci_wagon',
  'win_rogan', 'win_rogan_curve', 'win_rogan_errands', 'win_rogan_wagon',
  'ko_big', 'ko_streak', 'stakes_2', 'stakes_4', 'stakes_8', 'stakes_16',
  'intermission', 'round_start', 'promote',
]);

const LOOKAHEAD = 0.3; // seconds scheduled ahead of "now"
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
// Move a param smoothly from wherever it is now (works on live and offline contexts; no cancelAndHold needed).
const glide = (p, v, t, tc) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tc); };

// Mix levels (tuned with tools/audio/render.mjs).
const LVL = { title: 0.143, fight: 0.24, inter: 0.48, sting: 0.25, hold: 2.2 };
// fight part buses (the band crossfades bass/keys/lead out and back to these)
const PART = { drums: 1.15, bass: 0.32, keys: 1.5, lead: 1.1, extra: 1.1, band: 0.6 };

// ---------------------------------------------------------------------------------------------- fight data
// 4-bar progression Am F C G (A minor). 808 roots, organ chop voicings, the hook and its answer as [step, steps, midi].
const ROOTS = [33, 29, 36, 31];
const CHORDS = [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]];
const KICK = [0, 3, 6, 10];
const KICK_TURN = [0, 3, 6, 10, 13, 14];
const KICK_L3 = [0, 3, 6, 8, 10, 12];
const HOOK = [
  [[0, 3, 76], [3, 3, 76], [6, 2, 74], [8, 3, 72], [11, 3, 69], [14, 2, 72]],
  [[0, 3, 69], [3, 3, 69], [6, 2, 67], [8, 6, 69], [14, 2, 72]],
  [[0, 3, 76], [3, 3, 76], [6, 2, 79], [8, 3, 76], [11, 3, 74], [14, 2, 72]],
  [[0, 6, 74], [6, 2, 71], [8, 4, 67], [12, 2, 69], [14, 2, 71]],
];
const HOOK_END = [[0, 6, 74], [6, 2, 72], [8, 8, 69]];
const ANSWER = [
  [[0, 2, 81], [2, 2, 79], [4, 2, 76], [6, 2, 79], [8, 4, 81], [12, 4, 76]],
  [[0, 2, 77], [2, 2, 76], [4, 2, 72], [6, 2, 76], [8, 4, 77], [12, 2, 76], [14, 2, 74]],
  [[0, 2, 76], [2, 2, 74], [4, 2, 72], [6, 2, 74], [8, 2, 76], [10, 2, 79], [12, 4, 76]],
  [[0, 4, 74], [4, 2, 71], [6, 2, 74], [8, 8, 79]],
];
const ANSWER_END = [[0, 4, 74], [4, 2, 72], [6, 2, 71], [8, 8, 69]];

// The bandwagon tune: 8 bars over the same chords, quarter = 4 steps. Fauci plays it staccato and straight,
// Rogan legato and shuffled. Tuba roots and the fifth it alternates with; horn "pah" voicings.
const BAND = [
  [[0, 3, 76], [4, 1.5, 72], [6, 1.5, 76], [8, 3, 81], [12, 3, 76]],
  [[0, 3, 77], [4, 1.5, 76], [6, 1.5, 74], [8, 3, 72], [12, 3, 69]],
  [[0, 1.5, 67], [2, 1.5, 72], [4, 1.5, 76], [6, 1.5, 79], [8, 3, 76], [12, 3, 72]],
  [[0, 3, 74], [4, 3, 71], [8, 5, 67]],
  [[0, 3, 81], [4, 1.5, 79], [6, 1.5, 76], [8, 3, 72], [12, 3, 76]],
  [[0, 1.5, 77], [2, 1.5, 76], [4, 1.5, 77], [6, 1.5, 81], [8, 3, 84], [12, 3, 81]],
  [[0, 3, 79], [4, 1.5, 76], [6, 1.5, 72], [8, 3, 79], [12, 3, 76]],
  [[0, 1.5, 74], [2, 1.5, 76], [4, 1.5, 74], [6, 1.5, 71], [8, 5, 67]],
];
const TUBA = [45, 41, 36, 43];
const TUBA5 = [40, 36, 43, 38];

// ---------------------------------------------------------------------------------------------- title data
// 15 bars at 72 BPM (8 eighths per bar): piano intro, four solo phrases (2 bars each), the ensemble sings phrases 3-4
// again, then the final note that one singer holds far too long. Descending-bass progression (Pachelbel's, public domain).
const T_BASS = [48, 48, 47, 45, 43, 41, 40, 38, 43, 41, 40, 38, 43, 48, 48];
const T_RH = [
  [60, 64, 67], [60, 64, 67], [62, 67, 71], [60, 64, 69], [59, 64, 67], [60, 65, 69], [60, 64, 67], [62, 65, 69],
  [[60, 62, 67], [59, 62, 65]], [60, 65, 69], [60, 64, 67], [62, 65, 69], [[60, 62, 67], [59, 62, 65]], [60, 64, 67], [60, 64, 67],
];
const T_BPM = [72, 72, 72, 72, 72, 72, 72, 72, 72, 72, 72, 69, 69, 64, 64];
// melody phrases: [beat, beats, midi] (8 beats each)
const PHRASES = [
  [[0, 2, 64], [2, 1, 67], [3, 1, 72], [4, 2, 71], [6, 1, 69], [7, 1, 67]],
  [[0, 1.5, 69], [1.5, 0.5, 72], [2, 2, 76], [4, 1, 74], [5, 1, 72], [6, 2, 71]],
  [[0, 1, 69], [1, 1, 72], [2, 2, 77], [4, 1.5, 76], [5.5, 0.5, 74], [6, 2, 72]],
  [[0, 1, 74], [1, 1, 72], [2, 1, 69], [3, 1, 72], [4, 2, 74], [6, 2, 67]],
];
// the diva's run that never lands: wanders down, ends a semitone flat, slides up late
const MELISMA = [[6, 0.25, 74], [6.25, 0.25, 76], [6.5, 0.25, 74], [6.75, 0.25, 72], [7, 0.25, 71], [7.25, 0.25, 69], [7.5, 0.42, 66], [7.92, 0.08, 67]];
// Six home-studio "celebrities" (nobody in particular): register, voice, how they are off, their mic and their room.
const SINGERS = [
  { oct: -12, fs: 0.98, wave: 'sawtooth', det: -15, drift: -12, vib: [5.4, 24], scoop: 0, late: 0, breath: 0.15, syl: 'ooh', hp: 300, lp: 3400, rev: 0.18, lvl: 1 },
  { oct: 0, fs: 1.2, wave: 'pulse25', det: 10, drift: 0, vib: [6.6, 18], scoop: 1, late: 0.03, breath: 0.45, syl: 'la', hp: 380, lp: 2900, rev: 0.45, lvl: 0.85 },
  { oct: -12, fs: 0.86, wave: 'sawtooth', det: -22, drift: -14, vib: [4.4, 38], scoop: 0, late: 0.11, breath: 0.3, syl: 'mah', hp: 250, lp: 3000, rev: 0.25, lvl: 1.05 },
  { oct: 0, fs: 1.14, wave: 'reed', det: 14, drift: 6, vib: [7.2, 30], scoop: 0, late: 0, breath: 0.2, syl: 'ah', hp: 420, lp: 3800, rev: 0.55, lvl: 0.9 },
  { oct: -12, fs: 0.95, wave: 'pulse40', det: 20, drift: 0, vib: [5, 20], scoop: 1, late: 0.05, breath: 0.1, syl: 'la', hp: 340, lp: 2400, rev: 0.08, lvl: 1.2 },
  { oct: 0, fs: 1.28, wave: 'triangle', det: 12, drift: -10, vib: [6, 26], scoop: 0, late: 0.02, breath: 0.55, syl: 'ooh', hp: 300, lp: 3600, rev: 0.35, lvl: 0.95 },
];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const thirdAbove = (m) => {
  const pc = ((m % 12) + 12) % 12;
  const i = MAJOR.indexOf(pc);
  if (i < 0) return m + 3;
  return m - pc + MAJOR[(i + 2) % 7] + 12 * Math.floor((i + 2) / 7);
};

// ---------------------------------------------------------------------------------------------- intermission data
const I_BASS = [36, 45, 41, 43];
const I_CHORDS = [[60, 64, 67, 74], [57, 60, 64, 67], [57, 60, 64, 65], [55, 62, 64, 67]];

export function createMusic(e, opts = {}) {
  const ctx = e.ctx;
  const logs = opts.log ? [] : null;
  const now = () => e.now();
  const say = (msg, at) => { if (logs && logs.length < 400) logs.push(`${(at === undefined ? now() : at).toFixed(2)} ${msg}`); };
  const gainNode = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filter = (type, f, to) => {
    const b = ctx.createBiquadFilter();
    b.type = type; b.frequency.value = f; b.Q.value = -3;
    if (to) b.connect(to);
    return b;
  };

  // ------------------------------------------------------------------ voices
  // One Voice per note; `to` is a part bus. Reverb goes through the track's own send (`to.rev`), which fades with the
  // track and closes while the fight is on hold, so no tail outlives its scene or skips the phone filter.
  const voice = (to, t, g, rev) => {
    const v = e.voice(to, t, g);
    if (rev && to.rev) { v.send = to.rev; v.rev(rev); }
    return v;
  };
  const brassNote = (v, f, t, d, g) => {
    v.osc('brass', f, t, d, g * 0.62, { lp: [[0, f * 2], [0.04, f * 6], [d, f * 3]], lq: 1.2, env: 'gate', a: 0.02, r: 0.05 });
    v.osc('brass', f, t, d, g * 0.38, { det: 9, lp: f * 5, env: 'gate', a: 0.025, r: 0.05 });
  };
  const ins = {
    kick(to, t, g) {
      const v = voice(to, t, g);
      v.osc('sine', [[0, 160], [0.025, 75], [0.2, 48]], 0, 0.22, 0.7, { a: 0.001 });
      v.osc('triangle', [900, 160], 0, 0.02, 0.5, { a: 0.0005 });
      v.noise(0, 0.008, 0.25, { hp: 2500, a: 0.0005 });
      v.finish();
    },
    clap(to, t, g) {
      const v = voice(to, t, g, 0.12);
      v.grains(0, 0.04, 0, 1, { times: [0, 0.0095, 0.0205], len: [0.007, 0.009], bp: 1250, bq: 1.3 });
      v.noise(0.022, 0.15, 0.55, { bp: 1100, bq: 0.9 });
      v.noise(0.02, 0.07, 0.3, { bp: 2900, bq: 1.2 });
      v.finish();
    },
    hat(to, t, g, open) {
      const v = voice(to, t, g);
      v.noise(0, open ? 0.17 : 0.035, 1, { hp: 6500, a: 0.0008 });
      v.finish();
    },
    crash(to, t, g) {
      const v = voice(to, t, g, 0.2);
      v.noise(0, 1.3, 0.8, { hp: 5200, a: 0.002 });
      v.noise(0, 0.5, 0.35, { bp: 3400, bq: 0.8 });
      v.finish();
    },
    sub(to, t, f, from, d, g) {
      const v = voice(to, t, g);
      const c = v.shape('soft', 1.7, undefined, 0.75);
      const spec = from ? [[0, from], [0.07, f]] : f;
      v.osc('sine', spec, 0, d, 1, { to: c, env: [[0.004, 1], [d * 0.6, 0.75]] });
      v.osc('triangle', from ? [[0, from * 2], [0.07, f * 2]] : f * 2, 0, d, 0.16, { env: [[0.004, 1], [d * 0.5, 0.5]] });
      v.finish();
    },
    chop(to, t, notes, d, g, k) {
      const v = voice(to, t, g, 0.1);
      const lp = v.filt('lowpass', 2300, 0.8);
      for (const n of notes) v.osc('organ', mtof(n + k), 0, d, 0.33, { env: 'gate', a: 0.004, r: 0.04, to: lp });
      v.finish();
    },
    pluck(to, t, f, g) {
      const v = voice(to, t, g, 0.2);
      v.osc('triangle', f, 0, 0.22, 1, { lp: [f * 6, f * 2], a: 0.002 });
      v.finish();
    },
    // the hook, coloured by whoever is ahead: neutral pluck lead, Fauci glockenspiel + lab bleep, Rogan PA-horn siren
    lead(to, t, f, from, d, g, style) {
      if (style === 'fauci') {
        const v = voice(to, t, g, 0.3);
        v.fm(f * 2, 3.5, [2.6, 0.08], 0, Math.max(0.45, d), 0.7, { id: 0.3 });
        v.osc('sine', f * 4, 0, 0.04, 0.12);
        return v.finish();
      }
      const v = voice(to, t, g, 0.18);
      const spec = from && from !== f ? [[0, from], [0.055, f]] : f;
      if (style === 'rogan') {
        const sh = v.shape('soft', 2.2, v.filt('bandpass', 1700, 0.75), 0.55);
        v.osc('square', spec, 0, d, 0.5, { env: 'gate', a: 0.01, r: 0.05, vib: [7.5, 30, 0.07], to: sh });
        v.osc('sawtooth', spec, 0, d, 0.3, { det: 9, env: 'gate', a: 0.012, r: 0.05, to: sh });
      } else {
        v.osc('pulse25', spec, 0, d, 0.5, { lp: [[0, 4200], [d, 1600]], env: 'gate', a: 0.005, r: 0.05, vib: [6, 12, 0.1] });
        v.osc('triangle', spec, 0, d, 0.25, { env: 'gate', a: 0.005, r: 0.05 });
      }
      return v.finish();
    },
    hey(to, t, g) {
      const v = voice(to, t, g, 0.2);
      v.vox([[0, 330], [0.1, 290]], 0, 0.15, 0.6, { v: [[0, 'E'], [0.05, 'e']], fs: 1.05, env: 'perc', breath: 0.35, q: 4 });
      v.vox([[0, 247], [0.1, 220]], 0.012, 0.15, 0.5, { v: [[0, 'E'], [0.05, 'e']], fs: 0.92, env: 'perc', breath: 0.35, q: 4 });
      v.finish();
    },
    // the flat robot voice calling dance steps ("left foot... other left"): wordless, even syllables, falls at the end
    caller(to, t, sd, g) {
      const v = voice(to, t, g);
      const at = [0, 2, 6, 7, 8].map((s) => s * sd);
      const syl = at.map((x, i) => [x, i === 4 ? sd * 1.6 : sd * 0.8]);
      const pitch = at.map((x, i) => [x, i === 4 ? 172 : 210]);
      const vow = at.map((x, i) => [x, 'Eu@Ee'[i]]);
      const ph = v.filt('highpass', 320, 0.7, v.filt('lowpass', 3400, 0.7));
      v.vox(pitch, 0, at[4] + sd * 1.8, 0.55, { step: true, v: vow, syl, wave: 'square', q: 6, fs: 1.02, body: 0.2, to: ph });
      v.finish();
    },
    ping(to, t, f, g) {
      const v = voice(to, t, g, 0.15);
      v.fm(f, 2, [2, 0.1], 0, 0.14, 1, { id: 0.08 });
      v.finish();
    },
    riser(to, t, d, g) {
      const v = voice(to, t, g);
      v.noise(0, d, 0.7, { bp: [[0, 300], [d, 6500]], bq: 2, env: 'swell', r: 0.03 });
      v.osc('sawtooth', [[0, 110], [d, 880]], 0, d, 0.12, { lp: 2600, env: 'swell', r: 0.03 });
      v.finish();
    },
    swipe(to, t, g) {
      const v = voice(to, t, g, 0.15);
      v.noise(0, 0.3, 0.8, { bp: [500, 5200], bq: 1.5, env: [[0.2, 1]] });
      v.click(0.33, 0.5, 2500);
      v.finish();
    },
    chime(to, t, f, g) { // soft marimba-ish hold chime
      const v = voice(to, t, g);
      v.osc('sine', f, 0, 0.5, 1);
      v.osc('sine', f * 4, 0, 0.05, 0.2);
      v.finish();
    },
    // band
    tuba(to, t, f, d, g, fuzz) {
      const v = voice(to, t, g, 0.1);
      const dest = fuzz ? v.shape('soft', 3.2, undefined, 0.5) : undefined;
      v.osc('brass', f, 0, d, 0.85, { lp: Math.min(950, f * 5), env: 'gate', a: 0.018, r: 0.05, to: dest });
      v.osc('sine', f, 0, d, 0.4, { env: 'gate', a: 0.012, r: 0.05 });
      v.finish();
    },
    pah(to, t, notes, d, g, k) {
      const v = voice(to, t, g, 0.15);
      const lp = v.filt('lowpass', 2100, 0.9);
      for (const n of notes) v.osc('brass', mtof(n + k), 0, d, 0.36, { env: 'gate', a: 0.012, r: 0.035, to: lp });
      v.finish();
    },
    piccolo(to, t, f, d, g) {
      const v = voice(to, t, g, 0.25);
      v.osc('sine', f, 0, d, 0.7, { env: 'gate', a: 0.018, r: 0.04, vib: [6, 16, 0.12] });
      v.osc('triangle', f, 0, d, 0.18, { env: 'gate', a: 0.018, r: 0.04 });
      v.noise(0, 0.035, 0.06, { bp: f * 2, bq: 4 });
      v.finish();
    },
    glock(to, t, f, g) {
      const v = voice(to, t, g, 0.25);
      v.fm(f, 3.5, [3, 0.05], 0, 0.55, 1, { id: 0.25 });
      v.finish();
    },
    jawharp(to, t, f, d, g) {
      const v = voice(to, t, g, 0.12);
      v.osc('pulse12', f, 0, d, 0.75, { bp: [[0, 480], [Math.min(0.06, d * 0.3), 1700], [d, 650]], bq: 4, env: 'gate', a: 0.005, r: 0.05 });
      v.osc('sine', f, 0, d, 0.25, { env: 'gate', a: 0.005, r: 0.05 });
      v.finish();
    },
    bassdrum(to, t, g) {
      const v = voice(to, t, g, 0.1);
      v.osc('sine', [95, 50], 0, 0.28, 1);
      v.noise(0, 0.03, 0.3, { lp: 600 });
      v.finish();
    },
    woodblock(to, t, g) {
      const v = voice(to, t, g);
      v.osc('sine', 1900, 0, 0.035, 1, { a: 0.0005 });
      v.osc('sine', 2900, 0, 0.015, 0.3);
      v.finish();
    },
    pump(to, t, g) { // the sanitizer pump as a snare
      const v = voice(to, t, g, 0.1);
      v.noise(0, 0.09, 1, { lp: [[0, 400], [0.035, 2400], [0.09, 600]], lq: 5, env: [[0.02, 1]] });
      v.finish();
    },
    handdrum(to, t, f, g) {
      const v = voice(to, t, g, 0.1);
      v.osc('sine', [f * 1.35, f], 0, 0.13, 1);
      v.noise(0, 0.015, 0.4, { bp: 2500, bq: 1 });
      v.finish();
    },
    kettlebell(to, t, g) {
      const v = voice(to, t, g, 0.15);
      v.fm(587, 1.41, [3, 0.2], 0, 0.22, 1, { id: 0.1 });
      v.finish();
    },
    truckhorn(to, t, f, d, g) {
      const v = voice(to, t, g, 0.2);
      const sq = v.shape('soft', 3, v.filt('bandpass', 900, 0.7), 0.5);
      v.osc('sawtooth', [[0, f * 0.97], [0.06, f]], 0, d, 0.5, { to: sq, env: 'gate', a: 0.05, r: 0.1 });
      v.osc('sawtooth', [[0, f * 1.5 * 0.97], [0.06, f * 1.5]], 0, d, 0.45, { to: sq, env: 'gate', a: 0.05, r: 0.1 });
      v.finish();
    },
    bro(to, t, g) {
      const v = voice(to, t, g, 0.25);
      [[150, 0], [128, 0.015], [176, 0.03]].forEach(([f, dt]) => v.vox([[0, f * 1.06], [0.08, f], [0.38, f * 0.8]], dt, 0.4, 0.4, { v: [[0, '@'], [0.06, 'o']], fs: 0.9, breath: 0.35, q: 4, env: [[0.03, 1], [0.25, 0.7]] }));
      v.finish();
    },
    pa(to, t, g, k) { // PA "bing-bong" (two notes, our own interval)
      const v = voice(to, t, g, 0.4);
      v.fm(mtof(83 + k), 3.5, [2, 0.05], 0, 0.6, 0.8, { id: 0.3 });
      v.fm(mtof(79 + k), 3.5, [2, 0.05], 0.3, 0.9, 0.8, { id: 0.4 });
      v.finish();
    },
    // title + intermission
    piano(to, t, f, d, g) {
      const v = voice(to, t, g, 0.35);
      v.osc('keys', f, 0, d, 1, { lp: [[0, Math.min(5200, f * 9)], [d, Math.min(1500, f * 3)]], a: 0.006 });
      v.osc('sine', f * 2, 0, Math.min(d, 0.35), 0.08, { a: 0.004 });
      v.finish();
    },
    pad(to, t, notes, d, g) {
      const v = voice(to, t, g, 0.4);
      const lp = v.filt('lowpass', 1100, 0.7);
      for (const n of notes) {
        v.osc('triangle', mtof(n), 0, d, 0.3, { env: [[d * 0.4, 1], [d * 0.8, 0.8]], to: lp });
        v.osc('sawtooth', mtof(n), 0, d, 0.06, { det: 7, env: [[d * 0.45, 1], [d * 0.8, 0.7]], to: lp });
      }
      v.finish();
    },
    bong(to, t, f, g) {
      const v = voice(to, t, g, 0.5);
      v.fm(f, 1.41, [2.2, 0.3], 0, 2.4, 1, { id: 1.2 });
      v.osc('sine', f / 2, 0, 1.6, 0.4);
      v.finish();
    },
    cut(to, t, g) { // a video-call hard cut
      const v = voice(to, t, g);
      v.noise(0, 0.004, 1, { hp: 1500 });
      v.finish();
    },
    bloop(to, t, g) { // unmute
      const v = voice(to, t, g);
      v.osc('sine', [440, 660], 0, 0.06, 0.8, { env: 'gate', a: 0.005, r: 0.02 });
      v.osc('sine', [660, 880], 0.08, 0.07, 0.7, { env: 'gate', a: 0.005, r: 0.03 });
      v.finish();
    },
  };

  // ------------------------------------------------------------------ tracks
  // A track = a clock + a play(step) function + its own chain: bus (scene fades) -> duck (stings) [-> phone filter]
  // -> musicBus, plus a reverb send that fades with it.
  function makeTrack(name, def) {
    const tr = { name, on: false, next: 0, bar: 0, step: 0, loops: 0, stopAt: Infinity, barT: 0, sd: 0.1, ...def };
    tr.bus = gainNode(0);
    tr.duck = gainNode(1);
    tr.rev = gainNode(0, e.revMusic);
    tr.bus.connect(tr.duck);
    tr.bus.rev = tr.rev;
    if (def.phone) { // on-hold line: duck -> highpass -> lowpass -> make-up gain (the phone band throws energy away)
      tr.holdNode = gainNode(1, e.musicBus);
      tr.hpNode = filter('highpass', 15);
      tr.lpNode = filter('lowpass', 20000, tr.holdNode);
      tr.duck.connect(tr.hpNode);
      tr.hpNode.connect(tr.lpNode);
    } else tr.duck.connect(e.musicBus);
    return tr;
  }
  const part = (tr, g) => { const n = gainNode(g === undefined ? 1 : g, tr.bus); n.rev = tr.rev; return n; };
  function startTrack(tr, t, fade, bar) {
    tr.on = true; tr.next = t; tr.bar = bar || 0; tr.step = 0; tr.stopAt = Infinity; tr.loops = 0;
    if (tr.reset) tr.reset(tr);
    glide(tr.bus.gain, tr.level, t, fade || 0.02);
    glide(tr.rev.gain, tr === fight && hold ? 0 : 1, t, fade || 0.02);
    say(`start ${tr.name}`);
  }
  function stopTrack(tr, t, fade) {
    if (!tr.on) return;
    tr.stopAt = Math.min(tr.stopAt, t + fade * 3);
    glide(tr.bus.gain, 0, t, fade);
    glide(tr.rev.gain, 0, t, fade);
    say(`stop ${tr.name}`);
  }
  // start a track, or bring back one that is still fading out (it keeps its place in the music)
  function ensureTrack(tr, t, delay, fade) {
    if (!tr.on) { startTrack(tr, t + delay, fade); return; }
    if (tr.stopAt === Infinity) return;
    tr.stopAt = Infinity;
    glide(tr.bus.gain, tr.level, t, fade);
    glide(tr.rev.gain, tr === fight && hold ? 0 : 1, t, fade);
    say(`revive ${tr.name}`);
  }
  function runTrack(tr, from, until) {
    // live only: fell behind (a throttled background timer)? skip ahead silently rather than play a pile of late notes
    let guard = 0;
    if (!e.offline) while (tr.on && tr.next < from - 0.2 && guard < 4096) { stepOn(tr, true); guard += 1; }
    while (tr.on && tr.next < until && guard < 8192) {
      if (tr.next >= tr.stopAt) { tr.on = false; break; }
      stepOn(tr, false);
      guard += 1;
    }
  }
  function stepOn(tr, silent) {
    if (tr.step === 0) { tr.barT = tr.next; if (tr.onBar) tr.onBar(tr, tr.bar, tr.next, silent); }
    tr.sd = 60 / tr.bpm / (tr.steps / 4);
    if (!silent) tr.play(tr, tr.bar, tr.step, tr.next, tr.sd);
    tr.next += tr.sd;
    tr.step += 1;
    if (tr.step >= tr.steps) { tr.step = 0; tr.bar += 1; if (tr.bar >= tr.bars) { tr.bar = 0; tr.loops += 1; } }
  }

  // ------------------------------------------------------------------ state
  let req = null; // scene the game asked for
  let hold = false; // 'select': the fight through a phone line
  let intensity = 0;
  let curve = 50;
  let wagonWant = null;
  let post = null; // after a round-win sting: { until }
  let stopped = false;
  const streak = { n: 0, at: -99 };
  let lastStakes = 1;

  // ------------------------------------------------------------------ fight
  const F = {
    layer: 0, lift: 0, key: 0, lead: 'neutral', band: null, bandOn: false, bandAt: 0, bandUntil: 0, lastBand: null,
    lastSub: 0, lastLead: 0,
  };
  const fight = makeTrack('fight', {
    bpm: 128, steps: 16, bars: 16, level: LVL.fight, phone: true,
    reset() { F.lastSub = 0; F.lastLead = 0; },
  });
  const parts = {
    drums: part(fight, PART.drums), bass: part(fight, PART.bass), keys: part(fight, PART.keys),
    lead: part(fight, PART.lead), extra: part(fight, PART.extra), band: part(fight, 0),
  };

  function layerFor(x, cur) {
    const lv = x * 3;
    let L = cur;
    while (L < 3 && lv >= L + 0.58) L += 1;
    while (L > 0 && lv < L - 0.58) L -= 1;
    return L;
  }
  function liftFor(c, cur) {
    const d = Math.abs(c - 50);
    let L = cur;
    if (L < 1 && d >= 30) L = 1;
    if (L < 2 && d >= 42) L = 2;
    if (L > 1 && d < 38) L = 1;
    if (L > 0 && d < 26) L = 0;
    return L;
  }

  fight.onBar = (tr, bar, t, silent) => {
    const L = layerFor(intensity, F.layer);
    if (L !== F.layer) { if (!silent) say(`fight layer ${F.layer} -> ${L} (bar ${bar})`, t); if (L > F.layer && !silent && !hold) ins.crash(parts.drums, t, 0.35); F.layer = L; }
    if (bar % 4 === 0) {
      const lift = liftFor(curve, F.lift);
      if (lift !== F.lift) {
        if (!silent) say(`fight lift ${F.lift} -> ${lift}: key +${lift}, ${128 + 3 * lift} BPM (bar ${bar})`, t);
        F.lift = lift; F.key = lift; tr.bpm = 128 + 3 * lift;
        if (!silent && !hold) ins.crash(parts.drums, t, 0.4);
      }
    }
    if (bar % 8 === 0) {
      const lead = curve < 45 ? 'fauci' : curve > 55 ? 'rogan' : F.lead;
      if (lead !== F.lead) { if (!silent) say(`fight lead -> ${lead}`, t); F.lead = lead; }
    }
    // the bandwagon enters or leaves on a bar line
    if (wagonWant !== F.band) {
      if (!silent) say(`band ${F.band || '-'} -> ${wagonWant || '-'} (bar ${bar})`, t);
      if (wagonWant) {
        if (!F.band) F.bandAt = t;
        F.band = wagonWant; F.bandOn = true; F.bandUntil = Infinity;
        glide(parts.band.gain, PART.band, t, 0.45);
        glide(parts.bass.gain, 0, t, 0.5); glide(parts.keys.gain, 0, t, 0.4); glide(parts.lead.gain, 0, t, 0.4);
        if (!silent) ins.crash(parts.band, t, 0.5);
      } else {
        F.band = null; F.bandUntil = t + 2.5;
        glide(parts.band.gain, 0, t, 0.5);
        glide(parts.bass.gain, PART.bass, t, 0.4); glide(parts.keys.gain, PART.keys, t, 0.4); glide(parts.lead.gain, PART.lead, t, 0.4);
      }
    }
    if (F.bandOn && !F.band && t > F.bandUntil) F.bandOn = false;
  };

  fight.play = (tr, bar, step, t, sd) => {
    const L = hold ? 0 : F.layer;
    const k = F.key;
    const b4 = bar % 4;
    const b8 = bar % 8;
    const b16 = bar % 16;
    const swipe = L >= 1 && b16 === 15 && step >= 8;
    const sw = step % 2 === 1 ? sd * 0.1 : 0; // a little swing on the 16ths
    const D = parts.drums;
    // once the band has taken over, the parts it replaced stop playing (their reverb sends would leak otherwise)
    const tacet = F.band && t > F.bandAt + 1.6;
    // drums
    if (!swipe) {
      const kick = L >= 3 ? KICK_L3 : b4 === 3 ? KICK_TURN : KICK;
      if (kick.includes(step)) ins.kick(D, t, step === 0 ? 0.95 : 0.8);
      if (step === 4 || step === 12) ins.clap(D, t, 0.62);
      if (L >= 2 && b4 === 3 && step === 15) ins.clap(D, t + sw, 0.22);
      const roll = L >= 2 && (b4 === 1 || b4 === 3) && step >= 12;
      if (roll) {
        const n = L >= 3 && b4 === 3 ? 3 : 2;
        for (let i = 0; i < n; i += 1) ins.hat(D, t + (i * sd) / n, 0.3 + 0.06 * i);
      } else if (step % 2 === 0) {
        const open = L >= 2 && step === 14;
        ins.hat(D, t, step % 4 === 2 ? 0.55 : 0.36, open);
      } else if (L >= 1) ins.hat(D, t + sw, 0.22);
      if (step === 0 && b8 === 0 && L >= 1 && bar > 0) ins.crash(D, t, 0.28);
    } else if (step === 8) ins.swipe(parts.extra, t, 0.5);
    // 808: 3-3-2 with an octave jump and a slide into the next bar
    if (!swipe && !tacet) {
      const r = ROOTS[b4] + k;
      const pat = { 0: [r, 3], 3: [r, 3], 6: [r + 12, 4, true], 10: [r, 4], 14: [r + 7, 2, true] }[step];
      if (pat) {
        const f = mtof(pat[0]);
        ins.sub(parts.bass, t, f, pat[2] || step === 0 ? F.lastSub : 0, pat[1] * sd * 0.95, 0.85);
        F.lastSub = f;
      }
    }
    // off-beat organ chops
    if (!swipe && !tacet && step % 4 === 2) ins.chop(parts.keys, t, CHORDS[b4], sd * 0.9, 0.42, k);
    // counter-arpeggio (layer 2+)
    if (L >= 2 && !swipe && !tacet && step % 2 === 0) {
      const ch = CHORDS[b4];
      const idx = [0, 1, 2, 1, 2, 0, 2, 1][step / 2];
      ins.pluck(parts.keys, t, mtof(ch[idx] + 12 + k + (step === 10 ? 12 : 0)), 0.16);
    }
    // the hook (A half, layer 1+) and its answer (B half, always)
    const inA = b16 < 8;
    if (!tacet && ((inA && L >= 1) || !inA)) {
      const mel = inA ? (b8 === 7 ? HOOK_END : HOOK[b4]) : (b16 === 15 ? ANSWER_END : ANSWER[b4]);
      for (const [s, len, m] of mel) {
        if (s !== step) continue;
        if (swipe) continue;
        const f = mtof(m + k);
        ins.lead(parts.lead, t, f, F.lastLead, len * sd * 0.92, 0.5, F.lead);
        F.lastLead = f;
      }
    }
    // extras
    if (L >= 1 && b16 === 12 && step === 0) ins.caller(parts.extra, t, sd, 0.5);
    if (L >= 2 && b4 === 3 && step === 12 && !swipe) ins.hey(parts.extra, t, 0.42);
    if (L >= 3) {
      // Doubling Time: a ping whose density doubles every 2 bars across the phrase (exponential growth as music)
      const every = [8, 8, 4, 4, 2, 2, 1, 1][b8];
      if (step % every === 0) ins.ping(parts.extra, t, mtof(ROOTS[b4] + 48 + k + (b8 === 7 ? 2 : 0)), 0.24 / Math.sqrt(8 / every));
      if (b8 === 6 && step === 0) ins.riser(parts.extra, t, sd * 32, 0.34);
    }
    if (hold && step === 0 && b8 === 0) { ins.chime(parts.extra, t, mtof(76 + k), 0.3); ins.chime(parts.extra, t + sd * 2, mtof(81 + k), 0.26); }
    // the bandwagon
    if (F.bandOn) playBand(bar, step, t, sd, k);
  };

  function playBand(bar, step, t, sd, k) {
    const B = parts.band;
    const fac = F.band || F.lastBand || 'fauci';
    F.lastBand = fac;
    const rogan = fac === 'rogan';
    const b4 = bar % 4;
    const b8 = bar % 8;
    const shuf = rogan && step % 4 === 2 ? sd * 0.4 : 0;
    const tt = t + shuf;
    if (step % 4 === 0) {
      const f = mtof((step % 8 === 0 ? TUBA[b4] : TUBA5[b4]) + k);
      ins.tuba(B, t, f, sd * (rogan ? 3.2 : 2.2), rogan ? 0.48 : 0.45, rogan);
    }
    if (step % 4 === 2) ins.pah(B, tt, CHORDS[b4], sd * (rogan ? 1.4 : 0.9), 0.5, k);
    for (const [s, len, m] of BAND[b8]) {
      if (s !== step) continue;
      const f = mtof(m + k);
      const d = len * sd * (rogan ? 0.85 : 0.5);
      const at = s % 4 === 2 ? tt : t;
      if (rogan) ins.jawharp(B, at, f / 2, d, 0.5);
      else { ins.piccolo(B, at, f, d, 0.45); ins.glock(B, at, f * 2, 0.18); }
    }
    if (rogan) {
      if (step === 0 || step === 8) ins.bassdrum(B, t, 0.38);
      if (step % 4 === 2) ins.handdrum(B, tt, step === 6 || step === 14 ? 220 : 165, 0.38);
      if (step === 4 || step === 12) ins.kettlebell(B, t, 0.2);
      if ((b8 === 3 || b8 === 7) && step === 10) ins.bro(B, t, 0.5);
      if (b8 === 7 && step === 8) ins.truckhorn(B, t, mtof(52 + k), sd * 7, 0.34);
    } else {
      if (step === 0 || step === 8) ins.bassdrum(B, t, 0.32);
      if (step % 4 === 0) ins.woodblock(B, t, step === 0 ? 0.2 : 0.13);
      if (step === 4 || step === 12) ins.pump(B, t, 0.3);
      // updated guidance: the phrase ends, waits, then re-plays its last note a semitone higher
      if ((b8 === 3 || b8 === 7) && step === 14) { ins.piccolo(B, t, mtof(68 + k), sd * 0.6, 0.5); ins.glock(B, t, mtof(80 + k), 0.2); }
      if (b8 === 7 && step === 10) ins.pa(B, t, 0.22, k);
    }
    if (step === 0 && b8 === 0) ins.crash(B, t, 0.25);
  }

  // ------------------------------------------------------------------ title
  const title = makeTrack('title', { bpm: 72, steps: 8, bars: 15, level: LVL.title });
  const tparts = { piano: part(title), voices: part(title) };
  title.onBar = (tr, bar) => { tr.bpm = T_BPM[bar]; };
  title.play = (tr, bar, step, t, sd) => {
    // piano: bass on 1 (and 3), a gentle broken chord in eighths
    const rh = T_RH[bar];
    const chord = Array.isArray(rh[0]) ? rh[step < 4 ? 0 : 1] : rh;
    if (bar === 14) return;
    if (step === 0) ins.piano(tparts.piano, t, mtof(T_BASS[bar]), sd * 8, 0.5);
    if (step === 4 && bar < 13) ins.piano(tparts.piano, t, mtof(T_BASS[bar] + 7), sd * 4, 0.3);
    if (bar === 13) { if (step === 0) for (const n of chord) ins.piano(tparts.piano, t, mtof(n), sd * 10, 0.2); return; }
    const pat = [0, 1, 2, 3, 2, 1, 2, 3][step];
    const n = pat === 3 ? chord[0] + 12 : chord[pat];
    ins.piano(tparts.piano, t + (step % 2 ? sd * 0.06 : 0), mtof(n), sd * 3, step === 0 ? 0.24 : 0.16);
    // singers: schedule whole phrases at their first bar
    if (step !== 0) return;
    if (bar === 1 || bar === 3 || bar === 5 || bar === 7) singSolo(tr, (bar - 1) / 2, t);
    if (bar === 9) singEnsemble(tr, t);
  };
  // beat -> absolute time inside a phrase starting at bar `bar0` (follows the title's tempo map)
  const beatTime = (t0, bar0, beat) => {
    let t = t0; let b = beat; let bar = bar0;
    while (b > 4) { t += (4 * 60) / T_BPM[bar % 15]; b -= 4; bar += 1; }
    return t + (b * 60) / T_BPM[bar % 15];
  };
  function cast(loop) {
    const rnd = mulberry32(0x5eed + loop * 7919);
    const order = [0, 1, 2, 3, 4, 5];
    for (let i = order.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); const x = order[i]; order[i] = order[j]; order[j] = x; }
    return order.slice(0, 4).map((i) => SINGERS[i]);
  }
  // One sung line as ONE formant voice: held pitches with short glides, vibrato, the singer's quirks, their own mic.
  function sing(t0, bar0, notes, s, o = {}) {
    const late = s.late;
    const first = notes[0][0];
    const start = beatTime(t0, bar0, first) + late;
    const end = beatTime(t0, bar0, notes[notes.length - 1][0] + notes[notes.length - 1][1]) + late + (o.extra || 0);
    const D = end - start;
    if (!(D > 0.05)) return;
    const pitch = []; const vow = []; const syl = [];
    const cents = (x) => 2 ** (x / 1200);
    notes.forEach(([b, len, m], i) => {
      const at = beatTime(t0, bar0, b) + late - start;
      const f = mtof(m + s.oct + (o.shift || 0)) * cents(s.det + s.drift * (at / D));
      const glideT = Math.min(0.07, (len * 60) / 72 * 0.3);
      if (i === 0) pitch.push([0, s.scoop ? f * 0.93 : f]);
      else { pitch.push([Math.max(0.001, at - glideT), pitch[pitch.length - 1][1]]); pitch.push([at, s.scoop ? f * 0.94 : f]); }
      if (s.scoop) pitch.push([at + 0.09, f]);
      const dur = beatTime(t0, bar0, b + len) - beatTime(t0, bar0, b);
      if (s.syl === 'la') { vow.push([at, 'e'], [at + 0.05, 'a']); syl.push([at, Math.max(0.05, dur - 0.07)]); }
      else if (s.syl === 'mah') vow.push([at, i === 0 ? 'm' : 'a'], [at + dur * 0.7, i % 2 ? '@' : 'a']);
      else if (s.syl === 'ah') vow.push([at, i % 3 === 2 ? 'E' : 'a']);
      else vow.push([at, len >= 2 ? 'o' : 'u'], [at + 0.08, 'u']);
    });
    if (o.hold) { // the last note held far too long: vibrato widens, pitch sags
      const lastF = pitch[pitch.length - 1][1];
      pitch.push([D - o.extra, lastF], [D, lastF * cents(-45)]);
    }
    // automation points must run forward in time
    for (let i = 1; i < pitch.length; i += 1) if (pitch[i][0] <= pitch[i - 1][0]) pitch[i][0] = pitch[i - 1][0] + 0.002;
    const v = e.voice(tparts.voices, start, (o.gain || 0.42) * s.lvl);
    v.send = title.rev; v.rev(s.rev);
    const mic = v.filt('highpass', s.hp, 0.7, v.filt('lowpass', s.lp, 0.7));
    const dest = o.hot ? v.shape('soft', 2.2, mic, 0.7) : mic;
    const vib = o.hold ? [s.vib[0], [[0, s.vib[1]], [D - o.extra, s.vib[1] * 1.3], [D, s.vib[1] * 3]], 0] : [s.vib[0], s.vib[1], 0.25];
    v.vox(pitch, 0, D, 1, { v: vow.sort((a, b) => a[0] - b[0]), syl: syl.length ? syl : undefined, wave: s.wave, fs: s.fs, q: 4.5, breath: s.breath, body: 0.35, vib, a: 0.06, r: o.cut ? 0.004 : 0.12 });
    v.finish();
    if (o.cut) ins.cut(tparts.voices, start + D, 0.18);
  }
  function singSolo(tr, slot, t) {
    const s = cast(tr.loops)[slot];
    const bar0 = 1 + slot * 2;
    ins.cut(tparts.voices, t - 0.02, 0.12);
    let notes = PHRASES[slot];
    if (slot === 1) { // on mute: the first two beats are silent, the bloop, then they land mid-word and too loud
      ins.bloop(tparts.voices, beatTime(t, bar0, 1.55), 0.3);
      return sing(t, bar0, notes.filter((n) => n[0] >= 2), s, { gain: 0.55, hot: true });
    }
    if (slot === 3) notes = notes.slice(0, -1).concat(MELISMA);
    return sing(t, bar0, notes, s);
  }
  function singEnsemble(tr, t) {
    const crew = cast(tr.loops);
    ins.cut(tparts.voices, t - 0.02, 0.12);
    const lines = PHRASES[2].concat(PHRASES[3].map(([b, l, m]) => [b + 8, l, m]));
    crew.forEach((s, i) => {
      const harm = i === 3;
      const notes = (harm ? lines.map(([b, l, m]) => [b, l, thirdAbove(m)]) : lines).concat([[16, 3, harm ? 76 : 72]]);
      const hold = i === 0;
      sing(t, 9, hold ? notes.slice(0, -1).concat([[16, 3, 72]]) : notes, s, { gain: 0.3, extra: hold ? beatTime(t, 9, 22) - beatTime(t, 9, 19) : 0, hold, cut: hold });
    });
  }

  // ------------------------------------------------------------------ intermission
  const inter = makeTrack('intermission', { bpm: 66, steps: 8, bars: 4, level: LVL.inter });
  inter.play = (tr, bar, step, t, sd) => {
    const ch = I_CHORDS[bar];
    if (step === 0) {
      ins.piano(inter.bus, t, mtof(I_BASS[bar]), sd * 8, 0.42);
      ins.pad(inter.bus, t, ch, sd * 8.5, tr.loops > 0 || bar > 0 ? 0.32 : 0.16);
    }
    // a slow add9 arpeggio with far too much space
    const at = { 0: 0, 3: 1, 5: 2, 7: 3 }[step];
    if (at !== undefined) ins.piano(inter.bus, t, mtof(ch[at] + 12), sd * 4, 0.2 - at * 0.025);
    if (bar === 3 && step === 6) ins.bong(inter.bus, t, mtof(48), 0.18);
  };

  const tracks = [title, fight, inter];

  // ------------------------------------------------------------------ stings
  const stingOut = gainNode(1, e.stingBus || e.musicBus);
  const sv = (t, g, rev) => { const v = e.voice(stingOut, t, g * LVL.sting); if (rev) { v.send = e.revMusic; v.rev(rev); } return v; };
  const chordStab = (v, notes, t, d, g, k) => { for (const n of notes) brassNote(v, mtof(n + k), t, d, g / Math.sqrt(notes.length)); };
  const timp = (v, m, t, g, k) => { v.osc('sine', [[0, mtof(m + k) * 1.15], [0.05, mtof(m + k)]], t, 0.7, g); v.noise(t, 0.05, g * 0.3, { lp: 400 }); };
  const crashV = (v, t, g) => { v.noise(t, 1.4, g, { hp: 5200, a: 0.002 }); v.noise(t, 0.5, g * 0.4, { bp: 3400, bq: 0.8 }); };
  const kickV = (v, t, g) => v.osc('sine', [[0, 150], [0.025, 72], [0.2, 45]], t, 0.24, g, { a: 0.001 });
  const fuzzStab = (v, notes, t, d, g, k) => {
    const sh = v.shape('soft', 4, v.filt('lowpass', 2600, 0.8), 0.4);
    for (const n of notes) { v.osc('sawtooth', mtof(n + k), t, d, g, { to: sh, env: 'gate', a: 0.005, r: 0.06 }); v.osc('sawtooth', mtof(n + k), t, d, g * 0.7, { det: 12, to: sh, env: 'gate', a: 0.005, r: 0.06 }); }
  };
  const tom = (v, t, f, g) => { v.osc('sine', [f * 1.35, f], t, 0.14, g); v.noise(t, 0.015, g * 0.35, { bp: 2500, bq: 1 }); };

  const STING_FN = {
    // Team Fauci: "Peer-Reviewed Fanfare" (C major): ta-ta-TAA, IV, a sus4 that resolves late ("pending further data")
    win_fauci(t, k, route) {
      const v = sv(t, 0.85, 0.35);
      chordStab(v, [60, 64, 67], 0, 0.11, 0.9, k);
      chordStab(v, [60, 64, 67], 0.17, 0.11, 0.9, k);
      chordStab(v, [65, 69, 72], 0.34, 0.3, 1, k);
      chordStab(v, [67, 72, 74], 0.7, 0.72, 0.95, k);
      chordStab(v, [67, 71, 74], 1.46, 0.26, 0.9, k);
      chordStab(v, [60, 64, 67, 72], 1.78, 1.05, 1.1, k);
      timp(v, 36, 0, 0.8, k); timp(v, 31, 0.34, 0.7, k); timp(v, 36, 1.78, 0.9, k);
      [84, 88, 91, 96].forEach((m, i) => v.fm(mtof(m + k), 3.5, [3, 0.05], 1.8 + i * 0.06, 0.7, 0.16, { id: 0.3 }));
      v.grains(2.0, 1.1, 14, 0.2, { bp: 1500, bq: 0.9, len: [0.009, 0.016] }); // a polite golf clap
      if (route === 'errands') [88, 91, 96].forEach((m, i) => { v.fm(mtof(m + k), 2.76, [2.5, 0.05], 0.75 + i * 0.22, 0.4, 0.3, { id: 0.2 }); v.click(0.75 + i * 0.22, 0.3, 3000); });
      else if (route === 'wagon') { [36, 31, 36].forEach((m, i) => v.osc('brass', mtof(m + k + 12), 1.78 + i * 0.24, 0.2, 0.5, { lp: 700, env: 'gate', a: 0.015, r: 0.04 })); for (let i = 0; i < 8; i += 1) v.noise(1.3 + i * 0.055, 0.04, 0.25 + i * 0.03, { bp: 2000, bq: 1 }); crashV(v, 1.78, 0.35); }
      else v.osc('sine', [[0, mtof(79 + k)], [0.55, mtof(72 + k)], [1.25, mtof(72 + k)]], 1.8, 1.3, 0.3, { env: [[0.1, 1], [1.0, 0.8]], vib: [5, 10, 0.4] }); // the curve, flattened
      v.finish();
      return 3.0;
    },
    // Team Rogan: "Pull That Up" (E minor pentatonic): hand-drum roll, fuzzed power fifths, a bugle squeal
    win_rogan(t, k, route) {
      const v = sv(t, 1.45, 0.25);
      let x = 0; let gap = 0.11;
      for (let i = 0; i < 8; i += 1) { tom(v, x, i % 2 ? 180 : 240, 0.5 + i * 0.04); x += gap; gap *= 0.86; }
      fuzzStab(v, [52, 59], 0.62, 0.16, 0.32, k);
      fuzzStab(v, [55, 62], 0.86, 0.16, 0.32, k);
      fuzzStab(v, [57, 64], 1.1, 0.75, 0.34, k);
      kickV(v, 0.62, 0.8); kickV(v, 0.86, 0.7); kickV(v, 1.1, 0.9);
      crashV(v, 1.1, 0.3);
      const top = route === 'curve' ? 3300 : 2500;
      v.osc('sine', [[0, 600], [0.45, top], [0.7, top * 0.97]], 1.2, 0.75, 0.22, { vib: [7, 40, 0.3], env: [[0.1, 1], [0.6, 0.8]] });
      if (route === 'errands') [[1.95, 1174.7], [2.12, 1568], [2.29, 2093]].forEach(([at, f]) => { v.osc('sine', [300, 900], at, 0.05, 0.35); v.fm(f, 2, [3, 0.05], at + 0.03, 0.3, 0.3, { id: 0.12 }); });
      else if (route === 'wagon') { [40, 35, 40].forEach((m, i) => v.osc('brass', mtof(m + k), 1.9 + i * 0.25, 0.22, 0.55, { lp: 800, env: 'gate', a: 0.015, r: 0.04 })); fuzzStab(v, [64, 71], 2.6, 0.6, 0.18, k); }
      else v.osc('sawtooth', [[0, 300], [0.8, 1400]], 1.9, 0.8, 0.05, { lp: 2500, env: 'swell' }); // to the moon
      for (let i = 0; i < 3; i += 1) tom(v, 2.7 + i * 0.12, i % 2 ? 180 : 240, 0.35); // the drums go one bar too long
      v.finish();
      return 3.1;
    },
    ko(t, k, n) {
      const v = sv(t, 1, 0.25);
      const hits = clamp(n, 1, 5);
      for (let i = 0; i < hits; i += 1) {
        const at = i * 0.15;
        const up = i * 5;
        chordStab(v, [57 + up, 64 + up, 69 + up], at, i === hits - 1 ? 0.38 : 0.11, 1, k);
        kickV(v, at, 0.8);
      }
      crashV(v, (hits - 1) * 0.15, 0.32);
      if (hits >= 3) v.vox([[0, 330], [0.1, 290]], hits * 0.15 + 0.1, 0.16, 0.5, { v: [[0, 'E'], [0.05, 'e']], fs: 1.05, env: 'perc', breath: 0.35, q: 4 });
      v.finish();
      return 0.6 + hits * 0.15;
    },
    stakes(t, k, mult) {
      const m = clamp(Math.round(Math.log2(Math.max(2, mult))), 1, 5);
      const n = Math.min(16, 2 ** m);
      const gap = 0.24 / 2 ** (m - 1);
      const base = 69 + 2 * (m - 1);
      const v = sv(t, 1.1, 0.25);
      for (let i = 0; i < n; i += 1) {
        const at = i * gap;
        const last = i === n - 1;
        if (gap >= 0.1 || last) chordStab(v, [base - 12 + (i % 2 ? 5 : 0), base - 5 + (i % 2 ? 5 : 0), base + (i % 2 ? 5 : 0)], at, last ? 0.42 : gap * 0.7, last ? 1 : 0.8, k);
        else v.fm(mtof(base + 12 + k + (i % 2 ? 5 : 0)), 2, [2, 0.1], at, 0.08, 0.3, { id: 0.05 });
        if (i % 2 === 0 || gap >= 0.1) kickV(v, at, 0.55);
      }
      crashV(v, (n - 1) * gap, m >= 3 ? 0.35 : 0.2);
      v.finish();
      return n * gap + 0.6;
    },
    intermission(t, k) {
      const v = sv(t, 3, 0.5);
      [[0, 72], [0.42, 71], [0.84, 76]].forEach(([at, m]) => {
        v.osc('keys', mtof(m + k), at, 1.4, 0.4, { lp: [[0, 3500], [1.4, 1200]], a: 0.006 });
        v.osc('sine', mtof(m + k) * 2, at, 0.3, 0.04);
      });
      [60, 64, 67, 74].forEach((m) => v.osc('triangle', mtof(m + k), 0.2, 2.2, 0.08, { lp: 1100, env: [[1, 1], [1.8, 0.7]] }));
      v.fm(mtof(48 + k), 1.41, [2.2, 0.3], 1.6, 1.6, 0.35, { id: 0.8 });
      v.finish();
      return 2.8;
    },
    round_start(t, k, bpm) {
      const v = sv(t, 1, 0.2);
      const beat = 60 / (bpm || 128);
      [0, 1].forEach((i) => { v.grains(i * beat, 0.05, 0, 0.6, { times: [0, 0.0095, 0.0205], len: [0.007, 0.009], bp: 1250, bq: 1.3 }); v.noise(i * beat + 0.02, 0.14, 0.3, { bp: 1100, bq: 0.9 }); });
      v.noise(beat * 2, beat * 2, 0.35, { bp: [[0, 400], [beat * 2, 6000]], bq: 2, env: 'swell', r: 0.02 });
      for (let i = 0; i < 6; i += 1) v.noise(beat * 2 + (i * beat * 2) / 6, 0.03, 0.18 + i * 0.04, { bp: 2000, bq: 1 });
      chordStab(v, [57, 64, 69], beat * 4, 0.3, 1, k);
      kickV(v, beat * 4, 0.9);
      v.vox([[0, 330], [0.1, 290]], beat * 4, 0.16, 0.45, { v: [[0, 'E'], [0.05, 'e']], fs: 1.05, env: 'perc', breath: 0.35, q: 4 });
      v.finish();
      return beat * 4 + 0.5;
    },
    promote(t, k) {
      const v = sv(t, 3, 0.35);
      const ch = CHORDS[fight.on ? fight.bar % 4 : 0];
      for (let i = 0; i < 9; i += 1) {
        const m = ch[i % 3] + 12 * (1 + Math.floor(i / 3)) + k;
        v.osc('triangle', mtof(m), i * 0.045, 0.5, 0.3, { a: 0.002 });
        v.osc('sine', mtof(m) * 2, i * 0.045, 0.2, 0.06);
      }
      v.noise(0, 0.6, 0.12, { hp: 6000, env: 'swell' });
      v.finish();
      return 0.9;
    },
  };

  // When a sting starts: on the next eighth note of the fight (so it lands in the groove), or now.
  function stingTime(quant) {
    const t = now() + 0.03;
    if (!quant || !fight.on || hold) return t;
    const sd = fight.sd || 60 / fight.bpm / 4;
    let i = Math.ceil((t - fight.barT) / sd);
    if (((i % 2) + 2) % 2) i += 1; // next even sixteenth = next eighth note at or after t
    return fight.barT + i * sd;
  }
  function duckFor(t, d, depth) {
    for (const tr of tracks) if (tr.on) { glide(tr.duck.gain, 1 - depth, t, 0.03); tr.duck.gain.setTargetAtTime(1, t + d, 0.25); }
  }

  function startScene(name, t, fromPost) {
    if (name === 'title') {
      stopTrack(fight, t, 0.5); stopTrack(inter, t, 0.6);
      ensureTrack(title, t, fromPost ? 0.3 : 0.6, 0.25);
      hold = false;
    } else if (name === 'select' || name === 'fight') {
      stopTrack(title, t, 0.6); stopTrack(inter, t, 0.4);
      const wasHold = hold;
      hold = name === 'select';
      if (!fight.on) {
        startTrack(fight, t + 0.15, 0.05);
        setHoldFilter(t, hold, true);
      } else {
        ensureTrack(fight, t, 0, 0.1);
        if (wasHold !== hold) setHoldFilter(t, hold, false);
      }
    } else if (name === 'intermission') {
      stopTrack(title, t, 0.6); stopTrack(fight, t, 0.5);
      ensureTrack(inter, t, 0.3, 0.6);
    } else {
      for (const tr of tracks) stopTrack(tr, t, 0.5);
    }
  }
  function setHoldFilter(t, on, snap) {
    const tc = snap ? 0.005 : on ? 0.15 : 0.45;
    glide(fight.holdNode.gain, on ? LVL.hold : 1, t, tc);
    glide(fight.lpNode.frequency, on ? 2600 : 20000, t, tc);
    glide(fight.hpNode.frequency, on ? 330 : 15, t, tc);
    if (fight.on) glide(fight.rev.gain, on ? 0 : 1, t, tc);
    say(on ? 'fight on hold (phone filter)' : 'fight connected (filter open)');
  }


  const api = {
    log: logs,
    stems: { fight: parts, title: tparts }, // part buses, for tools/audio stem renders only

    setScene(name) {
      if (stopped) return;
      const n = SCENES.includes(name) ? name : null;
      if (n === req && !post) return;
      say(`scene ${req || '-'} -> ${n || '-'}`);
      const t = now() + 0.02;
      if (n === 'select' && title.on && !fight.on && !post) { req = n; return; } // first join: the singalong plays on while you pick
      req = n;
      if (post) { post = null; stopTrack(inter, t, 0.4); }
      startScene(n, t, false);
    },

    setIntensity(x) {
      const v = +x;
      if (!Number.isFinite(v)) return;
      intensity = clamp(v > 1 ? v / 3 : v, 0, 1); // 0..1 (a layer index 2..3 also works)
    },

    setCurve(c) {
      const v = +c;
      if (Number.isFinite(v)) curve = clamp(v, 0, 100);
    },

    setWagon(fac) {
      const w = fac === 'fauci' || fac === 'rogan' ? fac : null;
      if (w !== wagonWant) say(`wagon -> ${w || '-'}`);
      wagonWant = w;
    },

    sting(name) {
      if (stopped || typeof name !== 'string') return;
      const t0 = now();
      const k = fight.on && !hold ? F.key : 0;
      let m = name.match(/^win_(fauci|rogan)(?:_(curve|errands|wagon))?$/);
      if (m) {
        const t = stingTime(false);
        const d = STING_FN[`win_${m[1]}`](t, k, m[2] || 'curve');
        say(`sting ${name} (${d.toFixed(1)} s)`);
        streak.n = 0; lastStakes = 1;
        if (req === 'title' || !(fight.on || inter.on)) { duckFor(t, d, 0.6); return; }
        // the round is over: the loop gives way to the fanfare, then a quiet intermission bed until round_start
        stopTrack(fight, t, 0.12);
        post = { until: t + 14 };
        startTrack(inter, t + d - 0.6, 1.4);
        return;
      }
      if (name === 'round_start') {
        if (req === 'title' || req === 'intermission' || (title.on && !post)) { say(`sting round_start (skipped: ${req} / title playing)`); return; }
        const t = now() + 0.05;
        // the new round's key and tempo (normally back to the home key): count-in and loop must agree
        const lift = liftFor(curve, 0);
        const bpm = 128 + 3 * lift;
        const d = STING_FN.round_start(t, lift, bpm);
        say(`sting round_start (${d.toFixed(1)} s)`);
        post = null;
        stopTrack(inter, t, 0.25);
        if (req !== 'fight' && req !== 'select') return;
        // restart the loop from bar 1 exactly on the downbeat the count-in lands on
        stopTrack(fight, t, 0.15);
        F.layer = layerFor(intensity, 0);
        F.lift = lift; F.key = lift; fight.bpm = bpm;
        fight.on = false;
        startTrack(fight, t + (60 / bpm) * 4, 0.01);
        setHoldFilter(t, hold, true);
        return;
      }
      if (name === 'intermission') {
        const t = stingTime(false);
        const d = STING_FN.intermission(t, 0);
        duckFor(t, d, 0.7);
        say(`sting intermission (${d.toFixed(1)} s)`);
        return;
      }
      if (req === 'title' && !post) { say(`sting ${name} (skipped on the title)`); return; }
      if (name === 'ko_big' || name.startsWith('ko_streak')) {
        m = name.match(/^ko_streak_(\d)$/);
        if (m) streak.n = +m[1];
        else if (name === 'ko_streak') streak.n = Math.max(2, streak.n + 1);
        else streak.n = t0 - streak.at < 10 ? streak.n + 1 : 1;
        streak.at = t0;
        const t = stingTime(true);
        const d = STING_FN.ko(t, k, streak.n);
        duckFor(t, d, 0.45);
        say(`sting ${name} -> KO x${streak.n} (${d.toFixed(1)} s)`);
        return;
      }
      m = name.match(/^stakes(?:_(\d+))?$/);
      if (m) {
        const mult = m[1] ? +m[1] : lastStakes * 2;
        lastStakes = mult;
        const t = stingTime(true);
        const d = STING_FN.stakes(t, k, mult);
        duckFor(t, d, 0.45);
        say(`sting stakes x${mult} (${d.toFixed(1)} s)`);
        return;
      }
      if (name === 'promote') {
        const t = stingTime(true);
        const d = STING_FN.promote(t, k);
        duckFor(t, d, 0.3);
        say(`sting promote (${d.toFixed(1)} s)`);
        return;
      }
      say(`sting ${name}: unknown`);
    },

    // Schedule everything up to now + LOOKAHEAD (or + ahead, e.g. longer while the tab is hidden and timers are slow).
    // Offline renders pass their own clock.
    advance(t, ahead) {
      if (stopped) return;
      if (e.offline) e.cursor = t;
      const n = e.offline ? t : now();
      if (post && n >= post.until) { // no round_start came: go back to what the game asked for
        say('post-round timeout');
        post = null;
        stopTrack(inter, n, 0.6);
        startScene(req, n, true);
      }
      const until = n + (ahead > LOOKAHEAD ? Math.min(ahead, 3) : LOOKAHEAD);
      for (const tr of tracks) if (tr.on) runTrack(tr, n, until);
    },

    info() {
      return {
        scene: req, hold, post: !!post, playing: tracks.filter((x) => x.on).map((x) => x.name),
        layer: F.layer, lift: F.lift, key: F.key, bpm: fight.bpm, lead: F.lead, band: F.band, intensity, curve,
        loopSeconds: { title: T_BPM.reduce((s, b) => s + 240 / b, 0), fight: (16 * 240) / 128, intermission: (4 * 240) / 66 },
      };
    },

    stop() {
      stopped = true;
      const t = now();
      for (const tr of tracks) stopTrack(tr, t, 0.1);
    },
  };
  return api;
}

// Procedural WebAudio sound effects (original, synthesized; no samples). M toggles mute.
let ctx = null;
let muted = false;
let unlocked = false; // no AudioContext until the first user gesture (autoplay policy)
if (typeof window !== 'undefined') {
  const unlock = () => { unlocked = true; };
  window.addEventListener('pointerdown', unlock, { once: true, capture: true });
  window.addEventListener('keydown', unlock, { once: true, capture: true });
}
const ac = () => {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
};
export const toggleMute = () => { muted = !muted; return muted; };
export const isMuted = () => muted;

function noise(c, dur) {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = c.createBufferSource();
  s.buffer = b;
  return s;
}
function env(c, node, t, peak, dur) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  node.connect(g).connect(c.destination);
  return g;
}

export function play(kind, vol = 1) {
  if (muted || !unlocked) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  if (kind === 'swing') {
    const n = noise(c, 0.12);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.1);
    n.connect(f); env(c, f, t, 0.12 * vol, 0.12); n.start(t);
  } else if (kind === 'hit' || kind === 'heavy') {
    const heavy = kind === 'heavy';
    const o = c.createOscillator(); o.type = 'square';
    o.frequency.setValueAtTime(heavy ? 160 : 220, t); o.frequency.exponentialRampToValueAtTime(heavy ? 45 : 80, t + 0.12);
    env(c, o, t, (heavy ? 0.28 : 0.18) * vol, heavy ? 0.2 : 0.12); o.start(t); o.stop(t + 0.25);
    const n = noise(c, 0.08);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = heavy ? 1800 : 3000;
    n.connect(f); env(c, f, t, (heavy ? 0.35 : 0.22) * vol, 0.08); n.start(t);
  } else if (kind === 'ko') {
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.5);
    env(c, o, t, 0.18 * vol, 0.5); o.start(t); o.stop(t + 0.55);
  } else if (kind === 'round') {
    [523, 659, 784, 1046].forEach((fq, i) => {
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = fq;
      env(c, o, t + i * 0.11, 0.12 * vol, 0.22); o.start(t + i * 0.11); o.stop(t + i * 0.11 + 0.25);
    });
  } else if (kind === 'jump') {
    const o = c.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.1);
    env(c, o, t, 0.1 * vol, 0.12); o.start(t); o.stop(t + 0.15);
  } else if (kind === 'charge') {
    const o = c.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(200, t); o.frequency.linearRampToValueAtTime(700, t + 0.3);
    env(c, o, t, 0.08 * vol, 0.32); o.start(t); o.stop(t + 0.35);
  }
}

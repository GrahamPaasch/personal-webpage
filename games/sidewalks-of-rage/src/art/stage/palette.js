// Stage master palette + colour math. Shared, read-only for the four painting packages.
// Story: blue hour before sunrise, right after rain. The storm retreats WEST over the Institute
// (cool, clinical teal + mint), first light breaks EAST behind the Studio (rose, ember, gold), the
// middle of the street stays a neutral violet dusk. Every ramp runs dark -> light.

// ---------------------------------------------------------------------------------- colour math
export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (e0, e1, v) => { const t = clamp((v - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

export function hex2rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const h2 = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
export const rgb2hex = (r, g, b) => `#${h2(r)}${h2(g)}${h2(b)}`;
export const hexInt = (hex) => parseInt(hex.slice(1), 16);
export const rgba = (hex, a) => { const [r, g, b] = hex2rgb(hex); return `rgba(${r},${g},${b},${a})`; };

const toLin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const toSrgb = (c) => 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

// OKLab: mixes stay clean (teal <-> orange does not pass through mud as it does in sRGB).
export function rgb2lab(r, g, b) {
  const R = toLin(r); const G = toLin(g); const B = toLin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function lab2rgb(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [clamp(toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), 0, 255),
    clamp(toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), 0, 255),
    clamp(toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s), 0, 255)];
}
export const hex2lab = (hex) => rgb2lab(...hex2rgb(hex));

// Perceptual mix of two hex colours.
export function mix(a, b, t) {
  const A = hex2lab(a); const B = hex2lab(b);
  return rgb2hex(...lab2rgb(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)));
}
// Sample a ramp (array of hex) at t in 0..1 with perceptual interpolation.
export function ramp(stops, t) {
  const f = clamp(t) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(f));
  return mix(stops[i], stops[i + 1], f - i);
}
// Relative luminance 0..1 (sRGB), used by the value-budget checks in the bible.
export const luma = (hex) => { const [r, g, b] = hex2rgb(hex); return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b); };

// ---------------------------------------------------------------------------------- material ramps
export const INK = '#14101c'; // the characters' outline. Background darks stay ABOVE this in the play band.

export const R = {
  dusk: ['#15132a', '#1d1b3a', '#28254c', '#353162', '#474178', '#5d5590', '#7a70aa'], // neutral shade / masonry in shadow
  teal: ['#0c2230', '#11363f', '#175254', '#1f7672', '#2ec4c6', '#7fe3dc', '#c8fff2'], // Fauci end: clinical. [4] = faction colour
  ember: ['#2a1210', '#4a1c12', '#742c14', '#a84818', '#f0842c', '#ffb35c', '#ffe0a0'], // Rogan end: warm. [4] = faction colour
  brick: ['#2a1a2c', '#3d2233', '#55293a', '#743642', '#93484c', '#b46558'], // red-violet brick under dawn light
  stone: ['#20263e', '#2c3552', '#3c4a68', '#52637f', '#70839a', '#96a8b4'], // cool concrete, Institute marble in shade
  sand: ['#2e2638', '#463848', '#62505c', '#84706e', '#a89484', '#cdbba0'], // neutral stucco / limestone
  wood: ['#24161e', '#38202a', '#523030', '#704434', '#8e5c3c'],
  metal: ['#1c1e30', '#2a2d44', '#3d4259', '#565c72', '#7a8194', '#a8afbd'],
  glass: ['#101a30', '#182a46', '#243f60', '#35587a', '#4f7896'], // unlit glass reflecting sky
  leaf: ['#12261f', '#1a3a2a', '#245238', '#35704a', '#55905c'],
  cream: ['#8a7f78', '#b8aa98', '#dccfb4', '#f4e9c9', '#fff6dc'], // paper, sign boards (matches HUD cream)
  // The walkable band. Dark, cool, low contrast so the bright outlined fighters pop.
  walk: ['#2a2a44', '#33334f', '#3d3c5b', '#494766', '#565373'], // wet sidewalk slabs
  asphalt: ['#1a1b2e', '#212338', '#292b44', '#32344f', '#3c3e5a'] // wet street
};

export const NEON = {
  pink: '#ff5fa2', red: '#ff4d5a', amber: '#ffb347', yellow: '#ffd23f', green: '#6fe08a',
  mint: '#a8f0ea', cyan: '#5ff0ff', blue: '#6aa8ff', violet: '#b48cff', white: '#fff6dc'
};

export const LIGHT = {
  lampCool: '#cfefff', lampNeutral: '#ffe7b0', lampWarm: '#ffb866', // street lamps west / middle / east
  winCool: '#9fe8e0', winNeutral: '#ffd98a', winWarm: '#ffbf6b', tv: '#86a8ff', // interiors
  moon: '#cfeee0', sun: '#ffd9a0', alarm: '#ff4d5a', siren: '#5f8dff'
};

// ---------------------------------------------------------------------------------- west -> east
// t = 0 at the Institute (west), 1 at the Studio (east).
export const sideW = (t) => { // weights of the three regional moods
  const w = 1 - smooth(0.08, 0.5, t);
  const e = smooth(0.5, 0.92, t);
  return [w, 1 - w - e, e];
};
function tri(t, west, mid, east) {
  const [w, m, e] = sideW(t);
  const W = hex2lab(west); const M = hex2lab(mid); const E = hex2lab(east);
  return rgb2hex(...lab2rgb(W[0] * w + M[0] * m + E[0] * e, W[1] * w + M[1] * m + E[1] * e, W[2] * w + M[2] * m + E[2] * e));
}
export const horizonAt = (t) => tri(t, '#6eb0a4', '#c2909f', '#f79857'); // haze / aerial-perspective colour
export const ambientAt = (t) => tri(t, '#12304a', '#26244a', '#3a2046'); // colour of deep shade
export const keyAt = (t) => tri(t, '#bfeee6', '#ffe3c0', '#ffc078'); // colour of the key light on lit planes
export const lampAt = (t) => tri(t, LIGHT.lampCool, LIGHT.lampNeutral, LIGHT.lampWarm);
export const windowAt = (t) => tri(t, LIGHT.winCool, LIGHT.winNeutral, LIGHT.winWarm);
// Lean a local colour toward the regional light (amount 0..1). Keeps the three thirds distinct
// without separate palettes: west materials go a little teal, east a little ember.
export const lean = (hex, t, amount = 0.18) => {
  const [w, , e] = sideW(t);
  return w >= e ? mix(hex, '#2a7f86', amount * w) : mix(hex, '#c8643a', amount * e);
};

// ---------------------------------------------------------------------------------- sky columns
// [y, colour] stops, y in art px from the top; y > 116 is the sun-core extension used by the bloom.
export const SKY = {
  west: [[0, '#0b1230'], [24, '#102445'], [48, '#17405f'], [70, '#256a7c'], [88, '#4b9a98'], [102, '#8cc4ae'], [116, '#c2e0c4'], [140, '#d4ecd0'], [180, '#e2f4dc']],
  mid: [[0, '#111640'], [24, '#1d2358'], [48, '#3a3878'], [70, '#6c5694'], [88, '#a8799e'], [102, '#dba8a4'], [116, '#f2d2b4'], [140, '#f8e2c4'], [180, '#fdf0d8']],
  east: [[0, '#1a1446'], [24, '#32205e'], [48, '#6a2f74'], [70, '#b8486e'], [88, '#ee7a52'], [102, '#ffb35c'], [116, '#ffe49a'], [140, '#fff3c4'], [180, '#fffbe8']]
};
// 181-entry OKLab ramps per column (built once).
const colLab = {};
for (const k of Object.keys(SKY)) {
  const stops = SKY[k].map(([y, c]) => [y, hex2lab(c)]);
  const out = new Float32Array(181 * 3);
  for (let y = 0; y <= 180; y += 1) {
    let i = 0;
    while (i < stops.length - 2 && y > stops[i + 1][0]) i += 1;
    const [y0, a] = stops[i]; const [y1, b] = stops[i + 1];
    const t = clamp((y - y0) / (y1 - y0));
    out[y * 3] = lerp(a[0], b[0], t); out[y * 3 + 1] = lerp(a[1], b[1], t); out[y * 3 + 2] = lerp(a[2], b[2], t);
  }
  colLab[k] = out;
}
// Sky colour at west-east position u (0..1) and gradient parameter s (0..180, fractional). Returns [r,g,b].
export function skyRgb(u, s) {
  const [w, m, e] = sideW(u);
  const f = clamp(s, 0, 180); const i = Math.min(179, Math.floor(f)); const k = f - i;
  const W = colLab.west; const M = colLab.mid; const E = colLab.east;
  const at = (o) => {
    const a = W[i * 3 + o] * w + M[i * 3 + o] * m + E[i * 3 + o] * e;
    const b = W[i * 3 + 3 + o] * w + M[i * 3 + 3 + o] * m + E[i * 3 + 3 + o] * e;
    return a + (b - a) * k;
  };
  return lab2rgb(at(0), at(1), at(2));
}
export const skyAt = (u, s) => rgb2hex(...skyRgb(u, s));

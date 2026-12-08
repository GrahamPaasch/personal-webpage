// Procedural pixel-art fighters. Every character is a posed skeleton (legs, torso, head, arms)
// dressed by a per-character spec, holding a prop drawn along the forearm's axis. Each attack
// has distinct wind-up / strike / recovery poses, so the syringe really is thrust needle-first.
// Original designs only (see specs/006-v2-pvp-art-satire/art-direction.md).
import { makeCanvas, px, thick, blob, trap, axisRect, outline, mirror } from './pixel.js';

export const FW = 96; // frame size (art px)
export const FH = 64;
export const AX = 44; // feet anchor inside the frame (facing right)
export const AY = 60;

export const FRAMES = ['idle0', 'idle1', 'walk0', 'walk1', 'walk2', 'walk3', 'l1w', 'l1s', 'l2w', 'l2s', 'l3w', 'l3s', 'lr',
  'sw1', 'sw2', 'ss', 'sr', 'hurt', 'ko0', 'ko1', 'jump', 'jk'];
export const FRAME_INDEX = Object.fromEntries(FRAMES.map((n, i) => [n, i]));

const R = Math.PI / 180;
const dir = (a) => [Math.sin(a * R), Math.cos(a * R)];
const FACTION = { fauci: ['#156e7a', '#2ec4c6', '#a8f0ea'], rogan: ['#9c4a12', '#f0842c', '#ffc27a'] };

// ---------------------------------------------------------------- props
function drawProp(ctx, kind, hx, hy, angDeg, o = {}) {
  const a = angDeg * R;
  const A = (u0, u1, v0, v1, c) => axisRect(ctx, hx, hy, a, u0, u1, v0, v1, c);
  switch (kind) {
    case 'syringe': {
      const push = o.pushed ? 3 : 0;
      A(-10 + push, -8 + push, -2, 2, '#2ec4c6'); // thumb ring
      A(-8 + push, -3, -0.5, 0.5, '#8a909c');     // plunger rod
      A(-3, -2, -3.5, 3.5, '#8a909c');            // finger flange
      A(-2, 9, -2, 2, '#dfe9ee');                 // barrel
      A(o.pushed ? 3 : 0, 9, -1, 1, o.glow ? '#b9ffe0' : '#7cf0c0'); // fluid
      for (const u of [2, 5, 8]) A(u, u, -2, -1.5, '#8a909c');      // tick marks
      A(9, 10, -1, 1, '#8a909c');                 // hub
      A(10, 18, 0, 0.5, '#f4f7fa');               // needle
      A(18, 18, 0, 0, '#ffffff');
      if (o.droplet) A(21, 22, 0, 1, '#7cf0c0');
      break;
    }
    case 'mic':
      A(-2, 6, -1, 1, '#8a909c');
      A(6, 11, -3, 3, '#34343f');
      A(7, 9, -3, -2, '#55556a');
      break;
    case 'stamp':
      A(-2, 5, -1, 1, '#8a5a2b');
      A(5, 7, -4, 4, '#5a3a1e');
      A(7.5, 8.5, -4, 4, o.inked ? '#ff4d5a' : '#d8343f');
      break;
    case 'yardstick':
      A(-6, 26, -1, 0.5, '#f2d544');
      for (let u = -4; u <= 24; u += 4) A(u, u, 0, 0.5, '#1e1a2b');
      break;
    case 'journal':
      A(-3, 12, -2, 2, '#f4e9c9');
      A(3, 4, -2, 2, '#d8343f');
      A(-3, 12, -2, -1.5, '#c9bead');
      break;
    case 'laptop':
      A(-1, 12, -1, 1, '#c3ced6');
      A(0, 11, 1.5, 2.5, '#0e2a33');
      A(3, 9, 2, 2, '#ff4d5a');
      break;
    case 'stethoscope':
      A(-2, 13, -0.5, 0.5, '#9aa3ad');
      A(13, 16, -2, 2, '#d0d6dc');
      A(14, 15, -1, 1, '#8a909c');
      break;
    case 'ribeye':
      A(-3, 3, -1, 1, '#f4e9c9');
      A(3, 13, -4, 4, '#b0303a');
      A(3, 13, 3, 4, '#f4d9c0');
      A(6, 9, -2, 0, '#d8505a');
      break;
    case 'kettlebell': {
      A(-1, 2, -2.5, 2.5, '#2b2b33');
      const [dx, dy] = dir(angDeg);
      blob(ctx, hx + dx * 7, hy + dy * 7, 4, 4, '#2b2b33');
      px(ctx, hx + dx * 7 - 2, hy + dy * 7 - 2, '#55556a', 2, 1);
      break;
    }
    default:
  }
}

// ---------------------------------------------------------------- character specs
const BODY = {
  small: { thigh: 7, shin: 7, torso: 13, up: 6, fore: 6, hip: 3.5, sh: 5, hw: 6, hh: 7, limb: 3, leg: 3 },
  std: { thigh: 8, shin: 8, torso: 14, up: 7, fore: 7, hip: 4, sh: 6, hw: 5, hh: 6, limb: 3, leg: 3 },
  wide: { thigh: 8, shin: 7, torso: 15, up: 8, fore: 7, hip: 5, sh: 9, hw: 5, hh: 6, limb: 4, leg: 4 },
  vee: { thigh: 8, shin: 8, torso: 15, up: 8, fore: 7, hip: 4, sh: 8, hw: 5, hh: 6, limb: 4, leg: 4 }
};

export const CHARACTERS = {
  fauci: {
    faction: 'fauci', body: 'small', style: 'syringe', prop: 'syringe', carry: 115,
    skin: ['#c48b68', '#e8b48e', '#f6d0b0'], top: ['#c3ced6', '#eef3f5', '#ffffff'], sleeve: 'long',
    pants: ['#1e2338', '#2c3550'], shoes: '#1e1a2b', coat: true,
    head(ctx, P) { // grey combed hair, big round glasses, thick brows
      const { hx, hy, hw, hh, f } = P;
      blob(ctx, hx - 1, hy - hh + 3, hw, 3, '#b9bec7');
      px(ctx, hx - hw, hy - hh + 3, '#8a909c', 3, 6);
      px(ctx, hx - hw + 1, hy - 2, '#b9bec7', 2, 4);
      px(ctx, hx + 2, hy - 2, '#8a909c', 4, 1); // brow
      thick(ctx, hx + 1, hy, hx + 5, hy, 1, '#14101c'); // glasses top
      px(ctx, hx + 1, hy, '#14101c', 1, 4); px(ctx, hx + 5, hy, '#14101c', 1, 4); px(ctx, hx + 1, hy + 3, '#14101c', 5, 1);
      px(ctx, hx + 2, hy + 1, f.glint ? '#ffffff' : '#a8f0ea', 3, 2);
      px(ctx, hx + 3, hy + 2, '#14101c', 1, 1); // pupil
      px(ctx, hx - 2, hy + 1, '#14101c', 3, 1); // glasses arm
      px(ctx, hx + 6, hy + 2, '#c48b68', 1, 2); // nose
      px(ctx, hx + 3, hy + 5, '#8a5a48', 3, 1); // mouth
    },
    torso(ctx, P) { // open lab coat: suit + teal tie strip down the front
      const { nx, ny, hipX, hipY } = P;
      trap(ctx, nx + 2, ny + 1, 1.2, hipX + 2, hipY - 1, 1.2, '#2c3550');
      thick(ctx, nx + 2, ny + 1, hipX + 2, hipY - 3, 1, '#2ec4c6');
      px(ctx, nx - 2, ny + 6, '#2ec4c6', 3, 1); // pocket pen (faction trim)
    }
  },
  rogan: {
    faction: 'rogan', body: 'wide', style: 'fists', prop: null,
    skin: ['#b07450', '#d99a72', '#f3c9a4'], top: ['#14141a', '#1c1c22', '#34343f'], sleeve: 'short',
    pants: ['#2c3852', '#3b4a6b'], shoes: '#5a3a22', tattoo: '#4a6b5e',
    head(ctx, P) { // shiny bald dome, heavy brow, stubble jaw
      const { hx, hy, hw, hh } = P;
      px(ctx, hx - 2, hy - hh + 1, '#f3c9a4', 4, 2);
      px(ctx, hx - 1, hy - hh + 1, '#ffffff', 2, 1);
      px(ctx, hx + 1, hy - 1, '#5a3a28', 5, 2); // brow
      px(ctx, hx + 3, hy + 1, '#14101c', 1, 1);
      px(ctx, hx + 5, hy + 1, '#b07450', 1, 2);
      px(ctx, hx - 1, hy + 3, '#8c5a3c', 6, 3); // stubble
      px(ctx, hx + 2, hy + 4, '#5a3428', 3, 1);
      px(ctx, hx - hw + 1, hy - 1, '#b07450', 2, 3); // ear
    },
    torso(ctx, P) {
      const { nx, ny } = P;
      // headphones round the neck (orange cups + band)
      px(ctx, nx - 4, ny, '#2b2b33', 9, 1);
      px(ctx, nx - 5, ny - 1, '#f0842c', 3, 3);
      px(ctx, nx + 3, ny - 1, '#f0842c', 3, 3);
      px(ctx, P.hipX - 3, P.hipY - 2, '#8a909c', 2, 2); // belt mic clip
      px(ctx, P.hipX - 5, P.hipY - 1, '#5a3a22', 10, 1); // belt
    }
  },
  f1: { // FACT CHECKER
    faction: 'fauci', body: 'std', style: 'overhead', prop: 'stamp', carry: 150,
    skin: ['#c48b68', '#e0b090', '#f6d0b0'], top: ['#1b2d66', '#27408b', '#3a5ab0'], sleeve: 'long',
    pants: ['#a8915e', '#c9b27a'], shoes: '#3a2a22',
    head(ctx, P) {
      const { hx, hy, hw, hh, f } = P;
      blob(ctx, hx - 1, hy - hh + 2, hw, 2, '#4a3020');
      px(ctx, hx - hw, hy - hh + 2, '#4a3020', 3, 5);
      px(ctx, hx + 3, hy, '#14101c', 1, 1);
      px(ctx, hx + 2, hy + 3, '#8a5a48', 3, 1);
      // floating blue checkmark badge
      const by = hy - hh - 8 + (f.bob || 0);
      blob(ctx, hx, by, 4, 4, '#3fa9ff');
      thick(ctx, hx - 2, by, hx - 1, by + 1, 1, '#ffffff');
      thick(ctx, hx - 1, by + 1, hx + 2, by - 2, 1, '#ffffff');
    },
    torso(ctx, P) {
      thick(ctx, P.nx + 1, P.ny + 1, P.hipX + 1, P.hipY - 5, 1, '#eef3f5'); // shirt
      thick(ctx, P.nx - 1, P.ny + 1, P.nx + 2, P.ny + 7, 1, '#2ec4c6'); // lanyard
      px(ctx, P.nx + 2, P.ny + 7, '#eef3f5', 2, 3);
    }
  },
  f2: { // 6-FT ENFORCER
    faction: 'fauci', body: 'std', style: 'thrust', prop: 'yardstick', carry: 175,
    skin: ['#a8735a', '#c99070', '#e6b494'], top: ['#1f9a9c', '#2ec4c6', '#a8f0ea'], sleeve: 'short',
    pants: ['#1f9a9c', '#2ec4c6'], shoes: '#eef3f5',
    head(ctx, P) {
      const { hx, hy, hw, hh } = P;
      px(ctx, hx - hw, hy - hh, '#2ec4c6', hw * 2 + 1, 3); // scrub cap
      px(ctx, hx + 3, hy - 1, '#14101c', 1, 1);
      px(ctx, hx - 2, hy + 1, '#eef3f5', 8, 4); // mask 1
      px(ctx, hx - 1, hy + 2, '#a8f0ea', 7, 2); // mask 2
      px(ctx, hx + 6, hy - 4, '#a8f0ea', 1, 10); // face shield edge
      px(ctx, hx - 2, hy - 4, '#d8f8f4', 9, 1);
    },
    torso(ctx, P) { // hi-vis vest
      trap(ctx, P.nx, P.ny + 1, P.sh - 1, P.hipX, P.hipY - 1, P.hip, '#e6e04a');
      px(ctx, P.nx - P.sh + 1, P.ny + 7, '#f4f7fa', P.sh * 2 - 1, 1);
      px(ctx, P.nx - 1, P.ny + 1, '#2ec4c6', 3, 3);
    }
  },
  f3: { // REVIEWER 2
    faction: 'fauci', body: 'std', style: 'overhead', prop: 'journal', carry: 160, hunch: 8,
    skin: ['#c48b68', '#e8b48e', '#f6d0b0'], top: ['#5c4430', '#7a5c3e', '#94744e'], sleeve: 'long',
    pants: ['#3b3328', '#4a4034'], shoes: '#2a1e18',
    head(ctx, P) {
      const { hx, hy, hw, hh } = P;
      px(ctx, hx - hw - 2, hy - hh + 1, '#d8d8de', 4, 4); // wild tufts
      px(ctx, hx - hw - 3, hy - hh + 3, '#d8d8de', 2, 2);
      px(ctx, hx + hw - 1, hy - hh, '#d8d8de', 3, 3);
      px(ctx, hx - 2, hy - hh + 1, '#e8b48e', 4, 1); // bald patch
      px(ctx, hx + 2, hy + 1, '#14101c', 5, 1); // half-moon glasses
      px(ctx, hx + 3, hy + 2, '#a8f0ea', 2, 1);
      px(ctx, hx + 3, hy, '#14101c', 1, 1);
      px(ctx, hx + 2, hy + 4, '#8a5a48', 3, 1);
      px(ctx, hx - 3, hy - 2, '#d8343f', 1, 3); // red pen behind ear
    },
    torso(ctx, P) {
      thick(ctx, P.nx + 1, P.ny + 1, P.hipX + 1, P.hipY - 3, 1, '#d9b23a'); // mustard tie
      px(ctx, P.nx - P.sh + 1, P.ny + 3, '#2ec4c6', 2, 1);
    }
  },
  f4: { // DASHBOARD GUY
    faction: 'fauci', body: 'std', style: 'sideswing', prop: 'laptop', carry: 100,
    skin: ['#8a5a40', '#a87858', '#c89878'], top: ['#646d79', '#7d8794', '#9aa4b0'], sleeve: 'long',
    pants: ['#22222a', '#2b2b33'], shoes: '#14101c',
    head(ctx, P) {
      const { hx, hy, hw, hh } = P;
      blob(ctx, hx - 1, hy - hh + 2, hw, 2, '#1e1a18');
      px(ctx, hx - hw, hy - hh + 1, '#1e1a2b', hw * 2 + 1, 1); // headset band
      px(ctx, hx - hw, hy - 1, '#1e1a2b', 3, 4);
      thick(ctx, hx - hw + 2, hy + 2, hx + 4, hy + 4, 1, '#1e1a2b'); // boom mic
      px(ctx, hx + 3, hy, '#14101c', 1, 1);
      px(ctx, hx + 2, hy + 4, '#5a3428', 2, 1);
      px(ctx, hx + 4, hy - 2, '#2ec4c6', 2, 4); // teal screen-glow on face
    },
    torso(ctx, P) {
      px(ctx, P.nx - 1, P.ny, '#9aa4b0', 4, 3); // quarter zip collar
      px(ctx, P.nx, P.ny + 1, '#2ec4c6', 1, 4);
    }
  },
  r1: { // SUBSTACK DOC
    faction: 'rogan', body: 'std', style: 'whip', prop: 'stethoscope', carry: 30,
    skin: ['#b07450', '#d0a07c', '#ecc0a0'], top: ['#4e2c18', '#6b3f24', '#8a5634'], sleeve: 'long',
    pants: ['#5a8264', '#6f9c7a'], shoes: '#2a1e18',
    head(ctx, P) {
      const { hx, hy, hw, hh } = P;
      blob(ctx, hx - 1, hy - hh + 2, hw, 3, '#6b4a2a');
      px(ctx, hx + 1, hy, '#14101c', 6, 2); // aviators
      px(ctx, hx + 2, hy, '#4a4a5a', 2, 1);
      px(ctx, hx + 2, hy + 4, '#5a3428', 3, 1);
    },
    torso(ctx, P) {
      trap(ctx, P.nx + 2, P.ny + 1, 1.5, P.hipX + 2, P.hipY - 1, 1.5, '#6f9c7a'); // scrubs under jacket
      px(ctx, P.nx - 2, P.ny + 3, '#ff6b1a', 3, 3); // orange bookmark badge
      px(ctx, P.nx - 1, P.ny + 6, '#ff6b1a', 1, 1);
    }
  },
  r2: { // CARNIVORE CARL
    faction: 'rogan', body: 'vee', style: 'overhead', prop: 'ribeye', carry: 160,
    skin: ['#b8603e', '#e08a62', '#f4a880'], top: ['#9c2a20', '#c23b2e', '#e05a4a'], sleeve: 'none',
    pants: ['#3d4a28', '#5b6b3a'], shoes: '#3a2a22', bareLegs: true,
    head(ctx, P) {
      const { hx, hy, hw, hh } = P;
      px(ctx, hx - hw, hy - hh, '#5b6b3a', hw * 2 + 1, 3); // backwards cap
      px(ctx, hx - hw - 3, hy - hh + 2, '#5b6b3a', 4, 1); // brim behind
      px(ctx, hx + 3, hy - 1, '#14101c', 1, 1);
      px(ctx, hx + 2, hy + 3, '#7a2a20', 3, 1);
      px(ctx, hx + 4, hy - 3, '#f4a880', 1, 1);
    },
    torso(ctx, P) {
      px(ctx, P.hipX - 3, P.hipY + 1, '#3d4a28', 3, 2); // camo blotch on shorts
      px(ctx, P.hipX + 1, P.hipY + 3, '#7a8a52', 2, 1);
    }
  },
  r3: { // COLD PLUNGER
    faction: 'rogan', body: 'std', style: 'upswing', prop: 'kettlebell', carry: 10,
    skin: ['#6e9ec0', '#9cc7e6', '#c8e4f6'], top: ['#6e9ec0', '#9cc7e6', '#c8e4f6'], sleeve: 'none',
    pants: ['#c0641a', '#f0842c'], shoes: '#9cc7e6', bareLegs: true, shortsOnly: true,
    head(ctx, P) {
      const { hx, hy, hw, hh, f } = P;
      px(ctx, hx - hw, hy - hh, '#1c1c22', hw * 2 + 1, 4); // beanie
      px(ctx, hx - hw, hy - hh + 3, '#34343f', hw * 2 + 1, 1);
      px(ctx, hx + 3, hy, '#14101c', 1, 1);
      px(ctx, hx + 2, hy + 3, '#3a5a7a', 3, 1); // chattering teeth line
      if (f.frost) { px(ctx, hx - 3, hy - 2, '#ffffff'); px(ctx, hx + 5, hy + 5, '#ffffff'); }
    },
    torso(ctx, P) { // white towel round the neck
      px(ctx, P.nx - 4, P.ny - 1, '#eef3f5', 9, 3);
      px(ctx, P.nx + 3, P.ny + 1, '#eef3f5', 2, 6);
      px(ctx, P.nx - 1, P.ny + 6, '#c8e4f6', 2, 1);
    }
  },
  r4: { // PROMO CODE BRO
    faction: 'rogan', body: 'std', style: 'sideswing', prop: 'mic', carry: 140,
    skin: ['#b07450', '#d0a07c', '#ecc0a0'], top: ['#14141a', '#1c1c22', '#2e2e38'], sleeve: 'long',
    pants: ['#2b2b33', '#3a3a44'], shoes: '#eef3f5',
    head(ctx, P) {
      const { hx, hy, hw, hh } = P;
      blob(ctx, hx - 1, hy - hh + 2, hw, 2, '#3a2a1e');
      px(ctx, hx - hw - 1, hy - hh - 1, '#2b2b33', hw * 2 + 3, 2); // headphone band, wider than the head
      px(ctx, hx - hw - 2, hy - hh, '#2b2b33', 2, 5);
      px(ctx, hx - 4, hy - 3, '#f0842c', 5, 7); // giant cup over the ear
      px(ctx, hx - 3, hy - 2, '#ffc27a', 1, 3);
      px(ctx, hx + 3, hy, '#14101c', 1, 1);
      px(ctx, hx, hy + 4, '#3a2a1e', 1, 1); px(ctx, hx + 2, hy + 5, '#3a2a1e', 1, 1); px(ctx, hx + 4, hy + 4, '#3a2a1e', 1, 1); // patchy beard
    },
    torso(ctx, P) {
      px(ctx, P.nx - 2, P.ny + 1, '#2e2e38', 5, 2); // hood
      px(ctx, P.hipX - 4, P.hipY - 4, '#7ccf4a', 2, 4); // green-powder shaker
      px(ctx, P.nx + 1, P.ny + 3, '#f0842c', 1, 4); // hoodie string
    }
  }
};

// ---------------------------------------------------------------- poses
const pose = (o = {}) => ({ lean: 0, hipDx: 0, drop: 0, lift: 0, fl: [8, 0], bl: [-8, 0], fa: [25, 70], ba: [-5, 30], prop: null, fx: {}, ...o });

const WALK = [
  { fl: [24, 6], bl: [-20, -14], fa: [-20, 20], ba: [25, 60] },
  { fl: [6, -10], bl: [-6, 10], fa: [5, 40], ba: [5, 40], drop: -1 },
  { fl: [-20, -14], bl: [24, 6], fa: [30, 70], ba: [-20, 20] },
  { fl: [-6, 10], bl: [6, -10], fa: [5, 40], ba: [5, 40], drop: -1 }
];

function stylePoses(spec) {
  const s = spec.style;
  const c = spec.carry ?? 90;
  const P = {};
  const base = { lean: spec.hunch || 0 };
  if (s === 'fists') {
    const guard = { fa: [40, 165], ba: [30, 170] };
    P.idle0 = pose({ ...base, ...guard });
    P.idle1 = pose({ ...base, ...guard, drop: 1 });
    WALK.forEach((w, i) => { P[`walk${i}`] = pose({ ...base, ...w, ...guard }); });
    P.l1w = pose({ ...guard, lean: -3, fa: [20, 150] });
    P.l1s = pose({ ...guard, lean: 8, hipDx: 2, fa: [88, 90], fx: { smear: [40, 90, 14] } });
    P.l2w = pose({ ...guard, lean: -4, ba: [5, 150], fa: [50, 170] });
    P.l2s = pose({ ...guard, lean: 12, hipDx: 3, ba: [88, 90], fl: [18, 0], bl: [-22, -10], fx: { smear: [50, 90, 15] } });
    P.l3w = pose({ ...guard, lean: -8, drop: 2, fa: [-25, 110], fl: [20, -10], bl: [-20, 10] });
    P.l3s = pose({ ...guard, lean: 10, hipDx: 3, fa: [75, 165], fx: { smear: [60, 160, 13] } });
    P.lr = pose({ ...guard, lean: 4, fa: [55, 120] });
    P.sw1 = pose({ lean: -12, drop: 3, fl: [35, -15], bl: [-35, 15], fa: [-50, -80], ba: [40, 160], fx: { charge: 1 } });
    P.sw2 = pose({ lean: -20, hipDx: -2, drop: 4, fl: [40, -20], bl: [-40, 20], fa: [-75, -110], ba: [50, 170], fx: { charge: 2 } });
    P.ss = pose({ lean: 26, hipDx: 8, lift: 3, fl: [45, 10], bl: [-45, -25], fa: [120, 95], ba: [-40, -10], fx: { smear: [200, 95, 16], speed: 1, charge: 1 } });
    P.sr = pose({ lean: 6, drop: 4, fl: [42, -12], bl: [-42, 12], fa: [70, 30], ba: [-20, 10] });
  } else if (s === 'syringe') {
    P.idle0 = pose({ ...base, fa: [30, 95], ba: [-5, 40], prop: c });
    P.idle1 = pose({ ...base, fa: [30, 95], ba: [-5, 40], prop: c, drop: 1 });
    WALK.forEach((w, i) => { P[`walk${i}`] = pose({ ...base, ...w, fa: [w.fa[0] + 15, 95], prop: c }); });
    // light 1-2: "JAB JAB...": quick needle-first stabs, chest height then low
    P.l1w = pose({ lean: -5, fa: [-5, 80], prop: 90, ba: [-15, 40] });
    P.l1s = pose({ lean: 9, hipDx: 2, fa: [78, 88], prop: 90, ba: [10, 60], fl: [16, 0], fx: { thrust: 1 } });
    P.l2w = pose({ lean: -4, fa: [-10, 100], prop: 100, ba: [-20, 30] });
    P.l2s = pose({ lean: 12, hipDx: 3, fa: [70, 102], prop: 100, ba: [15, 60], fl: [22, 0], bl: [-20, -10], fx: { thrust: 1 } });
    // light 3: "...BOOSTER": syringe pulled to the hip, then a short needle-first poke
    P.l3w = pose({ lean: -6, fa: [-25, 75], prop: 90, ba: [-10, 40], fl: [14, 0], bl: [-16, -6] });
    P.l3s = pose({ lean: 14, hipDx: 4, fa: [82, 90], prop: 90, ba: [40, 80], fl: [28, 0], bl: [-26, -16], fx: { thrust: 1, pushed: 1 } });
    P.lr = pose({ lean: 4, fa: [45, 85], prop: 95, ba: [10, 50] });
    // special: GAIN OF FUNCTION. Syringe drawn back past the ear, two hands, needle at the target...
    P.sw1 = pose({ lean: -8, hipDx: -1, fl: [16, 4], bl: [-26, -12], fa: [195, 95], ba: [175, 100], prop: 90, fx: { glow: 1, glint: 1, flare: 1 } });
    P.sw2 = pose({ lean: -14, hipDx: -3, drop: 1, fl: [20, 6], bl: [-32, -14], fa: [215, 100], ba: [195, 105], prop: 90, fx: { glow: 1, glint: 1, flare: 2, charge: 1 } });
    // ...full lunge, both arms locked, needle 14+ px past the front foot, plunger driven in
    P.ss = pose({ lean: 28, hipDx: 7, fl: [58, 2], bl: [-48, -48], fa: [92, 90], ba: [86, 92], prop: 90, fx: { speed: 1, pushed: 1, droplet: 1, thrust: 1 } });
    // recovery: overextended wobble, free hand pushes glasses up
    P.sr = pose({ lean: 14, hipDx: 3, fl: [34, 0], bl: [-26, -14], fa: [70, 100], prop: 105, ba: [25, 165] });
  } else {
    // prop-swinging bots
    const H = spec.hunch || 0;
    P.idle0 = pose({ lean: H, fa: [25, 70], prop: c });
    P.idle1 = pose({ lean: H, fa: [25, 70], prop: c, drop: 1 });
    WALK.forEach((w, i) => { P[`walk${i}`] = pose({ lean: H, ...w, fa: [w.fa[0] + 10, 70], prop: c }); });
    const sets = {
      overhead: {
        w: { fa: [175, 165], prop: 175, ba: [-20, 10], lean: H - 6 },
        s: { fa: [105, 115], prop: 125, ba: [-10, 30], lean: H + 12, hipDx: 3, fx: { smear: [175, 115, 18] } },
        sw: { fa: [195, 185], ba: [185, 175], prop: 190, lean: H - 12, drop: 1, fx: { charge: 1 } },
        ss: { fa: [110, 105], ba: [100, 100], prop: 115, lean: H + 22, hipDx: 7, fl: [50, 0], bl: [-44, -40], fx: { smear: [190, 105, 20], speed: 1 } }
      },
      thrust: {
        w: { fa: [-35, 80], prop: 90, ba: [-25, 70], lean: H - 5 },
        s: { fa: [86, 90], prop: 90, ba: [70, 90], lean: H + 10, hipDx: 4, fx: { thrust: 1 } },
        sw: { fa: [-55, 75], prop: 92, ba: [-40, 70], lean: H - 12, drop: 1, fl: [18, 0], bl: [-30, -10], fx: { charge: 1 } },
        ss: { fa: [90, 90], prop: 90, ba: [80, 90], lean: H + 24, hipDx: 8, fl: [52, 0], bl: [-46, -44], fx: { speed: 1, thrust: 1 } }
      },
      upswing: {
        w: { fa: [-35, -25], prop: -20, ba: [-30, -20], lean: H + 10, drop: 2, fl: [25, -10], bl: [-25, 10] },
        s: { fa: [135, 140], prop: 150, ba: [125, 135], lean: H - 4, hipDx: 2, fx: { smear: [-20, 140, 15] } },
        sw: { fa: [-45, -35], prop: -30, ba: [-40, -30], lean: H + 16, drop: 4, fl: [35, -15], bl: [-35, 15], fx: { charge: 1 } },
        ss: { fa: [160, 150], prop: 165, ba: [150, 145], lean: H - 8, hipDx: 7, lift: 3, fl: [40, 10], bl: [-40, -20], fx: { smear: [-30, 160, 17], speed: 1 } }
      },
      sideswing: {
        w: { fa: [-70, -55], prop: -60, ba: [10, 40], lean: H - 8 },
        s: { fa: [92, 90], prop: 90, ba: [-20, 10], lean: H + 12, hipDx: 3, fx: { smear: [-60, 90, 16] } },
        sw: { fa: [-90, -80], prop: -85, ba: [20, 60], lean: H - 14, drop: 1, fx: { charge: 1 } },
        ss: { fa: [95, 95], prop: 95, ba: [-40, -20], lean: H + 22, hipDx: 8, fl: [50, 0], bl: [-44, -40], fx: { smear: [-90, 95, 18], speed: 1 } }
      },
      whip: {
        w: { fa: [170, 175], prop: 200, ba: [-10, 20], lean: H - 6 },
        s: { fa: [92, 90], prop: 92, ba: [-20, 10], lean: H + 12, hipDx: 3, fx: { smear: [200, 92, 22] } },
        sw: { fa: [180, 200], prop: 250, ba: [-20, 20], lean: H - 10, drop: 1, fx: { charge: 1 } },
        ss: { fa: [95, 92], prop: 92, ba: [-30, 0], lean: H + 22, hipDx: 8, fl: [50, 0], bl: [-44, -40], fx: { smear: [250, 92, 24], speed: 1 } }
      }
    }[s];
    P.l1w = pose(sets.w);
    P.l1s = pose(sets.s);
    P.l2w = pose({ ...sets.w, lean: (sets.w.lean || 0) - 2 });
    P.l2s = pose({ ...sets.s, hipDx: (sets.s.hipDx || 0) + 1 });
    P.l3w = pose({ ...sets.sw, fx: {} });
    P.l3s = pose({ ...sets.s, lean: (sets.s.lean || 0) + 6, hipDx: (sets.s.hipDx || 0) + 3, fl: [26, 0], bl: [-26, -14] });
    P.lr = pose({ lean: H + 3, fa: [50, 80], prop: (c + 90) / 2 });
    P.sw1 = pose({ ...sets.sw, fx: { ...sets.sw.fx, charge: 0 } });
    P.sw2 = pose(sets.sw);
    P.ss = pose(sets.ss);
    P.sr = pose({ lean: H + 8, hipDx: 2, fl: [28, 0], bl: [-24, -10], fa: [55, 60], prop: c, ba: [-15, 20] });
  }
  const carryProp = s === 'fists' ? null : c;
  P.hurt = pose({ lean: -18, hipDx: -2, fa: [-35, -10], ba: [-45, -25], prop: carryProp === null ? null : carryProp - 40, fl: [14, 0], bl: [-6, 0], fx: { hurt: 1 } });
  P.jump = pose({ lean: 4, fl: [70, -15], bl: [10, -40], fa: [130, 110], ba: [-40, -10], prop: carryProp });
  P.jk = pose({ lean: -14, fl: [88, 90], bl: [-20, -70], fa: [-40, -10], ba: [150, 120], prop: carryProp === null ? null : 200, fx: { smear: [40, 95, 22] } });
  return P;
}

// ---------------------------------------------------------------- figure renderer
function renderFigure(ctx, spec, P, opts = {}) {
  const b = BODY[spec.body];
  const fx = P.fx || {};
  const [skinD, skin, skinH] = spec.skin;
  const [topD, top, topH] = spec.top;
  const [pantsD, pants] = spec.pants;
  const fac = FACTION[spec.faction];

  const leg = (hip, [a1, a2]) => {
    const [dx1, dy1] = dir(a1);
    const knee = [hip[0] + dx1 * b.thigh, hip[1] + dy1 * b.thigh];
    const [dx2, dy2] = dir(a2);
    return [knee, [knee[0] + dx2 * b.shin, knee[1] + dy2 * b.shin]];
  };
  const fl0 = leg([0, 0], P.fl);
  const bl0 = leg([0, 0], P.bl);
  const footDrop = Math.max(fl0[1][1], bl0[1][1]);
  const hipX = AX + P.hipDx;
  const hipY = AY - footDrop + P.drop - P.lift - 1;
  const hip = [hipX, hipY];
  const neck = [hipX + Math.sin(P.lean * R) * b.torso, hipY - Math.cos(P.lean * R) * b.torso];
  const shF = [neck[0] + 1, neck[1] + 2];
  const shB = [neck[0] - 2, neck[1] + 2];
  const arm = (sh, [a1, a2]) => {
    const [dx1, dy1] = dir(a1);
    const el = [sh[0] + dx1 * b.up, sh[1] + dy1 * b.up];
    const [dx2, dy2] = dir(a2);
    return [el, [el[0] + dx2 * b.fore, el[1] + dy2 * b.fore]];
  };
  const A = (p, q, w, c) => thick(ctx, p[0], p[1], q[0], q[1], w, c);
  const sleeveUp = spec.sleeve === 'none' ? skin : top;
  const sleeveLo = spec.sleeve === 'long' ? top : skin;

  // --- back arm
  const [bEl, bHand] = arm(shB, P.ba);
  A(shB, bEl, b.limb, spec.sleeve === 'none' ? skinD : topD);
  A(bEl, bHand, b.limb, spec.sleeve === 'long' ? topD : skinD);
  px(ctx, bHand[0] - 1, bHand[1] - 1, skinD, 3, 3);

  // --- back leg
  const offB = (p) => [p[0] + hipX - 1, p[1] + hipY];
  const bKnee = offB(bl0[0]);
  const bFoot = offB(bl0[1]);
  A([hipX - 1, hipY], bKnee, b.leg, spec.shortsOnly ? pantsD : pantsD);
  A(bKnee, bFoot, b.leg, spec.bareLegs ? skinD : pantsD);
  px(ctx, bFoot[0] - 1, bFoot[1] - 1, spec.shoes, 4, 2);

  // --- coat tails behind (lab coat flares back during the wind-up)
  if (spec.coat) {
    const flare = fx.flare ? fx.flare * 3 : 0;
    trap(ctx, hipX - 1, hipY - 2, b.hip + 1, hipX - 3 - flare, hipY + 9, b.hip + 2 + flare / 2, topD);
  }

  // --- torso
  trap(ctx, neck[0], neck[1], b.sh, hipX, hipY, b.hip, top);
  thick(ctx, neck[0] + b.sh - 1, neck[1] + 1, hipX + b.hip - 1, hipY - 1, 1, topH);
  thick(ctx, neck[0] - b.sh + 1, neck[1] + 2, hipX - b.hip, hipY - 1, 1, topD);
  if (spec.sleeve === 'none' && spec.top[1] === spec.skin[1]) {
    px(ctx, neck[0] + 1, neck[1] + 5, skinD, 3, 1); // pec line on bare torso
  }
  // shorts / pants top
  trap(ctx, hipX, hipY - 1, b.hip, hipX, hipY + 2, b.hip + 0.5, pants);

  // --- front leg
  const offF = (p) => [p[0] + hipX + 1, p[1] + hipY];
  const fKnee = offF(fl0[0]);
  const fFoot = offF(fl0[1]);
  A([hipX + 1, hipY], fKnee, b.leg, pants);
  A(fKnee, fFoot, b.leg, spec.bareLegs ? skin : pants);
  px(ctx, fFoot[0] - 1, fFoot[1] - 1, spec.shoes, 5, 2);

  // --- coat front panel
  if (spec.coat) {
    trap(ctx, neck[0] - 1, neck[1] + 1, b.sh - 1, hipX - 1, hipY + 8, b.hip + 1, top);
    thick(ctx, neck[0] - b.sh + 1, neck[1] + 2, hipX - b.hip - 1, hipY + 8, 1, topD);
  }
  const PT = { nx: neck[0], ny: neck[1], hipX, hipY, sh: b.sh, hip: b.hip };
  if (spec.torso) spec.torso(ctx, PT);

  // --- head
  const hw = b.hw;
  const hh = b.hh;
  const tilt = fx.hurt ? -2 : 0;
  const hx = Math.round(neck[0] + Math.sin(P.lean * R) * hh + 1 + tilt);
  const hy = Math.round(neck[1] - hh + 1);
  px(ctx, neck[0] - 1, neck[1] - 2, skinD, 3, 3); // neck
  blob(ctx, hx, hy, hw, hh, skin);
  px(ctx, hx + hw - 1, hy - hh + 2, skinH, 1, hh); // lit side
  px(ctx, hx - hw, hy, skinD, 1, hh - 1);
  if (spec.head) spec.head(ctx, { hx, hy, hw, hh, f: { ...fx, bob: opts.bob || 0, frost: opts.frost } });
  if (fx.hurt) { px(ctx, hx + 2, hy - 1, '#14101c', 3, 1); px(ctx, hx + 2, hy + 3, '#14101c', 3, 2); }

  // --- front arm + prop
  const [fEl, fHand] = arm(shF, P.fa);
  A(shF, fEl, b.limb, sleeveUp);
  // faction armband
  const mid = [(shF[0] + fEl[0]) / 2, (shF[1] + fEl[1]) / 2];
  px(ctx, mid[0] - 1, mid[1] - 1, fac[1], 3, 2);
  A(fEl, fHand, b.limb, sleeveLo);
  if (spec.tattoo) A([(fEl[0] * 2 + fHand[0]) / 3, (fEl[1] * 2 + fHand[1]) / 3], [(fEl[0] + fHand[0] * 2) / 3, (fEl[1] + fHand[1] * 2) / 3], 1, spec.tattoo);
  const fist = spec.style === 'fists' ? 4 : 3;
  px(ctx, fHand[0] - Math.floor(fist / 2), fHand[1] - Math.floor(fist / 2), skin, fist, fist);
  if (spec.style === 'fists') px(ctx, fHand[0] - 1, fHand[1] - 2, skinH, 2, 1);
  if (spec.prop && P.prop !== null && P.prop !== undefined) {
    drawProp(ctx, spec.prop, fHand[0], fHand[1], P.prop, { pushed: fx.pushed, droplet: fx.droplet, glow: fx.glow, inked: fx.smear });
    if (spec.style === 'syringe' && (P.ba[0] > 60 || P.ba[0] > 150)) {
      px(ctx, bHand[0] - 1, bHand[1] - 1, skin, 3, 3); // two-handed grip
    }
  }
  return { hand: fHand, shoulder: shF, neck, hip, head: [hx, hy] };
}

// Effects are drawn AFTER the outline pass so they stay airy (no dark border).
function renderFx(ctx, spec, P, pts) {
  const fx = P.fx || {};
  const fac = FACTION[spec.faction];
  if (fx.smear) {
    const [a0, a1, r] = fx.smear;
    const steps = 14;
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + ((a1 - a0) * i) / steps;
      const [dx, dy] = dir(a);
      const alpha = 0.25 + 0.6 * (i / steps);
      ctx.globalAlpha = alpha;
      px(ctx, pts.shoulder[0] + dx * r, pts.shoulder[1] + dy * r, '#ffffff', 2, 2);
      px(ctx, pts.shoulder[0] + dx * (r - 2), pts.shoulder[1] + dy * (r - 2), fac[2], 1, 1);
    }
    ctx.globalAlpha = 1;
  }
  if (fx.speed) {
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 3; i += 1) {
      const y = pts.neck[1] + 3 + i * 6;
      px(ctx, pts.hip[0] - 22 - i * 3, y, fac[1], 10 - i * 2, 1);
    }
    ctx.globalAlpha = 1;
  }
  if (fx.thrust) {
    ctx.globalAlpha = 0.7;
    px(ctx, pts.hand[0] - 10, pts.hand[1] - 3, '#ffffff', 6, 1);
    px(ctx, pts.hand[0] - 12, pts.hand[1] + 3, '#ffffff', 7, 1);
    ctx.globalAlpha = 1;
  }
  if (fx.charge) {
    const n = 4 + fx.charge * 3;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * 360;
      const [dx, dy] = dir(a);
      const rr = 4 + (i % 3) * 2;
      px(ctx, pts.hand[0] + dx * rr, pts.hand[1] + dy * rr, i % 2 ? fac[2] : fac[1]);
    }
  }
}

function renderFrame(spec, P, opts) {
  const { c, ctx } = makeCanvas(FW, FH);
  const pts = renderFigure(ctx, spec, P, opts);
  outline(ctx, FW, FH);
  renderFx(ctx, spec, P, pts);
  return c;
}

// KO frames: the hurt pose tipped over backwards around the feet.
function rotated(src, deg, cx, cy, centerX) {
  const big = makeCanvas(FW * 2, FH * 2);
  big.ctx.translate(FW, FH);
  big.ctx.rotate(deg * R);
  big.ctx.translate(-cx, -cy);
  big.ctx.drawImage(src, 0, 0);
  // crop to the opaque bounds, then sit it on the ground line centred at centerX
  const d = big.ctx.getImageData(0, 0, FW * 2, FH * 2).data;
  let x0 = 1e9; let y0 = 1e9; let x1 = -1; let y1 = -1;
  for (let y = 0; y < FH * 2; y += 1) for (let x = 0; x < FW * 2; x += 1) {
    if (d[(y * FW * 2 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  const { c, ctx } = makeCanvas(FW, FH);
  if (x1 < 0) return c;
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  ctx.drawImage(big.c, x0, y0, w, h, Math.round(centerX - w / 2), AY + 1 - h, w, h);
  return c;
}

// Build a sprite sheet (all FRAMES in a row) for one character, facing right.
export function buildSheet(key) {
  const spec = CHARACTERS[key];
  const poses = stylePoses(spec);
  const { c: sheet, ctx } = makeCanvas(FW * FRAMES.length, FH);
  FRAMES.forEach((name, i) => {
    let frame;
    if (name === 'ko0') frame = rotated(renderFrame(spec, poses.hurt, {}), -45, AX, AY, AX - 8);
    else if (name === 'ko1') frame = rotated(renderFrame(spec, { ...poses.hurt, fx: {} }, {}), -90, AX, AY, AX - 14);
    else frame = renderFrame(spec, poses[name], { frost: key === 'r3' && i % 2 === 0, bob: i % 2 });
    ctx.drawImage(frame, i * FW, 0);
  });
  return { right: sheet, left: mirror(sheet) };
}

// A head-only portrait for HUD icons (cropped from idle0).
export function portrait(sheet) {
  // find the top of the head in idle0 (first opaque row near the body's centre line)
  const probe = makeCanvas(FW, FH);
  probe.ctx.drawImage(sheet, 0, 0, FW, FH, 0, 0, FW, FH);
  const d = probe.ctx.getImageData(AX - 10, 0, 20, FH).data;
  let top = 0;
  for (let y = 0; y < FH && !top; y += 1) for (let x = 0; x < 20; x += 1) if (d[(y * 20 + x) * 4 + 3] > 40) { top = y; break; }
  const { c, ctx } = makeCanvas(20, 20);
  ctx.drawImage(sheet, AX - 9, Math.max(0, top - 1), 20, 20, 0, 0, 20, 20);
  return c;
}

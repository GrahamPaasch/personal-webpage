// Builds every effect sprite once per game into the shared atlas and hands back the frame-name tables.
import { Atlas, ATLAS_KEY } from './atlas.js';
import { C, outline, pixelText } from './draw.js';
import { digit, DIGIT_CHARS, NUM_COLORS } from './font.js';
import { defineSparks } from './art-sparks.js';
import { defineStatus } from './art-status.js';
import { defineWorld } from './art-world.js';

let ART = null;

// Damage-number faces. Big (5x7, two-tone enamel, ink outline) for hits that involve the local player; small
// (3x5) and dim for everyone else's.
export const FONT = { gold: 'fxnum_gold', red: 'fxnum_red', white: 'fxnum_white', dim: 'fxnum_dim', dimWhite: 'fxnum_dimw' };

function defineFonts(A) {
  for (const k of ['gold', 'red', 'white']) {
    const col = NUM_COLORS[k];
    // paint each glyph in its own 7x9 cell, outline the strip afterwards so cells never bleed into each other
    A.font(FONT[k], DIGIT_CHARS, 7, 9, (ctx, ch, x0) => {
      digit(ctx, ch, x0 + 1, 1, col.base, col.top);
      if (ch === DIGIT_CHARS[DIGIT_CHARS.length - 1]) outline(ctx, 7 * DIGIT_CHARS.length, 9, C.ink);
    }, { 1: 6, '!': 5 });
  }
  for (const [k, col] of [['dim', C.cream], ['dimWhite', C.white]]) {
    A.font(FONT[k], '0123456789', 5, 7, (ctx, ch, x0) => {
      pixelText(ctx, ch, x0 + 1, 1, col);
      if (ch === '9') outline(ctx, 50, 7, C.ink);
    });
  }
}

export function buildArt(scene) {
  if (ART && scene.textures.exists(ATLAS_KEY)) return ART;
  const A = new Atlas();
  const S = defineSparks(A);
  const T = defineStatus(A);
  const W = defineWorld(A);
  defineFonts(A);
  A.build(scene);
  ART = { S, T, W, key: ATLAS_KEY, frames: A.items.map((it) => ({ name: it.name, w: it.w, h: it.h })), size: A.size };
  return ART;
}


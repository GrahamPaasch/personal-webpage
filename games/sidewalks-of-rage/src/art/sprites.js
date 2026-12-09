// Public sprite API. ONE right-facing sheet per character: the game mirrors with flipX at draw time
// (never build a mirrored sheet: that reverses the frame order). Frames sit on a COLS-wide grid of FW x FH
// cells, FRAMES[i] at column i % COLS, row floor(i / COLS); the feet anchor inside a cell is (AX, AY).
// meta.head / meta.hand are [x, y] in frame coords for a right-facing sprite: when flipped use 2 * AX - x.
import { CHARS } from './chars/index.js';
import { FW, FH, AX, AY, COLS, FRAMES, FI, MANNEQUIN, renderSheet, renderPortrait, toCanvas } from './rig.js';

export { FW, FH, AX, AY, COLS, FRAMES, FI };

export const hasArt = (key) => Object.prototype.hasOwnProperty.call(CHARS, key);
const specOf = (key) => (hasArt(key) ? CHARS[key] : MANNEQUIN); // unknown keys get the grey mannequin

// -> { canvas, meta: { head: [[x, y] x45], hand: [[x, y] x45], top: [y x45] } }
export function buildSheet(key) {
  const sheet = renderSheet(specOf(key));
  return { canvas: toCanvas(sheet), meta: sheet.meta };
}

// -> 32x32 canvas: the neutral head with a bit of shoulders (HUD, character select)
export function buildPortrait(key) {
  return toCanvas(renderPortrait(specOf(key)));
}

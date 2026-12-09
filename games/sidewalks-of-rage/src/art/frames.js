// Which sprite frame shows a fighter's simulation state. Pure function (no Phaser, no canvas) so it is unit-tested
// in Node (scripts/test-frames.mjs). Frame NAMES are returned; src/art/sprites.js maps names to sheet indices.
//
// Facing is deliberately NOT an input: every sheet faces right and the renderer mirrors it with flipX. (v2 built a
// separate left-facing sheet by mirroring the whole image, which reversed the frame order: walking left played the
// KO frames, the "front flip" bug.)
import { ST, AK, RF } from '../shared/roster.js';
import { SPECIALS } from '../shared/specials.js';

export const WALK_FRAMES = ['walk0', 'walk1', 'walk2', 'walk3', 'walk4', 'walk5'];
export const IDLE_FRAMES = ['idle0', 'idle1', 'idle2', 'idle3'];
const LIGHT_W = { [AK.LIGHT1]: 'l1w', [AK.LIGHT2]: 'l2w', [AK.LIGHT3]: 'l3w' };
const LIGHT_S = { [AK.LIGHT1]: 'l1s', [AK.LIGHT2]: 'l2s', [AK.LIGHT3]: 'l3s' };
const FOLLOW_MS = 110; // a special's last strike frame lingers this long into its recovery (follow-through)

// r: { state, atk, stateT, z, flags, aux } (an unpacked snapshot row); now: ms clock for looping animations;
// type: roster key (for the special's timings); alt: flips between the two hurt poses on successive hits.
export function frameFor(r, now, type, alt = 0) {
  const t = r.stateT;
  switch (r.state) {
    case ST.DEAD:
      return 'ko';
    case ST.KO:
      return r.z > 6 ? 'fall' : 'ko';
    case ST.HURT:
      return alt ? 'hurt1' : 'hurt0';
    case ST.STUN:
      return Math.floor(now / 220) % 2 ? 'stun1' : 'stun0';
    case ST.HELD:
      return Math.floor(now / 140) % 2 ? 'held1' : 'held0';
    case ST.HOLD:
      return Math.floor(now / 170) % 2 ? 'sh1' : 'sh0';
    case ST.DOWN:
      return (r.flags & RF.LANDED) ? 'down' : 'fall';
    case ST.GETUP:
      return 'getup';
    case ST.BLOCK:
      return (r.flags & RF.BLOCKSTUN) ? 'block1' : 'block0';
    case ST.DODGE:
      return 'dodge';
    case ST.USE:
      return Math.floor(now / 210) % 2 ? 'use1' : 'use0';
    case ST.RIDE:
      return Math.floor(now / 260) % 2 ? 'ride1' : 'ride0';
    case ST.WINDUP: {
      if (r.atk === AK.SPECIAL) { const sp = SPECIALS[type]; return sp && t >= sp.windup * 0.5 ? 'sw1' : 'sw0'; }
      if (r.atk === AK.JUMPKICK) return 'jk';
      return LIGHT_W[r.atk] || 'l1w';
    }
    case ST.STRIKE: {
      if (r.atk === AK.SPECIAL) {
        const sp = SPECIALS[type];
        if (!sp) return 'ss0';
        if (sp.kind === 'dash' || sp.kind === 'cone') return Math.floor(t / 90) % 2 ? 'ss1' : 'ss0';
        return t >= sp.active * 0.5 ? 'ss1' : 'ss0';
      }
      if (r.atk === AK.JUMPKICK) return 'jk';
      return LIGHT_S[r.atk] || 'l1s';
    }
    case ST.RECOVER:
      if (r.atk === AK.SPECIAL) return t < FOLLOW_MS || r.aux === 1 ? 'ss1' : 'sr';
      return 'lr';
    case ST.WALK:
      if (r.z > 2) return 'jump';
      return WALK_FRAMES[Math.floor(now / 95) % WALK_FRAMES.length];
    default:
      if (r.z > 2) return 'jump';
      return IDLE_FRAMES[Math.floor(now / 170) % IDLE_FRAMES.length];
  }
}

// Sprite placement for a facing: one right-facing sheet, mirrored at draw time. Returns the Phaser flip flag and
// the origin x (as a fraction of the frame width) that keeps the feet anchor (ax) on the fighter's position.
export function facingTransform(facing, ax, fw) {
  const flip = facing < 0;
  return { flipX: flip, originX: (flip ? fw - ax : ax) / fw };
}

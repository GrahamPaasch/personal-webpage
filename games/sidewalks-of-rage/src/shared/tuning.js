// Centralized game-feel + simulation constants (Constitution III).
// Shared by the authoritative server simulation and the client renderer.
// Units: world pixels (the 960x540 view is a 320x180 pixel-art grid drawn at 3x), ms, px/s.

export const PIXEL = 3; // one art pixel = 3 screen/world pixels

export const STAGE = {
  WIDTH: 4800,        // world width (px) — five screens of street
  VIEW_W: 960,
  VIEW_H: 540,
  FLOOR_TOP: 360,     // walkable band (feet y): back edge of the sidewalk...
  FLOOR_BOTTOM: 528,  // ...to the front of the street
  MARGIN: 420,        // battle front never gets closer than this to a stage end
  SPAWN_BEHIND: [280, 520] // spawn this far behind the front, on your own side
};

export const SIM = {
  TICK_MS: 50,        // 20 Hz server tick
  TEAM_SIZE: 6,       // fighters per side; bots fill whatever humans don't
  MAX_HUMANS: 24,
  UNDERDOG_BONUS_BOT_AT: 15, // line this far from 50 → the losing side gets +1 bot
  BOT_THINK_MS: [220, 480]   // bot reaction time range
};

export const LINE = {
  PER_HIT: 0.35,      // battle-line points per landed hit
  PER_HEAVY: 0.9,     // per landed special
  PER_KO: 3.5,        // per KO
  HUMAN_MULT: 1.5     // human-on-anyone hits count a bit more (players matter)
};

export const MOVE = {
  SPEED_X: 168,       // px/s
  SPEED_Y: 104,
  JUMP_V: 520,        // initial jump velocity (px/s, z axis)
  GRAVITY: 1650,      // px/s^2 on z
  KNOCK_FRICTION: 6   // knockback velocity decay per second (exponential)
};

// Attack frame data. Phases: windup → strike (hit check on the first strike tick) → recover.
export const ATTACKS = {
  light: { windup: 110, strike: 90, recover: 170, dmg: 7, reach: 84, depth: 34, knock: 90, hitstun: 240, lunge: 40 },
  light3: { windup: 140, strike: 110, recover: 260, dmg: 11, reach: 92, depth: 34, knock: 300, hitstun: 420, lunge: 80 },
  special: { windup: 360, strike: 160, recover: 380, dmg: 20, reach: 132, depth: 40, knock: 420, hitstun: 520, lunge: 520, cooldown: 2400 },
  jumpkick: { windup: 60, strike: 200, recover: 120, dmg: 10, reach: 88, depth: 36, knock: 260, hitstun: 360, lunge: 0 }
};

export const COMBO = { WINDOW_MS: 420, LENGTH: 3 };

export const FIGHTER = {
  HP: 100,
  KO_MS: 1700,           // lie on the ground
  RESPAWN_MS: 2600,      // then respawn after this (losing side: shorter)
  UNDERDOG_DMG: 0.35,    // up to +35% damage for the side that's losing badly
  UNDERDOG_RESPAWN: 0.5, // up to -50% respawn time for the losing side
  INVULN_MS: 900         // spawn protection
};

// Client-side hit feel (render only; never affects the simulation).
export const FEEL = {
  HITSTOP_MS: 70,
  HITSTOP_HEAVY_MS: 130,
  SHAKE_MS: 120,
  SHAKE_AMT: 0.006,
  SHAKE_HEAVY_AMT: 0.012,
  FLASH_MS: 90,
  INTERP_DELAY_MS: 90,   // remote fighters render this far in the past for smooth interpolation
  CAMERA_LERP: 0.12
};

export const FACTIONS = ['fauci', 'rogan'];
// fauci pushes the line UP (toward 100, i.e. the front moves right / east); rogan pushes it DOWN.
export const LINE_DIR = { fauci: 1, rogan: -1 };

export const frontX = (line) => STAGE.MARGIN + (line / 100) * (STAGE.WIDTH - 2 * STAGE.MARGIN);

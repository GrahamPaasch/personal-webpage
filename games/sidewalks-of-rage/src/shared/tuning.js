// Centralized game-feel + simulation constants (Constitution III).
// Shared by the authoritative server simulation, the offline fallback, the bots and the client renderer.
// Units: world pixels (the 960x540 view is a 320x180 pixel-art grid drawn at 3x), ms, px/s, HP points.
// Per-character numbers live in roster.js (stats) and specials.js (special-move frame data).

export const PIXEL = 3; // one art pixel = 3 screen/world pixels

export const FACTIONS = ['fauci', 'rogan'];
// Team direction on the street: Fauci's HQ is the west (left) end, so Fauci attacks/rides EAST (+1); Rogan WEST (-1).
export const DIR = { fauci: 1, rogan: -1 };
export const OTHER = { fauci: 'rogan', rogan: 'fauci' };

export const STAGE = {
  WIDTH: 3840,        // world width (px): four screens of street
  VIEW_W: 960,
  VIEW_H: 540,
  FLOOR_TOP: 360,     // walkable band (feet y): front strip of the sidewalk...
  FLOOR_BOTTOM: 528,  // ...to the front of the street
  EDGE: 40,           // fighters stay this far inside the world
  BASE_X: { fauci: 330, rogan: 3510 }, // HQ doors. The bandwagon wins on reaching the ENEMY base x.
  SPAWN_BEHIND: [430, 660], // spawn this far behind the bandwagon, on your own side
  PROP_Y: 378,        // errand props stand on the sidewalk at this feet-y
  WAGON_Y: 452        // the bandwagon's lane (feet y of its bench)
};

export const SIM = {
  STEP_MS: 25,        // fixed simulation step (40 Hz)
  SNAP_EVERY: 2,      // broadcast a snapshot every N steps (20 Hz)
  HEROES: 4,          // hero slots per side (bots fill what humans don't)
  RUNNERS: 3,         // runner slots per side
  MAX_HUMANS: 24,
  INPUT_BUFFER_MS: 220, // a pressed action stays queued this long waiting for the fighter to be free
  PICK_MS: 12000,       // a joining human has this long on the character-select screen before auto-spawning
  BOT_SKILL: [0.25, 0.9] // each bot rolls a skill in this range (reaction speed, defence, punishing)
};

// THE CURVE (combat route). 0 = flattened (Fauci wins the round), 100 = spiked (Rogan wins). Starts at 50.
// Each entry is how far a landed event moves the curve toward the attacker's goal.
export const CURVE = {
  START: 50,
  PER_HIT: 0.3,       // light hit
  PER_HEAVY: 0.6,     // combo finisher / jump kick / knockdown hit
  PER_SPECIAL: 0.9,   // a special that connects (per victim)
  PER_PARRY: 0.3,
  PER_GUARD_BREAK: 0.5,
  PER_KO_HERO: 3.2,
  PER_KO_RUNNER: 1.6,
  HUMAN_MULT: 1.25,   // events caused by humans count a little more (players matter)
  // EXPONENTIAL GROWTH: every DOUBLING_MS of round time, everything above counts double (the "stakes"),
  // so a long stalemate always breaks and late swings are huge. Capped at STAKES_MAX.
  DOUBLING_MS: 150000,
  STAKES_MAX: 16
};

// ERRANDS (economy route). Team props on the sidewalk; stand still at one to channel.
export const ERRANDS = {
  GOAL: 15,           // errands to win the round
  SLOTS: 8,           // prop slots along the street, alternating teams (mirror-symmetric)
  SLOT_MARGIN: 640,   // first/last slot this far from the stage ends
  RADIUS_X: 46,       // how close (px) you must stand
  RADIUS_Y: 34,
  SETTLE_MS: 250,     // stand still this long before the channel starts
  CHANNEL_MS: { hero: 3200, runner: 1280 }, // runners are 2.5x faster (spec D2)
  COOLDOWN_MS: 26000, // a used prop restocks after this
  BUFF_MS: 8000,      // duration of the timed pickup buffs
  HEAL: 20,           // kind 0: heal
  METER: 30,          // kind 1: special meter (heroes)
  RUNNER_METER: 34,   // every errand a runner finishes (3 = promotion ready)
  HASTE: 1.3,         // kind 2: speed multiplier
  DMG_UP: 1.2         // kind 3: damage multiplier
};

// THE BANDWAGON (race route). Only runners ride. It rolls toward the enemy HQ while ridden.
export const WAGON = {
  SPEED: 75,          // px/s with a rider and no escort
  ESCORT_BONUS: 0.25, // per allied hero within ESCORT_R...
  ESCORT_MAX: 3,      // ...up to this many
  ESCORT_R: 260,
  MOUNT_RX: 48,       // how close a runner must stand to hop on
  MOUNT_RY: 30,
  SETTLE_MS: 250,     // stand still this long to hop on
  LOCK_MS: 1500,      // after a rider is knocked off nobody can mount for this long
  MIN_RIDE_MS: 300    // a rider can't hop off before this (avoids input jitter)
};

// Rubber band: the team whose best route is furthest behind gets help, scaled by the gap (0..1).
export const UNDERDOG = {
  DMG: 0.2,           // up to +20% damage
  RESPAWN: 0.4,       // up to -40% respawn time
  BONUS_BOT_AT: 0.4   // gap at which the trailing side gets +1 hero bot
};

export const MOVE = {
  SPEED_X: 168,       // px/s (heroes at speed 1.0)
  SPEED_Y: 104,
  JUMP_V: 520,        // initial jump velocity (px/s on z)
  GRAVITY: 1650,      // px/s^2 on z
  KNOCK_FRICTION: 6,  // knockback velocity decay per second (exponential)
  BLOCK_PUSH: 70      // defender slides back this fast (px/s) when a hit is blocked
};

// Basic attack frame data. Phases: windup -> active (hitbox live) -> recover. Times in ms (multiples of STEP_MS).
// reach/depth in px, knock in px/s, hitstun/blockstun in ms, guard = guard-meter damage, lunge = forward px/s burst.
export const ATTACKS = {
  light1: { windup: 100, active: 75, recover: 175, dmg: 6, reach: 84, depth: 30, knock: 80, hitstun: 300, blockstun: 150, guard: 12, lunge: 40 },
  light2: { windup: 100, active: 75, recover: 200, dmg: 7, reach: 86, depth: 30, knock: 90, hitstun: 350, blockstun: 150, guard: 12, lunge: 50 },
  light3: { windup: 175, active: 100, recover: 350, dmg: 12, reach: 94, depth: 34, knock: 330, hitstun: 400, blockstun: 150, guard: 22, lunge: 90, knockdown: true, heavy: true },
  jumpkick: { windup: 0, active: 9999, recover: 125, dmg: 10, reach: 80, depth: 34, knock: 280, hitstun: 400, blockstun: 150, guard: 16, lunge: 0, knockdown: true, heavy: true },
  // the wake-up shove of a perfect tech roll etc. would go here
  RUNNER_DMG: 0.6,    // runners hit this much softer...
  RUNNER_CHAIN: 2,    // ...and only chain two hits (no finisher)
  HIT_HEIGHT: 70,     // attacker and victim must be within this z distance
  BACK_REACH: 12,     // hitboxes extend this far behind the attacker
  MAX_TARGETS: 3      // one swing can hit this many fighters
};

export const COMBO = {
  LENGTH: 3,
  CANCEL_MS: 50,      // from this far into light 1/2 recovery the next input can cancel it
  WINDOW_MS: 420,     // after a light ends, the next light still continues the chain within this window
  // gang-up guard: inside one juggle the victim is force-knocked-down after this many hits or this much damage
  MAX_HITS: 5,
  MAX_DMG: 42,
  RESET_MS: 400,      // out of hitstun this long = combo over
  SCALE_FROM: 4,      // damage scaling starts at this hit number...
  SCALE_STEP: 0.15,   // ...losing this much per extra hit...
  SCALE_MIN: 0.5      // ...down to this floor
};

// Damage modifiers that reward timing and positioning.
export const DMG = {
  COUNTER: 1.3,       // victim was winding up / recovering / channeling
  COUNTER_STUN: 120,  // extra hitstun (ms) on a counter hit
  BACK: 1.15,         // hit from behind (and it can't be blocked)
  CHIP: 0.15,         // share of damage that gets through a block
  ARMOR: 0.5          // damage taken while armored (no flinch)
};

export const GUARD = {
  MAX: 100,
  REGEN: 30,          // per second...
  REGEN_DELAY: 1000,  // ...after this long without blocking a hit
  BREAK_STUN: 1000,   // ms stunned on guard break
  BREAK_RESET: 50,    // guard meter after a break
  MIN_MS: 125,        // a block lasts at least this long
  PARRY_MS: 150,      // block pressed this close before impact = parry
  PARRY_LOCKOUT: 350, // re-blocking sooner than this after releasing gives no parry (no mashing for parries)
  PARRY_STAGGER: 600, // attacker stunned this long when parried
  FRONT_SLACK: 8      // px behind the defender that still counts as "in front"
};

export const DODGE = {
  MS: 300,            // total duration
  IFRAMES: 200,       // invulnerable for this long from the start
  SPEED: 500,         // px/s (so about 150 px)
  SPEED_Y: 300,
  COOLDOWN: 1000,     // from dodge start until the next dodge
  TECH_MS: 175,       // press dodge within this time around landing from a knockdown to roll up at once
  TECH_GETUP: 250
};

export const FIGHTER = {
  HP: 100,
  KO_MS: 1500,        // lie on the ground
  RESPAWN_MS: 3200,   // then respawn after this (trailing side: shorter)
  INVULN_MS: 1200,    // spawn protection (ends early if you attack)
  DOWN_MS: 500,       // lying after a knockdown
  GETUP_MS: 300,
  WAKE_INVULN: 300,   // invulnerable for this long after getting up
  LAUNCH_VZ: 320,     // upward speed when knocked down
  RELEASE_INVULN: 250 // after being freed from a grab
};

export const METER = {
  MAX: 100,
  START: 40,          // on spawn
  PASSIVE: 4,         // per second (heroes)
  HIT: 8,             // landing a light
  HEAVY: 10,          // landing a finisher / jump kick
  BLOCKED: 2,         // your attack was blocked
  HURT: 5,            // taking a hit
  PARRY: 20,
  PROMOTE_START: 50   // a freshly promoted hero starts with this
};

// Grabs (command-grab specials). Per-special hold time and damage live in specials.js.
export const GRAB = {
  MASH_MS: 140,       // each mash (any button press) by the victim shortens the hold by this much...
  MASH_MAX: 0.5,      // ...up to this share of the hold
  HOLD_OFFSET: 34     // victim is held this far in front of the grabber
};

// Status-effect strengths (durations come from the special that applies them).
export const STATUS_FX = {
  SLOW: 0.6,
  HASTE: 1.3,
  FLAT_SPEED: 0.5,
  HORSE_SPEED: 1.45,
  DMG_UP: 1.2,
  DMG_DOWN: 0.6,
  SHIELD: 0.5,
  REGEN: 3,           // HP per second
  QUARANTINE_ALLY_HIT_MS: 400, // an ally hitting your quarantine box shortens it by this much
  QUARANTINE_MASH_MS: 180,
  // HEDGED (inside an enemy CAVEAT CLOUD, spec D11): everything takes longer. Slower feet (and a hedged bandwagon
  // rider's wagon), slower attack / special wind-ups and errand channels, and no new specials.
  HEDGED_SPEED: 0.6,
  HEDGED_WINDUP: 1.5, // wind-ups and errand channels take this much longer
  ZONE_LINGER: 300    // a zone's status stays this long after you step out
};

export const SIX_FEET = 150; // "six feet" in world px: wider than any basic attack's reach

// Client-side feel (render only; never affects the simulation).
export const FEEL = {
  HITSTOP_MS: 55,
  HITSTOP_HEAVY_MS: 100,
  SHAKE_MS: 110,
  SHAKE_AMT: 0.004,
  SHAKE_HEAVY_AMT: 0.009,
  FLASH_MS: 60,
  INTERP_DELAY_MS: 100,  // remote fighters render this far in the past for smooth interpolation
  CAMERA_LERP: 0.12
};

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// Errand prop slot i (0..SLOTS-1): x position and owning faction. Even slots are Fauci's, odd are Rogan's, so the
// layout is mirror-symmetric: each team has two props in its own half and two in the enemy half.
export const propSlot = (i) => ({
  x: Math.round(ERRANDS.SLOT_MARGIN + (i * (STAGE.WIDTH - 2 * ERRANDS.SLOT_MARGIN)) / (ERRANDS.SLOTS - 1)),
  faction: i % 2 === 0 ? 'fauci' : 'rogan',
  // which pickup buff this prop gives (0 heal, 1 meter, 2 haste, 3 damage); mirrored so both teams get the same
  // buff at the same distance from their own HQ
  kind: (i % 2 === 0 ? Math.floor(i / 2) : Math.floor((ERRANDS.SLOTS - 1 - i) / 2)) % 4
});

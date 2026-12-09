// Fighter types (simulation stats only) plus the small integer codes shared by server and client.
// Names, quips and looks live on the client (src/content/satire.js, src/art/chars/). Keys are the wire ids.
//
// Stat multipliers: hp on FIGHTER.HP, speed on MOVE.SPEED_*, reach/dmg on basic-attack reach/damage,
// atk on basic-attack durations (lower = faster hands), guard on GUARD.MAX, meter on special-meter gain.
// Every hero's special move is defined in specials.js under the same key.
const hero = (faction, o = {}) => ({ faction, role: 'hero', hp: 1, speed: 1, reach: 1, dmg: 1, atk: 1, guard: 1, meter: 1, ...o });
const runner = (faction, o = {}) => ({ faction, role: 'runner', hp: 0.6, speed: 1.25, reach: 0.9, dmg: 1, atk: 0.95, guard: 0.6, meter: 1, ...o });

export const TYPES = {
  // ---- Team Fauci heroes (weapon in brackets explains the stat line). Long weapons reach further but swing slower.
  fauci: hero('fauci', { hp: 0.95, reach: 1.08, atk: 1.08, meter: 0.55 }),     // [giant syringe] his special is an instant KO, so it charges slowly
  biden: hero('fauci', { speed: 0.92, reach: 0.97, dmg: 1.06 }),              // [ice-cream cone] slow walker, stubby reach
  gates: hero('fauci', { hp: 0.95, reach: 1.03, dmg: 0.97 }),                 // [mouse-cursor arrow]
  birx: hero('fauci', { reach: 1.05, atk: 1.04 }),                            // [scarf snap + chart pointer]
  newsom: hero('fauci', { speed: 1.02, guard: 1.15 }),                        // [serving tray + cloche] the cloche is a shield
  cuomo: hero('fauci', { hp: 1.08, speed: 0.95, dmg: 1.05 }),                 // [roll-up projector screen]
  nye: hero('fauci', { speed: 1.05, dmg: 1.05 }),                             // [flask + candle]
  trudeau: hero('fauci', { reach: 1.08, dmg: 0.93, atk: 1.04 }),              // [hockey stick]
  hank: hero('fauci', { hp: 0.95, speed: 1.08, reach: 1.05, dmg: 0.95, atk: 1.04 }), // [ring light on a tripod]
  walensky: hero('fauci', { reach: 1.07, dmg: 0.93, atk: 1.06 }),             // [measuring-tape whip + clipboard]
  // ---- Team Rogan heroes
  rogan: hero('rogan', { hp: 0.98, reach: 0.96, dmg: 1.05, atk: 0.95 }),      // [fists and shins] short, fast, hits hard
  trump: hero('rogan', { hp: 1.08, speed: 0.92, reach: 1.06, atk: 1.08 }),    // [golf driver]
  rfk: hero('rogan', { hp: 1.05, speed: 1.02, reach: 0.97, dmg: 1.05 }),      // [doorstop hardcover]
  rodgers: hero('rogan', { hp: 0.95, speed: 1.08 }),                          // [football]
  musk: hero('rogan', { atk: 0.92 }),                                         // [phone] quick little jabs
  jones: hero('rogan', { hp: 1.08, speed: 0.95, dmg: 1.05 }),                 // [megaphone]
  rand: hero('rogan', { speed: 1.02 }),                                       // [rolled transcript]
  desantis: hero('rogan', { reach: 1.06, dmg: 0.94, atk: 1.06, meter: 0.85 }), // [folded beach umbrella] his sun zone is a team buff: it charges slower
  bret: hero('rogan', { hp: 0.95, reach: 1.07, dmg: 0.93, atk: 1.07 }),       // [hobby horse as a staff]
  malone: hero('rogan', { hp: 0.95, speed: 0.95, reach: 1.05, dmg: 0.95, atk: 1.05 }), // [pocket watch on a chain]
  // ---- Runners (rank and file): fast, fragile, short combo, no special. Errands 2.5x faster; only they ride.
  f_checker: runner('fauci'),
  f_enforcer: runner('fauci'),
  f_reviewer: runner('fauci'),
  f_dashboard: runner('fauci'),
  r_substack: runner('rogan'),
  r_carnivore: runner('rogan'),
  r_plunger: runner('rogan'),
  r_promo: runner('rogan')
};

const of = (faction, role) => Object.keys(TYPES).filter((k) => TYPES[k].faction === faction && TYPES[k].role === role);
export const HEROES = { fauci: of('fauci', 'hero'), rogan: of('rogan', 'hero') };
export const RUNNERS = { fauci: of('fauci', 'runner'), rogan: of('rogan', 'runner') };
// The face of each team (HUD icons, title screen, default pick).
export const LEAD = { fauci: 'fauci', rogan: 'rogan' };

// Fighter state codes, packed into snapshots as small ints.
export const ST = {
  IDLE: 0, WALK: 1, WINDUP: 2, STRIKE: 3, RECOVER: 4, HURT: 5, KO: 6, DEAD: 7,
  BLOCK: 8, DODGE: 9, STUN: 10, HOLD: 11, HELD: 12, DOWN: 13, GETUP: 14, USE: 15, RIDE: 16
};
// Attack kind codes.
export const AK = { NONE: 0, LIGHT1: 1, LIGHT2: 2, LIGHT3: 3, SPECIAL: 4, JUMPKICK: 5 };
// Held-button bits in INPUT.b
export const BTN = { BLOCK: 1 };
// Hit-event flag bits (HIT.f)
export const HF = { HEAVY: 1, COUNTER: 2, BACK: 4, BLOCKED: 8, PARRY: 16, GUARD_BREAK: 32, SPECIAL: 64, GRAB: 128, PROJECTILE: 256, KO: 512 };
// Snapshot row flag bits
export const RF = { INVULN: 1, ARMOR: 2, BLOCKSTUN: 4, LANDED: 8 };
// Timed status effects. Order = bit position in the snapshot status mask. APPEND ONLY (wire indexes must stay stable).
// 'hedged' = inside an enemy CAVEAT CLOUD (hank); 'certain' = mid EXPRESS CERTAINTY charge (rodgers), see spec D11.
export const STATUSES = ['slow', 'haste', 'dmgUp', 'dmgDown', 'shield', 'silence', 'hijack', 'horse', 'quarantine', 'flat', 'regen', 'armor', 'meterFreeze', 'gof', 'hedged', 'certain'];
export const SB = Object.fromEntries(STATUSES.map((s, i) => [s, 1 << i]));
// Projectile and zone visual kinds (index = wire code). APPEND ONLY.
export const PROJ_KINDS = ['chip'];
export const ZONE_KINDS = ['mark', 'sixfeet', 'buff', 'cloud', 'housemark', 'skymark', 'freezemark', 'caveat'];

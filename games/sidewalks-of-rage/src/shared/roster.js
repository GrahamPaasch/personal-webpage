// Fighter types (simulation stats only). Names, quips and looks live on the client
// (src/content/satire.js, src/art/characters.js). Keys are shared between server and client.
// hp/speed/reach/dmg are multipliers on FIGHTER.HP, MOVE.SPEED_*, ATTACKS.*.reach and .dmg.
export const TYPES = {
  // leads (what humans play)
  fauci: { faction: 'fauci', lead: true, hp: 1.0, speed: 1.0, reach: 1.0, dmg: 1.0 },
  rogan: { faction: 'rogan', lead: true, hp: 1.1, speed: 0.95, reach: 0.95, dmg: 1.05 },
  // fauci-side bots
  f1: { faction: 'fauci', hp: 0.8, speed: 1.05, reach: 1.0, dmg: 0.85 },
  f2: { faction: 'fauci', hp: 0.9, speed: 0.95, reach: 1.15, dmg: 0.85 },
  f3: { faction: 'fauci', hp: 1.0, speed: 0.9, reach: 1.0, dmg: 0.95 },
  f4: { faction: 'fauci', hp: 0.75, speed: 1.15, reach: 0.9, dmg: 0.8 },
  // rogan-side bots
  r1: { faction: 'rogan', hp: 0.8, speed: 1.05, reach: 1.12, dmg: 0.82 },
  r2: { faction: 'rogan', hp: 1.0, speed: 0.85, reach: 1.0, dmg: 1.0 },
  r3: { faction: 'rogan', hp: 0.9, speed: 1.0, reach: 0.95, dmg: 0.95 },
  r4: { faction: 'rogan', hp: 0.9, speed: 1.0, reach: 1.0, dmg: 0.9 }
};

export const LEAD = { fauci: 'fauci', rogan: 'rogan' };
export const BOT_TYPES = { fauci: ['f1', 'f2', 'f3', 'f4'], rogan: ['r1', 'r2', 'r3', 'r4'] };

// Fighter state codes, packed into snapshots as small ints.
export const ST = { IDLE: 0, WALK: 1, WINDUP: 2, STRIKE: 3, RECOVER: 4, HURT: 5, KO: 6, DEAD: 7 };
// Attack kind codes.
export const AK = { NONE: 0, LIGHT1: 1, LIGHT2: 2, LIGHT3: 3, SPECIAL: 4, JUMPKICK: 5 };

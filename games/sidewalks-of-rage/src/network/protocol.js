// Canonical network protocol: the single source of truth (Constitution I).
// The server (server/index.js), the browser client and the headless tests all import this file.
// Contract: specs/007-v3-curve-heroes-skill/contract.md
//
// Direction key: C→S client to server, S→C server to client. Envelope: {"type": T, "payload": {...}}.
export const PROTOCOL_VERSION = 3;

export const MESSAGE_TYPES = {
  HELLO: 'HELLO',                       // C→S {v}  first message after connecting; v = PROTOCOL_VERSION
  WELCOME: 'WELCOME',                   // S→C {v, world}  static world facts (sim.worldInfo()); the stream starts after this
  PLAYER_JOIN: 'PLAYER_JOIN',           // C→S {name?, pick?, go?}  become a fighter. pick = {fauci?: type, rogan?: type} wish per faction;
                                        //     without go the fighter waits off-field (up to SIM.PICK_MS) for a PICK
  PLAYER_ID: 'PLAYER_ID',               // S→C {id, faction, type, name}
  FACTION_ASSIGNED: 'FACTION_ASSIGNED', // S→C {faction}  server picks: fewer humans, tie → the trailing side
  PICK: 'PICK',                         // C→S {type, go?}  fighter for your next spawn; go = done choosing, send me in now
  PLAYER_LEAVE: 'PLAYER_LEAVE',         // C→S {}  go back to spectating
  INPUT: 'INPUT',                       // C→S {mx, my, b}  analog intent in -1..1; b = held-button bits (roster.js BTN: 1 = block)
  ACTION: 'ACTION',                     // C→S {a: 'light'|'special'|'jump'|'dodge'}  button press
  SNAPSHOT: 'SNAPSHOT',                 // S→C {t, c, k, e, w, f, p, z, o, pz}  see sim.snapshot(); f = packed fighter rows (sim.packFighter)
  ROSTER: 'ROSTER',                     // S→C {fighters: [{id, faction, type, name, human}]}
  HIT: 'HIT',                           // S→C {a, v, d, x, y, f}  attacker id, victim id, damage, position, flag bits (roster.js HF)
  KO: 'KO',                             // S→C {a, v, x, y, how}
  EVENT: 'EVENT',                       // S→C {k, ...}  one-shot happenings for sound and effects; k is one of EVENT_KINDS
  ROUND_STATE: 'ROUND_STATE',           // S→C {curve, errands, wagonX, fauciPlayers, roganPlayers, fauciBots, roganBots, routeWins}
  ROUND_END: 'ROUND_END',               // S→C {winner, route: 'curve'|'errands'|'wagon', ms}
  GLOBAL_SCORE: 'GLOBAL_SCORE',         // S→C {fauci, rogan, season}
  ERROR: 'ERROR'                        // S→C {reason}  'full' | 'version' | free text shown to the player
};

// EVENT.k values and their extra fields.
export const EVENT_KINDS = [
  'special',   // {id}            a special's wind-up began
  'dodge',     // {id}
  'dodged',    // {id}            an attack passed through this fighter's dodge
  'jump',      // {id}
  'tech',      // {id}            tech roll out of a knockdown
  'grab',      // {id, v}         a command grab connected
  'release',   // {id, v}         a hold was broken
  'throw',     // {id, v}         a hold ended with its finisher
  'counter',   // {id, v}         a counter stance caught v's attack
  'slam',      // {id, x, y, r}   a leap special landed
  'boom',      // {z, zk, x, y, r, n} a ground marker went off (zk = zone kind index, roster.js ZONE_KINDS), n victims
  'status',    // {id, s, ms}     a status effect was applied (s = name from roster.js STATUSES)
  'boxhit',    // {id}            an ally hit a quarantined fighter's box
  'use',       // {id, p}         started an errand at prop p
  'errand',    // {id, p, n, fac} finished an errand; n = that team's count
  'mount',     // {id, fac}       hopped on the bandwagon
  'dismount',  // {id, hit}       left the bandwagon (hit = 1 if knocked off)
  'promote',   // {id, t}         a runner was promoted into hero type t
  'spawn',     // {id}            respawned
  'debunk',    // {id, z, x, y}   a Rodgers EXPRESS CERTAINTY charge blew away caveat cloud z ("NUANCE: DEBUNKED", spec D11)
  'stumble'    // {id}            an EXPRESS CERTAINTY charge whiffed (or was dodged): a long stumble, a punish window
];

export const encode = (type, payload = {}) => JSON.stringify({ type, payload });

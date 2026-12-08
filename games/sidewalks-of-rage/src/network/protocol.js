// Canonical network protocol: the single source of truth (Constitution I).
// The server (server/index.js), the browser client and the headless tests all import this file.
// Contract: specs/006-v2-pvp-art-satire/contract.md
//
// Direction key: C→S client to server, S→C server to client.
export const MESSAGE_TYPES = {
  PLAYER_JOIN: 'PLAYER_JOIN',           // C→S {name?}  become a fighter (otherwise you only spectate)
  PLAYER_ID: 'PLAYER_ID',               // S→C {id, faction, type, name}
  FACTION_ASSIGNED: 'FACTION_ASSIGNED', // S→C {faction}  server picks: fewer humans, tie → losing side
  PLAYER_LEAVE: 'PLAYER_LEAVE',         // C→S {}  go back to spectating
  INPUT: 'INPUT',                       // C→S {mx, my}  analog intent, each in -1..1
  ACTION: 'ACTION',                     // C→S {a: 'light'|'special'|'jump'}  button press
  SNAPSHOT: 'SNAPSHOT',                 // S→C {t, line, f: [packed fighter rows, see sim.packFighter]}
  ROSTER: 'ROSTER',                     // S→C {fighters: [{id, faction, type, name, human}]}
  HIT: 'HIT',                           // S→C {a, v, dmg, x, y, heavy}  a=attacker id, v=victim id
  KO: 'KO',                             // S→C {a, v, x, y}
  ROUND_STATE: 'ROUND_STATE',           // S→C {battleLine, fauciPlayers, roganPlayers, fauciBots, roganBots}
  ROUND_END: 'ROUND_END',               // S→C {winner}
  GLOBAL_SCORE: 'GLOBAL_SCORE',         // S→C {fauci, rogan}
  ERROR: 'ERROR'                        // S→C {reason}
};

export const encode = (type, payload = {}) => JSON.stringify({ type, payload });

# Network contract (v2)

Canonical catalog: `src/network/protocol.js` (`MESSAGE_TYPES`). Envelope: `{"type": T, "payload": {...}}` JSON.

| Type | Dir | Payload | Notes |
|---|---|---|---|
| PLAYER_JOIN | C→S | `{name?}` | become a fighter; without it you only spectate (snapshots still stream) |
| PLAYER_ID | S→C | `{id, faction, type, name}` | your fighter id (small int) |
| FACTION_ASSIGNED | S→C | `{faction}` | fewer humans first; on a tie, the losing side |
| PLAYER_LEAVE | C→S | `{}` | back to spectating; a bot takes the slot |
| INPUT | C→S | `{mx, my}` | analog intent in -1..1, sent on change + ≥4 Hz |
| ACTION | C→S | `{a}` | `light` / `special` / `jump` button press |
| SNAPSHOT | S→C | `{t, line, f:[[id,x,y,z,facing,state,atk,stateT,hpPct,invuln]...]}` | 20 Hz, every fighter |
| ROSTER | S→C | `{fighters:[{id,faction,type,name,human}]}` | on join/leave/bot rebalance |
| HIT | S→C | `{a, v, dmg, x, y, heavy}` | attacker/victim ids |
| KO | S→C | `{a, v, x, y}` | |
| ROUND_STATE | S→C | `{battleLine, fauciPlayers, roganPlayers, fauciBots, roganBots}` | 1 Hz + on change |
| ROUND_END | S→C | `{winner}` | line hit 0 or 100; line resets to 50 |
| GLOBAL_SCORE | S→C | `{fauci, rogan}` | rounds won, persisted |
| ERROR | S→C | `{reason}` | e.g. `full` |

State codes / attack codes: `src/shared/roster.js` (`ST`, `AK`). Authority: the server owns every value above;
clients never report hits or kills (the v1 `PLAYER_KILL` is gone).

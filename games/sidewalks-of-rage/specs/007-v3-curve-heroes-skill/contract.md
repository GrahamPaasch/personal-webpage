# Network contract (v3)

Canonical catalog: `src/network/protocol.js` (`MESSAGE_TYPES`, `EVENT_KINDS`, `PROTOCOL_VERSION = 3`).
Envelope: `{"type": T, "payload": {...}}` JSON over WebSocket. The server simulates in fixed 25 ms steps and sends a
snapshot every second step (20 Hz).

| Type | Dir | Payload | Notes |
|---|---|---|---|
| HELLO | C→S | `{v}` | first message. Wrong `v` → `ERROR {reason:'version'}`. No HELLO within 2.5 s (an old cached build) → `ERROR` with a "refresh the page" text; nothing else is streamed to that socket |
| WELCOME | S→C | `{v, world}` | `world = {width, base:{fauci,rogan}, goal, props:[{id,faction,kind,x,y}], slots}`; then ROSTER, ROUND_STATE, GLOBAL_SCORE and the snapshot stream |
| PLAYER_JOIN | C→S | `{name?, pick?, go?}` | become a fighter. `pick = {fauci?, rogan?}`: wished type per faction. Without `go` the fighter waits off-field for a PICK (character select, up to `SIM.PICK_MS`); `go: 1` spawns at once |
| PLAYER_ID | S→C | `{id, faction, type, name}` | your fighter |
| FACTION_ASSIGNED | S→C | `{faction}` | fewer humans first; on a tie, the trailing side |
| PICK | C→S | `{type, go?}` | type for your next spawn (any hero or runner of your faction). While choosing before the first spawn it applies at once and `go: 1` sends you in |
| PLAYER_LEAVE | C→S | `{}` | back to spectating; a bot takes the slot |
| INPUT | C→S | `{mx, my, b}` | analog intent in -1..1; `b` = held buttons (`BTN.BLOCK = 1`). Sent on change and at least every 250 ms |
| ACTION | C→S | `{a}` | `light` / `special` / `jump` / `dodge` press (buffered `SIM.INPUT_BUFFER_MS`) |
| SNAPSHOT | S→C | `{t, c, k, e, w, f, p, z, o, pz}` | see below |
| ROSTER | S→C | `{fighters:[{id,faction,type,name,human}]}` | on join / leave / bot rebalance / type change |
| HIT | S→C | `{a, v, d, x, y, f}` | attacker id (0 = none), victim id, damage, victim position, flag bits `HF` |
| KO | S→C | `{a, v, x, y, how}` | `how`: `hit` / `special` / `booster` / `doom` |
| EVENT | S→C | `{k, ...}` | one-shot happenings for sound and effects, `k` in `EVENT_KINDS` |
| ROUND_STATE | S→C | `{curve, errands, wagonX, fauciPlayers, roganPlayers, fauciBots, roganBots, routeWins}` | 1 Hz and on roster change |
| ROUND_END | S→C | `{winner, route, ms}` | `route`: `curve` / `errands` / `wagon`. Everything resets; the street pauses for the intermission |
| GLOBAL_SCORE | S→C | `{fauci, rogan, season}` | rounds won this season, persisted |
| ERROR | S→C | `{reason}` | `full`, `version`, or free text |

## SNAPSHOT
- `t` sim time (ms) · `c` the curve 0..100 (0 = flattened = Fauci's goal, 100 = spiked = Rogan's) · `k` stakes multiplier
- `e` `[fauciErrands, roganErrands]` · `w` `[wagonX, riderId | 0, locked 0/1]` · `pz` 1 during the intermission
- `f` fighter rows `[id, x, y, z, facing, state, atk, stateT, hpPct, flags, meter, guardPct, statusMask, aux, stacks]`
  - `state` `ST`, `atk` `AK`, `flags` `RF` bits, `statusMask` bit i = `STATUSES[i]`
  - `aux`: USE → channel progress 0..100; HOLD → victim id; HELD → grabber id; KO/DEAD → respawn countdown in 0.1 s
  - `stacks`: GAIN OF FUNCTION stacks, or hits soaked during an armored wind-up
- `p` projectiles `[id, kindIndex, x, y, z, dir]` (`PROJ_KINDS`)
- `z` zones `[id, kindIndex, x, y, r, msLeft, armMs, hurtsFauci 0/1]` (`ZONE_KINDS`; `armMs > 0` = a marker that has not gone off yet)
- `o` one entry per errand prop (index = prop id): `0` ready, `-1` in use, otherwise tenths of a second until restocked

Authority: the server owns every value above. Clients send intent only and never report hits, errands or kills.

# Sidewalks of Rage

A live, browser-based **PvP pixel brawler** that roasts the science-vs-skeptic culture war. Team FAUCI
(DOC FAUXCI and his fact-checkers, 6-ft enforcers, Reviewer 2 and Dashboard Guy) fights Team ROGAN
(JOE BROGAN and his Substack docs, Carnivore Carl, the Cold Plunger and Promo Code Bro) on one long
dusk street. Every landed hit shoves the shared **battle line** ("THE DISCOURSE"), and KOs shove it harder.
When it reaches either end, that side wins the round and the line resets. **The war never stops.** The server
runs bots on both sides 24/7, and humans who join take a bot's slot. You're drafted to whichever side has
fewer humans. Served at [grahampaasch.com/sidewalks-of-rage](https://www.grahampaasch.com/sidewalks-of-rage).

## Tech Stack

- **[Phaser 3](https://phaser.io/)**: renderer (960×540 `FIT`, `pixelArt`, art drawn at 3x)
- **[ws](https://github.com/websockets/ws)**: Node WebSocket server running the authoritative simulation
- **[Vite](https://vitejs.dev/)**: dev server + production bundler
- All art is **procedural pixel art drawn in code** (`src/art/`). No image files. Sound is synthesized WebAudio.

## Quick Start

```bash
npm install
npm run server   # authoritative WS server on :8080 (PORT overridable); the bot war starts immediately
npm run dev      # Vite client
```

If the client can't reach a server, it runs the same simulation locally (offline vs bots).
`?ws=ws://host:port` on the page URL points the client at any server.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move (2.5D) | WASD / arrows | analog D-pad |
| Attack (3-hit combo) | Space / J / Z | HIT |
| Special (character move, 2.4 s cooldown) | K / X | SPECIAL |
| Jump (attack in the air = jump kick) | Shift / L / C | JUMP |
| Join | Enter / Space / click | tap |
| Mute | M | n/a |

## npm Scripts

| Script | What it does |
|--------|--------------|
| `npm run server` | WS game server (`PORT`, `STATE_FILE`; `SOR_TEAM_SIZE` test knob) |
| `npm run build` | Production build → `../../public/sidewalks-of-rage/` |
| `npm run check:protocol` | Guard: one canonical protocol catalog, no inline wire-type strings |
| `npm run smoke` | 2 clients join and see each other + bots (`SMOKE_URL=wss://…` runs it against live) |
| `npm run test:pvp` | 2 humans on opposite factions; a human hit lands and moves the line; bots alone keep it moving |
| `npm run test:persistence` | Score + line survive a restart; a corrupt state file still boots |
| `npm run test:stats` | `/health` + `/stats` |
| `npm run check` | All of the above + build (pre-merge gate) |

## Project Structure

```
src/
├── main.js                # Phaser config
├── scenes/GameScene.js    # title-over-live-war, rendering, interpolation, hit feel, HUD
├── shared/                # sim.js (the whole battle), tuning.js (all tunables), roster.js
├── art/                   # pixel.js toolkit, characters.js (posed fighters), stage.js (street)
├── content/satire.js      # every joke, name, billboard and quip
├── network/               # protocol.js (canonical), Client.js
└── ui/                    # Input.js (keyboard + touch), sfx.js
server/index.js            # runs sim.js at 20 Hz, broadcasts snapshots, /stats + /health
scripts/                   # headless tests
specs/                     # Spec Kit specs (v2 = specs/006-v2-pvp-art-satire)
```

## Network Protocol

`MESSAGE_TYPES` is defined **once** in [`src/network/protocol.js`](src/network/protocol.js). The contract is
[`specs/006-v2-pvp-art-satire/contract.md`](specs/006-v2-pvp-art-satire/contract.md). Clients send only intent
(`INPUT`, `ACTION`, `PLAYER_JOIN`). The server decides every hit, KO, line push and round.

## Hosting

- Client: static build in `public/sidewalks-of-rage/`, shipped by the site's Vercel deploy on push to `main`.
- Server: the owner's always-on box (5.2), systemd unit `sidewalks-of-rage.service` (port 8095), nginx + Let's Encrypt
  at `wss://sor.grahampaasch.com`. Update it with: rsync `server/`, `src/network/`, `src/shared/` to
  `5.2:~/sidewalks-of-rage-server/`, then `sudo systemctl restart sidewalks-of-rage`. `fly.toml`/`Dockerfile` remain
  a ready alternative (spec 005) but were never deployed.

## Spec-Driven Development (GitHub Spec Kit)

This project uses [GitHub Spec Kit](https://github.com/github/spec-kit) for spec-driven
development. The `/speckit-*` skills register only when Claude Code is launched from **this
directory**. Workflow:

```
/speckit-specify → /speckit-clarify → /speckit-plan → /speckit-tasks → /speckit-analyze → /speckit-implement
```

Feature specs live under `specs/<feature>/`. The project **constitution** (governing
principles: single-source protocol, server-authoritative multiplayer, centralized game-feel
constants, keyboard/touch parity, deterministic build) is at
[`.specify/memory/constitution.md`](.specify/memory/constitution.md).

## Build & Deploy

`npm run build` emits to `../../public/sidewalks-of-rage/` (a generated artifact — do not
hand-edit) under base path `/sidewalks-of-rage/`. Phaser is split into its own vendor chunk for
long-term caching. The site deploys from `main` per the repo's `SOURCE_OF_TRUTH.md`.

## CI

[`.github/workflows/sidewalks-of-rage-ci.yml`](../../.github/workflows/sidewalks-of-rage-ci.yml)
runs the protocol guard, build, smoke test, and both headless tests on every push/PR that
touches this subproject.

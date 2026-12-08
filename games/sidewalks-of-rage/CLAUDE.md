<!-- SPECKIT START -->
# Sidewalks of Rage — Agent Context

Real-time, browser-based, multiplayer 2.5D beat-'em-up brawler.

- **Stack**: Phaser 3 (client, `src/`) + Node `ws` WebSocket server (`server/`), built with Vite.
- **Constitution**: `.specify/memory/constitution.md` (v1.0.0). Key MUSTs — single-source
  network protocol (I), server-authoritative multiplayer (II), centralized game-feel
  constants (III), keyboard/touch input parity (IV), deterministic Vite build / YAGNI (V).
- **Active feature**: `specs/006-v2-pvp-art-satire/` (v2: server-simulated PvP tug of war, 24/7 bots,
  procedural pixel art, Fable-written satire). Spec + protocol contract + art direction live there.
- **Architecture**: `src/shared/sim.js` is the whole battle (pure JS). The server runs it at 20 Hz;
  the browser runs the same file only as an offline fallback. Tunables: `src/shared/tuning.js`.
- **Live**: client on Vercel (`/sidewalks-of-rage`), WS server on 5.2 (`sidewalks-of-rage.service`,
  :8095 behind nginx at `wss://sor.grahampaasch.com`). Fly config is kept but was never deployed.
<!-- SPECKIT END -->

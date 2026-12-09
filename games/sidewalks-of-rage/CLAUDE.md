<!-- SPECKIT START -->
# Sidewalks of Rage — Agent Context

Real-time, browser-based, multiplayer 2.5D beat-'em-up brawler.

- **Stack**: Phaser 3 (client, `src/`) + Node `ws` WebSocket server (`server/`), built with Vite.
- **Constitution**: `.specify/memory/constitution.md` (v1.0.0). Key MUSTs — single-source
  network protocol (I), server-authoritative multiplayer (II), centralized game-feel
  constants (III), keyboard/touch input parity (IV), deterministic Vite build / YAGNI (V).
- **Active feature**: `specs/007-v3-curve-heroes-skill/` (v3: the epidemic CURVE HUD, three ways to win (curve /
  errands / bandwagon), 20 caricature heroes + 8 runners with specials, skill combat (block, parry, dodge, grabs,
  counters), new art, sound and stage). Spec, roster, protocol contract, client contracts, character kit live there.
- **Architecture**: `src/shared/sim.js` is the whole battle (pure JS, fixed 25 ms steps, Node 18 compatible). The
  server runs it and streams 20 Hz snapshots; the browser runs the same file only as an offline fallback and the
  balance sim (`npm run test:balance`) runs it headless. Tunables: `src/shared/{tuning,specials,roster}.js`.
- **Live**: client on Vercel (`/sidewalks-of-rage`), WS server on 5.2 (`sidewalks-of-rage.service`,
  :8095 behind nginx at `wss://sor.grahampaasch.com`). Fly config is kept but was never deployed.
<!-- SPECKIT END -->

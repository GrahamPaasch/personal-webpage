# Feature Specification: v2 — real PvP tug of war, always-on bot war, new art, sharper satire

**Feature Branch**: `006-v2-pvp-art-satire` (ships on `main`) · **Created**: 2026-12-07 · **Status**: Shipping tonight

## Owner asks (Graham, condensed)
1. **Start over on everything the player sees.** New stage art, characters and UI, built from scratch.
   Not a mirrored skyline on the street (that only makes sense if the street is wet). Keep the hosting and infra.
2. **Pixel art + attack animations.** Fauci must visibly attack WITH the syringe. Every attack gets a
   real wind-up, strike and recovery. Add a Rogan player variant.
3. **Humor.** Sharper satire of the science-vs-skeptic culture war that roasts both sides. Punch at the discourse
   (billboards, enemy types, quips, move names). No slurs, no sexual content, no incitement. Public figures only.
4. **Multiplayer = PvP.** Human players on both factions fight EACH OTHER. Hits and KOs push one shared battle line.
5. **Always-on war.** The server runs bot soldiers on BOTH sides 24/7. With nobody playing, the line still
   moves. Humans take bot slots. A new human goes to the faction with fewer humans (on a tie: the losing side).
6. **VISION Phase 1.** A long side-scrolling stage with a following camera, parallax, a pinned HUD and a hit-feel pass.
7. **Live tonight** at https://www.grahampaasch.com/sidewalks-of-rage

## Design (as built)
- **Server-authoritative simulation** (`server/index.js`, 20 Hz). The server owns every fighter (humans + bots):
  position, HP, attacks, hit resolution, KOs, respawns, the battle line, rounds and score. Clients send only
  `INPUT` (move vector, attack / special / jump presses). The server broadcasts `SNAPSHOT` plus events (`HIT`, `KO`,
  `ROUND_END`). Old client-reported `PLAYER_KILL` is gone, so kill-spoofing goes with it.
- **Battle line** 0..100 (fauci pushes it up/right, rogan pushes it down/left). Each landed hit moves it a little
  and each KO moves it a lot. At 0 or 100 the round ends, the winner's global score goes up, and the line resets to 50. The line is also the
  front in world space: spawns, bot targets and the camera framing all key off it.
- **Bots**: each side is topped up to `TEAM_SIZE` fighters. Each human replaces one bot on their side. The losing side gets
  rubber-band help: +1 bot, a damage bonus and faster respawns.
- **Art**: all characters and the stage are drawn procedurally in code as pixel art (`src/art/`), with posed frames
  (idle, walk, wind-up, strike, recovery, hurt, KO). No external sprites, and nothing copied from any existing game.
- **Satire**: content in `src/content/satire.js` (written with a Fable creative pass).
- **Hosting**: the old Fly app was never actually deployed. The WS server now runs on the owner's always-on box (5.2)
  behind nginx + Let's Encrypt at `wss://sor.grahampaasch.com` (systemd unit). Vercel still serves the static client.

## Acceptance checks
- A1 `npm run check:protocol` passes. The server and the tests import the one canonical `MESSAGE_TYPES`.
- A2 `npm run smoke`: 2 clients join and each sees the other in snapshots.
- A3 `npm run test:pvp`: 2 humans land on opposite factions; a human's hit on the other human is resolved server-side and moves the
  line in the attacker's direction; with 0 humans connected, bots alone move the line within 20 s.
- A4 `npm run test:persistence`: global score and the line survive a restart.
- A5 Keyboard and touch parity: move / attack / special / jump on both paths.
- A6 Live: the page loads, 2 headless clients against the live server see each other plus bots, and a screenshot is saved.

## Out of scope
Zones/shards, interest management, thousands-scale netcode (VISION Phase 3), ads/monetization (Phase 4), accounts.

# Feature Specification: v3 — the curve, three ways to win, 20 heroes, skill-based combat, new art and sound

**Feature Branch**: `007-v3-curve-heroes-skill` (ships on `main`) · **Created**: 2026-12-08 · **Status**: In progress

## Owner feedback (Graham, playtest Tue 12/8 12:22-12:39, condensed)
1. **Facing bug.** Characters walk fine to the right but do a "front flip" when walking left. Mirror, never rotate.
2. **Balance.** Team Fauci wins at nearly double the rate. Rebalance and prove ~50/50 with many simulated bot matches.
3. **Sprites and roster.** Sprites can be much better. At least 10 goofy, recognizable public-figure caricatures per side
   (named: Bret Weinstein, Deborah Birx, Trump, RFK Jr., Hank Green). Both sides roasted. Funny, not hateful.
4. **Skill, not mashing.** Spacing, timing, block/dodge, combos, punishable whiffs, counterplay. Every character gets a
   fun special move (his examples: Rogan's spinning back kick, mask suffocation, a vaccination that causes myocarditis
   as a rare/telegraphed/counterable instant kill, force-feeding ivermectin/hydroxychloroquine, quarantine, a
   six-feet-apart social-distancing move, Birx strangling with her scarf).
5. **Sound and music** that evoke what was viral in 2020-21, with original soundalike-in-spirit pieces only.
6. **The curve.** Replace the tug-of-war bar with a live epidemic CURVE: tall = Rogan winning, flattened = Fauci winning.
   Hits and KOs move it (no territory). Remove the "VS" post from the playfield. Add exponential-growth jokes.
7. **More like Killer Queen** (mechanics inspiration only, nothing copied): several distinct ways to win, side
   objectives at street props with a short interruptible channel, and a weak runner / strong fighter role split.
8. **A stunning background**: detailed, layered, lit, animated, alive.
9. Hit effects (white-blob flash, floating numbers) looked crude: redo them.

## Root causes found
- **Front flip**: `buildSheet()` mirrored the whole sprite sheet to make the left-facing texture, which reverses the frame
  order. Walking left played KO / hurt frames. Fix: one right-facing sheet per character, mirrored at draw time (`flipX`).
- **Fauci bias**: not update order. The Fauci bot stat lines were simply stronger (yardstick reach 1.15) and a bot kept its
  type forever, so a lucky mix persisted. Measured on the v2 sim: 61.7% Fauci as shipped (53.8-74.8% by seed), 50.5% with
  flat stats, 29.6% with the stat lines swapped. Live: 509-202.

## Design

### D1. One round, three ways to win
A round ends the moment either team completes any route. Then everything resets and the war goes on (24/7, bots fill).

| Route | Verb | State | Team Fauci wins when | Team Rogan wins when |
|---|---|---|---|---|
| **THE CURVE** | fight | `curve` 0..100, starts at 50 | it is flattened to 0 | it spikes to 100 |
| **ERRANDS** | gather | `errands.fauci`, `errands.rogan`, goal `ERRANDS.GOAL` | its count reaches the goal | its count reaches the goal |
| **THE BANDWAGON** | race | `wagon.x` on the street, starts mid-street | a Fauci runner rides it to the Studio (right end) | a Rogan runner rides it to the Institute (left end) |

- **The curve** is moved only by combat: each landed hit a little, specials more, KOs a lot. Fauci hits lower it, Rogan
  hits raise it. There is no territory and no front line.
- **Errands** are done at team-owned street props on the sidewalk (vax tent, test kiosk; podcast booth, grill...).
  Stand still at your team's prop to channel; any hit interrupts. A finished errand scores 1 for the team, gives the
  doer a small pickup buff (heal / special meter / speed / damage) and puts that prop on cooldown.
- **The bandwagon** is a literal band wagon. Only RUNNERS can ride it. While a runner rides, it rolls toward the enemy
  HQ and its brass band plays that team's tune. Only a HEAVY hit (a chain finisher, a jump kick or a special) knocks the rider off (D9). Nearby allied heroes make it roll faster.
- **Underdog help** (rubber band): the team whose best route is furthest behind gets up to +25% damage, faster respawns
  and +1 bot.

### D2. Two roles
- **HEROES**: the 20 caricatures (10 per side). Full combat kit and a unique special. Slow at errands. Cannot ride.
- **RUNNERS**: the rank and file (v2's archetypes: Fact Checker, 6-Ft Enforcer, Reviewer 2, Dashboard Guy; Paywall Doc,
  Carnivore Carl, Cold Plunger, Promo Code Bro). Fast, fragile, short combo, no special. Errands 2.5x faster. Only they
  ride the bandwagon. Three errands fill a runner's meter; SPECIAL then **promotes** them into a hero on the spot.
- Each side fields `SIM.HEROES` hero slots and `SIM.RUNNERS` runner slots, bots filling whatever humans don't. A human
  picks any hero or runner of their faction at join and again on every respawn. Bot heroes re-roll a different hero on
  each respawn, so the whole cast rotates through and no lucky mix can persist.

### D3. Combat (all numbers in `src/shared/tuning.js`; fixed 25 ms simulation step, 20 Hz snapshots)
- **Attack**: 3-hit light chain. Hits 1-2 are quick and can be cancelled into the special or a dodge. Hit 3 knocks down
  but is punishable when blocked or whiffed. Jump + attack = jump kick.
- **Block** (hold): frontal only. Chip damage, no hitstun, drains a guard meter; an empty guard meter is a GUARD BREAK
  (stunned). Pressing block just before impact is a **PARRY**: no damage and the attacker is staggered.
- **Dodge**: a short dash with invulnerable frames up front and a vulnerable tail, on a cooldown. Dodging through an
  enemy puts you behind them.
- **Grabs** (some specials) cannot be blocked. They lose to dodges, spacing and any hit during their wind-up. A held
  victim mashes to escape sooner; hitting the grabber frees the victim.
- **Counter hit**: hitting someone during their wind-up or recovery deals bonus damage and stun. **Back hits** deal bonus
  damage and cannot be blocked. So whiffs get punished and flanking matters.
- **Knockdown**: heavy hits put the victim on the floor (safe until they rise). Pressing dodge on landing is a tech roll.
  After several hits or a damage cap inside one combo the victim is knocked down automatically (no infinite gang-ups).
- **Special meter**: fills by landing hits, taking hits, parries, errands and slowly over time. A special spends it all.
- Hits are resolved simultaneously each step, so trades are trades regardless of team or update order.

### D4. Roster and specials
10 heroes per side, each special one clear verb (strike, dash, grab, projectile, lob, cone, zone, trap, counter, buff).
The owner's seven examples are all in. Final roster table: see `roster.md` in this folder (written after the satire
research pass). Parody names throughout. Rules: public conduct and statements only; no slurs, no sexual content, nothing
about deaths, ethnicity, religion, gender or disability.

### D11. EXPRESS UNCERTAINTY vs EXPRESS CERTAINTY (owner addendum 12/9 1:02 PM)
A matched pair whose joke is the contrast. **Hank** (Team Fauci) gets EXPRESS UNCERTAINTY: after a short, hittable
wind-up ("Well... it's complicated") a static CAVEAT CLOUD (`caveat` zone) hangs where he stood for ~4.5 s; enemies
inside are HEDGED (`hedged`: move x0.6, wind-ups x1.5, cannot start a special: "pending peer review").
**Rodgers** (Team Rogan) gets EXPRESS CERTAINTY: a short wind-up ("I've done my own research"), then an armored
straight-line charge (`certain`: "100%") with a heavy knockdown; it cannot turn or stop, is staggered when blocked and
stumbles long when dodged. Certainty is immune to HEDGED and a charge through a caveat cloud blows it away ("NUANCE:
DEBUNKED"): confident takes cut through hedges, then faceplant when they whiff. Both are counterable and are tuned by the
balance sim like every other special. (Replaces CRASH COURSE and YEAH, I'VE BEEN IMMUNIZED; the latter survives as a shout.)

### D5. Art
- All art stays procedural pixel art drawn in code at 3x (320x180 grid). Original designs only.
- **Characters**: a "bobblehead" rig. A hand-pixelled 3/4-view head (several expressions) on a posed procedural body
  with real anticipation / smear / follow-through frames. One right-facing sheet per character, mirrored with `flipX`.
  Team is read from a coloured ground ring and HP bar, so outfits stay true to the caricature.
- **Stage**: a new, richly layered street: parallax sky, skyline, mid blocks, storefront row, foreground; lighting,
  atmosphere and animated life (signs, traffic, crowd, weather). No gameplay-confusing objects in the walkable band:
  only errand props and the bandwagon live there, and both are labelled.
- **Hit effects**: no full-sprite white blobs. Short crisp impact sparks, small damage numbers, distinct block / parry /
  counter / grab cues.

### D6. HUD
- Top centre: **the curve chart**. A live epidemic curve whose height is the `curve` value, a dashed CAPACITY line at
  50, Rogan's goal at the top, Fauci's at the bottom, and rotating exponential-growth captions. Errand pips for both
  teams sit at its left and right edges; its x-axis doubles as the street minimap with the bandwagon on it.
- Player card: portrait, HP, guard, special meter, buff icons, control hints. Character select on join and respawn.

### D7. Sound
Synthesized WebAudio only (no samples). A small music sequencer plus an SFX kit. Original nods to 2020-21: a cringe
celebrity singalong title theme, a dance-challenge beat for the fight, video-call chimes for joins and leaves, a brass
bandwagon tune per team, themed special-move sounds. M mutes.

### D8. Protocol v3 (single source: `src/network/protocol.js`)
Clients still send only intent: `HELLO {v}`, `PLAYER_JOIN {pick?}`, `PICK {type}`, `INPUT {mx,my,b}` (b = held-button
bits: block), `ACTION {a}` (`light` / `special` / `jump` / `dodge`), `PLAYER_LEAVE`. The server owns every outcome and
streams `SNAPSHOT` (fighters, curve, errands, wagon, props, projectiles, zones) and events. A client whose protocol
version differs is told to refresh. Full table: `contract.md` in this folder.

### Module contracts (so parallel work lands cleanly)
| Module | Owner of | Used through |
|---|---|---|
| `src/shared/` (`sim.js`, `tuning.js`, `roster.js`, `specials.js`, `bots.js`) | every rule and number | server + offline fallback + balance sim |
| `src/art/sprites.js` + `src/art/rig.js` + `src/art/chars/<key>.js` | character sheets | `buildSheet(key)`, `buildPortrait(key)`, `FRAMES`, `FW/FH/AX/AY/COLS` |
| `src/art/stage/` | the street | `createStage(scene)` → `{ update(time, delta, cam, state) }` |
| `src/art/props.js`, `src/fx/` | errand props, bandwagon, sparks, statuses, projectiles | functions called by `GameScene` |
| `src/ui/Hud.js`, `src/ui/Select.js`, `src/ui/Input.js` | HUD, character select, keyboard + touch | methods called by `GameScene` |
| `src/audio/` | all sound | `audio.sfx(name)`, `audio.music.*` |
| `src/content/satire.js` | every word on screen | imported data |

Sprite frame order (fixed for every character, 8 columns):
`idle0 idle1 idle2 idle3 walk0 walk1 walk2 walk3 walk4 walk5 l1w l1s l2w l2s l3w l3s lr sw0 sw1 ss0 ss1 sh0 sh1 sr
block0 block1 dodge hurt0 hurt1 stun0 stun1 held0 held1 fall down getup jump jk use0 use1 ride0 ride1 win0 win1 ko`

## Acceptance checks
- A1 `npm run check:protocol` passes (one canonical `MESSAGE_TYPES`, no inline wire strings).
- A2 `npm run smoke`: two clients join and see each other and the bots.
- A3 `npm run test:pvp`: two humans on opposite factions; a server-resolved human hit moves the curve the attacker's way;
  with zero humans the bots still move the curve.
- A4 `npm run test:sim`: rules unit tests (block, parry, dodge i-frames, grab beats block, counter hit, knockdown, meter,
  each special's core effect, errands, bandwagon, the three round ends, facing/frame selection never uses a KO frame
  for walking).
- A5 `npm run test:balance`: seeded bot-vs-bot rounds; faction win rate within 50 ± 3%; no route above 60% of wins;
  no hero's duel score outside the allowed band. Numbers are logged.
- A6 `npm run test:persistence`, `npm run test:stats` still pass.
- A7 Keyboard and touch parity for every action (move, attack, special, jump, block, dodge, pick).
- A8 Live: the page loads, two headless clients on the live server see each other and the bots, a screenshot is saved.

## Out of scope
Zones/shards and thousands-scale netcode (VISION Phase 3), ads (Phase 4), accounts, voice chat, any copied art, names,
maps or music from existing games.

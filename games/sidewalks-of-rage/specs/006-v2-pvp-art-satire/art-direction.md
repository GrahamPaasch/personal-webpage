# Sidewalks of Rage v2: Art Direction (procedural pixel art)

All original designs. Sprites ~32x48 px on a grid, drawn with fillRect into textures, shown at 3x, nearest-neighbour. No anti-aliasing, no gradients inside sprites. Every sprite: 1px outline `#14101c`, 3 tones per material (shadow / base / highlight), light from upper-left.

## 1. Stage: a DRY street at dusk
The street is matte asphalt. No reflections, no mirrored skyline, no puddles, no gloss. Back to front, with parallax factors:
1. **Sky** (0.0): 6 hard horizontal bands, top to horizon: `#1b1440 #3a1e5c #6b2a6e #a83e62 #e0684a #f7a85a`. Low sun disc `#ffd27a` half behind skyline, 3 thin cloud strips `#c2557a`.
2. **Far skyline** (0.15): flat silhouette `#2a1b47`, varied rooftops, water towers, one antenna with a blinking `#ff4d5a` pixel. No windows.
3. **Mid buildings** (0.4): blocks in `#3b2a52 #4a3160 #33405e`, window grid 2x3 px, about 30% lit `#ffc86b`, rest `#241a38`. Fire escapes as 1px `#1c1430` lines. Billboards sit on these roofs.
4. **Near storefront row** (0.8): brick `#7a3b3b` / `#5e2c33` mortar rows, alternating with stucco `#8c7a5c`. Each shop: awning (striped, owner faction's colour or neutral `#d9b23a`), sign board `#1e1a2b` with 1px `#f4e9c9` frame and text, a window `#2c4a5e` with a warm glow `#ffdf9a` rectangle, a door `#3a2a22`.
5. **Sidewalk** (1.0): slabs `#b0a493`, seams `#8f8474` every 32 px, top edge highlight `#c9bead`. Props: hydrant `#c23b2e`, lamp post `#2b2b33` with a small `#ffe9a8` lamp and a soft 3-step dithered halo (on the air, never on the ground), newspaper box, trash can.
6. **Curb**: 3px face `#6e665c`, 1px top `#d6ccba`.
7. **Asphalt** (play field): `#3a3a44`, sparse speckle `#33333c` and `#44444f`, yellow lane dashes `#d9b23a` 16 px long, 16 px gap, one manhole `#2a2a31`, a few cracks. Characters cast a flat oval shadow `#24242b` at 60% alpha. That is the only thing on the ground below a fighter.

**Billboards**: white `#f4e9c9` board, 2px frame `#1e1a2b`, two legs, tiny lamp row on top. Fauci-side ads use a teal header strip, Rogan-side an orange strip. Text `#1e1a2b`, max 2 lines.
**Battle line**: a vertical dithered light column on the street, teal on its left face, orange on its right, with small chevrons pointing the way it last moved.

## 2. Faction identity
| | FAUCI | ROGAN |
|---|---|---|
| Primary | `#2ec4c6` teal | `#f0842c` burnt orange |
| Dark / light | `#156e7a` / `#a8f0ea` | `#9c4a12` / `#ffc27a` |
| Neutral | clinical white `#eef3f5` | black `#1c1c22`, olive `#5b6b3a` |
| Silhouette | tall, narrow, vertical: coats, lanyards, straight props (sticks, boards, rectangles) | wide, low, triangular: big shoulders, short legs, round props (balls, mics, meat) |
| Hit spark | teal plus sign | orange starburst |
Every unit wears a 2px faction-colour armband or trim so team reads even in a pile-up. Human players get a small bobbing triangle in faction colour plus the "you" tag in white.

## 3. Player leads (caricatures, not portraits)
**DOC FAUXCI** (about 26x42, the smallest character in the game)
- Palette: coat `#eef3f5` / shade `#c3ced6`; suit `#2c3550`; tie `#2ec4c6`; skin `#e8b48e` / shade `#c48b68`; hair `#b9bec7` / `#8a909c`; glasses `#14101c` frame with `#a8f0ea` lens glint; shoes `#1e1a2b`.
- Features: (1) oversized head, 1/3 of body height, with big round glasses, two 4x4 lenses; (2) long lab coat to the knees that flaps one frame behind his movement; (3) a comically huge SYRINGE, 20 px long, held like a lance.
- Syringe: barrel `#dfe9ee` with `#7cf0c0` green fluid, 3 tick marks, plunger `#8a909c` with a `#2ec4c6` thumb ring, needle 6 px `#f4f7fa` with a 1px white glint at the tip.

**JOE BROGAN** (about 34x44, the widest character)
- Palette: tee `#1c1c22` / highlight `#34343f`; skin `#d99a72` / shade `#b07450` / dome highlight `#f3c9a4`; jeans `#3b4a6b`; boots `#5a3a22`; headphones `#f0842c` with `#2b2b33` band; forearm tattoo `#4a6b5e`.
- Features: (1) shiny bald dome with a 2px highlight and thick brow line; (2) shoulders 30 px wide over a 14 px waist, no neck, arms held out from the body; (3) orange headphones round the neck and a small podcast mic clipped to the belt.

## 4. Bots: palette plus the one-glance tell
**Fauci side**
- **FACT CHECKER**: blazer `#27408b`, khakis `#c9b27a`, stamp `#8a5a2b` with red face `#d8343f`. Tell: a 7x7 sky-blue `#3fa9ff` checkmark badge floating above the head.
- **6-FT ENFORCER**: vest `#e6e04a`, scrubs `#2ec4c6`, masks `#eef3f5`, shield `#a8f0ea` at 50%. Tell: the 28 px yellow `#f2d544` yardstick, longest prop in the game, held level.
- **REVIEWER 2**: tweed `#7a5c3e`, patches `#4a3626`, tie `#d9b23a`, hair `#d8d8de`. Tell: hunched posture and wild hair tufts sticking out both sides; white journal tube `#f4e9c9` with a red stripe.
- **DASHBOARD GUY**: quarter-zip `#7d8794`, headset `#1e1a2b`, laptop `#c3ced6`. Tell: glowing laptop screen `#0e2a33` with a 5px red `#ff4d5a` rising chart, lighting his face teal.

**Rogan side**
- **SUBSTACK DOC**: scrubs `#6f9c7a`, jacket `#6b3f24`, shades `#14101c`, badge `#ff6b1a`. Tell: leather jacket over scrubs plus the stethoscope whipping in an arc `#9aa3ad`.
- **CARNIVORE CARL**: tank `#c23b2e`, skin `#e08a62` (sunburnt), cap `#5b6b3a`, shorts camo `#5b6b3a` / `#3d4a28`. Tell: V-shaped torso and a ribeye `#b0303a` with fat rim `#f4d9c0` and bone `#f4e9c9`.
- **COLD PLUNGER**: skin `#9cc7e6` (blue-tinted), beanie `#1c1c22`, trunks `#f0842c`, towel `#eef3f5`. Tell: blue skin with 2 white frost pixels that twinkle; kettlebell `#2b2b33`.
- **PROMO CODE BRO**: hoodie `#1c1c22`, headphones `#f0842c`, shaker `#7ccf4a`, mic `#8a909c` with foam `#34343f`. Tell: giant over-ear headphones wider than his head; mic held like a club.

## 5. Attack animation beats
Timing for all: wind-up 3-4 frames, strike 2 frames (hitbox live, add a 3-frame smear), recovery 3-4 frames. The body leans with the arm. Strike frame gets a 1px white smear arc along the prop's path.

**Doc Fauxci, light "JAB JAB BOOSTER"** (3 hits): two quick pokes with the off hand, palm flat. Hit 3: syringe pulled back to the hip, then a short needle-first poke at chest height, plunger thumb down.
**Doc Fauxci, special "GAIN OF FUNCTION"** (the syringe stab; must read unmistakably):
- Wind-up: back foot plants, body twists away, syringe drawn back past the ear, held horizontal in both hands, needle pointing AT the target. Fluid glows brighter, glasses glint, coat flares back.
- Strike: full lunge. Front knee bent, back leg straight, rear arm fully extended. Syringe horizontal, needle tip 14+ px past the front foot. Plunger visibly pushed in 3 px, one green droplet off the tip, 3 teal speed lines behind him. Never swing it like a club: it only travels along its own long axis.
- Recovery: overextended wobble for 2 frames, plunger springs back, he pushes his glasses up with the free hand, then guard.

**Joe Brogan, light "JUST ASKING JABS"**: boxer's guard, fists at chin. Jab, cross, then a short hook; shoulders rotate 2 px each hit, head stays low.
**Joe Brogan, special "3-HOUR HAYMAKER"**:
- Wind-up (long, 6 frames, the joke is how long it takes): crouches, fist drops behind the hip, shoulders coil, headphones bounce, small orange charge pixels gather on the fist.
- Strike: leaps forward 1 body-width, whole torso rotates, fist arcs overhead and down, elbow leading; orange smear arc; 2px screen shake on connect.
- Recovery: lands in a wide squat, shakes out his hand, shrugs.

**Bots** (wind-up / strike / recovery):
- Fact Checker: stamp raised overhead in one hand / slammed straight down, leaves a red rectangle flash on the target / lifts stamp, checks its face.
- 6-Ft Enforcer: yardstick pulled back level like a pool cue / thrust straight out to full length, keeps the target at range / snaps back to vertical "at attention".
- Reviewer 2: journal tube cocked over the shoulder / diagonal downward swat / adjusts glasses, hunches again.
- Dashboard Guy: closes laptop, hoists it two-handed over the shoulder / flat sideways slab swing / reopens it and glances at the screen.
- Substack Doc: stethoscope twirled overhead by the earpieces / whip-crack forward, chest piece leading / loops it back round the neck.
- Carnivore Carl: ribeye raised behind the head, bone as handle / overhead club smash / takes a bite on the way back.
- Cold Plunger: kettlebell swung back between the legs / upward swing to head height, arms straight / lets it drop back, shivers once.
- Promo Code Bro: mic pulled back sidearm / backhand swipe with the foam end / brings mic to mouth as if starting an ad read.

**Hurt / KO, all units**: 2-frame white flash, lean back; KO is a backward tumble, 3 blinks, then gone. KO word pops over the body in the attacker's colour.

## 6. UI
- **Palette**: panel `#14101c` at 85%, frame `#f4e9c9`, text `#fff6dc`, shadow `#14101c`, accent gold `#ffd23f`, danger `#ff4d5a`, plus the two faction colours.
- **Fonts**: use Phaser text with `fontFamily: 'Courier New', monospace`, bold, ALL CAPS, at integer sizes (8/16/24/48 px), `resolution` 1 then scale, so glyphs stay chunky. Every label gets `stroke '#14101c'` at thickness 4-6 and a hard drop shadow offset (2,2), blur 0. Headlines add a second copy offset 3px down in the faction dark colour for a fake extrusion. No soft shadows anywhere.
- **Battle-line meter** (top centre, pinned, 60% of screen width, 14 px tall): chunky bar in a 2px `#f4e9c9` frame. Teal fills from the left, orange from the right; they meet at a white 4px notch with a small fist icon that jitters on each hit. Tick marks at 25/50/75%. Left cap: tiny Fauxci head; right cap: tiny Brogan head. Label above in gold; team head-counts ("3 humans + 5 bots") in small text under each end. When the line nears an end, that end flashes `#ff4d5a`.
- **Player HUD** (bottom-left): portrait in a faction-colour frame, name, segmented health pips (10 blocks), special meter as a filling syringe (Fauci) or a filling mic (Rogan).
- **Speech bubbles**: `#f4e9c9` box, 1px `#14101c` border, 3px tail, dark text 8 px, max 22 chars, 1.5 s life.
- **Title screen**: dusk street scrolling slowly behind. Title in two stacked lines, "SIDEWALKS OF" small in `#fff6dc`, "RAGE" huge in gold with the red `#d8343f` extrusion, tilted 3 degrees. Tagline under it. Left third: Fauxci in lunge pose on a teal slab; right third: Brogan mid-haymaker on an orange slab; a jagged white "VS" bolt between them. Below: the 3 blurb lines in a dark panel, then a blinking "PRESS ANY KEY / TAP" in gold. Bottom edge: a live mini battle-line meter showing the war already in progress.
- **Round-win banner**: full-width strip in the winner's colour sliding in from their side, headline in `#14101c`, styled like a tabloid front page.

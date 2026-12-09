# Client module contracts (v3)

`src/scenes/GameScene.js` (owned by the lead) is the only orchestrator. It owns the network, interpolation, fighter
sprites, camera and input, and calls the modules below. Each module is owned by one author and touches nothing else.

Shared facts: Phaser 3, logical view 960x540 (`STAGE.VIEW_W/H`), all pixel art drawn at 3x (`PIXEL`), world 3840 wide,
walkable band feet-y 360..528. Depths: stage background < 0, ground decals 0..9, fighters and props at depth = feet y
(360..528), world-space effects 1400..1699, stage foreground 1700..1799, HUD 2000+, overlays (select/title) 2100+.
Fonts for UI text: `'"Courier New", Courier, monospace'`, bold, ALL CAPS, dark stroke `#14101c`; or the pixel font in
`src/art/pixel.js` (`pixelText`) for text baked into textures. Palette anchors: Fauci teal `#2ec4c6` (dark `#156e7a`,
light `#a8f0ea`), Rogan orange `#f0842c` (dark `#9c4a12`, light `#ffc27a`), ink `#14101c`, paper `#f4e9c9`, text
`#fff6dc`, gold `#ffd23f`, danger `#ff4d5a`. All text comes from `src/content/satire.js` (`SATIRE`, `TYPE_INFO`).
Sim codes: `src/shared/roster.js` (`ST`, `AK`, `HF`, `STATUSES`, `ZONE_KINDS`, `PROJ_KINDS`, `TYPES`, `HEROES`, `RUNNERS`).

## `src/ui/Hud.js`  — `export default class Hud`
```js
const hud = new Hud(scene, { touch });          // builds every HUD object (setScrollFactor(0), depth 2000+)
hud.update(view, now);                           // every frame
hud.toast(text, color = '#fff6dc', ms = 2200);   // one line under the chart
hud.banner({ winner, route, headline, sub });    // round-end tabloid banner (slides in from the winner's side, ~4 s)
hud.feed(text, color);                           // kill-feed line (top right, max 4, fades)
hud.setTitleVisible(bool);                       // the title / attract overlay shown while spectating
```
`view`:
```js
{
  mode: 'connecting' | 'online' | 'offline', status: '' | string,
  curve: 0..100,            // THE CURVE: 0 = flattened (Fauci wins), 100 = spiked (Rogan wins), 50 = start
  stakes: 1..16,            // "exponential growth": multiplier on every curve push, doubles as the round drags on
  errands: { fauci, rogan }, goal: 15,
  wagon: { x, rider: null | 'fauci' | 'rogan', locked: bool }, base: { fauci: x, rogan: x }, width: 3840,
  score: { fauci, rogan, season }, counts: { fauciPlayers, roganPlayers, fauciBots, roganBots },
  camX,                     // camera.scrollX (for the minimap window)
  dots: [{ x, faction, me, hero }],              // living fighters
  props: [{ x, faction, ready }],                // the 8 errand props
  me: null | {              // null while spectating
    id, type, faction, role: 'hero' | 'runner', hp: 0..100, guard: 0..100, meter: 0..100,
    statuses: ['slow', ...], alive: bool, respawnIn: ms,
    hint: null | 'errand' | 'wagon' | 'wagon-hero' | 'promote' | 'held' | 'boxed' | 'horse',
    useProgress: null | 0..100                   // channelling an errand
  }
}
```
The chart (top centre, the headline of the whole HUD) must read in one glance: a live epidemic curve whose HEIGHT is
`curve`; a dashed CAPACITY line at 50; Rogan's goal line at the top, Fauci's at the bottom, each with the team's
face; teal when the peak is under capacity, orange above; a caption under it rotating through
`SATIRE.curve.captions[flat|mid|spike|rising|falling]`; a `x2 / x4 / x8` stakes badge when `stakes >= 2`; errand pips
for each team at the chart's left (Fauci) and right (Rogan) edges; the chart's x-axis doubles as the street minimap
(team dots, props, camera window) with the bandwagon marker on it and a tint showing who is riding.
Player card (bottom left, moves up on touch layouts): portrait, name, HP pips, guard bar, special meter (flashes when
full, shows the special's name), status icons, and the contextual hint line.

## `src/ui/Select.js`  — `export default class Select`
```js
const select = new Select(scene, { onChoose(type, confirm) });   // confirm = true when the player commits
select.open({ faction, current, mode: 'join' | 'respawn', ms }); // ms = time left before auto-spawn
select.update(now, msLeft); select.nav(dx, dy); select.confirm(); select.close(); select.isOpen
```
A grid of that faction's 10 heroes + 4 runners (portraits via `buildPortrait(key)`), a big animated preview of the
highlighted fighter (frames from `buildSheet(key)`: idle and win), name, title, blurb, special name + one-line
description, a HERO / RUNNER role tag with what the role does, and a countdown bar. Pointer or tap on a portrait
chooses and confirms. Depth 2100+. Must work at 960x540 and stay clear of the touch controls (bottom corners).

## `src/fx/Fx.js`  — `export default class Fx`
World-space effects. GameScene tells it what happened; it owns the display objects and their lifetimes.
```js
const fx = new Fx(scene);
fx.hit({ x, y, dir, dmg, flags, faction, mine });    // flags = HF bits (HEAVY COUNTER BACK BLOCKED PARRY GUARD_BREAK SPECIAL GRAB PROJECTILE KO); y = victim feet y
fx.ko({ x, y, faction, word });                      // KO word pops over the victim
fx.callout(x, y, text, color);                       // small word popup ("DEBUNKED!", "COUNTER!")
fx.special({ x, y, facing, type, faction });         // a special's wind-up began: aura + the hero's shout bubble is GameScene's job
fx.event(kind, data);                                // EVENT kinds from protocol.js with world coords added by GameScene: slam, boom, counter, grab, throw, tech, dodge, promote, errand, mount, dismount, spawn
fx.syncFighter(id, s);                               // every frame per visible fighter: { x, y, z, headX, headY, facing, state, statusMask, stacks, type, faction, alive }
fx.dropFighter(id);
fx.syncZones(list);       // every frame: [{ id, kind (name), x, y, r, msLeft, armMs, hurts: 'fauci' | 'rogan' }]
fx.syncProjectiles(list); // every frame: [{ id, kind (name), x, y, z, dir }]
fx.update(now, delta);
```
Per status (bit names in `STATUSES`) a readable overlay that follows the fighter: silence = masks strapped over the
face, hijack = green signal bars + antenna, horse = a horse head over theirs, quarantine = a little bungalow / plexi
box around them, flat = (GameScene squashes the sprite) dust ring, stun (state STUN) = circling stars, slow = hot-sand
puffs / snail icon, haste = speed streaks, dmgUp = flexing spark, shield, regen = plus signs, meterFreeze = frozen
debit card over the head, gof = growth sparkles (GameScene scales the sprite by `stacks`), armor = outline glow.
Zones: `skymark` (falcon shadow circling, then the dive), `housemark` (dotted house outline, then the bungalow drops),
`freezemark` (stamp shadow, then an ice block), `sixfeet` (a floor dot under every fighter inside + dashed ring),
`buff` (beach umbrella + sunny circle), `mark` (generic target). Projectile `chip` = a blinking green microchip.
Hit feel rules (owner feedback): no full-sprite white blobs; sparks are small, crisp and short (2-4 frames of
pixel shapes); damage numbers are small, pixel-styled, colour-coded, and never pile up into unreadable stacks.

## `src/art/props.js`
```js
buildProp(faction, kind)  // kind 0..3 → { ready: canvas, used: canvas, w, h, ax, ay }  (art px; ax/ay = ground contact, centre bottom)
buildWagon()              // → { sheet: canvas, fw, fh, ax, ay, frames: { idle: [..], roll: [..] }, bench: [dx, dy], variants: { neutral: row, fauci: row, rogan: row } }
buildGoal(faction)        // → { canvas, ax, ay }  the arch the bandwagon must reach, at that faction's HQ door
```
Props per `roster.md`: Fauci 0 rapid-test kiosk, 1 pop-up vaccine tent, 2 hand-sanitizer station, 3 mask dispenser
on a lamppost; Rogan 0 feed-store pallet of horse paste, 1 phone kiosk / shop-window TV, 2 bodega ice freezer,
3 hot-dog cart. Max 44 x 52 art px each. `used` = visibly closed / restocking.

## `src/audio/index.js`
`audio.sfx(name, { vol, pan, rate })`, `audio.music.setScene/setIntensity/setCurve/setWagon/sting`, `audio.blip(seed, n)`,
`audio.unlock()`, `audio.toggleMute()`.

## `src/art/sprites.js`, `src/art/stage/index.js`
See `character-kit.md` and `stage-bible.md`.

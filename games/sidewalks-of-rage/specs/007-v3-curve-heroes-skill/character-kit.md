# Character kit (v3): how to draw a fighter

You write ONE file, `src/art/chars/<key>.js`, that default-exports a character **spec** (plain data). The rig
(`src/art/rig.js`, do not edit) turns it into a sheet of 45 frames: a hand-pixelled 3/4-view **head bitmap** on a
posed, shaded body. Everything faces RIGHT; the game mirrors with flipX. Cells are 112x88 art px, feet anchor
(48, 82), shown at 3x. A standing hero is 45-58 px tall and the head is about 40% of that (bobblehead).
Reference files to copy from: `chars/fauci.js` (small, coat, long two-handed prop, posed special),
`chars/rogan.js` (wide, bare hands, `back` face, spin special), `chars/birx.js` (skirt suit, scarf, cords, grab).
Do not edit `rig.js`, `chars/index.js`, `sprites.js`: the tools load an unregistered `chars/<key>.js` directly and
the lead registers it. Content rules are binding: original work; satire of public conduct and statements only; no
slurs, no sexual content, nothing about deaths or illness outcomes of real people, ethnicity, religion, gender or
disability; no real logos or brand marks; obey the per-person "avoid" note in the research file.

## 1. Recipe
1. Read your row in `roster.md` (prop, special) and the person's `cues` in the research file. Write the 3-line header
   comment first: the silhouette hook, the three colours, the prop (see the top of fauci.js). If you cannot, stop
   and think again: that comment is the design.
2. Copy fauci.js (has a prop) or rogan.js (bare hands) to `chars/<key>.js`. Set `name`, `build`, `pal`, `outfit`.
   Run `check` and `lineup` next to fauci and rogan: size and colour must sit in the same world.
3. Draw the head: `neutral` first (iterate with `faces`), then patches for `blink effort hurt dizzy grin special`.
4. Build the prop from parts; pick the `style` that matches how it is held. Render `strip --anim all`.
5. Fix carriage with group overrides (`poses.idle`, `poses.walk`), then hand-pose the special: `sw0 sw1 ss0 ss1 sr`
   (and `sh0 sh1` for grabs) must act out YOUR special from roster.md. Then personality: `win0 win1`, and usually
   `held0/1`, `stun0/1`, an idle quirk.
6. Run the self-review checklist (section 9). Report clipped frames or anything the rig cannot do; do not hack.

## 2. Preview commands
```
export PATH="$HOME/.local/bin:$PATH"; cd /home/gpaasch/claude/sidewalks-v3/tools/art; mkdir -p /tmp/sor-art
node check.mjs birx                                       # 1 s, no browser: warnings, clipping, floating hands, specks
node faces.mjs  /tmp/sor-art/birx-faces.png birx fauci    # every expression at 6x + the 32x32 HUD portrait
node lineup.mjs /tmp/sor-art/birx-lineup.png fauci birx rogan          # idle0, right- and left-facing, on the street
node lineup.mjs /tmp/sor-art/birx-sil.png fauci birx rogan --sil --scale 2   # black silhouettes (add --frame ss0)
node strip.mjs  birx /tmp/sor-art/birx-all.png --anim all --scale 3    # every frame + its flipX twin
node strip.mjs  birx /tmp/sor-art/birx-special.png --anim special      # idle|walk|light|special|guard|hurt|misc|all
node sheet.mjs  birx /tmp/sor-art/birx-zoom.png --frames sw0,sw1,ss0,ss1,sh0,sh1,sr --scale 6 --crop
node ascii.mjs  birx idle0,ss0                            # terminal dump with pixel coordinates (find a stray pixel)
```
Look at every PNG you render (Read tool). `--bg street|dark|light` on all browser tools. Tool output lines starting
`page: [rig]` are rig warnings: fix them all. In the game repo `node scripts/test-frames.mjs` must still pass.

## 3. The spec
```js
export default {
  name: 'DR. SCARF-ACE',   // display name (also prefixes warnings)
  build: 'std',            // std | small | wide | tall | runner   (runners: always 'runner')
  body: { hand: 2.4 },     // optional overrides of single build numbers
  style: 'swing',          // fists | plain | thrust | swing | hold | bat   (section 5)
  pal: { ... },            // materials
  outfit: { ... },         // what is worn
  head: HEAD,              // bitmap + expressions
  prop: POINTER,           // optional, near hand (hand: 'b' = far hand)
  prop2: CLIPBOARD,        // optional small second prop in the other hand
  poses: { ... },          // overrides: all | idle | walk | light | <frame name>
  extra(g, K, pose, phase) {}  // optional escape hatch (section 8)
};
```
### 3.1 pal: materials and 4-tone ramps
`pal` maps a material name to a 4-tone ramp `[deep, shade, base, light]`. Give ONE hex and the rig derives the ramp
(shadows darker and cooler, highlight lighter and warmer), or give four hexes to hand-pick (always hand-pick `skin`).
A value may also be the name of another key (alias). Names the rig looks up by default: `skin top pants shoes shirt
coat`; any other name is yours (`suit`, `tie`, `scarf`, ...) and is used through `mat:` fields. Anywhere a colour is
asked for you may write `'#rrggbb'` or `'material.tone'` with tone 0..3 (`'skin.1'`, `'coat.3'`). A typo renders
magenta and warns. Light comes from the UPPER LEFT (behind the character): never paint your own shading direction.

### 3.2 build and body
| build | standing height to neck | use for |
|---|---|---|
| `small` | 25 | the shortest heroes (fauci); head looks huge |
| `runner` | 28 | all 8 runners: light, narrow |
| `std` | 33 | most heroes |
| `wide` | 33, no neck, shoulders 19-22 across | big men (rogan, trump, jones) |
| `tall` | 36, longer legs | trudeau, lanky figures |

`body` overrides (art px): `thigh shin foot torso neck up fore` (lengths; `up`/`fore` = upper arm / forearm),
`hip waist chest sh` (each `[back, front]` half-width of the torso at that height), `cap` (shoulder roundness),
`arm` `[shoulder, elbow, wrist]` and `leg` `[hip, knee, ankle]` radii, `hand` (fist radius), `hipSep`, `headFwd`.
std values: thigh 7.5, shin 6.5, foot 10, torso 14, neck 1.5, up 6.5, fore 6, hip [5, 5], waist [4.6, 5],
chest [6, 6.4], sh [6.4, 5.4], arm [2.8, 2.3, 2.1], leg [3.2, 2.6, 2.2], hand 2.7. wide: torso 15, waist [7, 7.6],
chest [9.4, 9], sh [10.4, 8.6], arm [3.9, 3.2, 2.8], hand 3.2. Recipes: barrel chest `chest: [10.5, 10.5]`; belly =
`waist` front bigger than `chest` front (`waist: [6, 9]`); dainty hands `hand: 2.3`; small feet `foot: 8`.
Do not model "grows bigger" (rand) or "squashed flat": the game scales the sprite.

### 3.3 outfit
| key | options (defaults in brackets) |
|---|---|
| `top` | `{ kind: 'tee' \| 'suit' \| 'hoodie' \| 'tank' \| 'bare', mat ['top'], sleeve: 'short' \| 'long' \| 'none', sleeveMat, shirt ['shirt'], pec }`. `suit` = jacket with a shirt V and lapel shadow (sleeve defaults to long, as for hoodie; tee short; tank/bare none). `hoodie` draws the pouch line. `pec: true` adds a chest line. |
| `coat` | `{ mat ['coat'], len [10], open [4], sleeves }` over the top: lab coat, trench, cardigan. `len` = px of skirt below the hips, `open` = px of front left open (0 = buttoned). Forces long sleeves in the coat material unless `sleeves: false` (a vest). |
| `tie` | `{ mat, len [7], w [1.1] }` hangs from the collar, swings with motion; `len: 13` reaches below the belt. |
| `legs` | `{ kind: 'pants' \| 'shorts' \| 'bare' \| 'skirt', mat ['pants'], sock, hose, len, flare [4] }`. `skirt`: `len` px from the hip line (default 85% of the thigh; longer than the thigh = a long dress), the hem follows the legs. `hose` = material for the bare part of the leg (tights), `sock` = material for the lower 30% of the shin. |
| `shoes` | `{ mat ['shoes'], sole: '#hex', kind: 'heel' }`. `heel` = a court shoe with a spike heel (use with `body.foot: 8`). |
| `neckwear` | `{ kind: 'headphones', mat, band, spread, up [1.5], r [2.8] }` cans round the neck, or `{ kind: 'scarf', mat, mat2, pat, every, r [1.7], drape, len [8], len2, back, knot }`: wrapped round the neck; `drape: 4` spreads it over the shoulders like a shawl; `len` / `len2` = ends hanging down the chest, `back` = an end thrown over the shoulder that streams behind when moving, `knot` = radius of a knot. Pattern: `mat2` + `pat: 'band' \| 'stripe' \| 'dot'` + `every` (px). Also a towel, a lanyard-like sash. |
| `hood` | `true`: hood bump behind the neck (hood UP belongs in the head bitmap). |
| `belt` | `'#hex'` one-px belt line. |
| `tattoo` | `'#hex'` forearm pattern (only on bare forearms). |
| `gloves` | `{ mat ['gloves'], on: 'both' \| 'near' \| 'far', cuff [0], r }`: hands in a glove material (section 6.1). |
| `decals` | `[{ at: [s, uy], w, h, c }]` rectangles painted on the torso: `s` = px across from the spine line (back negative, front positive), `uy` = px below the shoulder line. Pockets, pens, badges, lanyards, buttons, a bow tie. |

Every `mat` must be a `pal` key (the check tool tells you). Dress = `top` and `legs: { kind: 'skirt' }` in one
material; skirt suit = `top.kind: 'suit'` + skirt; scrubs = tee + pants in one material.

## 4. The head
```js
const HEAD = {
  anchor: [9, 22],  // bitmap pixel [x, y] that sits on top of the neck: under the middle of the skull, 1-2 rows above the last row
  centre: [10, 11], // middle of the FACE (not of a hat): status overlays (masks, horse head) and 'head' / 'face' points use it
  pal: { H: '#fafbfd', S: 'skin.3', s: 'skin.2', d: 'skin.1', D: 'skin.0', b: '#3f3b4a' }, // one letter each
  faces: { neutral: [ 'rows...' ], blink: { on: 'neutral', put: [[9, 10, 'SSSSS', 'SDDDS']] }, ... }
};
```
- Rows are strings of palette letters, all the SAME length; `.` (or space) is transparent. Built in: `k` = outline
  ink, `w` = pure white. Do NOT draw an outline round the head: the rig outlines the whole silhouette. Use `k` only
  for inner lines (glasses, pupils).
- Size: typical 20-24 wide x 20-26 tall; hard limit 30 x 34 including hat and hair. Hair, hats, caps, beanies,
  beards, glasses, masks, headsets and a raised hood are all part of the bitmap. Hair or a beard may hang below the
  anchor row: it is drawn over the shoulders and chest. No neck in the bitmap (the rig draws it).
- Layout of a 22-wide 3/4 view facing right: columns 0-7 back of the skull, hair and ear; 8-15 the near half of the
  face (near eye about col 10-13); 16-20 the far half (far eye, narrower); the nose overhangs the face edge by 1-2
  px on the right. Rows: crown, brow at about 30%, eyes 40-50%, nose 60%, mouth 70-75%, chin.
- Shade with the skin ramp: `S` on forehead, nose bridge and cheek top; `d`/`D` under the brow, behind the ear,
  under the jaw. Hair gets its own 3-4 tones (light on the upper left).
- Expressions the generic frames ask for: `neutral` (required), `blink` (idle3, block1, use), `effort` (attacks,
  block0, dodge, jump, getup), `hurt` (hurt, held0, fall, down), `dizzy` (stun, ko), `grin` (win), `special`
  (sw1, ss0, ss1 by default), `back` (back of the head; only shown if you pose `back: true, face: 'back'`). Missing
  ones fall back (blink/effort/grin -> neutral, hurt -> effort, dizzy -> hurt, special -> effort). You may add your
  own names and call them with `face:` in a pose.
- A face is either a full bitmap (same size as neutral) or a patch `{ on: 'neutral', put: [[x, y, 'row', 'row'], ...] }`:
  each entry stamps rows at column x, row y of the base; in a patch a SPACE keeps the base pixel and `.` erases.
  Patch eyes, brows and mouth only; count columns in the neutral rows to find x.

## 5. Props and styles
```js
const SYRINGE = { carry: 187, tip: 34, parts: [ ... ] };   // + hand: 'b' (far hand), sway: 8 (dangles)
```
Parts live on the prop's own axis: **u** runs from the gripping hand (0) to the business end, **v** is across
(+v = the lit side: draw highlights at +v). Angles everywhere: **0 = down, 90 = forward, 180 = up, -90 = back**.
Later parts paint over earlier ones.

| part | meaning |
|---|---|
| `[u0, u1, v0, v1, colour, when?]` | rectangle |
| `{ disc: [u, v, r], c }` / `{ ring: [u, v, rOuter, rInner], c }` / `{ oval: [u, v, ru, rv], c }` | round shapes |
| `{ taper: [u0, u1, halfW0, halfW1], v?, c }` | cone / flare / blade, symmetric about v (megaphone, cone, umbrella) |
| `{ poly: [[u, v], ...], c }` | any CONVEX polygon (arrow head, hockey blade, club head) |
| `when: 'state'` / `'!state'`, `clip: [u0, u1, v0, v1]` | on any object part: show only in poses with that `pstate`; keep only what is inside the box (a dome = a clipped disc) |

`carry` = angle used when a pose gives none (default 120). `tip` = u of the business end (default: the far end):
the `'tip'` point, and a long prop pointing down rests its tip on the ground instead of sinking in. `sway: 8` makes
a dangling prop (watch on a chain, kettlebell: `carry: 0`) swing behind the motion. Lengths: up to 34 for
small/std, 28 for tall; if a frame clips, change that frame's `prop` angle. `prop2` uses the same syntax, sits in
the far hand, pose field `prop2`, points `'tip2'` and `'prop2:u'`; keep it under 10 px (clipboard, clicker, candle).
Colours `'#hex'` or `'material.tone'`. No text or logos (they would mirror).

| style | carriage (idle, walk) | l1 / l2 / l3 | made for |
|---|---|---|---|
| `fists` | boxer's guard | far-hand jab / near-hand cross / low kick | bare hands; an item in the fist just rides along |
| `plain` | arms hang and swing | same as fists | runners and civilians, hands empty or a dangling item |
| `thrust` | long prop upright against the near shoulder, behind the head | two-handed thrusts at chest / hip / neck height | lance-like props: syringe, cursor arrow, umbrella, tripod |
| `swing` | prop raised in the near hand (150) | chop / backhand / overhead with a step | one-handed clubs: book, rolled paper, pointer, stamp, yardstick |
| `hold` | small item shown at chest height at its `carry` angle | far-hand jab / poke with the item / overhead bonk | cone, phone, flask, megaphone, football, tray, watch |
| `bat` | long prop sloped back over the near shoulder, both hands | level sweep / rising (golf) swing / overhead smash | driver, hockey stick, hobby-horse staff, rolled screen |

Every style also supplies a default special (`sw0..sr`), and all share the generic `block dodge hurt stun held fall
down getup jump jk use ride win ko` frames (the prop flails at sensible angles; `use` hides it and shows a gadget).

## 6. Poses
`poses` entries are MERGED over the style's pose for that frame, field by field, in this order: generic -> style ->
`all` -> `idle` / `walk` / `light` (groups: every idle, walk or l1w..lr frame) -> the single frame. Fields you do not
mention are inherited, including `fx`, `stretch`, `over`, `under`, `prop` and `face`: when you restage a frame, clear
what you do not want (`fx: []`, `stretch: {}`, `over: ''`, `under: false`). "Near" = the side toward the camera
(drawn in front); "far" = the other side (drawn behind, one tone darker). In the default stance the NEAR leg is the
rear leg.

| field | meaning |
|---|---|
| `x`, `drop`, `lift` | hips shift forward px; hips sink px (knees bend, feet stay); whole body airborne px |
| `lean`, `bend`, `breath` | torso lean in degrees (+ = forward); extra curl of the upper spine; px of chest rise |
| `fl`, `bl` | near / far leg: a foot target `{ x, y, knee }` (x px forward of the feet anchor, y px off the ground, `knee: -1` bends it backward) OR joint angles `[thigh, shin]` |
| `ff`, `bf` | near / far foot angle: 90 flat, 60 heel raised (pushing off), 104 toe up; 150-216 a kicking foot |
| `hy` | hip height above the ground when BOTH legs are angle pairs (sitting, lying); without it the lowest foot is put on the ground |
| `fa`, `ba` | near / far arm: angles `[upper, fore]` OR a hand target `{ at, dx, dy, bend }` (dx forward, dy up from the point; `bend: 'up' \| 'fwd' \| 'back'` picks the elbow side). Out of reach = the arm stretches toward it |
| `fh`, `bh` | `'open'` = open hand (default fist); `'point'` = index finger out (section 6.1) |
| `head`, `shear`, `face` | head offset `[forward, up]` px; px the crown leans forward (negative back); expression name |
| `prop`, `prop2`, `pstate` | prop angle, `null` hides it, omitted = `carry`; `pstate: 'pushed'` (or a list) switches `when` parts |
| `over`, `under` | `over: 'bh'` far HAND drawn in front (it grips the prop), `'ba'` whole far arm in front; `under: true` prop passes behind the head |
| `back` | `true`: torso seen from behind (no shirt V, tie, decals); pair with `face: 'back'` (spins, throws) |
| `vx`, `vy` | motion hint, px per frame forward / up: drives coat tails, tie, scarf ends, dangling props |
| `tails`, `hem` | `[back, front]` angles of the coat skirt / the skirt hem when the automatic ones look wrong |
| `stretch` | `{ fa, ba, fl, bl }` length factors for smear frames (1.2-1.45 on the striking limb) |
| `cords`, `wear` | flexible strips (below); `wear: false` hides the neckwear (the scarf is in her hands) |
| `fx`, `device`, `hrot`, `lie` | effect list (section 7); gadget in the far hand (use frames); head turned 90 and body flat (down, ko: leave these to the generic frames) |

**Points** (for `at`, `cords`, `fx`): `hip waist chest neck head face shN shF` (shoulders) `fknee bknee ffoot bfoot
fhand bhand tip tip2 'prop:u' 'prop2:u'` (u px along the prop). A point spec is `'name'`, `['name', dx, dy]` (dx
forward, dy up) or `[x, y]` = px forward of the feet anchor, px above the ground. The far arm may reach for
`'prop:u'` or `'fhand'` (two-handed grip: `ba: { at: 'prop:9' }, over: 'bh'`); the near arm may reach for `'bhand'`
or `'prop2:u'` as long as the far hand does not reach back for the near side in the same pose. A target that is not
there (a hidden prop, the hand's own prop, a two-way reach) is reported by `check` instead of quietly going to the
neck. Typical hand targets: guard `{ at: 'chest', dx: 7, dy: 1 }`, to the mouth `{ at: 'face', dx: 1, dy: -2 }`,
overhead `{ at: 'head', dx: 0, dy: 10 }`, on the hip `{ at: 'hip', dx: 4, dy: 2 }`.

**Cords** (scarf in the hands, whip, tape, chain, lasso), each drawn as a shaded strip with an outline:
```js
cords: [
  { pts: ['fhand', ['fhand', 10, 4], ['fhand', 22, -1]], w: 1.6, w1: 1.1, mat: 'scarf', mat2: 'scarf2', pat: 'band', every: 3 },
  { loop: ['fhand', 28, -1], r: [6, 4], w: 1.3, mat: 'scarf' },          // ellipse: a lasso loop
  { from: 'fhand', hang: 12, mat: '#e8c84a', knot: 2, knotMat: '#ffd23f' }  // dangles and trails the motion
]
```
`pts` = 2-6 points, smoothed into a curve (`taut: true` keeps it straight); `w` / `w1` = radius at start / end
(0.6 = a 1 px line, 1.6 = 3 px); `mat` = material or hex; `knot` = ball at the end; `behind: true` draws it behind
the whole figure. Cords are drawn under the near arm, so fists close over them. A frame's `cords` REPLACES the list
from `all`.

### 6.1 Hands: a pointing finger, gloves
- `fh: 'point'` / `bh: 'point'`: a fist with the index finger out along the forearm (pointing someone out; with the
  forearm raised, "point of order"). `{ point: 180 }` puts the finger at an angle of its own (180 = straight up while
  the forearm stays level, 90 = forward). No `extra` needed.
- `outfit.gloves: { mat, on, cuff, r }` draws the hands in a glove material: `mat` = a `pal` key (default `'gloves'`);
  `on` = `'both'` (default) | `'near'` | `'far'`; `cuff` = how much of the forearm the glove covers from the wrist up
  (0 = just the hand, 0.3 = boxing glove, 0.7 = gauntlet; a dark band marks its open end); `r` = fist radius
  (default `body.hand` + 0.3). Open and pointing hands are gloved too, and a far glove hides behind the body with its
  arm. Boxing gloves: `gloves: { mat: 'glove', cuff: 0.3, r: 3.8 }`; a falconer's gauntlet on the far hand:
  `gloves: { mat: 'leather', on: 'far', cuff: 0.7, r: 3.1 }`.

## 7. FX (airy pixels added after the outline; keep them few)
| `k` | parameters (defaults) | use |
|---|---|---|
| `arc` | `at, r, a0, a1, w (4), sy, c, c2, over` | crescent smear sweeping angle a0 -> a1 round `at`, thickest at a1; hidden where it crosses the figure unless `over: true` |
| `lines` | `at, ang (90), n (3), len (9), gap (4), c, c2` | speed lines parallel to `ang`, trailing BEHIND `at` |
| `streak` | `at, ang (90), len (10), w (3), c, c2` | solid wedge behind a thrust travelling toward `ang` |
| `blur` | `len (10)` | dash streaks pulled off the back edge of the silhouette |
| `glint` | `at, r (2), c` | four-point sparkle |
| `drop` | `at, ang (90), n (3), c, c2` | droplets flying off along `ang` |
| `dust` | `at, dir (-1 back, 1 forward), c` | puffs on the ground under `at` |
| `waves` | `at, ang (90), n (3), r (4), gap (4), spread (70), c, c2` | sound / signal arcs opening toward `ang` |
| `glow` | `at, r (6), c, over` | soft halo behind the figure (screen, lamp) |

`at` is a point spec (default: neck); colours are hex, default white. Big world effects (shockwaves, zones,
projectiles, status icons, the grabbed victim) are NOT yours: `Fx.js` draws them. Your frames show the BODY acting.

## 8. `extra(g, K, pose, phase)`: the escape hatch
Called twice per frame: `phase === 'body'` (after the torso, before the head) and `'front'` (over everything).
`g.px(x, y, hex)`, `g.rect(x, y, w, h, hex)`, `g.limb(ax, ay, ra, bx, by, rb, [4 hexes], darker)`,
`g.ball(x, y, rx, ry, [4 hexes], darker)` draw in frame pixels and get outlined. `K` holds the solved joints:
`K.R` hip, `K.W` waist, `K.N` neck base, `K.head` face centre, `K.shN/shF`, `K.armN/armF` `{ S, E, W, hand, ang }`,
`K.legN/legF` `{ h, k, a }`, `K.prop` `{ o, ang, tip }`, and `K.at(pointSpec)`. Use it for one-off bits only (a
floating badge, a stethoscope, a tail); it must work in all 45 frames, so anchor to joints, never to fixed pixels.

## 9. The 45 frames
| frames | shown when | must show |
|---|---|---|
| `idle0-3` | standing (170 ms each) | breathing loop; idle3 blinks. The character's whole identity at rest: prop visible, face readable |
| `walk0-5` | moving (95 ms each) | walk cycle; prop carried steadily |
| `l1w l1s`, `l2w l2s`, `l3w l3s` | 3-hit light chain: wind-up, strike | wind-up = clear anticipation the opposite way; strike = full extension with a smear; the prop (or fist) leads |
| `lr` | recovery after any light | settling back to guard |
| `sw0 sw1` | special wind-up, first / second half | THE telegraph: opponents must recognise the move from the silhouette alone |
| `ss0 ss1` | special active, first / second half (dash and cone specials alternate them every 90 ms) | the hit / release at full stretch; ss1 lingers 110 ms as the follow-through |
| `sh0 sh1` | grab specials only: holding the victim (alternate every 170 ms) | a 2-frame squeeze loop. The victim stands 11 px in front of your feet anchor, lifted 4-5 px. Default = ss1 |
| `sr` | special recovery | the pay-off or the stagger; for grabs it is the throw |
| `block0 block1` | guarding / absorbing a hit | prop or forearms in front; block1 recoils |
| `dodge` | dodge dash | low, leaning, blur |
| `hurt0 hurt1` | hit (alternating) | head snapped back / folded over the gut |
| `stun0 stun1` | dizzy (220 ms) | wobble, `dizzy` face (stars come from Fx) |
| `held0 held1` | grabbed by someone (140 ms) | lifted, legs kicking |
| `fall`, `down`, `getup`, `ko` | knocked into the air, lying, rising, defeated | generic is fine for everyone |
| `jump`, `jk` | airborne, jump kick | |
| `use0 use1` | doing an errand (210 ms) | fiddling with a gadget, prop hidden |
| `ride0 ride1` | sitting on the bandwagon (260 ms; runners only) | seated bounce |
| `win0 win1` | round won | celebration loop, `grin` |

A HERO must pose by hand: `sw0 sw1 ss0 ss1 sr` (plus `sh0 sh1` for grabs: birx, nye, trump, bret), `win0 win1`, and
should give personality to `held`, `stun` and idle. Runners need none (style frames are enough). Read your
special's verb in roster.md and stage it by kind: **strike** wind-up -> hit at full extension -> follow-through;
**grab** reach with open hands -> clamp -> `sh` squeeze loop -> throw; **dash / cone** (hank, jones) a 2-frame
loop in `ss0 ss1`; **area** gather in, then fling arms out; **projectile / lob** aim, release, follow; **slam**
(cuomo) crouch, airborne in `ss0`, landing in `ss1`; **counter** (rodgers) a braced stance held for 750 ms.

## 10. Caricature: a recognisable public figure in 20 x 24 px
1. Pick THREE cues and push them hard; drop the rest. In order of power: hair mass and hairline (the outline of the
   head is the likeness), glasses, brows, jaw / chin, one signature garment or colour, one prop.
2. Draw the hair silhouette first, as a solid shape. Bald dome, side part, bob, quiff, mullet, curls: if the black
   silhouette of the head is not already him or her, no face detail will save it.
3. Hairline and brow next: where the hair meets the forehead, and the brow angle (worried, stern, arched). Brows
   are 1-2 px thick and do most of the acting.
4. Eyes are tiny: white + a 1-2 px pupil, or just the glasses. The far eye is narrower. Glasses are `k` frames
   with a light lens letter; keep one lens highlight.
5. Jaw and chin give the weight: square, pointed, jowly, bearded. Stubble = two extra skin-shadow letters dithered.
6. Skin = one of the standard ramps (section 11), matched to the real person; never exaggerate skin colour or
   ethnic features. Age shows as hair colour only.
7. One signature colour on the body (scarf, tie, cans, jersey) and one prop that tells the joke.
8. Exaggerate conduct and styling, never demean a body: goofy, not cruel. No real logos, team marks or slogans.
Test: cover the body. Would a stranger name the person from the head silhouette plus the prop?

## 11. Palette rules (28 characters, one world)
- Outline ink `#14101c` is automatic. No pure black areas; white only for teeth, eye whites, glints.
- At most THREE big colour areas per character plus skin and hair; one of them saturated (the signature).
- One small team accent each: Team Fauci teal `#2ec4c6`, Team Rogan orange `#f0842c` (tie, pens, lanyard, cans,
  trim). Never a large area of the other team's accent.
- Skin ramps (hand-picked, use as is): light `['#8a4c48', '#c58a6a', '#e9b48e', '#f9d9b6']`, tan `['#7a3f36',
  '#b9775a', '#dc9d78', '#f2c29c']`, ruddy `['#7c3232', '#c06a52', '#e59a7a', '#f8c8a8']`, brown `['#4a2a26',
  '#7a4a3a', '#a06a4e', '#c68e6c']`, deep `['#2e1a1c', '#52302a', '#7a4a38', '#a06a50']`.
- Whites are cool off-whites `['#6c7ba4', '#b3c1d9', '#edf1f7', '#ffffff']`; blacks are blue-blacks `['#0b0a12',
  '#17171f', '#26262f', '#454758']`; navy suit `['#141830', '#232a4a', '#36426c', '#5364a0']`.
- The street is sidewalk `#b0a493` over asphalt `#3a3a44`: keep large areas away from both (no khaki-grey tops, no
  charcoal trousers without a lighter shoe or sole).
- Prop colours: 3-5 flat tones, light on the +v side, one dark core line; metal = cool greys `#7d8698 #9aa6ba
  #d5dcea`; gold `#ffd23f`.

## 12. Common mistakes
- Restaged a frame but kept the style's `fx`, `over`, `under`, `stretch` or `prop` (poses merge, they do not replace).
- Head rows of different lengths; an outline drawn into the bitmap; `anchor` on the chin tip (head floats) or
  `centre` left at the hat.
- Angles: 0 is DOWN, 90 forward. `prop: 0` points at the ground; `prop: null` hides.
- `fl`/`fa` are the NEAR limbs, not "front". Mixing `{ x, y }` and `[thigh, shin]` legs is fine; `hy` needs both as angles.
- A two-handed grip whose far hand cannot reach (`check` reports it): move the near hand closer to the body.
- Text, digits or logos on props and clothes: they mirror when the fighter faces left.
- Shading by hand against the light, or dithering large areas (noise at 3x).
- Posing only the pretty frames: `sh0/sh1` silently reuse `ss1`, `win` is the generic arms-up.
- A grounded `ss1` that floats: except in the `hold` style, `ss1` inherits the default uppercut's 5 px hop (`lift: 5`);
  set `lift: 0` when the follow-through stays on the street.
- A long prop or tall hat clipping in `win`, `jump`, `fall` (the check tool lists the frames).

## 13. Self-review checklist
1. `node check.mjs <key>` prints `ok` (no warnings, no clipping, no floating hands, no specks).
2. Silhouette: `lineup --sil --scale 2` for `idle0` and `ss0`: the black shape alone says who it is and what the move is.
3. `lineup` beside fauci and rogan: same scale, same light, reads on both sidewalk and asphalt at 3x.
4. Mirror: the flipX rows of `strip --anim all` look right (nothing reads backwards).
5. No stray pixels: zoom `sheet --scale 6 --crop` on idle, the special and the hurt frames.
6. Hands hold the prop in every attack frame; the prop never passes through the head by accident.
7. `faces`: all eight expressions differ visibly at 1x; the portrait is centred on the face.
8. The special reads without FX: hide the `fx` lists in your head; `sw0` alone must telegraph.
9. Content rules re-read; header comment matches what was drawn.

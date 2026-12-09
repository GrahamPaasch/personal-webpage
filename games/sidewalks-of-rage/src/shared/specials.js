// Special moves: one per hero, keyed like roster.js TYPES (Constitution III: all special-move tunables live here).
// A special spends the whole special meter. Phases: windup (the telegraph) -> active -> recover.
// Times in ms (multiples of the 25 ms step), distances in px, knock/push in px/s.
//
// kind:
//   strike      melee hitbox during `active` (reach, depth, dmg, knock, knockdown, lunge). `ko` = instant KO if it lands clean.
//               `maxTargets` caps how many fighters one swing can hit (default ATTACKS.MAX_TARGETS).
//   dash        runs forward at dashSpeed during `active`, hitting everyone on the way once. `armor` = no flinch while winding/dashing.
//               `certain` = an EXPRESS CERTAINTY charge (D11): the wind-up is hittable, the charge itself is armored and
//               immune to HEDGED, it can't turn or stop, it ends on the FIRST enemy it hits (recover), bounces off a block
//               into a `blockStagger` stun, whiffs into a long `whiffRecover` stumble, and deletes any enemy caveat cloud
//               it runs through (EVENT 'debunk').
//   grab        unblockable command grab (range). On success: holds for holdMs dealing tickDmg every tickMs, then endDmg,
//               the end effects and a throw (throwDir 1 = forward, -1 = over the shoulder; noThrow = just lets go).
//   projectile  spawns `proj` flying straight ahead.
//   lob         marks a spot on the ground (aim [min,max] px ahead, on the nearest enemy there) that goes off after `flight` ms
//               for everyone within `radius` (maxVictims). The marker is the telegraph: walk or dodge out of it.
//   slam        leaps `leap` px forward during `active` and lands with a hit on everyone within `radius`.
//   cone        hits everyone in a widening cone ahead every tickMs during `active` (`once` = each victim only once).
//   area        a burst around the caster (radius). May also leave a `zone`, buff `self`, or need eye contact (`gaze`).
//               Zones: `sixfeet` (everyone inside kept apart), `buff` (allies get `statuses`, enemies `enemy`), `caveat`
//               (the CAVEAT CLOUD, D11: enemies inside are HEDGED, see STATUS_FX.HEDGED_*).
// effects: [[status, ms], ...] applied to victims on a clean hit. Statuses: see roster.js STATUSES, plus 'stun' and 'drain'.
// ai: a hint for the bots on when to use it (see bots.js).
export const SPECIALS = {
  // ------------------------------------------------------------------ Team Fauci
  // SAFE & EFFECTIVE*: the giant jab. Rare (slow meter), loudly telegraphed, narrow, blockable (the needle bends and he is
  // staggered), dodgeable, and any hit during the wind-up stops it. If it lands clean it is an instant KO.
  fauci: { kind: 'strike', raw: true, windup: 900, active: 125, recover: 650, lunge: 560, reach: 150, depth: 26, dmg: 0, ko: true, maxTargets: 1, knock: 240, hitstun: 400, guard: 60, blockStagger: 900, ai: 'execute' },
  // PATIENCE WEARING THIN: a long armored wind-up that soaks hits, then THE MANDATE: a shockwave that grows with every hit
  // soaked and slaps masks on everyone it catches (silenced: no specials).
  biden: { kind: 'area', armor: true, windup: 1000, active: 100, recover: 450, radius: 200, dmg: 10, soak: 4, soakMax: 16, knock: 420, knockdown: true, guard: 40, effects: [['silence', 3500]], ai: 'crowd' },
  // CHIP SHOT: flicks a blinking microchip. The victim is "connected" for a while: hijacked (attacks hurt their own team).
  gates: { kind: 'projectile', windup: 325, active: 100, recover: 350, proj: { k: 'chip', speed: 560, life: 1100, dmg: 8, radius: 26, depth: 26, knock: 60, hitstun: 300, guard: 20, effects: [['hijack', 1800]] }, ai: 'ranged' },
  // SCARF OF THE DAY: lassoes with the scarf (long grab), squeezes, then tosses the victim over her shoulder.
  birx: { kind: 'grab', windup: 325, active: 125, recover: 450, range: 108, depth: 30, holdMs: 1600, tickMs: 200, tickDmg: 3, endDmg: 6, throwKnock: 380, throwDir: -1, ai: 'grab' },
  // STAY-AT-HOME ORDER: a house outline glows on the ground, then a bungalow drops on whoever is still inside: quarantined
  // (can't act, can't be hurt). He dines out meanwhile (heals a little).
  newsom: { kind: 'lob', zoneKind: 'housemark', windup: 350, active: 100, recover: 400, aim: [70, 320], flight: 550, radius: 70, maxVictims: 1, unblockable: true, noFlinch: true, effects: [['quarantine', 3400]], selfHeal: 12, ai: 'ranged' },
  // FLATTEN THE CURVE: belly-flops a foam mountain. Everyone under it is squashed flat (slow, no jump, no dodge).
  cuomo: { kind: 'slam', windup: 350, active: 450, recover: 450, leap: 170, radius: 118, dmg: 15, knock: 160, hitstun: 400, guard: 40, effects: [['flat', 2800]], ai: 'crowd' },
  // CONSIDER THE FOLLOWING: straps mask after mask over the victim's head (grab), leaving them muffled (silenced).
  nye: { kind: 'grab', windup: 275, active: 125, recover: 450, range: 74, depth: 30, holdMs: 1400, tickMs: 200, tickDmg: 3, endDmg: 4, throwKnock: 300, throwDir: 1, effects: [['silence', 4500]], ai: 'grab' },
  // EMERGENCIES ACT: stamps the nearest enemy ahead into a debit-card-shaped ice block: stunned, special meter emptied and frozen.
  trudeau: { kind: 'lob', zoneKind: 'freezemark', windup: 350, active: 100, recover: 400, aim: [60, 300], flight: 500, radius: 66, maxVictims: 1, unblockable: true, effects: [['stun', 1700], ['drain', 0], ['meterFreeze', 5000]], ai: 'ranged' },
  // EXPRESS UNCERTAINTY (D11): "Well... it's complicated." A short, hittable wind-up, then a static CAVEAT CLOUD hangs where
  // he stood: enemies inside are HEDGED (slow, slower wind-ups, can't start a special: "pending peer review").
  // Allies are unaffected. A Rodgers charge through the cloud deletes it.
  hank: { kind: 'area', windup: 400, active: 100, recover: 400, radius: 0, zone: { k: 'caveat', ms: 4500, radius: 170, enemy: ['hedged'] }, ai: 'fog' },
  // UPDATED GUIDANCE: shoves everyone away, then for a few seconds everybody in the area (both teams) is held six feet apart.
  walensky: { kind: 'area', windup: 325, active: 100, recover: 350, radius: 240, dmg: 5, knock: 480, hitstun: 250, guard: 10, zone: { k: 'sixfeet', ms: 4500, radius: 300 }, ai: 'peel' },

  // ------------------------------------------------------------------ Team Rogan
  // SPINNING BACK KICK: fast for its power, launches the victim across the street; badly unsafe if blocked or whiffed.
  // Quick enough to combo from the second basic hit.
  rogan: { kind: 'strike', windup: 250, active: 125, recover: 450, lunge: 240, reach: 124, depth: 36, dmg: 18, knock: 640, knockdown: true, hitstun: 450, guard: 45, ai: 'melee' },
  // WHAT DO YOU HAVE TO LOSE?: force-feeds a fistful of hydroxy pills (grab). The victim loses their special meter and is queasy (slow).
  trump: { kind: 'grab', windup: 300, active: 125, recover: 450, range: 68, depth: 30, holdMs: 1100, tickMs: 250, tickDmg: 3, endDmg: 8, throwKnock: 320, throwDir: 1, effects: [['slow', 3000]], drainMeter: true, ai: 'grab' },
  // FALCON STRIKE: the falcon's shadow circles a spot, then it dives.
  rfk: { kind: 'lob', zoneKind: 'skymark', windup: 350, active: 100, recover: 350, aim: [110, 520], flight: 750, radius: 84, dmg: 14, knock: 260, knockdown: true, guard: 30, ai: 'ranged' },
  // EXPRESS CERTAINTY (D11): "I've done my own research." A short wind-up, then an armored straight-line charge ("100%"):
  // heavy knockdown on the first enemy it hits. It can't turn or stop; blocked = he bounces off and is staggered; dodged or
  // whiffed = he overshoots into a long stumble. Immune to HEDGED, and it blows any caveat cloud it runs through away.
  rodgers: { kind: 'dash', certain: true, windup: 300, active: 550, recover: 350, whiffRecover: 1000, dashSpeed: 760, reach: 62, depth: 28, dmg: 15, knock: 520, knockdown: true, hitstun: 450, guard: 40, blockStagger: 900, bounce: 260, ai: 'charge' },
  // FREE AMERICA NOW: hunches over the phone, then an ALL-CAPS shockwave knocks everyone around him down.
  musk: { kind: 'area', windup: 500, active: 100, recover: 400, radius: 190, dmg: 13, knock: 560, knockdown: true, guard: 35, ai: 'crowd' },
  // BULLHORN RANT: a huge breath, then a cone of noise that leaves everyone in front dazed (stunned).
  jones: { kind: 'cone', once: true, windup: 475, active: 300, recover: 450, range: 250, depth: 64, tickMs: 100, dmg: 9, push: 260, hitstun: 250, guard: 30, effects: [['stun', 1100]], ai: 'cone' },
  // GAIN OF FUNCTION: for a while every hit he lands makes him bigger and stronger; getting hit resets the stacks.
  rand: { kind: 'area', windup: 300, active: 100, recover: 250, radius: 0, self: [['gof', 8000]], ai: 'buff' },
  // DON'T FAUCI MY FLORIDA: plants a beach umbrella. Inside the sunny circle allies are faster and heal; enemies trudge through hot sand.
  desantis: { kind: 'area', windup: 350, active: 100, recover: 350, radius: 0, zone: { k: 'buff', ms: 4500, radius: 170, statuses: ['haste', 'regen'], enemy: ['slow'] }, ai: 'zone' },
  // HORSE PASTE: squeezes the whole tube into the victim's mouth (grab). They gallop home for a while, no control.
  bret: { kind: 'grab', windup: 300, active: 125, recover: 450, range: 66, depth: 30, holdMs: 900, tickMs: 300, tickDmg: 3, endDmg: 6, noThrow: true, effects: [['horse', 3000]], ai: 'grab' },
  // MASS FORMATION PSYCHOSIS: a spiral spreads around him; when it completes, every enemy inside who is LOOKING at him is
  // hypnotised (stunned). Look away, block, or leave.
  malone: { kind: 'area', gaze: true, windup: 650, active: 100, recover: 400, radius: 210, dmg: 4, knock: 0, hitstun: 200, guard: 20, effects: [['stun', 1700]], ai: 'gaze' }
};

// GAIN OF FUNCTION stacks (rand).
export const GOF = { MAX: 5, PER_STACK: 0.25, REACH: 0.04 }; // per stack: damage and reach ("bigger and stronger")

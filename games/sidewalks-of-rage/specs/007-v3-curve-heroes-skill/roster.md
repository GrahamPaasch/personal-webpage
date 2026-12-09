# Roster v3 (locked 2026-12-08)

Keys are the wire ids (`src/shared/roster.js`), the art file names (`src/art/chars/<key>.js`) and the text keys
(`src/content/satire.js`). Display names are parody names. Stats: `roster.js`. Special-move numbers: `specials.js`.
Visual cues and verified source moments: `~/claude/sidewalks-v3/research/roster-{fauci,rogan}.json`.

Content rules (binding): roast public conduct and statements only. No slurs, no sexual content, nothing about deaths
or illness outcomes of real people, ethnicity, religion, gender or disability. Per-person "avoid" notes are in the
research files and are binding too.

## Team Fauci heroes
| key | caricature of | working name | basic-attack prop | special | what it does (one verb) |
|---|---|---|---|---|---|
| `fauci` | Anthony Fauci | DOC FAUXCI | giant syringe held like a lance | SAFE & EFFECTIVE* | **Instant-KO jab.** Long loud wind-up, narrow lane. Block it and the needle bends (he is staggered); dodge it; hit him first. Slow to charge. |
| `biden` | Joe Biden | JOE MANDATE | ice-cream cone | PATIENCE WEARING THIN | **Armored burst.** Soaks hits while winding up, then THE MANDATE shockwave: bigger for each hit soaked, masks everyone it hits (no specials). |
| `gates` | Bill Gates | PILL GATES | giant mouse-cursor arrow | CHIP SHOT | **Projectile.** A blinking microchip; the victim is "connected" and their attacks hurt their own team for 3 s. |
| `birx` | Deborah Birx | DR. SCARF-ACE | scarf snap + chart pointer | SCARF OF THE DAY | **Long grab.** Lassoes with the scarf, squeezes, tosses the victim over her shoulder. |
| `newsom` | Gavin Newsom | GAVIN GELSOM | silver serving tray + cloche | STAY-AT-HOME ORDER | **Trap.** A house outline glows, then a bungalow drops: quarantined (can't act, can't be hurt). He heals (dinner out). |
| `cuomo` | Andrew Cuomo | GOV. POWERPOINT | roll-up projector screen + clicker | FLATTEN THE CURVE | **Leap slam.** Belly-flops a green foam mountain; everyone under it is squashed flat (slow, no jump, no dodge). |
| `nye` | Bill Nye | BILL WHY | bubbling flask + candle | CONSIDER THE FOLLOWING | **Grab.** Straps mask after mask over the victim's head; they stay muffled (no specials). |
| `trudeau` | Justin Trudeau | JUSTIN TRUDOUGH | hockey stick | EMERGENCIES ACT | **Ranged stun.** Stamps the nearest enemy into a debit-card ice block: stunned, special meter emptied and frozen. |
| `hank` | Hank Green | HANK GREENSCREEN | ring light on a tripod | EXPRESS UNCERTAINTY | **Zone.** "Well... it's complicated." A static CAVEAT CLOUD: enemies inside are HEDGED (slow, slower wind-ups, can't start a special). Pairs with Rodgers' EXPRESS CERTAINTY (D11). |
| `walensky` | Rochelle Walensky | DR. SUBJECT-TO-CHANGE | measuring-tape whip + clipboard | UPDATED GUIDANCE | **Area.** Shoves everyone back, then everybody nearby (both teams) is held six feet apart for a few seconds. |

## Team Rogan heroes
| key | caricature of | working name | basic-attack prop | special | what it does (one verb) |
|---|---|---|---|---|---|
| `rogan` | Joe Rogan | JOE BROGAN | fists and shins | SPINNING BACK KICK | **Power strike.** Fast, launches the victim across the street; combos from the second hit; very unsafe if blocked. |
| `trump` | Donald Trump | DONALD THUMP | golf driver | WHAT DO YOU HAVE TO LOSE? | **Grab.** Force-feeds a fistful of hydroxy pills: the victim loses their special meter and is queasy (slow). |
| `rfk` | Robert F. Kennedy Jr. | RF-KO JR. | doorstop hardcover book | FALCON STRIKE | **Sky strike.** The falcon's shadow circles a spot on the ground, then it dives. |
| `rodgers` | Aaron Rodgers | AARON DODGERS | football | EXPRESS CERTAINTY | **Armored charge.** "I've done my own research. 100%." Straight-line bull rush, heavy knockdown; staggered if blocked, long stumble if dodged; immune to HEDGED and blows caveat clouds away (D11). |
| `musk` | Elon Musk | ELON MUST-POST | glowing phone | FREE AMERICA NOW | **Area knockdown.** Hunches over the phone, then an ALL-CAPS shockwave flattens everyone around him. |
| `jones` | Alex Jones | ALEX MEGAPHONES | megaphone | BULLHORN RANT | **Cone stun.** A huge red-faced breath, then a cone of noise that leaves everyone in front dazed. |
| `rand` | Rand Paul | RAND BRAWL | rolled hearing transcript | GAIN OF FUNCTION | **Self buff.** For 8 s every hit he lands makes him bigger and stronger; getting hit resets it. |
| `desantis` | Ron DeSantis | RON DEBOOTSIS | folded beach umbrella | DON'T FAUCI MY FLORIDA | **Zone.** Plants the umbrella: allies inside are faster and heal, enemies trudge through hot sand. |
| `bret` | Bret Weinstein | PROF. HORSEPASTE | hobby horse used as a staff | HORSE PASTE | **Grab.** Squeezes the whole tube in; the victim gallops home with a horse head, no control, for 3 s. |
| `malone` | Robert Malone | DR. MASS FORMATION | gold pocket watch on a chain | MASS FORMATION PSYCHOSIS | **Gaze stun.** A spiral spreads; whoever is inside AND looking at him when it completes is hypnotised. |

## Runners (rank and file; fast, fragile, no special; errands 2.5x faster; only they ride the bandwagon)
| key | name | look (from v2) |
|---|---|---|
| `f_checker` | FACT CHECKER | navy blazer, khakis, lanyard, floating blue checkmark badge, rubber stamp |
| `f_enforcer` | 6-FT ENFORCER | hi-vis vest over teal scrubs, two masks + face shield, yellow yardstick |
| `f_reviewer` | REVIEWER 2 | tweed jacket, mustard tie, wild grey side-hair, rolled journal |
| `f_dashboard` | DASHBOARD GUY | grey quarter-zip, headset, glowing laptop with a red rising chart |
| `r_substack` | PAYWALL DOC | scrubs under a leather jacket, aviators, stethoscope |
| `r_carnivore` | CARNIVORE CARL | sunburnt, red tank top, camo shorts, backwards cap, ribeye |
| `r_plunger` | COLD PLUNGER | blue skin, beanie, swim trunks, towel, kettlebell |
| `r_promo` | PROMO CODE BRO | black hoodie, giant orange headphones, shaker bottle, podcast mic |

A runner who completes 3 errands can press SPECIAL to be **promoted** into a hero ("got verified" / "started a podcast").

## Errand props (4 per team; `kind` = the pickup buff)
| team | kind | prop | errand names that rotate on it |
|---|---|---|---|
| Fauci | 0 heal | rapid-test kiosk | TAKE RAPID TEST · SHOW VAX PASS |
| Fauci | 1 special meter | pop-up vaccine tent | GET THE JAB · GET BOOSTED |
| Fauci | 2 speed | hand-sanitizer station | SANITIZE EVERYTHING · STAND ON DOTS |
| Fauci | 3 damage | mask dispenser on a lamppost | MASK UP · FACT-CHECK THE FLYER |
| Rogan | 0 heal | feed-store pallet | TAKE THE HORSE PASTE · BUY THE SUPPLEMENTS |
| Rogan | 1 special meter | phone kiosk / shop-window TV | UPVOTE THE POST · WATCH THE PODCAST · DO YOUR OWN RESEARCH |
| Rogan | 2 speed | bodega ice freezer | COLD PLUNGE · TRUCK SELFIE RANT |
| Rogan | 3 damage | hot-dog cart | START CARNIVORE DIET · SIGN THE DECLARATION |

## The bandwagon
A literal band wagon parked mid-street with a small brass band on it. A runner who stands still at its bench hops on;
it rolls toward the enemy HQ and the band plays that team's tune. Only a HEAVY hit (a chain finisher, a jump kick or a special) knocks the rider off (D9). Reaching the enemy HQ
wins the round ("everyone agrees now").

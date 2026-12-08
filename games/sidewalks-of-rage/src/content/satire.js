// Satire content (written with a Fable 5.2 creative pass; see specs/006). Bot entries map to
// shared/roster.js keys via `key`. Keep strings short: they're sized for on-screen space.
export const SATIRE = {
  "title": "SIDEWALKS OF RAGE",
  "tagline": "Two sides. One street. Zero minds changed.",
  "factions": {
    "fauci": {
      "name": "TEAM FAUCI",
      "motto": "The science is settled. Until Tuesday."
    },
    "rogan": {
      "name": "TEAM ROGAN",
      "motto": "Not a doctor, but I have a podcast."
    }
  },
  "players": {
    "fauci": {
      "name": "DOC FAUXCI",
      "light": "JAB JAB BOOSTER",
      "special": "GAIN OF FUNCTION",
      "quips": [
        "I represent science. You got hit.",
        "Six feet back. I made that up.",
        "Attacking me is attacking science.",
        "That was peer reviewed. By me.",
        "Guidance updated: stay down.",
        "Two masks. One knockout.",
        "Check my emails. Actually, don't.",
        "Pre-pardoned for that one."
      ]
    },
    "rogan": {
      "name": "JOE BROGAN",
      "light": "JUST ASKING JABS",
      "special": "3-HOUR HAYMAKER",
      "quips": [
        "Jamie, pull up that knockout.",
        "I'm not a doctor, but you're out.",
        "Just asking questions. With fists.",
        "You got knocked out. Look into it.",
        "Out cold? It's entirely possible.",
        "Did my own research on your jaw.",
        "A chimp would've hit you harder.",
        "Have you ever tried elk, man?"
      ]
    }
  },
  "bots": {
    "fauci": [
      {
        "id": "fact_checker",
        "name": "FACT CHECKER",
        "weapon": "rubber stamp",
        "look": "Navy blazer, khakis, lanyard, and a huge sky-blue checkmark badge floating over the head; red-inked stamp in hand.",
        "quips": [
          "Rated: Mostly Punched.",
          "Missing context: my fist.",
          "Four Pinocchios, pal.",
          "This claim is disputed."
        ],
        "key": "f1"
      },
      {
        "id": "distance_enforcer",
        "name": "6-FT ENFORCER",
        "weapon": "yardstick",
        "look": "Hi-vis yellow vest over teal scrubs, two stacked masks plus a face shield, carries a long yellow measuring stick.",
        "quips": [
          "Six feet! SIX FEET!",
          "Mask goes OVER the nose.",
          "Follow the floor arrows!",
          "Outdoors too. Just in case."
        ],
        "key": "f2"
      },
      {
        "id": "peer_reviewer",
        "name": "REVIEWER 2",
        "weapon": "rolled journal",
        "look": "Brown tweed jacket with elbow patches, mustard tie, wild grey side-hair, half-moon glasses, red pen behind the ear.",
        "quips": [
          "Reject. Major revisions.",
          "That's just a preprint.",
          "Cite me or else.",
          "Not peer reviewed!"
        ],
        "key": "f3"
      },
      {
        "id": "dashboard_analyst",
        "name": "DASHBOARD GUY",
        "weapon": "laptop",
        "look": "Grey quarter-zip, lanyard, big headset, open laptop whose screen glows with a tiny red rising line chart.",
        "quips": [
          "Follow the data!",
          "My model predicted this.",
          "Your curve is flattened.",
          "Updating the dashboard."
        ],
        "key": "f4"
      }
    ],
    "rogan": [
      {
        "id": "substack_doc",
        "name": "SUBSTACK DOC",
        "weapon": "stethoscope",
        "look": "Faded green scrubs under a brown leather jacket, aviator shades, orange bookmark badge on the chest, swings a stethoscope.",
        "quips": [
          "They silenced me! Subscribe.",
          "Truth is $8 a month.",
          "Banned on four platforms.",
          "Paid subscribers saw this."
        ],
        "key": "r1"
      },
      {
        "id": "carnivore_bro",
        "name": "CARNIVORE CARL",
        "weapon": "ribeye",
        "look": "Sunburnt, huge chest in a tight red tank top, camo shorts, backwards cap, swings a bone-in ribeye like a club.",
        "quips": [
          "Seed oils did this to you.",
          "Vegetables are a psyop.",
          "Butter is a pre-workout.",
          "Raw liver. Every day."
        ],
        "key": "r2"
      },
      {
        "id": "cold_plunger",
        "name": "COLD PLUNGER",
        "weapon": "kettlebell",
        "look": "Blue-tinted skin, black beanie, swim trunks, white towel round the neck, frost sparkles, kettlebell in one fist.",
        "quips": [
          "Day 400 of cold plunge.",
          "Up at 4 AM. You?",
          "Sauna, then violence.",
          "Breathe through the pain!"
        ],
        "key": "r3"
      },
      {
        "id": "promo_code_bro",
        "name": "PROMO CODE BRO",
        "weapon": "mic",
        "look": "Black hoodie, big orange headphones, patchy beard, green-powder shaker clipped to the belt, chunky podcast mic.",
        "quips": [
          "Use code PUNCH for 20%.",
          "But first, our sponsor.",
          "75 vitamins. One fist.",
          "This mattress changed me."
        ],
        "key": "r4"
      }
    ]
  },
  "billboards": [
    "TRUST THE SCIENCE (v14.2)",
    "IVERMECTIN: ASK YOUR VET",
    "DAY 2,461 OF 15 DAYS",
    "RAW MILK: UDDERLY UNTESTED",
    "PLEXIGLASS. IT'S SOMETHING.",
    "USE CODE BRO FOR 20% OFF",
    "MASKS: NO. WAIT, YES. TWO.",
    "SEED OILS ARE WATCHING YOU",
    "THIS AD WAS FACT-CHECKED",
    "DID MY OWN RESEARCH: 1 VIDEO",
    "6 FEET APART (SOURCE: VIBES)",
    "GREEN POWDER. TASTES: LAWN.",
    "NEW GUIDANCE DROPS FRIDAY",
    "COLD PLUNGE YOUR PROBLEMS",
    "MISINFORMATION? REPORT A BRO",
    "3 HOURS. NO NOTES. NO EDITS."
  ],
  "storefronts": [
    "PLEXI PALACE",
    "RAW MILK BAR",
    "BOOSTER BAR",
    "ELK & CO.",
    "MASK DEPOT",
    "PLUNGE & SAUNA",
    "PEER REVIEWED",
    "BRO SCIENCE",
    "FACT CHECK 24H",
    "SUBSTACK SHACK",
    "SWAB 'N' GO",
    "RED LIGHT SPA"
  ],
  "roundWin": {
    "fauci": [
      "SCIENCE WINS. GUIDANCE MAY CHANGE.",
      "CURVE FLATTENED. SO WERE THE BROS.",
      "FACT CHECK: TRUE. THEY GOT WRECKED.",
      "EXPERTS RIGHT FOR ONCE, EXPERTS SAY"
    ],
    "rogan": [
      "PODCAST BEATS PEER REVIEW IN 3 HOURS",
      "BROS WIN. RESEARCH: STILL THEIR OWN.",
      "JUST ASKED QUESTIONS. GOT ANSWERS.",
      "VICTORY BROUGHT TO YOU BY ELK MEAT"
    ]
  },
  "hud": {
    "line": "THE DISCOURSE",
    "you": "YOU",
    "ko": "RATIOED",
    "join": "Drafted to the smaller team. No refunds."
  },
  "titleBlurb": [
    "You get drafted to whichever team is smaller.",
    "Every hit shoves the line. KOs shove it harder.",
    "Log off anytime. The argument never does."
  ],
  "bubbles": {
    "fauci": [
      "Trust the science!",
      "Source? SOURCE?",
      "That's misinformation!",
      "Follow the data!",
      "Mask UP!",
      "Six feet, sir!",
      "Listen to experts!",
      "I'm reporting you.",
      "Per new guidance...",
      "A thread. 1/47"
    ],
    "rogan": [
      "Do your own research!",
      "Just asking!",
      "Look into it!",
      "Pull that up, Jamie!",
      "Seed oils, bro!",
      "That's crazy, man.",
      "Big Pharma shill!",
      "Wake up, sheeple!",
      "Free speech, baby!",
      "Eat a steak!"
    ]
  }
};

// type key -> display info
export const TYPE_INFO = {
  fauci: { name: SATIRE.players.fauci.name, quips: SATIRE.players.fauci.quips },
  rogan: { name: SATIRE.players.rogan.name, quips: SATIRE.players.rogan.quips }
};
for (const fac of ['fauci', 'rogan']) {
  for (const b of SATIRE.bots[fac]) TYPE_INFO[b.key] = { name: b.name, quips: b.quips, weapon: b.weapon };
}

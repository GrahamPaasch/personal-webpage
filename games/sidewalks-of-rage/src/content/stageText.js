// Every joke painted into the street, as data. Writers edit this file; art code only reads it
// (through src/art/stage/text.js, which cycles through each list and falls back to built-in
// defaults when a list is empty, so any list length is safe).
//
// Self-contained on purpose: no imports. Seeded with the v2 jokes plus new ones for v3.
//
// The pixel font is 3x5, CAPITALS only, 4 px per character.
// Characters available: A-Z 0-9 space . , ! ? - ' & % $ : ( ) / # + "
// House rules: satire of public conduct only. No slurs, nothing sexual, nothing about deaths,
// ethnicity or religion. Real businesses get parody names.
//
// Where each list is painted:
//   billboards     rooftop billboards on the rear row, big boards on the mid blocks, and the
//                  banner plane in the sky.                                   max 30 characters
//   storefronts    shop signs, in street order west -> east for each third.   max 14 characters
//                  Entries 1-4 are the four ground-floor shops of that third (the art of each
//                  slot is themed, see the comments); entries 5+ are upstairs businesses and
//                  small signs further back.
//   windowSigns    cards taped inside shop windows and doors.                 max 16 characters
//   posters        wall posters, flyers, cinema one-sheets.                   max 14 characters
//   ticker         scrolling LED news ticker on the jumbotron.                max 64 characters
//   floorStickers  decals on the sidewalk.                                    max 12 characters
export const STAGE_TEXT = {
  billboards: [
    'TRUST THE SCIENCE (V14.2)',
    'IVERMECTIN: ASK YOUR VET',
    'DAY 2,461 OF 15 DAYS',
    'RAW MILK: UDDERLY UNTESTED',
    "PLEXIGLASS. IT'S SOMETHING.",
    'USE CODE BRO FOR 20% OFF',
    'MASKS: NO. WAIT, YES. TWO.',
    'SEED OILS ARE WATCHING YOU',
    'THIS AD WAS FACT-CHECKED',
    'DID MY OWN RESEARCH: 1 VIDEO',
    '6 FEET APART (SOURCE: VIBES)',
    'GREEN POWDER. TASTES: LAWN.',
    'NEW GUIDANCE DROPS FRIDAY',
    'COLD PLUNGE YOUR PROBLEMS',
    'MISINFORMATION? REPORT A BRO',
    '3 HOURS. NO NOTES. NO EDITS.',
    'EXPONENTIAL? ASK A LILY PAD',
    'YOU ARE HERE (ON THE CURVE)',
    'CASES OF BEING WRONG: DOUBLING',
    'WEEK 312 OF TWO WEEKS',
    'ALONE TOGETHER (TERMS APPLY)',
    'UNPRECEDENTED TIMES. AGAIN.',
    'SLOW THE SPREAD OF TAKES',
    'THIS AD IS NOT MEDICAL ADVICE'
  ],

  storefronts: {
    // west third, Institute side. Slots: plexiglass shop, booster bar, mask shop, fact-check desk.
    fauci: ['PLEXI PALACE', 'BOOSTER BAR', 'MASK DEPOT', 'FACT CHECK 24H', 'PEER REVIEWED', 'TRACK & TRACE'],
    // middle: 2020-21 nostalgia. Slots: toilet-paper vault, closed cinema, drive-thru test lot, bakery.
    neutral: ['T.P. EMPORIUM', 'THE BIG SCREEN', "SWAB 'N' GO", 'SOURDOUGH CO.', 'HOME GYM', 'MUTE ROOM'],
    // east third, Studio side. Slots: raw milk bar, elk outfitter, plunge + sauna, supplement shop.
    rogan: ['RAW MILK BAR', 'ELK & CO.', 'PLUNGE & SAUNA', 'BRO SCIENCE', 'STACK SHACK', 'RED LIGHT SPA']
  },

  windowSigns: [
    'OPEN-ISH', 'CURBSIDE ONLY', 'NOW 40% GLARE', 'ASK ABOUT V6', 'DOUBLE-MASK MON', 'MOSTLY OPEN', 'TRUE-ISH',
    'LIMIT 1 ROLL', 'SOLD OUT', 'BACK IN 14 DAYS', 'WAIT: 6 HRS', 'STARTERS $8', "YOU'RE ON MUTE",
    'ASK YOUR COW', 'ELK. MORE ELK.', '38 DEGREES', 'POWDER POWDER', 'SOURCE: TRUST ME', 'CASH IS LAVA', 'ESSENTIAL BIZ'
  ],

  posters: [
    'WASH UR HANDS', 'STAY 6 FT BACK', 'HEROES INSIDE', 'STONKS GO UP', 'FOR LEASE', 'CITATION PLS', 'WENT REMOTE',
    'TIGER DOC 9', 'BREAD: A FILM', 'MUTED: A FILM', 'LOST: NUANCE', 'TRUST ME BRO', 'V15 OUT NOW', 'QUARANTINIS',
    'PURE-ISH $40', 'BAND NIGHT'
  ],

  ticker: [
    'BREAKING: CURVE REFUSES TO COMMENT',
    'EXPERTS SAY EXPERTS SAY',
    'OPINIONS NOW DOUBLING EVERY 3 DAYS',
    'LOCAL MAN FINISHES RESEARCH. IT WAS ONE VIDEO.',
    'GUIDANCE UPDATED. PREVIOUS GUIDANCE NEVER HAPPENED.',
    'R-VALUE OF THIS ARGUMENT: 4.7 AND RISING',
    'PODCAST ENTERS HOUR 9. HOST STILL JUST ASKING.',
    'STUDY FINDS STUDIES INCONCLUSIVE',
    'CURVE FLAT. SUSPICIOUSLY FLAT.',
    'EXPONENTIAL GROWTH EXPLAINED AGAIN, EXPONENTIALLY'
  ],

  floorStickers: ['STAND HERE', 'NOT HERE', '6 FT', '5.9 FT?', 'ARROWS ONLY', 'ONE WAY', 'OTHER WAY', 'WAIT HERE']
};

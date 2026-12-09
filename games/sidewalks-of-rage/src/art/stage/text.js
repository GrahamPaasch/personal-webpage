// Safe access to the street's words (src/content/stageText.js). Painters use `env.T`, never the
// raw data: every getter cycles through its list, so any list length works, and an empty or
// missing list falls back to the built-in defaults below. Shared, read-only for painters.
import { pixelTextWidth } from '../pixel.js';
import { STAGE_TEXT } from '../../content/stageText.js';
import { SLOTS } from './layout.js';

// Art-owned lettering: the two HQ set pieces and the street signs. These are part of the
// architecture, not of the joke lists.
export const SET = {
  institute: { name: 'INSTITUTE OF EXPERTISE', team: 'TEAM FAUCI', plaque: 'EST. 15 DAYS AGO', podium: 'BRIEFING' },
  studio: { name: 'THE STUDIO', onAir: 'ON AIR', team: 'TEAM ROGAN' },
  streets: { streetW: 'PEER REVIEW LN', streetE: 'DO YOUR OWN RD' }
};
// Sign colour of each storefront slot (a palette NEON key). The ground reuses it for wet reflections.
export const SLOT_NEON = {
  plexi: 'cyan', booster: 'mint', mask: 'blue', factcheck: 'green', tp: 'white', cinema: 'amber',
  lot: 'mint', bakery: 'yellow', rawmilk: 'white', elk: 'amber', plunge: 'cyan', bro: 'pink'
};

const FALLBACK = {
  billboards: ['TRUST THE SCIENCE (V14.2)', 'DID MY OWN RESEARCH: 1 VIDEO', 'DAY 2,461 OF 15 DAYS', '3 HOURS. NO NOTES. NO EDITS.'],
  storefronts: {
    fauci: ['PLEXI PALACE', 'BOOSTER BAR', 'MASK DEPOT', 'FACT CHECK 24H'],
    neutral: ['T.P. EMPORIUM', 'THE BIG SCREEN', "SWAB 'N' GO", 'SOURDOUGH CO.'],
    rogan: ['RAW MILK BAR', 'ELK & CO.', 'PLUNGE & SAUNA', 'BRO SCIENCE']
  },
  upstairs: { booster: 'PEER REVIEWED', factcheck: 'TRACK & TRACE', cinema: 'HOME GYM', bakery: 'MUTE ROOM', elk: 'STACK SHACK', plunge: 'RED LIGHT SPA' },
  windowSigns: ['OPEN-ISH', 'CURBSIDE ONLY', 'SOLD OUT', 'BACK IN 14 DAYS'],
  posters: ['WASH UR HANDS', 'CITATION PLS', 'FOR LEASE', 'TRUST ME BRO'],
  ticker: ['BREAKING: CURVE REFUSES TO COMMENT', 'EXPERTS SAY EXPERTS SAY'],
  floorStickers: ['STAND HERE', 'NOT HERE', '6 FT']
};

const clean = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string' && s.trim().length).map((s) => s.trim().toUpperCase()) : []);
const or = (list, d) => (list.length ? list : d);
const cyc = (list, i) => list[((Math.floor(i) % list.length) + list.length) % list.length];

// Greedy word wrap to at most maxChars per line; a single over-long word is cut. maxLines 0 = no cap.
export function wrap(text, maxChars, maxLines = 0) {
  const lines = [];
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const w = word.slice(0, maxChars); const cur = lines[lines.length - 1];
    if (cur !== undefined && (`${cur} ${w}`).length <= maxChars) lines[lines.length - 1] = `${cur} ${w}`; else lines.push(w);
  }
  if (!lines.length) lines.push('');
  return maxLines && lines.length > maxLines ? lines.slice(0, maxLines) : lines;
}
// Cut a line so it fits a pixel width at a font scale (never returns an over-wide string).
export function fit(text, widthPx, scale = 1) {
  let s = String(text);
  while (s.length > 1 && pixelTextWidth(s, scale) > widthPx) s = s.slice(0, -1).trimEnd();
  return s;
}

export function makeText(raw = STAGE_TEXT) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const sf = src.storefronts && typeof src.storefronts === 'object' ? src.storefronts : {};
  const data = {
    billboards: or(clean(src.billboards), FALLBACK.billboards),
    storefronts: {
      fauci: or(clean(sf.fauci), FALLBACK.storefronts.fauci),
      neutral: or(clean(sf.neutral), FALLBACK.storefronts.neutral),
      rogan: or(clean(sf.rogan), FALLBACK.storefronts.rogan)
    },
    windowSigns: or(clean(src.windowSigns), FALLBACK.windowSigns),
    posters: or(clean(src.posters), FALLBACK.posters),
    ticker: or(clean(src.ticker), FALLBACK.ticker),
    floorStickers: or(clean(src.floorStickers), FALLBACK.floorStickers)
  };
  const named = SLOTS.filter((s) => s.kind === 'shop' || s.kind === 'lot'); // slots that carry a shop name
  const shopCache = {};
  const T = {
    data,
    billboard: (i) => cyc(data.billboards, i),
    storefront: (side, i) => cyc(data.storefronts[side] || data.storefronts.neutral, i),
    windowSign: (i) => cyc(data.windowSigns, i),
    poster: (i) => cyc(data.posters, i),
    ticker: (i) => cyc(data.ticker, i),
    floorSticker: (i) => cyc(data.floorStickers, i),
    hq: SET, // T.hq.institute.name, T.hq.studio.onAir ...
    street: (id) => SET.streets[id] || '',
    // Everything written on one storefront slot. name = the Nth name of its third (N = the slot's
    // order in that third); upstairs = the names after the ground-floor ones, else a default.
    shop(id) {
      if (shopCache[id]) return shopCache[id];
      const s = named.find((q) => q.id === id);
      if (!s) return (shopCache[id] = { name: String(id).toUpperCase(), upstairs: '', cards: [T.windowSign(0), T.windowSign(1)], poster: T.poster(0), neon: 'white', side: 'neutral' });
      const mates = named.filter((q) => q.side === s.side); const k = mates.indexOf(s);
      const list = data.storefronts[s.side] || data.storefronts.neutral;
      const two = mates.filter((q) => q.storeys === 2); const j = two.indexOf(s);
      const up = j < 0 ? '' : (list.length > mates.length + j ? list[mates.length + j] : (FALLBACK.upstairs[id] || ''));
      const n = named.indexOf(s);
      return (shopCache[id] = { name: cyc(list, k), upstairs: up, cards: [T.windowSign(n * 2), T.windowSign(n * 2 + 1)], poster: T.poster(n), neon: SLOT_NEON[id] || 'white', side: s.side });
    },
    // Lines for the banner plane: billboard jokes, starting where the rooftops are least likely to be.
    skyBanners(max = 6) {
      const out = [];
      for (let i = 0; i < data.billboards.length && out.length < max; i += 1) {
        const line = cyc(data.billboards, data.billboards.length - 1 - i * 3).slice(0, 38);
        if (!out.includes(line)) out.push(line);
      }
      return out;
    },
    wrap, fit
  };
  return T;
}

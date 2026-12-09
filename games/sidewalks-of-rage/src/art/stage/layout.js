// The street plan: every measurement the stage packages share. All numbers are ART pixels
// (1 art px = 3 world/screen px) unless a name says otherwise. Shared, read-only for painters.
// The full plan with the jokes is in specs/007-v3-curve-heroes-skill/stage-bible.md.

export const PX = 3;
export const VIEW_W = 320;
export const VIEW_H = 180;
export const WORLD_W = 3840; // world px. The plan below is authored for exactly this width.
export const ART_W = WORLD_W / PX; // 1280
export const TRAVEL = ART_W - VIEW_W; // 960: camera travel in art px

// Horizontal bands of the frame (y, top = 0).
export const Y = {
  HUD: 22, // the HUD bar covers y < 22: nothing must-see above this line
  ROOF_HQ: 24, // tallest silhouette allowed on the storefront row (HQ set pieces only)
  ROOF_2: 32, // typical two-storey roofline
  ROOF_1: 58, // typical single-storey parapet: the sky and the city show above it
  SIGN_TOP: 62, // shop-sign band: the jokes live here, above the fighters' heads
  SIGN_BOTTOM: 73,
  AWNING_TOP: 73,
  AWNING_BOTTOM: 81,
  SHOP_TOP: 80, // shop glass / door band
  SILL: 107,
  SIDEWALK: 113, // building base line
  WALK_TOP: 120, // walkable band (fighters' feet) starts: front strip of the sidewalk
  CURB: 139, // curb top edge
  STREET: 143, // asphalt starts
  WALK_BOTTOM: 176, // walkable band ends
  H: 180
};

// Layer stack, back to front. f = parallax factor (1 = moves with the street).
// haze = automatic aerial-perspective tint applied by the framework after the painter returns.
export const LAYERS = {
  sky: { f: 0.25, depth: -100 },
  stars: { f: 0.03, depth: -99 },
  cloudFar: { f: 0.06, depth: -96, tile: 480, drift: 0.35 },
  cloudNear: { f: 0.11, depth: -93, tile: 640, drift: 1.1 },
  far: { f: 0.16, depth: -80, haze: 0.6, hazeTop: 0.34 },
  mid: { f: 0.34, depth: -60, haze: 0.36, hazeTop: 0.14 },
  rear: { f: 0.62, depth: -40, haze: 0.17, hazeTop: 0.04 },
  near: { f: 1, depth: -20, haze: 0 },
  ground: { f: 1, depth: -10, haze: 0 },
  fore: { f: 1.35, depth: 1700, haze: 0 }
};
export const layerW = (f) => Math.ceil(VIEW_W + TRAVEL * f); // canvas width needed for factor f
// A thing that should sit "behind" world art x on a layer with factor f is painted at toLayerX(x, f)
// (the two line up when that world x is at the centre of the screen).
export const toLayerX = (worldX, f) => (worldX - VIEW_W / 2) * f + VIEW_W / 2;
export const toWorldX = (layerX, f) => (layerX - VIEW_W / 2) / f + VIEW_W / 2;
// West -> east position 0..1 of a pixel column of a layer canvas (drives the teal -> neutral ->
// ember shift). It is simply the position across that canvas, for every layer including the sky:
// so whatever shares a screen column also shares a mood, and distant layers show the dawn coming
// on the right of the frame before the street itself gets there.
export const tOf = (layerX, f) => Math.min(1, Math.max(0, layerX / (layerW(f) - 1)));

// Storefront row, west -> east. `roof` = y of the roofline; `storeys` 1 leaves a sky window above.
// nearWest.js owns x < SEAM, nearEast.js owns x >= SEAM.
export const SEAM = 640;
export const SLOTS = [
  { id: 'institute', x: 0, w: 152, kind: 'hq', side: 'fauci', roof: 24 },
  { id: 'alleyW', x: 152, w: 8, kind: 'alley', side: 'fauci', roof: 113 },
  { id: 'plexi', x: 160, w: 76, kind: 'shop', side: 'fauci', storeys: 1, roof: 58 },
  { id: 'booster', x: 236, w: 78, kind: 'shop', side: 'fauci', storeys: 2, roof: 32 },
  { id: 'mask', x: 314, w: 72, kind: 'shop', side: 'fauci', storeys: 1, roof: 60 },
  { id: 'factcheck', x: 386, w: 76, kind: 'shop', side: 'fauci', storeys: 2, roof: 36 },
  { id: 'streetW', x: 462, w: 32, kind: 'street', side: 'neutral', roof: 113 },
  { id: 'tp', x: 494, w: 68, kind: 'shop', side: 'neutral', storeys: 1, roof: 58 },
  { id: 'cinema', x: 562, w: 78, kind: 'shop', side: 'neutral', storeys: 2, roof: 30 },
  { id: 'lot', x: 640, w: 84, kind: 'lot', side: 'neutral', roof: 92 },
  { id: 'bakery', x: 724, w: 62, kind: 'shop', side: 'neutral', storeys: 2, roof: 38 },
  { id: 'streetE', x: 786, w: 32, kind: 'street', side: 'neutral', roof: 113 },
  { id: 'rawmilk', x: 818, w: 76, kind: 'shop', side: 'rogan', storeys: 1, roof: 58 },
  { id: 'elk', x: 894, w: 78, kind: 'shop', side: 'rogan', storeys: 2, roof: 34 },
  { id: 'plunge', x: 972, w: 74, kind: 'shop', side: 'rogan', storeys: 2, roof: 32 },
  { id: 'bro', x: 1046, w: 74, kind: 'shop', side: 'rogan', storeys: 1, roof: 60 },
  { id: 'alleyE', x: 1120, w: 8, kind: 'alley', side: 'rogan', roof: 113 },
  { id: 'studio', x: 1128, w: 152, kind: 'hq', side: 'rogan', roof: 24 }
];
export const slot = (id) => SLOTS.find((s) => s.id === id);

// Street lamps stand on the BACK strip of the sidewalk (base y 118), never in the walkable band.
// Head = light source position. `flicker` names a pattern in lighting.js.
export const LAMPS = [
  { x: 156, arm: 1, headY: 50, kind: 'led', flicker: 'lamp' },
  { x: 314, arm: 1, headY: 50, kind: 'led', flicker: 'lamp' },
  { x: 458, arm: -1, headY: 50, kind: 'led', flicker: 'lamp' },
  { x: 640, arm: 1, headY: 52, kind: 'globe', flicker: 'lampBad' },
  { x: 822, arm: 1, headY: 50, kind: 'sodium', flicker: 'lamp' },
  { x: 972, arm: 1, headY: 50, kind: 'sodium', flicker: 'lamp' },
  { x: 1124, arm: -1, headY: 50, kind: 'sodium', flicker: 'lamp' }
];
export const lampHead = (l) => ({ x: l.x + l.arm * 9, y: l.headY });

// Standing water (the street is wet: reflections are motivated here and only here).
// Gutter runs the whole curb; puddles are shallow sheets in the asphalt.
export const GUTTER = { y: 143, h: 3 };
export const PUDDLES = [
  { x: 96, y: 152, w: 46, h: 5 }, { x: 250, y: 166, w: 38, h: 4 }, { x: 420, y: 150, w: 52, h: 6 },
  { x: 596, y: 168, w: 40, h: 4 }, { x: 700, y: 153, w: 56, h: 6 }, { x: 868, y: 165, w: 42, h: 4 },
  { x: 1010, y: 151, w: 50, h: 5 }, { x: 1190, y: 167, w: 44, h: 4 }
];

// HUD occluders in SCREEN px (960x540): keep must-see jokes out from under them.
export const HUD_RECTS = [{ x: 0, y: 0, w: 960, h: 66 }, { x: 8, y: 450, w: 300, h: 82 }];

// Animated-object budget per package (display objects that change every frame). Sum = 76.
// nearWest / nearEast are each painted by two section files (near/*.js): 8 per section.
export const BUDGET = { sky: 16, city: 14, nearWest: 16, nearEast: 16, ground: 14 };

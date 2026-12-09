// PACKAGE "NEAR WEST": the storefront row from the Institute to the cinema (art x 0..640), painted by two
// section files so two artists can work without touching the same file.
//   paintNearWest(ctx, env)   near row   f 1.0   canvas 1280 x 180, clipped to x < 640
import { paintWestA } from './near/westA.js';
import { paintWestB } from './near/westB.js';

export function paintNearWest(ctx, env) {
  paintWestA(ctx, env);
  paintWestB(ctx, env);
}

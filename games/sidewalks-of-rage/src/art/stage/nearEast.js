// PACKAGE "NEAR EAST": the storefront row from the empty lot to the Studio (art x 640..1280), painted by two
// section files so two artists can work without touching the same file.
//   paintNearEast(ctx, env)   near row   f 1.0   canvas 1280 x 180, clipped to x >= 640
import { paintEastA } from './near/eastA.js';
import { paintEastB } from './near/eastB.js';

export function paintNearEast(ctx, env) {
  paintEastA(ctx, env);
  paintEastB(ctx, env);
}

#!/usr/bin/env node
// Facing / animation-frame regression test (owner bug: "characters do a front flip when walking left").
// The renderer mirrors ONE right-facing sheet with flipX; this test pins that down without a browser:
//  1. frameFor() never depends on facing, and a walking fighter only ever gets walk frames (never KO/hurt/fall).
//  2. Every state/attack combination maps to a frame that exists in the sheet.
//  3. facingTransform() mirrors (flipX) and keeps the feet anchor in place; it never rotates.
//  4. The art module exposes a single sheet per character (no separate left-facing sheet to get out of order).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { frameFor, facingTransform, WALK_FRAMES, IDLE_FRAMES } from '../src/art/frames.js';
import { FRAMES, FI, FW, AX } from '../src/art/sprites.js';
import { ST, AK, RF, TYPES } from '../src/shared/roster.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const ok = (cond, msg) => { if (!cond) { failed += 1; console.error(`  ✗ ${msg}`); } };

// 1. walking: only walk frames, for every type, at many clock values, both facings
for (const type of Object.keys(TYPES)) {
  for (const facing of [1, -1]) {
    for (let now = 0; now < 4000; now += 37) {
      const name = frameFor({ state: ST.WALK, atk: AK.NONE, stateT: now % 900, z: 0, flags: 0, aux: 0, facing }, now, type, 0);
      ok(WALK_FRAMES.includes(name), `${type} walking (facing ${facing}) got frame "${name}"`);
      const idle = frameFor({ state: ST.IDLE, atk: AK.NONE, stateT: 0, z: 0, flags: 0, aux: 0, facing }, now, type, 0);
      ok(IDLE_FRAMES.includes(idle), `${type} idle (facing ${facing}) got frame "${idle}"`);
    }
  }
}
// facing is not an input at all: identical rows that differ only in facing give identical frames
for (const st of Object.values(ST)) {
  for (const atk of Object.values(AK)) {
    const base = { state: st, atk, stateT: 120, z: 0, flags: 0, aux: 0 };
    ok(frameFor({ ...base, facing: 1 }, 500, 'fauci', 0) === frameFor({ ...base, facing: -1 }, 500, 'fauci', 0), `state ${st} atk ${atk}: frame differs by facing`);
  }
}
// 2. every combination maps to a real frame
const bad = new Set();
for (const type of Object.keys(TYPES)) {
  for (const st of Object.values(ST)) for (const atk of Object.values(AK)) for (const t of [0, 60, 200, 500, 1200]) for (const z of [0, 30]) for (const flags of [0, RF.LANDED, RF.BLOCKSTUN]) for (const aux of [0, 1]) for (const alt of [0, 1]) {
    const name = frameFor({ state: st, atk, stateT: t, z, flags, aux }, t * 3, type, alt);
    if (FI[name] === undefined) bad.add(`${type}/${st}/${atk} → "${name}"`);
  }
}
ok(bad.size === 0, `frames not in the sheet: ${[...bad].slice(0, 6).join(', ')}`);
ok(FRAMES.length === 45 && new Set(FRAMES).size === 45, `sheet should have 45 unique frames, has ${FRAMES.length}`);
// 3. mirroring keeps the feet anchor and never rotates
const R = facingTransform(1, AX, FW);
const L = facingTransform(-1, AX, FW);
ok(R.flipX === false && L.flipX === true, 'facing left must flipX, facing right must not');
ok(Math.abs(R.originX - AX / FW) < 1e-9 && Math.abs(L.originX - (FW - AX) / FW) < 1e-9, 'origin must keep the feet anchor when mirrored');
ok(!('angle' in L) && !('rotation' in L), 'facingTransform must not rotate');
// 4. one sheet per character; the scene never rotates fighter sprites
const sprites = readFileSync(resolve(root, 'src/art/sprites.js'), 'utf8');
ok(!/\bleft\s*:/.test(sprites) && !/mirror\(\s*sheet/.test(sprites), 'sprites.js must not build a separate left-facing sheet');
const scene = readFileSync(resolve(root, 'src/scenes/GameScene.js'), 'utf8');
ok(/setFlipX\(/.test(scene), 'GameScene must mirror fighters with setFlipX');
ok(!/spr\.setAngle|spr\.setRotation|sprite\.setAngle|sprite\.setRotation/.test(scene), 'GameScene must never rotate fighter sprites');

if (failed) { console.error(`✗ frames test FAILED (${failed})`); process.exit(1); }
console.log(`✓ frames test passed: walking uses only walk frames in both facings for all ${Object.keys(TYPES).length} types; facing = mirror (flipX), never rotation; ${FRAMES.length} frames, all states mapped.`);

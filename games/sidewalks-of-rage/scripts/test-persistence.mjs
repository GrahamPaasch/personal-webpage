#!/usr/bin/env node
// Persistence: global score + the curve survive a server restart (state file, no DB); a corrupt file still boots;
// a state file from an earlier season is archived and the new season starts level.
import { startServer, stopServer, connect, waitFor, sleep, tmpState } from './lib/harness.mjs';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';

const state = tmpState('persist');
const fail = (m) => { console.error('✗ persistence FAILED:', m); rmSync(state, { force: true }); process.exit(1); };
const env = { SOR_TEAM_SIZE: '0' };
writeFileSync(state, JSON.stringify({ season: 2, globalScore: { fauci: 7, rogan: 4 }, curve: 63.5, routeWins: { curve: 6, errands: 3, wagon: 2 }, metrics: { totalRounds: 11 } }));
let s = startServer({ port: 8124, stateFile: state, env });
const c = await connect('ws://localhost:8124');
const score = await waitFor(() => c.latest.GLOBAL_SCORE);
const snap = await waitFor(() => c.latest.SNAPSHOT);
if (!score || score.fauci !== 7 || score.rogan !== 4) fail(`score not restored: ${JSON.stringify(score)}`);
if (!snap || Math.abs(snap.c - 63.5) > 0.01) fail(`curve not restored: ${snap && snap.c}`);
c.close();
await stopServer(s); // SIGTERM → saveState
const saved = JSON.parse(readFileSync(state, 'utf8'));
if (saved.globalScore.fauci !== 7 || Math.abs(saved.curve - 63.5) > 0.01 || saved.metrics.totalRounds !== 11 || saved.routeWins.errands !== 3) fail(`bad saved state ${JSON.stringify(saved)}`);
// corrupt file → clean boot
writeFileSync(state, '{corrupt');
s = startServer({ port: 8124, stateFile: state, env });
const c2 = await connect('ws://localhost:8124');
const snap2 = await waitFor(() => c2.latest.SNAPSHOT);
if (!snap2) fail('server did not boot on a corrupt state file');
c2.close();
await stopServer(s);
// a v2 (season 1) file → archived, new season at 0-0
writeFileSync(state, JSON.stringify({ globalScore: { fauci: 509, rogan: 202 }, battleLinePosition: 67, metrics: { totalRounds: 711 } }));
s = startServer({ port: 8124, stateFile: state, env });
const c3 = await connect('ws://localhost:8124');
const score3 = await waitFor(() => c3.latest.GLOBAL_SCORE);
if (!score3 || score3.fauci !== 0 || score3.rogan !== 0 || score3.season !== 2) fail(`old season not reset: ${JSON.stringify(score3)}`);
c3.close();
await stopServer(s);
const saved3 = JSON.parse(readFileSync(state, 'utf8'));
if (saved3.history?.[0]?.globalScore?.fauci !== 509 || saved3.metrics.totalRounds !== 711) fail(`old season not archived: ${JSON.stringify(saved3)}`);
await sleep(50);
rmSync(state, { force: true });
console.log('✓ persistence passed: score + curve restored after restart; corrupt file → clean boot; old season archived, new season 0-0.');
process.exit(0);

#!/usr/bin/env node
// Persistence: global score + battle line survive a server restart (state file, no DB).
import { startServer, stopServer, connect, waitFor, sleep, tmpState } from './lib/harness.mjs';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';

const state = tmpState('persist');
const fail = (m) => { console.error('✗ persistence FAILED:', m); rmSync(state, { force: true }); process.exit(1); };
writeFileSync(state, JSON.stringify({ globalScore: { fauci: 7, rogan: 4 }, battleLinePosition: 63.5, metrics: { totalRounds: 11 } }));
let s = startServer({ port: 8124, stateFile: state, env: { SOR_TEAM_SIZE: '0' } });
const c = await connect('ws://localhost:8124');
const score = await waitFor(() => c.latest.GLOBAL_SCORE);
const snap = await waitFor(() => c.latest.SNAPSHOT);
if (!score || score.fauci !== 7 || score.rogan !== 4) fail(`score not restored: ${JSON.stringify(score)}`);
if (!snap || Math.abs(snap.line - 63.5) > 0.01) fail(`line not restored: ${snap && snap.line}`);
c.close();
await stopServer(s); // SIGTERM → saveState
const saved = JSON.parse(readFileSync(state, 'utf8'));
if (saved.globalScore.fauci !== 7 || Math.abs(saved.battleLinePosition - 63.5) > 0.01 || saved.metrics.totalRounds !== 11) fail(`bad saved state ${JSON.stringify(saved)}`);
writeFileSync(state, '{corrupt');
s = startServer({ port: 8124, stateFile: state });
const c2 = await connect('ws://localhost:8124');
const snap2 = await waitFor(() => c2.latest.SNAPSHOT);
if (!snap2) fail('server did not boot on a corrupt state file');
c2.close();
await stopServer(s);
await sleep(50);
rmSync(state, { force: true });
console.log('✓ persistence passed: score + line restored after restart; corrupt file → clean boot.');
process.exit(0);

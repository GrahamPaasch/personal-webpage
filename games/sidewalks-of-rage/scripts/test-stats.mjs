#!/usr/bin/env node
// Observability: GET /health → ok, GET /stats → live JSON (humans, bots, curve, errands, wagon, score).
import { startServer, stopServer, connect, send, waitFor, sleep, tmpState, MESSAGE_TYPES as T } from './lib/harness.mjs';
import { rmSync } from 'node:fs';

const state = tmpState('stats');
const s = startServer({ port: 8125, stateFile: state });
const fail = async (m) => { console.error('✗ stats FAILED:', m); await stopServer(s); rmSync(state, { force: true }); process.exit(1); };
const c = await connect('ws://localhost:8125');
send(c, T.PLAYER_JOIN, { name: 'stats', go: 1 });
await waitFor(() => c.latest.PLAYER_ID);
await sleep(200);
const health = await (await fetch('http://localhost:8125/health')).text();
if (health !== 'ok') await fail(`health=${health}`);
const st = await (await fetch('http://localhost:8125/stats')).json();
if (st.concurrent !== 1) await fail(`concurrent=${st.concurrent}`);
if (st.bots.fauci + st.bots.rogan < 12) await fail(`bots=${JSON.stringify(st.bots)}`);
if (typeof st.curve !== 'number' || typeof st.wagonX !== 'number' || !st.errands || !st.routeWins) await fail('missing curve / wagonX / errands / routeWins');
c.close();
await stopServer(s);
rmSync(state, { force: true });
console.log(`✓ stats passed: ${JSON.stringify(st)}`);
process.exit(0);

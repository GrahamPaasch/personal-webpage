#!/usr/bin/env node
// Smoke: 2 clients join a live server and each sees the other (plus bots) in server snapshots.
import { startServer, stopServer, connect, send, waitFor, row, tmpState, MESSAGE_TYPES as T } from './lib/harness.mjs';
import { rmSync } from 'node:fs';

const PORT = Number(process.env.SMOKE_PORT) || 8121;
const URL = process.env.SMOKE_URL || `ws://localhost:${PORT}`; // SMOKE_URL=wss://... runs against a live server
const state = tmpState('smoke');
const server = process.env.SMOKE_URL ? null : startServer({ port: PORT, stateFile: state });
const fail = async (m) => { console.error('✗ smoke FAILED:', m); if (server) await stopServer(server); rmSync(state, { force: true }); process.exit(1); };

try {
  const a = await connect(URL);
  const b = await connect(URL);
  send(a, T.PLAYER_JOIN, { name: 'smoke-a' });
  send(b, T.PLAYER_JOIN, { name: 'smoke-b' });
  const ida = await waitFor(() => a.latest.PLAYER_ID);
  const idb = await waitFor(() => b.latest.PLAYER_ID);
  if (!ida || !idb) await fail('no PLAYER_ID');
  if (!a.latest.FACTION_ASSIGNED || !b.latest.FACTION_ASSIGNED) await fail('no FACTION_ASSIGNED');
  const seen = await waitFor(() => row(a, idb.id) && row(b, ida.id), 4000);
  if (!seen) await fail('clients do not see each other in SNAPSHOT');
  const roster = await waitFor(() => (a.latest.ROSTER?.fighters || []).some((f) => !f.human) && a.latest.ROSTER);
  if (!roster) await fail('no bots in roster');
  // movement intent → server moves the fighter
  const x0 = row(a, ida.id)[1];
  send(a, T.INPUT, { mx: ida.faction === 'fauci' ? 1 : -1, my: 0 });
  const moved = await waitFor(() => Math.abs(row(a, ida.id)[1] - x0) > 40, 3000);
  if (!moved) await fail('INPUT did not move the fighter');
  const bots = roster.fighters.filter((f) => !f.human).length;
  console.log(`✓ smoke passed: 2 humans (${ida.faction} vs ${idb.faction}) see each other + ${bots} bots; input moves fighters.`);
  a.close(); b.close();
} catch (e) { await fail(e.message); }
if (server) await stopServer(server);
rmSync(state, { force: true });
process.exit(0);

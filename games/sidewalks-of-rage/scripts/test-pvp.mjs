#!/usr/bin/env node
// PvP: (1) two humans land on opposite factions; a human's hit on the other human is resolved server-side and moves
// THE CURVE toward the attacker's goal (Fauci hits flatten it, Rogan hits spike it). (2) With 0 humans, bots on both
// sides keep the curve moving. SMOKE_URL=wss://... runs it against a live server (bots present, so part 1 only
// asserts the human-on-human hit).
import { startServer, stopServer, connect, send, waitFor, row, sleep, tmpState, MESSAGE_TYPES as T } from './lib/harness.mjs';
import { rmSync } from 'node:fs';

const live = process.env.SMOKE_URL;
const servers = [];
const states = [tmpState('pvp1'), tmpState('pvp2')];
const done = async (code, m) => {
  for (const s of servers) await stopServer(s);
  for (const f of states) rmSync(f, { force: true });
  console[code ? 'error' : 'log'](m);
  process.exit(code);
};

try {
  {
    // Part 1: two humans. Locally with no bots and no objectives (so the curve delta is attributable to the one hit).
    if (!live) servers.push(startServer({ port: 8131, stateFile: states[0], env: { SOR_TEAM_SIZE: '0', SOR_OBJECTIVES: '0', SOR_INTERMISSION: '0' } }));
    const u1 = live || 'ws://localhost:8131';
    const a = await connect(u1);
    const b = await connect(u1);
    send(a, T.PLAYER_JOIN, { name: 'pvp-a', go: 1 });
    await waitFor(() => a.latest.PLAYER_ID);
    send(b, T.PLAYER_JOIN, { name: 'pvp-b', go: 1 });
    const A = await waitFor(() => a.latest.PLAYER_ID);
    const B = await waitFor(() => b.latest.PLAYER_ID);
    if (!A || !B) await done(1, '✗ pvp: join failed');
    if (A.faction === B.faction) await done(1, `✗ pvp: both humans on ${A.faction} (should be balanced)`);
    if (!live) {
      const roster = await waitFor(() => a.latest.ROSTER?.fighters?.length === 2 && a.latest.ROSTER);
      if (!roster || roster.fighters.some((f) => !f.human)) await done(1, '✗ pvp: expected exactly 2 human fighters and no bots');
    }
    // B walks toward A too, so they meet in the middle (both driven like real players)
    const bTimer = setInterval(() => {
      const ra = row(b, A.id); const rb = row(b, B.id);
      if (!ra || !rb) return;
      const dx = ra[1] - rb[1]; const dy = ra[2] - rb[2];
      send(b, T.INPUT, Math.abs(dx) > 90 ? { mx: Math.sign(dx), my: Math.abs(dy) > 8 ? Math.sign(dy) * 0.5 : 0, b: 0 } : { mx: 0, my: 0, b: 0 });
    }, 120);
    await sleep(1400); // let spawn protection lapse
    const curve0 = a.latest.SNAPSHOT.c;
    let hit = null;
    for (let i = 0; i < 400 && !hit; i += 1) {
      const ra = row(a, A.id); const rb = row(a, B.id);
      if (!ra || !rb) { await sleep(100); continue; }
      const dx = rb[1] - ra[1]; const dy = rb[2] - ra[2];
      const inRange = Math.abs(dx) < 66 && Math.abs(dx) > 20 && Math.abs(dy) < 16;
      send(a, T.INPUT, inRange ? { mx: Math.sign(dx) * 0.2, my: 0, b: 0 } : { mx: Math.abs(dx) > 56 ? Math.sign(dx) : -Math.sign(dx), my: Math.abs(dy) > 8 ? Math.sign(dy) : 0, b: 0 });
      if (inRange) { await sleep(60); send(a, T.INPUT, { mx: 0, my: 0, b: 0 }); send(a, T.ACTION, { a: 'light' }); }
      await sleep(100);
      hit = a.received.find((m) => m.type === T.HIT && m.payload.a === A.id && m.payload.v === B.id && m.payload.d > 0);
    }
    clearInterval(bTimer);
    if (!hit) await done(1, '✗ pvp: human attack never landed on the other human');
    await sleep(150);
    const curve1 = a.latest.SNAPSHOT.c;
    const want = A.faction === 'fauci' ? -1 : 1; // Fauci flattens (down), Rogan spikes (up)
    if (!live && (curve1 - curve0) * want <= 0) await done(1, `✗ pvp: curve did not move toward ${A.faction}'s goal (${curve0} → ${curve1})`);
    const hpB = row(a, B.id)[8];
    if (!live && !(hpB < 100)) await done(1, '✗ pvp: victim HP unchanged');
    // B sees the same hit (authoritative broadcast)
    if (!b.received.find((m) => m.type === T.HIT && m.payload.v === B.id)) await done(1, '✗ pvp: victim client did not receive HIT');
    console.log(`✓ pvp part 1${live ? ' (LIVE, bots present)' : ''}: ${A.faction} ${A.type} hit ${B.faction} ${B.type} for ${hit.payload.d}; curve ${curve0} → ${curve1}; victim HP ${hpB}%`);
    a.close(); b.close();
  }
  // Part 2: 0 humans, bots only; a spectator watches the curve move (and errands / the bandwagon make progress).
  let url = live;
  if (!live) {
    servers.push(startServer({ port: 8132, stateFile: states[1] }));
    url = 'ws://localhost:8132';
  }
  const s = await connect(url);
  const rs = await waitFor(() => s.latest.ROUND_STATE);
  const humans = (rs?.fauciPlayers ?? 0) + (rs?.roganPlayers ?? 0);
  const snap0 = await waitFor(() => s.latest.SNAPSHOT);
  const c0 = snap0.c;
  const moved = await waitFor(() => s.latest.SNAPSHOT.c !== c0 || s.received.some((m) => m.type === T.ROUND_END), 25000, 200);
  const hits = s.received.filter((m) => m.type === T.HIT).length;
  if (!moved) await done(1, `✗ pvp part 2: curve stuck at ${c0} with bots only (${hits} hits seen)`);
  console.log(`✓ pvp part 2: ${live ? 'LIVE ' : ''}bots-only war (${humans} humans, ${rs.fauciBots}+${rs.roganBots} bots): curve ${c0} → ${s.latest.SNAPSHOT.c}, ${hits} hits seen, errands ${s.latest.SNAPSHOT.e.join('-')}, wagon x ${s.latest.SNAPSHOT.w[0]}`);
  s.close();
  await done(0, '✓ pvp test passed');
} catch (e) { await done(1, `✗ pvp: ${e.stack}`); }

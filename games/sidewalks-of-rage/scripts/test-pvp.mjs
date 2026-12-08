#!/usr/bin/env node
// PvP: (1) two humans land on opposite factions; a human's hit on the other human is resolved
// server-side and pushes the battle line toward the attacker's side. (2) With 0 humans, bots on
// both sides keep the line moving. SMOKE_URL=wss://... runs part 2 against a live server.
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
    // Part 1: two humans. Locally with no bots (so the line delta is attributable to the one hit);
    // live (SMOKE_URL) with the always-on bots around, where we only assert the human-on-human hit.
    if (!live) servers.push(startServer({ port: 8131, stateFile: states[0], env: { SOR_TEAM_SIZE: '0' } }));
    const u1 = live || 'ws://localhost:8131';
    const a = await connect(u1);
    const b = await connect(u1);
    send(a, T.PLAYER_JOIN, { name: 'pvp-a' });
    await waitFor(() => a.latest.PLAYER_ID);
    send(b, T.PLAYER_JOIN, { name: 'pvp-b' });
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
      send(b, T.INPUT, Math.abs(dx) > 90 ? { mx: Math.sign(dx), my: Math.abs(dy) > 8 ? Math.sign(dy) * 0.5 : 0 } : { mx: 0, my: 0 });
    }, 120);
    // walk A up to B and attack (both inputs driven by the test like a human would)
    await sleep(1000); // let spawn protection lapse
    const line0 = a.latest.SNAPSHOT.line;
    let hit = null;
    for (let i = 0; i < 300 && !hit; i += 1) {
      const ra = row(a, A.id); const rb = row(a, B.id);
      const dx = rb[1] - ra[1]; const dy = rb[2] - ra[2];
      const inRange = Math.abs(dx) < 70 && Math.abs(dx) > 20 && Math.abs(dy) < 18;
      send(a, T.INPUT, inRange ? { mx: Math.sign(dx) * 0.2, my: 0 } : { mx: Math.abs(dx) > 60 ? Math.sign(dx) : -Math.sign(dx), my: Math.abs(dy) > 8 ? Math.sign(dy) : 0 });
      if (inRange) { await sleep(60); send(a, T.INPUT, { mx: 0, my: 0 }); send(a, T.ACTION, { a: 'light' }); }
      await sleep(100);
      hit = a.received.find((m) => m.type === T.HIT && m.payload.a === A.id && m.payload.v === B.id);
    }
    clearInterval(bTimer);
    if (!hit) await done(1, '✗ pvp: human attack never landed on the other human');
    await sleep(150);
    const line1 = a.latest.SNAPSHOT.line;
    const dir = A.faction === 'fauci' ? 1 : -1;
    if (!live && (line1 - line0) * dir <= 0) await done(1, `✗ pvp: line did not move toward ${A.faction} (${line0} → ${line1})`);
    const hpB = row(a, B.id)[8];
    if (!live && !(hpB < 100)) await done(1, '✗ pvp: victim HP unchanged');
    // B sees the same hit (authoritative broadcast)
    if (!b.received.find((m) => m.type === T.HIT && m.payload.v === B.id)) await done(1, '✗ pvp: victim client did not receive HIT');
    console.log(`✓ pvp part 1${live ? ' (LIVE, bots present)' : ''}: ${A.faction} human hit ${B.faction} human for ${hit.payload.dmg}; line ${line0} → ${line1}; victim HP ${hpB}%`);
    a.close(); b.close();
  }
  // Part 2: 0 humans, bots only; a spectator watches the line move.
  let url = live;
  if (!live) {
    servers.push(startServer({ port: 8132, stateFile: states[1] }));
    url = 'ws://localhost:8132';
  }
  const s = await connect(url);
  const rs = await waitFor(() => s.latest.ROUND_STATE);
  const humans = (rs?.fauciPlayers ?? 0) + (rs?.roganPlayers ?? 0);
  const snap0 = await waitFor(() => s.latest.SNAPSHOT);
  const lineStart = snap0.line;
  const moved = await waitFor(() => s.latest.SNAPSHOT.line !== lineStart || s.received.some((m) => m.type === T.ROUND_END), 25000, 200);
  const hits = s.received.filter((m) => m.type === T.HIT).length;
  if (!moved) await done(1, `✗ pvp part 2: line stuck at ${lineStart} with bots only (${hits} hits seen)`);
  console.log(`✓ pvp part 2: ${live ? 'LIVE ' : ''}bots-only war (${humans} humans, ${rs.fauciBots}+${rs.roganBots} bots): line ${lineStart} → ${s.latest.SNAPSHOT.line}, ${hits} hits seen`);
  s.close();
  await done(0, '✓ pvp test passed');
} catch (e) { await done(1, `✗ pvp: ${e.stack}`); }

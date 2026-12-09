// Shared helpers for the headless server tests: spawn a server, connect protocol clients.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { WebSocket } from 'ws';
import { MESSAGE_TYPES, PROTOCOL_VERSION } from '../../src/network/protocol.js';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const tmpState = (name) => resolve(tmpdir(), `sor-${name}-${process.pid}.json`);
export { MESSAGE_TYPES, PROTOCOL_VERSION };

export function startServer({ port, stateFile, env = {} }) {
  const p = spawn(process.execPath, ['server/index.js'], {
    cwd: root,
    env: { ...process.env, PORT: String(port), STATE_FILE: stateFile, ...env },
    stdio: ['ignore', 'ignore', 'inherit']
  });
  return p;
}

export function stopServer(p) {
  return new Promise((res) => { if (p.exitCode !== null) return res(); p.once('exit', res); p.kill('SIGTERM'); });
}

// Connect and say HELLO (pass hello: false to behave like an old build that never does).
export async function connect(url, { tries = 30, hello = true, version = PROTOCOL_VERSION } = {}) {
  for (let i = 0; i < tries; i += 1) {
    try {
      return await new Promise((res, rej) => {
        const ws = new WebSocket(url);
        ws.received = [];
        ws.latest = {};
        ws.on('message', (raw) => {
          let m; try { m = JSON.parse(raw.toString()); } catch { return; }
          if (m.type !== MESSAGE_TYPES.SNAPSHOT) ws.received.push(m);
          ws.latest[m.type] = m.payload;
        });
        ws.once('open', () => { if (hello) ws.send(JSON.stringify({ type: MESSAGE_TYPES.HELLO, payload: { v: version } })); res(ws); });
        ws.once('error', rej);
      });
    } catch { await sleep(200); }
  }
  throw new Error(`could not connect to ${url}`);
}

export const send = (ws, type, payload = {}) => ws.send(JSON.stringify({ type, payload }));
export const find = (ws, type, pred = () => true) => ws.received.find((m) => m.type === type && pred(m.payload));
export async function waitFor(fn, ms = 5000, step = 50) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(step); }
  return null;
}
// Fighter row from the latest snapshot (see sim.packFighter):
// [id, x, y, z, facing, state, atk, stateT, hpPct, flags, meter, guardPct, statusMask, aux, stacks]
export const row = (ws, id) => (ws.latest.SNAPSHOT?.f || []).find((r) => r[0] === id);

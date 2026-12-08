// Sidewalks of Rage: authoritative WebSocket game server (v2, specs/006).
// Runs the shared battle simulation (src/shared/sim.js) 24/7: bots on both sides keep the
// tug of war going even with zero humans, and humans who join take bot slots. Clients send
// only intent (INPUT / ACTION); every hit, KO, line push and round result is decided here.
import { createServer } from 'http';
import { readFileSync, writeFileSync, renameSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
// Canonical network protocol: single source of truth shared with the client (Constitution I).
import { MESSAGE_TYPES, encode } from '../src/network/protocol.js';
import { World } from '../src/shared/sim.js';
import { SIM } from '../src/shared/tuning.js';

const port = Number(process.env.PORT) || 8080;
const STATE_FILE = process.env.STATE_FILE || join(dirname(fileURLToPath(import.meta.url)), 'state.json');
const STATE_TMP = `${STATE_FILE}.tmp`;
const startedAt = Date.now();

const metrics = { peakConcurrent: 0, totalConnections: 0, totalRounds: 0, totalKills: 0, totalHits: 0 };
let saved = { globalScore: { fauci: 0, rogan: 0 }, battleLinePosition: 50 };
try {
  const raw = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
  saved = { ...saved, ...raw };
  for (const k of Object.keys(metrics)) metrics[k] = Math.max(0, Math.floor(Number(raw?.metrics?.[k]) || 0));
} catch {
  // missing/corrupt state file: start fresh
}

// SOR_TEAM_SIZE is a test knob (e.g. 0 = no bots, so a PvP test can isolate one human hit).
const teamSize = process.env.SOR_TEAM_SIZE !== undefined ? Number(process.env.SOR_TEAM_SIZE) : SIM.TEAM_SIZE;
const world = new World({ line: Number(saved.battleLinePosition) || 50, score: saved.globalScore || {}, teamSize });
const clients = new Map(); // socket -> { fighterId | null, alive }

const logEvent = (evt, extra = {}) => {
  const rs = world.roundState();
  console.log(JSON.stringify({ evt, ts: new Date().toISOString(), humans: rs.fauciPlayers + rs.roganPlayers, ...extra }));
};

const saveState = () => {
  try {
    writeFileSync(STATE_TMP, JSON.stringify({ globalScore: world.score, battleLinePosition: world.line, metrics }));
    renameSync(STATE_TMP, STATE_FILE);
  } catch (error) {
    console.error('Failed to persist state:', error);
  }
};

const send = (socket, type, payload) => {
  if (socket.readyState === WebSocket.OPEN) socket.send(encode(type, payload));
};
const broadcast = (type, payload) => {
  const msg = encode(type, payload);
  for (const socket of clients.keys()) if (socket.readyState === WebSocket.OPEN) socket.send(msg);
};

const statsPayload = () => {
  const rs = world.roundState();
  return {
    concurrent: rs.fauciPlayers + rs.roganPlayers,
    spectators: clients.size,
    fauci: rs.fauciPlayers,
    rogan: rs.roganPlayers,
    bots: { fauci: rs.fauciBots, rogan: rs.roganBots },
    battleLine: rs.battleLine,
    globalScore: { ...world.score },
    ...metrics,
    uptimeSec: Math.floor((Date.now() - startedAt) / 1000)
  };
};

const httpServer = createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (req.method === 'GET' && (url === '/stats' || url === '/stats/')) {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify(statsPayload()));
    return;
  }
  if (req.method === 'GET' && (url === '/health' || url === '/')) {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
    return;
  }
  res.writeHead(404);
  res.end();
});

const wss = new WebSocketServer({ server: httpServer, maxPayload: 4096 });

const leave = (socket) => {
  const c = clients.get(socket);
  if (c && c.fighterId) {
    world.removeFighter(c.fighterId);
    logEvent('leave', { id: c.fighterId });
    c.fighterId = null;
  }
};

wss.on('connection', (socket) => {
  const c = { fighterId: null, alive: true, msgs: 0, windowStart: Date.now() };
  clients.set(socket, c);
  socket.on('pong', () => { c.alive = true; });
  // Every connection spectates immediately: the war is already running.
  send(socket, MESSAGE_TYPES.ROSTER, { fighters: world.roster() });
  send(socket, MESSAGE_TYPES.ROUND_STATE, world.roundState());
  send(socket, MESSAGE_TYPES.GLOBAL_SCORE, { ...world.score });

  socket.on('message', (data) => {
    // crude flood guard: 60 msgs/s sustained is far above a real client (~15/s)
    const now = Date.now();
    if (now - c.windowStart > 1000) { c.windowStart = now; c.msgs = 0; }
    if (++c.msgs > 60) return;
    let msg;
    try { msg = JSON.parse(data.toString()); } catch { return; }
    if (!msg || typeof msg.type !== 'string') return;
    const p = msg.payload || {};

    switch (msg.type) {
      case MESSAGE_TYPES.PLAYER_JOIN: {
        if (c.fighterId) return;
        const f = world.addHuman(typeof p.name === 'string' ? p.name.replace(/[^\w .'-]/g, '') : '');
        if (!f) { send(socket, MESSAGE_TYPES.ERROR, { reason: 'full' }); return; }
        c.fighterId = f.id;
        metrics.totalConnections += 1;
        const rs = world.roundState();
        metrics.peakConcurrent = Math.max(metrics.peakConcurrent, rs.fauciPlayers + rs.roganPlayers);
        logEvent('join', { id: f.id, faction: f.faction });
        send(socket, MESSAGE_TYPES.PLAYER_ID, { id: f.id, faction: f.faction, type: f.type, name: f.name });
        send(socket, MESSAGE_TYPES.FACTION_ASSIGNED, { faction: f.faction });
        return;
      }
      case MESSAGE_TYPES.PLAYER_LEAVE:
        leave(socket);
        return;
      case MESSAGE_TYPES.INPUT:
        if (c.fighterId) world.setInput(c.fighterId, p.mx, p.my);
        return;
      case MESSAGE_TYPES.ACTION:
        if (c.fighterId) world.action(c.fighterId, p.a);
        return;
      default:
    }
  });

  socket.on('close', () => {
    leave(socket);
    clients.delete(socket);
  });
  socket.on('error', () => {});
});

// Drop dead sockets (their fighters return the slot to a bot).
setInterval(() => {
  for (const [socket, c] of clients) {
    if (!c.alive) { socket.terminate(); continue; }
    c.alive = false;
    try { socket.ping(); } catch { /* ignore */ }
  }
}, 15000);

// The 24/7 war loop.
let last = Date.now();
let tick = 0;
let lastLine = world.line;
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(200, now - last);
  last = now;
  const events = world.step(dt);
  tick += 1;
  for (const e of events) {
    if (e.type === 'HIT') { metrics.totalHits += 1; broadcast(MESSAGE_TYPES.HIT, e); }
    else if (e.type === 'KO') { metrics.totalKills += 1; broadcast(MESSAGE_TYPES.KO, e); }
    else if (e.type === 'ROUND_END') {
      metrics.totalRounds += 1;
      logEvent('round_end', { winner: e.winner, score: world.score });
      broadcast(MESSAGE_TYPES.ROUND_END, { winner: e.winner });
      broadcast(MESSAGE_TYPES.GLOBAL_SCORE, { ...world.score });
      saveState();
    }
  }
  if (world.rosterDirty) {
    world.rosterDirty = false;
    broadcast(MESSAGE_TYPES.ROSTER, { fighters: world.roster() });
    broadcast(MESSAGE_TYPES.ROUND_STATE, world.roundState());
  }
  if (clients.size) broadcast(MESSAGE_TYPES.SNAPSHOT, world.snapshot());
  if (tick % 20 === 0) broadcast(MESSAGE_TYPES.ROUND_STATE, world.roundState());
  if (tick % 200 === 0 && world.line !== lastLine) { lastLine = world.line; saveState(); }
}, SIM.TICK_MS);

const shutdown = () => { saveState(); process.exit(0); };
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

httpServer.listen(port, () => {
  logEvent('server_start', { port, line: world.line });
});

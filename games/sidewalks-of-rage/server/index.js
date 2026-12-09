// Sidewalks of Rage: authoritative WebSocket game server (v3, specs/007).
// Runs the shared battle simulation (src/shared/sim.js) 24/7 in fixed 25 ms steps: bots on both sides keep the
// war going with zero humans, and humans who join take bot slots. Clients send only intent (INPUT / ACTION /
// PICK); every hit, KO, errand, bandwagon metre and round result is decided here.
import { createServer } from 'http';
import { readFileSync, writeFileSync, renameSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
// Canonical network protocol: single source of truth shared with the client (Constitution I).
import { MESSAGE_TYPES, PROTOCOL_VERSION, encode } from '../src/network/protocol.js';
import { World } from '../src/shared/sim.js';
import { SIM } from '../src/shared/tuning.js';

const port = Number(process.env.PORT) || 8080;
const STATE_FILE = process.env.STATE_FILE || join(dirname(fileURLToPath(import.meta.url)), 'state.json');
const STATE_TMP = `${STATE_FILE}.tmp`;
const startedAt = Date.now();
const SEASON = 2;             // v3 opened season 2: the v2 roster was lopsided, so its 509-202 tally is archived, not carried
const INTERMISSION_MS = 4500; // the street holds still this long after a round (banner time)
const HELLO_GRACE_MS = 2500;  // a client that hasn't said HELLO by then is an old build: tell it to refresh
const REFRESH_TEXT = 'NEW VERSION IS OUT. REFRESH THE PAGE!';

const metrics = { peakConcurrent: 0, totalConnections: 0, totalRounds: 0, totalKills: 0, totalHits: 0 };
let saved = { globalScore: { fauci: 0, rogan: 0 }, curve: 50, routeWins: {}, season: SEASON, history: [] };
try {
  const raw = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
  for (const k of Object.keys(metrics)) metrics[k] = Math.max(0, Math.floor(Number(raw?.metrics?.[k]) || 0));
  if (raw && raw.season === SEASON) saved = { ...saved, ...raw };
  else if (raw && raw.globalScore) {
    // a state file from an earlier season: keep its totals as history and start the new season level
    saved.history = [...(Array.isArray(raw.history) ? raw.history : []), { season: Number(raw.season) || 1, globalScore: raw.globalScore, archivedAt: new Date().toISOString() }];
  }
} catch {
  // missing/corrupt state file: start fresh
}

// Test knobs: SOR_TEAM_SIZE=0 → no bots (a PvP test can isolate one human hit); SOR_OBJECTIVES=0 → curve route only;
// SOR_INTERMISSION=0 → no pause between rounds.
const noBots = process.env.SOR_TEAM_SIZE !== undefined && Number(process.env.SOR_TEAM_SIZE) === 0;
const world = new World({
  curve: Number(saved.curve) || 50, score: saved.globalScore || {},
  heroes: noBots ? 0 : SIM.HEROES, runners: noBots ? 0 : SIM.RUNNERS,
  objectives: process.env.SOR_OBJECTIVES !== '0'
});
world.intermission = process.env.SOR_INTERMISSION !== undefined ? Number(process.env.SOR_INTERMISSION) : INTERMISSION_MS;
for (const r of Object.keys(world.routeWins)) world.routeWins[r] = Math.max(0, Math.floor(Number(saved.routeWins?.[r]) || 0));
const clients = new Map(); // socket -> { fighterId | null, alive, ready }

const logEvent = (evt, extra = {}) => {
  const rs = world.roundState();
  console.log(JSON.stringify({ evt, ts: new Date().toISOString(), humans: rs.fauciPlayers + rs.roganPlayers, ...extra }));
};

const saveState = () => {
  try {
    writeFileSync(STATE_TMP, JSON.stringify({ season: SEASON, globalScore: world.score, curve: world.curve, routeWins: world.routeWins, history: saved.history, metrics }));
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
  for (const [socket, c] of clients) if (c.ready && socket.readyState === WebSocket.OPEN) socket.send(msg);
};
const scorePayload = () => ({ ...world.score, season: SEASON });

const statsPayload = () => {
  const rs = world.roundState();
  return {
    concurrent: rs.fauciPlayers + rs.roganPlayers,
    spectators: clients.size,
    fauci: rs.fauciPlayers,
    rogan: rs.roganPlayers,
    bots: { fauci: rs.fauciBots, rogan: rs.roganBots },
    curve: rs.curve,
    errands: rs.errands,
    wagonX: rs.wagonX,
    battleLine: rs.curve, // (v2 name, kept for old dashboards)
    globalScore: { ...world.score },
    routeWins: { ...world.routeWins },
    season: SEASON,
    history: saved.history,
    protocol: PROTOCOL_VERSION,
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

const cleanName = (n) => (typeof n === 'string' ? n.replace(/[^\w .'-]/g, '').slice(0, 16) : '');
const cleanPick = (p) => {
  if (!p || typeof p !== 'object') return null;
  return { fauci: typeof p.fauci === 'string' ? p.fauci : undefined, rogan: typeof p.rogan === 'string' ? p.rogan : undefined };
};

wss.on('connection', (socket) => {
  const c = { fighterId: null, alive: true, ready: false, msgs: 0, windowStart: Date.now() };
  clients.set(socket, c);
  socket.on('pong', () => { c.alive = true; });
  // Nothing is streamed until the client says HELLO with our protocol version (old cached builds get a refresh hint).
  const helloTimer = setTimeout(() => { if (!c.ready) send(socket, MESSAGE_TYPES.ERROR, { reason: REFRESH_TEXT }); }, HELLO_GRACE_MS);

  socket.on('message', (data) => {
    // crude flood guard: 80 msgs/s sustained is far above a real client (~25/s)
    const now = Date.now();
    if (now - c.windowStart > 1000) { c.windowStart = now; c.msgs = 0; }
    if (++c.msgs > 80) return;
    let msg;
    try { msg = JSON.parse(data.toString()); } catch { return; }
    if (!msg || typeof msg.type !== 'string') return;
    const p = msg.payload && typeof msg.payload === 'object' ? msg.payload : {};

    if (msg.type === MESSAGE_TYPES.HELLO) {
      if (Number(p.v) !== PROTOCOL_VERSION) { send(socket, MESSAGE_TYPES.ERROR, { reason: 'version' }); return; }
      if (c.ready) return;
      c.ready = true;
      clearTimeout(helloTimer);
      // Every connection spectates immediately: the war is already running.
      send(socket, MESSAGE_TYPES.WELCOME, { v: PROTOCOL_VERSION, world: world.worldInfo() });
      send(socket, MESSAGE_TYPES.ROSTER, { fighters: world.roster() });
      send(socket, MESSAGE_TYPES.ROUND_STATE, world.roundState());
      send(socket, MESSAGE_TYPES.GLOBAL_SCORE, scorePayload());
      return;
    }
    if (!c.ready) { // an old build that never said HELLO
      if (msg.type === MESSAGE_TYPES.PLAYER_JOIN) send(socket, MESSAGE_TYPES.ERROR, { reason: REFRESH_TEXT });
      return;
    }

    switch (msg.type) {
      case MESSAGE_TYPES.PLAYER_JOIN: {
        if (c.fighterId) return;
        // go = spawn at once (tests, quick-join); otherwise the fighter waits for the player's PICK (character select)
        const f = world.addHuman(cleanName(p.name), cleanPick(p.pick), !p.go);
        if (!f) { send(socket, MESSAGE_TYPES.ERROR, { reason: 'full' }); return; }
        c.fighterId = f.id;
        metrics.totalConnections += 1;
        const rs = world.roundState();
        metrics.peakConcurrent = Math.max(metrics.peakConcurrent, rs.fauciPlayers + rs.roganPlayers);
        logEvent('join', { id: f.id, faction: f.faction, type: f.type });
        send(socket, MESSAGE_TYPES.PLAYER_ID, { id: f.id, faction: f.faction, type: f.type, name: f.name });
        send(socket, MESSAGE_TYPES.FACTION_ASSIGNED, { faction: f.faction });
        return;
      }
      case MESSAGE_TYPES.PLAYER_LEAVE:
        leave(socket);
        return;
      case MESSAGE_TYPES.PICK:
        if (c.fighterId) world.setPick(c.fighterId, typeof p.type === 'string' ? p.type : '', Boolean(p.go));
        return;
      case MESSAGE_TYPES.INPUT:
        if (c.fighterId) world.setInput(c.fighterId, p.mx, p.my, p.b);
        return;
      case MESSAGE_TYPES.ACTION:
        if (c.fighterId) world.action(c.fighterId, p.a);
        return;
      default:
    }
  });

  socket.on('close', () => {
    clearTimeout(helloTimer);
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

// The 24/7 war loop: fixed simulation steps driven by wall-clock time.
let last = Date.now();
let acc = 0;
let steps = 0;
let lastSavedCurve = world.curve;
setInterval(() => {
  const now = Date.now();
  acc += Math.min(250, now - last); // after a long stall, drop time rather than fast-forward the fight
  last = now;
  let snap = false;
  while (acc >= SIM.STEP_MS) {
    acc -= SIM.STEP_MS;
    steps += 1;
    for (const e of world.step(SIM.STEP_MS)) {
      const { type, ...payload } = e;
      if (type === MESSAGE_TYPES.HIT) { metrics.totalHits += 1; broadcast(MESSAGE_TYPES.HIT, payload); }
      else if (type === MESSAGE_TYPES.KO) { metrics.totalKills += 1; broadcast(MESSAGE_TYPES.KO, payload); }
      else if (type === MESSAGE_TYPES.EVENT) broadcast(MESSAGE_TYPES.EVENT, payload);
      else if (type === MESSAGE_TYPES.ROUND_END) {
        metrics.totalRounds += 1;
        logEvent('round_end', { winner: payload.winner, route: payload.route, sec: Math.round(payload.ms / 1000), score: world.score });
        broadcast(MESSAGE_TYPES.ROUND_END, payload);
        broadcast(MESSAGE_TYPES.GLOBAL_SCORE, scorePayload());
        saveState();
      }
    }
    if (steps % SIM.SNAP_EVERY === 0) snap = true;
    if (steps % 40 === 0) broadcast(MESSAGE_TYPES.ROUND_STATE, world.roundState());
    if (steps % 400 === 0 && world.curve !== lastSavedCurve) { lastSavedCurve = world.curve; saveState(); }
  }
  if (world.rosterDirty) {
    world.rosterDirty = false;
    broadcast(MESSAGE_TYPES.ROSTER, { fighters: world.roster() });
    broadcast(MESSAGE_TYPES.ROUND_STATE, world.roundState());
  }
  if (snap && clients.size) broadcast(MESSAGE_TYPES.SNAPSHOT, world.snapshot());
}, SIM.STEP_MS);

const shutdown = () => { saveState(); process.exit(0); };
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

httpServer.listen(port, () => {
  logEvent('server_start', { port, curve: world.curve, season: SEASON, protocol: PROTOCOL_VERSION });
});

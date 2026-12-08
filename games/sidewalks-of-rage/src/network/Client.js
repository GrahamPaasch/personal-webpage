// Thin WebSocket client. Intent goes out (PLAYER_JOIN / INPUT / ACTION); the server's
// authoritative state comes back (SNAPSHOT / ROSTER / HIT / KO / ROUND_*). See specs/006.
import { MESSAGE_TYPES, encode } from './protocol.js';

export default class Client {
  constructor({ url, onOpen, onClose } = {}) {
    this.url = url || Client.defaultUrl();
    this.onOpen = onOpen || null;
    this.onClose = onClose || null;
    this.socket = null;
    this.handlers = new Map();
  }

  static defaultUrl() {
    // 1) Build-time override (production), inlined by Vite. MUST be wss:// for the https page.
    const fromEnv = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_WS_URL : undefined;
    if (fromEnv && String(fromEnv).trim()) return String(fromEnv).trim();
    // 2) ?ws=... query override (testing a local/alternate server from the live page)
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search).get('ws');
      if (q) return q;
      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      return `${protocol}://${window.location.hostname}:8080`;
    }
    return 'ws://localhost:8080';
  }

  get open() { return Boolean(this.socket && this.socket.readyState === WebSocket.OPEN); }

  connect() {
    if (this.socket && this.socket.readyState <= WebSocket.OPEN) return;
    const s = new WebSocket(this.url);
    this.socket = s;
    s.addEventListener('open', () => this.onOpen && this.onOpen());
    s.addEventListener('close', () => this.onClose && this.onClose());
    s.addEventListener('message', (event) => {
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      const h = msg && this.handlers.get(msg.type);
      if (h) h(msg.payload || {});
    });
  }

  disconnect() { if (this.socket) this.socket.close(); }

  send(type, payload = {}) {
    if (!this.open) return false;
    this.socket.send(encode(type, payload));
    return true;
  }

  on(type, handler) { this.handlers.set(type, handler); }

  join(name) { return this.send(MESSAGE_TYPES.PLAYER_JOIN, { name }); }
  leave() { return this.send(MESSAGE_TYPES.PLAYER_LEAVE, {}); }
  input(mx, my) { return this.send(MESSAGE_TYPES.INPUT, { mx, my }); }
  action(a) { return this.send(MESSAGE_TYPES.ACTION, { a }); }
}

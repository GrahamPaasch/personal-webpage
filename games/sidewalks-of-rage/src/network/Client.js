// Thin WebSocket client. Intent goes out (HELLO / PLAYER_JOIN / PICK / INPUT / ACTION); the server's
// authoritative state comes back (WELCOME / SNAPSHOT / ROSTER / HIT / KO / EVENT / ROUND_*). See specs/007.
import { MESSAGE_TYPES, PROTOCOL_VERSION, encode } from './protocol.js';

export default class Client {
  constructor({ url, onOpen, onClose } = {}) {
    this.url = url || Client.defaultUrl();
    this.onOpen = onOpen || null;
    this.onClose = onClose || null;
    this.socket = null;
    this.handlers = new Map();
  }

  static defaultUrl() {
    if (typeof window !== 'undefined') {
      // 1) ?ws=... query override (testing a local/alternate server from any build)
      const q = new URLSearchParams(window.location.search).get('ws');
      if (q) return q;
    }
    // 2) Build-time URL (production), inlined by Vite. MUST be wss:// for the https page.
    const fromEnv = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_WS_URL : undefined;
    if (fromEnv && String(fromEnv).trim()) return String(fromEnv).trim();
    if (typeof window !== 'undefined') {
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
    s.addEventListener('open', () => {
      if (this.socket !== s) return;
      this.send(MESSAGE_TYPES.HELLO, { v: PROTOCOL_VERSION });
      if (this.onOpen) this.onOpen();
    });
    s.addEventListener('close', () => { if (this.socket === s && this.onClose) this.onClose(); });
    s.addEventListener('message', (event) => {
      if (this.socket !== s) return;
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      const h = msg && this.handlers.get(msg.type);
      if (h) h(msg.payload || {});
    });
  }

  disconnect() {
    const s = this.socket;
    this.socket = null;
    if (s) { try { s.close(); } catch { /* ignore */ } }
  }

  send(type, payload = {}) {
    if (!this.open) return false;
    this.socket.send(encode(type, payload));
    return true;
  }

  on(type, handler) { this.handlers.set(type, handler); }

  join(name, pick, go) { return this.send(MESSAGE_TYPES.PLAYER_JOIN, { name, pick, go: go ? 1 : 0 }); }
  leave() { return this.send(MESSAGE_TYPES.PLAYER_LEAVE, {}); }
  pick(type, go) { return this.send(MESSAGE_TYPES.PICK, { type, go: go ? 1 : 0 }); }
  input(mx, my, b) { return this.send(MESSAGE_TYPES.INPUT, { mx, my, b }); }
  action(a) { return this.send(MESSAGE_TYPES.ACTION, { a }); }
}

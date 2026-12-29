/** The line to the room server. It reconnects by itself, and comes back as the same person. */
import type { View } from '../server/game.ts';
const BASE = (import.meta.env.VITE_ROOMS as string | undefined)?.replace(/\/$/, '') ?? '';
/** false in a build made before the server was put online */
export const OPEN = !!BASE;
export type Why = 'none' | 'full' | 'started' | 'name' | 'elsewhere' | 'closed' | 'offline';
export type Msg = { t: 'state'; v: View } | { t: 'chat'; from: string; text: string; ghosts: boolean } | { t: 'rtc'; from: string; e: string; d: any } | { t: 'hello'; token: string; ice: RTCIceServer[] };
export async function newRoom(): Promise<string> { const r = await fetch(BASE + '/rooms', { method: 'POST' }); if (!r.ok) throw new Error('rooms'); return ((await r.json()) as { code: string }).code; }
export class Line {
  private w: WebSocket | null = null; private over = false; private tries = 0; private beat = 0; private heard = 0; private in = false;
  constructor(readonly code: string, private name: string, private on: (m: Msg) => void, /** up, or trying again */ private state: (up: boolean) => void, private end: (why: Why) => void) { this.open(); }
  private get key() { return 'tc-room-' + this.code; }
  private open() {
    const w = (this.w = new WebSocket(`${BASE.replace(/^http/, 'ws')}/rooms/${this.code}`)); const late = setTimeout(() => w.close(), 8000);
    w.onopen = () => { clearTimeout(late); this.heard = Date.now(); w.send(JSON.stringify({ t: 'join', name: this.name, token: sessionStorage.getItem(this.key) ?? undefined })); clearInterval(this.beat); this.beat = window.setInterval(() => { if (Date.now() - this.heard > 40_000) w.close(); else if (w.readyState === 1) w.send('ping'); }, 15_000); };
    w.onmessage = ({ data }) => { this.heard = Date.now(); if (data === 'pong') return; const m = JSON.parse(data); if (m.t === 'no') return this.stop(m.why); if (m.t === 'hello') { sessionStorage.setItem(this.key, m.token); this.in = true; this.tries = 0; this.state(true); } this.on(m); };
    w.onclose = () => { clearTimeout(late); clearInterval(this.beat); if (this.over || this.w !== w) return; if (!this.in && this.tries > 1 || this.tries > 9) return this.stop('offline'); this.state(false); setTimeout(() => { if (!this.over) this.open(); }, Math.min(5000, 500 * 2 ** this.tries++)); };
  }
  private stop(why: Why) { this.over = true; clearInterval(this.beat); if (why !== 'offline' && why !== 'elsewhere') sessionStorage.removeItem(this.key); this.end(why); }
  send(m: object) { if (this.w?.readyState === 1) this.w.send(JSON.stringify(m)); }
  leave() { this.send({ t: 'leave' }); this.over = true; clearInterval(this.beat); sessionStorage.removeItem(this.key); }
}

/** The online rooms: one Durable Object for each room. It fits Cloudflare's free plan: rooms sleep between messages, and voices never pass through here. */
import { DurableObject } from 'cloudflare:workers';
import * as G from './game';

interface Env { ROOMS: DurableObjectNamespace<Room>; ORIGINS: string; /** only for tests: a faster clock */ SPEED?: string; /** optional, for voice behind strict networks: see README */ TURN_KEY_ID?: string; TURN_KEY_API_TOKEN?: string }
interface Tag { id: string; /** when they last wrote, so nobody can flood */ chat: number }
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ', STUN = [{ urls: ['stun:stun.cloudflare.com:3478'] }], IDLE = 10 * 60_000, SILENT = 60_000;

export default {
  async fetch(q: Request, env: Env): Promise<Response> {
    const url = new URL(q.url), from = q.headers.get('origin') ?? '', ok = env.ORIGINS.split(' ').includes(from), head = { 'access-control-allow-origin': from, vary: 'origin' };
    if (!ok) return new Response('This only answers the game.', { status: 403 });
    if (url.pathname === '/rooms' && q.method === 'POST') {
      for (let i = 0; i < 6; i++) { const code = [...crypto.getRandomValues(new Uint8Array(4))].map((b) => LETTERS[b % LETTERS.length]).join(''); if (await env.ROOMS.get(env.ROOMS.idFromName(code)).open()) return Response.json({ code }, { headers: head }); }
      return new Response('No free room', { status: 503, headers: head });
    }
    const m = /^\/rooms\/([A-Z]{4})$/.exec(url.pathname); if (m && q.headers.get('upgrade') === 'websocket') return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(q);
    return new Response('Not found', { status: 404, headers: head });
  },
};

export class Room extends DurableObject<Env> {
  private g: G.State | null = null;
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); void ctx.blockConcurrencyWhile(async () => { this.g = (await ctx.storage.get<G.State>('g')) ?? null; }); }
  private get speed() { return Number(this.env.SPEED) || 1; }
  /** the game's own clock, in ms */
  private now() { return Date.now() * this.speed; }
  /** false if the code is taken */
  async open() { if (this.g) return false; this.g = G.fresh(); await this.save(); return true; }

  async fetch(): Promise<Response> { const [client, server] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(server); return new Response(null, { status: 101, webSocket: client }); }

  private tag = (w: WebSocket) => w.deserializeAttachment() as Tag | null;
  private send(w: WebSocket, m: unknown) { try { w.send(JSON.stringify(m)); } catch { /* it has gone */ } }
  private to(id: string) { return this.ctx.getWebSockets().filter((w) => this.tag(w)?.id === id && w.readyState === WebSocket.OPEN); }
  private tell() { const now = this.now(); for (const w of this.ctx.getWebSockets()) { const t = this.tag(w); if (!t) continue; const v = G.view(this.g!, now, t.id); this.send(w, { t: 'state', v: { ...v, left: v.left / this.speed } }); } }
  private async save() { const g = this.g!; await this.ctx.storage.put('g', g); await this.ctx.storage.setAlarm(g.players.some((p) => p.here) ? (g.until ? g.until / this.speed : Date.now() + SILENT) : Date.now() + IDLE); }
  private async done() { await this.save(); this.tell(); }

  async alarm() {
    const g = this.g; if (!g) return; const now = this.now(), real = Date.now();
    if (!g.players.some((p) => p.here) && (g.scene === 'lobby' || g.scene === 'over' || g.players.every((p) => now - p.away >= (IDLE - 1000) * this.speed))) { this.g = null; for (const w of this.ctx.getWebSockets()) w.close(1000, 'closed'); await this.ctx.storage.deleteAll(); return; }
    // a laptop that was shut says nothing at all, so listen for the silence
    for (const w of this.ctx.getWebSockets()) { const t = this.tag(w), heard = this.ctx.getWebSocketAutoResponseTimestamp(w)?.getTime(); if (t && heard && real - heard > SILENT) { w.serializeAttachment(null); w.close(1001, 'silent'); G.away(g, now, t.id); } }
    const n = g.n; G.next(g, now); await this.save(); if (g.n !== n || g.scene === 'lobby') this.tell();
  }

  async webSocketMessage(w: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > 20_000) return; let m: any; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    const now = this.now(), g = this.g, no = (why: string) => { this.send(w, { t: 'no', why }); w.close(1000, why); }; if (!g) return no('none'); const me = this.tag(w);
    if (!me) {
      if (m.t !== 'join') return; const token = typeof m.token === 'string' && /^[\w-]{20,64}$/.test(m.token) ? m.token : crypto.randomUUID(), p = G.join(g, now, crypto.randomUUID().slice(0, 8), token, m.name); if (typeof p === 'string') return no(p);
      for (const o of this.to(p.id)) { o.serializeAttachment(null); this.send(o, { t: 'no', why: 'elsewhere' }); o.close(1000, 'elsewhere'); }
      w.serializeAttachment({ id: p.id, chat: 0 } satisfies Tag); this.send(w, { t: 'hello', token, ice: await this.ice() }); return this.done();
    }
    const p = g.players.find((x) => x.id === me.id); if (!p) return;
    switch (m.t) {
      case 'start': if (G.start(g, now, me.id)) await this.done(); return;
      case 'vote': G.vote(g, now, me.id, m.v); return this.done();
      case 'point': G.point(g, now, me.id, m.at); return this.done();
      case 'again': G.again(g, now); return this.done();
      case 'mic': p.mic = !!m.on; return this.done();
      case 'leave': w.serializeAttachment(null); G.leave(g, now, me.id); w.close(1000, 'left'); return this.done();
      // the dead can only talk to the dead
      case 'chat': { const text = String(m.text ?? '').replace(/\s+/g, ' ').trim().slice(0, G.LONGEST); if (!text || now - me.chat < 400 * this.speed) return; w.serializeAttachment({ ...me, chat: now }); const ghosts = !p.alive && g.scene !== 'lobby' && g.scene !== 'over'; for (const x of g.players) if (!ghosts || !x.alive) for (const o of this.to(x.id)) this.send(o, { t: 'chat', from: p.id, text, ghosts }); return; }
      // two browsers finding each other, for voice
      case 'rtc': if (typeof m.to === 'string' && m.to !== me.id) for (const o of this.to(m.to)) this.send(o, { t: 'rtc', from: me.id, e: m.e, d: m.d }); return;
    }
  }
  async webSocketClose(w: WebSocket) { const t = this.tag(w); try { w.close(); } catch { /* already closed */ } if (!t || !this.g) return; w.serializeAttachment(null); if (this.to(t.id).length) return; if (this.g.scene === 'lobby') G.leave(this.g, this.now(), t.id); else G.away(this.g, this.now(), t.id); await this.done(); }
  async webSocketError(w: WebSocket) { await this.webSocketClose(w); }

  private async ice(): Promise<unknown[]> {
    const { TURN_KEY_ID: id, TURN_KEY_API_TOKEN: key } = this.env; if (!id || !key) return STUN;
    try { const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ ttl: 14_400 }) }); return r.ok ? ((await r.json()) as { iceServers: unknown[] }).iceServers : STUN; } catch { return STUN; }
  }
}

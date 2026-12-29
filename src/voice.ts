/** Voices go straight from each player to each other player. The server only introduces them. */
import type { Player } from '../server/game.ts'; import { listen } from './audio';
interface Peer { key: string; pc: RTCPeerConnection; first: boolean; send: RTCRtpSender | null; el: HTMLAudioElement; level: () => number; todo: Promise<unknown>; retry: number }
export class Voice {
  ice: RTCIceServer[] = []; mic: MediaStreamTrack | null = null; on = false; private peers = new Map<string, Peer>(); private vol = 1; private may: (id: string) => boolean = () => true; private mine: () => number = () => 0;
  constructor(private send: (to: string, e: string, d: unknown) => void, private muted: Set<string>) {}
  /** who is connected now, and who we are allowed to talk to */
  update(me: Player, all: Player[], may: (id: string) => boolean) {
    this.may = may; const want = new Map(all.filter((p) => p.id !== me.id && p.here).map((p) => [p.id, me.num < p.num ? `${me.conn}.${p.conn}` : `${p.conn}.${me.conn}`]));
    for (const [id, p] of this.peers) if (want.get(id) !== p.key) this.drop(id);
    for (const [id, key] of want) if (!this.peers.has(id)) this.meet(id, key, me.num < all.find((p) => p.id === id)!.num); this.route();
  }
  private meet(id: string, key: string, first: boolean) {
    const pc = new RTCPeerConnection({ iceServers: this.ice }), el = new Audio(), p: Peer = { key, pc, first, send: null, el, level: () => 0, todo: Promise.resolve(), retry: 0 }; el.autoplay = true; this.peers.set(id, p);
    pc.onicecandidate = (e) => { if (e.candidate) this.send(id, key, { c: e.candidate }); };
    pc.ontrack = (e) => { const s = new MediaStream([e.track]); el.srcObject = s; void el.play().catch(() => {}); p.level = listen(s); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && first && p.retry++ < 3) void this.offer(id, p, true); };
    if (first) { p.send = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender; void this.offer(id, p); }
  }
  private offer(id: string, p: Peer, again = false) { return (p.todo = p.todo.then(async () => { await p.pc.setLocalDescription(await p.pc.createOffer({ iceRestart: again })); this.send(id, p.key, { s: p.pc.localDescription }); }).catch((e) => console.warn('voice', e))); }
  /** something from another player's browser */
  hear(from: string, e: string, d: { s?: RTCSessionDescriptionInit; c?: RTCIceCandidateInit }) {
    const p = this.peers.get(from); if (!p || p.key !== e) return;
    p.todo = p.todo.then(async () => { if (d.c) return p.pc.addIceCandidate(d.c); if (!d.s) return; await p.pc.setRemoteDescription(d.s); if (d.s.type !== 'offer') return; const t = p.pc.getTransceivers()[0]; t.direction = 'sendrecv'; p.send = t.sender; this.route(); await p.pc.setLocalDescription(await p.pc.createAnswer()); this.send(from, p.key, { s: p.pc.localDescription }); }).catch((x) => console.warn('voice', x));
  }
  private drop(id: string) { const p = this.peers.get(id); if (!p) return; p.pc.close(); p.el.srcObject = null; this.peers.delete(id); }
  /** The dead don't talk to the living: their microphone is not sent there at all. */
  private route() { for (const [id, p] of this.peers) { const ok = this.may(id), t = this.on && ok ? this.mic : null; if (p.send && p.send.track !== t) void p.send.replaceTrack(t).catch(() => {}); p.el.muted = !ok || this.muted.has(id); p.el.volume = this.vol; } }
  volume(v: number) { this.vol = v * v; this.route(); } refresh() { this.route(); }
  /** asks for the microphone the first time. Throws if the answer is no. */
  async talk(on: boolean) {
    if (on && (!this.mic || this.mic.readyState === 'ended')) { const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); this.mic = s.getAudioTracks()[0]; this.mine = listen(s); }
    this.on = on; if (this.mic) this.mic.enabled = on; this.route();
  }
  level(id: string) { const p = this.peers.get(id); return p && !p.el.muted ? p.level() : 0; } self() { return this.on ? this.mine() : 0; }
  /** true once it has given up on somebody */
  lost(id: string) { const s = this.peers.get(id)?.pc.connectionState; return s === 'failed' || s === 'disconnected'; }
  linked(id: string) { return this.peers.get(id)?.pc.connectionState === 'connected'; }
  close() { for (const id of [...this.peers.keys()]) this.drop(id); this.mic?.stop(); this.mic = null; this.on = false; }
}

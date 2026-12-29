type Bus = 'voice' | 'music' | 'sfx';
const ctx = new AudioContext(), master = ctx.createGain(), bus = {} as Record<Bus, GainNode>, duck = ctx.createGain();
master.connect(ctx.destination); for (const b of ['voice', 'music', 'sfx'] as Bus[]) bus[b] = ctx.createGain(); const ear = ctx.createBiquadFilter(); ear.type = 'lowpass'; ear.frequency.value = 20000; bus.voice.connect(ear); ear.connect(master); bus.sfx.connect(master); bus.music.connect(duck); duck.connect(master);
/** for a while after a shot, voices sound as if they come through a wall */
export function deafen(s: number) { const f = ear.frequency, t = ctx.currentTime; f.cancelScheduledValues(t); f.setValueAtTime(420, t); f.setValueAtTime(420, t + s * .35); f.exponentialRampToValueAtTime(20000, t + s); }
const cache = new Map<string, Promise<AudioBuffer | null>>(), env: Record<string, Record<string, [string, string]>> = {}, layers: Record<string, GainNode> = {};
const get = (u: string) => { let p = cache.get(u); if (!p) { p = fetch(u).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => ctx.decodeAudioData(b)).catch(() => null); cache.set(u, p); } return p; };
const SFX = ['lift', 'paper', 'tick', 'good', 'bad', 'swell', 'gun', 'heart', 'logo', 'open', 'press', 'lamp', 'splat', 'creak', 'steps'], LOOPS = ['dread', 'vibes', 'pulse', 'hum'];
/** only for the self-playing tests: no voices, no pauses. It never stays in the address, so a reload is always the real game. */
export const FAST = new URLSearchParams(location.search).get('test') === 'nosound'; if (FAST) history.replaceState(null, '', location.pathname);
export const volume = (b: Bus, v: number) => bus[b].gain.setTargetAtTime(v * v, ctx.currentTime, 0.05);
export const wake = () => ctx.resume();
let held = false; export const suspend = (off: boolean) => { held = off; return off ? ctx.suspend() : ctx.resume(); };
export const loadCries = (cries: string[]) => { for (const c of cries) void get(`./a/${c}.ogg`); };
export async function loadAudio(who: string[], cries: string[] = []) {
  loadCries(cries);
  await Promise.all([...SFX.map((s) => get(`./a/${s}.ogg`)), ...who.map((w) => fetch(`./v/${w}.json`).then((r) => r.json()).then((j) => (env[w] = j)).catch(() => (env[w] = {})))]);
  Promise.all(LOOPS.map((n) => get(`./a/${n}.ogg`))).then((bs) => { const t = ctx.currentTime + 0.1; bs.forEach((b, i) => { if (!b) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(bus.music); s.start(t); layers[LOOPS[i]] = g; }); mix(mood); });
}
export type Mood = 'title' | 'form' | 'table' | 'count' | 'end' | 'dead'; let mood: Mood = 'title';
const MIX: Record<Mood, number[]> = { title: [.6, .35, 0, .4], form: [.55, 0, 0, .35], table: [.9, .05, .1, .55], count: [1, 0, .75, .6], end: [.3, .45, 0, .7], dead: [0, 0, 0, 0] };
export function mix(m: Mood) { mood = m; LOOPS.forEach((k, i) => layers[k]?.gain.setTargetAtTime(MIX[m][i], ctx.currentTime, m === 'dead' ? 0.02 : 0.7)); }
export function sfx(name: string, vol = 1, rate = 1, loop = false) { let src: AudioBufferSourceNode | null = null, off = false; get(`./a/${name}.ogg`).then((b) => { if (!b || off) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = loop; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(bus.sfx); s.start(); src = s; }); return () => { off = true; try { src?.stop(); } catch { /* already over */ } }; }
/** somebody's own voice, from where they sit (-1 left, 1 right). `wall` = seconds of hearing it through ringing ears. Returns what cuts it off. */
export function cry(name: string, at: number, vol: number, rate = 1, wall = 0) { let src: AudioBufferSourceNode | null = null, g: GainNode | null = null, off = false; get(`./a/${name}.ogg`).then((b) => { if (!b || off) return; const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), p = ctx.createStereoPanner(); g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; p.pan.value = at; f.type = 'lowpass'; f.frequency.value = wall ? 900 : 9000; if (wall) f.frequency.exponentialRampToValueAtTime(5000, t + wall); s.connect(f); f.connect(g); g.connect(p); p.connect(bus.sfx); s.start(); src = s; }); return () => { off = true; g?.gain.setTargetAtTime(0, ctx.currentTime, .012); try { src?.stop(ctx.currentTime + .08); } catch { /* already over */ } }; }
export interface Spoken { /** seconds of speech */ secs: number; done: Promise<void>; stop: () => void; level: () => number }
export function speak(who: string, key: string, text: string): Spoken {
  let src: AudioBufferSourceNode | null = null, t0 = 0, ended = false, finish!: () => void; const done = new Promise<void>((r) => (finish = () => { if (ended) return; ended = true; duck.gain.setTargetAtTime(1, ctx.currentTime, 0.5); r(); }));
  if (FAST) { setTimeout(finish, 30); return { secs: .03, done, stop: finish, level: () => 0 }; }
  const later = (ms: number): unknown => setTimeout(() => (ctx.state === 'suspended' && held ? later(400) : finish()), ms); // a paused game keeps its place
  get(`./v/${who}_${key}.mp3`).then((b) => { if (ended) return; if (!b) { later(Math.max(1600, text.length * 52)); return; } src = ctx.createBufferSource(); src.buffer = b; src.connect(bus.voice); src.onended = () => setTimeout(finish, 220); t0 = ctx.currentTime; src.start(); duck.gain.setTargetAtTime(0.42, ctx.currentTime, 0.15); later(b.duration * 1000 + 2500); });
  const e = env[who]?.[key]?.[1] ?? '';
  return { secs: e.length / 25 || text.length * .06, done, stop: () => { try { src?.stop(); } catch { /* not started */ } finish(); }, level: () => { if (!src || ended) return 0; const f = (ctx.currentTime - t0 + 0.02) * 25, i = Math.floor(f), a = +(e[i] ?? 0), b = +(e[i + 1] ?? 0); return (a + (b - a) * (f - i)) / 9; } };
}
/** how loud a real person is, 0 to 1. It only measures: the sound itself is played by src/voice.ts. */
export function listen(s: MediaStream) { const a = ctx.createAnalyser(), b = new Float32Array(512); a.fftSize = 512; ctx.createMediaStreamSource(s).connect(a); return () => { a.getFloatTimeDomainData(b); let t = 0; for (const x of b) t += x * x; return Math.min(1, Math.max(0, Math.sqrt(t / 512) - .008) * 9); }; }

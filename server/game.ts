/** Online mode: the rules, with nobody trusted but the server. It runs inside the room (server/index.ts) and in tools/online-sim.ts.
 *  A room moves from scene to scene. Each scene has a number (n) and a time it ends. Presses and fingers stay secret until their scene is over. */
import script from '../src/script.json' with { type: 'json' };
import spoken from '../public/v/host.json' with { type: 'json' };

export type Vote = 'A' | 'D';
export type Scene = 'lobby' | 'intro' | 'read' | 'vote' | 'count' | 'point' | 'fingers' | 'out' | 'last' | 'over';
export type Kind = 'together' | 'alone' | 'nobody' | 'walk';
export interface Player { id: string; num: number; name: string; char: string; /** still in the game */ alive: boolean; /** connected */ here: boolean; /** how they went */ how?: 'shot' | 'left'; /** goes up each time they connect, so voice knows to start again */ conn: number; mic: boolean }
export interface Turn { s: string; votes: Record<string, Vote>; danger: string[]; points: Record<string, string>; out?: string }
export interface State {
  scene: Scene; n: number; until: number; since: number; round: number; s: string; used: string[]; lines: string[];
  players: (Player & { token: string; away: number })[]; votes: Record<string, Vote>; danger: string[]; points: Record<string, string>; out?: string; log: Turn[]; end?: { kind: Kind; home: string[]; votes: Record<string, Vote> };
}
/** what one player is allowed to know */
export interface View extends Omit<State, 'players' | 'until' | 'since' | 'used'> { players: Player[]; /** ms until this scene ends */ left: number; me: string; leader: string; /** who has pressed or pointed, but not what */ done: string[] }

export const MOST = 8, FEWEST = 3, VOTE = 60, POINT = 45, /** nobody can rush the talking */ TALK = 15, GRACE = 30, LONGEST = 200;
const CHARS = ['nia', 'marcus', 'kai', 'ivy', 'zara', 'omar', 'damian', 'celeste', 'maya', 'theo', 'leo', 'bea', 'dana', 'walt'];
const LINES = script.host as Record<string, string>, ENV = spoken as unknown as Record<string, [string, string]>, SENTENCES = Object.keys(LINES).filter((k) => /^s_/.test(k));
const pick = <X>(a: X[]) => a[Math.floor(Math.random() * a.length)], shuffle = <X>(a: X[]) => { const l = [...a]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
/** some lines have two or three versions */
const say = (k: string) => pick([k, k + '_b', k + '_c'].filter((x) => x in LINES));
/** Seconds the host needs. Lines that are not recorded yet are only shown, for as long as src/audio.ts shows them. */
const talk = (l: string[]) => l.reduce((t, k) => t + (ENV[k]?.[0] === LINES[k] ? ENV[k][1].length / 25 + .25 : Math.max(1.6, LINES[k].length * .052)) + .45, 0);
/** letters, numbers and a little punctuation, so a name can never be markup */
export const clean = (s: unknown) => String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();

export const fresh = (): State => ({ scene: 'lobby', n: 0, until: 0, since: 0, round: 0, s: '', used: [], lines: [], players: [], votes: {}, danger: [], points: {}, log: [] });
export const alive = (g: State) => g.players.filter((p) => p.alive);
export const leader = (g: State) => (g.players.find((p) => p.here) ?? g.players[0])?.id ?? '';
const playing = (g: State) => g.scene !== 'lobby' && g.scene !== 'over', bled = (g: State) => g.players.some((p) => p.how === 'shot');

function go(g: State, now: number, scene: Scene, secs: number, lines: string[] = []) { g.scene = scene; g.n++; g.since = now; g.until = secs ? now + secs * 1000 : 0; g.lines = lines; }

/** Somebody comes in, or comes back with the token they were given. */
export function join(g: State, now: number, id: string, token: string, name: string): 'full' | 'started' | 'name' | State['players'][number] {
  const was = g.players.find((p) => p.token === token);
  if (was) { was.here = true; was.conn++; was.away = 0; was.mic = false; return was; }
  if (!clean(name)) return 'name'; if (g.scene !== 'lobby') return 'started'; if (g.players.length >= MOST) return 'full';
  const p = { id, token, num: g.players.length + 1, name: clean(name), char: '', alive: true, here: true, conn: 1, away: 0, mic: false }; g.players.push(p); return p;
}
const renumber = (g: State) => g.players.forEach((p, i) => { p.num = i + 1; });

/** They pressed Leave, or never came back. */
export function leave(g: State, now: number, id: string) {
  const p = g.players.find((x) => x.id === id); if (!p) return;
  if (!playing(g)) { g.players = g.players.filter((x) => x !== p); if (g.scene === 'lobby') renumber(g); return; }
  p.here = false; p.away ||= now; if (!p.alive) return; p.alive = false; p.how = 'left'; delete g.votes[id]; delete g.points[id]; g.danger = g.danger.filter((x) => x !== id);
  const two = alive(g).length;
  if (two < 2 && g.scene !== 'last') walk(g, now); else if (two === 2 && g.s !== 's7' && ['read', 'vote', 'count', 'point', 'fingers'].includes(g.scene)) read(g, now); /* only two left: straight to the last sentence */ else early(g, now);
}
export function away(g: State, now: number, id: string) { const p = g.players.find((x) => x.id === id); if (!p) return; p.here = false; p.mic = false; p.away = now; early(g, now); }
function walk(g: State, now: number) { const home = alive(g).map((p) => p.id); g.end = { kind: 'walk', home, votes: {} }; go(g, now, 'over', 0, ['walk']); }

export function start(g: State, now: number, id: string): boolean {
  if (g.scene !== 'lobby' || id !== leader(g)) return false; g.players = g.players.filter((p) => p.here); if (g.players.length < FEWEST) return false; renumber(g);
  const c = shuffle(CHARS); g.players.forEach((p, i) => { p.char = c[i]; p.alive = true; delete p.how; }); Object.assign(g, { round: 0, used: [], log: [], votes: {}, points: {}, danger: [] }); g.s = ''; delete g.end; delete g.out;
  const l = ['o1', 'o2']; go(g, now, 'intro', 4 + talk(l), l); return true;
}
/** back to the lobby, for another game with the same people */
export function again(g: State, now: number) { if (g.scene !== 'over') return; g.players = g.players.filter((p) => p.here); renumber(g); for (const p of g.players) { p.alive = true; delete p.how; } go(g, now, 'lobby', 0); }

function read(g: State, now: number) {
  for (const p of alive(g)) if (!p.here && now - p.away > GRACE * 1000) { p.alive = false; p.how = 'left'; }
  const l = alive(g); if (l.length < 2) return walk(g, now); g.round++; g.votes = {}; g.points = {}; g.danger = []; delete g.out;
  if (l.length === 2) { g.s = 's7'; const w = [g.players.filter((p) => !p.alive).length === 6 ? 'f1' : 'f1_o', 's7', 'f2']; return go(g, now, 'read', 1.5 + talk(w), w); }
  // never the same subject as the last two sentences
  const last = g.used.slice(-2).map((s) => s.slice(0, 3)); let free = SENTENCES.filter((s) => !g.used.includes(s) && !last.includes(s.slice(0, 3))); if (!free.length) free = SENTENCES; g.s = pick(free); g.used.push(g.s);
  const w = [say(g.round === 1 || !bled(g) ? 'r0' : 'r' + (8 - l.length)), g.s]; go(g, now, 'read', 1.5 + talk(w), w);
}
export function vote(g: State, now: number, id: string, v: unknown) { const p = g.players.find((x) => x.id === id); if (g.scene !== 'vote' || !p?.alive || g.votes[id] || (v !== 'A' && v !== 'D')) return; g.votes[id] = v; early(g, now); }

/** who has to point: everybody safe, or everybody, when nobody is */
export const pointers = (g: State) => { const l = alive(g).map((p) => p.id), safe = l.filter((x) => !g.danger.includes(x)); return safe.length ? safe : l; };
export function point(g: State, now: number, id: string, at: unknown) { if (g.scene !== 'point' || typeof at !== 'string' || id === at || !pointers(g).includes(id) || !g.danger.includes(at)) return; g.points[id] = at; early(g, now); }

/** everybody who is here has done it: no need to wait for the clock, but leave time to talk */
function early(g: State, now: number) {
  const here = new Set(g.players.filter((p) => p.here).map((p) => p.id)), need = g.scene === 'vote' ? alive(g).map((p) => p.id) : g.scene === 'point' ? pointers(g) : null; if (!need) return;
  const done = g.scene === 'vote' ? g.votes : g.points; if (need.some((x) => here.has(x) && !done[x]) || !need.some((x) => here.has(x))) return; g.until = Math.min(g.until, Math.max(now + 1500, g.since + TALK * 1000));
}

function count(g: State, now: number) {
  const l = alive(g).map((p) => p.id), A = l.filter((x) => g.votes[x] === 'A'), D = l.filter((x) => g.votes[x] === 'D'), none = l.filter((x) => !g.votes[x]), say_: string[] = none.length ? [say('late')] : [];
  // Not pressing is never safe.
  if (A.length === D.length || (!none.length && (!A.length || !D.length))) { g.danger = l; say_.push(A.length === D.length ? say('even') : 'all'); }
  else { const small = A.length < D.length ? A : D; g.danger = [...small, ...none]; say_.push(say(small === D ? 'sideA' : 'sideD')); if (g.danger.length === 1) say_.push(say('lone')); }
  go(g, now, 'count', 3.5 + l.length * .34 + talk(say_), say_);
}
function fingers(g: State, now: number) {
  if (!g.danger.length) return read(g, now); if (g.danger.length === 1) for (const x of pointers(g)) if (x !== g.danger[0]) g.points[x] = g.danger[0];
  for (const [a, b] of Object.entries(g.points)) if (!g.danger.includes(b)) delete g.points[a];
  const tally = (x: string) => Object.values(g.points).filter((y) => y === x).length, top = Math.max(...g.danger.map(tally)), most = g.danger.filter((x) => tally(x) === top), w = [say('point')]; g.out = pick(most); if (most.length > 1) w.push(say('tie'));
  g.log.push({ s: g.s, votes: g.votes, danger: g.danger, points: g.points, out: g.out }); go(g, now, 'fingers', 2 + Object.keys(g.points).length * .64 + talk(w), w);
}
function out(g: State, now: number) {
  const p = g.players.find((x) => x.id === g.out)!; if (!p.alive) return read(g, now); const first = !bled(g), n = alive(g).length, w = ['kp' + p.num, ...(first ? ['first', 'after1', 'after2', 'pot'] : [])];
  go(g, now, 'out', (first ? 14 + n * 1.3 : 11 + n * 1) + talk(w), w);
}
function last(g: State, now: number) {
  const l = alive(g).map((p) => p.id), v = Object.fromEntries(l.map((x) => [x, g.votes[x] ?? 'D'])) as Record<string, Vote>, yes = l.filter((x) => v[x] === 'A'), kind: Kind = !yes.length ? 'together' : yes.length === 1 ? 'alone' : 'nobody';
  g.votes = v; g.end = { kind, home: kind === 'together' ? l : kind === 'alone' ? yes : [], votes: v }; g.log.push({ s: g.s, votes: v, danger: [], points: {} }); const w = [kind === 'alone' ? 'won' : kind]; go(g, now, 'last', 12 + talk(w), w);
}

/** the clock has run out on this scene */
export function next(g: State, now: number) {
  if (!playing(g) || now < g.until) return;
  switch (g.scene) {
    case 'intro': return read(g, now);
    case 'read': return go(g, now, 'vote', VOTE);
    case 'vote': return g.s === 's7' ? last(g, now) : count(g, now);
    case 'count': return g.danger.length > 1 ? go(g, now, 'point', POINT) : fingers(g, now);
    case 'point': return fingers(g, now);
    case 'fingers': return out(g, now);
    case 'out': { const p = g.players.find((x) => x.id === g.out)!; if (p.alive) { p.alive = false; p.how = 'shot'; } return read(g, now); }
    case 'last': for (const p of alive(g)) if (!g.end!.home.includes(p.id)) { p.alive = false; p.how = 'shot'; } return go(g, now, 'over', 0);
  }
}

/** Presses and fingers are left out while they are secret, except your own. */
export function view(g: State, now: number, me: string): View {
  const { until, since: _s, used: _u, players, ...rest } = g, mine = <X>(o: Record<string, X>): Record<string, X> => (me in o ? { [me]: o[me] } : {}), out = g.scene === 'count' || g.scene === 'point' ? undefined : g.out;
  return { ...rest, out, players: players.map(({ token: _t, away: _a, ...p }) => p), votes: g.scene === 'vote' ? mine(g.votes) : g.votes, points: g.scene === 'point' ? mine(g.points) : g.points, done: Object.keys(g.scene === 'vote' ? g.votes : g.scene === 'point' ? g.points : {}), left: until ? Math.max(0, until - now) : 0, me, leader: leader(g) };
}

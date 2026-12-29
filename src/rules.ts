/** The game itself, with nothing on screen, so that tools/sim.ts can play it thousands of times.
 *  A sentence is read. Everybody presses Agree or Disagree. The bigger side is safe. Each safe person points at somebody on the smaller side. The most pointed-at is out. */
import { PEOPLE, PAIRS, SENTENCES, SEVEN, TRAITS, cast, deal, way, type Way, type Nature, type Npc, type Vote, type Who } from './people.ts';
export { SEVEN, cast, deal, way, type Way, type Npc, type Vote, type Who };
export type End = 'shot' | 'together' | 'alone' | 'betrayed' | 'nobody';
export interface Round { s: string; votes: Partial<Record<Who, Vote>>; danger: Who[]; points: Partial<Record<Who, Who>>; out?: Who }
export interface Game { me: Nature; here: Npc[]; gone: Npc[]; used: string[]; s: string; bond: Record<string, number>; log: Round[]; cast?: Npc[]; /** once in a while somebody won't play along: what they do, and after how many deaths */ odd?: { how: 'run' | 'refuse'; at: number }; /** the ones who went that way */ fell?: Partial<Record<Npc, 'run' | 'refuse'>> }
const R = Math.random, pick = <X>(a: X[]) => a[Math.floor(R() * a.length)], clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), key = (a: Who, b: Who) => a + '>' + b;
export const natureOf = (g: Game, w: Who): Nature => (w === 'you' ? g.me : PEOPLE[w].nature);
/** 1 for two people who are the same, -1 for opposites */
const alike = (a: Nature, b: Nature) => 1 - TRAITS.reduce((s, t) => s + Math.abs(a[t] - b[t]), 0) / 5 / 1.6;
export const bond = (g: Game, a: Npc, b: Who) => g.bond[key(a, b)] ?? 0;
export const feel = (g: Game, a: Npc, b: Who, d: number) => { g.bond[key(a, b)] = clamp(bond(g, a, b) + d, -2, 2); };
/** in words, for the notebook */
export const mind = (g: Game, n: Npc) => { const b = bond(g, n, 'you'); return b > .45 ? 'likes you' : b < -.35 ? 'does not like you' : 'is not sure about you'; };
/** which of tonight's seven is that kind of person */
export const being = (w: (typeof PAIRS)[number][0]) => SEVEN.find((n) => way(n) === w)!;
/** Is this the round where somebody runs, or won't press? Frightened and angry people run. Good and brave ones refuse. */
export function rebel(g: Game): { n: Npc; how: 'run' | 'refuse' } | null { const o = g.odd; if (!o || g.gone.length !== o.at || g.here.length < 3) return null; const w = (n: Npc) => { const t = PEOPLE[n].nature; return (o.how === 'run' ? (6 - t.brave) + (6 - t.calm) * .8 : t.kind + t.honest + t.brave) + R() * 3; }; return { n: [...g.here].map((n) => [w(n), n] as const).sort((a, b) => b[0] - a[0])[0][1], how: o.how }; }
export const everyone = (g: Game): Who[] => ['you', ...g.here], last = (g: Game) => g.here.length === 1, pot = (g: Game) => g.gone.length;
export function newGame(me: Nature): Game { const g: Game = { me, here: [...SEVEN], gone: [], used: [], s: '', bond: {}, log: [], cast: [...SEVEN], fell: {} }, x = R(); if (x < .2) g.odd = { how: x < .09 ? 'run' : 'refuse', at: 1 + Math.floor(R() * 4) }; for (const a of SEVEN) for (const b of ['you', ...SEVEN] as Who[]) if (a !== b) g.bond[key(a, b)] = alike(PEOPLE[a].nature, natureOf(g, b)); { const a = being('nia'), b = being('damian'); g.bond[key(a, b)] = -2; g.bond[key(b, a)] = -1; } choose(g); return g; }
/** how likely somebody is to agree, going only by what they are like */
export function leans(n: Nature, s: string) { const [t, d] = SENTENCES[s], p = [.06, .2, .5, .8, .94][n[t] - 1]; return d > 0 ? p : 1 - p; }
/** The house has read your test. More often than not it picks a sentence where your honest answer leaves you on the smaller side. */
export function choose(g: Game) {
  if (last(g)) { g.s = 's7'; return; } const used = g.used.slice(-2).map((s) => SENTENCES[s][0]), free = Object.keys(SENTENCES).filter((s) => !g.used.includes(s) && !used.includes(SENTENCES[s][0]));
  const score = (s: string) => { const yes = g.here.reduce((a, n) => a + leans(PEOPLE[n].nature, s), 0), share = yes / g.here.length, mine = leans(g.me, s) > .5; return -Math.abs(share - .5) * 1.6 + (mine === share < .5 ? .45 : 0) + R() * .8; };
  g.s = free.map((s) => [score(s), s] as const).sort((a, b) => b[0] - a[0])[0][1]; g.used.push(g.s);
}
/** what your own test says you would press */
export const expected = (g: Game): Vote => (leans(g.me, g.s) > .5 ? 'A' : 'D');
export function ballot(g: Game): Partial<Record<Npc, Vote>> { const o: Partial<Record<Npc, Vote>> = {}; for (const n of g.here) o[n] = R() < leans(PEOPLE[n].nature, g.s) ? 'A' : 'D'; return o; }
/** who is on the smaller side. An even split, or everybody the same: all of them. */
export function count(g: Game, you: Vote, votes: Partial<Record<Npc, Vote>>): Round {
  const all: Partial<Record<Who, Vote>> = { you, ...votes }, ws = everyone(g), A = ws.filter((w) => all[w] === 'A'), D = ws.filter((w) => all[w] === 'D'), small = A.length < D.length ? A : D, danger = A.length === D.length || !small.length ? ws : small;
  if (you !== expected(g)) for (const n of g.here) feel(g, n, 'you', PEOPLE[n].nature.honest >= 4 ? -.25 : -.1); for (const n of g.here) for (const w of ws) if (w !== n && all[w] === all[n]) feel(g, n, w, way(n) === 'maya' ? .45 : .1);
  return { s: g.s, votes: all, danger, points: {} };
}
/** the order hands go up in */
export const order = (): Npc[] => (['leo', 'nia', 'damian', 'zara', 'maya', 'kai', 'dana'] as const).map(being);
/** You have pointed at somebody, or, if you are in danger, you are looking at somebody. Now everybody else points. */
export function point(g: Game, r: Round, you: Npc) {
  const danger = r.danger, safe = everyone(g).filter((w) => danger.length === g.here.length + 1 || !danger.includes(w)), tally: Partial<Record<Who, number>> = {}, put = (a: Who, b: Who) => { r.points[a] = b; tally[b] = (tally[b] ?? 0) + 1; };
  if (safe.includes('you')) put('you', you); const seen = safe.includes('you') ? null : you, side = ['you', ...SEVEN], ORDER = order();
  if (danger.length === 1) for (const n of ORDER) { if (safe.includes(n)) put(n, danger[0]); }
  else for (const n of ORDER) { if (!safe.includes(n)) continue; const near = (w: Who) => (w === 'you' ? 3 : Math.abs(side.indexOf(w) - side.indexOf(n)));
    const is = way(n), want = (w: Who) => -bond(g, n, w) * .9 + R() * 1.1 + (is === 'zara' ? natureOf(g, w).kind * .22 : 0) + (is === 'kai' || is === 'dana' ? (tally[w] ?? 0) * .8 : 0) + (is === 'leo' ? 1.6 - near(w) * .4 : 0) - (w === 'you' && n === seen ? .5 + PEOPLE[n].nature.kind * .3 : 0);
    put(n, danger.filter((w) => w !== n).sort((a, b) => 0).map((w) => [want(w), w] as const).sort((a, b) => b[0] - a[0])[0][1]); }
  const top = Math.max(...danger.map((w) => tally[w] ?? 0)); r.out = pick(danger.filter((w) => (tally[w] ?? 0) === top));
  for (const [a, b] of Object.entries(r.points) as [Who, Who][]) if (b !== 'you') feel(g, b, a, way(b) === 'damian' ? -1.1 : -.6); g.log.push(r); return tally;
}
export function kill(g: Game, w: Who) { if (w === 'you') return; g.here = g.here.filter((n) => n !== w); g.gone.push(w); }
/** the last sentence: does the other one take it all? */
export function lastVote(g: Game): Vote { const n = g.here[0], t = PEOPLE[n].nature; return R() < clamp(.5 + (3 - t.kind) * .09 + (3 - t.trusting) * .07 - bond(g, n, 'you') * .3, .06, .94) ? 'A' : 'D'; }
export const ending = (you: Vote, them: Vote): End => (you === 'D' ? (them === 'D' ? 'together' : 'betrayed') : them === 'D' ? 'alone' : 'nobody');

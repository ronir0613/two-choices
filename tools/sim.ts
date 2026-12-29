/** Plays thousands of games, to check the balance. node tools/sim.ts [games]
 *  honest: always presses what the test says. random: a coin. reader: presses with the side the notebook says is bigger, points at whoever likes them least, looks at the kindest friend. */
import * as R from '../src/rules.ts'; import { PEOPLE, TRAITS, cast, deal, type Nature } from '../src/people.ts';
const N = +(process.argv[2] ?? 6000), pick = <X>(a: X[]) => a[Math.floor(Math.random() * a.length)];
for (const how of ['honest', 'random', 'reader']) {
  let last = 0, home = 0; const out: number[] = Array(8).fill(0), first: Record<string, number> = {}, opp: Record<string, number> = {}, ends: Record<string, number> = {}; let danger = 0, rounds = 0, everyone = 0, size = 0;
  for (let k = 0; k < N; k++) {
    cast(deal());
    const me = Object.fromEntries(TRAITS.map((t) => [t, pick([1, 2, 2, 4, 4, 5])])) as Nature, g = R.newGame(me); let dead = false;
    while (!R.last(g)) {
      const yes = g.here.reduce((a, n) => a + R.leans(PEOPLE[n].nature, g.s), 0), v: R.Vote = how === 'honest' ? R.expected(g) : how === 'random' ? pick(['A', 'D']) : yes > g.here.length / 2 ? 'A' : 'D', r = R.count(g, v, R.ballot(g)), inD = r.danger.includes('you'), all = r.danger.length === g.here.length + 1; rounds++; danger += +inD; everyone += +all; size += r.danger.length;
      const o = (inD && !all ? g.here.filter((n) => !r.danger.includes(n)) : g.here.filter((n) => r.danger.includes(n))), at = how === 'reader' ? [...o].sort((a, b) => (inD && !all ? R.bond(g, b, 'you') + PEOPLE[b].nature.kind * .3 - R.bond(g, a, 'you') - PEOPLE[a].nature.kind * .3 : R.bond(g, a, 'you') - R.bond(g, b, 'you')))[0] : pick(o);
      R.point(g, r, at); if (!g.gone.length && r.out) first[r.out] = (first[r.out] ?? 0) + 1; if (r.out === 'you') { out[g.gone.length]++; dead = true; break; } R.kill(g, r.out!); R.choose(g);
    }
    if (dead) continue; last++; const n = g.here[0]; opp[n] = (opp[n] ?? 0) + 1; const e = R.ending(how === 'honest' ? 'D' : how === 'random' ? pick(['A', 'D']) : R.bond(g, n, 'you') > .2 ? 'D' : 'A', R.lastVote(g)); ends[e] = (ends[e] ?? 0) + 1; if (e === 'together' || e === 'alone') home++;
  }
  const p = (x: number, of = N) => (x / of * 100).toFixed(0) + '%', list = (o: Record<string, number>, of = N) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, x]) => `${k} ${p(x, of)}`).join(', ');
  console.log(`${how}: last two ${p(last)}, home ${p(home)} | in danger ${p(danger, rounds)} of rounds, nobody safe ${p(everyone, rounds)}, ${(size / rounds).toFixed(1)} in danger\n   you go in round ${out.slice(0, 6).map((x) => p(x)).join(' ')}\n   first out: ${list(first)}\n   last with you: ${list(opp, last)}\n   ${list(ends, last)}`);
}

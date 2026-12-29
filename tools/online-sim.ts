/** Plays thousands of online games with a made-up clock, and checks that nothing secret leaks and nobody gets stuck. node tools/online-sim.ts [games] */
import * as G from '../server/game.ts';
const N = +(process.argv[2] ?? 4000), pick = <X>(a: X[]) => a[Math.floor(Math.random() * a.length)], must = (ok: unknown, why: string, g: G.State) => { if (!ok) { console.error(why, JSON.stringify(g, null, 1)); process.exit(1); } }, ends: Record<string, number> = {}; let mins = 0, scenes = 0;
for (let k = 0; k < N; k++) {
  const g = G.fresh(), many = 3 + (k % 6), idle = k % 4 === 0 ? .2 : 0, quit = k % 5 === 0 ? .02 : 0; let now = 1e6, t0 = now;
  for (let i = 0; i < many; i++) must(typeof G.join(g, now, 'p' + i, 'token' + i, 'Name ' + i) === 'object', 'join', g);
  must(!G.start(g, now, 'p1'), 'only the leader starts', g); must(G.start(g, now, 'p0'), 'start', g); must(G.join(g, now, 'x', 'x', 'Late') === 'started', 'late', g); must(new Set(g.players.map((p) => p.char)).size === many, 'two people look the same', g);
  for (let step = 0; g.scene !== 'over'; step++) {
    must(step < 400, 'stuck', g); const n = g.n, here = G.alive(g); scenes++;
    if (g.scene === 'vote') for (const p of here) if (Math.random() >= idle) G.vote(g, now + 1000, p.id, pick(['A', 'D']));
    if (g.scene === 'point') for (const p of here) if (Math.random() >= idle) { G.point(g, now + 1000, p.id, p.id); G.point(g, now + 1000, p.id, pick(g.danger)); }
    for (const p of g.players) { const v = G.view(g, now, p.id), s = JSON.stringify(v); must(!s.includes('token'), 'a token leaked', g); if (g.scene === 'vote') must(Object.keys(v.votes).every((x) => x === p.id), 'a press leaked', g); if (g.scene === 'point') must(Object.keys(v.points).every((x) => x === p.id), 'a finger leaked', g); if (g.scene === 'read' || g.scene === 'vote' || g.scene === 'count') must(!v.out, 'the end leaked', g); }
    if (Math.random() < quit) { const p = pick(here); if (Math.random() < .5) G.leave(g, now, p.id); else G.away(g, now, p.id); } if (g.n !== n) continue;
    if (g.scene === 'point' || g.scene === 'count') must(G.alive(g).length > 2, 'the last two never point', g); must(g.until > now, 'no end time', g); now = g.until; G.next(g, now); must(g.n > n, 'the clock did nothing', g);
  }
  mins += (now - t0) / 6e4; ends[g.end!.kind] = (ends[g.end!.kind] ?? 0) + 1; G.again(g, now); must(g.scene === 'lobby', 'again', g);
}
console.log(`${N} games, ${scenes} scenes, no leaks, nobody stuck. ${(mins / N).toFixed(1)} minutes a game.`, ends);

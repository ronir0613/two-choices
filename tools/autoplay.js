/** Plays a whole game through the real buttons. aim: the ending to steer for: together, alone, betrayed, nobody, shot, or '' for whatever happens. safe: false lets you be shot. */
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), pick = (a) => a[Math.floor(Math.random() * a.length)];
export async function autoplay(aim = '', limit = 170000) {
  const id = (x) => document.querySelector(`[data-id="${x}"]`), log = [], t0 = Date.now(), errs = []; addEventListener('error', (e) => errs.push(e.message)); addEventListener('unhandledrejection', (e) => errs.push(String(e.reason?.stack ?? e.reason).slice(0, 300)));
  const R = await import('/src/rules.ts'), P = await import('/src/people.ts'), mine = { together: 'D', alone: 'A', betrayed: 'D', nobody: 'A' }[aim], theirs = { together: 9, alone: 9, betrayed: -9, nobody: -9 }[aim]; let backs = 0, pages = 0;
  while (!window.__end && Date.now() - t0 < limit && !errs.length) {
    await wait(20); if (!window.__ask) continue; const g = window.game(), go = (b) => { log.push(b.dataset.id); b.click(); };
    const one = ['sure', 'new', 'go', 'ok'].map(id).find(Boolean); if (one) { go(one); await wait(60); continue; }
    if (id('q0')) { if (id('back') && backs < 2) { backs++; go(id('back')); } else go(pick([id('q0'), id('q1')])); await wait(5); continue; }
    if (mine) for (const n of g.here) g.bond[n + '>you'] = theirs; // steer the others: loved, or hated at the very end
    if (mine && !R.last(g)) for (const n of g.here) g.bond[n + '>you'] = 9;
    if (id('A') && id('D')) { if (Math.random() < .3) { dispatchEvent(new KeyboardEvent('keydown', { key: 'n' })); for (const p of ['rules', 'you', ...P.SEVEN]) { document.querySelector(`[data-p="${p}"]`).click(); pages++; if (/undefined|NaN/.test(document.querySelector('.notes').textContent)) errs.push('notebook ' + p); } document.querySelector('[data-close]').click(); } const yes = g.here.reduce((a, n) => a + R.leans(P.PEOPLE[n].nature, g.s === 's7' ? 's_k1' : g.s), 0); go(id(R.last(g) && mine ? mine : mine ? (yes > g.here.length / 2 ? 'A' : 'D') : pick(['A', 'D']))); await wait(60); continue; }
    const w = [...document.querySelectorAll('.hot.who')]; if (w.length) { go(pick(w)); await wait(40); }
  }
  return { aim, end: window.__end, errs, pages, secs: Math.round((Date.now() - t0) / 1000), last: log.slice(-6) };
}

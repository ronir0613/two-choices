/** Starts one step from the end and plays each ending. Used through tools/autoplay.js: open /?test=nosound, then import this and call near('alone'), and reload between endings. */
export async function near(aim) {
  const R = window.rules; R.cast(['nia', 'kai', 'zara', 'damian', 'maya', 'leo', 'dana']); const g = R.newGame({ kind: 4, honest: 4, brave: 2, calm: 4, trusting: 4 }); for (const n of ['zara', 'nia', 'kai', 'dana', 'damian', 'leo']) R.kill(g, n); g.log = [{ s: 's_k1', votes: { you: 'A', maya: 'A', zara: 'D' }, danger: ['zara'], points: { you: 'zara', maya: 'zara' }, out: 'zara' }]; if (aim === 'shot') { g.here = ['maya', 'leo']; g.gone.pop(); } R.choose(g); localStorage.setItem('tc-save-4', JSON.stringify({ g }));
}

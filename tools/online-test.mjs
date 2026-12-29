/** Eight made-up players play one whole game on the real room server. Start it first: npm run rooms. node tools/online-test.mjs [http://127.0.0.1:8787] [CODE people]
 *  With a code, that many made-up players join your room instead, press, point and chat, so you can try the game alone. */
const base = process.argv[2] ?? 'http://127.0.0.1:8787', origin = 'http://localhost:5199', wait = (ms) => new Promise((r) => setTimeout(r, ms)), pick = (a) => a[Math.floor(Math.random() * a.length)];
const given = process.argv[3], many = +(process.argv[4] ?? 8), NAMES = ['Asha', 'Ben', 'Chidi', 'Dov', 'Esme', 'Farah', 'Gus', 'Hana'], TALK = ['It was not me', 'Trust me, I pressed agree', 'Look at how quiet they are', 'Point at anyone else, please', 'Why would I lie to you?'];
const { WebSocket } = globalThis, code = given ?? (await (await fetch(base + '/rooms', { method: 'POST', headers: { origin } })).json()).code, all = [], fail = (m) => { console.error('FAILED', m); process.exit(1); };
/** waits until it is true, for at most 5 seconds */
const until = async (f) => { for (let i = 0; i < 100 && !f(); i++) await wait(50); return f(); };
const enter = (name, token) => new Promise((done) => {
  const p = { name, v: null, chats: [], token, rtc: [] }, w = (p.w = new WebSocket(`${base.replace('http', 'ws')}/rooms/${code}`, { headers: { origin } })); p.say = (m) => w.send(JSON.stringify(m)); let acted = -1;
  w.onopen = () => p.say({ t: 'join', name, token }); w.onclose = () => { p.closed = true; }; w.onerror = (e) => console.error(name, e.message ?? 'error');
  w.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.t === 'no') { p.no = m.why; done(p); } if (m.t === 'hello') p.token = m.token; if (m.t === 'chat') p.chats.push(m); if (m.t === 'rtc') p.rtc.push(m); if (m.t !== 'state') return; const v = (p.v = m.v), me = v.players.find((x) => x.id === v.me); done(p);
    if (v.n === acted || !me?.alive) return; acted = v.n; const late = () => 1500 + Math.random() * (given ? 14000 : 3000); if (given && ['vote', 'point'].includes(v.scene) && Math.random() < .6) setTimeout(() => p.say({ t: 'chat', text: pick(TALK) }), late());
    if (v.scene === 'vote') setTimeout(() => p.say({ t: 'vote', v: pick(['A', 'D']) }), late()); if (v.scene === 'point') setTimeout(() => p.say({ t: 'point', at: pick(v.danger.filter((x) => x !== v.me)) }), late()); };
});
for (let i = 0; i < many; i++) all.push(await enter(NAMES[i])); console.log('room', code, 'has', all.at(-1).v?.players.length ?? all.at(-1).no);
if (given) { await wait(1e9); }
if (all.some((p, i) => p.v.players[i].num !== i + 1)) fail('numbers'); if ((await enter('Ninth')).no !== 'full') fail('a ninth got in');
{ const r = await fetch(base + '/rooms', { method: 'POST', headers: { origin: 'https://example.com' } }); if (r.status !== 403) fail('another site got in'); }
all[1].say({ t: 'rtc', to: all[0].v.me, e: 'x', d: { hi: 1 } }); await wait(300); if (all[0].rtc[0]?.from !== all[1].v.me) fail('rtc'); if (all[2].rtc.length) fail('rtc went to everybody');
all[1].say({ t: 'start' }); await wait(300); if (all[0].v.scene !== 'lobby') fail('somebody else started it'); all[0].say({ t: 'start' }); await wait(300); if (all[0].v.scene !== 'intro') fail('start');
if ((await enter('Late')).no !== 'started') fail('late'); let seen = -1, dead = false, back = false; const t0 = Date.now();
while (all[0].v.scene !== 'over') { await wait(100); const v = all.find((p) => !p.closed).v; if (v.n !== seen) { seen = v.n; console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', v.scene, 'alive', v.players.filter((p) => p.alive).length, v.lines.join(' ')); }
  if (v.scene === 'vote' && !back) { back = true; const p = all[3]; p.w.close(); await wait(400); if (all[0].v.players[3].here) fail('still here'); const q = await enter(p.name, p.token); if (q.v.me !== p.v.me || q.v.players.length !== 8) fail('came back as somebody else'); all[3] = q; if (!q.v.done.includes(q.v.me)) q.say({ t: 'vote', v: 'A' }); }
  const gone = all.find((p) => p.v.players.find((x) => x.id === p.v.me)?.how === 'shot'); if (gone && !dead && v.scene !== 'over') { dead = true; const live = all.filter((p) => p.v.players.find((x) => x.id === p.v.me).alive); gone.say({ t: 'chat', text: 'from the dead' }); if (!(await until(() => gone.chats.length))) fail('the dead did not hear it'); await wait(300); if (live.some((p) => p.chats.some((c) => c.text === 'from the dead'))) fail('the living heard the dead'); live[0].say({ t: 'chat', text: 'hello' }); if (!(await until(() => all.every((p) => p.chats.some((c) => c.text === 'hello'))))) fail('chat'); }
  if (Date.now() - t0 > 9e5) fail('too long'); }
if (!dead || !back) fail('not everything was tried'); all[0].say({ t: 'again' }); await wait(300); if (all[0].v.scene !== 'lobby') fail('again'); console.log('ok', all[0].v.end?.kind); process.exit(0);

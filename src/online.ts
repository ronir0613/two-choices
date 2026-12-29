/** Online mode: up to eight real people in a room. The server (server/game.ts) says which scene it is. This plays it, with the same room, lights and hands as the game alone. */
import type { Kit } from './main'; import type { Player, View } from '../server/game.ts'; import type { Vote } from './rules'; import type { Npc, Who } from './people';
import { Line, OPEN, newRoom, type Msg, type Why } from './net'; import { Voice } from './voice';
const CAST: Npc[] = ['nia', 'marcus', 'kai', 'ivy', 'zara', 'omar', 'damian', 'celeste', 'maya', 'theo', 'leo', 'bea', 'dana', 'walt'], FEWEST = 3, MOST = 8;
const WHY: Record<Why, string> = { none: 'There is no room with that code. Check the four letters.', full: 'That room is full. Eight people can play.', started: 'That game has already started. Ask them to tell you when it ends.', name: 'Type a name first.', elsewhere: 'You opened this room in another tab.', closed: 'The room was empty for a while, so it closed.', offline: 'Can\'t reach the rooms. Check your internet and try again.' };
/** The code in the address, if somebody sent you a link. */
export const invited = () => (new URLSearchParams(location.search).get('room') ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
const out = () => location.assign(location.pathname);

export async function online(kit: Kit) {
  const { h, ui, stage, sfx, mix, tell, tag } = kit, esc = (s: string) => { const d = document.createElement('i'); d.textContent = s; return d.innerHTML; };
  let v!: View, line: Line, voice: Voice, scene = -1, running: Promise<unknown> = Promise.resolve(), ends = 0, seated = ''; const muted = new Set<string>(), heard: Record<string, number> = {};
  // ------------------------------------------------------------ who is who
  const me = () => v.players.find((p) => p.id === v.me)!, them = () => v.players.filter((p) => p.id !== v.me), by = (id: string) => v.players.find((p) => p.id === id)!, who = (id: string): Who => (id === v.me ? 'you' : (by(id).char as Npc)), npc = (id: string) => by(id).char as Npc;
  const label = (p: Player) => `${p.num} ${p.name}`, left = () => v.players.filter((p) => p.alive), playing = () => v.scene !== 'lobby' && v.scene !== 'over', shot = () => v.players.filter((p) => p.how === 'shot'), dead = () => playing() && !me().alive;
  /** the living hear the living, the dead hear everybody */
  const hears = (a: Player, b: Player) => !playing() || b.alive || !a.alive;

  // ------------------------------------------------------------ getting in
  const door = (error = '') => new Promise<{ code: string; name: string }>((go) => {
    const code = invited(), old = localStorage.getItem('tc-name') ?? '', d = h('div', 'sheet', `<form class="menu door" role="dialog" aria-label="Play online" novalidate><h2>Play online</h2><label for="nm">Your name</label><input id="nm" class="text" maxlength="12" autocomplete="nickname" value="${esc(old).replace(/"/g, '')}"><label for="cd">Room code</label><div class="row join"><input id="cd" class="text code" maxlength="4" autocomplete="off" spellcheck="false" value="${code}"><button class="btn ${code ? '' : 'quiet'}" data-go="join" type="submit">Join room</button></div><p class="bad" role="alert">${error}</p><div class="row"><button class="btn ${code ? 'quiet' : ''}" data-go="new" type="button">Start a new room</button><button class="btn quiet" data-go="back" type="button">Back</button></div></form>`), form = d.querySelector('form')!, name = d.querySelector<HTMLInputElement>('#nm')!, cd = d.querySelector<HTMLInputElement>('#cd')!, bad = d.querySelector('.bad')!; ui.append(d); (old ? cd : name).focus();
    for (const i of [name, cd]) i.addEventListener('input', () => { bad.textContent = ''; });
    const say = (t: string, at?: HTMLInputElement) => { bad.textContent = t; at?.focus(); }, named = () => { const n = name.value.trim(); if (!n) say(WHY.name, name); else localStorage.setItem('tc-name', n); return n; }; cd.addEventListener('input', () => { cd.value = cd.value.toUpperCase().replace(/[^A-Z]/g, ''); });
    form.addEventListener('submit', (e) => { e.preventDefault(); const n = named(); if (!n) return; if (cd.value.length !== 4) return say('A room code has four letters.', cd); d.remove(); go({ code: cd.value, name: n }); });
    d.querySelector('[data-go=back]')!.addEventListener('click', out); d.querySelector('[data-go=new]')!.addEventListener('click', async (e) => { const n = named(), b = e.currentTarget as HTMLButtonElement; if (!n) return; b.disabled = true; say('Opening a room.'); try { const c = await newRoom(); d.remove(); go({ code: c, name: n }); } catch { b.disabled = false; say(WHY.offline); } });
  });

  // ------------------------------------------------------------ talking: always there, from the lobby to the end
  const dock = h('section', 'dock', '<div class="log" role="log" aria-label="Chat" tabindex="0"></div><p class="now" aria-hidden="true"></p><p class="bad" role="alert"></p><form><button type="button" class="mic" aria-pressed="false">Mic off (M)</button><input class="text" maxlength="200" autocomplete="off" aria-label="Write to everybody" placeholder="Write (Enter)"></form>'); dock.setAttribute('aria-label', 'Talk');
  const log = dock.querySelector('.log')!, now = dock.querySelector('.now')!, oops = dock.querySelector('.bad')!, mic = dock.querySelector<HTMLButtonElement>('.mic')!, box = dock.querySelector<HTMLInputElement>('input')!;
  const note = (text: string, from?: Player, ghosts = false) => { const p = h('p', from ? (ghosts ? 'ghost' : '') : 'info'); if (from) { const b = h('b'); b.textContent = label(from) + (ghosts ? ', dead' : ''); p.append(b, ' '); } p.append(text); const low = log.scrollHeight - log.scrollTop - log.clientHeight < 40; log.append(p); while (log.childElementCount > 80) log.firstElementChild!.remove(); if (low) log.scrollTop = log.scrollHeight; }; new ResizeObserver(() => { log.scrollTop = log.scrollHeight; }).observe(log);
  dock.querySelector('form')!.addEventListener('submit', (e) => { e.preventDefault(); const t = box.value.trim(); if (!t) return box.blur(); line.send({ t: 'chat', text: t }); box.value = ''; });
  const speak = async () => { const on = !voice.on; mic.disabled = true; oops.textContent = ''; try { await voice.talk(on); line.send({ t: 'mic', on }); } catch { oops.textContent = 'Your browser blocked the microphone. Allow it for this page, then try again.'; } mic.disabled = false; mic.setAttribute('aria-pressed', String(voice.on)); mic.textContent = voice.on ? 'Mic on (M)' : 'Mic off (M)'; }; mic.addEventListener('click', () => void speak());
  addEventListener('keydown', (e) => { if (!v || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target as HTMLElement; if (t === box && e.key === 'Escape') { box.blur(); e.stopImmediatePropagation(); return; } if (t.matches('input, button') && e.key === 'Enter' || t.matches('input') || kit.busy()) return; if (e.key === 'Enter') { e.preventDefault(); box.focus(); } else if (e.key.toLowerCase() === 'm') void speak(); }, true);
  /** whose mouth is moving */
  const loud = () => { if (!v) return; const t = performance.now(), l: string[] = []; for (const p of v.players) { const k = p.id === v.me ? voice.self() : voice.level(p.id); if (k > .06) heard[p.id] = t; if (t - (heard[p.id] ?? -1e9) < 450) l.push(p.id === v.me ? 'You' : label(p)); } const s = l.length ? 'Talking: ' + l.join(', ') : ''; if (now.textContent !== s) now.textContent = s; for (const [id, e] of Object.entries(names)) e.classList.toggle('talking', t - (heard[id] ?? -1e9) < 450); };
  /** who is who, under every table. It lights up when they talk. */
  let names: Record<string, HTMLElement> = {}; const plaques = (but: string[] = []) => { for (const e of Object.values(names)) e.remove(); names = {}; for (const p of them()) if (p.alive && !but.includes(p.id)) names[p.id] = kit.mark(npc(p.id), `<b>${p.num}</b>${esc(p.name)}`, 'plaque', true); };

  // ------------------------------------------------------------ the lobby
  let lobby: HTMLElement | null = null; const link = () => `${location.origin}${location.pathname}?room=${line.code}`;
  function room() {
    if (!lobby) { lobby = h('div', 'lobby', `<div class="menu"><header><div><small>Room code</small><h2>${line.code}</h2></div><button class="btn quiet" data-copy>Copy invite link</button></header><ol class="seats"></ol><p class="need" role="status"></p><div class="row"><button class="btn" data-start>Start the game</button><button class="btn quiet" data-quit>Leave</button></div></div><div class="menu rules"><h3>How to play</h3>${rules()}</div>`); ui.append(lobby);
      lobby.querySelector('[data-copy]')!.addEventListener('click', async (e) => { const b = e.currentTarget as HTMLElement; try { await navigator.clipboard.writeText(link()); b.textContent = 'Copied'; } catch { prompt('Copy this link', link()); } setTimeout(() => (b.textContent = 'Copy invite link'), 2000); }); lobby.querySelector('[data-start]')!.addEventListener('click', () => line.send({ t: 'start' })); lobby.querySelector('[data-quit]')!.addEventListener('click', quit); }
    const n = v.players.length, lead = v.leader === v.me, start = lobby.querySelector<HTMLButtonElement>('[data-start]')!; lobby.querySelector('.seats')!.innerHTML = Array.from({ length: MOST }, (_, i) => { const p = v.players[i]; return p ? `<li><b>${p.num}</b><span>${esc(p.name)}</span><small>${[p.id === v.me ? 'You' : '', p.mic ? 'Mic on' : '', voice.lost(p.id) ? 'No voice, use chat' : ''].filter(Boolean).join(', ')}</small></li>` : `<li class="free"><b>${i + 1}</b><span>Empty</span></li>`; }).join('');
    start.hidden = !lead; start.disabled = n < FEWEST; const need = n < FEWEST ? `You need ${FEWEST - n} more ${FEWEST - n === 1 ? 'person' : 'people'} to start.` : lead ? 'Everybody here? Then start.' : `Waiting for ${by(v.leader).name} to start.`, e = lobby.querySelector('.need')!; if (e.textContent !== need) e.textContent = need;
  }
  const quit = () => { line.leave(); voice.close(); setTimeout(out, 80); };
  const rules = () => `<ol class="how"><li>The host reads a sentence. Talk about it.</li><li>Press Agree or Disagree in secret.</li><li>The bigger side is safe. Everybody else is in danger.</li><li>If you're safe, point at somebody in danger.</li><li>Whoever gets the most fingers is ${v && shot().length ? 'shot' : 'out'}.</li></ol>`;

  // ------------------------------------------------------------ the room, as it should be right now
  const g = kit.blank(); kit.setGame(g);
  /** Everybody sits in the same circle. You see it from your own chair, so whoever comes after you is on your left. */
  async function sit() {
    const key = v.players.map((p) => p.char).join() + v.me; if (seated === key) return; seated = key; kit.dark(true); const i = v.players.findIndex((p) => p.id === v.me), o = [...v.players.slice(i + 1), ...v.players.slice(0, i)], spare = CAST.filter((c) => !v.players.some((p) => p.char === c)), from = Math.floor((7 - o.length) / 2), l = Array.from({ length: 7 }, (_, k) => o[k - from]?.char as Npc ?? spare.pop()!);
    kit.cast(l); for (const n of CAST) delete kit.alias[n]; for (const p of o) kit.alias[p.char as Npc] = label(p); kit.hear(); await stage.recast(); for (const n of l) if (!o.some((p) => p.char === n)) stage.empty(n); stage.labels(true); stage.lamps(0); stage.lower(); stage.stare = null; stage.numb = false;
  }
  /** what the shared parts of the game look at */
  function know() {
    const o = them(); g.here = o.filter((p) => p.alive).map((p) => p.char as Npc); g.gone = o.filter((p) => p.how === 'shot').map((p) => p.char as Npc); g.s = v.s; kit.bled = shot().length > 0;
    g.log = v.log.map((r) => ({ s: r.s, votes: Object.fromEntries(Object.entries(r.votes).map(([a, b]) => [who(a), b])), danger: r.danger.map(who), points: Object.fromEntries(Object.entries(r.points).map(([a, b]) => [who(a), who(b)])), out: r.out ? who(r.out) : undefined }));
    for (const p of o) if (!p.alive && !stage.seats[p.char as Npc].gone) { if (p.how === 'left') stage.empty(p.char as Npc); else stage.remove(p.char as Npc); }
  }
  /** fell: somebody has just been shot, and the server will say so when the scene is over */
  function hud(fell = 0) { const n = left().length - fell, m = shot().length + fell; tag.hidden = kit.note.hidden = menu.hidden = false; tag.innerHTML = v.s === 's7' ? `<b>The last sentence</b><span>$${v.players.length - 2} million on the table</span>` : `<b>${v.round ? `Round ${v.round}` : 'Player ' + me().num}</b><span>${m ? `${n} alive. $${v.players.length - n} million on the table` : `${n} people. You are player ${me().num}`}</span>`; }
  const menu = h('button', 'note leave', 'Menu (Esc)', () => kit.pause()); menu.hidden = true;
  // ------------------------------------------------------------ the clock
  const clock = h('i', 'clock'); clock.setAttribute('aria-live', 'off'); const timed = (t: string, small = '', cls = '') => { tell(t, small, cls); kit.todo.append(clock); tick(); }, tick = () => { const s = Math.max(0, Math.ceil((ends - performance.now()) / 1000)), t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (clock.textContent !== t) { clock.textContent = t; clock.classList.toggle('soon', s <= 10); if (s <= 5 && s > 0 && clock.isConnected && !dead()) sfx('tick', .5); } };
  setInterval(() => { if (!v) return; if (clock.isConnected) tick(); loud(); }, 120);

  // ------------------------------------------------------------ scenes
  const wait = (s: number) => stage.wait(s), say = async (...l: string[]) => { for (const k of l) await kit.say(k, true); kit.hush(); };
  const words = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`, seats = () => g.here.slice().sort((a, b) => kit.seat(a) - kit.seat(b));
  async function play(s: View) {
    if (s.scene === 'lobby') { dock.classList.remove('small'); seated = ''; tag.hidden = kit.note.hidden = menu.hidden = true; if (over) return; mix('title'); stage.say(''); stage.lower(); kit.page(true); void stage.menuView(); kit.dark(false); room(); return; }
    lobby?.remove(); lobby = null; if (s.scene !== 'over') { over?.remove(); over = null; }
    dock.classList.toggle('small', s.scene !== 'over'); if (s.scene === 'over') return finish(s);
    await sit(); know(); stage.lower(); stage.stare = null; stage.numb = false; stage.stress = shot().length / 6; stage.thirst(shot().length / 6); hud();
    const calm = s.scene === 'intro' || s.scene === 'read' || s.scene === 'vote'; if (calm) for (const n of g.here) { stage.vote(n, null); void stage.lamp(n, 1); } kit.plates(); void stage.lamp('you', dead() ? .3 : 1); if (s.scene !== 'intro') kit.dark(false);
    if (!calm && s.scene !== 'last') for (const n of g.here) { const p = v.players.find((x) => x.char === n)!; if (s.scene !== 'count') { stage.vote(n, s.votes[p.id] ?? null); void stage.lamp(n, s.danger.includes(p.id) ? 1 : .42, .3); } }
    if (s.scene !== 'vote') void stage.table(1);
    const picking = s.scene === 'point' && !dead() && (!s.danger.includes(s.me) || s.danger.length === left().length); plaques(picking ? s.danger : []); await SCENES[s.scene]?.(s);
  }
  const SCENES: Partial<Record<View['scene'], (s: View) => Promise<unknown>>> = {
    async intro(s) { note(`You are player ${me().num}.`); kit.page(true); stage.lamps(0); mix('table'); kit.dark(false); await wait(.5); for (const n of seats()) { void stage.lamp(n, 1); sfx('lamp', .8, .9 + Math.random() * .16); await wait(.22); } void stage.lamp('you', 1); sfx('lamp', 1, .8); await say(...s.lines); },
    async read(s) { mix('table'); stage.mood(.9); kit.nerve(kit.bled ? .1 : 0); kit.page(true); await wait(.4); for (const k of s.lines) { if (k === s.s) { kit.page(); stage.say(kit.lines[k]); } await say(k); } },
    async vote(s) {
      kit.page(); stage.say(''); mix('table'); const final = s.s === 's7', n = left().length; kit.nerve(dead() ? 0 : final ? .8 : kit.bled ? .3 : .1); for (const id of s.done) if (id !== s.me) stage.pressed(npc(id));
      if (dead()) { void stage.table(1); return timed('You are out. You can still watch', 'Only the others who are out can hear you.'); } if (s.votes[s.me]) return pressed();
      void stage.voteView(1.3); timed(final ? 'Agree or disagree?' : 'Talk, then press Agree or Disagree', final ? 'Both disagree: you both go home. One agrees: that one takes it all. Both agree: both shot.' : `You want to be on the bigger side of ${n}.`); const mine = await kit.button((x) => line.send({ t: 'vote', v: x })); if (!mine) return; await wait(.4); if (scene === s.n) { void stage.table(1); pressed(); }
    },
    async count(s) {
      mix('count'); stage.mood(.7); await wait(.5); for (const n of seats()) { const p = v.players.find((x) => x.char === n)!; stage.vote(n, s.votes[p.id] ?? null); if (s.votes[p.id]) sfx('press', .55, s.votes[p.id] === 'A' ? 1.1 : .85); else stage.act(n, 'fold'); await wait(.32); } await wait(.4); await say(...s.lines);
      const all = s.danger.length === left().length, mine = s.danger.includes(s.me); for (const n of g.here) { const d = s.danger.includes(v.players.find((x) => x.char === n)!.id); if (!d) void stage.lamp(n, .42, .5); else setTimeout(() => stage.act(n, kit.fear(n)), Math.random() * 500); } if (!mine && !dead()) void stage.lamp('you', .42, .5); sfx('lamp', .7, .8); kit.nerve(dead() ? 0 : mine ? (kit.bled ? .85 : .6) : .25); stage.wring(mine && kit.bled);
      if (!dead()) tell(all ? 'Nobody is safe' : mine ? 'You are in danger' : 'You are safe', all ? '' : `${words(s.danger.length)} in danger.`, mine ? 'bad' : 'good');
    },
    async point(s) {
      mix('count'); const all = s.danger.length === left().length, mine = s.danger.includes(s.me), end = kit.bled ? 'shot' : 'out'; if (dead()) return timed('They are choosing who is ' + end); kit.nerve(mine ? .7 : .25);
      if (mine && !all) return timed('You are in danger. Talk them out of it', 'The safe side is choosing who to point at.', 'bad'); const text = () => { const at = v.points[v.me]; timed(at ? `You will point at ${label(by(at))}` : all ? 'Nobody is safe. Point at somebody' : 'You are safe. Point at somebody in danger', at ? 'You can still change your mind.' : `Whoever gets the most fingers is ${end}.`, all ? 'bad' : 'good'); };
      const o = seats().filter((n) => s.danger.includes(v.players.find((x) => x.char === n)!.id)), b = o.map((n) => { const e = kit.hot(n, kit.first(n), () => stage.spotSeat(n), 'who'); e.setAttribute('aria-label', `Point at ${kit.first(n)}`); e.setAttribute('aria-pressed', 'false'); return e; }), show = () => b.forEach((e) => e.setAttribute('aria-pressed', String(npc(v.points[v.me] ?? s.me) === e.dataset.id))); show(); text();
      for (;;) { const n = await kit.ask(); if (!n || scene !== s.n) return; const id = v.players.find((x) => x.char === n)!.id; line.send({ t: 'point', at: id }); v.points = { [v.me]: id }; show(); text(); }
    },
    async fingers(s) {
      const seen: Record<string, number> = {}, badge: Record<string, HTMLElement> = {}; tell(''); await say(s.lines[0]); for (const [a, b] of Object.entries(s.points).sort((x, y) => by(x[0]).num - by(y[0]).num)) { seen[b] = (seen[b] ?? 0) + 1; if (b === v.me) { tell(`${seen[b]} pointing at you`, '', 'bad'); kit.nerve(1); } else { const e = (badge[b] ??= kit.mark(npc(b), '', 'count')); e.innerHTML = `<b>${seen[b]}</b>`; } if (a === v.me) stage.pointAt(npc(b)); else if (by(a).alive) stage.aim(npc(a), who(b)); sfx('lift', 1, .9 + seen[b] * .08); await wait(.62); } await wait(.7); await say(...s.lines.slice(1));
    },
    async out(s) {
      const p = by(s.out!), w = who(p.id), first = !shot().length; for (const [a, b] of Object.entries(s.points)) if (a === v.me) stage.pointAt(b === v.me ? null : npc(b)); else if (by(a).alive) stage.aim(npc(a), who(b)); stage.mood(.8); await kit.narrow(w); if (w !== 'you') stage.act(w, 'slump'); await wait(.5); await say(w === 'you' ? 'kyou' : s.lines[0]); if (first) await say('first'); await wait(.7);
      if (w !== 'you') { let cut = () => {}; if (!first) { stage.act(w, 'cover'); cut = kit.cry(kit.scream(w), kit.seat(w), .55); await wait(.9); } await kit.fall(w, first, cut); hud(1); }
      else { await kit.shot(1, () => { kit.panic(g.here, first, .6); stage.lower(); for (const x of g.here) { stage.vote(x, null); void stage.lamp(x, .55); } stage.say(''); kit.nerve(0); stage.wring(false); void stage.lamp('you', .2); }, first ? 4 : 2.6); tell('You were shot', 'You can stay and watch. Only the dead can hear you now.', 'bad'); await kit.lights(); hud(1); for (const x of g.here) { stage.act(x, 'gasp'); await wait(.4); } }
      if (first) await say(...s.lines.slice(2));
    },
    async last(s) {
      const e = s.end!, l = left(), mine = me().alive; tell(''); mix('count'); await wait(1.4); for (const p of l) if (p.id !== v.me) { stage.vote(npc(p.id), e.votes[p.id]); sfx('press', 1, .8); await wait(1.1); } const home = e.home.includes(v.me), lost = l.filter((p) => !e.home.includes(p.id)); await say(mine && e.kind === 'alone' ? (home ? 'alone' : 'betrayed') : s.lines[0]);
      if (lost.length) { await wait(.5); await kit.shot(lost.length, () => { stage.lower(); for (const p of lost) if (p.id !== v.me) stage.remove(npc(p.id)); }, 2.4); if (!mine || home) await kit.lights(); }
    },
  };
  function pressed() { const n = left().filter((p) => p.here && !v.done.includes(p.id)).length; timed('You pressed. Keep talking', n ? `Waiting for ${words(n)}.` : 'Everybody has pressed.'); }
  /** the same scene, but somebody did something */
  function change(was: View) {
    if (v.scene === 'lobby') { if (!over) room(); return; } if (v.scene === 'over') return; const fresh = v.done.filter((x) => !was.done.includes(x));
    if (v.scene === 'vote') { for (const id of fresh) if (id !== v.me && by(id).alive) { stage.act(npc(id), 'press'); setTimeout(() => { if (v.scene === 'vote') stage.pressed(npc(id)); }, 450); sfx('press', .32, .8 + Math.random() * .3); } if (v.votes[v.me] && kit.todo.textContent?.startsWith('You pressed')) pressed(); }
    if (them().some((p) => !p.alive && !was.players.find((x) => x.id === p.id)?.how) && v.scene !== 'out') { know(); hud(); for (const p of them()) if (!p.alive) names[p.id]?.remove(); }
  }
  // ------------------------------------------------------------ the end
  let over: HTMLElement | null = null;
  async function finish(s: View) {
    if (seated) know(); kit.nerve(0); kit.dark(true); mix('end'); tag.hidden = kit.note.hidden = menu.hidden = true; const e = s.end!, home = e.home.includes(s.me), n = s.players.length - 2, half = n === 1 ? '$500,000' : `$${n / 2} million`, names = (l: Player[]) => l.map((p) => esc(label(p))).join(' and '), win = s.players.filter((p) => e.home.includes(p.id)), last = Object.keys(e.votes), was = last.includes(s.me);
    const [t, p] = e.kind === 'walk' ? (home ? ['Nobody else stayed.', 'Everybody left the game, so it\'s yours.'] : ['The game is over.', win.length ? `${names(win)} was the last one here.` : 'Everybody left.']) : home ? (e.kind === 'together' ? ['You both went home.', `${half} each.`] : ['You walked out alone.', `With $${n} million. ${names(s.players.filter((x) => last.includes(x.id) && x.id !== s.me))} trusted you.`]) : was ? (e.kind === 'alone' ? ['You trusted them.', `${names(win)} agreed, and walked out with $${n} million.`] : ['Nobody left.', 'You both agreed, so you were both shot.']) : ['You were shot.', e.kind === 'together' ? `${names(win)} both went home, with ${half} each.` : e.kind === 'alone' ? `${names(win)} walked out alone, with $${n} million.` : 'In the end, nobody went home.'];
    over?.remove(); over = h('div', 'end net', `<div><h1 tabindex="-1">${t}</h1><p>${p}</p><div class="row"><button class="btn" data-again>Back to the room</button><button class="btn quiet" data-quit>Leave</button></div></div>`); over.style.setProperty('--bg', home ? '#e9e2d2' : '#050506'); over.style.setProperty('--fg', home ? '#14171f' : '#d8d8d8'); ui.append(over); over.querySelector<HTMLElement>('[data-again]')!.focus();
    over.querySelector('[data-again]')!.addEventListener('click', () => { over?.remove(); over = null; if (v.scene === 'over') line.send({ t: 'again' }); else if (v.scene === 'lobby') void play(v); }); over.querySelector('[data-quit]')!.addEventListener('click', quit);
  }

  // ------------------------------------------------------------ the notebook has no secrets in it here: only what everybody saw
  kit.leaf = (p) => {
    if (p === 'rules') return `<header class="plain"><h2>How to play</h2><p>${kit.bled ? 'Stay alive' : 'Stay in'} until two are left.</p></header>${rules()}`;
    const x = p === 'you' ? me() : v.players.find((q) => q.char === p); if (!x) return ''; const k = kit.INKS[x.char as Npc]; return `<header style="--c:${k.back};color:${kit.onto(k.back)}"><h2>${esc(x.name)}</h2><p>Player ${x.num}${p === 'you' ? '. This is what the others see' : ''}</p></header>${x.how ? `<p class="shot">${x.how === 'shot' ? 'Shot' : 'Left the game'}</p>` : ''}${p === 'you' ? '' : `<p class="bio"><button class="btn quiet" data-mute="${x.id}">${muted.has(x.id) ? 'Hear them again' : 'Mute this player'}</button></p>`}${kit.past(p as Who) || '<p class="bio">Nothing yet. What they press and who they point at will be written here.</p>'}`;
  };
  ui.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-mute]'); if (!b) return; const id = b.dataset.mute!; if (muted.has(id)) muted.delete(id); else muted.add(id); b.textContent = muted.has(id) ? 'Hear them again' : 'Mute this player'; voice.refresh(); });

  // ------------------------------------------------------------ messages
  function cue(was: View | undefined) {
    if (v.n === scene) return was && change(was); const s = v; scene = s.n; stage.hurry = true; kit.cut();
    // finish the old scene at once, however far it had got, and only then start the new one
    void running.then(() => { if (scene !== s.n) return; stage.hurry = false; kit.clear(); running = play(v.n === s.n ? v : s).catch((e) => console.error(e)); });
  }
  function got(m: Msg) {
    if (m.t === 'hello') { voice.ice = m.ice; if (voice.on) line.send({ t: 'mic', on: true }); return; }
    if (m.t === 'rtc') return voice.hear(m.from, m.e, m.d);
    if (m.t === 'chat') { const p = v.players.find((x) => x.id === m.from); if (!p || muted.has(p.id)) return; note(m.text, p, m.ghosts); if (p.id !== v.me && p.alive && playing() && stage.seats[npc(p.id)]?.person) stage.act(npc(p.id), 'near'); if (p.id !== v.me) sfx('tick', .35, 1.3); return; }
    const was = v as View | undefined; v = m.v; ends = performance.now() + v.left; const mine = me(); if (!mine) return;
    if (was) { for (const p of v.players) { const q = was.players.find((x) => x.id === p.id); if (!q) note(`${p.name} came in.`); else if (q.here && !p.here && p.how !== 'left') note(`${label(p)} lost connection.`); else if (!q.here && p.here) note(`${label(p)} is back.`); if (q && !q.how && p.how === 'left') note(`${label(p)} left the game.`); } if (v.scene === 'lobby') for (const q of was.players) if (!v.players.some((p) => p.id === q.id)) note(`${q.name} left.`); }
    voice.update(mine, v.players, (id) => { const p = by(id); return !!p && hears(p, mine) && hears(mine, p); }); cue(was);
  }
  stage.mouths = (n) => { if (!v) return 0; const p = v.players.find((x) => x.char === n); return p && p.id !== v.me ? voice.level(p.id) : 0; };

  // ------------------------------------------------------------ go
  let error = '';
  if (!OPEN) { kit.overlay('<div class="menu" role="dialog" aria-label="Online mode"><h2>Online mode</h2><p>The rooms are not open yet.</p><div class="row"><button class="btn" data-out>Back</button></div></div>'); ui.querySelector('[data-out]')!.addEventListener('click', out); return; }
  kit.live(true, quit, (x) => voice?.volume(x)); ui.classList.add('online'); let auto = !!invited() && !!sessionStorage.getItem('tc-room-' + invited()) && !!localStorage.getItem('tc-name');
  for (;;) {
    const at = auto ? { code: invited(), name: localStorage.getItem('tc-name')! } : await door(error); auto = false; history.replaceState(null, '', `${location.pathname}?room=${at.code}`); void kit.wake();
    const bar = h('p', 'lostline', 'Connection lost. Trying again.'); bar.setAttribute('role', 'alert'); bar.hidden = true; log.innerHTML = ''; scene = -1; v = undefined as unknown as View;
    voice = new Voice((to, e, d) => line.send({ t: 'rtc', to, e, d }), muted); voice.volume(kit.set.talk);
    const why = await new Promise<Why>((end) => { line = new Line(at.code, at.name, (m) => { if (!dock.isConnected) ui.append(dock, menu, bar); got(m); }, (up) => { bar.hidden = up; }, end); });
    voice.close(); kit.cut(); kit.clear(); for (const x of [dock, menu, bar, lobby, over]) x?.remove(); lobby = over = null; error = WHY[why]; if (why === 'none' || why === 'closed') history.replaceState(null, '', location.pathname);
    if (playedOnce()) { sessionStorage.setItem('tc-said', error); out(); return; }
  }
  function playedOnce() { return !!seated; }
}

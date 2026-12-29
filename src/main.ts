import './style.css'; import S from './script.json'; import { PEOPLE, PAIRS, SEVEN, TRAITS, cast, deal, ENDS_OF, TEST, marked, type Nature, type Trait } from './people'; import * as R from './rules'; import { Stage, HABIT, INKS, FONT, PAPER, FASTER, over as onto } from './stage'; import type { Act } from './ink';
import { invited, online } from './online'; import { cry, loadCries, deafen, loadAudio, mix, sfx, speak, suspend, volume, wake, type Spoken } from './audio';
const ui = document.getElementById('ui')!, lines = S.host as Record<string, string>, stage = new Stage(document.getElementById('view')!), KEY = 'tc-save-4';
const h = (tag: string, cls = '', html = '', on?: () => void) => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; if (on) e.addEventListener('click', on); if (tag === 'button') (e as HTMLButtonElement).type = 'button'; return e; };
const word = (v: R.Vote) => (v === 'A' ? 'Agree' : 'Disagree'), chip = (v: R.Vote) => `<span class="v ${v}">${word(v)}</span>`, alias: Partial<Record<R.Npc, string>> = {}, first = (n: R.Who) => (n === 'you' ? 'You' : alias[n] ?? PEOPLE[n].name.split(' ')[0]), pick = <X>(a: X[]) => a[Math.floor(Math.random() * a.length)];
const plain: Nature = { kind: 3, honest: 3, brave: 3, calm: 3, trusting: 3 }, endings = (): string[] => (JSON.parse(localStorage.getItem('tc-ends') ?? '[]') as string[]).filter((e) => e in ENDS);
// tonight's seven: the ones in the saved game, or a new draw
const kept: { g: R.Game } | null = JSON.parse(localStorage.getItem(KEY) ?? 'null'), met = (): R.Npc[] => JSON.parse(localStorage.getItem('tc-last') ?? '[]'); cast(kept ? kept.g.cast ?? PAIRS.map((p) => p[0]) : deal(met()));
let g = R.newGame(plain), start = g, asking: ((x: string) => void) | null = null, spoken: Spoken | null = null, paused = false, open = 'rules';
/** nobody knows what being out means, until it happens */
const bled = () => g.gone.length > 0 || kit.bled, round_ = () => g.gone.length + 1;
// ---------------------------------------------------------------- settings
const set = Object.assign({ voice: 1, music: .7, sfx: .85, talk: 1, size: 1, still: matchMedia('(prefers-reduced-motion: reduce)').matches }, JSON.parse(localStorage.getItem('tc-set') ?? '{}'));
let film: HTMLVideoElement | null = null, /** online: how loud the players are */ talks: ((v: number) => void) | null = null, /** online: how to leave. The game never pauses there. */ quits: (() => void) | null = null;
const apply = () => { if (film) film.volume = Math.max(set.music, set.sfx) ** 2; volume('voice', set.voice); volume('music', set.music); volume('sfx', set.sfx); document.documentElement.style.setProperty('--k', String(set.size)); stage.still = set.still; talks?.(set.talk); localStorage.setItem('tc-set', JSON.stringify(set)); };
// ---------------------------------------------------------------- the few things ever on screen
const edge = h('div', 'edge'), tag = h('div', 'tag'), todo = h('div', 'todo'), marks = h('div', 'marks'), hots = h('div'), black = h('div', 'black'), sub = h('div', 'sub host'), skip = h('button', 'skip', 'Skip (Space)', () => spoken?.stop()), note = h('button', 'note', 'Notebook (N)', () => book());
sub.setAttribute('aria-live', 'polite'); todo.setAttribute('role', 'status'); for (const e of [edge, marks, tag, todo, sub, hots, note, black, skip]) { e.hidden = true; ui.append(e); } marks.hidden = hots.hidden = edge.hidden = false;
function hud() { const n = g.here.length + 1; tag.hidden = note.hidden = false; tag.innerHTML = R.last(g) ? '<b>The last sentence</b><span>$6 million on the table</span>' : `<b>Round ${round_()}</b><span>${bled() ? `${n} alive. $${g.gone.length} million on the table` : `${n} people`}</span>`; }
/** one line that always says what to do now */
function tell(t: string, small = '', cls = '') { todo.className = 'todo ' + cls; todo.innerHTML = t ? `<b>${t}</b>${small ? `<span>${small}</span>` : ''}` : ''; todo.hidden = !t; }
/** the more danger you're in, the darker the edges and the faster the heart */
let beat = () => {}, rate = 0; function nerve(x: number) { stage.fear = Math.min(1, x * .5 + (g.gone.length / 6) * .75); edge.style.setProperty('--d', String(x)); edge.classList.toggle('you', x > .55); const k = x < .05 ? 0 : Math.round((.75 + x * .75) * 10) / 10; if (k === rate) return; rate = k; beat(); beat = k ? sfx('heart', .2 + x * .5, k, true) : () => {}; }
/** some lines have two or three versions, and the same one never comes twice in a row */
const said: Record<string, string> = {};
async function say(base: string, exact = false) { if (stage.hurry) return; const all = [base, base + '_b', base + '_c'].filter((k) => k in lines && (!exact || k === base)), key = pick(all.length > 1 ? all.filter((k) => k !== said[base]) : all); said[base] = key; spoken?.stop(); const s = (spoken = speak('host', key, lines[key])); sub.innerHTML = `<p>${lines[key]}</p>`; sub.hidden = skip.hidden = false; await s.done; if (spoken === s) { skip.hidden = true; await stage.wait(.3); } }
const hush = () => { sub.hidden = true; }, plates = () => { for (const n of g.here) stage.name(n, first(n), ''); };
const ask = () => new Promise<string>((r) => { asking = (x) => { asking = null; r(x); }; (window as any).__ask = asking; }), answer = (x: string) => () => { sfx('tick', .7); const a = asking; asking = null; (window as any).__ask = null; a?.(x); };
type Box = { a: { x: number; y: number }; b: { x: number; y: number } };
const frames = new Set<() => void>(); stage.frame = () => frames.forEach((f) => f());
const cool = () => { hots.innerHTML = ''; stage.hover(null); }, clear = () => { cool(); marks.innerHTML = ''; frames.clear(); tell(''); };
function hot(id: string, label: string, place: () => Box, cls = '') { const b = h('button', 'hot ' + cls, `<span>${label}</span>`, answer(id)); b.style.position = 'fixed'; b.dataset.id = id; b.setAttribute('aria-label', label); const f = () => { const { a, b: c } = place(); b.style.left = Math.min(a.x, c.x) + 'px'; b.style.top = Math.min(a.y, c.y) + 'px'; b.style.width = Math.abs(c.x - a.x) + 'px'; b.style.height = Math.abs(c.y - a.y) + 'px'; }; f(); frames.add(f); hots.append(b); for (const e of ['pointerenter', 'focus']) b.addEventListener(e, () => stage.hover(id as R.Npc)); for (const e of ['pointerleave', 'blur']) b.addEventListener(e, () => stage.hover(null)); return b; }
/** something written above somebody's head, or under their table */
function mark(n: R.Npc, html: string, cls = '', low = false) { const d = h('div', 'mark ' + cls, html), f = () => { const { a, b } = stage.spotSeat(n); d.style.left = (a.x + b.x) / 2 + 'px'; d.style.top = (low ? Math.max(a.y, b.y) : Math.min(a.y, b.y)) + 'px'; }; f(); frames.add(f); marks.append(d); return d; }
// ---------------------------------------------------------------- the notebook
const pips = (n: Nature) => `<dl class="traits">${TRAITS.map((t: Trait) => `<div><dt>${ENDS_OF[t][0]}</dt><dd role="img" aria-label="${n[t]} out of 5, from ${ENDS_OF[t][0]} to ${ENDS_OF[t][1]}">${[1, 2, 3, 4, 5].map((i) => `<i class="${i === n[t] ? 'on' : ''}"></i>`).join('')}</dd><dt>${ENDS_OF[t][1]}</dt></div>`).join('')}</dl>`;
const MIND = { 'likes you': 'up', 'does not like you': 'down', 'is not sure about you': '' };
function past(n: R.Who) { const l = g.log.filter((r) => r.votes[n]); return l.length ? `<h3>${n === 'you' ? 'What you did' : 'So far'}</h3><table class="past"><thead><tr><th>Sentence</th><th>Pressed</th><th>Pointed at</th></tr></thead><tbody>${l.map((r) => `<tr><td>${lines[r.s]}</td><td>${chip(r.votes[n]!)}</td><td>${r.points[n] ? (r.points[n] === 'you' && n !== 'you' ? '<b>You</b>' : first(r.points[n]!)) : r.danger.includes(n) ? 'Was in danger' : ''}</td></tr>`).join('')}</tbody></table>` : ''; }
function leaf(p: string) {
  if (kit.leaf) return kit.leaf(p);
  if (p === 'rules') return `<header class="plain"><h2>How to play</h2><p>${bled() ? 'Stay alive until two are left.' : 'Stay in until two are left.'}</p></header><ol class="how"><li>A sentence is read out.</li><li>Press Agree or Disagree. It's secret.</li><li>The bigger side is safe. The smaller side is in danger.</li><li>If you're safe, point at somebody in danger.</li><li>Whoever gets the most fingers is ${bled() ? 'shot' : 'out'}.</li></ol><h3>What helps</h3><ul class="tips"><li>Some nod or shake their heads. Liars may fake it.</li><li>In danger? Look at somebody who likes you.</li><li>Press against your own test, and they trust you less.</li></ul>`;
  if (p === 'you') return `<header class="plain"><h2>You</h2><p>This is what your test says. Everybody here has read it.</p></header>${pips(g.me)}${past('you')}`;
  const n = p as R.Npc, x = PEOPLE[n], dead = g.gone.includes(n), m = R.mind(g, n), k = INKS[n]; return `<header style="--c:${k.back};color:${onto(k.back)}"><h2>${x.name}</h2><p>${x.job}</p></header>${dead ? `<p class="shot">${{ run: 'Ran. ', refuse: 'Wouldn\'t press. ' }[g.fell?.[n] as 'run'] ?? ''}Shot in round ${g.gone.indexOf(n) + 1}</p>` : ''}<p class="bio">${x.bio}</p>${pips(x.nature)}<p class="way">${x.points}</p>${dead ? '' : `<p class="mind ${MIND[m]}">${first(n)} ${m}.</p>`}${past(n)}`;
}
function book() {
  const tabs = () => [['rules', 'How to play', ''], ['you', 'You', ''], ...R.SEVEN.filter((n) => !stage.seats[n].empty || g.gone.includes(n)).map((n) => [n, first(n), g.gone.includes(n) ? 'Dead' : ''])].map(([id, l, s]) => `<button data-p="${id}" aria-current="${open === id}" class="${s ? 'dead' : id in INKS ? '' : 'top'}" ${id in INKS && !s ? `style="--c:${INKS[id as R.Npc].back};color:${onto(INKS[id as R.Npc].back)}"` : ''}><span>${l}</span>${s ? `<small>${s}</small>` : ''}</button>`).join('');
  sfx('paper', .7); overlay(`<div class="notes" role="dialog" aria-label="Notebook"><nav aria-label="Pages">${tabs()}</nav><article tabindex="0"></article><button class="btn shutit" data-close>Close</button></div>`); const nav = over!.querySelector('nav')!, art = over!.querySelector('article')!, turn = () => { art.innerHTML = leaf(open); art.scrollTop = 0; nav.innerHTML = tabs(); }; turn(); nav.querySelector<HTMLElement>('[aria-current=true]')?.focus();
  nav.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-p]'); if (!b) return; open = b.dataset.p!; sfx('paper', .5); turn(); nav.querySelector<HTMLElement>('[aria-current=true]')?.focus(); });
}
const keep = () => localStorage.setItem(KEY, JSON.stringify({ g: start }));
let over: HTMLElement | null = null, back: HTMLElement | null = null;
function overlay(html: string) { shut(); back = document.activeElement as HTMLElement; over = h('div', 'sheet', html); ui.append(over); over.addEventListener('click', (e) => { if (e.target === over || (e.target as HTMLElement).closest('[data-close]')) shut(); }); for (const c of [...ui.children] as HTMLElement[]) if (c !== over) c.inert = true; over.querySelector<HTMLElement>('button, input')?.focus(); }
function shut() { if (!over) return; over.remove(); over = null; for (const c of [...ui.children] as HTMLElement[]) c.inert = false; back?.focus?.({ preventScroll: true }); if (paused) { paused = stage.paused = false; void suspend(false); void film?.play().catch(() => {}); } }
const knobs = () => `${[['voice', 'Host'], ...(quits ? [['talk', 'Players']] : []), ['music', 'Music'], ['sfx', 'Sounds']].map(([k, l]) => `<label>${l}<input type="range" min="0" max="1" step=".05" value="${set[k as 'voice']}" data-k="${k}"></label>`).join('')}<label>Text size<input type="range" min=".85" max="1.5" step=".05" value="${set.size}" data-k="size"></label><label>Keep camera still<input type="checkbox" data-k="still" ${set.still ? 'checked' : ''}></label>`;
const turnable = () => over!.addEventListener('input', (e) => { const i = e.target as HTMLInputElement; (set as any)[i.dataset.k!] = i.type === 'checkbox' ? i.checked : +i.value; apply(); });
function pause() {
  if (quits) { overlay(`<div class="menu" role="dialog" aria-label="Menu"><h2>Menu</h2><p>The game goes on while this is open.</p>${knobs()}<div class="row"><button class="btn" data-close>Back to the game</button><button class="btn quiet" data-quit>Leave the game</button></div></div>`); turnable(); over!.querySelector('[data-quit]')!.addEventListener('click', quits); return; }
  paused = stage.paused = true; void suspend(true); film?.pause(); overlay(`<div class="menu" role="dialog" aria-label="Paused"><h2>Paused</h2>${knobs()}<div class="row"><button class="btn" data-close>Back to the game</button><button class="btn quiet" data-quit>Quit to menu</button></div></div>`); turnable(); over!.querySelector('[data-quit]')!.addEventListener('click', () => location.reload()); }
addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).matches?.('.text')) return; // somebody is typing
  if (e.key === 'Escape') { over ? shut() : ui.querySelector('.title, .logo, .door') || pause(); return; } if (over) { if (e.key.toLowerCase() === 'n' && over.querySelector('.notes')) shut(); return; } if (e.repeat) return;
  if (e.key === ' ' && spoken && !skip.hidden) { e.preventDefault(); spoken.stop(); return; } if (/^Arrow(Up|Down)$/.test(e.key) && ui.querySelector('.title')) { const a = [...ui.querySelectorAll<HTMLElement>('.title nav button')], i = a.indexOf(document.activeElement as HTMLElement); e.preventDefault(); a[(i + (e.key === 'ArrowDown' ? 1 : a.length - (i < 0 ? 0 : 1))) % a.length].focus(); return; } const k = e.key.toLowerCase(), click = (q: string) => ui.querySelector<HTMLElement>(q)?.click();
  if (k === 'n' && !note.hidden && !black.classList.contains('on')) book(); else if (k === 'a') click('.hot[data-id="A"]'); else if (k === 'd') click('.hot[data-id="D"]'); else if (/^[1-9]$/.test(k)) (ui.querySelectorAll<HTMLElement>('.form .say, .hot.who')[+k - 1])?.click();
});
// ---------------------------------------------------------------- the screen on your table
function page(blank = false) { stage.page.redo((c) => { c.fillStyle = '#0c0d12'; c.fillRect(0, 0, 1536, 512); if (blank) return; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = PAPER; let f = 156; const w = lines[g.s].split(' '), at = Math.ceil(w.length / 2), l = [w.slice(0, at).join(' '), w.slice(at).join(' ')]; do { f -= 4; c.font = `700 ${f}px ${FONT}`; } while (Math.max(...l.map((x) => c.measureText(x).width)) > 1400); l.forEach((x, i) => c.fillText(x, 768, 262 + (i - .5) * f * 1.14)); }); }
// ---------------------------------------------------------------- fifteen questions, and nobody reads them to you
async function test(): Promise<Nature> {
  stage.lamps(0); stage.labels(false); stage.say(''); page(true); black.hidden = false; black.classList.add('on'); await stage.formView(.01); mix('form'); await stage.wait(.9); black.classList.remove('on'); sfx('lamp', 1, .8); await stage.lamp('you', 1); await stage.wait(1.1); black.hidden = true;
  const last: number[] | null = JSON.parse(localStorage.getItem('tc-test') ?? 'null'), f = h('div', 'form'); f.setAttribute('role', 'group'); ui.append(f); const show = (html: string) => { f.innerHTML = html; for (const b of f.querySelectorAll<HTMLElement>('[data-id]')) b.addEventListener('click', answer(b.dataset.id!)); f.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true }); return ask(); }; let a: number[] = [];
  const how = await show(`<h2 tabindex="-1">Before you sit with the others</h2><p>Fifteen questions. Pick what you would really do. The others will read your answers.</p><div class="row"><button class="btn" data-id="go">Start</button>${last ? '<button class="btn quiet" data-id="same">Use my last answers</button>' : ''}</div>`);
  if (how === 'same' && last) a = last; else for (let i = 0; i < 15;) { const [q, opts] = TEST[i], x = await show(`<div class="bar" role="img" aria-label="Question ${i + 1} of 15">${TEST.map((_, j) => `<i class="${j < i ? 'done' : j === i ? 'now' : ''}"></i>`).join('')}</div><h2 tabindex="-1">${q}</h2>${opts.map((o, j) => `<button class="say ${a[i] === j ? 'was' : ''}" data-id="q${j}"><b>${j + 1}</b>${o}</button>`).join('')}<div class="foot"><span>${i + 1} of 15</span>${i ? '<button class="link" data-id="back">Back</button>' : ''}</div>`); if (x === 'back') i--; else { a[i] = +x[1]; i++; } }
  localStorage.setItem('tc-test', JSON.stringify(a)); const me = marked(a); await show(`<h2 tabindex="-1">This is you</h2>${pips(me)}<div class="row"><button class="btn" data-id="ok">Hand it in</button></div>`);
  f.remove(); sfx('paper', .8); await stage.lamp('you', 0); sfx('lamp', .8, .7); await stage.wait(.8); return me;
}
// ---------------------------------------------------------------- the lights come on, one person at a time
const HELLO = () => (['nia', 'damian', 'leo', 'zara', 'kai', 'dana', 'maya'] as const).map(R.being);
async function meet() { localStorage.setItem('tc-last', JSON.stringify(SEVEN));
  let cut = false; const w = (s: number) => (cut ? Promise.resolve() : stage.wait(s)), all = h('button', 'skip all', 'Skip introductions', () => { cut = true; spoken?.stop(); }); ui.append(all); plates(); await stage.table(1.2); mix('table'); stage.labels(true); const talk = async (k: string) => { if (!cut) await say(k); };
  await w(.8); for (const n of HELLO()) { void stage.lamp(n, 1); if (cut) continue; sfx('lamp', .9, .9 + Math.random() * .16); await w(.25); stage.act(n, HABIT[n]); const m = mark(n, `<b>${PEOPLE[n].name}</b><span>${PEOPLE[n].job}</span>`, 'who'); await w(1.9); m.remove(); } clear(); void stage.lamp('you', 1); if (!cut) sfx('lamp', 1, .8); await w(.8);
  // the rules, said once and shown once
  const how = h('ol', 'steps'); if (!cut) ui.append(how); const step = (t: string) => { how.append(h('li', '', t)); }; stage.mood(.78); await talk('h1'); if (!cut) step('Press Agree or Disagree'); await talk('h2'); if (!cut) { step('The smaller side is in danger'); const D = [SEVEN[2], SEVEN[5]]; for (const n of R.SEVEN) { stage.vote(n, D.includes(n) ? 'D' : 'A'); sfx('press', .4, .9 + Math.random() * .2); await w(.12); } } await talk('h3'); if (!cut) { step('The safe side points. Whoever gets the most fingers is out'); for (const [i, n] of SEVEN.filter((x) => x !== SEVEN[2] && x !== SEVEN[5]).entries()) { stage.aim(n, SEVEN[i === 3 ? 2 : 5]); sfx('lift', .7); await w(.25); } } await talk('h4'); stage.lower(); for (const n of R.SEVEN) stage.vote(n, null); plates(); await w(.4); how.remove(); hud(); await talk('h5'); await talk('h6'); hush(); all.remove(); clear();
}
// ---------------------------------------------------------------- a round
/** what their body does when it's bad */
const fear = (n: R.Npc): Act => { const t = PEOPLE[n].nature; return t.brave <= 2 ? 'cover' : t.calm <= 2 ? 'slam' : t.kind >= 4 ? 'gasp' : t.calm >= 4 ? 'back' : 'face'; };
async function button(sent: (v: R.Vote) => void = () => {}): Promise<R.Vote | null> {
  const at = (x: R.Vote) => () => { const c = stage.spot(stage.push[x].g), k = innerHeight * .09; return { a: { x: c.x - k * 1.25, y: c.y - k }, b: { x: c.x + k * 1.25, y: c.y + k * .62 } }; }; hot('A', 'Agree (A)', at('A'), 'press'); hot('D', 'Disagree (D)', at('D'), 'press'); const v = (await ask()) as R.Vote; cool(); frames.clear(); if (!v) return null; sent(v); await stage.hit(v, () => sfx('press', 1)); return v;
}
/** Seconds until somebody presses. Greedy people grab, angry people slap it, proud people make you wait, some look around first, and one of them always has to be asked. */
const PACE: Record<R.Way, [number, number]> = { leo: [.4, 1.3], nia: [.9, 2], zara: [2, 3.6], damian: [2.6, 4.8], maya: [2.8, 6], kai: [5, 8], dana: [11, 16] };
/** Everybody presses in their own time while you make up your mind. Call the result when you have pressed: it waits for the slow ones. */
function presses(but: R.Npc | null) {
  const left = new Set(g.here), jobs: Promise<unknown>[] = []; let you = false, go = () => {}; const mine = new Promise<void>((r) => (go = r));
  const down = async (n: R.Npc) => { if (!left.delete(n)) return; stage.act(n, 'press'); await stage.wait(.45); stage.pressed(n); sfx('press', .32, .8 + Math.random() * .3); };
  for (const n of g.here) { if (n === but) continue; const w = R.way(n), [a, b] = PACE[w], unsure = R.last(g) || Math.abs(R.leans(PEOPLE[n].nature, g.s) - .5) < .1 ? 1.5 : 1, t = (a + Math.random() * (b - a)) * unsure, own = w === 'dana' ? 1.6 + Math.random() * 2 : w === 'kai' ? .8 + Math.random() * 1.2 : .15 + Math.random() * 1.1; jobs.push(Promise.race([stage.wait(t), mine.then(() => stage.wait(own))]).then(() => down(n))); }
  // when it's only you they're waiting for, he says so
  void Promise.all(jobs).then(() => stage.wait(5)).then(async () => { if (!you && !FASTER) { stage.stare = null; await say('slow'); hush(); } });
  return async () => { you = true; go(); const slow = [...left].filter((n) => n !== but); if (bled() && slow.some((n) => R.way(n) === 'dana') && Math.random() < .4) void stage.wait(1.3).then(async () => { if (left.size && slow.some((n) => left.has(n))) { await say('late'); hush(); } }); await Promise.all(jobs); };
}
async function choose(who: R.Npc[], label: (n: R.Npc) => string) { for (const n of R.SEVEN) if (who.includes(n)) hot(n, first(n), () => stage.spotSeat(n), 'who').setAttribute('aria-label', label(n)); const n = (await ask()) as R.Npc; cool(); frames.clear(); return n; }
async function round(): Promise<R.End | null> {
  start = structuredClone(g); keep(); stage.lower(); stage.stare = null; stage.numb = false; for (const n of g.here) { stage.vote(n, null); void stage.lamp(n, 1); } void stage.lamp('you', 1); plates(); hud(); nerve(bled() ? .1 : 0); stage.stress = g.gone.length / 6; stage.thirst(g.gone.length / 6); stage.mood(.9); mix('table'); page(true); stage.steady = false; const final = R.last(g);
  if (final) { await say('f1'); page(); stage.say(lines.s7); await say('s7'); await say('f2'); } else { await say('r' + g.gone.length); page(); stage.say(lines[g.s]); await say(g.s); } hush();
  const votes = final ? { [g.here[0]]: R.lastVote(g) } : R.ballot(g);
  // some of them can't keep it off their faces. Some of them want you to see it.
  if (!final) { const show = [...g.here].sort(() => Math.random() - .5).slice(0, Math.min(3, g.here.length - 1)); for (const n of show) { const t = PEOPLE[n].nature.honest, lie = Math.random() < (t === 1 ? .7 : t === 2 ? .45 : 0); stage.act(n, (votes[n] === 'A') !== lie ? 'nod' : 'no'); await stage.wait(.7); } }
  stage.say(''); void stage.voteView(1.3); tell(final ? 'Agree or disagree?' : 'Press Agree or Disagree', final ? 'Both disagree: both go home. One agrees: that one takes it all. Both agree: both shot.' : 'You want to be on the bigger side.'); nerve(final ? .8 : bled() ? .3 : .1); stage.wring(false); const odd = final ? null : R.rebel(g), done = presses(odd?.how === 'refuse' ? odd.n : null), you = (await button())!; tell(''); await stage.wait(.5);
  stage.steady = true; await stage.table(1); await done(); await stage.wait(.5); spoken && !skip.hidden && (await spoken.done); hush(); if (odd?.how === 'refuse') { await refuse(odd.n, you, votes); return null; } mix('count'); stage.mood(.7); if (final) { const n = g.here[0]; await stage.wait(1.6); stage.vote(n, votes[n]!); sfx('press', 1, .8); await stage.wait(1.4); const e = R.ending(you, votes[n]!); await say(e); return e; }
  const r = R.count(g, you, votes), d = r.danger, all = d.length === g.here.length + 1, inD = d.includes('you'); for (const n of [...g.here].sort(() => Math.random() - .5)) { stage.vote(n, votes[n]!); sfx('press', .55, votes[n] === 'A' ? 1.1 : .85); await stage.wait(.32); } await stage.wait(.5);
  if (all) await say(new Set(Object.values(r.votes)).size === 1 ? 'all' : 'even'); else { await say(you === 'A' === !inD ? 'sideA' : 'sideD'); if (d.length === 1) await say('lone'); } hush();
  const them = d.filter((n): n is R.Npc => n !== 'you'); for (const n of g.here) if (!d.includes(n)) void stage.lamp(n, .42, .5); if (!inD) void stage.lamp('you', .42, .5); sfx('lamp', .7, .8); for (const n of them) setTimeout(() => stage.act(n, fear(n)), Math.random() * 500); nerve(inD ? (bled() ? .85 : .6) : .25); stage.wring(inD && bled()); await stage.wait(.7);
  if (odd?.how === 'run') { await escape(them.includes(odd.n) || !them.length ? odd.n : [...them].sort((a, b) => PEOPLE[a].nature.brave - PEOPLE[b].nature.brave)[0], r); return null; }
  let at = g.here[0]; if (all) { tell('Nobody is safe. Point at somebody', `The most pointed-at person is ${bled() ? 'shot' : 'out'}.`, 'bad'); at = await choose(g.here, (n) => `Point at ${first(n)}`); } else if (!inD) { tell('You are safe. Point at somebody in danger', '', 'good'); at = await choose(them, (n) => `Point at ${first(n)}`); } else if (them.length) { tell('You are in danger. Look at somebody who is safe', 'If they like you, they may point at somebody else.', 'bad'); at = await choose(g.here.filter((n) => !d.includes(n)), (n) => `Look at ${first(n)}`); }
  clear(); const tally = R.point(g, r, at), seen: Partial<Record<R.Who, number>> = {}, badge: Partial<Record<R.Who, HTMLElement>> = {}; await say('point'); hush();
  const put = (a: R.Who) => { const w = r.points[a]; if (!w) return false; seen[w] = (seen[w] ?? 0) + 1; if (w === 'you') { tell(`${seen.you} pointing at you`, '', 'bad'); nerve(1); } else { const b = (badge[w] ??= mark(w, '', 'count')); b.innerHTML = `<b>${seen[w]}</b>`; } if (a !== 'you') stage.aim(a, w); else stage.pointAt(w as R.Npc); sfx('lift', 1, .9 + seen[w]! * .08); return true; };
  if (put('you')) await stage.wait(.7); for (const a of R.order()) if (put(a)) await stage.wait(.62); await stage.wait(.9); const out = r.out!, top = tally[out] ?? 0; if (d.filter((w) => (tally[w] ?? 0) === top).length > 1) await say('tie');
  tell(''); if (await execute(out)) return 'shot'; R.kill(g, out); R.choose(g); return null;
}
// ---------------------------------------------------------------- somebody is out
/** the lights go out in the same instant as the shot */
async function shot(times = 1, dark = () => {}, long = 3) { spoken?.stop(); hush(); clear(); black.hidden = false; black.classList.add('on'); mix('dead'); nerve(0); for (let i = 0; i < times; i++) { sfx('gun', 1, i ? .94 + Math.random() * .1 : 1); setTimeout(() => sfx('splat', .75, .9 + Math.random() * .2), FASTER ? 0 : 190); if (i < times - 1) await stage.wait(.75); } tag.hidden = note.hidden = true; dark(); await stage.wait(long); }
async function lights() { black.classList.remove('on'); await stage.wait(1.4); black.hidden = true; }
/** one by one the lamps go out, until there is only one left */
async function narrow(keep_: R.Who) { stage.stare = keep_ === 'you' ? null : keep_; if (keep_ !== 'you') void stage.lamp('you', .1, .8); for (const x of g.here.filter((x) => x !== keep_).sort(() => Math.random() - .5)) { void stage.lamp(x, 0); sfx('lamp', .6, .85); await stage.wait(.24); } void stage.lamp(keep_, 1); }
/** left to right, as they sit */
const scream = (n: R.Npc) => `${n}_scream${1 + Math.floor(Math.random() * 2)}`, seat = (n: R.Npc) => (SEVEN.indexOf(n) - 3) / 3.6;
/** the others, in the dark. Everybody at the first one. After that it's whoever can't hold it in. */
function panic(left: R.Npc[], first_: boolean, vol = 1) {
  if (FASTER) return; const weak = [...left].sort((a, b) => PEOPLE[a].nature.brave + PEOPLE[a].nature.calm - PEOPLE[b].nature.brave - PEOPLE[b].nature.calm + (Math.random() - .5) * 3), loud = weak.slice(0, first_ ? 4 : Math.random() < .5 ? 1 : 0);
  loud.forEach((x, i) => setTimeout(() => cry(scream(x), seat(x), (first_ ? .34 : .24) * vol, .94 + Math.random() * .1, first_ ? 3 : 1.2), (first_ ? 420 : 700) + i * (230 + Math.random() * 260)));
}
async function execute(n: R.Who) {
  const fresh = !bled(); stage.mood(.8); await narrow(n); if (n !== 'you') stage.act(n, 'slump'); await stage.wait(.6); await say('k' + n); if (fresh) await say('first'); hush(); await stage.wait(n === 'you' ? .5 : .9); if (n === 'you') return true;
  // the first one never sees it coming. The rest have seen what happens, and the shot cuts them off.
  let cut = () => {}; if (!fresh) { const t = PEOPLE[n].nature, brave = t.brave >= 4 && t.calm >= 4; stage.act(n, brave ? 'back' : 'cover'); cut = brave ? cut : cry(scream(n), seat(n), .55); await stage.wait(brave ? 1.1 : .75 + Math.random() * .35); }
  await fall(n, fresh, cut); if (fresh) { await say('after1'); await say('after2'); await say('pot'); } hush(); return false;
}
/** the shot, the dark, and what it does to everybody who is still there */
async function fall(n: R.Npc, fresh: boolean, cut: () => void, at: R.Npc = n) {
  await shot(1, () => { cut(); panic(g.here.filter((x) => x !== n), fresh); stage.lower(); stage.remove(n, at); stage.stress = (g.gone.length + 1) / 6; stage.wring(true); for (const x of g.here) if (x !== n) { stage.vote(x, null); void stage.lamp(x, .55); } plates_(n); stage.say(''); stage.mood(.75, .01); }, fresh ? 4.2 : 2.6); void stage.lamp('you', .5); stage.numb = true; stage.stare = n; nerve(.7); const left = g.here.filter((x) => x !== n); if (fresh) deafen(14); for (const x of left) stage.act(x, 'back'); await lights(); await stage.wait(fresh ? 2 : .8);
  // Nobody takes it the same way. The frightened go first, and it takes some of them a while.
  const slow = [...left].sort((a, b) => PEOPLE[a].nature.brave + PEOPLE[a].nature.calm - PEOPLE[b].nature.brave - PEOPLE[b].nature.calm + (Math.random() - .5) * 4); for (const x of slow) { stage.act(x, r_(x, n)); await stage.wait((fresh ? .75 : .42) + Math.random() * .3); } await stage.wait(fresh ? 1.6 : 1.1); if (slow[0]) stage.act(slow[0], r_(slow[0], n));
}
/** once in a while somebody won't press. He asks twice. */
async function refuse(n: R.Npc, you: R.Vote, votes: Partial<Record<R.Npc, R.Vote>>) {
  stage.act(n, 'fold'); await stage.wait(1.4); await say('ref1'); stage.stare = n; for (const x of g.here) void stage.lamp(x, x === n ? 1.5 : .26, .6); void stage.lamp('you', .3, .6); sfx('lamp', .7, .8); nerve(.6); stage.act(n, 'no'); await stage.wait(2.2); stage.act(n, 'fold'); await say('ref2'); hush(); const b = g.here.filter((x) => x !== n).sort((a, c) => R.bond(g, c, n) - R.bond(g, a, n)); if (b[0]) stage.act(b[0], 'pray'); if (b[1]) stage.act(b[1], 'up'); await stage.wait(3.4); await say('ref3'); hush(); await stage.wait(.5);
  await odd_(n, 'refuse', { s: g.s, votes: { ...votes, [n]: undefined, you }, danger: [], points: {} }, () => {}, n);
}
/** once in a while somebody runs */
async function escape(n: R.Npc, r: R.Round) {
  tell(''); stage.mood(.8); stage.stare = n; sfx('creak', 1, 1.3); const going = stage.flee(n), feet = FASTER ? () => {} : sfx('steps', .9); nerve(1); for (const x of g.here) if (x !== n) void stage.wait(.25 + Math.random() * .7).then(() => stage.act(x, PEOPLE[x].nature.brave >= 4 ? 'up' : fear(x))); void stage.wait(.7).then(() => say('run1')); const at = await going;
  await odd_(n, 'run', r, feet, at);
}
async function odd_(n: R.Npc, how: 'run' | 'refuse', r: R.Round, cut: () => void, at: R.Npc) { r.out = n; g.log.push(r); await fall(n, false, cut, at); (g.fell ??= {})[n] = how; R.kill(g, n); R.choose(g); await say(how === 'run' ? 'run2' : 'ref4'); hush(); }
const plates_ = (dead: R.Npc) => { for (const n of g.here) if (n !== dead) stage.name(n, first(n), ''); };
/** what one person's death does to another */
const last_: Partial<Record<R.Npc, Act>> = {}, r_ = (x: R.Npc, dead: R.Npc): Act => {
  const b = R.bond(g, x, dead), t = PEOPLE[x].nature, l: Act[] = b < -.8 ? ['near', 'back', 'fold'] : b > .5 ? ['face', 'cover', 'pray', 'rock'] : t.brave <= 2 ? ['cover', 'shake', 'rock'] : t.calm <= 2 ? ['slam', 'up', 'shake'] : t.kind >= 4 ? ['gasp', 'pray', 'wipe', 'face'] : t.calm >= 4 ? ['back', 'fold', 'wipe'] : ['face', 'gasp', 'shake']; if (g.gone.length >= 3 && b >= -.8) l.push('shake', 'rock'); return (last_[x] = pick(l.filter((a) => a !== last_[x]))); };
// ---------------------------------------------------------------- the end
const ENDS: Record<R.End, string> = { shot: 'You were shot.', together: 'You both went home.', alone: 'You walked out alone.', betrayed: 'You trusted them.', nobody: 'Nobody left.' };
async function finish(e: R.End) {
  localStorage.removeItem(KEY); clear(); const n = g.here[0], he = first(n), home = async () => { await stage.leave(); await say('truth1'); await say('truth2'); }; let bg = '#050506', fg = '#d8d8d8', p = '';
  if (e === 'shot') { await shot(1, () => { stage.greyAll(); panic(g.here, !g.gone.length, .6); }); p = `Round ${round_()}. ${g.log.at(-1)?.danger.length === 1 ? 'You were alone on the smaller side.' : 'More fingers pointed at you than at anybody else.'}`; }
  if (e === 'betrayed') { await shot(1, () => stage.greyAll()); p = `You disagreed. ${he} agreed, and walked out with $6 million.`; }
  if (e === 'nobody') { await shot(2, () => stage.greyAll()); p = `You and ${he} both thought you were the one who deserved it.`; }
  if (e === 'alone') { stage.act(n, 'cover'); const cut = FASTER ? () => {} : cry(scream(n), seat(n), .55); await stage.wait(.9); await shot(1, () => { cut(); stage.lower(); stage.remove(n); }); await lights(); await home(); p = `With $6 million. ${he} had disagreed, to save you both.`; }
  if (e === 'together') { mix('end'); stage.lower(); for (const x of ['you', n] as R.Who[]) void stage.lamp(x, 1); await stage.wait(1); await home(); bg = '#e9e2d2'; fg = '#14171f'; p = `$3 million each. ${PEOPLE[n].end}`; }
  nerve(0); mix('end'); hush(); tag.hidden = note.hidden = true; const seen = endings(); if (!seen.includes(e)) seen.push(e); localStorage.setItem('tc-ends', JSON.stringify(seen)); const mine = g.log.filter((r) => r.votes.you), same = mine.filter((r) => (R.leans(g.me, r.s) > .5 ? 'A' : 'D') === r.votes.you).length;
  const d = h('div', 'end', `<div><h1 tabindex="-1">${ENDS[e]}</h1><p>${p}</p>${mine.length ? `<p class="tally">You pressed what your test said you would ${same} of ${mine.length} times.<br>You have seen ${seen.length} of 5 endings.</p>` : ''}<button class="btn">Play again</button></div>`); d.style.setProperty('--bg', bg); d.style.setProperty('--fg', fg); d.querySelector('button')!.addEventListener('click', () => location.reload()); ui.append(d); d.querySelector('button')!.focus(); (window as any).__end = { e, with: n, gone: [...g.gone], rounds: g.log.length };
}
async function play(fresh: boolean) { clear(); if (fresh) { await taxi(); if (kept) { cast(deal([...met(), ...SEVEN])); hear(); g = R.newGame(plain); await stage.recast(); plates(); } const me = await test(); g = R.newGame(me); await meet(); } for (;;) { const e = await round(); if (e) return finish(e); } }
/** the ride there. A film, made by tools/taxi.ts. If it can't play, the game goes on without it. */
async function taxi() {
  if (FASTER) return; const d = h('div', 'ride'), v = document.createElement('video'); v.src = './m/taxi.mp4'; v.playsInline = true; v.setAttribute('aria-label', 'You ride a taxi at night along a sea road, to a dark house. The words are written on the picture.'); d.append(v); mix('dead');
  await new Promise<void>((done) => { const skip = h('button', 'skip all', 'Skip ride', () => done()); d.append(skip); ui.append(d); film = v; apply(); v.onended = v.onerror = () => done(); v.play().then(() => { if (paused) v.pause(); }, () => done()); skip.focus({ preventScroll: true }); });
  film = null; v.pause(); v.removeAttribute('src'); v.load(); black.hidden = false; black.classList.add('on'); d.remove();
}
// ---------------------------------------------------------------- before the game
async function studio(ready: Promise<unknown>) {
  const d = h('div', 'logo', '<div role="img" aria-label="Lastvector Game Studio"><i></i><i></i><i></i></div>'); ui.append(d); const again = sessionStorage.getItem('tc-logo') || FASTER; sessionStorage.setItem('tc-logo', '1'); let over_ = () => {}; const go = new Promise<void>((r) => (over_ = r)); if (again) d.classList.add('quick');
  if (!again) { sfx('logo', .8); setTimeout(over_, 4300); } else over_(); const any = () => over_(); addEventListener('keydown', any); addEventListener('pointerdown', any); await Promise.all([ready, go]); removeEventListener('keydown', any); removeEventListener('pointerdown', any); d.classList.add('out'); setTimeout(() => d.remove(), 700);
}
async function menu(save: string | null) {
  mix('title'); stage.labels(false); stage.lamps(1); await stage.menuView(); stage.mood(.62, .01); const seen = endings(), d = h('div', 'title', `<h1><span>Two</span><span>Choices</span></h1><nav aria-label="Main menu"></nav><small>Arrow keys and Enter, or click</small>`), nav = d.querySelector('nav')!, item = (id: string, html: string, f: () => void) => { const b = h('button', '', html, () => { void wake(); sfx('tick', .7); f(); }); b.dataset.id = id; b.addEventListener('pointerenter', () => { b.focus(); sfx('paper', .25); }); nav.append(b); };
  if (save) item('cont', `Continue<small>Round ${JSON.parse(save).g.gone.length + 1}</small>`, () => asking?.('cont'));
  item('new', 'New game', () => { if (!save) { asking?.('new'); return; } overlay('<div class="menu" role="dialog" aria-label="Start again?"><h2>Start again?</h2><p>Your saved game will be replaced.</p><div class="row"><button class="btn" data-close>Keep my game</button><button class="btn" data-id="sure">Start a new game</button></div></div>'); over!.querySelector('[data-id="sure"]')!.addEventListener('click', () => { shut(); asking?.('new'); }); });
  item('online', 'Play online<small>3 to 8 people</small>', () => asking?.('online'));
  item('ends', `Endings<small>${seen.length} of 5</small>`, () => overlay(`<div class="menu" role="dialog" aria-label="Endings"><h2>Endings</h2><ol class="ends">${(Object.keys(ENDS) as R.End[]).map((e) => `<li class="${seen.includes(e) ? 'yes' : ''}">${seen.includes(e) ? ENDS[e] : 'Not found yet'}</li>`).join('')}</ol><div class="row"><button class="btn" data-close>Back</button></div></div>`));
  item('set', 'Settings', () => { overlay(`<div class="menu" role="dialog" aria-label="Settings"><h2>Settings</h2>${knobs()}<div class="row"><button class="btn" data-close>Back</button></div></div>`); turnable(); });
  item('credits', 'Credits', () => overlay('<div class="menu" role="dialog" aria-label="Credits"><h2>Credits</h2><p>A game by Lastvector Game Studio.</p><p>People made from Renderpeople scans. Voices by Kokoro. Screams recorded by HaelDB, WuxiaScrub, AuraVoice, tcrocker68, pushkin, Archeos and JohnsonBrandEditing. Built with three.js.</p><div class="row"><button class="btn" data-close>Back</button></div></div>'));
  ui.append(d); nav.querySelector('button')!.focus({ preventScroll: true }); { const why = sessionStorage.getItem('tc-said'); sessionStorage.removeItem('tc-said'); if (why) { overlay('<div class="menu" role="dialog" aria-label="Online game"><h2>You left the room</h2><p></p><div class="row"><button class="btn" data-close>OK</button></div></div>'); over!.querySelector('p')!.textContent = why; } } const a = await ask(); void wake(); d.remove(); stage.mood(1, .01); return a;
}
// ---------------------------------------------------------------- what online mode borrows from this one
const kit = {
  h, ui, stage, sfx, mix, tell, tag, todo, note, lines, alias, set, cast, hot, mark, ask, page, button, clear, nerve, fear, fall, shot, lights, narrow, panic, scream, seat, cry, hush, plates, first, past, pause, overlay, wake, INKS, onto, say,
  /** somebody has been shot */ bled: false, leaf: null as ((p: string) => string) | null, hear: () => hear(), setGame: (x: R.Game) => { g = x; }, blank: (): R.Game => ({ ...R.newGame(plain), bond: {}, here: [], gone: [] }), busy: () => !!over,
  /** drop everything: a new scene is waiting */
  cut() { spoken?.stop(); const a = asking; asking = null; a?.(''); },
  dark(on: boolean) { black.classList.toggle('on', on); if (on) black.hidden = false; else setTimeout(() => { if (!black.classList.contains('on')) black.hidden = true; }, 1400); },
  live(_: true, quit: () => void, loud: (v: number) => void) { quits = quit; talks = loud; },
}; export type Kit = typeof kit;
/** everything tonight's seven might need to shout */
const ears = () => SEVEN.flatMap((n) => [`${n}_scream1`, `${n}_scream2`]), hear = () => void loadCries(ears());
(async () => {
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => void wake(), { once: true }); const sounds = loadAudio(['host'], ears()); await studio(Promise.all([stage.build(() => {}), sounds])); apply(); Object.assign(window, { stage, game: () => g, rules: R }); stage.onflick = () => sfx('creak', .5, .8 + Math.random() * .4); page(true); plates();
  if (invited()) { mix('title'); stage.labels(false); stage.lamps(1); await stage.menuView(); stage.mood(.62, .01); return online(kit); }
  const save = localStorage.getItem(KEY), a = await menu(save); if (a === 'online') return online(kit);
  if (a === 'cont' && save) { g = JSON.parse(save).g; for (const w of g.gone) stage.remove(w); stage.settle(); stage.labels(true); stage.lamps(0); await stage.table(.01); await play(false); } else await play(true);
})();

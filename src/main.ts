import './styles.css';
import { dialogue, npcVotes, participants, payoutRules, statement, type Phase, type Vote } from './config';
import { saveRound } from './history';
import { calculatePayout } from './gameplay/payoutCalculator';

const app = document.querySelector<HTMLElement>('#app')!;
let phase: Phase = 'start';
let speakerIndex = 0;
let hostLineIndex = 0;
let timer: number | undefined;
let vote: Vote | null = null;
let resultText = '';
let selectedResponse = '';
let responses: string[] = [];
let openingTimer: number | undefined;
const storiesRead = new Set<string>();
let selectedProfile = '';
const openingParagraph = 'Funny how quickly things change when you run out of options. I had spent the evening trying to win back money I’d already lost. Then came a message. No name. No explanation. Just an address and an offer. The contract was already signed. I understood the money. That was enough to make walking away feel impossible.';
const hostLines = [
  'Welcome. All six of you have signed the agreement. I will explain how this works.',
  'Each of you begins with a balance of zero. Every round, I will present one statement. You may discuss it with the other participants for as long as you need.',
  'When you are ready, each of you must make one final choice: Agree or Disagree.',
  'Your payout is determined by the total number of votes on each side. It is not determined by who spoke most convincingly, who made the best argument, or who kept their promise. Only the final distribution of votes matters.',
  'The payout schedule will remain visible. Read it carefully. The same result applies to every participant on the relevant side.'
];
const stories: Record<string, string> = {
  mara: 'Maya is 29 and works in customer service for an insurance company. She is quiet, attentive and rarely speaks without thinking first. Her job has taught her to listen carefully, notice inconsistencies and deal with people who aren’t always telling the whole truth. She was recently laid off after her company restructured, and her savings are running out. She came to the game because the prize money could help her stay independent rather than move back in with her parents. She isn’t naturally distrustful, but she doesn’t give people her confidence easily.',
  eli: 'Daniel is 34 and used to run a small events and photography business. He’s friendly, talkative and good at making strangers comfortable. His business slowly fell apart after a series of unpaid invoices and a partnership that ended badly. He now works in sales, but earns considerably less than he used to. He came hoping to make enough money to clear his remaining business debt and start again. Daniel enjoys being liked and knows how to persuade people, though sometimes he makes his circumstances sound better than they really are.',
  june: 'Ryan is 27 and works as an automobile mechanic. He’s practical, impatient with complicated explanations and usually says exactly what he thinks. He had been saving to open his own repair shop, but a failed investment with an acquaintance cost him most of that money. He came to the game to recover some of his losses and get his plans moving again. Ryan doesn’t trust charm or elaborate arguments. He prefers judging people by what they do, although his own stubbornness can make him dismiss good advice.',
  theo: 'Sarah is 31 and was a schoolteacher before leaving her job to care for her father after his health began to decline. She’s warm, patient and naturally good at understanding how people feel. Since her father’s recovery, she has been trying to return to work, but the gap in her employment has made that difficult. She came to the game because she needs money to support herself while rebuilding her career. Sarah dislikes confrontation and often tries to find common ground, but that doesn’t mean she always agrees with the people around her.',
  ines: 'Alex is 30 and works as a freelance software developer. He’s relaxed, sarcastic and generally difficult to provoke. He takes an interest in people but rarely shares much about himself unless someone asks the right questions. After spending years working for clients, he recently decided to build a small software product of his own. It hasn’t earned enough to support him yet, and his savings are nearly gone. He came for the money because he needs time to make his idea work. Alex treats conversations almost like puzzles, but his detached attitude sometimes makes it difficult to tell whether he’s being sincere or simply enjoying the game.'
};
const money = (amount: number) => `${amount < 0 ? '−' : ''}$${Math.abs(amount).toLocaleString('en-US')}`;

function payoutDialog() {
  return `<div class="story-overlay" role="dialog" aria-modal="true" aria-labelledby="payout-title"><div class="story-dialog payout-dialog"><button class="dialog-close" id="close-payout" aria-label="Close payout schedule">×</button><p class="eyebrow">SESSION 01 / ROUND 01</p><h2 id="payout-title">Payout schedule</h2><p class="dialog-copy">Payouts apply individually to every player on their side.</p><div class="table-scroll"><table><thead><tr><th>Agree</th><th>Disagree</th><th>Agree payout</th><th>Disagree payout</th></tr></thead><tbody>${[['6','0','+$1,000','—'],['5','1','$0','+$5,000'],['4','2','$0','+$10,000'],['3','3','+$2,000','+$2,000'],['2','4','+$20,000','−$20,000'],['1','5','+$50,000','−$30,000'],['0','6','—','−$10,000']].map(row=>`<tr>${row.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="rule-detail">Balances carry between rounds. A balance of −$100,000 means elimination.</p></div></div>`;
}
function shell(content: string) {
  app.innerHTML = `${content}${document.querySelector('.story-overlay') ? payoutDialog() : ''}`;
  app.querySelector('#close-payout')?.addEventListener('click', () => { app.querySelector('.story-overlay')?.remove(); });
  app.querySelectorAll<HTMLButtonElement>('[data-open-payout]').forEach(button => button.addEventListener('click', () => app.insertAdjacentHTML('beforeend', payoutDialog())));
}
function figuresMarkup(clickable = false) {
  const figures = [
    '<path d="M18 154c2-38 13-60 33-60s31 22 33 60z"/>',
    '<path d="M12 154c5-35 18-57 39-57s34 22 37 57z"/>',
    '<path d="M17 154c4-36 13-57 34-57 22 0 31 21 33 57z"/>',
    '<path d="M18 154c3-37 12-58 32-58s31 21 33 58z"/>',
    '<path d="M13 154c5-36 17-57 37-57 21 0 34 21 37 57l-14-4H27z"/>'
  ];
  const hair = [
    'M29 58q-5-31 21-32 25 1 21 32l-5 20-5-11H38l-6 11z',
    'M29 52q-3-27 21-28 24 2 21 28l-5 4q-3-10-8-12l-8 5-8-5q-6 1-9 12z',
    'M30 51q-1-24 20-25 21 1 20 25l-6 3q-5-7-14-7-9 0-14 7z',
    'M29 54q-4-28 21-29 25 1 21 29l-5 27-8-8-8-9-9 10-7 8z',
    'M30 51q-2-25 20-26 22 1 21 26l-7 1q-2-9-9-12-8 8-20 8z'
  ];
  return `<div class="room-art" ${clickable?'':'aria-hidden="true"'}><svg class="neon-curve" viewBox="0 0 1000 170" preserveAspectRatio="none"><path d="M30 145 Q500 -20 970 145"/></svg>${participants.slice(1).map((p,i)=>{const content=`<svg viewBox="0 0 100 160" aria-hidden="true"><g fill="#09090a">${figures[i]}</g><ellipse cx="50" cy="59" rx="19" ry="24" fill="#0b0b0c"/><path d="${hair[i]}" fill="#080809"/></svg><span>${p.name}${phase==='profiles'&&storiesRead.has(p.id)?' · HEARD':''}</span>`;return clickable?`<button type="button" class="figure figure-${i+1} profile-figure" data-profile="${p.id}" aria-label="Read ${p.name}’s story">${content}</button>`:`<div class="figure figure-${i+1} ${phase==='discussion'&&speakerIndex===i?'is-speaking':''}">${content}</div>`;}).join('')}</div>`;
}
function render() {
  document.body.dataset.phase = phase;
  if (phase === 'start') {
    shell('<section class="start-screen"><button class="start-word" id="start-game">START</button></section>');
    app.querySelector('#start-game')?.addEventListener('click', () => { phase='opening'; render(); });
  } else if (phase === 'opening') renderOpening();
  else if (phase === 'instructions') renderInstructions();
  else if (phase === 'host-intro') renderHostIntro();
  else if (phase === 'profiles') renderProfiles();
  else if (phase === 'discussion') renderDiscussion();
  else if (phase === 'voting') renderVoting();
  else renderResults();
}
function renderOpening() {
  clearInterval(openingTimer);
  shell('<section class="writing-opening" aria-label="Opening story"><div class="story-lines"><p class="story-paragraph"></p></div><button class="story-skip" id="skip-intro">Skip intro</button></section>');
  const paragraph=app.querySelector<HTMLElement>('.story-paragraph')!;
  let index=0;
  openingTimer=window.setInterval(()=>{index++;paragraph.textContent=openingParagraph.slice(0,index);if(index>=openingParagraph.length){clearInterval(openingTimer);openingTimer=window.setTimeout(()=>{phase='instructions';render();},900);}},25);
  app.querySelector('#skip-intro')?.addEventListener('click',()=>{clearInterval(openingTimer);phase='instructions';render();});
}
function renderInstructions() {
  shell(`<section class="rules-screen"><header class="rules-header"><span>ONE OF YOU · SESSION 01</span><h1>Before we begin</h1></header><div class="rules-layout"><div class="rules-copy"><section><h2>01 / PARTICIPANTS</h2><p>Six players begin the game. Each starts with <b>$0</b>.</p></section><section><h2>02 / EACH ROUND</h2><p>The host presents a question or statement. Players discuss it, then every player casts a final vote: Agree or Disagree.</p></section><section><h2>03 / DISCUSSION</h2><p>During discussion, you may Agree, Challenge, Ask questions, or remain Silent.</p></section><section><h2>04 / BALANCES</h2><p>Earnings and losses accumulate across rounds. A balance of <b>−$100,000</b> means elimination.</p></section><section><h2>05 / OPEN DISCUSSION</h2><p>Players may tell the truth, lie, persuade, mislead, make promises, or remain silent. Final votes determine payouts.</p></section></div><section class="payout-rules"><h2>06 / PAYOUTS</h2><p>First round · six players</p><table><thead><tr><th>AGREE</th><th>DISAGREE</th><th>AGREE PAYOUT</th><th>DISAGREE PAYOUT</th></tr></thead><tbody><tr><td>6</td><td>0</td><td>+$1,000</td><td>—</td></tr><tr><td>5</td><td>1</td><td>$0</td><td>+$5,000</td></tr><tr><td>4</td><td>2</td><td>$0</td><td>+$10,000</td></tr><tr><td>3</td><td>3</td><td>+$2,000</td><td>+$2,000</td></tr><tr><td>2</td><td>4</td><td>+$20,000</td><td>−$20,000</td></tr><tr><td>1</td><td>5</td><td>+$50,000</td><td>−$30,000</td></tr><tr><td>0</td><td>6</td><td>—</td><td>−$10,000</td></tr></tbody></table></section></div><button class="rules-next" id="to-room" aria-label="Continue to the room">→</button></section>`);
  app.querySelector('#to-room')?.addEventListener('click',()=>{phase='host-intro';hostLineIndex=0;render();});
}
function renderHostIntro() {
  shell(`${figuresMarkup()}<div class="topbar"><div class="brand-mark">CHOOSE <span>—</span> SESSION 01</div><div class="round-indicator">THE HOST</div></div><span class="speaker-live is-live" aria-label="Game master is speaking"></span><section class="host-overlay"><div class="host-dialog"><p class="eyebrow">THE GAME MASTER</p><p class="host-line">“${hostLines[hostLineIndex]}”</p><div class="host-controls"><span>${String(hostLineIndex+1).padStart(2,'0')} / ${String(hostLines.length).padStart(2,'0')}</span><button class="button button-light" id="host-next">${hostLineIndex===hostLines.length-1?'Meet the others':'Continue'} <span>↗</span></button></div></div></section>`);
  app.querySelector('#host-next')?.addEventListener('click',()=>{if(hostLineIndex<hostLines.length-1){hostLineIndex++;render();}else{phase='profiles';selectedProfile='';render();}});
}
function renderProfiles() {
  const active=selectedProfile?participants.find(p=>p.id===selectedProfile):undefined;
  shell(`${figuresMarkup(true)}<div class="topbar"><div class="brand-mark">CHOOSE <span>—</span> SESSION 01</div><div class="round-indicator">MEET THE OTHERS</div></div><section class="profile-intro"><p class="eyebrow">THE ROOM IS WAITING</p><h1>Meet the five participants.</h1><p>Select each silhouette to hear their story.</p><span class="story-progress">${storiesRead.size} / 5 STORIES HEARD</span>${storiesRead.size===5?'<button class="button button-light" id="start-round-one">Begin Round 1 <span>↗</span></button>':''}</section>${active?`<section class="profile-overlay" role="dialog" aria-modal="true" aria-labelledby="profile-name"><div class="profile-card"><p class="eyebrow">PARTICIPANT STORY</p><h2 id="profile-name">${active.name}</h2><p>${stories[active.id]}</p><button class="button button-light" id="close-profile">Back to the room <span>↗</span></button></div></section>`:''}`);
  app.querySelectorAll<HTMLButtonElement>('[data-profile]').forEach(button=>button.addEventListener('click',()=>{selectedProfile=button.dataset.profile!;render();}));
  app.querySelector('#close-profile')?.addEventListener('click',()=>{storiesRead.add(selectedProfile);selectedProfile='';render();});
  app.querySelector('#start-round-one')?.addEventListener('click',()=>{phase='discussion';speakerIndex=0;render();});
}
function renderDiscussion() {
  const speaker=dialogue[speakerIndex]!;
  shell(`${figuresMarkup()}<div class="topbar"><div class="brand-mark">CHOOSE <span>—</span> SESSION 01</div><div class="round-indicator">${participants.length} IN SESSION · ROUND 01</div><div class="speaker-live" aria-label="Host speaking"></div></div><div class="prompt-card"><div class="prompt-label">THE QUESTION</div><p>“${statement}”</p></div><div class="bottom-area"><div class="speaker-line"><span class="speaker-name">${speaker.speaker}</span></div><div class="subtitle">“${speaker.line}”</div><div class="response-row"><span class="response-label">YOUR RESPONSE · OPTIONAL</span><button class="response-button" data-response="AGREE">1 &nbsp; AGREE</button><button class="response-button" data-response="CHALLENGE">2 &nbsp; CHALLENGE</button><button class="response-button" data-response="ASK">3 &nbsp; ASK</button><button class="response-button" data-response="SILENT">4 &nbsp; SILENT</button><button class="continue-button" id="next-speaker">${speakerIndex===dialogue.length-1?'Make your choice':'Next speaker'} <span>↗</span></button></div></div><div class="edge-hint">CHOOSE A RESPONSE OR CONTINUE</div>`);
  app.querySelectorAll<HTMLButtonElement>('[data-response]').forEach(button=>button.addEventListener('click',()=>{selectedResponse=button.dataset.response!;app.querySelectorAll('[data-response]').forEach(item=>item.classList.remove('selected'));button.classList.add('selected');}));
  app.querySelector('#next-speaker')?.addEventListener('click',()=>{if(selectedResponse)responses.push(`${speaker.speaker}: ${selectedResponse}`);selectedResponse='';if(speakerIndex<dialogue.length-1){speakerIndex++;render();}else{phase='voting';render();}});
  app.querySelectorAll<HTMLButtonElement>('[data-open-payout]').forEach(button=>button.addEventListener('click',()=>{}));
}
function renderVoting() {
  shell(`${figuresMarkup()}<div class="topbar"><div class="brand-mark">CHOOSE <span>—</span> SESSION 01</div><div class="round-indicator">ROUND 01 · PRIVATE VOTE</div><div class="top-balance">${money(participants[0]!.balance)}</div></div><div class="prompt-card vote-question"><div class="prompt-label">YOUR FINAL VOTE</div><p>“${statement}”</p></div><div class="screen-choices"><button class="screen-choice" data-vote="AGREE">AGREE</button><button class="screen-choice" data-vote="DISAGREE">DISAGREE</button></div><div class="vote-balance">YOUR BALANCE ${money(participants[0]!.balance)}</div>`);
  app.querySelectorAll<HTMLButtonElement>('[data-vote]').forEach(button=>button.addEventListener('click',()=>castVote(button.dataset.vote as Vote)));
}
function castVote(choice:Vote) {
  vote=choice;
  participants.forEach((participant,index)=>participant.vote=index===0?choice:npcVotes[index-1]!);
  const outcome=calculatePayout(participants.map(participant=>participant.vote!));
  participants.forEach(participant=>{participant.balance+=outcome.byVote[participant.vote!];if(participant.balance<=-100_000)participant.eliminated=true;});
  const agree=participants.filter(participant=>participant.vote==='AGREE').length;
  const disagree=participants.length-agree;
  resultText=`${agree} agreed · ${disagree} disagreed. Your balance is ${money(participants[0]!.balance)}.`;
  saveRound({roundId:'round-01',question:statement,playerVote:vote,statements:[],selectedResponses:responses,promises:[],explanations:[],discussionEvents:[],timestamp:new Date().toISOString()});
  phase='results';render();
}
function renderResults() {
  const agree=participants.filter(participant=>participant.vote==='AGREE').length;
  const disagree=participants.length-agree;
  shell(`<div class="topbar"><div class="brand-mark">CHOOSE <span>—</span> SESSION 01</div><div class="round-indicator">ROUND 01 · RESULT</div><div class="top-balance">${money(participants[0]!.balance)}</div></div><section class="results-panel"><p class="eyebrow">THE ROOM HAS DECIDED</p><h2>${resultText}</h2><div class="vote-reveal">${participants.map(participant=>`<div class="vote-row"><span class="vote-name">${participant.name}</span><span class="vote-choice ${participant.vote==='AGREE'?'agree':'disagree'}">${participant.vote}</span><span class="vote-change">${participant.vote?money(payoutRules[`${agree}:${disagree}`]?.[participant.vote==='AGREE'?'agree':'disagree']??0):''}</span></div>`).join('')}</div><button class="button button-light" id="finish">Return to start <span>↗</span></button></section>`);
  app.querySelector('#finish')?.addEventListener('click',()=>{clearInterval(timer);speakerIndex=0;responses=[];phase='start';render();});
}
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&phase!=='start'){clearInterval(timer);phase='start';render();}});
render();

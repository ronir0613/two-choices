import './styles.css';
import { dialogue, npcVotes, participants, payoutRules, statement, type Phase, type Vote } from './config';
import { saveRound } from './history';
import { calculatePayout } from './gameplay/payoutCalculator';

const app = document.querySelector<HTMLElement>('#app')!;
let phase: Phase = 'start';
let speakerIndex = 0;
let timer: number | undefined;
let vote: Vote | null = null;
let resultText = '';
let selectedResponse = '';
let responses: string[] = [];
let openingTimer: number | undefined;
const openingParagraph = 'Funny how quickly things change when you run out of options. I had spent the evening trying to win back money I’d already lost. Then came a message. No name. No explanation. Just an address and an offer. The contract was already signed. I understood the money. That was enough to make walking away feel impossible.';
const money = (amount: number) => `${amount < 0 ? '−' : ''}$${Math.abs(amount).toLocaleString('en-US')}`;

function payoutDialog() {
  return `<div class="story-overlay" role="dialog" aria-modal="true" aria-labelledby="payout-title"><div class="story-dialog payout-dialog"><button class="dialog-close" id="close-payout" aria-label="Close payout schedule">×</button><p class="eyebrow">SESSION 01 / ROUND 01</p><h2 id="payout-title">Payout schedule</h2><p class="dialog-copy">Payouts apply individually to every player on their side.</p><div class="table-scroll"><table><thead><tr><th>Agree</th><th>Disagree</th><th>Agree payout</th><th>Disagree payout</th></tr></thead><tbody>${[['6','0','+$1,000','—'],['5','1','$0','+$5,000'],['4','2','$0','+$10,000'],['3','3','+$2,000','+$2,000'],['2','4','+$20,000','−$20,000'],['1','5','+$50,000','−$30,000'],['0','6','—','−$10,000']].map(row=>`<tr>${row.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="rule-detail">Balances carry between rounds. A balance of −$100,000 means elimination.</p></div></div>`;
}
function shell(content: string) {
  app.innerHTML = `${content}${document.querySelector('.story-overlay') ? payoutDialog() : ''}`;
  app.querySelector('#close-payout')?.addEventListener('click', () => { app.querySelector('.story-overlay')?.remove(); });
  app.querySelectorAll<HTMLButtonElement>('[data-open-payout]').forEach(button => button.addEventListener('click', () => app.insertAdjacentHTML('beforeend', payoutDialog())));
}
function figuresMarkup() {
  const figures = [
    '<path d="M24 52c-5-25 9-42 27-42s33 15 27 42l-8 8H32z"/><path d="M18 154c2-38 13-60 33-60s31 22 33 60z"/>',
    '<path d="M22 54c-4-30 7-44 29-44s34 15 28 45l-7 7H29z"/><path d="M16 154c5-35 14-57 35-57s32 22 34 57z"/>',
    '<path d="M21 51c-3-27 9-41 30-41s33 14 29 43l-8 10H29z"/><path d="M15 154c4-36 14-57 36-57s32 21 35 57z"/>',
    '<path d="M22 52c-5-28 8-42 29-42 22 0 34 15 28 45l-8 8H30z"/><path d="M16 154c4-37 14-58 35-58s31 21 34 58z"/>',
    '<path d="M23 52c-4-28 8-42 28-42 21 0 32 15 27 44l-7 8H30z"/><path d="M17 154c4-36 14-57 34-57 21 0 32 21 34 57z"/>'
  ];
  return `<div class="room-art" aria-hidden="true"><svg class="neon-curve" viewBox="0 0 1000 170" preserveAspectRatio="none"><path d="M30 28 Q500 310 970 28"/></svg>${participants.slice(1).map((p,i)=>`<div class="figure figure-${i+1} ${speakerIndex===i?'is-speaking':''}"><svg viewBox="0 0 100 160" aria-hidden="true"><g fill="#09090a">${figures[i]}</g><ellipse cx="50" cy="59" rx="19" ry="24" fill="#0b0b0c"/><path d="M31 57q-2-28 19-29 21 2 20 27-8-8-17-9-11 10-22 11" fill="#080809"/></svg><span>${p.name}</span></div>`).join('')}</div>`;
}
function render() {
  document.body.dataset.phase = phase;
  if (phase === 'start') {
    shell('<section class="start-screen"><button class="start-word" id="start-game">START</button></section>');
    app.querySelector('#start-game')?.addEventListener('click', () => { phase='opening'; render(); });
  } else if (phase === 'opening') renderOpening();
  else if (phase === 'instructions') renderInstructions();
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
  app.querySelector('#to-room')?.addEventListener('click',()=>{phase='discussion';speakerIndex=0;render();});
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

import './styles.css';
import { RoomScene } from './scene';
import { dialogue, npcVotes, participants, payoutRules, statement, type Phase, type Vote } from './config';
import { saveRound } from './history';
import { calculatePayout } from './gameplay/payoutCalculator';

const app = document.querySelector<HTMLElement>('#app')!;
const room = new RoomScene(document.querySelector<HTMLElement>('#scene')!);
let phase: Phase = 'intro';
let dialogueIndex = 0; let seconds = 90; let timer: number | undefined;
let vote: Vote | null = null; let selectedResponses: string[] = []; let pointerLocked = false; let resultText = '';
const money = (amount: number) => `${amount < 0 ? '−' : ''}$${Math.abs(amount).toLocaleString('en-US')}`;

function render() {
  document.body.dataset.phase = phase;
  if (phase === 'intro') {
    app.innerHTML = `<section class="title-screen"><div class="title-kicker"><span class="status-dot"></span> PRIVATE SESSION · 01</div><div class="title-copy"><p class="eyebrow">A SOCIAL EXPERIMENT</p><h1>ONE OF<br><i>YOU</i></h1><p class="title-sub">Six people. One question.<br>Nothing stays private forever.</p><button class="button button-light" id="begin">Enter the room <span>↗</span></button></div><div class="title-foot"><span>PLEASE TAKE YOUR SEAT</span><span>SESSION 01 &nbsp; / &nbsp; 06</span></div><div class="title-index">01</div></section>`;
    app.querySelector('#begin')?.addEventListener('click', () => { phase = 'briefing'; render(); });
  } else if (phase === 'briefing') {
    app.innerHTML = `<section class="briefing-screen"><div class="briefing-card"><p class="eyebrow">BEFORE WE BEGIN</p><h2>There are no right answers.<br><i>Only consequences.</i></h2><p class="briefing-body">You have been invited to a private experiment. Five others are waiting. Listen carefully. When the time comes, decide what you believe — or what you need them to believe.</p><div class="briefing-rule"><span>01</span><p>Your balance begins at <b>$0</b>. Every vote changes it.</p></div><div class="briefing-rule"><span>02</span><p>At any time, a participant may leave the room.</p></div><button class="button button-light" id="enter-room">Take your seat <span>↗</span></button><p class="controls-note">MOUSE TO LOOK &nbsp; · &nbsp; ESC TO PAUSE</p></div></section>`;
    app.querySelector('#enter-room')?.addEventListener('click', startRound);
  } else if (phase === 'discussion') {
    const person = dialogue[dialogueIndex];
    app.innerHTML = `<div class="topbar"><div class="brand-mark">ONE OF YOU <span>—</span> SESSION 01</div><div class="round-indicator">${participants.filter(p=>!p.eliminated).length} IN SESSION <span>·</span> ROUND 01</div><div class="top-balance">YOUR BALANCE &nbsp; <b>${money(participants[0]!.balance)}</b></div></div><div class="participant-tags">${participants.slice(1).filter(p=>!p.eliminated).map(p=>`<span>${p.name}</span>`).join('')}</div><div class="prompt-card"><div class="prompt-label"><span class="status-dot"></span> THE QUESTION</div><p>“${statement}”</p></div><div class="bottom-area"><div class="speaker-line"><span class="speaker-name">${person?.speaker ?? 'THE HOST'}</span><span class="timer">${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}</span></div><div class="subtitle">${person ? `“${person.line}”` : 'The room goes quiet. Everyone waits for you.'}</div><div class="response-row"><span class="response-label">YOUR RESPONSE <i>· OPTIONAL</i></span><button class="response-button" data-response="Agree with them">1 &nbsp; AGREE</button><button class="response-button" data-response="Challenge what they said">2 &nbsp; CHALLENGE</button><button class="response-button" data-response="Ask for clarification">3 &nbsp; ASK</button><button class="response-button" data-response="Remain silent">4 &nbsp; SILENT</button><button class="continue-button" id="continue">${dialogueIndex >= dialogue.length-1 ? 'Continue to vote' : 'Next speaker'} <span>↗</span></button></div></div><div class="edge-hint">MOUSE TO LOOK &nbsp; · &nbsp; PRESS 1–4 TO RESPOND &nbsp; · &nbsp; ENTER TO CONTINUE</div>`;
    app.querySelectorAll<HTMLButtonElement>('[data-response]').forEach(btn=>btn.addEventListener('click',()=>recordResponse(btn.dataset.response!)));
    app.querySelector('#continue')?.addEventListener('click',nextSpeaker);
  } else if (phase === 'voting') {
    app.innerHTML = `<div class="topbar"><div class="brand-mark">ONE OF YOU <span>—</span> SESSION 01</div><div class="round-indicator">ROUND 01 <span>·</span> PRIVATE VOTE</div><div class="top-balance">YOUR BALANCE &nbsp; <b>${money(participants[0]!.balance)}</b></div></div><section class="decision-panel"><p class="eyebrow">MAKE YOUR DECISION</p><h2>“${statement}”</h2><p class="decision-note">Choose privately. All votes will be revealed together.</p><div class="vote-options"><button class="vote-button" data-vote="AGREE"><span>01</span><b>AGREE</b><i>I believe this is true.</i></button><button class="vote-button" data-vote="DISAGREE"><span>02</span><b>DISAGREE</b><i>I believe this is false.</i></button></div><p class="balance-note">CURRENT BALANCE &nbsp; <b>${money(participants[0]!.balance)}</b> &nbsp; / &nbsp; ELIMINATION AT −$100,000</p></section>`;
    app.querySelectorAll<HTMLButtonElement>('[data-vote]').forEach(btn=>btn.addEventListener('click',()=>castVote(btn.dataset.vote as Vote)));
  } else if (phase === 'results') {
    app.innerHTML = `<div class="topbar"><div class="brand-mark">ONE OF YOU <span>—</span> SESSION 01</div><div class="round-indicator">ROUND 01 <span>·</span> RESULT</div><div class="top-balance">YOUR BALANCE &nbsp; <b>${money(participants[0]!.balance)}</b></div></div><section class="results-panel"><p class="eyebrow">THE ROOM HAS DECIDED</p><h2>${resultText}</h2><div class="vote-reveal">${participants.map(p=>`<div class="vote-row"><span class="vote-name">${p.name}</span><span class="vote-choice ${p.vote==='AGREE'?'agree':'disagree'}">${p.vote}</span><span class="vote-change">${p.vote ? money(payoutRules[`${participants.filter(q=>q.vote==='AGREE').length}:${participants.filter(q=>q.vote==='DISAGREE').length}`]?.[p.vote==='AGREE'?'agree':'disagree'] ?? 0) : ''}</span></div>`).join('')}</div><div class="result-footer"><div><span>AGREE / DISAGREE</span><b>${participants.filter(p=>p.vote==='AGREE').length} <i>/</i> ${participants.filter(p=>p.vote==='DISAGREE').length}</b></div><div><span>YOUR NEW BALANCE</span><b>${money(participants[0]!.balance)}</b></div></div><p class="saved-note">YOUR DECISIONS ARE REMEMBERED.</p><button class="button button-light" id="finish">Leave the session <span>↗</span></button></section>`;
    app.querySelector('#finish')?.addEventListener('click',()=>{room.exitPointer();phase='intro';render();});
  } else if (phase === 'paused') {
    app.innerHTML = `<section class="pause-screen"><div class="pause-card"><p class="eyebrow">SESSION PAUSED</p><h2>They are still<br><i>waiting.</i></h2><p>Take a moment. Your seat will be here when you return.</p><button class="button button-light" id="resume">Return to the table <span>↗</span></button><button class="text-button" id="leave">Leave session</button></div></section>`;
    app.querySelector('#resume')?.addEventListener('click',()=>room.requestPointer());
    app.querySelector('#leave')?.addEventListener('click',()=>{clearInterval(timer);room.exitPointer();phase='intro';render();});
  }
  if (phase === 'discussion' && !pointerLocked) room.requestPointer();
}

function startRound() {
  participants.forEach(p=>delete p.vote); dialogueIndex=0;seconds=90;vote=null;selectedResponses=[];phase='discussion';render();room.requestPointer();
  timer=window.setInterval(()=>{if(phase!=='discussion')return;seconds--;const clock=app.querySelector('.timer');if(clock)clock.textContent=`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;if(seconds<=0){clearInterval(timer);phase='voting';room.exitPointer();render();}else if(seconds%8===0&&dialogueIndex<dialogue.length-1){dialogueIndex++;render();}},1000);
}
function recordResponse(response:string){selectedResponses.push(response);const buttons=app.querySelectorAll('.response-button');buttons.forEach(b=>b.classList.remove('selected'));app.querySelector(`[data-response="${CSS.escape(response)}"]`)?.classList.add('selected');}
function nextSpeaker(){if(dialogueIndex>=dialogue.length-1){clearInterval(timer);phase='voting';room.exitPointer();render();return;}dialogueIndex++;render();}
function castVote(choice: Vote) {
  vote = choice;
  participants[0]!.vote = choice;
  participants.slice(1).forEach((participant, index) => participant.vote = npcVotes[index]);
  const outcome = calculatePayout(participants.map(participant => participant.vote!));
  participants.forEach(participant => {
    participant.balance += outcome.byVote[participant.vote!];
    if (participant.balance <= -100_000) participant.eliminated = true;
  });
  const delta = outcome.byVote[choice];
  resultText = participants[0]!.eliminated ? 'You have been eliminated.' : delta >= 0 ? `You leave with ${money(delta)}.` : `You lose ${money(Math.abs(delta))}.`;
  saveRound({ roundId: 'round-01', question: statement, playerVote: vote, statements: [], selectedResponses, promises: [], explanations: [], discussionEvents: ['Five participants spoke in the opening discussion.'], timestamp: new Date().toISOString() });
  phase = 'results';
  render();
}

document.addEventListener('pointer-state',(e)=>{pointerLocked=(e as CustomEvent<boolean>).detail;if(pointerLocked&&phase==='paused'){phase='discussion';render();}});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&phase==='discussion'){phase='paused';render();}});
document.addEventListener('keydown',(e)=>{if(phase==='discussion'){if(['1','2','3','4'].includes(e.key)){const options=['Agree with them','Challenge what they said','Ask for clarification','Remain silent'];recordResponse(options[Number(e.key)-1]!);}if(e.key==='Enter')nextSpeaker();}else if(phase==='paused'&&e.key==='Escape'){room.requestPointer();}});
render();

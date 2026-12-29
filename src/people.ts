/** Everybody at the tables, the test you take before you meet them, and the sentences. This spoils the game. */
export const SEVEN = ['nia', 'kai', 'zara', 'damian', 'maya', 'leo', 'dana'] as const;
export type Npc = (typeof SEVEN)[number]; export type Who = Npc | 'you'; export type Vote = 'A' | 'D';
export const TRAITS = ['kind', 'honest', 'brave', 'calm', 'trusting'] as const; export type Trait = (typeof TRAITS)[number]; export type Nature = Record<Trait, number>;
/** what 1 and 5 look like */
export const ENDS_OF: Record<Trait, [string, string]> = { kind: ['Cold', 'Kind'], honest: ['Liar', 'Honest'], brave: ['Fearful', 'Brave'], calm: ['Angry', 'Calm'], trusting: ['Suspicious', 'Trusting'] };
const nature = (kind: number, honest: number, brave: number, calm: number, trusting: number): Nature => ({ kind, honest, brave, calm, trusting });
export interface Being { name: string; job: string; bio: string; points: string; nature: Nature; end: string }
export const PEOPLE: Record<Npc, Being> = {
  nia: { name: 'Nia Brooks', job: 'Nurse', bio: 'Her brother Jude was nineteen. He went up in a cable car and did not come down. She still keeps his work badge.', points: 'Blames Damian for everything.', nature: nature(4, 5, 4, 1, 2), end: 'Nia held your hand the whole way down the road. Neither of you said why.' },
  kai: { name: 'Kai Mercer', job: 'Makes videos', bio: 'Two million people watch him. He tells a story about surviving the cable car. Some of the details change.', points: 'Waits to see where others point, then copies them.', nature: nature(3, 1, 1, 2, 4), end: 'Kai posted one last video. It was called I Wasn\'t There.' },
  zara: { name: 'Zara Quinn', job: 'Buys companies', bio: 'She once bought a cheaper cable and saved nineteen percent. She kept the bonus, and the kitchen it paid for.', points: 'Goes for kind people. She thinks they win.', nature: nature(1, 2, 5, 5, 1), end: 'Zara sent her half to eleven addresses. She knew them by heart.' },
  damian: { name: 'Damian Cross', job: 'Engineer', bio: 'He built the Skyway, the most famous thing in the city that ever fell down. He says there was no warning.', points: 'Never forgets who pointed at him.', nature: nature(2, 1, 4, 4, 2), end: 'Damian turned himself in the next morning. There were no cameras.' },
  maya: { name: 'Maya Lin', job: 'Watched the screens at night', bio: 'Eleven screens and nobody to talk to. One night a light went red while she was reading a message.', points: 'Protects anyone who presses the same as her.', nature: nature(5, 3, 2, 2, 5), end: 'Maya writes to you every night. You always write back.' },
  leo: { name: 'Leo Marchetti', job: 'Sold the tickets', bio: 'The cars held eight. On opening night he let twelve into one, and laughed about it. He has not stopped eating since.', points: 'Points first, at whoever sits closest.', nature: nature(4, 2, 3, 3, 4), end: 'Leo counted the seats in the taxi before he let you in.' },
  dana: { name: 'Dana Hale', job: 'Safety inspector', bio: 'She heard the cable the day before. She wrote the warning and went to bed. It is still in her drafts.', points: 'Points last, and goes along with everyone else.', nature: nature(4, 4, 1, 5, 3), end: 'Dana gave evidence for nine hours. Nobody had to push her.' } };
/** which trait, and whether somebody with a lot of it would agree. The words are in script.json, because the host says them. */
export const SENTENCES: Record<string, [Trait, 1 | -1]> = { s_k1: ['kind', 1], s_k2: ['kind', -1], s_k3: ['kind', 1], s_k4: ['kind', -1], s_h1: ['honest', 1], s_h2: ['honest', -1], s_h3: ['honest', -1], s_h4: ['honest', 1], s_b1: ['brave', 1], s_b2: ['brave', -1], s_b3: ['brave', 1], s_b4: ['brave', -1], s_c1: ['calm', 1], s_c2: ['calm', -1], s_c3: ['calm', 1], s_c4: ['calm', -1], s_t1: ['trusting', 1], s_t2: ['trusting', -1], s_t3: ['trusting', 1], s_t4: ['trusting', -1] };
/** what happens, two things you could do, which trait it is about, and which of the two has it */
export const TEST: [string, [string, string], Trait, 0 | 1][] = [
  ['Someone is crying on the bus.', ['Sit next to them', 'Look out of the window'], 'kind', 0],
  ['The shop gives you too much change.', ['Keep walking', 'Give it back'], 'honest', 1],
  ['You hear a noise downstairs at night.', ['Go and look', 'Lock the bedroom door'], 'brave', 0],
  ['Someone pushes in front of you in a queue.', ['Say something, loudly', 'Let it go'], 'calm', 1],
  ['A friend says they will pay you back on Friday.', ['Believe them', 'Get it in writing'], 'trusting', 0],
  ['It is raining hard, and you have the only umbrella.', ['Walk faster', 'Share it with a stranger'], 'kind', 1],
  ['You broke a glass. Nobody saw.', ['Say it was you', 'Say nothing'], 'honest', 0],
  ['Two men are shouting at a boy in the street.', ['Cross the road', 'Step in'], 'brave', 1],
  ['You lose a game you should have won.', ['Shake hands', 'Demand another game'], 'calm', 0],
  ['A stranger offers you a lift home.', ['Say no', 'Get in'], 'trusting', 1],
  ['A friend owes you money. They have just lost their job.', ['Tell them to forget it', 'Ask them for it'], 'kind', 0],
  ['A friend asks if you like their new home. You hate it.', ['Say it is lovely', 'Tell them the truth'], 'honest', 1],
  ['The lift stops between floors. The doors are open a little.', ['Climb out', 'Wait for help'], 'brave', 0],
  ['Your phone rings at three in the morning, then stops.', ['Lie awake until it is light', 'Go back to sleep'], 'calm', 1],
  ['You are told that a game is safe.', ['Sit down', 'Ask what happens to the losers'], 'trusting', 0]];
/** no, one, two or all three answers out of three */
export function marked(a: number[]): Nature { const n = nature(0, 0, 0, 0, 0); TEST.forEach(([, , t, hi], i) => { if (a[i] === hi) n[t]++; }); for (const t of TRAITS) n[t] = [1, 2, 4, 5][n[t]]; return n; }

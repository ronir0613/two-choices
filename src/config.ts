export type Vote = 'AGREE' | 'DISAGREE';
export type Phase = 'start' | 'opening' | 'instructions' | 'host-intro' | 'profiles' | 'discussion' | 'voting' | 'results';
export type Participant = { id: string; name: string; balance: number; vote?: Vote; eliminated?: boolean };

export const statement = 'Being honest is not always the right thing to do.';
export const participants: Participant[] = [
  { id: 'you', name: 'You', balance: 0 },
  { id: 'mara', name: 'Maya', balance: 0 },
  { id: 'eli', name: 'Daniel', balance: 0 },
  { id: 'june', name: 'Ryan', balance: 0 },
  { id: 'theo', name: 'Sarah', balance: 0 },
  { id: 'ines', name: 'Alex', balance: 0 }
];
export const dialogue = [
  { speaker: 'Maya', line: 'Honesty can be a kind of vanity. Sometimes you tell the truth because you want to feel clean, even when someone else pays for it.' },
  { speaker: 'Daniel', line: 'If someone asks me a direct question, they deserve a direct answer. You can be kind about it. You can’t make a lie kind.' },
  { speaker: 'Ryan', line: 'I think it depends who gets to decide what “right” means. The person telling the truth? Or the person who has to live with it?' },
  { speaker: 'Sarah', line: 'People say they value honesty until the honest answer costs them something.' },
  { speaker: 'Alex', line: 'Maybe the question is whether the truth helps anyone. If it only hurts someone, what are we protecting by saying it?' }
];
export const npcVotes: Vote[] = ['DISAGREE', 'AGREE', 'AGREE', 'DISAGREE', 'AGREE'];
export const payoutRules: Record<string, { agree: number; disagree: number }> = {
  '6:0': { agree: 1000, disagree: 0 }, '5:1': { agree: 0, disagree: 5000 }, '4:2': { agree: 0, disagree: 10000 },
  '3:3': { agree: 2000, disagree: 2000 }, '2:4': { agree: 20000, disagree: -20000 }, '1:5': { agree: 50000, disagree: -30000 }, '0:6': { agree: -10000, disagree: -10000 }
};

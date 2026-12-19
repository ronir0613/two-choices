import type { Vote } from './config';
export type RoundRecord = { roundId: string; question: string; playerVote: Vote | null; statements: string[]; selectedResponses: string[]; promises: string[]; explanations: string[]; discussionEvents: string[]; timestamp: string };
export type PlayerHistory = { version: 1; rounds: RoundRecord[]; totals: { agree: number; disagree: number; brokenPromises: number } };
const KEY = 'one-of-you-history-v1';
export function loadHistory(): PlayerHistory {
  try { const data = localStorage.getItem(KEY); if (data) return JSON.parse(data) as PlayerHistory; } catch { /* storage may be unavailable */ }
  return { version: 1, rounds: [], totals: { agree: 0, disagree: 0, brokenPromises: 0 } };
}
export function saveRound(record: RoundRecord): PlayerHistory {
  const history = loadHistory(); history.rounds.push(record);
  if (record.playerVote === 'AGREE') history.totals.agree++;
  if (record.playerVote === 'DISAGREE') history.totals.disagree++;
  try { localStorage.setItem(KEY, JSON.stringify(history)); } catch { /* keep this session playable */ }
  return history;
}

import { payoutRules, type Vote } from '../config';

export type PayoutResult = { agreeCount: number; disagreeCount: number; byVote: Record<Vote, number> };

export function calculatePayout(votes: Vote[]): PayoutResult {
  const agreeCount = votes.filter(vote => vote === 'AGREE').length;
  const disagreeCount = votes.length - agreeCount;
  const rule = payoutRules[`${agreeCount}:${disagreeCount}`];
  if (!rule) throw new Error(`No payout rule configured for ${votes.length} participants (${agreeCount} agree).`);
  return { agreeCount, disagreeCount, byVote: { AGREE: rule.agree, DISAGREE: rule.disagree } };
}

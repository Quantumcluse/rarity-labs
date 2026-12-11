/**
 * Round scoring (R6/R7/R8). Must match pipeline/rarity_pipeline/scoring_ref.py exactly
 * (verified by content/fixtures/scoring_cases.json and example_rounds.json).
 */
import type { Region, ScoringConfig, Tier } from './types';

export type ScoreEvent =
  | { kind: 'placed'; region: Region; tier: Tier }
  | { kind: 'decoy' }
  | { kind: 'null'; region: Region; verdict: NullVerdict }
  | { kind: 'outside' | 'void' | 'policy' | 'unresolved' | 'duplicate' | 'ambiguous' };

export type NullVerdict = 'confirmed' | 'refuted' | 'inconclusive';

export interface RoundScore {
  points: number;
  answer_points: number[];
  full_spectrum: boolean;
  full_spectrum_bonus: number;
  time_penalty_seconds: number;
}

export function roundHalfUp(x: number): number {
  return Math.floor(x + 0.5);
}

export function answerPoints(region: Region, tier: Tier, nthInRegion: number, cfg: ScoringConfig): number {
  const depth = region.length as 1 | 2 | 3;
  let base = cfg.tier_points[depth - 1] * cfg.multipliers[tier];
  if (depth === 1 && nthInRegion > cfg.single_full_count) base *= cfg.decay;
  if (depth === 2 && nthInRegion > cfg.double_full_count) base *= cfg.decay;
  return roundHalfUp(base);
}

export function nullPoints(verdict: NullVerdict, cfg: ScoringConfig): number {
  return verdict === 'confirmed' ? cfg.null_confirmed : verdict === 'refuted' ? cfg.null_refuted : 0;
}

export function scoreRound(events: ScoreEvent[], scoringRegions: Region[], cfg: ScoringConfig): RoundScore {
  const perRegion: Partial<Record<Region, number>> = {};
  let points = 0;
  let timePenalty = 0;
  let nullUsed = false;
  const breakdown: number[] = [];
  for (const ev of events) {
    let pts = 0;
    if (ev.kind === 'placed') {
      const n = (perRegion[ev.region] ?? 0) + 1;
      perRegion[ev.region] = n;
      pts = answerPoints(ev.region, ev.tier, n, cfg);
    } else if (ev.kind === 'decoy') {
      timePenalty += cfg.decoy_penalty_seconds;
    } else if (ev.kind === 'null') {
      if (nullUsed) throw new Error('only one Null claim per round');
      nullUsed = true;
      pts = nullPoints(ev.verdict, cfg);
    }
    points += pts;
    breakdown.push(pts);
  }
  const full = scoringRegions.length > 0 && scoringRegions.every((r) => (perRegion[r] ?? 0) > 0);
  const bonus = full ? cfg.full_spectrum_bonus : 0;
  return {
    points: points + bonus,
    answer_points: breakdown,
    full_spectrum: full,
    full_spectrum_bonus: bonus,
    time_penalty_seconds: timePenalty,
  };
}

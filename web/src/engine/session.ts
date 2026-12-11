import type { Challenge, ContentPack } from './types';

export const SESSION_LENGTH = 5;
const MIX: Challenge['difficulty'][] = ['easy', 'medium', 'medium', 'hard', 'hard'];
const DIFF_ORDER = { easy: 0, medium: 1, hard: 2 } as const;

/** Small deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function combinations<T>(items: T[], k: number): T[][] {
  const out: T[][] = [];
  const pick = (start: number, acc: T[]) => {
    if (acc.length === k) {
      out.push([...acc]);
      return;
    }
    for (let i = start; i < items.length; i++) {
      acc.push(items[i]);
      pick(i + 1, acc);
      acc.pop();
    }
  };
  pick(0, []);
  return out;
}

/**
 * Choose five experiments for a session, ordered easy → hard.
 * Weighted preferences: avoid challenges played in the last session (strongest), avoid repeating a reagent,
 * keep the 1 easy / 2 medium / 2 hard mix, then a seeded random tiebreak.
 * `recent` lists previously played challenge ids, most recent first.
 */
export function pickSession(pack: ContentPack, seed: number, recent: string[] = []): Challenge[] {
  const chs = pack.challenges;
  if (chs.length <= SESSION_LENGTH) return [...chs].sort((a, b) => DIFF_ORDER[a.difficulty] - DIFF_ORDER[b.difficulty]);
  const rand = rng(seed);
  const jitter = new Map(chs.map((c) => [c.id, rand()]));
  const recency = (id: string) => {
    const i = recent.indexOf(id);
    return i < 0 ? 0 : Math.max(1, 30 - i); // most recent costs most
  };
  let best: Challenge[] = [];
  let bestScore = Infinity;
  for (const combo of combinations(chs, SESSION_LENGTH)) {
    const reagentUses = new Map<string, number>();
    for (const c of combo) for (const r of c.reagents) reagentUses.set(r.id, (reagentUses.get(r.id) ?? 0) + 1);
    const repeats = [...reagentUses.values()].reduce((s, n) => s + (n - 1), 0);
    const counts = { easy: 0, medium: 0, hard: 0 };
    for (const c of combo) counts[c.difficulty] += 1;
    const mixMiss = Math.abs(counts.easy - 1) + Math.abs(counts.medium - 2) + Math.abs(counts.hard - 2);
    const rec = combo.reduce((s, c) => s + recency(c.id), 0);
    const tie = combo.reduce((s, c) => s + jitter.get(c.id)!, 0);
    const score = repeats * 400 + mixMiss * 300 + rec * 20 + tie;
    if (score < bestScore) {
      bestScore = score;
      best = combo;
    }
  }
  return [...best].sort((a, b) => DIFF_ORDER[a.difficulty] - DIFF_ORDER[b.difficulty] || jitter.get(a.id)! - jitter.get(b.id)!);
}

export { MIX as SESSION_MIX };

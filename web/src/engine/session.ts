import { ACTIVE_MIN, activePacks, playChallenges, type ChallengeRef } from './pack';
import type { Challenge, ContentPack } from './types';

export const SESSION_LENGTH = 5;
type Difficulty = Challenge['difficulty'];
const DIFF_ORDER = { easy: 0, medium: 1, hard: 2 } as const;
const MIX: Difficulty[] = ['easy', 'medium', 'medium', 'hard', 'hard'];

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

export interface SelectorConfig {
  sessionLength: number;
  /** Pools need this many core experiments to be drawn from. */
  activeMin: number;
  /** At most this many experiments from one pool in a session. */
  maxPerPool: number;
  /** Aim for at least this many different pools (capped by the number of active pools). */
  minPools: number;
  /** Experiments played within the last `hardCooldown` history entries are never repeated while alternatives exist. */
  hardCooldown: number;
  /** Beyond the hard cooldown, recency still lowers the weight up to this many entries back. */
  softCooldown: number;
  /** Weight multiplier for an experiment never played before. */
  noveltyBoost: number;
  /** Seeded attempts; the best-scoring one is used. */
  attempts: number;
  /** Difficulty plans (ordered easy -> hard) with their weights. */
  plans: { mix: Difficulty[]; weight: number }[];
}

export const DEFAULT_SELECTOR: SelectorConfig = {
  sessionLength: SESSION_LENGTH,
  activeMin: ACTIVE_MIN,
  maxPerPool: 2,
  minPools: 3,
  hardCooldown: 20,
  softCooldown: 60,
  noveltyBoost: 1.6,
  attempts: 48,
  plans: [
    { mix: MIX, weight: 0.55 },
    { mix: ['easy', 'easy', 'medium', 'hard', 'hard'], weight: 0.2 },
    { mix: ['easy', 'medium', 'medium', 'medium', 'hard'], weight: 0.25 },
  ],
};

export interface SessionHistory {
  /** Previously played experiment ids, most recent first. */
  recent: string[];
}

function weighted<T>(items: T[], weight: (t: T) => number, rand: () => number): T | undefined {
  const ws = items.map(weight);
  const total = ws.reduce((s, w) => s + w, 0);
  if (total <= 0) return undefined;
  let x = rand() * total;
  for (let i = 0; i < items.length; i++) {
    x -= ws[i];
    if (x <= 0) return items[i];
  }
  return items[items.length - 1];
}

function shuffle<T>(xs: T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Choose the experiments for one session from every active pool, with no category screen.
 *
 * Each attempt (seeded): pick a difficulty plan; give every pool a weight that falls the more it
 * featured in recent history; fill the slots pool by pool (at most `maxPerPool` per pool, at least
 * `minPools` pools); within a pool, draw an experiment of the planned difficulty by weight
 * (never played: boosted; played recently: excluded or down-weighted; shares a clue with an
 * experiment already chosen: down-weighted). Every attempt is scored on clue repeats, same-pool
 * neighbours, difficulty misses and recency, and the best attempt wins. Order: easy -> hard, with
 * same-pool neighbours split up where the ramp allows.
 */
export function pickMixedSession(
  packs: ContentPack[],
  seed: number,
  history: SessionHistory = { recent: [] },
  config: Partial<SelectorConfig> = {},
): ChallengeRef[] {
  const cfg = { ...DEFAULT_SELECTOR, ...config };
  let pools = activePacks(packs, cfg.activeMin).filter((p) => playChallenges(p).length > 0);
  // No pool is complete yet (development builds, tests): fall back to pools that can fill a session.
  if (pools.length === 0) pools = packs.filter((p) => playChallenges(p).length >= cfg.sessionLength);
  if (pools.length === 0) return [];
  const rand = rng(seed);
  const poolOf = new Map<string, string>();
  for (const p of pools) for (const c of p.challenges) poolOf.set(c.id, p.packId);
  // recency is counted within each pool: "played 3 experiments of this pool ago"
  const recentIndex = new Map<string, number>();
  const seenInPool = new Map<string, number>();
  for (const id of history.recent) {
    const pid = poolOf.get(id) ?? '';
    if (!recentIndex.has(id)) recentIndex.set(id, seenInPool.get(pid) ?? 0);
    seenInPool.set(pid, (seenInPool.get(pid) ?? 0) + 1);
  }
  // how much each pool featured in the last few sessions (most recent counts most)
  const poolHeat = new Map<string, number>();
  history.recent.slice(0, cfg.sessionLength * 3).forEach((id, i) => {
    const pid = poolOf.get(id);
    if (pid) poolHeat.set(pid, (poolHeat.get(pid) ?? 0) + 1 / (1 + Math.floor(i / cfg.sessionLength)));
  });
  const length = Math.min(cfg.sessionLength, pools.reduce((s, p) => s + playChallenges(p).length, 0));
  const maxPer = Math.max(cfg.maxPerPool, Math.ceil(length / pools.length));
  const wantPools = Math.min(cfg.minPools, pools.length);

  const recencyWeight = (id: string, poolSize: number): number => {
    const i = recentIndex.get(id);
    if (i === undefined) return cfg.noveltyBoost;
    const hard = Math.min(cfg.hardCooldown, Math.floor(poolSize * 0.6));
    if (i < hard) return 0;
    return Math.min(1, 0.15 + (i - hard) / Math.max(1, cfg.softCooldown - hard));
  };

  let best: ChallengeRef[] = [];
  let bestScore = Infinity;
  for (let attempt = 0; attempt < cfg.attempts; attempt++) {
    const plan = (weighted(cfg.plans, (p) => p.weight, rand) ?? cfg.plans[0]).mix.slice(0, length);
    // pool plan
    const slots: ContentPack[] = [];
    const count = new Map<string, number>();
    const order = shuffle(pools, rand);
    for (let i = 0; i < length; i++) {
      const distinct = new Set(slots.map((p) => p.packId)).size;
      const mustNew = wantPools - distinct >= length - i;
      const options = order.filter((p) => (count.get(p.packId) ?? 0) < maxPer && (!mustNew || !count.has(p.packId)));
      const pick =
        weighted(options, (p) => (1 / (1 + (poolHeat.get(p.packId) ?? 0))) * (count.has(p.packId) ? 0.35 : 1), rand) ??
        order.find((p) => (count.get(p.packId) ?? 0) < playChallenges(p).length)!;
      slots.push(pick);
      count.set(pick.packId, (count.get(pick.packId) ?? 0) + 1);
    }
    // pair slots with difficulties at random so pools are not tied to a position in the ramp
    const diffs = shuffle(plan, rand);
    const chosen: ChallengeRef[] = [];
    const used = new Set<string>();
    let penalty = 0;
    for (let i = 0; i < slots.length; i++) {
      const pack = slots[i];
      const pool = playChallenges(pack).filter((c) => !used.has(c.id));
      const clueIds = new Set(chosen.filter((r) => r.pack === pack).flatMap((r) => r.challenge.reagents.map((x) => x.id)));
      const w = (c: Challenge) => {
        const shared = c.reagents.filter((x) => clueIds.has(x.id)).length;
        return recencyWeight(c.id, pool.length) / (1 + 3 * shared);
      };
      const want = diffs[i];
      const tiers: Difficulty[][] = [[want], want === 'medium' ? ['easy', 'hard'] : ['medium'], ['easy', 'medium', 'hard']];
      let pick: Challenge | undefined;
      for (const t of tiers) {
        pick = weighted(pool.filter((c) => t.includes(c.difficulty)), w, rand);
        if (pick) {
          if (pick.difficulty !== want) penalty += 50;
          break;
        }
      }
      if (!pick) {
        // everything is on cooldown: fall back to the least recently played
        pick = [...pool].sort((a, b) => (recentIndex.get(b.id) ?? 1e9) - (recentIndex.get(a.id) ?? 1e9))[0];
        penalty += 400;
      }
      if (!pick) continue;
      used.add(pick.id);
      chosen.push({ pack, challenge: pick });
    }
    // score the attempt
    const clueUses = new Map<string, number>();
    for (const r of chosen) for (const x of r.challenge.reagents) clueUses.set(`${r.pack.packId}:${x.id}`, (clueUses.get(`${r.pack.packId}:${x.id}`) ?? 0) + 1);
    penalty += [...clueUses.values()].reduce((s, n) => s + (n - 1) * 120, 0);
    penalty += Math.max(0, wantPools - new Set(chosen.map((r) => r.pack.packId)).size) * 300;
    for (const r of chosen) {
      const i = recentIndex.get(r.challenge.id);
      if (i !== undefined) penalty += Math.max(0, 60 - i) * 4;
    }
    penalty += rand(); // seeded tiebreak
    const ordered = orderSession(chosen, rand);
    for (let i = 1; i < ordered.length; i++) if (ordered[i].pack === ordered[i - 1].pack) penalty += 25;
    if (penalty < bestScore) {
      bestScore = penalty;
      best = ordered;
    }
  }
  return best;
}

/** Easy -> hard; among equal difficulty, split up neighbours from the same pool. */
function orderSession(refs: ChallengeRef[], rand: () => number): ChallengeRef[] {
  const out = shuffle(refs, rand).sort((a, b) => DIFF_ORDER[a.challenge.difficulty] - DIFF_ORDER[b.challenge.difficulty]);
  for (let i = 1; i < out.length; i++) {
    if (out[i].pack !== out[i - 1].pack) continue;
    const j = out.findIndex((r, k) => k > i && r.pack !== out[i].pack && r.challenge.difficulty === out[i].challenge.difficulty);
    if (j > 0) [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Single-pool session (Archive "play this pool", tests). */
export function pickSession(pack: ContentPack, seed: number, recent: string[] = []): Challenge[] {
  return pickMixedSession([pack], seed, { recent }, { activeMin: 0, minPools: 1, maxPerPool: SESSION_LENGTH }).map((r) => r.challenge);
}

export { MIX as SESSION_MIX };

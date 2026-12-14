/**
 * Sort Rush: pure game logic (dealing, timing, scoring). No React, no DOM, so it can be unit-tested.
 *
 * One item card at a time; the player drops it into the Venn region it belongs to, or into NONE.
 * Recognition instead of recall: every card is a real pool item whose placement the challenge knows.
 */
import { ChallengeView } from '../../engine/challenge';
import { playChallenges, type ChallengeRef } from '../../engine/pack';
import { MASK_TO_REGION, REGIONS, REGION_TO_MASK, type Challenge, type ContentPack, type Entity, type Region, type Tier } from '../../engine/types';

/** Where a card belongs: a Venn region, or outside every circle. */
export type Answer = Region | 'OUT';

export interface Card {
  entity: Entity;
  answer: Answer;
}

export const SET_SIZE = 10;
export const MAX_LIVES = 3;
/** Share of cards in a set that belong inside a circle (the rest belong outside). */
export const INSIDE_SHARE = 0.6;
/** Consecutive correct cards per combo level (x1 → x2 → x3 …). */
export const COMBO_STEP = 4;
export const MAX_COMBO = 8;
export const PERFECT_BONUS = 500;

export type Rng = () => number;

/** Small deterministic PRNG (mulberry32), so tests and seeded runs repeat exactly. */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(xs: T[], rng: Rng): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function weightedPick<T>(xs: T[], weight: (x: T) => number, rng: Rng): T | undefined {
  const ws = xs.map((x) => Math.max(0, weight(x)));
  const total = ws.reduce((s, w) => s + w, 0);
  if (!xs.length) return undefined;
  if (total <= 0) return xs[Math.floor(rng() * xs.length)];
  let r = rng() * total;
  for (let i = 0; i < xs.length; i++) {
    r -= ws[i];
    if (r <= 0) return xs[i];
  }
  return xs[xs.length - 1];
}

/* ------------------------------------------------------------------ timing */

/** Fuse for the n-th card of a run (0-based): 7 s at the start, easing towards 3.5 s. */
export function fuseMs(n: number): number {
  return Math.round(3500 + 3500 * Math.exp(-n / 25));
}

/** Extra reading time on the first card after new conditions appear. */
export const FIRST_CARD_GRACE_MS = 900;

/* ------------------------------------------------------------------ scoring */

const DEPTH_BASE = [60, 100, 160, 250];
/** Rarity is the big lever: an obscure specimen sorted right is worth several common ones. */
export const TIER_MULT: Record<Tier, number> = { common: 1, uncommon: 1.5, rare: 2.5, exotic: 4, anomaly: 6 };

/** One-off bonus the first time a specimen is ever sorted correctly (it joins the Lab Collection). */
export const DISCOVERY_BONUS: Record<Tier, number> = { common: 20, uncommon: 40, rare: 120, exotic: 250, anomaly: 500 };

/** Combo multiplier for a run of `streak` correct cards in a row (this one included). */
export function comboMult(streak: number): number {
  return Math.min(MAX_COMBO, 1 + Math.floor(Math.max(0, streak) / COMBO_STEP));
}

/**
 * Points for one correct card. Overlaps are worth more than single circles, NONE the least;
 * estimated-rare items and fast answers add a little; the combo multiplies everything.
 * `timeLeft` is the unused share of the fuse, 0..1.
 */
export function cardPoints(answer: Answer, tier: Tier, streak: number, timeLeft: number): number {
  const depth = answer === 'OUT' ? 0 : answer.length;
  const speed = 1 + 0.5 * Math.max(0, Math.min(1, timeLeft));
  const base = Math.round((DEPTH_BASE[depth] * TIER_MULT[tier] * speed) / 5) * 5;
  return base * comboMult(streak);
}

/* ------------------------------------------------------------------ run state */

export interface RunState {
  score: number;
  lives: number;
  streak: number;
  bestStreak: number;
  bestMult: number;
  /** Fully correct answers. */
  sorted: number;
  /** Partly right answers (shared a circle with the truth). */
  partials: number;
  /** Wrong answers and burnt fuses. */
  wrongs: number;
  dealt: number;
  /** No miss so far in the current set. */
  clean: boolean;
}

export function newRun(): RunState {
  return { score: 0, lives: MAX_LIVES, streak: 0, bestStreak: 0, bestMult: 1, sorted: 0, partials: 0, wrongs: 0, dealt: 0, clean: true };
}

/**
 * How much of a guess overlaps the truth, by circles: shared circles / circles in either (0..1).
 * A+B when the truth is A gives 1/2; A when the truth is A+B+C gives 1/3. NONE never overlaps.
 */
export function overlapShare(given: Answer, truth: Answer): number {
  if (given === truth) return 1;
  if (given === 'OUT' || truth === 'OUT') return 0;
  const a = new Set(given.split(''));
  const b = new Set(truth.split(''));
  const shared = [...a].filter((x) => b.has(x)).length;
  return shared / new Set([...a, ...b]).size;
}

export interface AnswerOutcome {
  run: RunState;
  correct: boolean;
  /** Partly right: the guess shares a circle with the truth. Pays a share, keeps hearts, ends the combo. */
  partial: boolean;
  /** Overlap share of the guess (1 for correct, 0 for a miss). */
  share: number;
  points: number;
  /** The combo multiplier went up with this card. */
  levelUp: boolean;
}

/** Apply one answer (`given` null = the fuse ran out). */
export function applyAnswer(run: RunState, card: Card, given: Answer | null, timeLeft: number): AnswerOutcome {
  const dealt = run.dealt + 1;
  if (given !== card.answer) {
    const share = given === null ? 0 : overlapShare(given, card.answer);
    if (share > 0) {
      const points = Math.max(5, Math.round((cardPoints(card.answer, card.entity.tier, 0, timeLeft) * share) / 5) * 5);
      return { run: { ...run, dealt, score: run.score + points, partials: run.partials + 1, streak: 0, clean: false }, correct: false, partial: true, share, points, levelUp: false };
    }
    return { run: { ...run, dealt, lives: run.lives - 1, wrongs: run.wrongs + 1, streak: 0, clean: false }, correct: false, partial: false, share: 0, points: 0, levelUp: false };
  }
  const streak = run.streak + 1;
  const points = cardPoints(card.answer, card.entity.tier, streak, timeLeft);
  const mult = comboMult(streak);
  return {
    run: {
      ...run,
      dealt,
      streak,
      score: run.score + points,
      sorted: run.sorted + 1,
      bestStreak: Math.max(run.bestStreak, streak),
      bestMult: Math.max(run.bestMult, mult),
    },
    correct: true,
    partial: false,
    share: 1,
    points,
    levelUp: mult > comboMult(streak - 1),
  };
}

export interface RunSummary {
  score: number;
  correct: number;
  partial: number;
  wrong: number;
  bestStreak: number;
}

/** What the game-over card reports. */
export function summarize(run: RunState): RunSummary {
  return { score: run.score, correct: run.sorted, partial: run.partials, wrong: run.wrongs, bestStreak: run.bestStreak };
}

/** End of a set: a clean set restores a heart and pays a bonus. */
export function finishSet(run: RunState): { run: RunState; perfect: boolean } {
  const perfect = run.clean;
  return {
    run: { ...run, clean: true, lives: perfect ? Math.min(MAX_LIVES, run.lives + 1) : run.lives, score: run.score + (perfect ? PERFECT_BONUS : 0) },
    perfect,
  };
}

/* ------------------------------------------------------------------ dealing */

/** Familiarity weight: steeply favours well-known items early (d = 0), almost flat late (d = 1). */
export function familiarity(pct: number, d: number): number {
  const gamma = 0.6 + 4 * (1 - Math.max(0, Math.min(1, d)));
  return Math.pow((pct + 4) / 104, gamma);
}

const DEPTH_WEIGHT = [0, 1, 1.7, 2.4];

/**
 * Deal one set of cards for a challenge: ~60% inside a circle (overlaps weighted up, regions varied),
 * ~40% outside, no VOID items, no repeats. `d` (0..1) is how far into the run we are.
 */
export function dealSet(pack: ContentPack, view: ChallengeView, rng: Rng, d: number, size = SET_SIZE, seen?: Set<string>): Card[] {
  // Prefer specimens not dealt earlier in the run; fall back to repeats only if the set cannot fill.
  if (seen?.size) {
    const fresh = dealFrom(pack, view, rng, d, size, new Set(seen));
    if (fresh.length >= size) return fresh;
  }
  return dealFrom(pack, view, rng, d, size, new Set());
}

function dealFrom(pack: ContentPack, view: ChallengeView, rng: Rng, d: number, size: number, used: Set<string>): Card[] {
  const byId = new Map(pack.entities.map((e) => [e.id, e]));
  const outside = pack.entities.filter((e) => view.place(e.id).kind === 'outside');
  const regions = view.scoringRegions;
  const nIn = Math.round(size * INSIDE_SHARE);
  const cards: Card[] = [];
  const regionUses: Partial<Record<Region, number>> = {};

  for (let i = 0; i < nIn; i++) {
    const open = regions.filter((r) => view.regions[r].some((id) => !used.has(id)));
    const region = weightedPick(open, (r) => DEPTH_WEIGHT[r.length] / (1 + 1.5 * (regionUses[r] ?? 0)), rng);
    if (!region) break;
    const pool = view.regions[region].filter((id) => !used.has(id)).map((id) => byId.get(id)!);
    const e = weightedPick(pool, (x) => familiarity(x.pct, d), rng)!;
    used.add(e.id);
    regionUses[region] = (regionUses[region] ?? 0) + 1;
    cards.push({ entity: e, answer: region });
  }
  while (cards.length < size) {
    const pool = outside.filter((e) => !used.has(e.id));
    const e = weightedPick(pool, (x) => familiarity(x.pct, d), rng);
    if (!e) break;
    used.add(e.id);
    cards.push({ entity: e, answer: 'OUT' });
  }
  // shuffle, but never open a set with NONE, and avoid three NONE cards in a row
  let deck = shuffle(cards, rng);
  for (let tries = 0; tries < 20; tries++) {
    const bad = deck[0]?.answer === 'OUT' || deck.some((c, i) => i >= 2 && c.answer === 'OUT' && deck[i - 1].answer === 'OUT' && deck[i - 2].answer === 'OUT');
    if (!bad) break;
    deck = shuffle(cards, rng);
  }
  return deck;
}

/** A challenge is playable in Sort Rush if it has enough inside and outside items to fill a set. */
export function sortable(pack: ContentPack, view: ChallengeView): boolean {
  const inside = REGIONS.reduce((n, r) => n + view.regions[r].length, 0);
  const outside = pack.entities.filter((e) => view.place(e.id).kind === 'outside').length;
  return inside >= SET_SIZE && outside >= SET_SIZE && view.scoringRegions.length >= 4;
}

/**
 * Every experiment Sort Rush may use: validated core experiments of every pool, minus Western and dry
 * clues. Unlike the typed mode it needs no minimum rotation size (one set per experiment), so Food and
 * Objects join Geography and Animals.
 */
export function rushChallenges(packs: ContentPack[]): ChallengeRef[] {
  return packs.flatMap((pack) => playChallenges(pack).filter((c) => sortable(pack, new ChallengeView(pack, c))).map((challenge) => ({ pack, challenge })));
}

/**
 * Next experiment for the run: unused, a different pool from the last one when possible,
 * easy ones for the first two sets.
 */
export function nextChallenge(refs: ChallengeRef[], rng: Rng, used: Set<string>, lastPool: string | null, setIndex: number): ChallengeRef | undefined {
  const fresh = refs.filter((r) => !used.has(r.challenge.id));
  const all = fresh.length ? fresh : refs;
  const tiers = [all.filter((r) => r.pack.packId !== lastPool), all];
  for (const pool of tiers) {
    const easy = setIndex < 2 ? pool.filter((r) => r.challenge.difficulty === 'easy') : pool;
    const pick = easy.length ? easy : pool;
    if (pick.length) return pick[Math.floor(rng() * pick.length)];
  }
  return undefined;
}

/** "A + C" for a region, "none" for outside. */
export function answerText(a: Answer): string {
  return a === 'OUT' ? 'none' : a.split('').join(' + ');
}

/* ------------------------------------------------------------------ chaining */

/**
 * The same experiment with its circles reordered: `order[newPos] = oldPos`. Cells, counts and
 * certified-empty regions are remapped so the board stays exactly as validated, just rotated.
 */
export function permuteChallenge(ch: Challenge, order: [number, number, number]): Challenge {
  const remap = (m: number) => order.reduce((acc, oldPos, newPos) => acc | (((m >> oldPos) & 1) << newPos), 0);
  const region = (r: Region) => MASK_TO_REGION[remap(REGION_TO_MASK[r])];
  const counts = {} as Record<Region, number>;
  for (const r of REGIONS) counts[region(r)] = ch.regionCounts[r];
  return {
    ...ch,
    reagents: order.map((i) => ch.reagents[i]) as Challenge['reagents'],
    cells: ch.cells.replace(/[0-7]/g, (c) => String(remap(Number(c)))),
    certifiedEmpty: ch.certifiedEmpty.map(region),
    regionCounts: counts,
  };
}

/** Longest run of linked sets in one pool before the lab moves to another pool. */
export const CHAIN_MAX = 3;

export interface ChainPick {
  ref: ChallengeRef;
  /** Per circle: true if its condition is new this set, false if carried over from the last set. */
  fresh: [boolean, boolean, boolean];
}

/**
 * Next experiment, linked to the last one when possible: an unused experiment of the same pool that
 * shares a condition, rotated so the shared condition stays on its circle (less to read, and the
 * player sees the board "mutate"). After CHAIN_MAX linked sets, or when nothing links, a fresh pick.
 */
export function nextLinked(refs: ChallengeRef[], rng: Rng, used: Set<string>, last: ChallengeRef | null, chain: number, setIndex: number): ChainPick | undefined {
  if (last && chain < CHAIN_MAX) {
    const lastIds = last.challenge.reagents.map((r) => r.id);
    const linked = refs.filter((r) => r.pack === last.pack && !used.has(r.challenge.id) && r.challenge.reagents.some((x) => lastIds.includes(x.id)));
    if (linked.length) {
      const pick = linked[Math.floor(rng() * linked.length)];
      const ids = pick.challenge.reagents.map((r) => r.id);
      const order: (number | null)[] = [null, null, null];
      ids.forEach((id, oldPos) => {
        const at = lastIds.indexOf(id);
        if (at >= 0) order[at] = oldPos;
      });
      const rest = [0, 1, 2].filter((i) => !order.includes(i));
      for (let p = 0; p < 3; p++) if (order[p] === null) order[p] = rest.shift()!;
      const o = order as [number, number, number];
      return {
        ref: { pack: pick.pack, challenge: permuteChallenge(pick.challenge, o) },
        fresh: o.map((oldPos) => !lastIds.includes(ids[oldPos])) as [boolean, boolean, boolean],
      };
    }
  }
  const ref = nextChallenge(refs, rng, used, last?.pack.packId ?? null, setIndex);
  return ref && { ref, fresh: [true, true, true] };
}

import { nounPluralOf, playChallenges } from './pack';
import type { Resolver } from './resolver';
import { rng } from './session';
import { TIERS, type ContentPack, type Entity, type Reagent, type Tier } from './types';

/**
 * Quickfire: seven quick prompts ("Name foods: Often green + Originally from Asia"), thirty seconds
 * each, type as many answers as you can; rarer answers score more.
 *
 * Every prompt is one or two conditions of an existing validated experiment, so its answers come
 * straight from the experiment's cells (no new facts). Experiments with Western-leaning clues are
 * left out (see playChallenges), and a prompt is only used when it has a fair spread: enough answers
 * that most players know, and enough rare ones to hunt for.
 */

export const PROMPTS_PER_GAME = 7;
export const PROMPT_SECONDS = 30;
export const DECOY_PENALTY_SECONDS = 3;

/** Points per answer by estimated rarity. */
export const TIER_POINTS: Record<Tier, number> = { common: 10, uncommon: 20, rare: 40, exotic: 70, anomaly: 100 };
const RARE_PLUS: Tier[] = ['rare', 'exotic', 'anomaly'];

/** Fair-prompt limits. */
export const PROMPT_LIMITS = { minAnswers: 6, maxAnswers: 45, minEasy: 2, minRare: 3 };

export interface Prompt {
  /** Stable id: pool plus the sorted condition ids. */
  id: string;
  pack: ContentPack;
  reagents: Reagent[];
  /** Entities that meet every condition, rarest last. */
  answers: Entity[];
  /** Entities whose facts are uncertain for the experiment this prompt came from: typing them is free. */
  unsure: Set<string>;
}

const COMBOS = [[0], [1], [2], [0, 1], [0, 2], [1, 2]];

/** Every fair prompt a pack offers. */
export function promptsFor(pack: ContentPack): Prompt[] {
  const seen = new Set<string>();
  const out: Prompt[] = [];
  for (const ch of playChallenges(pack)) {
    for (const combo of COMBOS) {
      const reagents = combo.map((i) => ch.reagents[i]);
      const id = `${pack.packId}:${reagents.map((r) => r.id).sort().join('+')}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const mask = combo.reduce((m, i) => m | (1 << i), 0);
      const answers: Entity[] = [];
      const unsure = new Set<string>();
      pack.entities.forEach((e, i) => {
        const cell = ch.cells[i];
        if (cell === 'v') unsure.add(e.id);
        else if ((Number(cell) & mask) === mask) answers.push(e);
      });
      const easy = answers.filter((e) => e.tier === 'common' || e.tier === 'uncommon').length;
      const rare = answers.filter((e) => RARE_PLUS.includes(e.tier)).length;
      const L = PROMPT_LIMITS;
      if (answers.length < L.minAnswers || answers.length > L.maxAnswers || easy < L.minEasy || rare < L.minRare) continue;
      answers.sort((a, b) => b.pct - a.pct);
      out.push({ id, pack, reagents, answers, unsure });
    }
  }
  return out;
}

/** How easy a prompt feels: answers most players know. */
function ease(p: Prompt): number {
  return p.answers.filter((e) => e.tier === 'common' || e.tier === 'uncommon').length;
}

/**
 * Seven prompts for one game: pools in turn (so every game mixes them), no condition repeated,
 * two-condition prompts preferred (they make better puzzles), ordered from easier to harder.
 * Prompts in `recent` are avoided while alternatives exist.
 */
export function pickPrompts(packs: ContentPack[], seed: number, recent: string[] = [], count = PROMPTS_PER_GAME): Prompt[] {
  const rand = rng(seed);
  const byPool = packs.map((p) => promptsFor(p)).filter((ps) => ps.length > 0);
  if (!byPool.length) return [];
  const recentSet = new Set(recent);
  const shuffled = byPool.map((ps) =>
    ps
      .map((p) => ({ p, k: rand() + (p.reagents.length === 2 ? 0 : 0.35) + (recentSet.has(p.id) ? 1 : 0) }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.p),
  );
  // pool order for this game, then round-robin
  const order = shuffled.map((_, i) => i).sort(() => rand() - 0.5);
  const chosen: Prompt[] = [];
  const usedClues = new Set<string>();
  const cursor = order.map(() => 0);
  for (let round = 0; chosen.length < count && round < count * 4; round++) {
    const slot = order[round % order.length];
    const list = shuffled[slot];
    while (cursor[slot] < list.length) {
      const p = list[cursor[slot]++];
      const clues = p.reagents.map((r) => `${p.pack.packId}:${r.id}`);
      if (clues.some((c) => usedClues.has(c))) continue;
      clues.forEach((c) => usedClues.add(c));
      chosen.push(p);
      break;
    }
  }
  return chosen.sort((a, b) => ease(b) - ease(a));
}

/** A number from the date, so everyone gets the same daily game. */
export function daySeed(day: string): number {
  let h = 2166136261;
  for (const ch of `quickfire:${day}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export type QuickOutcome = 'hit' | 'duplicate' | 'miss' | 'unsure' | 'decoy' | 'unknown';

export interface QuickResult {
  outcome: QuickOutcome;
  input: string;
  entity?: Entity;
  points: number;
  /** Set for a decoy: the thing it really is ("a US state"). */
  what?: string;
  label?: string;
}

/** One prompt being played: resolves typed answers against the prompt's answer set. */
export class PromptRound {
  readonly prompt: Prompt;
  readonly found: { entity: Entity; points: number }[] = [];
  readonly misses: string[] = [];
  decoys = 0;
  private resolver: Resolver;
  private answerIds: Set<string>;

  constructor(prompt: Prompt, resolver: Resolver) {
    this.prompt = prompt;
    this.resolver = resolver;
    this.answerIds = new Set(prompt.answers.map((e) => e.id));
  }

  get points(): number {
    return this.found.reduce((s, f) => s + f.points, 0);
  }

  submit(input: string): QuickResult {
    const res = this.resolver.resolve(input);
    const byId = (id: string) => this.prompt.pack.entities.find((e) => e.id === id)!;
    let entity: Entity | undefined;
    if (res.kind === 'entity') entity = byId(res.id);
    else if (res.kind === 'ambiguous') {
      // a name shared by two answers counts for whichever fits the prompt
      const fit = res.ids.find((id) => this.answerIds.has(id) && !this.found.some((f) => f.entity.id === id));
      entity = byId(fit ?? res.ids[0]);
    } else if (res.kind === 'decoy') {
      this.decoys += 1;
      return { outcome: 'decoy', input, points: 0, what: res.what, label: res.label };
    } else if (res.kind === 'policy') {
      return { outcome: 'unknown', input, points: 0, label: res.label };
    } else {
      return { outcome: 'unknown', input, points: 0 };
    }
    if (this.found.some((f) => f.entity.id === entity!.id)) return { outcome: 'duplicate', input, entity, points: 0 };
    if (this.answerIds.has(entity.id)) {
      const points = TIER_POINTS[entity.tier];
      this.found.push({ entity, points });
      return { outcome: 'hit', input, entity, points };
    }
    if (this.prompt.unsure.has(entity.id)) return { outcome: 'unsure', input, entity, points: 0 };
    this.misses.push(entity.name);
    return { outcome: 'miss', input, entity, points: 0 };
  }

  /** The rarest answers the player did not give (the reveal at the end). */
  missedRarest(n = 3): Entity[] {
    const got = new Set(this.found.map((f) => f.entity.id));
    return [...this.prompt.answers].filter((e) => !got.has(e.id)).sort((a, b) => a.pct - b.pct).slice(0, n);
  }
}

export interface PromptSummary {
  promptId: string;
  pack: ContentPack;
  reagents: Reagent[];
  found: { entity: Entity; points: number }[];
  missedRarest: Entity[];
  total: number;
  points: number;
}

export function summarize(r: PromptRound): PromptSummary {
  return {
    promptId: r.prompt.id,
    pack: r.prompt.pack,
    reagents: r.prompt.reagents,
    found: [...r.found],
    missedRarest: r.missedRarest(),
    total: r.prompt.answers.length,
    points: r.points,
  };
}

/** Prompt heading: "Name foods" / "Name countries". */
export function promptHeading(p: { pack: ContentPack }): string {
  return `Name ${nounPluralOf(p.pack)}`;
}

/** Best tier found in a prompt, for the share line. */
export function bestTier(s: PromptSummary): Tier | null {
  let best = -1;
  for (const f of s.found) best = Math.max(best, TIERS.indexOf(f.entity.tier));
  return best < 0 ? null : TIERS[best];
}

const SHARE_ICON: Record<Tier | 'none', string> = { none: '⬛', common: '🟩', uncommon: '🟦', rare: '🟪', exotic: '🟧', anomaly: '🟨' };

/** Spoiler-free result: one square per prompt for the rarest tier found. */
export function quickShareText(summaries: PromptSummary[], day: string | null): string {
  const total = summaries.reduce((s, x) => s + x.points, 0);
  const row = summaries.map((s) => SHARE_ICON[bestTier(s) ?? 'none']).join('');
  const found = summaries.reduce((s, x) => s + x.found.length, 0);
  return `Rarity Labs Quickfire${day ? ` ${day}` : ''}\n${row}\n${total} points · ${found} answers`;
}

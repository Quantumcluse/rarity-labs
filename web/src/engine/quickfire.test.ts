import { describe, expect, it } from 'vitest';
import { FAR_CLUES, PACKS } from './pack';
import { Resolver } from './resolver';
import { PROMPT_LIMITS, PROMPTS_PER_GAME, PromptRound, TIER_POINTS, daySeed, pickPrompts, promptsFor, quickShareText, summarize } from './quickfire';

describe('Quickfire prompts', () => {
  it('every pool offers plenty of fair prompts, none with Western-leaning clues', () => {
    for (const pack of PACKS) {
      const ps = promptsFor(pack);
      expect(ps.length, pack.packId).toBeGreaterThanOrEqual(40);
      const far = new Set(FAR_CLUES[pack.packId] ?? []);
      for (const p of ps) {
        expect(p.answers.length).toBeGreaterThanOrEqual(PROMPT_LIMITS.minAnswers);
        expect(p.answers.length).toBeLessThanOrEqual(PROMPT_LIMITS.maxAnswers);
        expect(p.reagents.some((r) => far.has(r.id))).toBe(false);
      }
    }
  });

  it('answers meet every condition of the prompt (checked against the facts for curated pools)', () => {
    for (const pack of PACKS.filter((p) => p.packId !== 'countries')) {
      for (const p of promptsFor(pack)) {
        for (const e of p.answers) for (const r of p.reagents) expect(e.facts[r.id], `${p.id} ${e.id}`).toBe(true);
      }
    }
  });

  it('a game has seven prompts from every pool, with no condition repeated, and the daily game is the same for everyone', () => {
    const game = pickPrompts(PACKS, 42);
    expect(game).toHaveLength(PROMPTS_PER_GAME);
    expect(new Set(game.map((p) => p.pack.packId)).size).toBe(PACKS.length);
    const clues = game.flatMap((p) => p.reagents.map((r) => `${p.pack.packId}:${r.id}`));
    expect(new Set(clues).size).toBe(clues.length);
    const a = pickPrompts(PACKS, daySeed('2026-12-13')).map((p) => p.id);
    const b = pickPrompts(PACKS, daySeed('2026-12-13')).map((p) => p.id);
    expect(a).toEqual(b);
    expect(pickPrompts(PACKS, daySeed('2026-12-14')).map((p) => p.id)).not.toEqual(a);
  });

  it('scores hits by rarity, ignores repeats, and counts names that fit nothing as misses', () => {
    const food = PACKS.find((p) => p.packId === 'food')!;
    const prompt = promptsFor(food)[0];
    const round = new PromptRound(prompt, new Resolver(food));
    const hit = prompt.answers[0];
    const r1 = round.submit(hit.name);
    expect(r1.outcome).toBe('hit');
    expect(r1.points).toBe(TIER_POINTS[hit.tier]);
    expect(round.submit(hit.name).outcome).toBe('duplicate');
    const outsider = food.entities.find((e) => !prompt.answers.includes(e) && !prompt.unsure.has(e.id))!;
    expect(round.submit(outsider.name).outcome).toBe('miss');
    expect(round.submit('qwertyuiop').outcome).toBe('unknown');
    expect(round.points).toBe(TIER_POINTS[hit.tier]);
    const s = summarize(round);
    expect(s.missedRarest.length).toBeGreaterThan(0);
    expect(s.missedRarest.some((e) => e.id === hit.id)).toBe(false);
    expect(quickShareText([s], '2026-12-13')).toMatch(/^Rarity Labs Quickfire 2026-12-13\n.\S*\n\d+ points/u);
  });

  it('accepts Pakistani names in prompts where they fit', () => {
    const food = PACKS.find((p) => p.packId === 'food')!;
    const prompt = promptsFor(food).find((p) => p.answers.some((e) => e.id === 'potato'));
    expect(prompt).toBeTruthy();
    const round = new PromptRound(prompt!, new Resolver(food));
    expect(round.submit('aloo').outcome).toBe('hit');
  });
});

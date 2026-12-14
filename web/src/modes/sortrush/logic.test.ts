import { describe, expect, it } from 'vitest';
import { ChallengeView } from '../../engine/challenge';
import { PACKS } from '../../engine/pack';
import { REGIONS } from '../../engine/types';
import { applyAnswer, cardPoints, dealSet, makeRng, newRun, nextLinked, overlapShare, permuteChallenge, rushChallenges, summarize, type Card } from './logic';

describe('sort rush', () => {
  const refs = rushChallenges(PACKS);

  it('has experiments from several pools', () => {
    expect(new Set(refs.map((r) => r.pack.packId)).size).toBeGreaterThanOrEqual(3);
  });

  it('permuting circles keeps every specimen in the matching region', () => {
    const { pack, challenge } = refs[0];
    const a = new ChallengeView(pack, challenge);
    const order: [number, number, number] = [2, 0, 1];
    const b = new ChallengeView(pack, permuteChallenge(challenge, order));
    for (const e of pack.entities) {
      const pa = a.passes(e.id);
      const pb = b.passes(e.id);
      expect(pb).toEqual(pa && order.map((o) => pa[o]));
    }
    const total = (v: ChallengeView) => REGIONS.reduce((n, r) => n + v.regions[r].length, 0);
    expect(total(b)).toBe(total(a));
  });

  it('linked sets keep the shared condition on its circle', () => {
    const rng = makeRng(7);
    const first = nextLinked(refs, rng, new Set(), null, 0, 0)!;
    const next = nextLinked(refs, rng, new Set([first.ref.challenge.id]), first.ref, 1, 1)!;
    expect(next.fresh.includes(false)).toBe(true);
    next.fresh.forEach((isNew, i) => {
      if (!isNew) expect(next.ref.challenge.reagents[i].id).toBe(first.ref.challenge.reagents[i].id);
    });
  });

  it('rarer specimens pay more', () => {
    expect(cardPoints('AB', 'rare', 1, 0)).toBeGreaterThan(2 * cardPoints('AB', 'common', 1, 0));
    expect(cardPoints('ABC', 'common', 1, 0)).toBeGreaterThan(cardPoints('A', 'common', 1, 0));
  });

  it('rare specimens show up once a run warms up', () => {
    const rng = makeRng(3);
    let rare = 0;
    let n = 0;
    for (const ref of refs.slice(0, 40)) {
      const deck = dealSet(ref.pack, new ChallengeView(ref.pack, ref.challenge), rng, 0.6);
      // no NONE button, so every card belongs inside a circle
      expect(deck.some((c) => c.answer === 'OUT')).toBe(false);
      n += deck.length;
      rare += deck.filter((c) => ['rare', 'exotic', 'anomaly'].includes(c.entity.tier)).length;
    }
    console.log(`rare share at d=0.6: ${((rare / n) * 100).toFixed(1)}%`);
    expect(n).toBe(40 * 10);
    expect(rare).toBeGreaterThan(0);
  });

  it('scores overlap: half for one of two circles, a third for one of three, nothing for NONE', () => {
    expect(overlapShare('AB', 'AB')).toBe(1);
    expect(overlapShare('A', 'AB')).toBe(0.5);
    expect(overlapShare('A', 'ABC')).toBeCloseTo(1 / 3);
    expect(overlapShare('AC', 'AB')).toBeCloseTo(1 / 3);
    expect(overlapShare('A', 'B')).toBe(0);
    expect(overlapShare('OUT', 'A')).toBe(0);
  });

  it('a partly right answer pays a share, keeps hearts and ends the combo; a wrong one costs a heart', () => {
    const card = { entity: refs[0].pack.entities[0], answer: 'AB' } as Card;
    const run = { ...newRun(), streak: 5 };
    const full = applyAnswer(run, card, 'AB', 0);
    const part = applyAnswer(run, card, 'A', 0);
    const miss = applyAnswer(run, card, 'C', 0);
    expect(part.partial).toBe(true);
    expect(part.points).toBeGreaterThan(0);
    expect(part.points).toBeLessThan(full.points);
    expect(part.run.lives).toBe(run.lives);
    expect(part.run.streak).toBe(0);
    expect(miss.points).toBe(0);
    expect(miss.run.lives).toBe(run.lives - 1);
    expect(applyAnswer(run, card, null, 0).run.lives).toBe(run.lives - 1);
  });

  it('full credit is the card points; zero credit for a miss or a burnt fuse', () => {
    const card = { entity: refs[0].pack.entities[0], answer: 'ABC' } as Card;
    const full = applyAnswer(newRun(), card, 'ABC', 0.5);
    expect(full.correct).toBe(true);
    expect(full.points).toBe(cardPoints('ABC', card.entity.tier, 1, 0.5));
    const none = applyAnswer(newRun(), card, 'OUT', 0.5);
    expect(none.points).toBe(0);
    expect(none.partial).toBe(false);
    // two of the three conditions: partial, never the full amount
    const two = applyAnswer(newRun(), card, 'AB', 0.5);
    expect(two.partial).toBe(true);
    expect(two.points).toBeLessThan(full.points);
    expect(two.share).toBeCloseTo(2 / 3);
  });

  it('keeps a running total and a summary of correct, partial and wrong answers', () => {
    const e = refs[0].pack.entities[0];
    let run = newRun();
    let expected = 0;
    const plays: [Card['answer'], Card['answer'] | null][] = [
      ['AB', 'AB'],
      ['AB', 'A'],
      ['A', 'C'],
      ['OUT', 'OUT'],
      ['BC', null],
    ];
    for (const [truth, given] of plays) {
      const out = applyAnswer(run, { entity: e, answer: truth }, given, 0);
      expected += out.points;
      run = out.run;
      expect(run.score).toBe(expected);
    }
    expect(summarize(run)).toEqual({ score: expected, correct: 2, partial: 1, wrong: 2, bestStreak: 1 });
    expect(run.lives).toBe(1);
  });
});

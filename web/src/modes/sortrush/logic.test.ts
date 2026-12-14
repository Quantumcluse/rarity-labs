import { describe, expect, it } from 'vitest';
import { ChallengeView } from '../../engine/challenge';
import { PACKS } from '../../engine/pack';
import { REGIONS } from '../../engine/types';
import { cardPoints, dealSet, makeRng, nextLinked, permuteChallenge, rushChallenges } from './logic';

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
      n += deck.length;
      rare += deck.filter((c) => ['rare', 'exotic', 'anomaly'].includes(c.entity.tier)).length;
    }
    console.log(`rare share at d=0.6: ${((rare / n) * 100).toFixed(1)}%`);
    expect(rare).toBeGreaterThan(0);
  });
});

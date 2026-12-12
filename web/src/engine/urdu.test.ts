import { describe, expect, it } from 'vitest';
import { PACKS } from './pack';
import { Resolver } from './resolver';

describe('Pakistani names are accepted answers', () => {
  it('resolves Roman Urdu food, animal and object names exactly', () => {
    const want: Record<string, Record<string, string>> = {
      food: { aloo: 'potato', bhindi: 'okra', baingan: 'aubergine', palak: 'spinach', amrood: 'guava', 'shimla mirch': 'bell pepper', haldi: 'turmeric' },
      animals: { sher: 'lion', hathi: 'elephant', mor: 'peacock', bhains: 'water buffalo' },
      objects: { almirah: 'wardrobe', chappal: 'slippers', belan: 'rolling pin', pankha: 'fan' },
    };
    for (const [pid, cases] of Object.entries(want)) {
      const pack = PACKS.find((p) => p.packId === pid)!;
      const r = new Resolver(pack);
      for (const [input, id] of Object.entries(cases)) {
        const res = r.resolve(input);
        expect(res, input).toEqual({ kind: 'entity', id, stage: 'exact' });
      }
    }
  });

  it('asks which one is meant when a name covers two answers (nimbu: lemon or lime)', () => {
    const food = new Resolver(PACKS.find((p) => p.packId === 'food')!);
    expect(food.resolve('nimbu')).toEqual({ kind: 'ambiguous', ids: ['lemon', 'lime'] });
  });
});

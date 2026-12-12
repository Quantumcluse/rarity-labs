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

describe('Pakistani answers added in M15', () => {
  it('includes Pakistani staples as their own answers', () => {
    const want: Record<string, Record<string, string>> = {
      food: { lauki: 'bottle gourd', tinda: 'tinda', jamun: 'jamun', falsa: 'falsa', chiku: 'sapodilla', sharifa: 'sugar apple', ajwain: 'ajwain', kalonji: 'nigella', bajra: 'pearl millet', saag: 'mustard greens' },
      animals: { markhor: 'markhor', chakor: 'chukar', myna: 'myna', 'hud hud': 'hoopoe', bhulan: 'indus river dolphin', mahseer: 'mahseer', rohu: 'rohu', palla: 'hilsa' },
      objects: { 'cricket bat': 'cricket bat', 'pressure cooker': 'pressure cooker', tawa: 'tawa', karahi: 'karahi', charpai: 'charpai', janamaz: 'prayer mat', 'shalwar kameez': 'shalwar kameez', ludo: 'ludo', carrom: 'carrom', 'air cooler': 'air cooler' },
    };
    for (const [pid, cases] of Object.entries(want)) {
      const r = new Resolver(PACKS.find((p) => p.packId === pid)!);
      for (const [input, id] of Object.entries(cases)) expect(r.resolve(input), input).toEqual({ kind: 'entity', id, stage: 'exact' });
    }
  });

  it('asks which bat is meant: cricket or baseball', () => {
    const objects = new Resolver(PACKS.find((p) => p.packId === 'objects')!);
    expect(objects.resolve('bat')).toEqual({ kind: 'ambiguous', ids: ['baseball bat', 'cricket bat'] });
  });
});

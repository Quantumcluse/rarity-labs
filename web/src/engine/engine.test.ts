import { describe, expect, it } from 'vitest';
import distanceCases from '@content/fixtures/distance_cases.json';
import exampleRounds from '@content/fixtures/example_rounds.json';
import normalizeCases from '@content/fixtures/normalize_cases.json';
import resolverCases from '@content/fixtures/resolver_cases.json';
import scoringCases from '@content/fixtures/scoring_cases.json';
import { ChallengeView, factText } from './challenge';
import { damerauLevenshtein, fuzzyBudget, normalize } from './normalize';
import { ACTIVE_MIN, PACK, PACKS, activePacks, findChallenge, playChallenges, FAR_CLUES, DRY_CLUES, validatePack, validatePacks } from './pack';
import poolResolverCases from '@content/fixtures/pool_resolver_cases.json';
import { Resolver } from './resolver';
import { RoundEngine } from './round';
import { scoreRound, type ScoreEvent } from './scoring';
import { pickMixedSession, pickSession } from './session';
import { REGIONS, type Region, type ScoringConfig } from './types';

const resolver = new Resolver(PACK);

describe('golden fixtures shared with the Python pipeline', () => {
  it('normalises exactly like Python', () => {
    for (const c of normalizeCases) expect(normalize(c.input), JSON.stringify(c.input)).toBe(c.expected);
  });

  it('computes the same Damerau-Levenshtein distances', () => {
    for (const c of distanceCases) expect(damerauLevenshtein(c.a, c.b), `${c.a}/${c.b}`).toBe(c.d);
    expect([3, 4, 5, 6, 9, 10].map(fuzzyBudget)).toEqual([0, 1, 1, 2, 2, 3]);
  });

  it('scores every golden case identically', () => {
    const cfg = scoringCases.scoring as unknown as ScoringConfig;
    for (const c of scoringCases.cases) {
      const got = scoreRound(c.events as ScoreEvent[], c.scoringRegions as Region[], cfg);
      expect(got, c.name).toEqual(c.expected);
    }
  });

  it('resolves every curated case', () => {
    for (const c of resolverCases) {
      const r = resolver.resolve(c.input);
      expect(r.kind, c.input).toBe(c.kind);
      if (r.kind === 'entity') expect(r.id, c.input).toBe((c as { id: string }).id);
      if (r.kind === 'ambiguous') expect(r.ids, c.input).toEqual((c as { ids: string[] }).ids);
      if (r.kind === 'decoy' || r.kind === 'policy') expect(r.label, c.input).toBe((c as { label: string }).label);
      if (c.stage === 'phonetic' && r.kind === 'entity') expect(r.stage).toBe('phonetic');
    }
  });

  it('replays the Python example rounds on real challenges with identical outcomes and score', () => {
    const map: Record<string, string> = {
      placed: 'PLACED', outside: 'OUTSIDE', void: 'VOID', decoy: 'DECOY_VERIFIED',
      policy: 'EXCLUDED_BY_POLICY', unresolved: 'UNRESOLVED', duplicate: 'DUPLICATE',
    };
    for (const round of exampleRounds) {
      const eng = new RoundEngine(PACK, round.challenge, resolver);
      let penalty = 0;
      for (const step of round.inputs) {
        const res = eng.submit(step.input);
        expect(res.outcome, `${round.challenge} ${step.input}`).toBe(map[step.outcome]);
        if ('id' in step) expect(res.entity?.id).toBe(step.id);
        if ('region' in step) expect(res.region).toBe(step.region);
        penalty += res.penaltySeconds;
      }
      const claim = eng.claimNull(round.nullClaim.region as Region);
      expect(claim.verdict).toBe(round.nullClaim.verdict);
      const summary = eng.finish();
      expect(summary.score).toEqual(round.expected);
      expect(penalty).toBe(round.expected.time_penalty_seconds);
    }
  });
});

describe('content pack', () => {
  it('is valid and decodes to the published region counts', () => {
    expect(validatePack(PACK)).toEqual([]);
    for (const ch of PACK.challenges) {
      const v = new ChallengeView(PACK, ch);
      for (const r of REGIONS) expect(v.regions[r].length, `${ch.id} ${r}`).toBe(ch.regionCounts[r]);
      for (const r of REGIONS) expect(v.regions[r].length === 0).toBe(ch.certifiedEmpty.includes(r));
    }
  });
});

describe('round rules', () => {
  const ch = PACK.challenges[0];
  const view = new ChallengeView(PACK, ch);
  const name = (id: string) => PACK.entities.find((e) => e.id === id)!.name;

  it('only verified decoys cost time; uncertain, unknown, policy and duplicates are free', () => {
    const eng = new RoundEngine(PACK, ch.id);
    const first = name(view.regions.A[0]);
    const results = [eng.submit('texas'), eng.submit('kosovo'), eng.submit('wakanda'), eng.submit(first), eng.submit(first), eng.submit('congo')];
    expect(results.map((r) => r.outcome)).toEqual(['DECOY_VERIFIED', 'EXCLUDED_BY_POLICY', 'UNRESOLVED', 'PLACED', 'DUPLICATE', 'AMBIGUOUS']);
    expect(results.map((r) => r.penaltySeconds)).toEqual([3, 0, 0, 0, 0, 0]);
  });

  it('VOID answers are free and explained', () => {
    const withVoid = PACK.challenges.find((c) => Object.keys(c.voids).length > 0)!;
    const eng = new RoundEngine(PACK, withVoid.id);
    const [iso, reason] = Object.entries(withVoid.voids)[0];
    const r = eng.submit(name(iso));
    expect(r.outcome).toBe('VOID');
    expect(r.penaltySeconds).toBe(0);
    expect(r.message).toContain(reason);
  });

  it('ambiguous input lets the player choose', () => {
    const eng = new RoundEngine(PACK, ch.id);
    const r = eng.submit('korea');
    expect(r.choices?.map((c) => c.id)).toEqual(['KOR', 'PRK']);
    const chosen = eng.choose('korea', 'KOR');
    expect(['PLACED', 'OUTSIDE', 'VOID']).toContain(chosen.outcome);
    // the remaining option resolves directly next time
    expect(eng.submit('korea').entity?.id).toBe('PRK');
  });

  it('applies diminishing returns in single and two-circle regions only', () => {
    const eng = new RoundEngine(PACK, ch.id);
    const single = view.regions.A.slice(0, 5).map((id) => eng.submit(name(id)));
    expect(single.map((r) => r.decayed)).toEqual([false, false, false, true, true]);
    const two = view.regions.AB.slice(0, 5).map((id) => eng.submit(name(id)));
    expect(two.map((r) => r.decayed)).toEqual([false, false, false, false, true].slice(0, two.length));
  });

  it('cooldown starts after six unresolved inputs and the cap stops submissions at 80', () => {
    const eng = new RoundEngine(PACK, ch.id);
    const cds = Array.from({ length: 8 }, (_, i) => eng.submit(`zzqx${i}`).cooldownMs);
    expect(cds).toEqual([0, 0, 0, 0, 0, 0, 400, 400]);
    for (let i = 0; i < 72; i++) eng.submit(`zzqx${i}`);
    expect(eng.submit('france').outcome).toBe('CAP_REACHED');
  });

  it('Null claims: confirmed only on certified regions, refuted on populated ones, one per round', () => {
    const nullCh = PACK.challenges.find((c) => c.certifiedEmpty.length > 0)!;
    const eng = new RoundEngine(PACK, nullCh.id);
    expect(eng.claimNull(nullCh.certifiedEmpty[0]).points).toBe(60);
    expect(() => eng.claimNull('A')).toThrow();
    const eng2 = new RoundEngine(PACK, nullCh.id);
    expect(eng2.claimNull('A')).toMatchObject({ verdict: 'refuted', points: -60 });
  });

  it('is deterministic', () => {
    const run = () => {
      const eng = new RoundEngine(PACK, ch.id);
      ['nepal', 'kenya', 'malawi', 'texas', 'chad'].forEach((t) => eng.submit(t));
      return eng.finish().score;
    };
    expect(run()).toEqual(run());
  });
});

describe('sessions', () => {
  it('picks five distinct experiments ordered easy to hard, deterministically', () => {
    const s = pickSession(PACK, 42);
    expect(s).toHaveLength(5);
    expect(new Set(s.map((c) => c.id)).size).toBe(5);
    const order = { easy: 0, medium: 1, hard: 2 };
    for (let i = 1; i < s.length; i++) expect(order[s[i].difficulty]).toBeGreaterThanOrEqual(order[s[i - 1].difficulty]);
    expect(pickSession(PACK, 42).map((c) => c.id)).toEqual(s.map((c) => c.id));
  });

  it('avoids recently played challenges where possible', () => {
    const first = pickSession(PACK, 7).map((c) => c.id);
    const second = pickSession(PACK, 7, first).map((c) => c.id);
    const overlap = second.filter((id) => first.includes(id)).length;
    expect(overlap).toBeLessThanOrEqual(1); // with 20 challenges a fresh session is normally possible; at most one repeat
    const reps = (ids: string[]) => { const r = ids.flatMap((id) => PACK.challenges.find((c) => c.id === id)!.reagents.map((x) => x.id)); return r.length - new Set(r).size; };
    expect(reps(first)).toBeLessThanOrEqual(2);
  });
});

describe('fact explanations', () => {
  it('explains every reagent of every shipped challenge for every country', () => {
    for (const ch of PACK.challenges)
      for (const r of ch.reagents)
        for (const e of PACK.entities) expect(factText(r, e), `${ch.id} ${r.id} ${e.id}`).not.toBe('');
  });

  it('keeps the approved pack 1.0 challenges and reaches 20', () => {
    expect(PACK.version).toBe('2.0.0');
    expect(PACK.challenges.length).toBeGreaterThanOrEqual(20);
    expect(PACK.challenges.slice(0, 11).map((c) => c.id)).toEqual(Array.from({ length: 11 }, (_, i) => `EXP-${String(i + 1).padStart(2, '0')}`));
  });
});





describe('multi-pool content', () => {
  it('validates every pack and keeps challenge ids unique across pools', () => {
    expect(validatePacks(PACKS)).toEqual([]);
    for (const p of PACKS) for (const c of p.challenges) expect(findChallenge(c.id)?.pack).toBe(p);
  });

  it('resolves answers in every pool exactly as the Python reference does', () => {
    const cases = poolResolverCases as Record<string, { input: string; kind: string; id?: string; ids?: string[]; label?: string }[]>;
    for (const pack of PACKS.filter((p) => p.packId in cases)) {
      const r = new Resolver(pack);
      for (const c of cases[pack.packId]) {
        const got = r.resolve(c.input);
        expect(got.kind, `${pack.packId}: ${c.input}`).toBe(c.kind);
        if (c.kind === 'entity' && got.kind === 'entity') expect(got.id, c.input).toBe(c.id);
        if (c.kind === 'ambiguous' && got.kind === 'ambiguous') expect(got.ids, c.input).toEqual(c.ids);
        if ((c.kind === 'decoy' || c.kind === 'policy') && 'label' in got) expect(got.label, c.input).toBe(c.label);
      }
    }
  });

  it('never resolves an answer from another pool (no cross-pool leakage)', () => {
    const animals = PACKS.find((p) => p.packId === 'animals');
    if (!animals) return;
    expect(new Resolver(animals).resolve('Kazakhstan').kind).toBe('unresolved');
    expect(new Resolver(PACKS[0]).resolve('Hippopotamus').kind).toBe('unresolved');
  });
});

describe('global session selector', () => {
  const full = (n: number) => PACKS.filter((p) => p.challenges.length >= n);

  it('draws five distinct experiments, ordered easy to hard, deterministically per seed', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const s = pickMixedSession(PACKS, seed, { recent: [] }, { activeMin: 5 });
      expect(s).toHaveLength(5);
      expect(new Set(s.map((r) => r.challenge.id)).size).toBe(5);
      const order = { easy: 0, medium: 1, hard: 2 };
      for (let i = 1; i < 5; i++) expect(order[s[i].challenge.difficulty]).toBeGreaterThanOrEqual(order[s[i - 1].challenge.difficulty]);
      expect(pickMixedSession(PACKS, seed, { recent: [] }, { activeMin: 5 }).map((r) => r.challenge.id)).toEqual(s.map((r) => r.challenge.id));
    }
  });

  it('mixes pools, caps each pool at two and does not follow a fixed pool sequence', () => {
    const pools = full(5);
    const sequences = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const s = pickMixedSession(pools, seed, { recent: [] }, { activeMin: 5 });
      const counts = new Map<string, number>();
      for (const r of s) counts.set(r.pack.packId, (counts.get(r.pack.packId) ?? 0) + 1);
      if (pools.length >= 3) for (const n of counts.values()) expect(n).toBeLessThanOrEqual(2);
      expect(counts.size).toBeGreaterThanOrEqual(Math.min(pools.length, 3));
      sequences.add(s.map((r) => r.pack.packId).join(','));
    }
    if (pools.length >= 3) expect(sequences.size).toBeGreaterThan(3);
  });

  it('respects recent history across many sessions', () => {
    const pools = full(5);
    let recent: string[] = [];
    for (let seed = 100; seed < 112; seed++) {
      const s = pickMixedSession(pools, seed, { recent }, { activeMin: 5 }).map((r) => r.challenge.id);
      // the hard cooldown is counted within each pool and capped at 60% of the pool
      const window = Math.min(15, Math.floor(0.6 * Math.min(...pools.map((p) => p.challenges.length))));
      const last = recent.slice(0, window);
      expect(s.filter((id) => last.includes(id))).toEqual([]);
      recent = [...s, ...recent].slice(0, 60);
    }
  });

  it('only draws from pools with at least the activation minimum when any pool is complete', () => {
    const s = pickMixedSession(PACKS, 9);
    const active = PACKS.filter((p) => p.challenges.filter((c) => (c.collection ?? 'core') === 'core').length >= ACTIVE_MIN);
    if (active.length) for (const r of s) expect(active).toContain(r.pack);
    for (const r of s) expect(r.challenge.collection ?? 'core').toBe('core');
  });

  it('with the shipped packs: Geography and Animals active, Food, Objects and Specialist never drawn, history respected over 30 shifts', () => {
    const active = activePacks(PACKS).map((p) => p.packId).sort();
    expect(active).toEqual(['animals', 'countries']);
    let recent: string[] = [];
    const seen = new Set<string>();
    for (let seed = 500; seed < 530; seed++) {
      const s = pickMixedSession(PACKS, seed, { recent });
      expect(s).toHaveLength(5);
      expect(new Set(s.map((r) => r.challenge.id)).size).toBe(5);
      const pools = new Map<string, number>();
      for (const r of s) {
        expect(['animals', 'countries']).toContain(r.pack.packId);
        expect(r.challenge.collection ?? 'core').toBe('core');
        // Western-leaning clues (EU, NATO, alcohol, garden sheds) are left out of PLAY
        expect(playChallenges(r.pack).map((c) => c.id)).toContain(r.challenge.id);
        pools.set(r.pack.packId, (pools.get(r.pack.packId) ?? 0) + 1);
        seen.add(r.challenge.id);
      }
      expect(pools.size).toBe(2);
      for (const n of pools.values()) expect(n).toBeLessThanOrEqual(3);
      expect(new Set(s.map((r) => r.challenge.difficulty)).size).toBeGreaterThanOrEqual(2);
      // nothing from the recent plays of its own pool comes back (20, or 60% of a smaller rotation)
      for (const r of s) {
        const ownPool = new Set(r.pack.challenges.map((c) => c.id));
        const window = Math.min(20, Math.floor(playChallenges(r.pack).length * 0.6));
        expect(recent.filter((id) => ownPool.has(id)).slice(0, window)).not.toContain(r.challenge.id);
      }
      recent = [...s.map((r) => r.challenge.id), ...recent].slice(0, 150);
    }
    // 150 plays over the PLAY rotation (127 experiments): most of it gets played
    const rotation = activePacks(PACKS).reduce((n, p) => n + playChallenges(p).length, 0);
    expect(seen.size).toBeGreaterThanOrEqual(Math.floor(rotation * 0.85));
  });
});

describe('PLAY rotation for players outside Europe and North America', () => {
  it('leaves out experiments with Western-leaning or dry clues but keeps them in the Archive', () => {
    for (const pack of PACKS) {
      const far = new Set([...(FAR_CLUES[pack.packId] ?? []), ...(DRY_CLUES[pack.packId] ?? [])]);
      const play = playChallenges(pack);
      for (const c of play) expect(c.reagents.some((r) => far.has(r.id))).toBe(false);
      // nothing is deleted: the Archive still lists every validated experiment
      expect(pack.challenges.length).toBeGreaterThanOrEqual(play.length);
    }
    // enough left for variety: Geography keeps everyday clues such as Landlocked, Drives on the left, In Africa
    expect(playChallenges(PACK).length).toBeGreaterThanOrEqual(10);
    for (const pack of activePacks(PACKS)) expect(playChallenges(pack).length).toBeGreaterThanOrEqual(10);
  });
});

import { describe, expect, it } from 'vitest';
import distanceCases from '@content/fixtures/distance_cases.json';
import exampleRounds from '@content/fixtures/example_rounds.json';
import normalizeCases from '@content/fixtures/normalize_cases.json';
import resolverCases from '@content/fixtures/resolver_cases.json';
import scoringCases from '@content/fixtures/scoring_cases.json';
import { ChallengeView, factText } from './challenge';
import { damerauLevenshtein, fuzzyBudget, normalize } from './normalize';
import { PACK, validatePack } from './pack';
import { Resolver } from './resolver';
import { RoundEngine } from './round';
import { scoreRound, type ScoreEvent } from './scoring';
import { pickSession } from './session';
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
    expect(PACK.version).toBe('1.1.0');
    expect(PACK.challenges.length).toBeGreaterThanOrEqual(20);
    expect(PACK.challenges.slice(0, 11).map((c) => c.id)).toEqual(Array.from({ length: 11 }, (_, i) => `EXP-${String(i + 1).padStart(2, '0')}`));
  });
});

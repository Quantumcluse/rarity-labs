import { describe, expect, it } from 'vitest';
import { answerPoints } from './scoring';
import { PACK, PACKS, activePacks } from './pack';
import {
  RANKS,
  bestAnswers,
  dailyRef,
  dayKey,
  emptyDaily,
  liveStreak,
  rankFor,
  rankProgress,
  recordDaily,
  shareText,
  starThresholds,
  starsFor,
  streaks,
} from './progress';
import { ChallengeView } from './challenge';
import { REGIONS } from './types';

describe('best answers', () => {
  it('lists real members of the experiment, highest value first', () => {
    for (const pack of PACKS) {
      for (const ch of pack.challenges.slice(0, 5)) {
        const view = new ChallengeView(pack, ch);
        const best = bestAnswers(pack, ch, 8);
        expect(best.length).toBeGreaterThan(0);
        for (const b of best) {
          expect(view.regions[b.region]).toContain(b.entity.id);
          expect(b.points).toBe(answerPoints(b.region, b.entity.tier, 1, pack.scoring));
        }
        for (let i = 1; i < best.length; i++) expect(best[i - 1].points).toBeGreaterThanOrEqual(best[i].points);
        // nothing outside the list is worth more than its last entry
        const floor = best[best.length - 1].points;
        const all = REGIONS.flatMap((r) => view.regions[r].map((id) => ({ r, e: pack.entities.find((x) => x.id === id)! })));
        if (all.length > best.length) expect(Math.max(...all.filter((x) => !best.some((b) => b.entity.id === x.e.id)).map((x) => answerPoints(x.r, x.e.tier, 1, pack.scoring)))).toBeLessThanOrEqual(floor);
      }
    }
  });
});

describe('stars', () => {
  it('thresholds increase and come from the simulated players', () => {
    for (const pack of PACKS)
      for (const ch of pack.challenges) {
        const [a, b, c] = starThresholds(ch);
        expect(a).toBeLessThan(b);
        expect(b).toBeLessThan(c);
      }
  });
  it('rates a score against the thresholds', () => {
    const ch = PACK.challenges[0];
    const [a, b, c] = starThresholds(ch);
    expect(starsFor(ch, 0)).toBe(0);
    expect(starsFor(ch, a)).toBe(1);
    expect(starsFor(ch, b)).toBe(2);
    expect(starsFor(ch, c + 500)).toBe(3);
  });
});

describe('rank', () => {
  it('starts at Intern and climbs with lifetime points', () => {
    expect(rankFor(0).title).toBe('Intern');
    expect(rankFor(RANKS[1].at).level).toBe(2);
    expect(rankFor(10_000_000).to).toBeNull();
    expect(rankProgress(10_000_000)).toBe(1);
    expect(rankProgress(RANKS[1].at / 2)).toBeCloseTo(0.5);
  });
});

describe('daily experiment', () => {
  it('is deterministic per day, varies across days and only uses active core experiments', () => {
    const a = dailyRef(PACKS, '2026-12-12')!;
    expect(dailyRef(PACKS, '2026-12-12')!.challenge.id).toBe(a.challenge.id);
    const ids = new Set(Array.from({ length: 30 }, (_, i) => dailyRef(PACKS, `2027-01-${String(i + 1).padStart(2, '0')}`)!.challenge.id));
    expect(ids.size).toBeGreaterThan(20);
    const active = activePacks(PACKS).map((p) => p.packId);
    for (let i = 1; i <= 28; i++) {
      const r = dailyRef(PACKS, `2027-02-${String(i).padStart(2, '0')}`)!;
      expect(active).toContain(r.pack.packId);
      expect(r.challenge.collection ?? 'core').toBe('core');
    }
  });
  it('counts consecutive days, the first attempt only, and lapses after a missed day', () => {
    let rec = recordDaily(emptyDaily(), '2026-12-30', 400);
    rec = recordDaily(rec, '2026-12-31', 500);
    rec = recordDaily(rec, '2027-01-01', 300); // across a year boundary
    expect(rec.streak).toBe(3);
    expect(recordDaily(rec, '2027-01-01', 999).scores['2027-01-01']).toBe(300);
    expect(liveStreak(rec, '2027-01-02')).toBe(3);
    expect(liveStreak(rec, '2027-01-03')).toBe(0);
    rec = recordDaily(rec, '2027-01-05', 100);
    expect(rec.streak).toBe(1);
    expect(rec.bestStreak).toBe(3);
  });
  it('formats local dates', () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('streaks and share', () => {
  it('counts placed answers in a row; misses reset, VOID is neutral', () => {
    const o = (outcome: string) => ({ outcome });
    expect(streaks([o('PLACED'), o('PLACED'), o('VOID'), o('PLACED'), o('OUTSIDE'), o('PLACED')])).toEqual({ current: 1, best: 3 });
  });
  it('shares stars, filled regions and points without naming answers', () => {
    const t = shareText('Daily 2026-12-12', [{ points: 420, stars: 2, filled: 5, fillable: 7 }], 420);
    expect(t).toBe('RARITY LABS · Daily 2026-12-12\n★★☆ 🟩🟩🟩🟩🟩⬛⬛ 420\nTotal 420');
  });
});

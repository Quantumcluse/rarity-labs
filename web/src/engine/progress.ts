/**
 * Player progression and round analysis: best possible answers, star ratings, lab rank, the daily
 * experiment and share text. Pure functions only; nothing here changes how a round is scored.
 */
import { ChallengeView } from './challenge';
import { activePacks, playChallenges, type ChallengeRef } from './pack';
import { answerPoints } from './scoring';
import { REGIONS, type Challenge, type ContentPack, type Entity, type Region } from './types';

/* ------------------------------------------------------------ best answers */

export interface BestAnswer {
  entity: Entity;
  region: Region;
  /** Points it earns as the first answer in its region. */
  points: number;
}

/** The highest-value answers of an experiment: deepest region and rarest tier first. */
export function bestAnswers(pack: ContentPack, challenge: Challenge, limit = 8): BestAnswer[] {
  const view = new ChallengeView(pack, challenge);
  const ents = new Map(pack.entities.map((e) => [e.id, e]));
  const all: BestAnswer[] = [];
  for (const r of REGIONS) {
    for (const id of view.regions[r]) {
      const e = ents.get(id);
      if (e) all.push({ entity: e, region: r, points: answerPoints(r, e.tier, 1, pack.scoring) });
    }
  }
  return all.sort((a, b) => b.points - a.points || a.entity.pct - b.entity.pct || a.entity.name.localeCompare(b.entity.name)).slice(0, limit);
}

/* ------------------------------------------------------------------- stars */

type Sim = Record<string, number>;
interface SimStats {
  simulation?: { novice?: Sim; regular?: Sim; expert?: Sim };
}

/**
 * Star thresholds from the pack's simulated players, set so a first star comes early:
 * 1 star at half the novice's best strategy, 2 at the novice's best, 3 at the regular player's
 * (beating the expert is left as a bragging right). Tidy numbers; always strictly increasing.
 */
export function starThresholds(challenge: Challenge): [number, number, number] {
  const sim = (challenge as Challenge & { stats?: SimStats }).stats?.simulation;
  const best = (s?: Sim) => (s ? Math.max(...Object.values(s)) : 0);
  const tidy = (x: number) => Math.max(10, Math.round(x / 10) * 10);
  const novice = best(sim?.novice) || 150;
  const one = tidy(novice / 2);
  const two = Math.max(one + 10, tidy(novice));
  const three = Math.max(two + 10, tidy(best(sim?.regular) || 300));
  return [one, two, three];
}

export function starsFor(challenge: Challenge, points: number): 0 | 1 | 2 | 3 {
  const [a, b, c] = starThresholds(challenge);
  return points >= c ? 3 : points >= b ? 2 : points >= a ? 1 : 0;
}

/* -------------------------------------------------------------------- rank */

export interface Rank {
  level: number;
  title: string;
  /** Lifetime points where this rank starts, and where the next one starts (null at the top). */
  from: number;
  to: number | null;
}

export const RANKS: { title: string; at: number }[] = [
  { title: 'Intern', at: 0 },
  { title: 'Lab Assistant', at: 1_500 },
  { title: 'Technician', at: 5_000 },
  { title: 'Researcher', at: 12_000 },
  { title: 'Senior Researcher', at: 25_000 },
  { title: 'Principal Investigator', at: 45_000 },
  { title: 'Lab Director', at: 75_000 },
  { title: 'Nobel Candidate', at: 120_000 },
];

export function rankFor(lifetimePoints: number): Rank {
  let i = 0;
  while (i + 1 < RANKS.length && lifetimePoints >= RANKS[i + 1].at) i++;
  return { level: i + 1, title: RANKS[i].title, from: RANKS[i].at, to: i + 1 < RANKS.length ? RANKS[i + 1].at : null };
}

/** 0..1 progress towards the next rank (1 at the top rank). */
export function rankProgress(lifetimePoints: number): number {
  const r = rankFor(lifetimePoints);
  return r.to === null ? 1 : Math.min(1, (lifetimePoints - r.from) / (r.to - r.from));
}

/* ------------------------------------------------------------------- daily */

/** Local calendar date as YYYY-MM-DD. */
export function dayKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** The daily experiment: the same core experiment for everyone on a given date, from the active pools. */
export function dailyRef(packs: ContentPack[], day: string): ChallengeRef | null {
  const pools = activePacks(packs);
  const all: ChallengeRef[] = pools.flatMap((pack) => playChallenges(pack).map((challenge) => ({ pack, challenge })));
  if (!all.length) return null;
  all.sort((a, b) => (a.challenge.id < b.challenge.id ? -1 : a.challenge.id > b.challenge.id ? 1 : 0));
  return all[fnv1a(`rarity-labs-daily:${day}`) % all.length];
}

export interface DailyRecord {
  /** Last day a daily experiment was completed (YYYY-MM-DD). */
  last: string | null;
  streak: number;
  bestStreak: number;
  /** Score per completed day (the first attempt counts). */
  scores: Record<string, number>;
}

export function emptyDaily(): DailyRecord {
  return { last: null, streak: 0, bestStreak: 0, scores: {} };
}

function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1));
}

/** Record a completed daily experiment. Only the first attempt of a day counts. */
export function recordDaily(rec: DailyRecord, day: string, points: number): DailyRecord {
  if (rec.scores[day] !== undefined) return rec;
  const streak = rec.last === previousDay(day) ? rec.streak + 1 : 1;
  const scores = { ...rec.scores, [day]: points };
  // keep the last 120 days
  const keep = Object.keys(scores).sort().slice(-120);
  return { last: day, streak, bestStreak: Math.max(rec.bestStreak, streak), scores: Object.fromEntries(keep.map((k) => [k, scores[k]])) };
}

/** The streak as it stands today: it lapses if yesterday was missed. */
export function liveStreak(rec: DailyRecord, today: string): number {
  if (!rec.last) return 0;
  return rec.last === today || rec.last === previousDay(today) ? rec.streak : 0;
}

/* ------------------------------------------------------------------- share */

const STAR = ['☆☆☆', '★☆☆', '★★☆', '★★★'];

export interface ShareRound {
  points: number;
  stars: 0 | 1 | 2 | 3;
  /** Regions the player filled, out of those that had members. */
  filled: number;
  fillable: number;
}

/** A compact spoiler-free summary for the clipboard. */
export function shareText(title: string, rounds: ShareRound[], total: number): string {
  const lines = rounds.map((r) => {
    const bar = '🟩'.repeat(r.filled) + '⬛'.repeat(Math.max(0, r.fillable - r.filled));
    return `${STAR[r.stars]} ${bar} ${r.points}`;
  });
  return [`RARITY LABS · ${title}`, ...lines, `Total ${total.toLocaleString('en-GB')}`].join('\n');
}

export function starsText(stars: 0 | 1 | 2 | 3): string {
  return STAR[stars];
}

/* ------------------------------------------------------------------ streak */

/** Outcomes that end a run of correct answers. VOID, ambiguous and cooldown inputs are neutral. */
const STREAK_BREAKERS = new Set(['OUTSIDE', 'DECOY_VERIFIED', 'UNRESOLVED', 'EXCLUDED_BY_POLICY', 'DUPLICATE']);

/** Current and best run of consecutive placed answers in a round log (display only, never scored). */
export function streaks(log: { outcome: string }[]): { current: number; best: number } {
  let current = 0;
  let best = 0;
  for (const l of log) {
    if (l.outcome === 'PLACED') {
      current += 1;
      best = Math.max(best, current);
    } else if (STREAK_BREAKERS.has(l.outcome)) current = 0;
  }
  return { current, best };
}

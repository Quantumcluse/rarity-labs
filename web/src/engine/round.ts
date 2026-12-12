import { ChallengeView } from './challenge';
import { Resolver } from './resolver';
import { answerPoints, nullPoints, scoreRound, type NullVerdict, type RoundScore, type ScoreEvent } from './scoring';
import { article, nounOf } from './pack';
import type { ContentPack, Entity, Region } from './types';

export type Outcome =
  | 'PLACED'
  | 'OUTSIDE'
  | 'DECOY_VERIFIED'
  | 'EXCLUDED_BY_POLICY'
  | 'VOID'
  | 'AMBIGUOUS'
  | 'UNRESOLVED'
  | 'DUPLICATE'
  | 'COOLDOWN'
  | 'CAP_REACHED';

export interface SubmitResult {
  outcome: Outcome;
  input: string;
  entity?: Entity;
  region?: Region;
  points: number;
  nthInRegion?: number;
  decayed?: boolean;
  penaltySeconds: number;
  /** For AMBIGUOUS: the candidate entities the player can pick from. */
  choices?: Entity[];
  label?: string;
  message: string;
  stage?: 'exact' | 'typo' | 'phonetic';
  cooldownMs?: number;
}

export interface PlacedAnswer {
  entity: Entity;
  region: Region;
  points: number;
  order: number;
  decayed: boolean;
}

export interface NullClaim {
  region: Region;
  verdict: NullVerdict;
  points: number;
}

export interface RoundSummary {
  challengeId: string;
  score: RoundScore;
  placed: PlacedAnswer[];
  nullClaim: NullClaim | null;
  log: SubmitResult[];
  decoys: number;
  submissions: number;
}

/**
 * One 60-second experiment. Time is owned by the caller (UI); the engine reports the
 * seconds to deduct and the cooldown to apply, so it stays deterministic and testable.
 */
export class RoundEngine {
  readonly view: ChallengeView;
  readonly pack: ContentPack;
  private resolver: Resolver;
  private entities: Map<string, Entity>;
  private events: ScoreEvent[] = [];
  private seen = new Set<string>();
  private perRegion: Partial<Record<Region, number>> = {};
  private unresolvedCount = 0;
  private claim: NullClaim | null = null;
  private finished = false;
  readonly placed: PlacedAnswer[] = [];
  readonly log: SubmitResult[] = [];
  submissions = 0;

  constructor(pack: ContentPack, challengeId: string, resolver?: Resolver) {
    this.pack = pack;
    const ch = pack.challenges.find((c) => c.id === challengeId);
    if (!ch) throw new Error(`unknown challenge ${challengeId}`);
    this.view = new ChallengeView(pack, ch);
    this.resolver = resolver ?? new Resolver(pack);
    this.entities = new Map(pack.entities.map((e) => [e.id, e]));
  }

  get cfg() {
    return this.pack.scoring;
  }

  get nullClaim(): NullClaim | null {
    return this.claim;
  }

  get isFinished(): boolean {
    return this.finished;
  }

  countIn(region: Region): number {
    return this.perRegion[region] ?? 0;
  }

  /** Current running score (answers + null claim so far; Full Spectrum added at the end). */
  get runningPoints(): number {
    return this.placed.reduce((s, p) => s + p.points, 0) + (this.claim?.points ?? 0);
  }

  submit(text: string): SubmitResult {
    if (this.finished) throw new Error('round is over');
    const input = text.trim();
    if (this.submissions >= this.cfg.max_submissions) {
      return this.record({ outcome: 'CAP_REACHED', input, points: 0, penaltySeconds: 0, message: 'Submission limit reached for this experiment.' }, null);
    }
    this.submissions += 1;
    const res = this.resolver.resolve(input);
    switch (res.kind) {
      case 'entity':
        return this.evaluateEntity(input, res.id, res.stage);
      case 'ambiguous': {
        const choices = res.ids.map((id) => this.entities.get(id)!).filter((e) => !this.seen.has(e.id));
        if (choices.length === 0) {
          return this.record({ outcome: 'DUPLICATE', input, points: 0, penaltySeconds: 0, message: 'Already logged.' }, { kind: 'duplicate' });
        }
        if (choices.length === 1) return this.evaluateEntity(input, choices[0].id, 'exact');
        return this.record(
          { outcome: 'AMBIGUOUS', input, points: 0, penaltySeconds: 0, choices, message: `Which one? ${choices.map((c) => c.name).join(' or ')}` },
          null,
        );
      }
      case 'decoy':
        return this.record(
          {
            outcome: 'DECOY_VERIFIED',
            input,
            points: 0,
            penaltySeconds: this.cfg.decoy_penalty_seconds,
            label: res.label,
            message: `${res.label} is ${res.what}, not ${article(nounOf(this.pack))}. −${this.cfg.decoy_penalty_seconds}s`,
          },
          { kind: 'decoy' },
        );
      case 'policy':
        return this.record({ outcome: 'EXCLUDED_BY_POLICY', input, points: 0, penaltySeconds: 0, label: res.label, message: res.reason }, { kind: 'policy' });
      default: {
        this.unresolvedCount += 1;
        const cooldownMs = this.unresolvedCount > this.cfg.unresolved_free ? this.cfg.cooldown_ms : 0;
        return this.record(
          { outcome: 'UNRESOLVED', input, points: 0, penaltySeconds: 0, cooldownMs, message: 'No match in the specimen index. No penalty.' },
          { kind: 'unresolved' },
        );
      }
    }
  }

  /** Resolve a pending AMBIGUOUS submission with the player's choice (does not count as a new submission). */
  choose(input: string, id: string): SubmitResult {
    if (this.finished) throw new Error('round is over');
    return this.evaluateEntity(input, id, 'exact');
  }

  /** Player dismissed an ambiguity prompt: logged, free. */
  dismissAmbiguous(): void {
    this.events.push({ kind: 'ambiguous' });
  }

  private evaluateEntity(input: string, id: string, stage: 'exact' | 'typo' | 'phonetic'): SubmitResult {
    const entity = this.entities.get(id)!;
    if (this.seen.has(id)) {
      return this.record({ outcome: 'DUPLICATE', input, entity, points: 0, penaltySeconds: 0, stage, message: `${entity.name} is already logged.` }, { kind: 'duplicate' });
    }
    this.seen.add(id);
    const p = this.view.place(id);
    if (p.kind === 'void') {
      return this.record(
        { outcome: 'VOID', input, entity, points: 0, penaltySeconds: 0, stage, message: `${entity.name}: data too uncertain for this experiment (${p.reason}). No penalty.` },
        { kind: 'void' },
      );
    }
    if (p.kind === 'outside') {
      return this.record({ outcome: 'OUTSIDE', input, entity, points: 0, penaltySeconds: 0, stage, message: `${entity.name} fits no circle.` }, { kind: 'outside' });
    }
    const n = (this.perRegion[p.region] ?? 0) + 1;
    this.perRegion[p.region] = n;
    const points = answerPoints(p.region, entity.tier, n, this.cfg);
    const depth = p.region.length;
    const decayed = (depth === 1 && n > this.cfg.single_full_count) || (depth === 2 && n > this.cfg.double_full_count);
    this.placed.push({ entity, region: p.region, points, order: this.placed.length, decayed });
    return this.record(
      { outcome: 'PLACED', input, entity, region: p.region, points, nthInRegion: n, decayed, penaltySeconds: 0, stage, message: `${entity.name} +${points}` },
      { kind: 'placed', region: p.region, tier: entity.tier },
    );
  }

  /** One Null claim per round: the player asserts that a region has no pool members. */
  claimNull(region: Region): NullClaim {
    if (this.finished) throw new Error('round is over');
    if (this.claim) throw new Error('only one Null claim per round');
    const verdict = this.view.nullVerdict(region);
    this.claim = { region, verdict, points: nullPoints(verdict, this.cfg) };
    this.events.push({ kind: 'null', region, verdict });
    return this.claim;
  }

  canClaim(region: Region): boolean {
    return !this.finished && !this.claim && this.countIn(region) === 0;
  }

  finish(): RoundSummary {
    this.finished = true;
    const score = scoreRound(this.events, this.view.scoringRegions, this.cfg);
    return {
      challengeId: this.view.challenge.id,
      score,
      placed: [...this.placed],
      nullClaim: this.claim,
      log: [...this.log],
      decoys: this.log.filter((l) => l.outcome === 'DECOY_VERIFIED').length,
      submissions: this.submissions,
    };
  }

  private record(result: SubmitResult, ev: ScoreEvent | null): SubmitResult {
    if (ev) this.events.push(ev);
    this.log.push(result);
    return result;
  }
}

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { RoundEngine, type RoundSummary, type SubmitResult } from '../engine/round';
import { streaks } from '../engine/progress';
import type { Resolver } from '../engine/resolver';
import { article, nounOf } from '../engine/pack';
import { REGIONS, type ContentPack, type Entity, type Region, type Tier } from '../engine/types';
import { sfx } from './audio';
import { useTween } from './hooks';
import { REGION_KEYS, Venn, type ChipData } from './Venn';
import { PoolBadge } from './home';

interface Props {
  pack: ContentPack;
  resolver: Resolver;
  challengeId: string;
  index: number;
  total: number;
  sessionScore: number;
  paused: boolean;
  patterns: boolean;
  onDone: (summary: RoundSummary) => void;
}

interface Gain {
  id: number;
  points: number;
  tier: Tier;
  decayed: boolean;
}

/** One glyph per outcome: the message beside it says the rest. */
const OUTCOME_ICON: Record<string, string> = {
  PLACED: '✓',
  OUTSIDE: '✗',
  DECOY_VERIFIED: '✗',
  EXCLUDED_BY_POLICY: '–',
  VOID: '?',
  AMBIGUOUS: '?',
  UNRESOLVED: '?',
  DUPLICATE: '↺',
  COOLDOWN: '…',
  CAP_REACHED: '■',
};

export function Play({ pack, resolver, challengeId, index, total, sessionScore, paused, patterns, onDone }: Props) {
  const engine = useMemo(() => new RoundEngine(pack, challengeId, resolver), [pack, challengeId, resolver]);
  const ch = engine.view.challenge;
  const roundMs = pack.scoring.round_seconds * 1000;
  const [, setVersion] = useState(0);
  const bump = () => setVersion((v) => v + 1);
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'type' | 'null' | 'ambiguous'>('type');
  const [pending, setPending] = useState<{ input: string; choices: Entity[] } | null>(null);
  const [feedback, setFeedback] = useState<{ r: SubmitResult; key: number } | null>(null);
  const [gain, setGain] = useState<Gain | null>(null);
  const [streakPop, setStreakPop] = useState(0);
  const [pulse, setPulse] = useState<{ region: Region; key: number; tier: Tier } | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [penaltyFlash, setPenaltyFlash] = useState(0);
  const [timeLeft, setTimeLeft] = useState(roundMs);
  const deadline = useRef(performance.now() + roundMs);
  const pausedAt = useRef<number | null>(null);
  const cooldownUntil = useRef(0);
  const lastTick = useRef(99);
  const done = useRef(false);
  const counter = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    sfx.end();
    const summary = engine.finish();
    if (summary.score.full_spectrum) sfx.fullSpectrum();
    onDone(summary);
  }, [engine, onDone]);

  // timer
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const now = performance.now();
      if (pausedAt.current === null) {
        const left = Math.max(0, deadline.current - now);
        setTimeLeft(left);
        const secs = Math.ceil(left / 1000);
        if (secs <= 10 && secs < lastTick.current && secs > 0) sfx.tick();
        lastTick.current = secs;
        if (left <= 0) {
          finish();
          return;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [finish]);

  useEffect(() => {
    if (paused && pausedAt.current === null) pausedAt.current = performance.now();
    if (!paused && pausedAt.current !== null) {
      deadline.current += performance.now() - pausedAt.current;
      pausedAt.current = null;
      inputRef.current?.focus();
    }
  }, [paused]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const show = (r: SubmitResult) => {
    counter.current += 1;
    setFeedback({ r, key: counter.current });
  };

  const handleResult = (r: SubmitResult) => {
    show(r);
    switch (r.outcome) {
      case 'PLACED': {
        const id = counter.current;
        const run = streaks(engine.log).current;
        sfx.place(r.entity!.tier, r.region!.length, run);
        if (run >= 5 && run % 5 === 0) {
          sfx.streak(run);
          setStreakPop(run);
        }
        setGain({ id, points: r.points, tier: r.entity!.tier, decayed: !!r.decayed });
        setPulse({ region: r.region!, key: id, tier: r.entity!.tier });
        setFreshId(r.entity!.id);
        break;
      }
      case 'DECOY_VERIFIED':
        sfx.decoy();
        deadline.current -= r.penaltySeconds * 1000;
        setShake((s) => s + 1);
        setPenaltyFlash((s) => s + 1);
        break;
      case 'DUPLICATE':
        sfx.duplicate();
        break;
      case 'AMBIGUOUS':
        sfx.soft();
        setPending({ input: r.input, choices: r.choices! });
        setMode('ambiguous');
        break;
      default:
        sfx.soft();
    }
    if (r.cooldownMs) cooldownUntil.current = performance.now() + r.cooldownMs;
    bump();
  };

  const submit = () => {
    const value = text.trim();
    if (!value || done.current) return;
    if (performance.now() < cooldownUntil.current) {
      show({ outcome: 'COOLDOWN', input: value, points: 0, penaltySeconds: 0, message: 'Cooling down: too many unmatched inputs. No penalty.' });
      return;
    }
    setText('');
    handleResult(engine.submit(value));
  };

  const choose = (e: Entity) => {
    if (!pending) return;
    setPending(null);
    setMode('type');
    handleResult(engine.choose(pending.input, e.id));
    inputRef.current?.focus();
  };

  const claim = (r: Region) => {
    if (!engine.canClaim(r)) return;
    engine.claimNull(r);
    sfx.nullLock();
    setMode('type');
    show({ outcome: 'PLACED', input: '', points: 0, penaltySeconds: 0, message: `Null claim locked on ${r}. Verdict at the end of the experiment.` });
    bump();
    inputRef.current?.focus();
  };

  const toggleNull = () => {
    if (engine.nullClaim) {
      show({ outcome: 'DUPLICATE', input: '', points: 0, penaltySeconds: 0, message: 'One Null claim per experiment, already used.' });
      return;
    }
    setMode((m) => {
      const next = m === 'null' ? 'type' : 'null';
      if (next === 'null') sfx.nullArm();
      return next;
    });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (mode === 'null') {
      const r = REGIONS.find((x) => REGION_KEYS[x] === e.key);
      if (r) {
        e.preventDefault();
        claim(r);
        return;
      }
      if (e.key === 'Escape' || (e.key === 'Enter' && e.shiftKey)) {
        e.preventDefault();
        setMode('type');
        return;
      }
    }
    if (mode === 'ambiguous' && pending) {
      const n = Number(e.key);
      if (n >= 1 && n <= pending.choices.length) {
        e.preventDefault();
        choose(pending.choices[n - 1]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        engine.dismissAmbiguous();
        setPending(null);
        setMode('type');
        return;
      }
    }
    if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      toggleNull();
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      finish();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (mode === 'ambiguous') {
        engine.dismissAmbiguous();
        setPending(null);
        setMode('type');
      }
      submit();
    } else if (e.key === 'Escape' && mode !== 'type') {
      setMode('type');
    }
  };

  const counts = Object.fromEntries(REGIONS.map((r) => [r, engine.countIn(r)])) as Record<Region, number>;
  const chips: ChipData[] = engine.placed.map((p) => ({ entity: p.entity, region: p.region, points: p.points, fresh: p.entity.id === freshId }));
  const score = useTween(sessionScore + engine.runningPoints, 450);
  const secs = timeLeft / 1000;
  const frac = timeLeft / roundMs;
  const log = engine.log.slice(-5).reverse();
  const run = streaks(engine.log).current;

  return (
    <div className={`screen play ${shake ? `shake-${shake % 2}` : ''}`} data-testid="play">
      <header className="hud">
        <div className="hud-exp">
          <span className="eyebrow">Experiment</span>
          <strong>
            {index + 1}
            <small>/{total}</small>
          </strong>
          <span className={`diff ${ch.difficulty}`}>{ch.difficulty}</span>
          <PoolBadge pack={pack} small />
        </div>
        <div className="hud-score" aria-live="off">
          <span className="eyebrow">Score</span>
          <strong className="mono">{Math.round(score).toLocaleString('en-GB')}</strong>
          {gain && (
            <span key={gain.id} className={`gain-pop tier-${gain.tier} ${gain.decayed ? 'decayed' : ''}`} aria-hidden="true">
              +{gain.points}
            </span>
          )}
          <span className={`streak ${run >= 2 ? 'on' : ''} ${run >= 10 ? 'hot' : ''}`} aria-live="off" title="Correct answers in a row (just for fun: it does not change the score)">
            {run >= 2 ? (
              <>
                <b key={streakPop === run ? `m${run}` : run}>{run}</b> in a row
              </>
            ) : (
              ' '
            )}
          </span>
        </div>
        <div className={`hud-timer ${secs <= 10 ? 'danger' : ''}`} role="timer" aria-label={`${Math.ceil(secs)} seconds left`}>
          <Beaker frac={frac} danger={secs <= 10} />
          <strong className="mono">{secs.toFixed(1)}</strong>
          {penaltyFlash > 0 && (
            <span key={penaltyFlash} className="penalty-pop">
              −{pack.scoring.decoy_penalty_seconds}s
            </span>
          )}
        </div>
      </header>

      <main className="play-main">
        <section className="play-venn">
          <Venn
            chips={chips}
            counts={counts}
            nullMode={mode === 'null'}
            claimable={(r) => engine.canClaim(r)}
            claimed={engine.nullClaim ? { region: engine.nullClaim.region } : null}
            pulse={pulse}
            onRegion={mode === 'null' ? claim : undefined}
            patterns={patterns}
            labels={[ch.reagents[0].label, ch.reagents[1].label, ch.reagents[2].label]}
          />
        </section>

        <aside className="play-side">
          <div className="console">
            <label htmlFor="cmd" className="sr-only">
              Specimen input
            </label>
            <div className="mini-reagents" aria-hidden="true">
              {ch.reagents.map((r, i) => (
                <span key={r.id} className={`mini ${'abc'[i]}`}>
                  <i>{'ABC'[i]}</i>
                  {r.label}
                </span>
              ))}
            </div>
            <div className={`cmd ${mode}`}>
              <span className="prompt">{mode === 'null' ? '∅' : '›'}</span>
              <input
                id="cmd"
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={onKeyDown}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder={mode === 'null' ? 'Press 1–7 or click a region' : `Type ${article(nounOf(pack))}, press Enter`}
                aria-describedby="feedback"
              />
            </div>
            {mode === 'ambiguous' && pending && (
              <div className="choices" role="group" aria-label="Which did you mean?">
                {pending.choices.map((c, i) => (
                  <button key={c.id} className="choice" onClick={() => choose(c)}>
                    <kbd>{i + 1}</kbd> {c.name}
                  </button>
                ))}
                <span className="hint">Esc to skip</span>
              </div>
            )}
            {mode === 'null' && (
              <div className="null-help">
                <strong>NULL CLAIM</strong> Claim a region you believe <em>no {nounOf(pack)}</em> can fill. +{pack.scoring.null_confirmed} if certified empty, {pack.scoring.null_refuted} if
                it has members. One per experiment. <kbd>Esc</kbd> to cancel.
              </div>
            )}
            <div id="feedback" className={`feedback ${feedback ? `o-${feedback.r.outcome}` : ''}`} aria-live="polite">
              {feedback && (
                <span key={feedback.key} className="fb-line">
                  {feedback.r.input && <b className="fb-tag">{OUTCOME_ICON[feedback.r.outcome]}</b>}
                  {feedback.r.message}
                  {feedback.r.stage === 'typo' || feedback.r.stage === 'phonetic' ? <em> (read “{feedback.r.input}” as {feedback.r.entity?.name})</em> : null}
                </span>
              )}
            </div>
            <div className="actions">
              <button
                className={`btn ghost null-btn ${mode === 'null' ? 'active' : ''}`}
                onClick={toggleNull}
                disabled={!!engine.nullClaim}
                title="Bet that a region is empty (Shift+Enter)"
              >
                ∅ Null claim
              </button>
              <button className="btn ghost" onClick={finish} title="End this experiment now (Ctrl+Enter)">
                End experiment
              </button>
            </div>
          </div>

          <ol className="log" aria-label="Specimen log">
            {log.map((l, i) => (
              <li key={engine.log.length - i} className={`log-row o-${l.outcome}`}>
                <span className="log-tag" aria-label={l.outcome.toLowerCase()}>
                  {OUTCOME_ICON[l.outcome]}
                </span>
                <span className="log-name">{l.entity?.name ?? l.label ?? l.input}</span>
                <span className="log-pts mono">
                  {l.outcome === 'PLACED' ? `+${l.points}` : l.penaltySeconds ? `−${l.penaltySeconds}s` : ''}
                  {l.region ? <i className={`rg rg-${l.region}`}>{l.region}</i> : null}
                </span>
              </li>
            ))}
            {log.length === 0 && <li className="log-empty">Name anything that fits a circle. Overlaps score more.</li>}
          </ol>
        </aside>
      </main>
    </div>
  );
}

function Beaker({ frac, danger }: { frac: number; danger: boolean }) {
  const h = 74 * Math.max(0, Math.min(1, frac));
  return (
    <svg className={`beaker ${danger ? 'danger' : ''}`} viewBox="0 0 60 100" aria-hidden="true">
      <defs>
        <clipPath id="beaker-clip">
          <path d="M18 6 h24 v28 l14 52 a6 6 0 0 1 -6 8 h-40 a6 6 0 0 1 -6 -8 l14 -52 z" />
        </clipPath>
      </defs>
      <g clipPath="url(#beaker-clip)">
        <rect x="0" y={94 - h} width="60" height={h + 2} className="liquid" />
        <circle cx="22" cy={90 - h * 0.4} r="2.4" className="bubble b1" />
        <circle cx="36" cy={90 - h * 0.7} r="1.8" className="bubble b2" />
      </g>
      <path d="M18 6 h24 v28 l14 52 a6 6 0 0 1 -6 8 h-40 a6 6 0 0 1 -6 -8 l14 -52 z" className="glass" />
      <path d="M14 6 h32" className="glass" />
    </svg>
  );
}

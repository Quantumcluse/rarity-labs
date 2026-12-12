import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { RoundEngine, type RoundSummary, type SubmitResult } from '../engine/round';
import { starThresholds, streaks } from '../engine/progress';
import type { Resolver } from '../engine/resolver';
import { article, nounOf } from '../engine/pack';
import { REGIONS, type ContentPack, type Entity, type Region, type Tier } from '../engine/types';
import { sfx } from './audio';
import { useTween } from './hooks';
import { REGION_KEYS, Venn, type ChipData } from './Venn';
import { CHIP, VB, layout } from './geometry';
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

/** Screen coordinates (px) of one answer's flight: input -> its region -> the tray. */
interface Flyer {
  id: number;
  name: string;
  region: Region;
  tier: Tier;
  path: { sx: number; sy: number; mx: number; my: number; ex: number; ey: number };
}

/** Short, calm wording for the feedback line (the engine's messages stay in the log and recap). */
function shortMessage(r: SubmitResult): string {
  switch (r.outcome) {
    case 'UNRESOLVED':
      return 'Not in the list. No penalty.';
    case 'VOID':
      return `${r.entity?.name ?? r.input}: too uncertain to call. No penalty.`;
    case 'DUPLICATE':
      return r.entity ? `${r.entity.name}: already in.` : r.message;
    case 'COOLDOWN':
      return 'Slow down a moment. No penalty.';
    case 'AMBIGUOUS':
      return 'Which one?';
    default:
      return r.message;
  }
}

/** A big centre-screen word for the moments worth celebrating, with a burst at the region. */
interface Callout {
  id: number;
  text: string;
  tier: Tier;
  depth: number;
  x: number;
  y: number;
}

const TIER_WORD: Partial<Record<Tier, string>> = { rare: 'RARE', exotic: 'EXOTIC', anomaly: 'LEGENDARY' };
const DEPTH_WORD = ['', '', 'DOUBLE', 'TRIPLE'];
export const HINTS_PER_ROUND = 3;
/** Answer tags show on the board when a tag would be at least this wide; smaller boards show tallies. */
export const TAG_MIN_PX = 81;

function calloutText(tier: Tier, depth: number): string | null {
  const words = [TIER_WORD[tier], DEPTH_WORD[depth]].filter(Boolean);
  return words.length ? `${words.join(' ')}!` : null;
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
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const [streakPop, setStreakPop] = useState(0);
  const [pulse, setPulse] = useState<{ region: Region; key: number; tier: Tier } | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [penaltyFlash, setPenaltyFlash] = useState(0);
  const [callout, setCallout] = useState<Callout | null>(null);
  const [starPop, setStarPop] = useState<{ n: number; key: number } | null>(null);
  const [hint, setHint] = useState<{ id: string; text: string; key: number } | null>(null);
  const [hintsLeft, setHintsLeft] = useState(HINTS_PER_ROUND);
  const starsEarned = useRef(0);
  const goals = useMemo(() => starThresholds(ch), [ch]);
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
        const path = flightPath(r.region!);
        setFlyers((f) => [...f.slice(-3), { id, name: r.entity!.name, region: r.region!, tier: r.entity!.tier, path }]);
        window.setTimeout(() => setFlyers((f) => f.filter((x) => x.id !== id)), 800);
        const word = calloutText(r.entity!.tier, r.region!.length);
        if (word) setCallout({ id, text: word, tier: r.entity!.tier, depth: r.region!.length, x: path.mx, y: path.my });
        if (hint && hint.id === r.entity!.id) setHint(null);
        // a star reached mid-round is a moment of its own
        const pts = engine.runningPoints;
        const stars = goals.filter((g) => pts >= g).length;
        if (stars > starsEarned.current) {
          starsEarned.current = stars;
          window.setTimeout(() => sfx.star(stars - 1), 180);
          setStarPop({ n: stars, key: id });
        }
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

  /** Where the answer starts (the input) and where it lands: its tag slot, or the tally on a small board. */
  const flightPath = (region: Region): Flyer['path'] => {
    const input = inputRef.current?.getBoundingClientRect();
    const stage = document.querySelector('.arena-board .venn-stage')?.getBoundingClientRect();
    const L = layout();
    const sx = input ? input.left + Math.min(input.width / 2, 160) : 0;
    const sy = input ? input.top + input.height / 2 : 0;
    if (!stage) return { sx, sy, mx: sx, my: sy, ex: sx, ey: sy };
    const slots = L.slots[region];
    const n = engine.countIn(region);
    const tags = stage.width * (CHIP.w / VB.w) >= TAG_MIN_PX && slots.length > 0;
    const p = tags ? slots[Math.min(n, slots.length) - 1] : L.anchor[region];
    const mx = stage.left + (p.x / VB.w) * stage.width;
    const my = stage.top + (p.y / VB.h) * stage.height;
    return { sx, sy, mx, my, ex: mx, ey: my };
  };

  /** A free nudge: the most familiar answer not found yet, in an empty region (overlaps first). */
  const giveHint = () => {
    if (hintsLeft <= 0 || done.current) return;
    const logged = new Set(engine.log.map((l) => l.entity?.id).filter(Boolean) as string[]);
    const byId = new Map(pack.entities.map((e) => [e.id, e]));
    const order = [...engine.view.scoringRegions].sort((a, b) => engine.countIn(a) - engine.countIn(b) || b.length - a.length);
    for (const region of order) {
      const pick = engine.view.regions[region]
        .filter((id) => !logged.has(id))
        .map((id) => byId.get(id)!)
        .sort((a, b) => b.pct - a.pct)[0];
      if (!pick) continue;
      const letters = pick.name.replace(/[^\p{L}]/gu, '').length;
      const where = region.split('').join(' + ');
      counter.current += 1;
      setHint({ id: pick.id, text: `Starts with “${pick.name[0]}”, ${letters} letters, fits ${where}`, key: counter.current });
      setHintsLeft((n) => n - 1);
      sfx.nullArm();
      break;
    }
    inputRef.current?.focus();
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
  const score = useTween(sessionScore + engine.runningPoints, 450);
  const secs = timeLeft / 1000;
  const frac = timeLeft / roundMs;
  const run = streaks(engine.log).current;
  const roundPts = engine.runningPoints;
  const chips: ChipData[] = engine.placed.map((p) => ({ entity: p.entity, region: p.region, points: p.points, fresh: p.entity.id === freshId, decayed: p.decayed }));
  const goalTop = goals[2];
  const lit = engine.view.scoringRegions.filter((r) => counts[r] > 0).length;
  const allRegions = engine.view.scoringRegions.length;

  return (
    <div className={`screen play arena ${shake ? `shake-${shake % 2}` : ''} ${secs <= 10 ? 'final' : ''}`} data-testid="play">
      <header className="arena-hud">
        <div className="hud-exp">
          <strong>
            {index + 1}
            <small>/{total}</small>
          </strong>
          <PoolBadge pack={pack} small />
        </div>
        <div className="hud-center">
          <div className="hud-score" aria-live="off">
            <strong className="mono">{Math.round(score).toLocaleString('en-GB')}</strong>
            {gain && (
              <span key={gain.id} className={`gain-pop tier-${gain.tier} ${gain.decayed ? 'decayed' : ''}`} aria-hidden="true">
                +{gain.points}
              </span>
            )}
            {run >= 2 && (
              <span className={`streak on ${run >= 10 ? 'hot' : ''}`} title="Correct answers in a row">
                🔥<b key={streakPop === run ? `m${run}` : run}>{run}</b>
              </span>
            )}
          </div>
          <div className="goal-bar">
            <div className="stars-meter" aria-label={`Round points ${roundPts}. Stars at ${goals.join(', ')}`}>
              <div className="sm-fill" style={{ width: `${Math.min(100, (roundPts / goalTop) * 100)}%` }} />
              {goals.map((g) => (
                <span key={g} className={`sm-star ${roundPts >= g ? 'got' : ''}`} style={{ left: `${(g / goalTop) * 100}%` }}>
                  <b>★</b>
                  <small className="mono">{g}</small>
                </span>
              ))}
              {starPop && (
                <span key={starPop.key} className="star-pop" aria-live="polite">
                  {'★'.repeat(starPop.n)}
                </span>
              )}
            </div>
            <div
              className={`spectrum-pips ${lit === allRegions && allRegions > 0 ? 'full' : ''}`}
              title={`Answer in all ${allRegions} regions for +${pack.scoring.full_spectrum_bonus}`}
            >
              {engine.view.scoringRegions.map((r) => (
                <i key={r} className={`pip d${r.length} ${counts[r] > 0 ? 'on' : ''}`} />
              ))}
              <small>
                {lit}/{allRegions} <b>+{pack.scoring.full_spectrum_bonus}</b>
              </small>
            </div>
          </div>
        </div>
        <div className={`hud-timer ${secs <= 10 ? 'danger' : ''}`} role="timer" aria-label={`${Math.ceil(secs)} seconds left`}>
          <Beaker frac={frac} danger={secs <= 10} />
          <strong className="mono">{Math.ceil(secs)}</strong>
          {penaltyFlash > 0 && (
            <span key={penaltyFlash} className="penalty-pop">
              −{pack.scoring.decoy_penalty_seconds}s
            </span>
          )}
        </div>
      </header>

      <div className="clue-bar" aria-label="Conditions">
        {ch.reagents.map((r, i) => (
          <div key={r.id} className={`clue reagent-label ${'abc'[i]}`} title={r.detail}>
            <i>{'ABC'[i]}</i>
            {r.label}
          </div>
        ))}
      </div>

      <section className="arena-board play-venn">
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
          bare
        >
          {/* wide screens: each condition is a nameplate attached to its own circle */}
          {ch.reagents.map((r, i) => (
            <div key={r.id} className={`clue-tab ${'abc'[i]}`} title={r.detail}>
              <i>{'ABC'[i]}</i>
              <span>{r.label}</span>
            </div>
          ))}
        </Venn>
        {createPortal(
          <>
            {callout && (
              <div key={callout.id} className={`callout tier-${callout.tier} d${callout.depth}`} aria-hidden="true">
                <span className="callout-word">{callout.text}</span>
                <span className="burst" style={{ left: callout.x, top: callout.y }}>
                  {Array.from({ length: 14 }, (_, i) => (
                    <i key={i} style={{ ['--a' as string]: `${(360 / 14) * i}deg`, ['--d' as string]: `${50 + ((i * 37) % 40)}px` }} />
                  ))}
                </span>
              </div>
            )}
            {flyers.map((f) => (
              <span
                key={f.id}
                className={`flyer land tier-${f.tier} d${f.region.length}`}
                style={Object.fromEntries(Object.entries(f.path).map(([k, v]) => [`--${k}`, `${Math.round(v)}px`]))}
                aria-hidden="true"
              >
                {f.name}
              </span>
            ))}
          </>,
          document.body,
        )}
      </section>

      <footer className="arena-console">
        <div className="arena-msg">
          {mode === 'ambiguous' && pending ? (
            <div className="choices" role="group" aria-label="Which did you mean?">
              {pending.choices.map((c, i) => (
                <button key={c.id} className="choice" onClick={() => choose(c)}>
                  <kbd>{i + 1}</kbd> {c.name}
                </button>
              ))}
            </div>
          ) : mode === 'null' ? (
            <div className="null-help">
              <strong>NULL CLAIM</strong> Tap a region you think is empty: +{pack.scoring.null_confirmed} if right, {pack.scoring.null_refuted} if wrong.
            </div>
          ) : hint ? (
            <div key={hint.key} className="hint-line" role="status">
              <b>💡</b> {hint.text}
            </div>
          ) : null}
          <div id="feedback" className={`feedback ${feedback ? `o-${feedback.r.outcome}` : ''}`} aria-live="polite">
            {feedback && feedback.r.outcome !== 'PLACED' && (
              <span key={feedback.key} className="fb-line">
                {feedback.r.input && <b className="fb-tag">{OUTCOME_ICON[feedback.r.outcome]}</b>}
                {shortMessage(feedback.r)}
              </span>
            )}
            {feedback && feedback.r.outcome === 'PLACED' && feedback.r.entity && (
              <span key={feedback.key} className={`fb-line tier-${feedback.r.entity.tier}`}>
                <b className="fb-tag">{OUTCOME_ICON.PLACED}</b>
                {feedback.r.entity.name}
                <span className="fb-pts mono">+{feedback.r.points}</span>
                {feedback.r.stage === 'typo' || feedback.r.stage === 'phonetic' ? <em> (from “{feedback.r.input}”)</em> : null}
              </span>
            )}
            {feedback && feedback.r.outcome === 'PLACED' && !feedback.r.entity && (
              <span key={feedback.key} className="fb-line">
                {feedback.r.message}
              </span>
            )}
          </div>
        </div>
        <div className="arena-input">
          <label htmlFor="cmd" className="sr-only">
            Specimen input
          </label>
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
              enterKeyHint="send"
              placeholder={mode === 'null' ? 'Press 1–7 or tap a region' : `Type ${article(nounOf(pack))}…`}
              aria-describedby="feedback"
            />
            <button className="cmd-go" onClick={submit} aria-label="Submit answer" tabIndex={-1}>
              <span className="go-label">Enter</span>
              <span aria-hidden="true">⏎</span>
            </button>
          </div>
          <div className="arena-tools">
            <button className="tool hint-btn" onClick={giveHint} disabled={hintsLeft <= 0} title="A free hint: the start of an answer you have not found">
              💡<span>Hint {hintsLeft}</span>
            </button>
            <button
              className={`tool null-btn ${mode === 'null' ? 'active' : ''}`}
              onClick={toggleNull}
              disabled={!!engine.nullClaim}
              title="Null claim: bet that a region is empty (Shift+Enter)"
            >
              ∅<span>Null</span>
            </button>
            <button className="tool end-btn" onClick={finish} title="End this experiment now (Ctrl+Enter)">
              ■<span>End</span>
            </button>
          </div>
        </div>
      </footer>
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

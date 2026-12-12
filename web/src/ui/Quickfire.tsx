import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  DECOY_PENALTY_SECONDS,
  PROMPT_SECONDS,
  PromptRound,
  TIER_POINTS,
  promptHeading,
  quickShareText,
  summarize,
  type Prompt,
  type PromptSummary,
  type QuickResult,
} from '../engine/quickfire';
import type { Resolver } from '../engine/resolver';
import type { Tier } from '../engine/types';
import { sfx } from './audio';
import { useTween } from './hooks';
import { PoolBadge, accentOf } from './home';
import { TierBadge } from './screens';

const TIER_WORD: Record<Tier, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', exotic: 'Exotic', anomaly: 'Legendary' };

interface PlayProps {
  prompts: Prompt[];
  resolvers: Map<string, Resolver>;
  paused: boolean;
  onDone: (summaries: PromptSummary[]) => void;
}

/** Seven prompts back to back: no screen in between, thirty seconds each. */
export function Quickfire({ prompts, resolvers, paused, onDone }: PlayProps) {
  const [index, setIndex] = useState(0);
  const prompt = prompts[index];
  const round = useMemo(() => new PromptRound(prompt, resolvers.get(prompt.pack.packId)!), [prompt, resolvers]);
  const [, bump] = useState(0);
  const [text, setText] = useState('');
  const [timeLeft, setTimeLeft] = useState(PROMPT_SECONDS * 1000);
  const [last, setLast] = useState<{ r: QuickResult; key: number } | null>(null);
  const [shake, setShake] = useState(0);
  const summaries = useRef<PromptSummary[]>([]);
  const deadline = useRef(performance.now() + PROMPT_SECONDS * 1000);
  const pausedAt = useRef<number | null>(null);
  const lastTick = useRef(99);
  const counter = useRef(0);
  const finished = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const before = summaries.current.reduce((s, x) => s + x.points, 0);
  const score = useTween(before + round.points, 350);

  const advance = useCallback(() => {
    if (finished.current) return;
    summaries.current = [...summaries.current, summarize(round)];
    if (index + 1 >= prompts.length) {
      finished.current = true;
      sfx.end();
      onDone(summaries.current);
      return;
    }
    sfx.start();
    deadline.current = performance.now() + PROMPT_SECONDS * 1000;
    lastTick.current = 99;
    setLast(null);
    setText('');
    setIndex((i) => i + 1);
    inputRef.current?.focus();
  }, [round, index, prompts.length, onDone]);

  // timer
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      if (pausedAt.current === null) {
        const left = Math.max(0, deadline.current - performance.now());
        setTimeLeft(left);
        const secs = Math.ceil(left / 1000);
        if (secs <= 5 && secs < lastTick.current && secs > 0) sfx.tick();
        lastTick.current = secs;
        if (left <= 0) {
          advance();
          return;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [advance]);

  useEffect(() => {
    if (paused && pausedAt.current === null) pausedAt.current = performance.now();
    if (!paused && pausedAt.current !== null) {
      deadline.current += performance.now() - pausedAt.current;
      pausedAt.current = null;
      inputRef.current?.focus();
    }
  }, [paused]);

  useEffect(() => inputRef.current?.focus(), []);

  const submit = () => {
    const value = text.trim();
    if (!value) return;
    setText('');
    const r = round.submit(value);
    counter.current += 1;
    setLast({ r, key: counter.current });
    if (r.outcome === 'hit') sfx.place(r.entity!.tier, 1, round.found.length);
    else if (r.outcome === 'decoy') {
      sfx.decoy();
      deadline.current -= DECOY_PENALTY_SECONDS * 1000;
      setShake((s) => s + 1);
    } else if (r.outcome === 'duplicate') sfx.duplicate();
    else {
      sfx.soft();
      setShake((s) => s + 1);
    }
    bump((v) => v + 1);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      advance();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
  };

  const secs = Math.ceil(timeLeft / 1000);
  const frac = timeLeft / (PROMPT_SECONDS * 1000);
  const accent = accentOf(prompt.pack);

  return (
    <div className="screen quick" data-testid="quick" style={{ ['--pool' as string]: accent }}>
      <header className="q-top">
        <ol className="q-dots" aria-label={`Prompt ${index + 1} of ${prompts.length}`}>
          {prompts.map((p, i) => (
            <li key={p.id} className={i < index ? 'done' : i === index ? 'now' : ''} />
          ))}
        </ol>
        <strong className="q-score mono" aria-label="Score">
          {Math.round(score).toLocaleString('en-GB')}
        </strong>
        <div className={`q-timer ${secs <= 5 ? 'danger' : ''}`} role="timer" aria-label={`${secs} seconds left`}>
          <span className="mono">{secs}</span>
        </div>
      </header>
      <div className="q-bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${frac})` }} />
      </div>

      <section className={`q-card ${shake ? `shake-${shake % 2}` : ''}`} key={prompt.id}>
        <p className="q-head">
          <PoolBadge pack={prompt.pack} small /> {promptHeading(prompt)}
        </p>
        <h2 className="q-clues">
          {prompt.reagents.map((r, i) => (
            <span key={r.id} title={r.detail}>
              {i > 0 && <i className="q-plus">+</i>}
              {r.label}
            </span>
          ))}
        </h2>
      </section>

      <div className="q-input">
        <label htmlFor="qcmd" className="sr-only">
          Your answer
        </label>
        <input
          id="qcmd"
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="Type and press Enter"
          enterKeyHint="send"
        />
        <button className="btn ghost q-skip" onClick={advance} title="Next prompt (Ctrl+Enter)">
          Next →
        </button>
      </div>

      <div className="q-feedback" aria-live="polite">
        {last && <Feedback key={last.key} r={last.r} noun={promptHeading(prompt).replace(/^Name /, '')} />}
      </div>

      <ol className="q-found" aria-label="Answers found">
        {[...round.found].reverse().map((f, i) => (
          <li key={f.entity.id} className={`q-chip tier-${f.entity.tier} ${i === 0 && last?.r.outcome === 'hit' ? 'fresh' : ''}`}>
            {f.entity.name}
            <b className="mono">+{f.points}</b>
          </li>
        ))}
        {round.found.length === 0 && <li className="q-empty">Common answers score 10. Rare ones up to {TIER_POINTS.anomaly}.</li>}
      </ol>
    </div>
  );
}

function Feedback({ r, noun }: { r: QuickResult; noun: string }) {
  switch (r.outcome) {
    case 'hit':
      return (
        <span className={`q-hit tier-${r.entity!.tier}`}>
          {TIER_WORD[r.entity!.tier]} <b>+{r.points}</b>
        </span>
      );
    case 'duplicate':
      return <span className="q-meh">Already got {r.entity?.name}</span>;
    case 'miss':
      return <span className="q-no">{r.entity?.name} doesn’t fit</span>;
    case 'unsure':
      return <span className="q-meh">{r.entity?.name}: too unclear to call</span>;
    case 'decoy':
      return (
        <span className="q-no">
          {r.label} isn’t one of the {noun}: −{DECOY_PENALTY_SECONDS}s
        </span>
      );
    default:
      return <span className="q-meh">Not in the list</span>;
  }
}

/* ------------------------------------------------------------------ results */

interface ResultsProps {
  summaries: PromptSummary[];
  best: number;
  previousBest: number;
  day: string | null;
  dayStreak: number;
  onAgain: () => void;
  onHome: () => void;
}

export function QuickResults({ summaries, previousBest, day, dayStreak, onAgain, onHome }: ResultsProps) {
  const total = summaries.reduce((s, x) => s + x.points, 0);
  const found = summaries.reduce((s, x) => s + x.found.length, 0);
  const shown = useTween(total, 900);
  const [copied, setCopied] = useState(false);
  const rarest = summaries.flatMap((s) => s.found).sort((a, b) => a.entity.pct - b.entity.pct)[0];
  useEffect(() => {
    // the keypress that ended the game must not also start the next one
    const shownAt = performance.now();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (performance.now() - shownAt < 600 || e.ctrlKey || e.metaKey || e.repeat) return;
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) onAgain();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onAgain]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(quickShareText(summaries, day));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="screen quick-results" data-testid="quick-results">
      <section className="qr-hero">
        <p className="q-head">{day ? `Daily · ${day}` : 'Quickfire'}</p>
        <strong className="qr-total mono">{Math.round(shown).toLocaleString('en-GB')}</strong>
        <p className="qr-sub">
          {found} answers{rarest ? <> · rarest: <b>{rarest.entity.name}</b> <TierBadge tier={rarest.entity.tier} /></> : null}
        </p>
        {total > previousBest && previousBest > 0 && <p className="qr-best">New best!</p>}
        {day && dayStreak > 0 && <p className="qr-streak">Day streak {dayStreak}</p>}
        <div className="title-actions">
          <button className="btn primary big" onClick={onAgain} autoFocus>
            Play again
          </button>
          <button className="btn ghost" onClick={copy}>
            {copied ? 'Copied' : 'Copy result'}
          </button>
          <button className="btn ghost" onClick={onHome}>
            Home
          </button>
        </div>
      </section>

      <ol className="qr-list">
        {summaries.map((s) => (
          <li key={s.promptId} className="qr-item" style={{ ['--pool' as string]: accentOf(s.pack) }}>
            <div className="qr-q">
              <PoolBadge pack={s.pack} small /> <span>{s.reagents.map((r) => r.label).join(' + ')}</span>
              <b className="mono">{s.points}</b>
            </div>
            <div className="qr-found">
              {s.found.length ? (
                s.found.map((f) => (
                  <span key={f.entity.id} className={`q-chip small tier-${f.entity.tier}`}>
                    {f.entity.name}
                  </span>
                ))
              ) : (
                <span className="q-empty">Nothing this time</span>
              )}
            </div>
            {s.missedRarest.length > 0 && (
              <p className="qr-missed">
                Rare ones you missed:{' '}
                {s.missedRarest.map((e, i) => (
                  <span key={e.id} className={`tier-text tier-${e.tier}`}>
                    {i > 0 && ', '}
                    {e.name}
                  </span>
                ))}
              </p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

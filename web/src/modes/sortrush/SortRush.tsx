import { useEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { ChallengeView } from '../../engine/challenge';
import { poolTitle, type ChallengeRef } from '../../engine/pack';
import { MASK_TO_REGION, REGIONS, type ContentPack, type Region, type Tier } from '../../engine/types';
import { sfx } from '../../ui/audio';
import { CIRCLES, R, VB, layout, maskAt, pct } from '../../ui/geometry';
import { useTween } from '../../ui/hooks';
import { REGION_KEYS, shortName } from '../../ui/Venn';
import {
  FIRST_CARD_GRACE_MS,
  MAX_LIVES,
  PERFECT_BONUS,
  SET_SIZE,
  applyAnswer,
  comboMult,
  COMBO_STEP,
  DISCOVERY_BONUS,
  dealSet,
  finishSet,
  fuseMs,
  makeRng,
  newRun,
  nextLinked,
  summarize,
  rushChallenges,
  type Answer,
  type Card,
  type Rng,
  type RunState,
} from './logic';
import { loadRushSave, writeRushSave, type RushSave } from './save';
import './sortrush.css';

type Phase = 'ready' | 'intro' | 'play' | 'resolve' | 'over';

interface SetState {
  ref: ChallengeRef;
  view: ChallengeView;
  deck: Card[];
  index: number;
  results: ('ok' | 'part' | 'bad' | null)[];
  /** Points earned in this set (answers and discoveries). */
  points: number;
  number: number;
  /** Per circle: new condition this set (true) or carried over (false). */
  fresh: [boolean, boolean, boolean];
  /** Linked sets in a row in this pool, this one included. */
  chain: number;
}

const RARE_TIERS: Tier[] = ['rare', 'exotic', 'anomaly'];

interface Find {
  name: string;
  tier: Tier;
  pool: string;
}

interface Miss {
  card: Card;
  given: Answer | null;
  labels: [string, string, string];
}

interface Game {
  rng: Rng;
  run: RunState;
  set: SetState | null;
  used: Set<string>;
  phase: Phase;
  cardStart: number;
  fuse: number;
  misses: Miss[];
  /** Specimens added to the Lab Collection this run. */
  finds: Find[];
  found: Set<string>;
  /** "pool:entityId" of every card dealt this run, so sets avoid repeats. */
  dealtIds: string[];
  /** Recap of the set just finished, shown on the next reading screen. */
  lastSet: SetRecap | null;
}

interface SetRecap {
  number: number;
  points: number;
  correct: number;
  partial: number;
  wrong: number;
}

const POOL_ICON: Record<string, string> = { countries: '🌍', animals: '🐾', food: '🍎', objects: '🔧' };
const LETTERS = ['A', 'B', 'C'] as const;

function reduced(): boolean {
  return document.documentElement.classList.contains('reduce-motion');
}

/** One region of the diagram as a clipped/masked rectangle (same technique as the main Venn). */
function RegionShape({ r, className }: { r: Region; className: string }) {
  const inside = r.split('') as ('A' | 'B' | 'C')[];
  const outside = LETTERS.filter((c) => !inside.includes(c));
  let node = <rect x={0} y={0} width={VB.w} height={VB.h} className={className} mask={outside.length ? `url(#sr-not-${outside.join('')})` : undefined} />;
  for (const c of inside) node = <g clipPath={`url(#sr-clip-${c})`}>{node}</g>;
  return node;
}

function Letters({ a }: { a: Answer }) {
  if (a === 'OUT') return <b className="sr-l out">none</b>;
  return (
    <>
      {a.split('').map((l, i) => (
        <span key={l}>
          {i > 0 && <i className="sr-plus">+</i>}
          <b className={`sr-l ${l.toLowerCase()}`}>{l}</b>
        </span>
      ))}
    </>
  );
}

interface Fx {
  id: number;
  flash: { region: Region; kind: 'hit' | 'truth' | 'wrong' }[];
  noneKind: 'hit' | 'truth' | 'wrong' | null;
  land: { name: string; region: Answer; points: number; discovery: number; tier: Tier } | null;
  reason: { card: Card; timeout: boolean } | null;
  callout: { text: string; kind: 'combo' | 'perfect' } | null;
  /** Points popup for the answer just given. */
  gain: { points: number; kind: 'full' | 'part' | 'miss'; label: string; total: number } | null;
  fly: { dx: number; dy: number } | null;
  shake: boolean;
}

const NO_FX: Fx = { id: 0, flash: [], noneKind: null, land: null, reason: null, callout: null, gain: null, fly: null, shake: false };

export function SortRush({ packs, onExit, seed, autoStart }: { packs: ContentPack[]; onExit: () => void; seed?: number; autoStart?: boolean }) {
  const refs = useMemo(() => rushChallenges(packs), [packs]);
  const [, render] = useReducer((x: number) => x + 1, 0);
  const g = useRef<Game>({ rng: makeRng(seed ?? 1), run: newRun(), set: null, used: new Set(), phase: 'ready', cardStart: 0, fuse: 0, misses: [], finds: [], found: new Set(), dealtIds: [], lastSet: null });
  const [fx, setFx] = useState<Fx>(NO_FX);
  const [save, setSave] = useState<RushSave>(() => loadRushSave());
  const saveRef = useRef(save);
  const [prevBest, setPrevBest] = useState(0);
  const [hover, setHover] = useState<Region | null>(null);
  const timers = useRef<number[]>([]);
  const fxId = useRef(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const L = layout();

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  // Opened from PLAY: go straight into the first set (no extra START screen).
  useEffect(() => {
    if (autoStart && (g.current.phase === 'ready' || g.current.phase === 'intro')) start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dev builds only: lets the browser QA script read the live card. Stripped from production.
  if (import.meta.env.DEV) (window as unknown as { __rush?: Game }).__rush = g.current;

  const fxNext = (patch: Partial<Fx>) => {
    fxId.current += 1;
    setFx({ ...NO_FX, ...patch, id: fxId.current });
  };

  /* ---------------------------------------------------------------- flow */

  const startCard = () => {
    const game = g.current;
    const set = game.set!;
    game.phase = 'play';
    game.cardStart = performance.now();
    game.fuse = fuseMs(game.run.dealt) + (set.index === 0 ? FIRST_CARD_GRACE_MS : 0);
    const fuse = game.fuse;
    const dealt = game.run.dealt;
    if (RARE_TIERS.includes(set.deck[set.index].entity.tier)) sfx.rareAppear();
    later(() => {
      if (g.current.phase === 'play' && g.current.run.dealt === dealt) sfx.fuse();
    }, fuse - 800);
    later(() => {
      if (g.current.phase === 'play' && g.current.run.dealt === dealt) answer(null);
    }, fuse);
    render();
  };

  const beginSet = () => {
    const game = g.current;
    const number = (game.set?.number ?? 0) + 1;
    const pick = nextLinked(refs, game.rng, game.used, game.set?.ref ?? null, game.set?.chain ?? 0, number - 1);
    if (!pick) return;
    const { ref, fresh } = pick;
    game.used.add(ref.challenge.id);
    const view = new ChallengeView(ref.pack, ref.challenge);
    const d = Math.min(1, game.run.dealt / 50);
    const linked = fresh.includes(false);
    const dealtIds = new Set(game.dealtIds.filter((k) => k.startsWith(`${ref.pack.packId}:`)).map((k) => k.slice(ref.pack.packId.length + 1)));
    const deck = dealSet(ref.pack, view, game.rng, d, undefined, dealtIds);
    for (const c of deck) game.dealtIds.push(`${ref.pack.packId}:${c.entity.id}`);
    game.set = { ref, view, deck, index: 0, results: [], points: 0, number, fresh, chain: linked ? (game.set?.chain ?? 1) + 1 : 1 };
    game.phase = 'intro';
    sfx.swoosh();
    render();
    // no timer: the player reads the three conditions and starts the set (tap, Enter or Space)
  };

  const skipIntro = () => {
    if (g.current.phase !== 'intro') return;
    clearTimers();
    startCard();
  };

  const start = () => {
    clearTimers();
    sfx.unlock();
    sfx.start();
    g.current = {
      rng: makeRng(seed ?? (Date.now() & 0x7fffffff)),
      run: newRun(),
      set: null,
      used: new Set(),
      phase: 'ready',
      cardStart: 0,
      fuse: 0,
      misses: [],
      finds: [],
      found: new Set(saveRef.current.found),
      dealtIds: [],
      lastSet: null,
    };
    setPrevBest(saveRef.current.best);
    setFx(NO_FX);
    beginSet();
  };

  const gameOver = () => {
    const game = g.current;
    game.phase = 'over';
    sfx.gameOver();
    const old = saveRef.current;
    const next: RushSave = {
      best: Math.max(old.best, game.run.score),
      bestCombo: Math.max(old.bestCombo, game.run.bestStreak),
      runs: old.runs + 1,
      found: [...game.found],
    };
    writeRushSave(next);
    saveRef.current = next;
    setSave(next);
    render();
  };

  const advance = () => {
    const game = g.current;
    const set = game.set!;
    if (game.run.lives <= 0) return gameOver();
    if (set.index + 1 < set.deck.length) {
      set.index += 1;
      startCard();
      return;
    }
    const { run, perfect } = finishSet(game.run);
    const healed = run.lives > game.run.lives;
    game.run = run;
    const setPoints = set.points + (perfect ? PERFECT_BONUS : 0);
    game.lastSet = {
      number: set.number,
      points: setPoints,
      correct: set.results.filter((r) => r === 'ok').length,
      partial: set.results.filter((r) => r === 'part').length,
      wrong: set.results.filter((r) => r === 'bad').length,
    };
    if (perfect) {
      if (healed) sfx.heart();
      else sfx.comboUp(4);
    }
    fxNext({ callout: { text: `${perfect ? (healed ? 'PERFECT +♥ · ' : 'PERFECT · ') : ''}SET +${setPoints.toLocaleString('en-GB')}`, kind: 'perfect' } });
    later(beginSet, 1300);
    render();
  };

  /** Screen point (px) of a drop target: a region's centre, or the NONE button. */
  const targetPoint = (a: Answer): { x: number; y: number } | null => {
    if (a === 'OUT') return null;
    const s = stageRef.current?.getBoundingClientRect();
    if (!s) return null;
    const p = L.anchor[a];
    return { x: s.left + (p.x / VB.w) * s.width, y: s.top + (p.y / VB.h) * s.height };
  };

  function answer(given: Answer | null) {
    const game = g.current;
    if (game.phase !== 'play' || !game.set) return;
    clearTimers();
    const set = game.set;
    const card = set.deck[set.index];
    const elapsed = performance.now() - game.cardStart;
    const left = Math.max(0, 1 - elapsed / game.fuse);
    const out = applyAnswer(game.run, card, given, left);
    game.run = out.run;
    set.results[set.index] = out.correct ? 'ok' : out.partial ? 'part' : 'bad';
    game.phase = 'resolve';
    const rm = reduced();
    if (out.correct) {
      const key = `${set.ref.pack.packId}:${card.entity.id}`;
      let discovery = 0;
      if (!game.found.has(key)) {
        game.found.add(key);
        discovery = DISCOVERY_BONUS[card.entity.tier];
        game.run = { ...game.run, score: game.run.score + discovery };
        game.finds.push({ name: card.entity.name, tier: card.entity.tier, pool: set.ref.pack.packId });
      }
      set.points += out.points + discovery;
      sfx.sortHit(out.run.streak, card.answer === 'OUT' ? 1 : card.answer.length);
      if (discovery && RARE_TIERS.includes(card.entity.tier)) later(() => sfx.rareFind(), 90);
      const c = cardRef.current?.getBoundingClientRect();
      const t = targetPoint(card.answer);
      const fly = c && t && !rm ? { dx: t.x - (c.left + c.width / 2), dy: t.y - (c.top + c.height / 2) } : null;
      const mult = comboMult(out.run.streak);
      if (out.levelUp) later(() => sfx.comboUp(mult), 60);
      fxNext({
        flash: card.answer === 'OUT' ? [] : [{ region: card.answer, kind: 'hit' }],
        noneKind: card.answer === 'OUT' ? 'hit' : null,
        land: { name: card.entity.name, region: card.answer, points: out.points, discovery, tier: card.entity.tier },
        gain: { points: out.points + discovery, kind: 'full', label: discovery ? `Correct · new specimen +${discovery}` : mult > 1 ? `Correct · combo ×${mult}` : 'Correct', total: game.run.score },
        callout: out.levelUp
          ? { text: `COMBO ×${mult}`, kind: 'combo' }
          : card.answer === 'ABC'
            ? { text: 'TRIPLE!', kind: 'combo' }
            : discovery && RARE_TIERS.includes(card.entity.tier)
              ? { text: `${card.entity.tier === 'anomaly' ? 'LEGEND' : card.entity.tier.toUpperCase()} FIND +${discovery}`, kind: 'perfect' }
              : null,
        fly,
      });
      later(advance, rm ? 200 : 300);
    } else if (out.partial && given) {
      set.points += out.points;
      sfx.partial();
      const flash: Fx['flash'] = [{ region: given as Region, kind: 'wrong' }];
      if (card.answer !== 'OUT') flash.push({ region: card.answer, kind: 'truth' });
      const pct = Math.round(out.share * 100);
      fxNext({
        flash,
        reason: { card, timeout: false },
        gain: { points: out.points, kind: 'part', label: `Partly right · ${pct}% credit`, total: game.run.score },
      });
      later(advance, 1250);
    } else {
      sfx.sortMiss();
      game.misses.push({ card, given, labels: set.ref.challenge.reagents.map((r) => r.label) as [string, string, string] });
      const flash: Fx['flash'] = [];
      if (given && given !== 'OUT') flash.push({ region: given, kind: 'wrong' });
      if (card.answer !== 'OUT') flash.push({ region: card.answer, kind: 'truth' });
      fxNext({
        flash,
        noneKind: card.answer === 'OUT' ? 'truth' : given === 'OUT' ? 'wrong' : null,
        reason: { card, timeout: given === null },
        gain: { points: 0, kind: 'miss', label: given === null ? 'Too slow · −1 heart' : 'Wrong · −1 heart', total: game.run.score },
        shake: !rm,
      });
      later(advance, out.run.lives <= 0 ? 1400 : 1250);
    }
    render();
  }

  /* ---------------------------------------------------------------- input */

  const regionAt = (ev: ReactPointerEvent<HTMLDivElement>): Region | null => {
    const rect = ev.currentTarget.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * VB.w;
    const y = ((ev.clientY - rect.top) / rect.height) * VB.h;
    const m = maskAt(x, y);
    return m ? MASK_TO_REGION[m] : null;
  };

  const onStageDown = (ev: ReactPointerEvent<HTMLDivElement>) => {
    const r = regionAt(ev);
    if (r && g.current.phase === 'play') {
      ev.preventDefault();
      answer(r);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const phase = g.current.phase;
      if (e.key === 'Escape') {
        e.preventDefault();
        clearTimers();
        onExit();
        return;
      }
      if (phase === 'ready' || phase === 'over') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          start();
        }
        return;
      }
      if (phase === 'intro' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        skipIntro();
        return;
      }
      if (phase !== 'play') return;
      const r = REGIONS.find((x) => REGION_KEYS[x] === e.key);
      if (r) {
        e.preventDefault();
        answer(r);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /* ---------------------------------------------------------------- view */

  const game = g.current;
  const { run, set, phase } = game;
  const score = useTween(run.score, 350);
  const card = set && phase !== 'intro' ? set.deck[set.index] : null;
  const reagents = set?.ref.challenge.reagents;
  const mult = comboMult(run.streak);
  const toNext = run.streak % COMBO_STEP;
  const summary = summarize(run);
  const isNewBest = phase === 'over' && run.score > prevBest && run.score > 0;
  const collectionTotal = [...new Set(refs.map((r) => r.pack))].reduce((n, p) => n + p.entities.length, 0);

  if (phase === 'ready') {
    return (
      <div className="screen sr sr-ready" data-testid="sortrush">
        <div className="sr-ready-box">
          <div className="sr-ready-orbs" aria-hidden="true">
            <span className="a" />
            <span className="b" />
            <span className="c" />
          </div>
          <h1 className="sr-title">
            SORT<span>RUSH</span>
          </h1>
          <p className="sr-sub">Tap where it belongs. Be quick.</p>
          <button className="btn primary big sr-go" onClick={start} autoFocus>
            START
          </button>
          <p className="sr-keys">
            <kbd>1</kbd>–<kbd>7</kbd> regions
          </p>
          {save.best > 0 && (
            <p className="sr-best-line">
              Best <b className="mono">{save.best.toLocaleString('en-GB')}</b>
            </p>
          )}
          <button className="btn ghost sr-back" onClick={onExit}>
            ← Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`screen sr ${fx.shake ? `sr-shake-${fx.id % 2}` : ''} ${run.lives === 1 ? 'sr-danger' : ''}`} data-testid="sortrush">
      <header className="sr-hud">
        <button className="sr-exit" onClick={onExit} aria-label="Back to Home" title="Home (Esc)">
          ←
        </button>
        <div className="sr-hearts" aria-label={`${run.lives} lives`}>
          {Array.from({ length: MAX_LIVES }, (_, i) => (
            <span key={i} className={`sr-heart ${i < run.lives ? 'on' : 'off'}`}>
              ♥
            </span>
          ))}
        </div>
        <div className="sr-score">
          <strong className="mono">{Math.round(score).toLocaleString('en-GB')}</strong>
          <div className={`sr-combo m${Math.min(mult, 5)}`} aria-label={`Combo times ${mult}`}>
            <b key={mult}>×{mult}</b>
            <span className="sr-combo-bar">
              {Array.from({ length: COMBO_STEP }, (_, i) => (
                <i key={i} className={i < toNext ? 'on' : ''} />
              ))}
            </span>
          </div>
        </div>
      </header>


      <section className="sr-board">
        <div
          className={`sr-stage ${phase === 'play' ? 'live' : ''}`}
          ref={stageRef}
          onPointerDown={onStageDown}
          onPointerMove={(e) => setHover(e.pointerType === 'mouse' ? regionAt(e) : null)}
          onPointerLeave={() => setHover(null)}
          role="group"
          aria-label="Venn regions"
        >
          <svg viewBox={`0 0 ${VB.w} ${VB.h}`} className="sr-svg" aria-hidden="true">
            <defs>
              <filter id="sr-glow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="8" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              {LETTERS.map((c) => (
                <radialGradient key={c} id={`sr-grad-${c}`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" className={`stop-in ${c.toLowerCase()}`} />
                  <stop offset="78%" className={`stop-mid ${c.toLowerCase()}`} />
                  <stop offset="100%" className={`stop-out ${c.toLowerCase()}`} />
                </radialGradient>
              ))}
              {LETTERS.map((c) => (
                <clipPath key={c} id={`sr-clip-${c}`}>
                  <circle cx={CIRCLES[c].cx} cy={CIRCLES[c].cy} r={R} />
                </clipPath>
              ))}
              {['A', 'B', 'C', 'AB', 'AC', 'BC'].map((m) => (
                <mask key={m} id={`sr-not-${m}`}>
                  <rect x={0} y={0} width={VB.w} height={VB.h} fill="white" />
                  {m.split('').map((c) => (
                    <circle key={c} cx={CIRCLES[c as 'A'].cx} cy={CIRCLES[c as 'A'].cy} r={R} fill="black" />
                  ))}
                </mask>
              ))}
            </defs>
            <g className="sr-circles">
              {LETTERS.map((c) => (
                <circle key={c} className={`circle fill ${c.toLowerCase()}`} cx={CIRCLES[c].cx} cy={CIRCLES[c].cy} r={R} fill={`url(#sr-grad-${c})`} />
              ))}
            </g>
            {hover && phase === 'play' && <RegionShape r={hover} className="sr-hover" />}
            {fx.flash.map((f) => (
              <RegionShape key={`${fx.id}-${f.region}-${f.kind}`} r={f.region} className={`sr-flash ${f.kind}`} />
            ))}
            <g className="sr-rings" filter="url(#sr-glow)">
              {LETTERS.map((c) => (
                <circle key={c} className={`ring ${c.toLowerCase()}`} cx={CIRCLES[c].cx} cy={CIRCLES[c].cy} r={R} />
              ))}
            </g>
            {set && reagents && <ArcLabels key={`arcs${set.number}`} labels={reagents.map((r) => r.label) as [string, string, string]} fresh={set.fresh} />}
          </svg>
          <div className="sr-overlay">
            {fx.land && fx.land.region !== 'OUT' && (
              <span key={`land${fx.id}`} className="sr-land" style={pct(L.anchor[fx.land.region])}>
                <span className="sr-land-name">{shortName(fx.land.name)}</span>
                <b className="mono">+{fx.land.points}</b>
                {fx.land.discovery > 0 && <em className={`sr-new tier-${fx.land.tier}`}>NEW +{fx.land.discovery}</em>}
              </span>
            )}
          </div>
          {phase === 'intro' && set && reagents && (
            <div className="sr-intro" key={`intro${set.number}`} role="dialog" aria-label="Read the conditions">
              <span className="sr-intro-set">
                {POOL_ICON[set.ref.pack.packId] ?? '◆'} SET {set.number} · {poolTitle(set.ref.pack).toUpperCase()}
              </span>
              <h2 className="sr-intro-q">Where does each card belong?</h2>
              {reagents.map((r, i) => (
                <span key={r.id} className={`sr-intro-clue ${'abc'[i]} ${set.fresh[i] ? 'fresh' : 'kept'}`} style={{ ['--i' as string]: i } as CSSProperties}>
                  <i>{LETTERS[i]}</i>
                  {r.label}
                  {!set.fresh[i] && <small className="sr-kept-tag">stays</small>}
                </span>
              ))}
              <button className="btn primary big sr-start" onClick={skipIntro} onPointerDown={(e) => e.stopPropagation()} autoFocus>
                Start Sorting <kbd>Enter</kbd>
              </button>
              {game.lastSet && (
                <p className="sr-recap" data-testid="set-recap">
                  Set {game.lastSet.number}: <b className="mono">+{game.lastSet.points.toLocaleString('en-GB')}</b> · <span className="ok">{game.lastSet.correct} correct</span> ·{' '}
                  <span className="part">{game.lastSet.partial} partial</span> · <span className="bad">{game.lastSet.wrong} wrong</span>
                </p>
              )}
            </div>
          )}
        </div>
        {fx.gain && (
          <div key={`gain${fx.id}`} className={`sr-gain ${fx.gain.kind}`} aria-live="polite">
            <strong className="mono">+{fx.gain.points.toLocaleString('en-GB')} points</strong>
            <span>{fx.gain.label}</span>
            <small className="mono">Total {fx.gain.total.toLocaleString('en-GB')}</small>
          </div>
        )}
        {fx.callout && (
          <div key={`co${fx.id}`} className={`sr-callout ${fx.callout.kind}`} aria-live="polite">
            {fx.callout.text}
          </div>
        )}
      </section>

      <footer className="sr-dock">
        <div className="sr-pips" aria-label={set ? `Card ${set.index + 1} of ${SET_SIZE}` : undefined}>
          {set &&
            Array.from({ length: SET_SIZE }, (_, i) => (
              <i key={i} className={set.results[i] ?? (i === set.index && phase !== 'intro' ? 'now' : '')} />
            ))}
        </div>
        <div className="sr-dock-row">
          <div className="sr-card-slot">
            {card && (phase === 'play' || phase === 'resolve') ? (
              <div
                key={`card${set!.number}-${set!.index}`}
                ref={cardRef}
                className={`sr-card tier-${card.entity.tier} ${phase === 'resolve' ? (fx.reason ? 'miss' : 'hit') : ''} ${fx.fly && phase === 'resolve' ? 'flying' : ''}`}
                style={
                  fx.fly && phase === 'resolve'
                    ? ({ ['--dx' as string]: `${fx.fly.dx}px`, ['--dy' as string]: `${fx.fly.dy}px` } as CSSProperties)
                    : undefined
                }
              >
                <span className="sr-card-pool" aria-hidden="true">
                  {POOL_ICON[set!.ref.pack.packId] ?? '◆'}
                </span>
                <span className={`sr-card-name ${card.entity.name.length > 18 ? 'xlong' : card.entity.name.length > 11 ? 'long' : ''}`}>{card.entity.name}</span>
                {(card.entity.tier === 'rare' || card.entity.tier === 'exotic' || card.entity.tier === 'anomaly') && (
                  <span className={`sr-card-tier ${card.entity.tier}`}>{card.entity.tier === 'anomaly' ? 'legend' : card.entity.tier}</span>
                )}
                {phase === 'play' && (
                  <span className="sr-fuse" style={{ ['--fuse' as string]: `${game.fuse}ms` } as CSSProperties}>
                    <i />
                  </span>
                )}
              </div>
            ) : (
              <div className="sr-card ghost" />
            )}
          </div>
        </div>
        <div className="sr-reason" aria-live="polite">
          {fx.reason ? (
            <span key={`r${fx.id}`} className="sr-reason-line">
              {fx.reason.timeout && <em>Too slow · </em>}
              {shortName(fx.reason.card.entity.name)} <span className="sr-arrow">→</span> <Letters a={fx.reason.card.answer} />
            </span>
          ) : fx.land ? (
            <span key={`p${fx.id}`} className="sr-reason-line ok">
              +{fx.land.points}
              {mult > 1 && <small> ×{mult}</small>}
            </span>
          ) : null}
        </div>
      </footer>

      {phase === 'over' && (
        <div className="sr-over" role="dialog" aria-label="Game over">
          <div className="sr-over-card">
            <span className="sr-over-eyebrow">GAME OVER</span>
            <strong className="sr-over-score mono">{run.score.toLocaleString('en-GB')}</strong>
            {isNewBest ? <span className="sr-newbest">NEW BEST!</span> : <span className="sr-over-best">Best {save.best.toLocaleString('en-GB')}</span>}
            <div className="sr-over-stats four" data-testid="run-summary">
              <div className="ok">
                <b className="mono">{summary.correct}</b>
                <small>correct</small>
              </div>
              <div className="part">
                <b className="mono">{summary.partial}</b>
                <small>partial</small>
              </div>
              <div className="bad">
                <b className="mono">{summary.wrong}</b>
                <small>wrong</small>
              </div>
              <div>
                <b className="mono">{summary.bestStreak}</b>
                <small>best combo</small>
              </div>
            </div>
            <Collection finds={game.finds} total={collectionTotal} found={game.found.size} />
            {game.misses.length > 0 && (
              <ul className="sr-learned" aria-label="Missed cards">
                {game.misses.slice(-3).map((m, i) => (
                  <li key={i}>
                    <b>{shortName(m.card.entity.name)}</b>
                    <span>
                      {m.card.answer === 'OUT'
                        ? 'none of them'
                        : m.card.answer
                            .split('')
                            .map((l) => m.labels['ABC'.indexOf(l)])
                            .join(' + ')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="sr-over-actions">
              <button className="btn primary big" onClick={start} autoFocus>
                Play again
              </button>
              <button className="btn ghost" onClick={onExit}>
                Home
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const TIER_ORDER: Tier[] = ['anomaly', 'exotic', 'rare', 'uncommon', 'common'];
const TIER_NAME: Record<Tier, string> = { anomaly: 'legend', exotic: 'exotic', rare: 'rare', uncommon: 'uncommon', common: 'common' };

/** Game-over panel: what this run added to the Lab Collection, rarest first. */
function Collection({ finds, total, found }: { finds: Find[]; total: number; found: number }) {
  const sorted = [...finds].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
  const show = sorted.slice(0, 8);
  return (
    <div className="sr-coll" aria-label="Lab Collection">
      <div className="sr-coll-head">
        <span>{finds.length ? `+${finds.length} new specimen${finds.length === 1 ? '' : 's'}` : 'No new specimens'}</span>
        <b className="mono">
          {found}/{total}
        </b>
      </div>
      <div className="sr-coll-bar">
        <span style={{ width: `${total ? Math.max(1, Math.round((found / total) * 100)) : 0}%` }} />
      </div>
      {show.length > 0 && (
        <ul className="sr-coll-list">
          {show.map((f, i) => (
            <li key={i} className={`tier-${f.tier}`} style={{ ['--i' as string]: i } as CSSProperties}>
              {POOL_ICON[f.pool] ?? '◆'} {shortName(f.name)}
              {RARE_TIERS.includes(f.tier) && <small>{TIER_NAME[f.tier]}</small>}
            </li>
          ))}
          {sorted.length > show.length && <li className="more">+{sorted.length - show.length}</li>}
        </ul>
      )}
    </div>
  );
}

/**
 * Each condition is written along the outside of its own circle: A arches over the top-left, B over the
 * top-right, C curves under the bottom. Long conditions shrink to fit their arc.
 */
const ARCS = {
  // A and B run clockwise (text sits outside the path); C runs left to right under the circle, so its
  // path is pushed further out and the glyphs sit between the path and the ring.
  A: { mid: 222, r: R + 16, cw: true },
  B: { mid: 318, r: R + 16, cw: true },
  C: { mid: 90, r: R + 44, cw: false },
} as const;
const ARC_SPAN = 140; // degrees of path; the text is centred on it
const ARC_FIT = 0.36; // share of the full circle a label may fill before it shrinks (130 degrees)

function arcPath(c: 'A' | 'B' | 'C'): string {
  const { mid, r, cw } = ARCS[c];
  const { cx, cy } = CIRCLES[c];
  const at = (deg: number) => {
    const t = (deg * Math.PI) / 180;
    return `${(cx + r * Math.cos(t)).toFixed(1)} ${(cy + r * Math.sin(t)).toFixed(1)}`;
  };
  const a0 = cw ? mid - ARC_SPAN / 2 : mid + ARC_SPAN / 2;
  const a1 = cw ? mid + ARC_SPAN / 2 : mid - ARC_SPAN / 2;
  return `M ${at(a0)} A ${r} ${r} 0 0 ${cw ? 1 : 0} ${at(a1)}`;
}

function ArcLabels({ labels, fresh }: { labels: [string, string, string]; fresh: [boolean, boolean, boolean] }) {
  return (
    <g className="sr-arcs">
      {LETTERS.map((c, i) => {
        const text = `${c} · ${labels[i]}`;
        const room = 2 * Math.PI * ARCS[c].r * ARC_FIT;
        const size = Math.min(40, room / (text.length * 0.55));
        return (
          <g key={c} className={`sr-arc ${c.toLowerCase()} ${fresh[i] ? 'fresh' : 'kept'}`}>
            <path id={`sr-arc-${c}`} d={arcPath(c)} fill="none" />
            <text style={{ fontSize: size }}>
              <textPath href={`#sr-arc-${c}`} startOffset="50%" textAnchor="middle">
                <tspan className="sr-arc-l">{c}</tspan> · {labels[i]}
              </textPath>
            </text>
          </g>
        );
      })}
    </g>
  );
}

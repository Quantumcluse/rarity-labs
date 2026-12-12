import { useEffect, useMemo, useState } from 'react';
import { ACTIVE_MIN, coreChallenges, isActive, poolTitle, type ChallengeRef } from '../engine/pack';
import type { Challenge, ContentPack } from '../engine/types';
import { dailyRef, dayKey, liveStreak, rankFor, rankProgress, starsText } from '../engine/progress';
import type { SaveData } from './storage';
import { TierBadge } from './screens';

/** Pool accent colour, used for chips and badges (falls back to the lab cyan). */
export function accentOf(pack: ContentPack): string {
  return pack.pool.accent ?? '#38e1ff';
}

export function PoolBadge({ pack, small = false }: { pack: ContentPack; small?: boolean }) {
  return (
    <span className={`pool-badge ${small ? 'small' : ''}`} style={{ ['--pool' as string]: accentOf(pack) }}>
      {poolTitle(pack)}
    </span>
  );
}

/* ------------------------------------------------------------------ Home */

interface HomeProps {
  packs: ContentPack[];
  save: SaveData;
  onPlay: () => void;
  onDaily: () => void;
  onArchive: () => void;
  onStats: () => void;
  onSettings: () => void;
}

export function Home({ packs, save, onPlay, onDaily, onArchive, onStats, onSettings }: HomeProps) {
  const [howTo, setHowTo] = useState(false);
  const today = dayKey();
  const daily = useMemo(() => dailyRef(packs, today), [packs, today]);
  const dailyScore = save.daily.scores[today];
  const dayStreak = liveStreak(save.daily, today);
  const rank = rankFor(save.records.lifetimePoints);
  const starTotal = Object.values(save.records.stars).reduce((n, v) => n + v, 0);
  const starMax = packs.reduce((n, p) => n + p.challenges.length * 3, 0);
  const active = packs.filter((p) => isActive(p));
  const lab = packs.filter((p) => !isActive(p));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) onPlay();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onPlay]);
  return (
    <div className="screen title home" data-testid="title">
      <div className="title-orb" aria-hidden="true">
        <span className="orb a" />
        <span className="orb b" />
        <span className="orb c" />
      </div>
      <div className="title-copy">
        <p className="eyebrow glow-cyan">Night shift · {active.length} active pools · five experiments a shift</p>
        <h1 className="logo">
          RARITY<span>LABS</span>
        </h1>
        <p className="tagline">
          Three conditions. Seven regions. Sixty seconds.
          <br />
          Name what fits, and hunt the rare ones in the overlaps.
        </p>
        <div className="title-actions">
          <button className="btn primary big play-btn" onClick={onPlay} autoFocus>
            PLAY <kbd>Enter</kbd>
          </button>
        </div>
        {daily && (
          <button className={`daily-card ${dailyScore !== undefined ? 'done' : ''}`} onClick={onDaily} aria-label="Daily experiment">
            <span className="daily-icon" aria-hidden="true">
              {dailyScore !== undefined ? '✓' : '◷'}
            </span>
            <span className="daily-text">
              <strong>Daily experiment</strong>
              <small>{dailyScore !== undefined ? `Done today: ${dailyScore} pts. Play again for fun.` : `${daily.challenge.title}. Same for everyone today.`}</small>
            </span>
            <span className="daily-streak" title="Days in a row">
              <b className="mono">{dayStreak}</b>
              <small>day streak</small>
            </span>
          </button>
        )}
        <div className="rank-card home-rank">
          <div className="rank-line">
            <span className="eyebrow">Lab rank {rank.level}</span>
            <strong>{rank.title}</strong>
            <span className="fine mono" title="Stars collected over every experiment">
              ★ {starTotal}/{starMax}
            </span>
          </div>
          <div className="rank-bar" title={rank.to === null ? 'Top rank' : `${save.records.lifetimePoints.toLocaleString('en-GB')} / ${rank.to.toLocaleString('en-GB')} points`}>
            <span style={{ width: `${Math.round(rankProgress(save.records.lifetimePoints) * 100)}%` }} />
          </div>
        </div>
        <ul className="pool-chips" aria-label="Pools in today's rotation">
          {active.map((p) => (
            <li key={p.packId}>
              <PoolBadge pack={p} />
            </li>
          ))}
          {lab.map((p) => (
            <li key={p.packId} className="in-lab" title={`${coreChallenges(p).length} of ${ACTIVE_MIN} validated experiments: not yet in PLAY rotation`}>
              <PoolBadge pack={p} small /> <small>in the lab · {coreChallenges(p).length}/{ACTIVE_MIN}</small>
            </li>
          ))}
        </ul>
        <nav className="home-nav" aria-label="More">
          <button className="btn ghost" onClick={onArchive}>
            Archive
          </button>
          <button className="btn ghost" onClick={onStats}>
            Stats
          </button>
          <button className="btn ghost" onClick={() => setHowTo((v) => !v)} aria-expanded={howTo}>
            How to play
          </button>
          <button className="btn ghost" onClick={onSettings}>
            Settings
          </button>
        </nav>
        {save.records.sessions > 0 && (
          <div className="title-records">
            <div>
              <span className="eyebrow">Best shift</span>
              <strong className="mono">{save.records.bestSession.toLocaleString('en-GB')}</strong>
            </div>
            <div>
              <span className="eyebrow">Shifts</span>
              <strong className="mono">{save.records.sessions}</strong>
            </div>
            {save.records.rarest && (
              <div>
                <span className="eyebrow">Rarest find</span>
                <strong>{save.records.rarest.name}</strong> <TierBadge tier={save.records.rarest.tier} />
              </div>
            )}
          </div>
        )}
        {howTo && <HowTo />}
      </div>
    </div>
  );
}

export function HowTo() {
  return (
    <div className="howto panel">
      <ol>
        <li>
          Each experiment shows <b className="ca">three conditions</b>, <b className="cb">one per</b> <b className="cc">circle</b>. Type any answer from the pool shown
          (a country, an animal, a food…) and press <kbd>Enter</kbd>: it lands in the region where it belongs.
        </li>
        <li>
          Deeper is richer: one circle 10, two circles 30, all three 80 points, multiplied by estimated rarity (×1 to ×5). In one-circle regions answers after the 3rd
          score half; in two-circle regions after the 4th.
        </li>
        <li>Fill every region that has members for a +100 Full Spectrum bonus.</li>
        <li>
          <b>Null claim</b> (<kbd>Shift</kbd>+<kbd>Enter</kbd>, then <kbd>1</kbd>–<kbd>7</kbd>): bet that a region is empty. +60 if it is certified empty, −60 if
          not.
        </li>
        <li>
          Beat the simulated novice, regular and expert players for <b>1–3 stars</b>. Answers in a row build a <b>streak</b> (just for fun: it does not change the
          score). End early with <kbd>Ctrl</kbd>+<kbd>Enter</kbd>.
        </li>
        <li>
          The <b>Daily experiment</b> is the same for everyone each day. Play it on consecutive days to grow your day streak. Every point you score raises your
          lab rank.
        </li>
        <li>
          Only things that are definitely outside the pool (Texas for countries, a unicorn for animals) cost 3 seconds. Typos, unknowns, VOID (uncertain facts) and
          excluded items are free.
        </li>
      </ol>
      <p className="fine">
        Rarity is <em>estimated</em>: for countries from English Wikipedia pageviews, for the curated pools from pageviews and the number of Wikipedia language
        editions. It is a familiarity proxy, not a measure of how often players recall an answer. Every pool's definition is shown in the Archive.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ Archive */

interface ArchiveProps {
  packs: ContentPack[];
  save: SaveData;
  onPlayOne: (ref: ChallengeRef) => void;
  onPlayPool: (pack: ContentPack) => void;
  onBack: () => void;
}

export function Archive({ packs, save, onPlayOne, onPlayPool, onBack }: ArchiveProps) {
  const [poolId, setPoolId] = useState(packs[0]?.packId ?? '');
  const [collection, setCollection] = useState<'core' | 'specialist'>('core');
  const pack = packs.find((p) => p.packId === poolId) ?? packs[0];
  const specialist = pack.challenges.filter((c) => c.collection === 'specialist');
  const list: Challenge[] = collection === 'core' ? coreChallenges(pack) : specialist;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);
  const active = isActive(pack);
  return (
    <div className="screen archive" data-testid="archive">
      <header className="page-head">
        <button className="btn ghost" onClick={onBack}>
          ← Home <kbd>Esc</kbd>
        </button>
        <h2>Archive</h2>
      </header>
      <div className="tabs" role="tablist" aria-label="Pools">
        {packs.map((p) => (
          <button
            key={p.packId}
            role="tab"
            aria-selected={p.packId === pack.packId}
            className={`tab ${p.packId === pack.packId ? 'on' : ''}`}
            style={{ ['--pool' as string]: accentOf(p) }}
            onClick={() => {
              setPoolId(p.packId);
              setCollection('core');
            }}
          >
            {poolTitle(p)} <small>{coreChallenges(p).length}</small>
          </button>
        ))}
      </div>
      <section className="panel pool-info">
        <p>
          <PoolBadge pack={pack} /> {pack.pool.definition}
        </p>
        <p className="fine">
          {pack.entities.length} answers · {coreChallenges(pack).length} validated experiments
          {active ? ' · in PLAY rotation' : ` · in the lab: joins PLAY rotation at ${ACTIVE_MIN} experiments`}. Rarity basis: {pack.rarity.basis}
        </p>
        <div className="title-actions">
          <button className="btn primary" onClick={() => onPlayPool(pack)}>
            Play a {poolTitle(pack)} shift
          </button>
          {specialist.length > 0 && (
            <div className="seg" role="group" aria-label="Collection">
              <button className={collection === 'core' ? 'on' : ''} aria-pressed={collection === 'core'} onClick={() => setCollection('core')}>
                Core
              </button>
              <button className={collection === 'specialist' ? 'on' : ''} aria-pressed={collection === 'specialist'} onClick={() => setCollection('specialist')}>
                Specialist <small>{specialist.length}</small>
              </button>
            </div>
          )}
        </div>
        {collection === 'specialist' && (
          <p className="fine">Specialist experiments use economic and membership data (income groups, OECD, OIC). They never appear in PLAY.</p>
        )}
      </section>
      <ol className="archive-list">
        {list.map((c) => {
          const best = save.records.bestRound[c.id];
          const stars = (save.records.stars[c.id] ?? 0) as 0 | 1 | 2 | 3;
          return (
            <li key={c.id}>
              <button className="archive-item" onClick={() => onPlayOne({ pack, challenge: c })} aria-label={`Play ${c.id}: ${c.title}`}>
                <span className="mono exp-id">{c.id}</span>
                <span className="exp-title">{c.title}</span>
                <span className={`diff ${c.difficulty}`}>{c.difficulty}</span>
                <span className={`arch-stars ${stars ? 'on' : ''}`} aria-label={`${stars} stars`}>
                  {starsText(stars)}
                </span>
                <span className="mono best">{best !== undefined ? best : '—'}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ Stats */

export function Stats({ packs, save, onBack }: { packs: ContentPack[]; save: SaveData; onBack: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);
  const rows = useMemo(
    () =>
      packs.map((p) => {
        const ids = new Set(p.challenges.map((c) => c.id));
        const bests = Object.entries(save.records.bestRound).filter(([id]) => ids.has(id));
        return {
          pack: p,
          rounds: save.records.poolRounds[p.packId] ?? 0,
          explored: bests.length,
          total: p.challenges.length,
          best: bests.reduce((m, [, v]) => Math.max(m, v), 0),
          rarest: save.records.rarestByPool[p.packId],
        };
      }),
    [packs, save.records],
  );
  return (
    <div className="screen stats" data-testid="stats">
      <header className="page-head">
        <button className="btn ghost" onClick={onBack}>
          ← Home <kbd>Esc</kbd>
        </button>
        <h2>Lab records</h2>
      </header>
      <div className="title-records">
        <div>
          <span className="eyebrow">Shifts</span>
          <strong className="mono">{save.records.sessions}</strong>
        </div>
        <div>
          <span className="eyebrow">Best shift</span>
          <strong className="mono">{save.records.bestSession.toLocaleString('en-GB')}</strong>
        </div>
        {save.records.rarest && (
          <div>
            <span className="eyebrow">Rarest find</span>
            <strong>{save.records.rarest.name}</strong> <TierBadge tier={save.records.rarest.tier} />
          </div>
        )}
      </div>
      <table className="stats-table">
        <caption className="fine">Saved on this device only. Tiers are estimates, not measured player frequency.</caption>
        <thead>
          <tr>
            <th scope="col">Pool</th>
            <th scope="col">Rounds</th>
            <th scope="col">Explored</th>
            <th scope="col">Best round</th>
            <th scope="col">Rarest find</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.pack.packId}>
              <th scope="row">
                <PoolBadge pack={r.pack} small />
              </th>
              <td className="mono">{r.rounds}</td>
              <td className="mono">
                {r.explored}/{r.total}
              </td>
              <td className="mono">{r.best || '—'}</td>
              <td>{r.rarest ? <>{r.rarest.name} <TierBadge tier={r.rarest.tier} /></> : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

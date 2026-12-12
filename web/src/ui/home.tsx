import { useEffect, useMemo, useState } from 'react';
import { ACTIVE_MIN, coreChallenges, isActive, poolTitle, type ChallengeRef } from '../engine/pack';
import type { Challenge, ContentPack } from '../engine/types';
import { dayKey, liveStreak, rankFor, rankProgress, starsText } from '../engine/progress';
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
  onClassic: () => void;
  onDaily: () => void;
  onArchive: () => void;
  onStats: () => void;
  onSettings: () => void;
}

export function Home({ packs, save, onPlay, onClassic, onDaily, onArchive, onStats, onSettings }: HomeProps) {
  const [howTo, setHowTo] = useState(false);
  const today = dayKey();
  const dailyScore = save.daily.scores[today];
  const dayStreak = liveStreak(save.daily, today);
  const rank = rankFor(save.records.lifetimePoints);
  const starTotal = Object.values(save.records.stars).reduce((n, v) => n + v, 0);
  const starMax = packs.reduce((n, p) => n + p.challenges.length * 3, 0);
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
        <h1 className="logo">
          RARITY<span>LABS</span>
        </h1>
        <p className="tagline">Seven quick prompts. Thirty seconds each. Rare answers win.</p>
        <div className="title-actions">
          <button className="btn primary big play-btn" onClick={onPlay} autoFocus>
            PLAY <kbd>Enter</kbd>
          </button>
        </div>
        {(
          <button className={`daily-card ${dailyScore !== undefined ? 'done' : ''}`} onClick={onDaily} aria-label="Daily challenge">
            <span className="daily-icon" aria-hidden="true">
              {dailyScore !== undefined ? '✓' : '◷'}
            </span>
            <span className="daily-text">
              <strong>Daily challenge</strong>
              <small>{dailyScore !== undefined ? `Done today: ${dailyScore} pts. Play again for fun.` : 'Seven prompts, the same for everyone today.'}</small>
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
          {packs.map((p) => (
            <li key={p.packId}>
              <PoolBadge pack={p} />
            </li>
          ))}
        </ul>
        <nav className="home-nav" aria-label="More">
          <button className="btn ghost classic-btn" onClick={onClassic}>
            Classic
          </button>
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
          <b>Quickfire</b> (PLAY): seven prompts such as <em>Name foods: Often green + Originally from Asia</em>. You get thirty seconds for each. Type as many
          answers as you can, pressing <kbd>Enter</kbd> after each.
        </li>
        <li>Rare answers win: common 10, uncommon 20, rare 40, exotic 70, legendary 100. At the end you see the rare ones you missed.</li>
        <li>Wrong answers are free. Only answers from outside the category (Texas for countries) cost 3 seconds.</li>
        <li>
          <b>Classic</b>: three conditions on a Venn diagram, sixty seconds. Overlaps score more.
        </li>
      </ol>
      <p className="fine">Rarity is estimated from Wikipedia readership: a familiarity guess, not a measure of how often players recall an answer.</p>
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

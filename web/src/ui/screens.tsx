import { useEffect, useMemo, useState } from 'react';
import { ChallengeView, factText } from '../engine/challenge';
import type { RoundSummary } from '../engine/round';
import type { ChallengeRef } from '../engine/pack';
import { REGIONS, type Challenge, type ContentPack, type Entity, type Region, type Tier } from '../engine/types';
import { sfx } from './audio';
import type { Flag, SaveData } from './storage';
import { useTween } from './hooks';
import { Venn, type ChipData } from './Venn';

const TIER_LABEL: Record<Tier, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', exotic: 'Exotic', anomaly: 'Anomaly' };

export function TierBadge({ tier }: { tier: Tier }) {
  return (
    <span className={`tier-badge tier-${tier}`}>
      {TIER_LABEL[tier]} <small>est.</small>
    </span>
  );
}

/* ------------------------------------------------------------------ Title */

export function Title({ save, onStart, onSettings }: { save: SaveData; onStart: () => void; onSettings: () => void }) {
  const [howTo, setHowTo] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) onStart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);
  return (
    <div className="screen title" data-testid="title">
      <div className="title-orb" aria-hidden="true">
        <span className="orb a" />
        <span className="orb b" />
        <span className="orb c" />
      </div>
      <div className="title-copy">
        <p className="eyebrow glow-cyan">Night shift · Countries pool · v0.1</p>
        <h1 className="logo">
          RARITY<span>LABS</span>
        </h1>
        <p className="tagline">
          Three conditions. Seven regions. Sixty seconds.
          <br />
          Name the countries that fit, and hunt the rare ones in the overlaps.
        </p>
        <div className="title-actions">
          <button className="btn primary big" onClick={onStart} autoFocus>
            Start shift <kbd>Enter</kbd>
          </button>
          <button className="btn ghost" onClick={() => setHowTo((v) => !v)} aria-expanded={howTo}>
            How to play
          </button>
          <button className="btn ghost" onClick={onSettings}>
            Settings
          </button>
        </div>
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

function HowTo() {
  return (
    <div className="howto panel">
      <ol>
        <li>
          Each experiment shows <b className="ca">three conditions</b>, <b className="cb">one per</b> <b className="cc">circle</b>. Type any country and press{' '}
          <kbd>Enter</kbd>: it lands in the region where it belongs.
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
          Only things that are definitely not countries (Texas, Paris…) cost 3 seconds. Typos, unknowns, VOID (uncertain data) and excluded places (Kosovo, Scotland…)
          are free.
        </li>
      </ol>
      <p className="fine">
        Rarity is <em>estimated</em> from English Wikipedia pageviews of each country's article. It is a familiarity proxy, not a measure of how often players recall
        an answer. Pool: 193 UN member states plus the Holy See and Palestine.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ Intro */

export function Intro({ challenge, index, total, onGo }: { challenge: Challenge; index: number; total: number; onGo: () => void }) {
  const [left, setLeft] = useState(3);
  useEffect(() => {
    sfx.start();
    const t = window.setInterval(() => setLeft((l) => l - 1), 1000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onGo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [onGo]);
  useEffect(() => {
    if (left <= 0) onGo();
  }, [left, onGo]);
  return (
    <div className="screen intro" data-testid="intro">
      <p className="eyebrow">
        Experiment {index + 1} of {total} · <span className={`diff ${challenge.difficulty}`}>{challenge.difficulty}</span>
      </p>
      <h2 className="intro-title">Reagents loaded</h2>
      <div className="reagent-cards">
        {challenge.reagents.map((r, i) => (
          <div key={r.id} className={`reagent-card ${['a', 'b', 'c'][i]}`} style={{ animationDelay: `${i * 140}ms` }}>
            <span className="rc-letter">{'ABC'[i]}</span>
            <strong>{r.label}</strong>
            <p>{r.detail}</p>
          </div>
        ))}
      </div>
      <div className="countdown mono" aria-live="polite">
        {Math.max(left, 1)}
      </div>
      <button className="btn ghost" onClick={onGo}>
        Skip <kbd>Enter</kbd>
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ Recap */

interface RecapProps {
  pack: ContentPack;
  summary: RoundSummary;
  index: number;
  total: number;
  patterns: boolean;
  flags: Flag[];
  onFlag: (f: Flag) => void;
  onNext: () => void;
}

export function Recap({ pack, summary, index, total, patterns, flags, onFlag, onNext }: RecapProps) {
  const ch = pack.challenges.find((c) => c.id === summary.challengeId)!;
  const view = useMemo(() => new ChallengeView(pack, ch), [pack, ch]);
  const ents = useMemo(() => new Map(pack.entities.map((e) => [e.id, e])), [pack]);
  const found = new Set(summary.placed.map((p) => p.entity.id));
  const [flagFor, setFlagFor] = useState<string | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (summary.nullClaim) sfx.verdict(summary.nullClaim.verdict === 'confirmed' ? true : summary.nullClaim.verdict === 'refuted' ? false : null);
  }, [summary]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLButtonElement)) onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onNext]);

  // ghost tags: the rarest missed members of each region (two per region at most)
  const ghosts: ChipData[] = [];
  for (const r of REGIONS) {
    view.regions[r]
      .filter((id) => !found.has(id))
      .map((id) => ents.get(id)!)
      .sort((a, b) => a.pct - b.pct)
      .slice(0, r.length === 1 ? 2 : 1)
      .forEach((e) => ghosts.push({ entity: e, region: r, ghost: true }));
  }
  const chips: ChipData[] = [...summary.placed.map((p) => ({ entity: p.entity, region: p.region, points: p.points })), ...ghosts];
  const counts = Object.fromEntries(REGIONS.map((r) => [r, summary.placed.filter((p) => p.region === r).length])) as Record<Region, number>;
  const totals = Object.fromEntries(REGIONS.map((r) => [r, view.regions[r].length])) as Record<Region, number>;
  const answerSum = summary.placed.reduce((s, p) => s + p.points, 0);
  const rarest = [...summary.placed].sort((a, b) => a.entity.pct - b.entity.pct)[0];
  const shown = useTween(summary.score.points, 900);
  const flagged = (input: string) => flags.some((f) => f.challengeId === ch.id && f.input === input);
  const voidEntries = Object.entries(ch.voids).map(([id, reason]) => ({ e: ents.get(id)!, reason }));
  const flaggable = summary.log.filter((l) => l.input && ['PLACED', 'OUTSIDE', 'VOID', 'UNRESOLVED', 'DECOY_VERIFIED', 'EXCLUDED_BY_POLICY'].includes(l.outcome));

  return (
    <div className="screen recap" data-testid="recap">
      <header className="recap-head">
        <div>
          <p className="eyebrow">
            Experiment {index + 1}/{total} complete
          </p>
          <h2>{ch.title}</h2>
        </div>
        <div className="recap-score">
          <span className="eyebrow">Round score</span>
          <strong className="mono">{Math.round(shown).toLocaleString('en-GB')}</strong>
        </div>
      </header>
      <main className="recap-main">
        <section className="recap-venn">
          <Venn
            chips={chips}
            counts={counts}
            totals={totals}
            certified={ch.certifiedEmpty}
            claimed={summary.nullClaim ? { region: summary.nullClaim.region, verdict: summary.nullClaim.verdict } : null}
            patterns={patterns}
            labels={[ch.reagents[0].label, ch.reagents[1].label, ch.reagents[2].label]}
          />
          <p className="legend">
            <span className="lg solid" /> logged <span className="lg ghost" /> rarest missed <span className="lg cert" /> certified empty
          </p>
        </section>
        <aside className="recap-side">
          <div className="breakdown panel">
            <Row label={`${summary.placed.length} specimens placed`} value={answerSum} />
            {summary.score.full_spectrum && <Row label="Full Spectrum" value={summary.score.full_spectrum_bonus} accent="spectrum" />}
            {summary.nullClaim && (
              <Row
                label={`Null claim on ${summary.nullClaim.region}: ${summary.nullClaim.verdict}`}
                value={summary.nullClaim.points}
                accent={summary.nullClaim.verdict}
              />
            )}
            {summary.decoys > 0 && <Row label={`${summary.decoys} decoy${summary.decoys > 1 ? 's' : ''}`} value={`−${summary.score.time_penalty_seconds}s`} />}
            <Row label="Total" value={summary.score.points} strong />
            {rarest && (
              <p className="rarest">
                Rarest find: <strong>{rarest.entity.name}</strong> <TierBadge tier={rarest.entity.tier} />
              </p>
            )}
            {summary.nullClaim?.verdict === 'inconclusive' && <p className="fine">Inconclusive: that region could not be certified either way, so the claim scores 0.</p>}
          </div>

          <button className="btn primary big next" onClick={onNext} autoFocus>
            {index + 1 < total ? 'Next experiment' : 'Shift report'} <kbd>Enter</kbd>
          </button>

          {voidEntries.length > 0 && (
            <div className="panel voids">
              <h3>VOID in this experiment</h3>
              <p className="fine">Not scored and never penalised: the data is too close to call.</p>
              <ul>
                {voidEntries.map(({ e, reason }) => (
                  <li key={e.id}>
                    <strong>{e.name}</strong> {reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="panel flags">
            <h3>Disagree with a call?</h3>
            <p className="fine">Flag it. Flags are kept on this device to improve the data later.</p>
            <ul className="flag-list">
              {flaggable.slice(-10).map((l, i) => (
                <li key={`${l.input}-${i}`}>
                  <span className={`log-tag o-${l.outcome}`}>{l.outcome === 'DECOY_VERIFIED' ? 'DECOY' : l.outcome === 'EXCLUDED_BY_POLICY' ? 'POLICY' : l.outcome}</span>
                  <span className="flag-name">
                    {l.entity?.name ?? l.input}
                    {l.entity && <small> {ch.reagents.map((r) => factText(r, l.entity as Entity)).join(' · ')}</small>}
                  </span>
                  {flagged(l.input) ? (
                    <span className="flagged">flagged</span>
                  ) : (
                    <button className="btn tiny" onClick={() => setFlagFor(l.input)}>
                      Flag
                    </button>
                  )}
                  {flagFor === l.input && (
                    <form
                      className="flag-form"
                      onSubmit={(ev) => {
                        ev.preventDefault();
                        onFlag({
                          challengeId: ch.id,
                          packVersion: pack.version,
                          input: l.input,
                          outcome: l.outcome,
                          entityId: l.entity?.id,
                          note: note.trim(),
                          at: new Date().toISOString(),
                        });
                        setFlagFor(null);
                        setNote('');
                      }}
                    >
                      <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is wrong? (optional)" aria-label="Flag note" />
                      <button className="btn tiny primary" type="submit">
                        Save
                      </button>
                    </form>
                  )}
                </li>
              ))}
              {flaggable.length === 0 && <li className="fine">Nothing to flag.</li>}
            </ul>
          </div>
        </aside>
      </main>
    </div>
  );
}

function Row({ label, value, strong, accent }: { label: string; value: number | string; strong?: boolean; accent?: string }) {
  return (
    <div className={`brow ${strong ? 'strong' : ''} ${accent ? `acc-${accent}` : ''}`}>
      <span>{label}</span>
      <span className="mono">{typeof value === 'number' ? `${value > 0 && !strong ? '+' : ''}${value}` : value}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ Results */

interface ResultsProps {
  refs: ChallengeRef[];
  summaries: RoundSummary[];
  previousBest: number;
  flagsCount: number;
  onAgain: () => void;
  onTitle: () => void;
  onExportFlags: () => void;
}

export function Results({ refs, summaries, previousBest, flagsCount, onAgain, onTitle, onExportFlags }: ResultsProps) {
  const total = summaries.reduce((s, r) => s + r.score.points, 0);
  const shown = useTween(total, 1400);
  const record = total > previousBest;
  const all = summaries.flatMap((s) => s.placed.map((p) => ({ ...p, ch: s.challengeId })));
  const rarest = [...all].sort((a, b) => a.entity.pct - b.entity.pct).filter((p, i, arr) => arr.findIndex((q) => q.entity.id === p.entity.id) === i).slice(0, 3);
  const tiers = all.reduce<Record<string, number>>((acc, p) => ((acc[p.entity.tier] = (acc[p.entity.tier] ?? 0) + 1), acc), {});
  useEffect(() => {
    if (record) sfx.fullSpectrum();
  }, [record]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) onAgain();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onAgain]);
  return (
    <div className="screen results" data-testid="results">
      <p className="eyebrow">Shift report</p>
      <h2 className={`final mono ${record ? 'record' : ''}`}>{Math.round(shown).toLocaleString('en-GB')}</h2>
      {record ? <p className="record-badge">New personal best</p> : previousBest > 0 && <p className="fine">Personal best {previousBest.toLocaleString('en-GB')}</p>}
      <div className="results-grid">
        <div className="panel">
          <h3>Experiments</h3>
          <ol className="exp-list">
            {summaries.map((s) => {
              const c = refs.find((r) => r.challenge.id === s.challengeId)!.challenge;
              return (
                <li key={s.challengeId}>
                  <span className="exp-title">{c.title}</span>
                  <span className="mono">{s.score.points}</span>
                  <span className="exp-tags">
                    {s.score.full_spectrum && <b className="t-spec">FULL SPECTRUM</b>}
                    {s.nullClaim && <b className={`t-null ${s.nullClaim.verdict}`}>NULL {s.nullClaim.verdict}</b>}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        <div className="panel">
          <h3>Rarest finds</h3>
          {rarest.length ? (
            <ol className="rare-list">
              {rarest.map((p) => (
                <li key={`${p.ch}-${p.entity.id}`}>
                  <strong>{p.entity.name}</strong> <TierBadge tier={p.entity.tier} />
                </li>
              ))}
            </ol>
          ) : (
            <p className="fine">No specimens logged this shift.</p>
          )}
          <div className="tier-bars">
            {(['common', 'uncommon', 'rare', 'exotic', 'anomaly'] as Tier[]).map((t) => (
              <div key={t} className={`tier-bar tier-${t}`}>
                <span>{TIER_LABEL[t]}</span>
                <b className="mono">{tiers[t] ?? 0}</b>
              </div>
            ))}
          </div>
          <p className="fine">Tiers are estimates from Wikipedia pageviews, not player recall.</p>
        </div>
      </div>
      <div className="title-actions">
        <button className="btn primary big" onClick={onAgain} autoFocus>
          New shift <kbd>Enter</kbd>
        </button>
        <button className="btn ghost" onClick={onTitle}>
          Title
        </button>
        {flagsCount > 0 && (
          <button className="btn ghost" onClick={onExportFlags}>
            Export {flagsCount} flag{flagsCount > 1 ? 's' : ''}
          </button>
        )}
      </div>
    </div>
  );
}

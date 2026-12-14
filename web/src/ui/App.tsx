import { useCallback, useEffect, useMemo, useState } from 'react';
import { PACKS, findChallenge, validatePacks, type ChallengeRef } from '../engine/pack';
import { Resolver } from '../engine/resolver';
import type { RoundSummary } from '../engine/round';
import { dailyRef, dayKey, liveStreak, recordDaily, starsFor, streaks } from '../engine/progress';
import { pickMixedSession, pickSession } from '../engine/session';
import type { ContentPack } from '../engine/types';
import { sfx } from './audio';
import { useSystemReducedMotion, useVisualViewport } from './hooks';
import { Archive, Home, Stats } from './home';
import { Play } from './Play';
import { Recap, Results } from './screens';
import { Settings } from './Settings';
import { SortRush } from '../modes/sortrush/SortRush';
import { HISTORY_LENGTH, defaultSave, loadSave, writeSave, type Flag, type SaveData } from './storage';

type Screen = 'title' | 'archive' | 'stats' | 'play' | 'recap' | 'results' | 'rush';

export function App({ packs = PACKS, seed }: { packs?: ContentPack[]; seed?: number }) {
  const resolvers = useMemo(() => new Map(packs.map((p) => [p.packId, new Resolver(p)])), [packs]);
  const errors = useMemo(() => validatePacks(packs), [packs]);
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<Screen>('title');
  const [session, setSession] = useState<ChallengeRef[]>([]);
  const [index, setIndex] = useState(0);
  const [summaries, setSummaries] = useState<RoundSummary[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [previousBest, setPreviousBest] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [lastStart, setLastStart] = useState<'mixed' | 'daily' | ContentPack | ChallengeRef>('mixed');
  const [lifetimeBefore, setLifetimeBefore] = useState(0);
  const [roundPrevBest, setRoundPrevBest] = useState(0);
  const [dailyDay, setDailyDay] = useState<string | null>(null);
  const systemReduced = useSystemReducedMotion();
  useVisualViewport();

  const update = useCallback((fn: (s: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = fn(prev);
      writeSave(next);
      return next;
    });
  }, []);

  const reduced = save.settings.motion === 'reduced' || (save.settings.motion === 'system' && systemReduced);
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduced);
  }, [reduced]);
  useEffect(() => {
    sfx.configure(save.settings.sound, save.settings.volume);
  }, [save.settings.sound, save.settings.volume]);

  // global mute: M when not typing, Alt+M anywhere
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement;
      if ((e.key === 'm' || e.key === 'M' || e.code === 'KeyM') && (e.altKey || (!typing && !e.ctrlKey && !e.metaKey))) {
        e.preventDefault();
        update((s) => ({ ...s, settings: { ...s.settings, sound: !s.settings.sound } }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [update]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const begin = useCallback(
    (refs: ChallengeRef[], how: 'mixed' | 'daily' | ContentPack | ChallengeRef) => {
      if (!refs.length) return;
      sfx.unlock();
      setLastStart(how);
      setDailyDay(how === 'daily' ? dayKey() : null);
      setSession(refs);
      setIndex(0);
      setSummaries([]);
      setPreviousBest(save.records.bestSession);
      setLifetimeBefore(save.records.lifetimePoints);
      sfx.start();
      setScreen('play');
    },
    [save.records.bestSession, save.records.lifetimePoints],
  );
  const newSeed = useCallback(() => seed ?? (Date.now() & 0x7fffffff), [seed]);
  /** PLAY: five experiments across every active pool, chosen by the history-aware selector. */
  const start = useCallback(() => begin(pickMixedSession(packs, newSeed(), { recent: save.recent }), 'mixed'), [begin, packs, newSeed, save.recent]);
  const playPool = useCallback(
    (pack: ContentPack) => begin(pickSession(pack, newSeed(), save.recent).map((challenge) => ({ pack, challenge })), pack),
    [begin, newSeed, save.recent],
  );
  const playOne = useCallback((ref: ChallengeRef) => begin([ref], ref), [begin]);
  /** The daily experiment: the same one for everyone today. */
  const startDaily = useCallback(() => {
    const ref = dailyRef(packs, dayKey());
    if (ref) begin([ref], 'daily');
  }, [begin, packs]);
  const again = useCallback(() => {
    if (lastStart === 'mixed' || lastStart === 'daily') start();
    else if ('challenge' in lastStart) playOne(lastStart);
    else playPool(lastStart);
  }, [lastStart, start, playOne, playPool]);


  const roundDone = useCallback(
    (summary: RoundSummary) => {
      setSummaries((prev) => [...prev, summary]);
      setRoundPrevBest(save.records.bestRound[summary.challengeId] ?? 0);
      const ref = session.find((r) => r.challenge.id === summary.challengeId);
      const stars = ref ? starsFor(ref.challenge, summary.score.points) : 0;
      const run = streaks(summary.log).best;
      update((s) => {
        const best = Math.max(s.records.bestRound[summary.challengeId] ?? 0, summary.score.points);
        const rarest = [...summary.placed].sort((a, b) => a.entity.pct - b.entity.pct)[0];
        const keep = s.records.rarest && (!rarest || s.records.rarest.pct <= rarest.entity.pct);
        const poolId = findChallenge(summary.challengeId)?.pack.packId ?? 'unknown';
        const find = rarest
          ? { id: rarest.entity.id, name: rarest.entity.name, pct: rarest.entity.pct, tier: rarest.entity.tier, challengeId: summary.challengeId, at: new Date().toISOString() }
          : null;
        const poolBest = s.records.rarestByPool[poolId];
        return {
          ...s,
          recent: [summary.challengeId, ...s.recent.filter((id) => id !== summary.challengeId)].slice(0, HISTORY_LENGTH),
          records: {
            ...s.records,
            bestRound: { ...s.records.bestRound, [summary.challengeId]: best },
            rarest: keep || !find ? s.records.rarest : find,
            poolRounds: { ...s.records.poolRounds, [poolId]: (s.records.poolRounds[poolId] ?? 0) + 1 },
            rarestByPool: find && (!poolBest || find.pct < poolBest.pct) ? { ...s.records.rarestByPool, [poolId]: find } : s.records.rarestByPool,
            stars: { ...s.records.stars, [summary.challengeId]: Math.max(s.records.stars[summary.challengeId] ?? 0, stars) },
            lifetimePoints: s.records.lifetimePoints + Math.max(0, summary.score.points),
            bestStreak: Math.max(s.records.bestStreak, run),
          },
          daily: dailyDay ? recordDaily(s.daily, dailyDay, summary.score.points) : s.daily,
        };
      });
      setScreen('recap');
    },
    [update, save.records.bestRound, session, dailyDay],
  );

  const next = useCallback(() => {
    if (index + 1 < session.length) {
      setIndex((i) => i + 1);
      sfx.start();
      setScreen('play');
    } else {
      const total = summaries.reduce((s, r) => s + r.score.points, 0);
      update((s) => ({ ...s, records: { ...s.records, sessions: s.records.sessions + 1, bestSession: Math.max(s.records.bestSession, total) } }));
      setScreen('results');
    }
  }, [index, session.length, summaries, update]);

  const addFlag = useCallback((f: Flag) => {
    update((s) => ({ ...s, flags: [...s.flags, f].slice(-500) }));
    setToast('Flag saved on this device');
  }, [update]);

  const exportFlags = useCallback(() => {
    const blob = new Blob([JSON.stringify({ packs: packs.map((p) => ({ id: p.packId, version: p.version })), flags: save.flags }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rarity-labs-flags-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [packs, save.flags]);

  if (errors.length) {
    return (
      <div className="screen title">
        <h1 className="logo">RARITY LABS</h1>
        <p>Content pack failed validation: {errors.join('; ')}</p>
      </div>
    );
  }

  const ref = session[index];
  const ch = ref?.challenge;
  const sessionScore = summaries.reduce((s, r) => s + r.score.points, 0);

  return (
    <div className={`app ${settingsOpen ? 'modal-open' : ''} ${screen === 'play' || screen === 'rush' ? 'playing' : ''}`}>
      <div className="bg-grid" aria-hidden="true" />
      <div className="bg-glow" aria-hidden="true" />
      <div className="topbar">
        <span className="brand">
          RARITY<b>LABS</b>
        </span>
        <div className="topbar-actions">
          <button
            className={`icon-btn ${save.settings.sound ? '' : 'muted'}`}
            onClick={() => update((s) => ({ ...s, settings: { ...s.settings, sound: !s.settings.sound } }))}
            aria-label={save.settings.sound ? 'Mute sound' : 'Unmute sound'}
            aria-pressed={!save.settings.sound}
            title="Sound (M)"
          >
            {save.settings.sound ? '♪' : '♪̸'}
          </button>
          <button className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings" title="Settings">
            ⚙
          </button>
        </div>
      </div>

      <div className="stage" key={`${screen}-${index}`}>
        {screen === 'title' && (
          <Home
            packs={packs}
            save={save}
            onPlay={() => setScreen('rush')}
            onClassic={start}
            onDaily={startDaily}
            onArchive={() => setScreen('archive')}
            onStats={() => setScreen('stats')}
            onSettings={() => setSettingsOpen(true)}
          />
        )}
        {screen === 'rush' && <SortRush packs={packs} seed={seed} autoStart onExit={() => setScreen('title')} />}
        {screen === 'archive' && <Archive packs={packs} save={save} onPlayOne={playOne} onPlayPool={playPool} onBack={() => setScreen('title')} />}
        {screen === 'stats' && <Stats packs={packs} save={save} onBack={() => setScreen('title')} />}
        {screen === 'play' && ch && (
          <Play
            pack={ref.pack}
            resolver={resolvers.get(ref.pack.packId)!}
            challengeId={ch.id}
            index={index}
            total={session.length}
            sessionScore={sessionScore}
            paused={settingsOpen}
            patterns={save.settings.patterns}
            onDone={roundDone}
          />
        )}
        {screen === 'recap' && summaries[index] && (
          <Recap
            pack={session[index].pack}
            summary={summaries[index]}
            index={index}
            total={session.length}
            patterns={save.settings.patterns}
            flags={save.flags}
            previousBest={roundPrevBest}
            onFlag={addFlag}
            onNext={next}
          />
        )}
        {screen === 'results' && (
          <Results
            refs={session}
            summaries={summaries}
            previousBest={previousBest}
            flagsCount={save.flags.length}
            lifetimeBefore={lifetimeBefore}
            lifetimeAfter={save.records.lifetimePoints}
            daily={dailyDay ? { day: dailyDay, streak: liveStreak(save.daily, dailyDay) } : null}
            onAgain={again}
            onTitle={() => setScreen('title')}
            onExportFlags={exportFlags}
          />
        )}
      </div>

      {settingsOpen && (
        <Settings
          settings={save.settings}
          onChange={(st) => update((s) => ({ ...s, settings: st }))}
          onClose={() => setSettingsOpen(false)}
          onClearRecords={() => {
            update((s) => ({ ...defaultSave(), settings: s.settings }));
            setToast('Local records cleared');
          }}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

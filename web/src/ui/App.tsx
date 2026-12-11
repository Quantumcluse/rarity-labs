import { useCallback, useEffect, useMemo, useState } from 'react';
import { PACK, validatePack } from '../engine/pack';
import { Resolver } from '../engine/resolver';
import type { RoundSummary } from '../engine/round';
import { pickSession } from '../engine/session';
import type { Challenge, ContentPack } from '../engine/types';
import { sfx } from './audio';
import { useSystemReducedMotion } from './hooks';
import { Play } from './Play';
import { Intro, Recap, Results, Title } from './screens';
import { Settings } from './Settings';
import { defaultSave, loadSave, writeSave, type Flag, type SaveData } from './storage';

type Screen = 'title' | 'intro' | 'play' | 'recap' | 'results';

export function App({ pack = PACK, seed }: { pack?: ContentPack; seed?: number }) {
  const resolver = useMemo(() => new Resolver(pack), [pack]);
  const errors = useMemo(() => validatePack(pack), [pack]);
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<Screen>('title');
  const [session, setSession] = useState<Challenge[]>([]);
  const [index, setIndex] = useState(0);
  const [summaries, setSummaries] = useState<RoundSummary[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [previousBest, setPreviousBest] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const systemReduced = useSystemReducedMotion();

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

  const start = useCallback(() => {
    sfx.unlock();
    const picked = pickSession(pack, seed ?? (Date.now() & 0x7fffffff), save.recent);
    setSession(picked);
    setIndex(0);
    setSummaries([]);
    setPreviousBest(save.records.bestSession);
    setScreen('intro');
  }, [pack, seed, save.recent, save.records.bestSession]);

  const go = useCallback(() => setScreen((s) => (s === 'intro' ? 'play' : s)), []);

  const roundDone = useCallback(
    (summary: RoundSummary) => {
      setSummaries((prev) => [...prev, summary]);
      update((s) => {
        const best = Math.max(s.records.bestRound[summary.challengeId] ?? 0, summary.score.points);
        const rarest = [...summary.placed].sort((a, b) => a.entity.pct - b.entity.pct)[0];
        const keep = s.records.rarest && (!rarest || s.records.rarest.pct <= rarest.entity.pct);
        return {
          ...s,
          recent: [summary.challengeId, ...s.recent.filter((id) => id !== summary.challengeId)].slice(0, 30),
          records: {
            ...s.records,
            bestRound: { ...s.records.bestRound, [summary.challengeId]: best },
            rarest: keep || !rarest
              ? s.records.rarest
              : { id: rarest.entity.id, name: rarest.entity.name, pct: rarest.entity.pct, tier: rarest.entity.tier, challengeId: summary.challengeId, at: new Date().toISOString() },
          },
        };
      });
      setScreen('recap');
    },
    [update],
  );

  const next = useCallback(() => {
    if (index + 1 < session.length) {
      setIndex((i) => i + 1);
      setScreen('intro');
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
    const blob = new Blob([JSON.stringify({ pack: pack.packId, version: pack.version, flags: save.flags }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rarity-labs-flags-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [pack, save.flags]);

  if (errors.length) {
    return (
      <div className="screen title">
        <h1 className="logo">RARITY LABS</h1>
        <p>Content pack failed validation: {errors.join('; ')}</p>
      </div>
    );
  }

  const ch = session[index];
  const sessionScore = summaries.reduce((s, r) => s + r.score.points, 0);

  return (
    <div className={`app ${settingsOpen ? 'modal-open' : ''}`}>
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
        {screen === 'title' && <Title save={save} onStart={start} onSettings={() => setSettingsOpen(true)} />}
        {screen === 'intro' && ch && <Intro challenge={ch} index={index} total={session.length} onGo={go} />}
        {screen === 'play' && ch && (
          <Play
            pack={pack}
            resolver={resolver}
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
            pack={pack}
            summary={summaries[index]}
            index={index}
            total={session.length}
            patterns={save.settings.patterns}
            flags={save.flags}
            onFlag={addFlag}
            onNext={next}
          />
        )}
        {screen === 'results' && (
          <Results
            pack={pack}
            summaries={summaries}
            previousBest={previousBest}
            flagsCount={save.flags.length}
            onAgain={start}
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

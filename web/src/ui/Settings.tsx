import { useEffect, useRef } from 'react';
import type { Settings as S } from './storage';

interface Props {
  settings: S;
  onChange: (s: S) => void;
  onClose: () => void;
  onClearRecords: () => void;
}

export function Settings({ settings, onChange, onClose, onClearRecords }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input,button,select')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
      if (e.key === 'Tab' && ref.current) {
        const items = [...ref.current.querySelectorAll<HTMLElement>('input,button,select')];
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      prev?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal panel" role="dialog" aria-modal="true" aria-labelledby="settings-title" ref={ref} onClick={(e) => e.stopPropagation()}>
        <h2 id="settings-title">Settings</h2>
        <label className="setting">
          <span>
            Sound <small>(M or Alt+M)</small>
          </span>
          <input type="checkbox" role="switch" checked={settings.sound} onChange={(e) => onChange({ ...settings, sound: e.target.checked })} />
        </label>
        <label className="setting">
          <span>Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            disabled={!settings.sound}
            onChange={(e) => onChange({ ...settings, volume: Number(e.target.value) })}
          />
        </label>
        <label className="setting">
          <span>Motion</span>
          <select value={settings.motion} onChange={(e) => onChange({ ...settings, motion: e.target.value as S['motion'] })}>
            <option value="system">Follow system</option>
            <option value="reduced">Reduced</option>
            <option value="full">Full</option>
          </select>
        </label>
        <label className="setting">
          <span>
            Pattern mode <small>(circles hatched, not just coloured)</small>
          </span>
          <input type="checkbox" role="switch" checked={settings.patterns} onChange={(e) => onChange({ ...settings, patterns: e.target.checked })} />
        </label>
        <div className="modal-actions">
          <button
            className="btn ghost danger"
            onClick={() => {
              if (window.confirm('Clear records, recent history and flags on this device?')) onClearRecords();
            }}
          >
            Clear local data
          </button>
          <button className="btn primary" onClick={onClose}>
            Done <kbd>Esc</kbd>
          </button>
        </div>
        <p className="fine">The timer pauses while this panel is open. All data stays in this browser.</p>
      </div>
    </div>
  );
}

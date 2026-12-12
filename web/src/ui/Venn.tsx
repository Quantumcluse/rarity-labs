import { useMemo, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import type { Entity, Region, Tier } from '../engine/types';
import { REGIONS } from '../engine/types';
import { CHIP, CIRCLES, R, RIM, VB, layout, maskAt, pct } from './geometry';
import { MASK_TO_REGION } from '../engine/types';

export interface ChipData {
  entity: Entity;
  region: Region;
  points?: number;
  ghost?: boolean;
  fresh?: boolean;
  decayed?: boolean;
}

interface Props {
  chips: ChipData[];
  counts: Record<Region, number>;
  totals?: Record<Region, number>;
  certified?: Region[];
  nullMode?: boolean;
  claimable?: (r: Region) => boolean;
  claimed?: { region: Region; verdict?: string } | null;
  pulse?: { region: Region; key: number; tier: Tier } | null;
  onRegion?: (r: Region) => void;
  patterns?: boolean;
  labels: [string, string, string];
  /** Play mode: no answer tags, big counts in each region, letters only on the circles (the clue bar shows the text). */
  compact?: boolean;
  /**
   * Play arena: no label rows (the clue bar names the conditions), letters on the rims, answer tags in
   * their regions with a tally and a "+n" overflow badge. CSS shows tags on a large board and the
   * tally alone on a small one.
   */
  bare?: boolean;
  children?: ReactNode;
}

export const REGION_KEYS: Record<Region, string> = { A: '1', B: '2', C: '3', AB: '4', AC: '5', BC: '6', ABC: '7' };
/** Compact tag label for long official names (display only; the full name is in the tooltip and log). */
export function shortName(name: string): string {
  if (name.length <= 12) return name;
  return name
    .replace(/^Saint /, 'St ')
    .replace(' and the ', ' & ')
    .replace(' and ', ' & ')
    .replace('Republic', 'Rep.')
    .replace('Democratic', 'Dem.')
    .replace('Central African', 'C. African')
    .replace(' Islands', ' Is.')
    .replace('Grenadines', 'Gren.')
    .replace('United Arab Emirates', 'UAE')
    .replace('United Kingdom', 'UK')
    .replace('United States', 'USA')
    .replace('Papua New Guinea', 'Papua N. Guinea')
    .replace('Bosnia & Herzegovina', 'Bosnia & Herz.')
    .replace('Trinidad & Tobago', 'Trinidad & Tob.');
}

const TIER_GLYPH: Record<Tier, string> = { common: '', uncommon: '', rare: '◆', exotic: '◆◆', anomaly: '✦' };

function RegionShape({ r, className }: { r: Region; className: string }) {
  const inside = r.split('') as ('A' | 'B' | 'C')[];
  const outside = (['A', 'B', 'C'] as const).filter((c) => !inside.includes(c));
  let node = <rect x={0} y={0} width={VB.w} height={VB.h} className={className} mask={outside.length ? `url(#not-${outside.join('')})` : undefined} />;
  for (const c of inside) node = <g clipPath={`url(#clip-${c})`}>{node}</g>;
  return node;
}

export function Venn({ chips, counts, totals, certified, nullMode, claimable, claimed, pulse, onRegion, patterns, labels, compact = false, bare = false, children }: Props) {
  const L = layout();
  const byRegion = useMemo(() => {
    const out: Record<Region, ChipData[]> = { A: [], B: [], C: [], AB: [], AC: [], BC: [], ABC: [] };
    for (const c of chips) out[c.region].push(c);
    return out;
  }, [chips]);

  const handleClick = (ev: MouseEvent<HTMLDivElement>) => {
    if (!onRegion) return;
    const rect = ev.currentTarget.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * VB.w;
    const y = ((ev.clientY - rect.top) / rect.height) * VB.h;
    const m = maskAt(x, y);
    if (m) onRegion(MASK_TO_REGION[m]);
  };

  const notMasks: string[] = ['A', 'B', 'C', 'AB', 'AC', 'BC'];

  return (
    <div className={`venn ${nullMode ? 'is-null-mode' : ''} ${patterns ? 'has-patterns' : ''} ${compact ? 'compact' : ''} ${bare ? 'bare' : ''}`}>
      {!bare && <div className="venn-labels top">
        {compact ? (
          <>
            <span className="venn-letter a" aria-hidden="true">
              A
            </span>
            <span className="venn-letter b" aria-hidden="true">
              B
            </span>
          </>
        ) : (
          <>
            <span className="reagent-label a">
              <i>A</i>
              {labels[0]}
            </span>
            <span className="reagent-label b">
              <i>B</i>
              {labels[1]}
            </span>
          </>
        )}
      </div>}
      <div className="venn-stage" onClick={handleClick} role={onRegion ? 'group' : undefined} aria-label={onRegion ? 'Venn regions' : undefined}>
        <svg viewBox={`0 0 ${VB.w} ${VB.h}`} className="venn-svg" aria-hidden="true">
          <defs>
            <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="9" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            {(['A', 'B', 'C'] as const).map((c) => (
              <radialGradient key={c} id={`grad-${c}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" className={`stop-in ${c.toLowerCase()}`} />
                <stop offset="78%" className={`stop-mid ${c.toLowerCase()}`} />
                <stop offset="100%" className={`stop-out ${c.toLowerCase()}`} />
              </radialGradient>
            ))}
            <pattern id="pat-A" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="22" className="pat-line a" />
            </pattern>
            <pattern id="pat-B" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <line x1="0" y1="0" x2="0" y2="22" className="pat-line b" />
            </pattern>
            <pattern id="pat-C" width="18" height="18" patternUnits="userSpaceOnUse">
              <circle cx="9" cy="9" r="2.6" className="pat-dot c" />
            </pattern>
            {(['A', 'B', 'C'] as const).map((c) => (
              <clipPath key={c} id={`clip-${c}`}>
                <circle cx={CIRCLES[c].cx} cy={CIRCLES[c].cy} r={R} />
              </clipPath>
            ))}
            {notMasks.map((m) => (
              <mask key={m} id={`not-${m}`}>
                <rect x={0} y={0} width={VB.w} height={VB.h} fill="white" />
                {m.split('').map((c) => (
                  <circle key={c} cx={CIRCLES[c as 'A'].cx} cy={CIRCLES[c as 'A'].cy} r={R} fill="black" />
                ))}
              </mask>
            ))}
          </defs>
          <g className="circles">
            {(['A', 'B', 'C'] as const).map((c) => (
              <circle key={c} className={`circle fill ${c.toLowerCase()}`} cx={CIRCLES[c].cx} cy={CIRCLES[c].cy} r={R} fill={`url(#grad-${c})`} />
            ))}
            {patterns &&
              (['A', 'B', 'C'] as const).map((c) => (
                <circle key={`p${c}`} className="circle pattern" cx={CIRCLES[c].cx} cy={CIRCLES[c].cy} r={R} fill={`url(#pat-${c})`} />
              ))}
          </g>
          {REGIONS.map((r) =>
            certified?.includes(r) ? <RegionShape key={`cert-${r}`} r={r} className="region-certified" /> : null,
          )}
          {nullMode && REGIONS.map((r) => <RegionShape key={`n-${r}`} r={r} className={`region-hit ${claimable?.(r) ? 'ok' : 'no'}`} />)}
          {claimed && <RegionShape r={claimed.region} className={`region-claimed ${claimed.verdict ?? 'pending'}`} />}
          {pulse && <RegionShape key={pulse.key} r={pulse.region} className={`region-pulse tier-${pulse.tier}`} />}
          <g className="rings" filter="url(#glow)">
            {(['A', 'B', 'C'] as const).map((c) => (
              <circle key={c} className={`ring ${c.toLowerCase()}`} cx={CIRCLES[c].cx} cy={CIRCLES[c].cy} r={R} />
            ))}
          </g>
        </svg>
        <div className="venn-overlay">
          {REGIONS.map((r) => {
            const slots = L.slots[r];
            const list = byRegion[r];
            const ghosts = list.filter((c) => c.ghost);
            const real = list.filter((c) => !c.ghost);
            const room = slots.length;
            const shownReal = real.slice(Math.max(0, real.length - Math.max(0, room - Math.min(ghosts.length, room))));
            const shown = [...shownReal, ...ghosts].slice(0, room);
            const hidden = list.length - shown.length;
            const count = counts[r];
            const total = totals?.[r];
            return (
              <div key={r} className={`region-layer r-${r}`}>
                {!compact && shown.map((c, i) => (
                  <div
                    key={`${c.entity.id}${c.ghost ? '-g' : ''}`}
                    className={`chip tier-${c.entity.tier} ${c.ghost ? 'ghost' : ''} ${c.fresh ? 'fresh' : ''}`}
                    style={{ ...pct(slots[i]), width: `${(CHIP.w / VB.w) * 100}%`, height: `${(CHIP.h / VB.h) * 100}%` } as CSSProperties}
                    title={`${c.entity.name} · ${c.entity.tier} (est.)${c.points !== undefined ? ` · +${c.points}` : ''}${c.ghost ? ' · missed' : ''}`}
                  >
                    <span className="chip-dot" />
                    <span className={`chip-name ${shortName(c.entity.name).length > 9 ? 'long' : ''}`}>{shortName(c.entity.name)}</span>
                    {!bare && <span className="chip-code">{c.entity.id}</span>}
                    {TIER_GLYPH[c.entity.tier] && <span className="chip-glyph">{TIER_GLYPH[c.entity.tier]}</span>}
                  </div>
                ))}
                {bare && !nullMode && count > 0 && (
                  <>
                    <div className="badge big tally" style={pct(L.anchor[r])}>
                      <b>{count}</b>
                    </div>
                    {hidden > 0 && (
                      <div className="badge more" style={pct(L.badge[r])}>
                        <small>+{hidden}</small>
                      </div>
                    )}
                  </>
                )}
                {(bare ? nullMode : count > 0 || total !== undefined || nullMode || certified?.includes(r)) && (
                  <div
                    className={`badge ${nullMode ? (claimable?.(r) ? 'claim' : 'claim off') : ''} ${certified?.includes(r) ? 'certified' : ''} ${compact ? 'big' : ''}`}
                    style={pct(compact || bare ? L.anchor[r] : L.badge[r])}
                  >
                    {nullMode ? (
                      <>
                        <b>{REGION_KEYS[r]}</b>
                        <small>{r}</small>
                      </>
                    ) : total !== undefined ? (
                      total === 0 ? (
                        <small>∅</small>
                      ) : (
                        <>
                          <b>{count}</b>
                          <small>/{total}</small>
                        </>
                      )
                    ) : (
                      <>
                        <b>{count}</b>
                        {hidden > 0 && <small>+{hidden}</small>}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {bare &&
            (['A', 'B', 'C'] as const).map((c) => (
              <span key={c} className={`rim-letter ${c.toLowerCase()}`} style={pct(RIM[c])} aria-hidden="true">
                {c}
              </span>
            ))}
          {claimed && (
            <div className={`null-stamp ${claimed.verdict ?? 'pending'}`} style={pct(L.anchor[claimed.region])}>
              NULL{claimed.verdict ? ` · ${claimed.verdict}` : ''}
            </div>
          )}
          {children}
        </div>
      </div>
      {!bare && <div className="venn-labels bottom">
        {compact ? (
          <span className="venn-letter c" aria-hidden="true">
            C
          </span>
        ) : (
          <span className="reagent-label c">
            <i>C</i>
            {labels[2]}
          </span>
        )}
      </div>}
    </div>
  );
}

import type { NullVerdict } from './scoring';
import { MASK_TO_REGION, REGIONS, type Challenge, type ContentPack, type Entity, type Reagent, type Region } from './types';

export type Placement = { kind: 'region'; region: Region; mask: number } | { kind: 'outside' } | { kind: 'void'; reason: string };

/** Decoded, query-friendly view of one challenge over the pool. */
export class ChallengeView {
  readonly challenge: Challenge;
  readonly regions: Record<Region, string[]>;
  readonly scoringRegions: Region[];
  private placement = new Map<string, Placement>();
  private masks = new Map<string, number>();

  constructor(pack: ContentPack, challenge: Challenge) {
    this.challenge = challenge;
    this.regions = { A: [], B: [], C: [], AB: [], AC: [], BC: [], ABC: [] };
    pack.entities.forEach((e, i) => {
      const cell = challenge.cells[i];
      if (cell === 'v') {
        this.placement.set(e.id, { kind: 'void', reason: challenge.voids[e.id] ?? 'uncertain' });
      } else {
        const mask = Number(cell);
        this.masks.set(e.id, mask);
        if (mask === 0) this.placement.set(e.id, { kind: 'outside' });
        else {
          const region = MASK_TO_REGION[mask];
          this.placement.set(e.id, { kind: 'region', region, mask });
          this.regions[region].push(e.id);
        }
      }
    });
    this.scoringRegions = REGIONS.filter((r) => this.regions[r].length > 0);
  }

  place(id: string): Placement {
    return this.placement.get(id) ?? { kind: 'outside' };
  }

  /** Per reagent: did the entity satisfy it? (undefined for VOID entities) */
  passes(id: string): [boolean, boolean, boolean] | undefined {
    const m = this.masks.get(id);
    if (m === undefined) return undefined;
    return [(m & 1) > 0, (m & 2) > 0, (m & 4) > 0];
  }

  /** R8: confirmed only against a certified-empty region. */
  nullVerdict(region: Region): NullVerdict {
    if (this.challenge.certifiedEmpty.includes(region)) return 'confirmed';
    if (this.regions[region].length > 0) return 'refuted';
    return 'inconclusive';
  }
}

export function formatPopulation(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} bn`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e8 ? 0 : n >= 1e7 ? 1 : 2)} M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)} k`;
  return `${n}`;
}

const INCOME_TEXT = { high: 'high-income', upper_middle: 'upper-middle-income', lower_middle: 'lower-middle-income', low: 'low-income' } as const;

export function formatArea(km2: number): string {
  if (km2 >= 1e6) return `${(km2 / 1e6).toFixed(2)} M`;
  if (km2 >= 1e4) return `${Math.round(km2 / 1e3)} k`;
  if (km2 >= 10) return Math.round(km2).toLocaleString('en-US');
  return km2.toFixed(2);
}

/** Short human-readable value of the fact a reagent tests, for recaps and explanations. */
export function factText(reagent: Reagent, e: Entity): string {
  const f = e.facts;
  if (reagent.yes) {
    const v = f[reagent.field];
    return v === null || v === undefined ? `${reagent.label.toLowerCase()}: uncertain` : v ? reagent.yes : (reagent.no ?? '');
  }
  switch (reagent.field) {
    case 'continent':
      return f.continent;
    case 'subregion':
      return f.subregion;
    case 'population':
      return `pop. ${formatPopulation(f.population)}${f.reliability === 'low' ? ' (uncertain est.)' : ''}`;
    case 'density':
      return `${f.density.toFixed(f.density < 10 ? 1 : 0)} per km²`;
    case 'median_age':
      return `median age ${f.medianAge.toFixed(1)}`;
    case 'growth_rate':
      return `${f.growth > 0 ? '+' : ''}${f.growth.toFixed(2)}% a year`;
    case 'capital_lats':
      return `capital: ${f.capitals}`;
    case 'landlocked':
      return f.landlocked ? 'landlocked' : 'has a sea coast';
    case 'island':
      return f.island === null ? 'island status unclear' : f.island ? 'island country' : 'has mainland territory';
    case 'drives_left':
      return f.drivesLeft ? 'drives on the left' : 'drives on the right';
    case 'eu_member':
      return f.eu ? 'EU member' : 'not in the EU';
    case 'nato_member':
      return f.nato ? 'NATO member' : 'not in NATO';
    case 'commonwealth_member':
      return f.commonwealth ? 'Commonwealth member' : 'not in the Commonwealth';
    case 'uses_euro':
      return f.euro ? 'uses the euro' : 'own currency';
    case 'income_group':
      return f.incomeGroup === null ? 'not classified by the World Bank' : `${INCOME_TEXT[f.incomeGroup]} economy`;
    case 'surface_area':
      return f.area === null ? 'area unknown' : `${formatArea(f.area)} km²`;
    case 'forest_pct':
      return f.forest === null ? 'forest cover unknown' : `forest ${f.forest.toFixed(0)}% of land`;
    case 'tfr':
      return `fertility ${f.fertility.toFixed(2)}${f.reliability === 'low' ? ' (uncertain est.)' : ''}`;
    case 'life_expectancy':
      return `life expectancy ${f.lifeExpectancy.toFixed(1)}${f.reliability === 'low' ? ' (uncertain est.)' : ''}`;
    case 'sex_ratio':
      return `${f.sexRatio.toFixed(1)} men per 100 women`;
    case 'monarchy':
      return f.monarchy ? 'monarchy' : 'republic or other';
    case 'oecd_member':
      return f.oecd ? 'OECD member' : 'not in the OECD';
    case 'arab_league_member':
      return f.arabLeague ? 'Arab League member' : 'not in the Arab League';
    case 'oic_member':
      return f.oic ? 'OIC member' : 'not in the OIC';
    default:
      return '';
  }
}

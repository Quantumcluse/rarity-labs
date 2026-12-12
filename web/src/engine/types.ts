export type Tier = 'common' | 'uncommon' | 'rare' | 'exotic' | 'anomaly';
export type Region = 'A' | 'B' | 'C' | 'AB' | 'AC' | 'BC' | 'ABC';
export const REGIONS: Region[] = ['A', 'B', 'C', 'AB', 'AC', 'BC', 'ABC'];
export const MASK_TO_REGION: Record<number, Region> = { 1: 'A', 2: 'B', 4: 'C', 3: 'AB', 5: 'AC', 6: 'BC', 7: 'ABC' };
export const REGION_TO_MASK: Record<Region, number> = { A: 1, B: 2, C: 4, AB: 3, AC: 5, BC: 6, ABC: 7 };
export const TIERS: Tier[] = ['common', 'uncommon', 'rare', 'exotic', 'anomaly'];

export interface EntityFacts {
  continent: string;
  subregion: string;
  landlocked: boolean;
  island: boolean | null;
  population: number;
  density: number;
  medianAge: number;
  growth: number;
  capitals: string;
  capitalLats: number[];
  drivesLeft: boolean | null;
  eu: boolean;
  nato: boolean;
  commonwealth: boolean;
  euro: boolean;
  fertility: number;
  lifeExpectancy: number;
  sexRatio: number;
  incomeGroup: 'high' | 'upper_middle' | 'lower_middle' | 'low' | null;
  area: number | null;
  forest: number | null;
  monarchy: boolean;
  oecd: boolean;
  arabLeague: boolean;
  oic: boolean;
  reliability: 'normal' | 'low';
}

export interface Entity {
  id: string;
  name: string;
  keys: string[];
  pct: number;
  tier: Tier;
  views: number;
  facts: EntityFacts;
}

export interface Reagent {
  id: string;
  family: string;
  label: string;
  short: string;
  kind: 'category' | 'bool' | 'numeric' | 'capital';
  field: string;
  op: string;
  value: string | number | boolean;
  unit: string;
  detail: string;
}

export interface Challenge {
  id: string;
  key: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  reagents: [Reagent, Reagent, Reagent];
  cells: string;
  voids: Record<string, string>;
  certifiedEmpty: Region[];
  regionCounts: Record<Region, number>;
}

export interface ScoringConfig {
  tier_points: [number, number, number];
  multipliers: Record<Tier, number>;
  single_full_count: number;
  double_full_count: number;
  decay: number;
  full_spectrum_bonus: number;
  null_confirmed: number;
  null_refuted: number;
  decoy_penalty_seconds: number;
  round_seconds: number;
  unresolved_free: number;
  cooldown_ms: number;
  max_submissions: number;
}

export interface Decoy {
  label: string;
  kind: string;
  keys: string[];
}

export interface PolicyItem {
  label: string;
  reason: string;
  keys: string[];
}

export interface ContentPack {
  schema: number;
  packId: string;
  version: string;
  hash: string;
  pool: { name: string; size: number; definition: string };
  rarity: { basis: string; thresholds: Record<string, number> };
  scoring: ScoringConfig;
  entities: Entity[];
  decoys: Decoy[];
  policy: PolicyItem[];
  challenges: Challenge[];
}

/** Sort Rush records, kept apart from the main save (own localStorage key). */
export const RUSH_KEY = 'rarity-labs-sortrush';

export interface RushSave {
  best: number;
  bestCombo: number;
  runs: number;
  /** Lab Collection: every specimen ever sorted correctly, as "pool:entityId". */
  found: string[];
}

export function loadRushSave(): RushSave {
  const empty: RushSave = { best: 0, bestCombo: 0, runs: 0, found: [] };
  try {
    const raw = localStorage.getItem(RUSH_KEY);
    if (!raw) return empty;
    const v = JSON.parse(raw) as Partial<RushSave>;
    return {
      best: Number.isFinite(v.best) ? Number(v.best) : 0,
      bestCombo: Number.isFinite(v.bestCombo) ? Number(v.bestCombo) : 0,
      runs: Number.isFinite(v.runs) ? Number(v.runs) : 0,
      found: Array.isArray(v.found) ? v.found.filter((x): x is string => typeof x === 'string') : [],
    };
  } catch {
    return empty;
  }
}

export function writeRushSave(s: RushSave): void {
  try {
    localStorage.setItem(RUSH_KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: records just don't persist */
  }
}

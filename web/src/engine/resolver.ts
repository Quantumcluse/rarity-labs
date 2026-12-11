import { doubleMetaphone } from 'double-metaphone';
import { damerauLevenshtein, fuzzyBudget, normalize } from './normalize';
import type { ContentPack } from './types';

export type Resolution =
  | { kind: 'entity'; id: string; stage: 'exact' | 'typo' | 'phonetic' }
  | { kind: 'ambiguous'; ids: string[] }
  | { kind: 'decoy'; label: string; what: string }
  | { kind: 'policy'; label: string; reason: string }
  | { kind: 'unresolved' };

interface KeyEntry {
  compact: string;
  ids: string[];
}

/**
 * Pool-scoped entity resolution. Stages, in order:
 *  1. exact normalised key (pool)   2. decoy key   3. policy key
 *  4. typo match: Damerau-Levenshtein within a length-based budget, unique best entity
 *  5. sound-alike (Double Metaphone), only when 1-4 failed, guarded by first letter and distance
 * Stages 1-4 mirror pipeline/rarity_pipeline/resolver_ref.py (golden fixtures).
 */
export class Resolver {
  private pool = new Map<string, string[]>();
  private decoys = new Map<string, { label: string; what: string }>();
  private policy = new Map<string, { label: string; reason: string }>();
  private entries: KeyEntry[] = [];
  private phonetic = new Map<string, Set<string>>();

  constructor(pack: ContentPack) {
    for (const e of pack.entities) {
      for (const k of e.keys) {
        const ids = this.pool.get(k) ?? [];
        if (!ids.includes(e.id)) ids.push(e.id);
        this.pool.set(k, ids);
      }
    }
    for (const [k, ids] of this.pool) {
      ids.sort();
      this.entries.push({ compact: k.replace(/ /g, ''), ids });
      if (ids.length === 1) {
        for (const code of doubleMetaphone(k.replace(/ /g, ''))) {
          if (!code) continue;
          const set = this.phonetic.get(code) ?? new Set<string>();
          set.add(ids[0]);
          this.phonetic.set(code, set);
        }
      }
    }
    for (const d of pack.decoys) for (const k of d.keys) this.decoys.set(k, { label: d.label, what: d.kind });
    for (const p of pack.policy) for (const k of p.keys) this.policy.set(k, { label: p.label, reason: p.reason });
  }

  resolve(text: string): Resolution {
    const key = normalize(text);
    if (!key) return { kind: 'unresolved' };
    const exact = this.pool.get(key);
    if (exact) return exact.length === 1 ? { kind: 'entity', id: exact[0], stage: 'exact' } : { kind: 'ambiguous', ids: [...exact] };
    const decoy = this.decoys.get(key);
    if (decoy) return { kind: 'decoy', ...decoy };
    const pol = this.policy.get(key);
    if (pol) return { kind: 'policy', ...pol };

    const compact = key.replace(/ /g, '');
    const budget = fuzzyBudget(compact.length);
    if (budget === 0) return { kind: 'unresolved' };
    const best = new Map<string, number>();
    for (const entry of this.entries) {
      if (Math.abs(entry.compact.length - compact.length) > budget) continue;
      const d = damerauLevenshtein(compact, entry.compact);
      if (d <= budget) {
        for (const id of entry.ids) if (d < (best.get(id) ?? 99)) best.set(id, d);
      }
    }
    if (best.size > 0) {
      const d1 = Math.min(...best.values());
      const top = [...best].filter(([, d]) => d === d1).map(([id]) => id).sort();
      if (top.length === 1) return { kind: 'entity', id: top[0], stage: 'typo' };
      if (top.length <= 3) return { kind: 'ambiguous', ids: top };
      return { kind: 'unresolved' };
    }
    return this.phoneticMatch(compact, budget);
  }

  private phoneticMatch(compact: string, budget: number): Resolution {
    if (compact.length < 5) return { kind: 'unresolved' };
    const candidates = new Set<string>();
    for (const code of doubleMetaphone(compact)) {
      if (!code) continue;
      for (const id of this.phonetic.get(code) ?? []) candidates.add(id);
    }
    // guard: same first letter and at most one edit beyond the typo budget, against some key
    const ok = [...candidates].filter((id) =>
      this.entries.some(
        (e) => e.ids.length === 1 && e.ids[0] === id && e.compact[0] === compact[0] && damerauLevenshtein(compact, e.compact) <= budget + 1,
      ),
    );
    if (ok.length === 1) return { kind: 'entity', id: ok[0], stage: 'phonetic' };
    return { kind: 'unresolved' };
  }
}

/**
 * Text normalisation. Must match pipeline/rarity_pipeline/normalize.py exactly
 * (verified by content/fixtures/normalize_cases.json).
 */
const APOS = /['’‘`´.]/g;
const NON_ALNUM = /[^a-z0-9]+/g;
const COMBINING = /\p{M}/gu;

export function normalize(text: string): string {
  let s = text.normalize('NFKD').replace(COMBINING, '');
  s = s.toLowerCase().replace(/&/g, ' and ');
  s = s.replace(APOS, '');
  s = s.replace(NON_ALNUM, ' ').trim();
  if (s.startsWith('the ')) s = s.slice(4);
  return s;
}

/** Optimal string alignment distance (adjacent transpositions count as one edit). */
export function damerauLevenshtein(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;
  let prev2: number[] | null = null;
  let prev: number[] = Array.from({ length: lb + 1 }, (_, j) => j);
  for (let i = 1; i <= la; i++) {
    const cur: number[] = new Array(lb + 1).fill(0);
    cur[0] = i;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
      }
    }
    prev2 = prev;
    prev = cur;
  }
  return prev[lb];
}

/** Maximum edit distance accepted for an input of this (space-free) length. */
export function fuzzyBudget(length: number): number {
  if (length <= 3) return 0;
  if (length <= 5) return 1;
  if (length <= 9) return 2;
  return 3;
}

import animalsRaw from '@content/animals.v1.json';
import countriesRaw from '@content/countries.v1.json';
import foodRaw from '@content/food.v1.json';
import objectsRaw from '@content/objects.v1.json';
import type { Challenge, ContentPack } from './types';

/** The Geography (countries) pack. Kept as a named export for tests and single-pool tools. */
export const PACK = countriesRaw as unknown as ContentPack;

/** Every bundled knowledge pool. Adding a pool = one import here plus its content pack. */
export const PACKS: ContentPack[] = [PACK, animalsRaw as unknown as ContentPack, foodRaw as unknown as ContentPack, objectsRaw as unknown as ContentPack];

/** A pool joins normal PLAY rotation only with at least this many validated core experiments. */
export const ACTIVE_MIN = 50;

export interface ChallengeRef {
  pack: ContentPack;
  challenge: Challenge;
}

export function coreChallenges(pack: ContentPack): Challenge[] {
  return pack.challenges.filter((c) => (c.collection ?? 'core') === 'core');
}

/**
 * Clues that lean on Western knowledge or customs: EU, euro, NATO, OECD, Baltic, Caribbean and
 * Western Europe for countries, alcoholic drinks for food, garden sheds and garages for objects.
 * Experiments that use them are still valid and stay playable from the Archive, but PLAY and the
 * daily experiment leave them out, so the main rotation suits players outside Europe and North
 * America (the owner's audience starts with Pakistan).
 */
export const FAR_CLUES: Record<string, string[]> = {
  countries: ['eu', 'euro', 'nato', 'oecd', 'sea_baltic', 'caribbean', 'western_europe'],
  food: ['alc'],
  objects: ['rg'],
};

/**
 * Clues too dry or technical for a quick, fun round (exact areas and densities, tropic lines,
 * botanical families, word tricks). Like FAR_CLUES, their experiments stay in the Archive.
 */
export const DRY_CLUES: Record<string, string[]> = {
  countries: ['area_lt_10000', 'area_lt_1000', 'area_lt_50000', 'pop_lt_1m', 'sparse_lt_10', 'line_capricorn', 'line_cancer'],
  food: ['be', 'dr', 'ros', 'api', 'bra', 'gra', 'all'],
  animals: ['zod', 'short', 'hidden'],
};

/** Core experiments that PLAY and the daily experiment draw from. */
export function playChallenges(pack: ContentPack): Challenge[] {
  const far = new Set([...(FAR_CLUES[pack.packId] ?? []), ...(DRY_CLUES[pack.packId] ?? [])]);
  return coreChallenges(pack).filter((c) => !c.reagents.some((r) => far.has(r.id)));
}

export function isActive(pack: ContentPack, min = ACTIVE_MIN): boolean {
  return coreChallenges(pack).length >= min;
}

export function activePacks(packs: ContentPack[] = PACKS, min = ACTIVE_MIN): ContentPack[] {
  return packs.filter((p) => isActive(p, min));
}

/** Singular noun for one answer of this pool ('country', 'animal', ...). */
export function nounOf(pack: ContentPack): string {
  return pack.pool.noun ?? 'country';
}

export function nounPluralOf(pack: ContentPack): string {
  return pack.pool.nounPlural ?? `${nounOf(pack)}s`.replace(/ys$/, 'ies');
}

export function article(word: string): string {
  return `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;
}

/** Display name of a pool ('Geography' for the countries pack). */
export function poolTitle(pack: ContentPack): string {
  return pack.packId === 'countries' ? 'Geography' : pack.pool.name;
}

const BY_ID = new Map<string, ChallengeRef>();
for (const pack of PACKS) for (const challenge of pack.challenges) BY_ID.set(challenge.id, { pack, challenge });

export function findChallenge(id: string): ChallengeRef | undefined {
  return BY_ID.get(id);
}

export function validatePack(pack: ContentPack): string[] {
  const errors: string[] = [];
  if (pack.schema !== 1 && pack.schema !== 2) errors.push(`unsupported schema ${pack.schema}`);
  const n = pack.entities.length;
  if (n !== pack.pool.size) errors.push('pool size mismatch');
  for (const c of pack.challenges) {
    if (c.cells.length !== n) errors.push(`${c.id}: ${c.cells.length} cells for ${n} entities`);
    if (c.reagents.length !== 3) errors.push(`${c.id}: needs three reagents`);
  }
  return errors;
}

/** Challenge ids must be unique across every pool (records and history are keyed by id). */
export function validatePacks(packs: ContentPack[] = PACKS): string[] {
  const errors = packs.flatMap((p) => validatePack(p).map((e) => `${p.packId}: ${e}`));
  const seen = new Set<string>();
  for (const p of packs)
    for (const c of p.challenges) {
      if (seen.has(c.id)) errors.push(`duplicate challenge id ${c.id}`);
      seen.add(c.id);
    }
  return errors;
}

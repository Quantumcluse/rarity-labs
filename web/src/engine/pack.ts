import raw from '@content/countries.v1.json';
import type { ContentPack } from './types';

export const PACK = raw as unknown as ContentPack;

export function validatePack(pack: ContentPack): string[] {
  const errors: string[] = [];
  if (pack.schema !== 1) errors.push(`unsupported schema ${pack.schema}`);
  const n = pack.entities.length;
  if (n !== pack.pool.size) errors.push('pool size mismatch');
  for (const c of pack.challenges) {
    if (c.cells.length !== n) errors.push(`${c.id}: ${c.cells.length} cells for ${n} entities`);
    if (c.reagents.length !== 3) errors.push(`${c.id}: needs three reagents`);
  }
  return errors;
}

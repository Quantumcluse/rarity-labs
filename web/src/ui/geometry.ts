import { REGION_TO_MASK, REGIONS, type Region } from '../engine/types';

/** Venn layout in viewBox units. Three equal circles; A top-left, B top-right, C bottom. */
export const VB = { w: 1000, h: 880 };
export const R = 290;
export const CIRCLES = {
  A: { cx: 350, cy: 310 },
  B: { cx: 650, cy: 310 },
  C: { cx: 500, cy: 570 },
} as const;
export const CHIP = { w: 150, h: 36 };
/** Where each circle's letter sits on its rim (outer side, clear of the overlaps). */
export const RIM = { A: { x: 128, y: 88 }, B: { x: 872, y: 88 }, C: { x: 500, y: 874 } } as const;

export function maskAt(x: number, y: number): number {
  let m = 0;
  if ((x - CIRCLES.A.cx) ** 2 + (y - CIRCLES.A.cy) ** 2 <= R * R) m |= 1;
  if ((x - CIRCLES.B.cx) ** 2 + (y - CIRCLES.B.cy) ** 2 <= R * R) m |= 2;
  if ((x - CIRCLES.C.cx) ** 2 + (y - CIRCLES.C.cy) ** 2 <= R * R) m |= 4;
  return m;
}

export interface Pt {
  x: number;
  y: number;
}

interface Layout {
  anchor: Record<Region, Pt>;
  badge: Record<Region, Pt>;
  slots: Record<Region, Pt[]>;
}

const INSET = 6;

function rectInside(cx: number, cy: number, mask: number, w: number, h: number): boolean {
  const xs = [cx - w / 2 - INSET, cx, cx + w / 2 + INSET];
  const ys = [cy - h / 2 - INSET, cy, cy + h / 2 + INSET];
  for (const x of xs) for (const y of ys) if (maskAt(x, y) !== mask) return false;
  return true;
}

function computeLayout(): Layout {
  const step = 6;
  const pts: Record<Region, Pt[]> = { A: [], B: [], C: [], AB: [], AC: [], BC: [], ABC: [] };
  for (let y = 0; y <= VB.h; y += step) {
    for (let x = 0; x <= VB.w; x += step) {
      const m = maskAt(x, y);
      if (m) pts[REGIONS.find((r) => REGION_TO_MASK[r] === m)!].push({ x, y });
    }
  }
  const anchor = {} as Record<Region, Pt>;
  const badge = {} as Record<Region, Pt>;
  const slots = {} as Record<Region, Pt[]>;
  for (const r of REGIONS) {
    const p = pts[r];
    const a = { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length };
    anchor[r] = a;
    const mask = REGION_TO_MASK[r];
    const fits = p.filter((q) => rectInside(q.x, q.y, mask, CHIP.w, CHIP.h));
    const sorted = [...fits].sort((u, v) => (u.x - a.x) ** 2 + (u.y - a.y) ** 2 - ((v.x - a.x) ** 2 + (v.y - a.y) ** 2));
    const chosen: Pt[] = [];
    for (const q of sorted) {
      if (chosen.every((c) => Math.abs(c.x - q.x) >= CHIP.w + 6 || Math.abs(c.y - q.y) >= CHIP.h + 6)) chosen.push(q);
    }
    // count badge: the point nearest the anchor that fits a badge and clears every tag slot;
    // if none exists, give up the outermost slot and retry
    const bw = 64;
    const bh = 34;
    const byAnchor = [...p].sort((u, v) => (u.x - a.x) ** 2 + (u.y - a.y) ** 2 - ((v.x - a.x) ** 2 + (v.y - a.y) ** 2));
    const findBadge = () =>
      byAnchor.find(
        (q) =>
          rectInside(q.x, q.y, mask, bw - 12, bh - 12) &&
          chosen.every((c) => Math.abs(c.x - q.x) >= (CHIP.w + bw) / 2 + 3 || Math.abs(c.y - q.y) >= (CHIP.h + bh) / 2 + 3),
      );
    let b = findBadge();
    while (!b && chosen.length) {
      chosen.pop();
      b = findBadge();
    }
    badge[r] = b ?? a;
    slots[r] = chosen;
  }
  return { anchor, badge, slots };
}

let cached: Layout | null = null;
export function layout(): Layout {
  if (!cached) cached = computeLayout();
  return cached;
}

export const pct = (p: Pt) => ({ left: `${(p.x / VB.w) * 100}%`, top: `${(p.y / VB.h) * 100}%` });

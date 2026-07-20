import type { PlanResult, PlanSlot } from './schemas.js';

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function findOverlaps(slots: PlanSlot[]): [number, number][] {
  const out: [number, number][] = [];
  const sorted = slots.map((s, i) => ({ s, i })).sort((a, b) => toMin(a.s.start) - toMin(b.s.start));
  let maxEndIdx = -1;
  let maxEnd = -Infinity;
  for (let k = 0; k < sorted.length; k++) {
    if (maxEndIdx >= 0 && toMin(sorted[k].s.start) < maxEnd) {
      out.push([sorted[maxEndIdx].i, sorted[k].i]);
    }
    const end = toMin(sorted[k].s.end);
    if (end > maxEnd) {
      maxEnd = end;
      maxEndIdx = k;
    }
  }
  return out;
}

export function validatePlan(r: PlanResult): { ok: boolean; problem?: string } {
  for (const s of r.slots) {
    if (toMin(s.end) <= toMin(s.start)) return { ok: false, problem: `slot ${s.start}-${s.end} inverted` };
  }
  if (findOverlaps(r.slots).length) return { ok: false, problem: 'overlapping slots' };
  return { ok: true };
}

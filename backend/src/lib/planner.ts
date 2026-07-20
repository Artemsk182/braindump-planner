import type { PlanResult, PlanSlot } from './schemas.js';

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function findOverlaps(slots: PlanSlot[]): [number, number][] {
  const out: [number, number][] = [];
  const sorted = slots.map((s, i) => ({ s, i })).sort((a, b) => toMin(a.s.start) - toMin(b.s.start));
  for (let k = 1; k < sorted.length; k++) {
    if (toMin(sorted[k].s.start) < toMin(sorted[k - 1].s.end)) out.push([sorted[k - 1].i, sorted[k].i]);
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

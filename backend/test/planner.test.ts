import { describe, it, expect } from 'vitest';
import { toMin, findOverlaps, validatePlan } from '../src/lib/planner.js';

const slot = (start: string, end: string) => ({ task_id: null, kind: 'task' as const, start, end, note: null });

describe('planner', () => {
  it('toMin converts HH:MM', () => expect(toMin('09:30')).toBe(570));
  it('findOverlaps detects overlap', () => {
    expect(findOverlaps([slot('09:00', '10:00'), slot('09:30', '11:00')])).toHaveLength(1);
  });
  it('findOverlaps ok for touching slots', () => {
    expect(findOverlaps([slot('09:00', '10:00'), slot('10:00', '11:00')])).toHaveLength(0);
  });
  it('findOverlaps detects containment overlap separated by an intermediate slot', () => {
    const overlaps = findOverlaps([slot('09:00', '12:00'), slot('10:00', '10:30'), slot('11:00', '13:00')]);
    expect(overlaps).toContainEqual([0, 1]);
    expect(overlaps).toContainEqual([0, 2]);
    expect(overlaps).toHaveLength(2);
  });
  it('validatePlan rejects end before start', () => {
    expect(validatePlan({ slots: [slot('10:00', '09:00')], overflow: [], explanation: '' }).ok).toBe(false);
  });
  it('validatePlan accepts clean plan', () => {
    expect(validatePlan({ slots: [slot('09:00', '10:00')], overflow: [], explanation: '' }).ok).toBe(true);
  });
});

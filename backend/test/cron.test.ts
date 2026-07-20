import { describe, it, expect } from 'vitest';
import { dedupKey, dueLeaveSlots, dueBringTasks } from '../src/lib/cron.js';

const slot = (kind: 'task' | 'travel' | 'buffer', start: string, task_id: string | null = null) =>
  ({ task_id, kind, start, end: '23:59', note: null } as const);

describe('cron helpers', () => {
  it('dedupKey is stable', () => {
    expect(dedupKey('u1', '2026-07-20', 'leave', 't1')).toBe('u1:2026-07-20:leave:t1');
  });
  it('dueLeaveSlots fires within window', () => {
    const slots = [slot('travel', '15:40')];
    expect(dueLeaveSlots(slots as never, 15 * 60 + 40)).toHaveLength(1);
    expect(dueLeaveSlots(slots as never, 15 * 60 + 20)).toHaveLength(0);
  });
  it('dueBringTasks fires 60 min before task slot', () => {
    const tasks = [{ id: 't1', title: 'Зустріч', bring_items: ['документи'] }];
    const slots = [slot('task', '16:00', 't1')];
    expect(dueBringTasks(tasks as never, slots as never, 15 * 60 + 10)).toHaveLength(1);
    expect(dueBringTasks(tasks as never, slots as never, 13 * 60)).toHaveLength(0);
  });
});

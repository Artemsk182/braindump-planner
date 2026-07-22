import { describe, it, expect } from 'vitest';
import { buildParseSystem, buildPlanSystem } from '../src/lib/prompts.js';

describe('buildParseSystem', () => {
  const profile = {
    name: 'Артем', city: 'Kyiv', work_hours: { start: '09:00', end: '18:00' },
    energy_window: 'morning', has_car: true, travel_minutes: 30,
    rules_text: 'корпоратив — без авто',
  };
  it('lists existing tasks for dedup and forbids inventing tasks', () => {
    const s = buildParseSystem(profile as never, [{ id: 't1', title: 'Купити ліки' }], '2026-07-20T10:00:00');
    expect(s).toContain('Купити ліки');
    expect(s).toContain('2026-07-20');
    expect(s).toContain('НЕ вигадуй');
  });
  it('does not leak planner rules into the parser prompt', () => {
    const s = buildParseSystem(profile as never, [], '2026-07-20T10:00:00');
    expect(s).not.toContain('корпоратив — без авто');
    expect(s).not.toContain('30 хв');
  });
});

describe('buildPlanSystem', () => {
  it('mentions energy window and honesty rule', () => {
    const s = buildPlanSystem({
      name: 'A', city: 'Kyiv', work_hours: { start: '09:00', end: '18:00' },
      energy_window: 'morning', has_car: true, travel_minutes: 30, rules_text: '',
    }, '2026-07-20', '');
    expect(s).toContain('morning');
    expect(s).toContain('overflow');
  });
});

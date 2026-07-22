import { describe, it, expect } from 'vitest';
import { ParseResultSchema, PlanResultSchema, IntentSchema } from '../src/lib/schemas.js';

describe('ParseResultSchema', () => {
  it('accepts a valid parse result', () => {
    const r = ParseResultSchema.parse({
      tasks: [{
        title: 'Купити ліки', type: 'task', priority: 1, estimate_min: 30,
        deadline: null, tags: ['побут'], is_outdoor: false, is_important: false,
        today: true, duplicate_of: null, bring_items: [], location_name: null,
      }],
      message: null,
    });
    expect(r.tasks[0].priority).toBe(1);
  });
  it('rejects priority 5', () => {
    expect(() => ParseResultSchema.parse({
      tasks: [{ title: 'x', type: 'task', priority: 5, estimate_min: 10, deadline: null,
        tags: [], is_outdoor: false, is_important: false, today: false, duplicate_of: null, bring_items: [], location_name: null }],
      message: null,
    })).toThrow();
  });
});

describe('PlanResultSchema', () => {
  it('accepts slots with HH:MM times', () => {
    const r = PlanResultSchema.parse({
      slots: [{ task_id: 'abc', kind: 'task', start: '09:00', end: '10:30', note: null }],
      overflow: [{ task_id: 'x', reason: 'задач більше ніж годин' }],
      explanation: 'Важке зранку.',
    });
    expect(r.slots).toHaveLength(1);
  });
  it('rejects bad time format', () => {
    expect(() => PlanResultSchema.parse({
      slots: [{ task_id: null, kind: 'task', start: '9am', end: '10:00', note: null }],
      overflow: [], explanation: '',
    })).toThrow();
  });
});

describe('IntentSchema', () => {
  it('accepts intent "question"', () => {
    expect(IntentSchema.parse({ intent: 'question' }).intent).toBe('question');
  });
  it('accepts intent "tasks"', () => {
    expect(IntentSchema.parse({ intent: 'tasks' }).intent).toBe('tasks');
  });
  it('rejects other intents', () => {
    expect(() => IntentSchema.parse({ intent: 'other' })).toThrow();
  });
});

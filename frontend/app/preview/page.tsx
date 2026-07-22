'use client';
import { useState } from 'react';
import Timeline from '@/components/Timeline';
import TaskCard from '@/components/TaskCard';
import TabBar from '@/components/TabBar';
import type { Plan, Task } from '@/lib/types';

// Дизайн-вітрина з мок-даними: дозволяє дивитись UI без живої бази.
// Не ходить у Supabase/бекенд (крім GroceryChecklist-фетчу, який тихо падає в порожній стан).

const mkTask = (t: Partial<Task> & { id: string; title: string }): Task => ({
  user_id: 'demo', dump_id: null, type: 'task', priority: 2, estimate_min: 30,
  deadline: null, tags: [], status: 'today', scheduled_date: null,
  is_outdoor: false, is_important: false, bring_items: [], kbju: null, location_id: null, ...t,
});

const demoTasks: Record<string, Task> = Object.fromEntries([
  mkTask({ id: 't1', title: 'Підготувати звіт для клієнта', priority: 1, estimate_min: 90 }),
  mkTask({ id: 't2', title: 'Зустріч з Олею по проєкту', type: 'meeting', is_important: true, estimate_min: 60 }),
  mkTask({ id: 't3', title: 'Пробіжка в парку', priority: 3, is_outdoor: true, estimate_min: 45 }),
  mkTask({ id: 't4', title: 'Оплатити комуналку', status: 'done', estimate_min: 15 }),
  mkTask({ id: 't5', title: 'Купити продукти на борщ', type: 'grocery', tags: ['покупки'], kbju: { kcal: 320, protein_g: 18, fat_g: 12, carbs_g: 34 } }),
].map((t) => [t.id, t]));

const demoPlan: Plan = {
  id: 'p1', date: new Date().toISOString().slice(0, 10), version: 1,
  explanation: 'Важкий звіт поставив на ранок — твій пік енергії. Перед зустріччю з Олею заклав буфер і дорогу. Пробіжка о 17:30 — дощу не обіцяють.',
  overflow: [{ task_id: 't5', reason: 'у дні лишилось 1.5 год, а задача P3' }],
  slots: [
    { task_id: 't4', kind: 'task', start: '08:30', end: '08:45', note: null },
    { task_id: 't1', kind: 'task', start: '09:00', end: '10:30', note: 'пік енергії' },
    { task_id: null, kind: 'meal', start: '13:00', end: '13:45', note: null },
    { task_id: null, kind: 'travel', start: '13:45', end: '14:15', note: 'дорога на зустріч' },
    { task_id: null, kind: 'buffer', start: '14:15', end: '14:35', note: 'буфер перед важливою зустріччю' },
    { task_id: 't2', kind: 'task', start: '14:35', end: '15:35', note: null },
    { task_id: 't3', kind: 'task', start: '17:30', end: '18:15', note: '☀️ без опадів' },
  ],
};

export default function Preview() {
  const [plan, setPlan] = useState(demoPlan);
  const [tasks, setTasks] = useState(demoTasks);
  const [card, setCard] = useState(demoTasks['t5']);

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 pb-28 pt-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Дизайн-вітрина</h1>
        <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">Мок-дані · компоненти наживо</p>
      </div>

      <p className="pt-1 text-xs font-semibold uppercase tracking-wide text-stone-400 dark:text-stone-500">Таймлайн дня</p>
      <div className="flex gap-2.5 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-3.5 text-sm text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-100">
        <span className="shrink-0">✨</span>
        <p>{plan.explanation}</p>
      </div>
      <Timeline plan={plan} tasks={tasks}
        onToggleDone={(id, done) => setTasks((m) => ({ ...m, [id]: { ...m[id], status: done ? 'done' : 'today' } }))}
        onEditSlot={(i, start, end) => setPlan((p) => ({ ...p, slots: p.slots.map((s, k) => (k === i ? { ...s, start, end } : s)) }))} />
      <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/50 p-3.5 dark:border-stone-700 dark:bg-stone-900/50">
        <p className="mb-1.5 text-sm font-semibold text-stone-500 dark:text-stone-400">Не влізло сьогодні</p>
        {plan.overflow.map((o) => (
          <p key={o.task_id} className="py-0.5 text-sm text-stone-600 dark:text-stone-400">
            • {tasks[o.task_id]?.title} <span className="text-stone-400 dark:text-stone-500">({o.reason})</span>
          </p>
        ))}
      </div>

      <p className="pt-1 text-xs font-semibold uppercase tracking-wide text-stone-400 dark:text-stone-500">Картка задачі (Вхідні)</p>
      <TaskCard task={card} onChange={(p) => setCard((c) => ({ ...c, ...p }))} onDelete={() => {}} />

      <TabBar />
    </main>
  );
}

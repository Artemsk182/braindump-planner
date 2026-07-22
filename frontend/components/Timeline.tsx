'use client';
import { useState } from 'react';
import type { Plan, Task } from '@/lib/types';

const kindStyle = {
  task: 'border-l-sky-400 bg-white dark:bg-stone-900',
  buffer: 'border-l-amber-300 bg-amber-50/60 dark:bg-amber-950/30',
  travel: 'border-l-violet-400 bg-violet-50/60 dark:bg-violet-950/30',
  meal: 'border-l-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/30',
} as const;
const kindLabel = { buffer: '⏳ Буфер', travel: '🚗 Дорога', meal: '🍽 Їжа' } as const;

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

export default function Timeline({ plan, tasks, onToggleDone, onEditSlot, onOpenTask }: {
  plan: Plan; tasks: Record<string, Task>;
  onToggleDone: (taskId: string, done: boolean) => void;
  onEditSlot: (index: number, start: string, end: string) => void;
  onOpenTask?: (taskId: string) => void;
}) {
  const [editing, setEditing] = useState<number | null>(null);
  const [range, setRange] = useState<{ start: string; end: string }>({ start: '', end: '' });

  const now = new Date();
  const isToday = plan.date === now.toISOString().slice(0, 10);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const nowLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  return (
    <div className="relative space-y-1.5">
      {plan.slots.map((s, i) => {
        const t = s.task_id ? tasks[s.task_id] : null;
        const done = t?.status === 'done';
        const isCurrent = isToday && nowMin >= toMin(s.start) && nowMin < toMin(s.end);
        const showNowLine = isToday && nowMin < toMin(s.start) &&
          (i === 0 || nowMin >= toMin(plan.slots[i - 1].end));
        return (
          <div key={i}>
            {showNowLine && (
              <div className="flex items-center gap-2 py-0.5" aria-label="Зараз">
                <span className="text-[10px] font-semibold text-red-500">{nowLabel}</span>
                <span className="h-px flex-1 bg-red-400" />
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
              </div>
            )}
            <div className={`flex items-center gap-3 rounded-xl border border-stone-200/60 border-l-4 p-3 shadow-sm dark:border-stone-800 ${kindStyle[s.kind]} ${
              done ? 'opacity-45' : ''} ${isCurrent ? 'ring-2 ring-indigo-300 dark:ring-indigo-700' : ''}`}>
              {editing === i ? (
                <span className="flex w-44 shrink-0 items-center gap-1 text-xs">
                  <input type="time" value={range.start} onChange={(e) => setRange({ ...range, start: e.target.value })}
                    className="rounded-lg border border-stone-200 p-1 dark:border-stone-700 dark:bg-stone-800" />
                  <input type="time" value={range.end} onChange={(e) => setRange({ ...range, end: e.target.value })}
                    className="rounded-lg border border-stone-200 p-1 dark:border-stone-700 dark:bg-stone-800" />
                  <button className="font-bold text-indigo-600 dark:text-indigo-400" onClick={() => { onEditSlot(i, range.start, range.end); setEditing(null); }}>✓</button>
                </span>
              ) : (
                <button className="w-14 shrink-0 text-left" onClick={() => { setEditing(i); setRange({ start: s.start, end: s.end }); }}>
                  <span className="block font-mono text-sm font-semibold text-stone-700 dark:text-stone-300">{s.start}</span>
                  <span className="block font-mono text-[11px] text-stone-400 dark:text-stone-500">{s.end}</span>
                </button>
              )}
              <div className="w-0 min-w-0 flex-1">
                {t && onOpenTask ? (
                  <button type="button" onClick={() => onOpenTask(t.id)}
                    className={`block w-full truncate text-left font-medium ${done ? 'line-through' : ''}`}>
                    {t.title}
                  </button>
                ) : (
                  <p className={`truncate font-medium ${done ? 'line-through' : ''}`}>
                    {t ? t.title : kindLabel[s.kind as keyof typeof kindLabel] ?? s.kind}
                  </p>
                )}
                {s.note && <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">{s.note}</p>}
              </div>
              {t && (
                <input type="checkbox" checked={done} className="h-6 w-6 shrink-0 rounded-lg"
                  onChange={(e) => onToggleDone(t.id, e.target.checked)} />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

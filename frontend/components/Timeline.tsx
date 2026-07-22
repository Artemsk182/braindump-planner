'use client';
import { useState } from 'react';
import { Car, UtensilsCrossed, Hourglass, CheckSquare, CalendarClock, ShoppingCart, Check } from 'lucide-react';
import type { Plan, Task } from '@/lib/types';

const taskTypeIcon = { task: CheckSquare, meeting: CalendarClock, grocery: ShoppingCart } as const;

const slotIconSquare = {
  task: 'bg-slate-100 text-sky-950 dark:bg-slate-800 dark:text-slate-200',
  buffer: 'bg-amber-100 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300',
  travel: 'bg-violet-100 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300',
  meal: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300',
} as const;
const kindIcon = { buffer: Hourglass, travel: Car, meal: UtensilsCrossed } as const;
const kindLabel = { buffer: 'Буфер', travel: 'Дорога', meal: 'Їжа' } as const;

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
        const SlotIcon = t ? taskTypeIcon[t.type] : (kindIcon[s.kind as keyof typeof kindIcon] ?? CheckSquare);
        const iconSquareCls = slotIconSquare[s.kind as keyof typeof slotIconSquare] ?? slotIconSquare.task;
        return (
          <div key={i}>
            {showNowLine && (
              <div className="flex items-center gap-2 py-0.5" aria-label="Зараз">
                <span className="text-[10px] font-semibold text-red-500">{nowLabel}</span>
                <span className="h-px flex-1 bg-red-400" />
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
              </div>
            )}
            <div className={`flex items-center gap-3 rounded-xl border border-slate-200/60 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 ${
              done ? 'opacity-45' : ''} ${isCurrent ? 'ring-2 ring-sky-300 dark:ring-sky-700' : ''}`}>
              {editing === i ? (
                <span className="flex w-44 shrink-0 items-center gap-1 text-xs">
                  <input type="time" value={range.start} onChange={(e) => setRange({ ...range, start: e.target.value })}
                    className="rounded-lg border border-slate-200 p-1 dark:border-slate-700 dark:bg-slate-800" />
                  <input type="time" value={range.end} onChange={(e) => setRange({ ...range, end: e.target.value })}
                    className="rounded-lg border border-slate-200 p-1 dark:border-slate-700 dark:bg-slate-800" />
                  <button aria-label="Зберегти час" className="font-bold text-sky-700 dark:text-sky-400" onClick={() => { onEditSlot(i, range.start, range.end); setEditing(null); }}>
                    <Check size={14} />
                  </button>
                </span>
              ) : (
                <button className="w-14 shrink-0 text-left" onClick={() => { setEditing(i); setRange({ start: s.start, end: s.end }); }}>
                  <span className="block font-mono text-sm font-semibold text-slate-700 dark:text-slate-300">{s.start}</span>
                  <span className="block font-mono text-[11px] text-slate-400 dark:text-slate-500">{s.end}</span>
                </button>
              )}
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconSquareCls}`}>
                <SlotIcon size={18} />
              </span>
              <div className="w-0 min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  {t && onOpenTask ? (
                    <button type="button" onClick={() => onOpenTask(t.id)}
                      className={`block w-0 min-w-0 flex-1 truncate text-left font-medium ${done ? 'line-through' : ''}`}>
                      {t.title}
                    </button>
                  ) : (
                    <p className={`w-0 min-w-0 flex-1 truncate font-medium ${done ? 'line-through' : ''}`}>
                      {t ? t.title : kindLabel[s.kind as keyof typeof kindLabel] ?? s.kind}
                    </p>
                  )}
                  {isCurrent && (
                    <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:bg-sky-950/40 dark:text-sky-300">
                      Зараз
                    </span>
                  )}
                </div>
                {s.note && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{s.note}</p>}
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

'use client';
import { useState } from 'react';
import type { Plan, Task } from '@/lib/types';

const kindStyle = {
  task: 'border-blue-300 bg-blue-50',
  buffer: 'border-amber-200 bg-amber-50',
  travel: 'border-purple-200 bg-purple-50',
  meal: 'border-green-200 bg-green-50',
} as const;
const kindLabel = { buffer: '⏳ Буфер', travel: '🚗 Дорога', meal: '🍽 Їжа' } as const;

export default function Timeline({ plan, tasks, onToggleDone, onEditSlot }: {
  plan: Plan; tasks: Record<string, Task>;
  onToggleDone: (taskId: string, done: boolean) => void;
  onEditSlot: (index: number, start: string, end: string) => void;
}) {
  const [editing, setEditing] = useState<number | null>(null);
  const [range, setRange] = useState<{ start: string; end: string }>({ start: '', end: '' });

  return (
    <div className="space-y-2">
      {plan.slots.map((s, i) => {
        const t = s.task_id ? tasks[s.task_id] : null;
        const done = t?.status === 'done';
        return (
          <div key={i} className={`flex items-center gap-3 rounded-xl border p-3 ${kindStyle[s.kind]} ${done ? 'opacity-50' : ''}`}>
            {editing === i ? (
              <span className="flex w-40 shrink-0 items-center gap-1 text-xs">
                <input type="time" value={range.start} onChange={(e) => setRange({ ...range, start: e.target.value })} className="rounded border p-1" />
                <input type="time" value={range.end} onChange={(e) => setRange({ ...range, end: e.target.value })} className="rounded border p-1" />
                <button className="font-bold text-blue-600" onClick={() => { onEditSlot(i, range.start, range.end); setEditing(null); }}>OK</button>
              </span>
            ) : (
              <button className="w-20 shrink-0 text-left font-mono text-sm text-gray-600"
                onClick={() => { setEditing(i); setRange({ start: s.start, end: s.end }); }}>
                {s.start}–{s.end}
              </button>
            )}
            <div className="flex-1">
              <p className={`font-medium ${done ? 'line-through' : ''}`}>
                {t ? t.title : kindLabel[s.kind as keyof typeof kindLabel] ?? s.kind}
              </p>
              {s.note && <p className="text-xs text-gray-500">{s.note}</p>}
            </div>
            {t && (
              <input type="checkbox" checked={done} className="h-6 w-6"
                onChange={(e) => onToggleDone(t.id, e.target.checked)} />
            )}
          </div>
        );
      })}
    </div>
  );
}

'use client';
import type { Plan, Task } from '@/lib/types';

const kindStyle = {
  task: 'border-blue-300 bg-blue-50',
  buffer: 'border-amber-200 bg-amber-50',
  travel: 'border-purple-200 bg-purple-50',
  meal: 'border-green-200 bg-green-50',
} as const;
const kindLabel = { buffer: '⏳ Буфер', travel: '🚗 Дорога', meal: '🍽 Їжа' } as const;

export default function Timeline({ plan, tasks, onToggleDone }: {
  plan: Plan; tasks: Record<string, Task>;
  onToggleDone: (taskId: string, done: boolean) => void;
}) {
  return (
    <div className="space-y-2">
      {plan.slots.map((s, i) => {
        const t = s.task_id ? tasks[s.task_id] : null;
        const done = t?.status === 'done';
        return (
          <div key={i} className={`flex items-center gap-3 rounded-xl border p-3 ${kindStyle[s.kind]} ${done ? 'opacity-50' : ''}`}>
            <div className="w-20 shrink-0 text-sm font-mono text-gray-600">{s.start}–{s.end}</div>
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

'use client';
import type { Task } from '@/lib/types';
import GroceryChecklist from './GroceryChecklist';

const prioColor = { 1: 'bg-red-100 text-red-700', 2: 'bg-yellow-100 text-yellow-700', 3: 'bg-gray-100 text-gray-600' } as const;
const typeIcon = { task: '✅', meeting: '📅', grocery: '🛒' } as const;

export default function TaskCard({ task, onChange, onDelete }: {
  task: Task;
  onChange: (patch: Partial<Task>) => void;
  onDelete: () => void;
}) {
  return (
    <div className="rounded-xl border bg-white p-3 shadow-sm">
      <div className="flex items-start gap-2">
        <span>{typeIcon[task.type]}</span>
        <input className="flex-1 font-medium outline-none" value={task.title}
          onChange={(e) => onChange({ title: e.target.value })} />
        <button onClick={onDelete} className="text-gray-400">✕</button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <select value={task.priority} onChange={(e) => onChange({ priority: Number(e.target.value) as 1 | 2 | 3 })}
          className={`rounded-full px-2 py-1 ${prioColor[task.priority]}`}>
          <option value={1}>P1</option><option value={2}>P2</option><option value={3}>P3</option>
        </select>
        <label className="rounded-full bg-gray-100 px-2 py-1">
          <input type="number" className="w-12 bg-transparent" value={task.estimate_min}
            onChange={(e) => onChange({ estimate_min: Number(e.target.value) })} /> хв
        </label>
        <input type="datetime-local" className="rounded-full bg-gray-100 px-2 py-1"
          value={task.deadline?.slice(0, 16) ?? ''}
          onChange={(e) => onChange({ deadline: e.target.value ? new Date(e.target.value).toISOString() : null })} />
        <label className="ml-auto flex items-center gap-1">
          <input type="checkbox" checked={task.status === 'today'}
            onChange={(e) => onChange({ status: e.target.checked ? 'today' : 'inbox',
              scheduled_date: e.target.checked ? new Date().toISOString().slice(0, 10) : null })} />
          сьогодні
        </label>
      </div>
      {task.tags.length > 0 && <div className="mt-1 text-xs text-gray-400">#{task.tags.join(' #')}</div>}
      {task.type === 'grocery' && task.id && <GroceryChecklist task={task} />}
    </div>
  );
}

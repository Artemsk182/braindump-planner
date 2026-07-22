'use client';
import type { Task } from '@/lib/types';
import GroceryChecklist from './GroceryChecklist';

const prioDot = { 1: 'bg-red-500', 2: 'bg-amber-400', 3: 'bg-stone-300' } as const;
const typeIcon = { task: '✅', meeting: '📅', grocery: '🛒' } as const;

export default function TaskCard({ task, onChange, onDelete }: {
  task: Task;
  onChange: (patch: Partial<Task>) => void;
  onDelete: () => void;
}) {
  return (
    <div className="rounded-2xl border border-stone-200/60 bg-white p-3.5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 text-sm">{typeIcon[task.type]}</span>
        <input className="flex-1 bg-transparent font-medium outline-none placeholder:text-stone-300 dark:placeholder:text-stone-600" value={task.title}
          placeholder="Назва задачі" onChange={(e) => onChange({ title: e.target.value })} />
        <button onClick={onDelete} aria-label="Видалити"
          className="rounded-full px-1.5 text-stone-300 transition-colors hover:text-red-500 dark:text-stone-600 dark:hover:text-red-400">✕</button>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="relative inline-flex items-center gap-1.5 rounded-full bg-stone-100 py-1 pl-2.5 pr-1 text-stone-600 dark:bg-stone-800 dark:text-stone-300">
          <span className={`h-2 w-2 rounded-full ${prioDot[task.priority]}`} />
          <select value={task.priority} onChange={(e) => onChange({ priority: Number(e.target.value) as 1 | 2 | 3 })}
            className="appearance-none bg-transparent pr-1 font-medium outline-none">
            <option value={1}>P1</option><option value={2}>P2</option><option value={3}>P3</option>
          </select>
        </span>
        <label className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-600 dark:bg-stone-800 dark:text-stone-300">
          <input type="number" className="w-10 bg-transparent text-right outline-none" value={task.estimate_min}
            onChange={(e) => onChange({ estimate_min: Number(e.target.value) })} /> хв
        </label>
        <input type="datetime-local" className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-600 outline-none dark:bg-stone-800 dark:text-stone-300"
          value={task.deadline?.slice(0, 16) ?? ''}
          onChange={(e) => onChange({ deadline: e.target.value ? new Date(e.target.value).toISOString() : null })} />
        <label className={`ml-auto flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 font-medium transition-colors ${
          task.status === 'today' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300' : 'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400'}`}>
          <input type="checkbox" className="hidden" checked={task.status === 'today'}
            onChange={(e) => onChange({ status: e.target.checked ? 'today' : 'inbox',
              scheduled_date: e.target.checked ? new Date().toISOString().slice(0, 10) : null })} />
          {task.status === 'today' ? '☀️ сьогодні' : 'сьогодні?'}
        </label>
      </div>
      {task.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {task.tags.map((tg) => (
            <span key={tg} className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] text-indigo-500 dark:bg-indigo-950/40 dark:text-indigo-300">#{tg}</span>
          ))}
        </div>
      )}
      {task.type === 'grocery' && task.id && <GroceryChecklist task={task} />}
    </div>
  );
}

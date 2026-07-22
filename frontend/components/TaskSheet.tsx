'use client';
import { X } from 'lucide-react';
import type { Task } from '@/lib/types';
import TaskCard from './TaskCard';

export default function TaskSheet({ task, onChange, onDelete, onClose }: {
  task: Task;
  onChange: (patch: Partial<Task>) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center">
      <button aria-label="Закрити" onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div className="relative max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-4 pb-6 shadow-2xl dark:bg-slate-900">
        <div className="mb-2 flex justify-center">
          <span className="h-1.5 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />
        </div>
        <div className="mb-2 flex justify-end">
          <button onClick={onClose} aria-label="Закрити"
            className="rounded-full p-1.5 text-slate-400 transition-colors hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200">
            <X size={18} />
          </button>
        </div>
        <TaskCard task={task} onChange={onChange} onDelete={onDelete} />
      </div>
    </div>
  );
}

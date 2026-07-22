'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Task } from '@/lib/types';
import GroceryChecklist from './GroceryChecklist';
import RecordButton from './RecordButton';

const prioDot = { 1: 'bg-red-500', 2: 'bg-amber-400', 3: 'bg-stone-300' } as const;
const typeIcon = { task: '✅', meeting: '📅', grocery: '🛒' } as const;

interface Note { id: string; text: string; source: 'web_text' | 'web_voice'; created_at: string }
interface LocationOpt { id: string; name: string }

function fmtTime(iso: string) {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} ${dd}.${mo}`;
}

function TaskNotes({ taskId }: { taskId: string }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [voiceUsed, setVoiceUsed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from('task_notes').select('*').eq('task_id', taskId).order('created_at', { ascending: true })
      .then(({ data }) => setNotes((data as Note[]) ?? []));
  }, [taskId]);

  async function addNote() {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) return;
      const source: Note['source'] = voiceUsed ? 'web_voice' : 'web_text';
      const { data, error } = await supabase.from('task_notes')
        .insert({ task_id: taskId, user_id: uid, text: trimmed, source })
        .select('*').single();
      if (!error && data) {
        setNotes((xs) => [...xs, data as Note]);
        setText('');
        setVoiceUsed(false);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 border-t border-stone-100 pt-2.5 dark:border-stone-800">
      <button onClick={() => setOpen((o) => !o)}
        className="text-sm font-medium text-stone-500 transition-colors hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-200">
        📝 Нотатки ({notes.length})
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          {notes.length > 0 && (
            <div className="space-y-1.5">
              {notes.map((n) => (
                <div key={n.id} className="rounded-xl bg-stone-50 px-2.5 py-1.5 text-sm dark:bg-stone-800">
                  <p className="text-stone-700 dark:text-stone-300">{n.text}</p>
                  <p className="mt-0.5 text-[11px] text-stone-400 dark:text-stone-500">{fmtTime(n.created_at)}</p>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            <input className="w-0 min-w-0 flex-1 rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-sm outline-none focus:border-indigo-400 focus:bg-white dark:border-stone-700 dark:bg-stone-800 dark:focus:bg-stone-900"
              value={text} placeholder="Нова нотатка…"
              onChange={(e) => { setText(e.target.value); setVoiceUsed(false); }} />
            <RecordButton size="md" onText={(t) => { setText((c) => (c ? c + ' ' : '') + t); setVoiceUsed(true); }} />
          </div>
          <button onClick={addNote} disabled={busy || !text.trim()}
            className="w-full rounded-xl bg-stone-900 p-2.5 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-40 dark:bg-stone-700">
            Додати
          </button>
        </div>
      )}
    </div>
  );
}

export default function TaskCard({ task, onChange, onDelete }: {
  task: Task;
  onChange: (patch: Partial<Task>) => void;
  onDelete: () => void;
}) {
  const [locations, setLocations] = useState<LocationOpt[]>([]);

  useEffect(() => {
    supabase.from('locations').select('id,name').order('created_at')
      .then(({ data }) => setLocations((data as LocationOpt[]) ?? []));
  }, []);

  return (
    <div className="rounded-2xl border border-stone-200/60 bg-white p-3.5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 text-sm">{typeIcon[task.type]}</span>
        <input className="w-0 min-w-0 flex-1 bg-transparent font-medium outline-none placeholder:text-stone-300 dark:placeholder:text-stone-600" value={task.title}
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
        <input type="datetime-local" className="max-w-full rounded-full bg-stone-100 px-2.5 py-1 text-stone-600 outline-none dark:bg-stone-800 dark:text-stone-300"
          value={task.deadline?.slice(0, 16) ?? ''}
          onChange={(e) => onChange({ deadline: e.target.value ? new Date(e.target.value).toISOString() : null })} />
        {locations.length > 0 && (
          <select value={task.location_id ?? ''}
            onChange={(e) => onChange({ location_id: e.target.value || null })}
            className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-600 outline-none dark:bg-stone-800 dark:text-stone-300">
            <option value="">без місця</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}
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
      {task.id && <TaskNotes taskId={task.id} />}
    </div>
  );
}

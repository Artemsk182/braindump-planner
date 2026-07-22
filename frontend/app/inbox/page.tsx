'use client';
import { useEffect, useState } from 'react';
import { Sparkles, TriangleAlert, Check, Inbox as InboxIcon } from 'lucide-react';
import AuthGate from '@/components/AuthGate';
import TabBar from '@/components/TabBar';
import AppHeader from '@/components/AppHeader';
import TaskCard from '@/components/TaskCard';
import { supabase } from '@/lib/supabase';
import type { Task } from '@/lib/types';

interface PendingTask extends Omit<Task, 'id' | 'user_id' | 'dump_id'> { _tmp: string; duplicate_of?: string | null }

interface PendingParse { dumpId: string | null; message: string; pending: PendingTask[] }

function readPendingParse(): PendingParse {
  if (typeof window === 'undefined') return { dumpId: null, message: '', pending: [] };
  const raw = sessionStorage.getItem('pendingParse');
  if (!raw) return { dumpId: null, message: '', pending: [] };
  const { dump_id, result } = JSON.parse(raw);
  sessionStorage.removeItem('pendingParse');
  return {
    dumpId: dump_id,
    message: result.message ?? '',
    pending: result.tasks.map((t: Record<string, unknown>, i: number) => ({
      ...t, _tmp: String(i),
      status: t.today ? 'today' : 'inbox',
      scheduled_date: t.today ? new Date().toISOString().slice(0, 10) : null,
      kbju: null,
    })),
  };
}

export default function Inbox() {
  // Cached within this render so all three lazy initializers share a single
  // sessionStorage read/removal instead of racing each other.
  let parsedOnce: PendingParse | null = null;
  const getParsed = () => (parsedOnce ??= readPendingParse());

  const [pending, setPending] = useState<PendingTask[]>(() => getParsed().pending);
  const [dumpId] = useState<string | null>(() => getParsed().dumpId);
  const [message] = useState(() => getParsed().message);
  const [saved, setSaved] = useState<Task[]>([]);
  const [confirmError, setConfirmError] = useState('');
  const [locations, setLocations] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    supabase.from('tasks').select('*').eq('status', 'inbox').order('created_at', { ascending: false })
      .then(({ data }) => setSaved((data as Task[]) ?? []));
  }, []);

  useEffect(() => {
    supabase.from('locations').select('id,name')
      .then(({ data }) => setLocations((data as { id: string; name: string }[]) ?? []));
  }, []);

  async function confirmAll() {
    const { data: u } = await supabase.auth.getUser();
    const rows = pending.map((t) => {
      const locationName = (t as unknown as { location_name?: string | null }).location_name;
      const location = locationName
        ? locations.find((l) => l.name.toLowerCase() === locationName.toLowerCase())
        : undefined;
      return {
        title: t.title,
        type: t.type,
        priority: t.priority,
        estimate_min: t.estimate_min,
        deadline: t.deadline,
        tags: t.tags,
        is_outdoor: t.is_outdoor,
        is_important: t.is_important,
        bring_items: t.bring_items,
        status: t.status,
        scheduled_date: t.scheduled_date,
        location_id: t.location_id ?? location?.id ?? null,
        user_id: u.user!.id,
        dump_id: dumpId,
      };
    });
    const { data, error } = await supabase.from('tasks').insert(rows).select();
    if (error) {
      setConfirmError('Не вдалося зберегти задачі, спробуй ще раз');
      return;
    }
    setConfirmError('');
    setSaved((s) => [...((data as Task[]) ?? []), ...s]);
    setPending([]);
  }

  function patchPending(tmp: string, patch: Partial<Task>) {
    setPending((p) => p.map((t) => (t._tmp === tmp ? { ...t, ...patch } : t)));
  }

  async function patchSaved(id: string, patch: Partial<Task>) {
    setSaved((s) => s.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    await supabase.from('tasks').update(patch).eq('id', id);
  }

  return (
    <AuthGate>
      <AppHeader subtitle="Вхідні" />
      <main className="mx-auto max-w-md space-y-3 px-4 pb-28 pt-5">
        {message && (
          <div className="flex gap-2.5 rounded-2xl border border-sky-100 bg-sky-50/70 p-3.5 text-sm text-sky-950 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
            <Sparkles size={16} className="mt-0.5 shrink-0" /><p>{message}</p>
          </div>
        )}
        {pending.length > 0 && (
          <>
            <p className="pt-1 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">На перевірці ({pending.length})</p>
            {pending.map((t) => (
              <div key={t._tmp}>
                {t.duplicate_of && (
                  <p className="mb-1 flex items-center gap-1 pl-1 text-xs text-amber-600 dark:text-amber-500">
                    <TriangleAlert size={12} /> Схоже на наявну задачу
                  </p>
                )}
                <TaskCard task={t as unknown as Task}
                  onChange={(p) => patchPending(t._tmp, p)}
                  onDelete={() => setPending((x) => x.filter((y) => y._tmp !== t._tmp))} />
              </div>
            ))}
            <button onClick={confirmAll}
              className="flex w-full items-center justify-center gap-1.5 rounded-full bg-sky-950 p-3.5 font-semibold text-white shadow-lg shadow-sky-950/20 transition active:scale-[0.98]">
              <Check size={16} /> Підтвердити {pending.length} задач
            </button>
            {confirmError && <p className="text-center text-sm text-red-600 dark:text-red-400">{confirmError}</p>}
          </>
        )}
        {saved.length > 0 && (
          <p className="pt-1 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Беклог ({saved.length})</p>
        )}
        {saved.map((t) => (
          <TaskCard key={t.id} task={t}
            onChange={(p) => patchSaved(t.id, p)}
            onDelete={() => { setSaved((s) => s.filter((x) => x.id !== t.id)); supabase.from('tasks').delete().eq('id', t.id).then(); }} />
        ))}
        {saved.length === 0 && pending.length === 0 && !message && (
          <div className="pt-10 text-center">
            <InboxIcon size={40} className="mx-auto text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-slate-400 dark:text-slate-500">Порожньо. Кинь дамп на вкладці «Дамп»</p>
          </div>
        )}
      </main>
      <TabBar />
    </AuthGate>
  );
}

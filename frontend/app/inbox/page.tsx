'use client';
import { useEffect, useState } from 'react';
import AuthGate from '@/components/AuthGate';
import TabBar from '@/components/TabBar';
import TaskCard from '@/components/TaskCard';
import { supabase } from '@/lib/supabase';
import type { Task } from '@/lib/types';

interface PendingTask extends Omit<Task, 'id' | 'user_id' | 'dump_id'> { _tmp: string; duplicate_of?: string | null }

export default function Inbox() {
  const [pending, setPending] = useState<PendingTask[]>([]);
  const [dumpId, setDumpId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState<Task[]>([]);

  useEffect(() => {
    const raw = sessionStorage.getItem('pendingParse');
    if (raw) {
      const { dump_id, result } = JSON.parse(raw);
      setDumpId(dump_id);
      setMessage(result.message ?? '');
      setPending(result.tasks.map((t: Record<string, unknown>, i: number) => ({
        ...t, _tmp: String(i),
        status: t.today ? 'today' : 'inbox',
        scheduled_date: t.today ? new Date().toISOString().slice(0, 10) : null,
        kbju: null,
      })));
      sessionStorage.removeItem('pendingParse');
    }
    supabase.from('tasks').select('*').eq('status', 'inbox').order('created_at', { ascending: false })
      .then(({ data }) => setSaved((data as Task[]) ?? []));
  }, []);

  async function confirmAll() {
    const { data: u } = await supabase.auth.getUser();
    const rows = pending.map(({ _tmp, duplicate_of, ...t }) => ({ ...t, user_id: u.user!.id, dump_id: dumpId }));
    const { data } = await supabase.from('tasks').insert(rows).select();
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
      <main className="mx-auto max-w-md space-y-3 p-4 pb-24">
        <h1 className="text-xl font-bold">Inbox</h1>
        {message && <p className="rounded-xl bg-blue-50 p-3 text-sm">{message}</p>}
        {pending.length > 0 && (
          <>
            <p className="text-sm text-gray-500">AI розібрав — перевір і підтверди:</p>
            {pending.map((t) => (
              <div key={t._tmp}>
                {t.duplicate_of && <p className="mb-1 text-xs text-amber-600">⚠️ Схоже на наявну задачу</p>}
                <TaskCard task={t as unknown as Task}
                  onChange={(p) => patchPending(t._tmp, p)}
                  onDelete={() => setPending((x) => x.filter((y) => y._tmp !== t._tmp))} />
              </div>
            ))}
            <button onClick={confirmAll} className="w-full rounded-xl bg-green-600 p-3 font-semibold text-white">
              Підтвердити {pending.length} задач
            </button>
          </>
        )}
        <p className="pt-2 text-sm text-gray-500">Беклог:</p>
        {saved.map((t) => (
          <TaskCard key={t.id} task={t}
            onChange={(p) => patchSaved(t.id, p)}
            onDelete={() => { setSaved((s) => s.filter((x) => x.id !== t.id)); supabase.from('tasks').delete().eq('id', t.id).then(); }} />
        ))}
        {saved.length === 0 && pending.length === 0 && !message && (
          <p className="pt-8 text-center text-gray-400">Порожньо. Кинь дамп на вкладці 🎙</p>
        )}
      </main>
      <TabBar />
    </AuthGate>
  );
}

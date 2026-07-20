'use client';
import { useCallback, useEffect, useState } from 'react';
import AuthGate from '@/components/AuthGate';
import RecordButton from '@/components/RecordButton';
import TabBar from '@/components/TabBar';
import Timeline from '@/components/Timeline';
import { api } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import type { Plan, Task } from '@/lib/types';

const todayStr = () => new Date().toISOString().slice(0, 10);

export default function Today() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [tasks, setTasks] = useState<Record<string, Task>>({});
  const [stale, setStale] = useState<Task[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [constraint, setConstraint] = useState('');
  const [changes, setChanges] = useState<string[]>([]);

  const load = useCallback(async () => {
    const date = todayStr();
    const [{ data: plans }, { data: ts }, { data: old }] = await Promise.all([
      supabase.from('plans').select('*').eq('date', date).order('version', { ascending: false }).limit(1),
      supabase.from('tasks').select('*').eq('scheduled_date', date),
      supabase.from('tasks').select('*').eq('status', 'today').lt('scheduled_date', date),
    ]);
    setPlan((plans?.[0] as Plan) ?? null);
    setTasks(Object.fromEntries(((ts as Task[]) ?? []).map((t) => [t.id, t])));
    setStale((old as Task[]) ?? []);
  }, []);

  useEffect(() => {
    const date = todayStr();
    Promise.all([
      supabase.from('plans').select('*').eq('date', date).order('version', { ascending: false }).limit(1),
      supabase.from('tasks').select('*').eq('scheduled_date', date),
      supabase.from('tasks').select('*').eq('status', 'today').lt('scheduled_date', date),
    ]).then(([{ data: plans }, { data: ts }, { data: old }]) => {
      setPlan((plans?.[0] as Plan) ?? null);
      setTasks(Object.fromEntries(((ts as Task[]) ?? []).map((t) => [t.id, t])));
      setStale((old as Task[]) ?? []);
    });
  }, []);

  async function makePlan() {
    setBusy(true); setErr('');
    try { await api<Plan>('/api/plan', { method: 'POST', body: JSON.stringify({ date: todayStr() }) }); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Помилка'); }
    finally { setBusy(false); }
  }

  async function replan() {
    setBusy(true); setErr('');
    try {
      const res = await api<Plan & { changes: string[] }>('/api/replan', {
        method: 'POST', body: JSON.stringify({ date: todayStr(), constraint }),
      });
      setChanges(res.changes); setConstraint(''); await load();
    } catch (e) { setErr(e instanceof Error ? e.message : 'Помилка'); }
    finally { setBusy(false); }
  }

  async function toggleDone(id: string, done: boolean) {
    setTasks((m) => ({ ...m, [id]: { ...m[id], status: done ? 'done' : 'today' } }));
    await supabase.from('tasks').update({ status: done ? 'done' : 'today' }).eq('id', id);
  }

  async function editSlot(i: number, start: string, end: string) {
    if (!plan) return;
    const slots = plan.slots.map((s, k) => (k === i ? { ...s, start, end } : s));
    setPlan({ ...plan, slots });
    await supabase.from('plans').update({ slots }).eq('id', plan.id);
  }

  async function pullStale() {
    await supabase.from('tasks').update({ scheduled_date: todayStr() })
      .eq('status', 'today').lt('scheduled_date', todayStr());
    await load();
  }

  return (
    <AuthGate>
      <main className="mx-auto max-w-md space-y-3 p-4 pb-24">
        <h1 className="text-xl font-bold">Сьогодні</h1>
        {stale.length > 0 && (
          <div className="rounded-xl bg-amber-50 p-3 text-sm">
            З минулих днів лишилось {stale.length} невиконаних.
            <button onClick={pullStale} className="ml-2 font-semibold text-amber-700 underline">Перенести на сьогодні</button>
          </div>
        )}
        <button onClick={makePlan} disabled={busy}
          className="w-full rounded-xl bg-blue-600 p-4 font-semibold text-white disabled:opacity-40">
          {busy ? 'AI планує…' : plan ? 'Перескласти план ✨' : 'Сплануй мій день ✨'}
        </button>
        {err && <p className="text-sm text-red-600">{err}</p>}
        {plan && (
          <>
            {plan.explanation && <p className="rounded-xl bg-blue-50 p-3 text-sm">{plan.explanation}</p>}
            <Timeline plan={plan} tasks={tasks} onToggleDone={toggleDone} onEditSlot={editSlot} />
            {plan.overflow.length > 0 && (
              <div className="rounded-xl border border-dashed p-3">
                <p className="mb-1 text-sm font-semibold text-gray-500">Не влізло сьогодні:</p>
                {plan.overflow.map((o) => (
                  <p key={o.task_id} className="text-sm text-gray-600">
                    • {tasks[o.task_id]?.title ?? '—'} <span className="text-gray-400">({o.reason})</span>
                  </p>
                ))}
              </div>
            )}
            <div className="rounded-xl border p-3">
              <p className="mb-2 text-sm font-semibold">Щось змінилось?</p>
              <div className="flex items-center gap-2">
                <input className="flex-1 rounded border p-2 text-sm" value={constraint}
                  placeholder="Напр.: зустрічі 14–16, без важкого"
                  onChange={(e) => setConstraint(e.target.value)} />
                <RecordButton onText={(t) => setConstraint((c) => (c ? c + ' ' : '') + t)} />
              </div>
              <button onClick={replan} disabled={busy || !constraint.trim()}
                className="mt-2 w-full rounded-lg bg-gray-800 p-2 text-sm font-semibold text-white disabled:opacity-40">
                Перепланувати 🔁
              </button>
              {changes.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm text-green-700">
                  {changes.map((ch, i) => <li key={i}>• {ch}</li>)}
                </ul>
              )}
            </div>
          </>
        )}
        {!plan && <p className="pt-8 text-center text-gray-400">Плану ще немає — натисни кнопку ✨</p>}
      </main>
      <TabBar />
    </AuthGate>
  );
}

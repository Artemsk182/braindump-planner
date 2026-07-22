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
      <main className="mx-auto max-w-md space-y-3 px-4 pb-28 pt-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Сьогодні</h1>
          <p className="mt-0.5 text-sm capitalize text-stone-500">
            {new Date().toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        {stale.length > 0 && (
          <div className="rounded-2xl border border-amber-200/60 bg-amber-50 p-3.5 text-sm text-amber-900">
            З минулих днів лишилось {stale.length} невиконаних.
            <button onClick={pullStale} className="ml-2 font-semibold text-amber-700 underline">Перенести на сьогодні</button>
          </div>
        )}
        <button onClick={makePlan} disabled={busy}
          className="w-full rounded-2xl bg-indigo-600 p-4 font-semibold text-white shadow-lg shadow-indigo-600/25 transition active:scale-[0.98] disabled:opacity-40 disabled:shadow-none">
          {busy ? 'AI планує…' : plan ? 'Перескласти план ✨' : 'Сплануй мій день ✨'}
        </button>
        {err && <p className="text-center text-sm text-red-600">{err}</p>}
        {plan && (
          <>
            {plan.explanation && (
              <div className="flex gap-2.5 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-3.5 text-sm text-indigo-950">
                <span className="shrink-0">✨</span>
                <p>{plan.explanation}</p>
              </div>
            )}
            <Timeline plan={plan} tasks={tasks} onToggleDone={toggleDone} onEditSlot={editSlot} />
            {plan.overflow.length > 0 && (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/50 p-3.5">
                <p className="mb-1.5 text-sm font-semibold text-stone-500">Не влізло сьогодні</p>
                {plan.overflow.map((o) => (
                  <p key={o.task_id} className="py-0.5 text-sm text-stone-600">
                    • {tasks[o.task_id]?.title ?? '—'} <span className="text-stone-400">({o.reason})</span>
                  </p>
                ))}
              </div>
            )}
            <div className="rounded-2xl border border-stone-200/60 bg-white p-3.5 shadow-sm">
              <p className="mb-2 text-sm font-semibold">Щось змінилось?</p>
              <div className="flex items-center gap-2">
                <input className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-sm outline-none focus:border-indigo-400 focus:bg-white"
                  value={constraint}
                  placeholder="Напр.: зустрічі 14–16, без важкого"
                  onChange={(e) => setConstraint(e.target.value)} />
                <RecordButton onText={(t) => setConstraint((c) => (c ? c + ' ' : '') + t)} />
              </div>
              <button onClick={replan} disabled={busy || !constraint.trim()}
                className="mt-2.5 w-full rounded-xl bg-stone-900 p-2.5 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-40">
                Перепланувати 🔁
              </button>
              {changes.length > 0 && (
                <ul className="mt-2.5 space-y-1 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
                  {changes.map((ch, i) => <li key={i}>• {ch}</li>)}
                </ul>
              )}
            </div>
          </>
        )}
        {!plan && (
          <div className="pt-10 text-center">
            <p className="text-4xl">🗓</p>
            <p className="mt-2 text-stone-400">Плану ще немає — натисни кнопку ✨</p>
          </div>
        )}
      </main>
      <TabBar />
    </AuthGate>
  );
}

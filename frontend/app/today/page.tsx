'use client';
import { useCallback, useEffect, useState } from 'react';
import { Sparkles, RefreshCw, MessageCircleQuestion, Moon, CalendarDays } from 'lucide-react';
import AuthGate from '@/components/AuthGate';
import RecordButton from '@/components/RecordButton';
import TabBar from '@/components/TabBar';
import AppHeader from '@/components/AppHeader';
import TaskSheet from '@/components/TaskSheet';
import Timeline from '@/components/Timeline';
import WeekStrip from '@/components/WeekStrip';
import { api } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import type { Plan, Task } from '@/lib/types';

const todayStr = () => {
  const d = new Date();
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

export default function Today() {
  const [date, setDate] = useState(todayStr());
  const [plan, setPlan] = useState<Plan | null>(null);
  const [tasks, setTasks] = useState<Record<string, Task>>({});
  const [stale, setStale] = useState<Task[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [constraint, setConstraint] = useState('');
  const [changes, setChanges] = useState<string[]>([]);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [askBusy, setAskBusy] = useState(false);
  const [askErr, setAskErr] = useState('');

  const isToday = date === todayStr();
  const isPast = date < todayStr();

  const load = useCallback(async (d: string) => {
    const [{ data: plans }, { data: ts }, { data: old }] = await Promise.all([
      supabase.from('plans').select('*').eq('date', d).order('version', { ascending: false }).limit(1),
      supabase.from('tasks').select('*').eq('scheduled_date', d),
      supabase.from('tasks').select('*').eq('status', 'today').lt('scheduled_date', todayStr()),
    ]);
    setPlan((plans?.[0] as Plan) ?? null);
    setTasks(Object.fromEntries(((ts as Task[]) ?? []).map((t) => [t.id, t])));
    setStale((old as Task[]) ?? []);
  }, []);

  useEffect(() => {
    Promise.all([
      supabase.from('plans').select('*').eq('date', date).order('version', { ascending: false }).limit(1),
      supabase.from('tasks').select('*').eq('scheduled_date', date),
      supabase.from('tasks').select('*').eq('status', 'today').lt('scheduled_date', todayStr()),
    ]).then(([{ data: plans }, { data: ts }, { data: old }]) => {
      setPlan((plans?.[0] as Plan) ?? null);
      setTasks(Object.fromEntries(((ts as Task[]) ?? []).map((t) => [t.id, t])));
      setStale((old as Task[]) ?? []);
    });
  }, [date]);

  async function makePlan() {
    setBusy(true); setErr('');
    try { await api<Plan>('/api/plan', { method: 'POST', body: JSON.stringify({ date }) }); setChanges([]); await load(date); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Помилка'); }
    finally { setBusy(false); }
  }

  async function replan() {
    setBusy(true); setErr('');
    try {
      const res = await api<Plan & { changes: string[] }>('/api/replan', {
        method: 'POST', body: JSON.stringify({ date, constraint }),
      });
      setChanges(res.changes); setConstraint(''); await load(date);
    } catch (e) { setErr(e instanceof Error ? e.message : 'Помилка'); }
    finally { setBusy(false); }
  }

  async function ask() {
    setAskBusy(true); setAskErr('');
    try {
      const res = await api<{ answer: string }>('/api/ask', { method: 'POST', body: JSON.stringify({ question }) });
      setAnswer(res.answer);
    } catch (e) { setAskErr(e instanceof Error ? e.message : 'Помилка'); }
    finally { setAskBusy(false); }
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

  const patchFields = ['title', 'priority', 'estimate_min', 'deadline', 'status', 'scheduled_date'] as const;

  async function patchTask(id: string, patch: Partial<Task>) {
    const clean: Partial<Task> = {};
    for (const k of patchFields) if (k in patch) (clean as Record<string, unknown>)[k] = patch[k];
    setTasks((m) => (m[id] ? { ...m, [id]: { ...m[id], ...clean } } : m));
    await supabase.from('tasks').update(clean).eq('id', id);
  }

  async function deleteTask(id: string) {
    setOpenTaskId(null);
    await supabase.from('tasks').delete().eq('id', id);
    await load(date);
  }

  async function pullStale() {
    await supabase.from('tasks').update({ scheduled_date: todayStr() })
      .eq('status', 'today').lt('scheduled_date', todayStr());
    await load(date);
  }

  const dayTasks = Object.values(tasks);
  const doneCount = dayTasks.filter((t) => t.status === 'done').length;
  const title = isToday ? 'Сьогодні'
    : new Date(date + 'T00:00:00').toLocaleDateString('uk-UA', { weekday: 'long' });
  const dateWords = new Date(date + 'T00:00:00').toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });
  const dateShort = new Date(date + 'T00:00:00').toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });

  return (
    <AuthGate>
      <AppHeader subtitle={dateWords} />
      <main className="mx-auto max-w-md space-y-3 px-4 pb-28 pt-5">
        <WeekStrip selected={date} onSelect={setDate} />
        {isPast && dayTasks.length > 0 && (
          <p className="text-xs text-slate-400 dark:text-slate-500">Виконано {doneCount} з {dayTasks.length}</p>
        )}

        {isToday && stale.length > 0 && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200/60 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            <span>З минулих днів лишилось{' '}
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-900/50 dark:text-amber-300">{stale.length}</span>
              {' '}невиконаних.
            </span>
            <button onClick={pullStale} className="shrink-0 font-semibold text-amber-700 underline dark:text-amber-300">Перенести</button>
          </div>
        )}

        {!isPast && (
          <button onClick={makePlan} disabled={busy}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-sky-950 p-4 font-semibold text-white shadow-lg shadow-sky-950/20 transition active:scale-[0.98] disabled:opacity-40 disabled:shadow-none">
            {busy ? 'AI планує…' : (
              <>
                <Sparkles size={16} />
                {plan ? 'Перескласти план' : isToday ? 'Сплануй мій день' : 'Сплануй цей день'}
              </>
            )}
          </button>
        )}
        {err && <p className="text-center text-sm text-red-600 dark:text-red-400">{err}</p>}

        {plan && (
          <>
            {plan.explanation && (
              <div className="flex gap-2.5 rounded-2xl border border-sky-100 bg-sky-50/70 p-3.5 text-sm text-sky-950 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
                <Sparkles size={16} className="mt-0.5 shrink-0" />
                <p>{plan.explanation}</p>
              </div>
            )}
            <div className="flex items-baseline justify-between px-1">
              <p className="text-sm font-bold capitalize text-slate-900 dark:text-slate-100">{title}, {dateShort}</p>
              <span className="text-sm font-bold text-slate-400 dark:text-slate-500">({plan.slots.length})</span>
            </div>
            <Timeline plan={plan} tasks={tasks} onToggleDone={toggleDone} onEditSlot={editSlot} onOpenTask={setOpenTaskId} />
            {plan.overflow.length > 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-3.5 dark:border-slate-700 dark:bg-slate-900/50">
                <p className="mb-1.5 text-sm font-semibold text-slate-500 dark:text-slate-400">Не влізло</p>
                {plan.overflow.map((o) => (
                  <p key={o.task_id} className="py-0.5 text-sm text-slate-600 dark:text-slate-400">
                    • {tasks[o.task_id]?.title ?? '—'} <span className="text-slate-400 dark:text-slate-500">({o.reason})</span>
                  </p>
                ))}
              </div>
            )}
            {!isPast && (
              <div className="rounded-2xl border border-slate-200/60 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                  <RefreshCw size={14} /> Щось змінилось?
                </p>
                <div className="flex items-center gap-2">
                  <input className="w-0 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm outline-none focus:border-sky-700 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:focus:bg-slate-800"
                    value={constraint}
                    placeholder="Напр.: зустрічі 14–16, без важкого"
                    onChange={(e) => setConstraint(e.target.value)} />
                  <RecordButton onText={(t) => setConstraint((c) => (c ? c + ' ' : '') + t)} />
                </div>
                <button onClick={replan} disabled={busy || !constraint.trim()}
                  className="mt-2.5 w-full rounded-full bg-sky-950 p-2.5 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-40 dark:border dark:border-white/10">
                  Перепланувати
                </button>
                {changes.length > 0 && (
                  <ul className="mt-2.5 space-y-1 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
                    {changes.map((ch, i) => <li key={i}>• {ch}</li>)}
                  </ul>
                )}
              </div>
            )}
          </>
        )}

        {!plan && dayTasks.length > 0 && (
          <div className="rounded-2xl border border-slate-200/60 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              {isPast ? 'Задачі цього дня' : 'Заплановано на цей день'}
            </p>
            {dayTasks.map((t) => (
              <label key={t.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                <input type="checkbox" checked={t.status === 'done'} className="h-4.5 w-4.5"
                  onChange={(e) => toggleDone(t.id, e.target.checked)} />
                <span className={t.status === 'done' ? 'text-slate-300 line-through dark:text-slate-600' : 'text-slate-700 dark:text-slate-300'}>{t.title}</span>
                <span className="ml-auto text-xs text-slate-400 dark:text-slate-500">{t.estimate_min} хв</span>
              </label>
            ))}
          </div>
        )}

        {!plan && dayTasks.length === 0 && (
          <div className="pt-8 text-center">
            {isPast ? <Moon size={36} className="mx-auto text-slate-300 dark:text-slate-600" />
              : <CalendarDays size={36} className="mx-auto text-slate-300 dark:text-slate-600" />}
            <p className="mt-2 text-slate-400 dark:text-slate-500">
              {isPast ? 'Цього дня задач не було' : isToday ? 'Плану ще немає — натисни кнопку вище' : 'На цей день поки нічого не заплановано'}
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200/60 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
            <MessageCircleQuestion size={14} /> Запитай про свій графік
          </p>
          <div className="flex items-center gap-2">
            <input className="w-0 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-sm outline-none focus:border-sky-700 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:focus:bg-slate-800"
              value={question}
              placeholder="Напр.: що в мене завтра?"
              onChange={(e) => setQuestion(e.target.value)} />
            <RecordButton onText={(t) => setQuestion((q) => (q ? q + ' ' : '') + t)} />
          </div>
          <button onClick={ask} disabled={askBusy || !question.trim()}
            className="mt-2.5 w-full rounded-full bg-sky-950 p-2.5 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-40 dark:border dark:border-white/10">
            {askBusy ? 'Думаю…' : 'Запитати'}
          </button>
          {askErr && <p className="mt-2 text-center text-sm text-red-600 dark:text-red-400">{askErr}</p>}
          {answer && (
            <div className="mt-2.5 flex gap-2.5 rounded-xl border border-sky-100 bg-sky-50 p-3 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
              <Sparkles size={16} className="mt-0.5 shrink-0" />
              <p>{answer}</p>
            </div>
          )}
        </div>
      </main>
      {openTaskId && tasks[openTaskId] && (
        <TaskSheet task={tasks[openTaskId]}
          onChange={(patch) => patchTask(openTaskId, patch)}
          onDelete={() => deleteTask(openTaskId)}
          onClose={() => setOpenTaskId(null)} />
      )}
      <TabBar />
    </AuthGate>
  );
}

'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, TriangleAlert, Check, Inbox as InboxIcon, CalendarDays } from 'lucide-react';
import { api } from '@/lib/api';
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
  const [schedStats, setSchedStats] = useState<{ today: number; tomorrow: number; later: number }>({ today: 0, tomorrow: 0, later: 0 });

  useEffect(() => {
    supabase.from('tasks').select('*').eq('status', 'inbox').order('created_at', { ascending: false })
      .then(({ data }) => setSaved((data as Task[]) ?? []));
  }, []);

  useEffect(() => {
    const d = new Date();
    const iso = (x: Date) => new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const today = iso(d);
    const tomorrow = iso(new Date(d.getTime() + 86400000));
    supabase.from('tasks').select('scheduled_date').eq('status', 'today').gte('scheduled_date', today)
      .then(({ data }) => {
        const rows = (data as { scheduled_date: string }[]) ?? [];
        setSchedStats({
          today: rows.filter((r) => r.scheduled_date === today).length,
          tomorrow: rows.filter((r) => r.scheduled_date === tomorrow).length,
          later: rows.filter((r) => r.scheduled_date > tomorrow).length,
        });
      });
  }, []);

  useEffect(() => {
    supabase.from('locations').select('id,name')
      .then(({ data }) => setLocations((data as { id: string; name: string }[]) ?? []));
  }, []);

  const router = useRouter();
  const [confirmBusy, setConfirmBusy] = useState<'' | 'saving' | 'weaving'>('');

  async function confirmAll() {
    setConfirmBusy('saving');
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
      setConfirmBusy('');
      return;
    }
    setConfirmError('');
    const inserted = (data as Task[]) ?? [];
    setSaved((s) => [...inserted.filter((t) => t.status === 'inbox'), ...s]);
    setPending([]);

    // Auto-weave: якщо на дату нової задачі вже є план — вплітаємо її в нього.
    const byDate = new Map<string, Task[]>();
    for (const t of inserted) {
      if (t.status === 'today' && t.scheduled_date) {
        byDate.set(t.scheduled_date, [...(byDate.get(t.scheduled_date) ?? []), t]);
      }
    }
    if (byDate.size) {
      const dates = [...byDate.keys()];
      const { data: planRows } = await supabase.from('plans').select('date').in('date', dates);
      const planDates = [...new Set(((planRows as { date: string }[]) ?? []).map((p) => p.date))];
      if (planDates.length) {
        setConfirmBusy('weaving');
        try {
          for (const d of planDates) {
            const titles = (byDate.get(d) ?? []).map((t) => `«${t.title}»`).join(', ');
            await api('/api/replan', {
              method: 'POST',
              body: JSON.stringify({ date: d, constraint: `Додано нові задачі: ${titles}. Вбудуй їх у план за пріоритетом і локаціями; менш пріоритетні можеш винести в overflow.` }),
            });
          }
          const todayIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
          if (planDates.includes(todayIso)) { router.push('/today'); return; }
        } catch {
          setConfirmError('Задачі збережено, але вплести в план не вдалося — натисни «Перескласти план» на «Сьогодні»');
        }
      }
    }
    setConfirmBusy('');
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
        {(schedStats.today + schedStats.tomorrow + schedStats.later > 0) && (
          <a href="/today" className="flex items-center gap-2 rounded-2xl border border-slate-200/60 bg-white p-3.5 text-sm shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <CalendarDays size={16} className="shrink-0 text-sky-700 dark:text-sky-400" />
            <span className="w-0 min-w-0 flex-1 truncate text-slate-600 dark:text-slate-300">
              Заплановано: <b>сьогодні {schedStats.today}</b>
              {schedStats.tomorrow > 0 && <> · завтра {schedStats.tomorrow}</>}
              {schedStats.later > 0 && <> · пізніше {schedStats.later}</>}
            </span>
            <span className="shrink-0 text-xs font-semibold text-sky-700 dark:text-sky-400">Відкрити →</span>
          </a>
        )}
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
            <button onClick={confirmAll} disabled={confirmBusy !== ''}
              className="flex w-full items-center justify-center gap-1.5 rounded-full bg-sky-950 p-3.5 font-semibold text-white shadow-lg shadow-sky-950/20 transition active:scale-[0.98] disabled:opacity-40">
              <Check size={16} />
              {confirmBusy === 'saving' ? 'Зберігаю…' : confirmBusy === 'weaving' ? 'Вплітаю в план…' : `Підтвердити ${pending.length} задач`}
            </button>
            {confirmError && <p className="text-center text-sm text-red-600 dark:text-red-400">{confirmError}</p>}
          </>
        )}
        {saved.length > 0 && (
          <p className="pt-1 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Без дати ({saved.length}) — постав «сьогодні», щоб потрапили в план</p>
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

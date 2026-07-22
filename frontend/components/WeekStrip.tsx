'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
const iso = (d: Date) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

function mondayOf(dateStr: string, offsetWeeks: number): Date {
  const d = new Date(dateStr + 'T00:00:00');
  const dow = (d.getDay() + 6) % 7; // 0 = понеділок
  d.setDate(d.getDate() - dow + offsetWeeks * 7);
  return d;
}

interface DayStat { total: number; done: number }

export default function WeekStrip({ selected, onSelect }: {
  selected: string;
  onSelect: (date: string) => void;
}) {
  const [offset, setOffset] = useState(0);
  const [stats, setStats] = useState<Record<string, DayStat>>({});
  const today = iso(new Date());

  const monday = mondayOf(today, offset);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return iso(d);
  });

  useEffect(() => {
    supabase.from('tasks').select('scheduled_date,status')
      .gte('scheduled_date', days[0]).lte('scheduled_date', days[6])
      .then(({ data }) => {
        const m: Record<string, DayStat> = {};
        for (const t of (data as { scheduled_date: string; status: string }[]) ?? []) {
          const s = (m[t.scheduled_date] ??= { total: 0, done: 0 });
          s.total += 1;
          if (t.status === 'done') s.done += 1;
        }
        setStats(m);
      });
    // days повністю визначається offset
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offset]);

  const monthLabel = new Date(days[3] + 'T00:00:00')
    .toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' });

  return (
    <div className="rounded-3xl border border-stone-200/60 bg-white p-3 shadow-sm dark:border-stone-800 dark:bg-stone-900">
      <div className="mb-2 flex items-center justify-between px-1">
        <button onClick={() => setOffset((o) => o - 1)} aria-label="Попередній тиждень"
          className="rounded-full px-2.5 py-1 text-stone-400 hover:bg-stone-100 dark:text-stone-500 dark:hover:bg-stone-800">‹</button>
        <button onClick={() => { setOffset(0); onSelect(today); }}
          className="text-sm font-semibold capitalize text-stone-600 dark:text-stone-300">{monthLabel}</button>
        <button onClick={() => setOffset((o) => o + 1)} aria-label="Наступний тиждень"
          className="rounded-full px-2.5 py-1 text-stone-400 hover:bg-stone-100 dark:text-stone-500 dark:hover:bg-stone-800">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d, i) => {
          const st = stats[d];
          const isSel = d === selected;
          const isToday = d === today;
          const allDone = st && st.total > 0 && st.done === st.total;
          return (
            <button key={d} onClick={() => onSelect(d)}
              className={`flex flex-col items-center rounded-2xl py-2 transition-colors ${
                isSel ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                  : isToday ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300'
                  : 'text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800'}`}>
              <span className={`text-[10px] ${isSel ? 'text-indigo-200' : 'text-stone-400 dark:text-stone-500'}`}>{DAYS[i]}</span>
              <span className="text-sm font-semibold">{Number(d.slice(8, 10))}</span>
              <span className="mt-1 flex h-1.5 items-center gap-0.5">
                {st && st.total > 0 && (allDone
                  ? <span className={`text-[9px] leading-none ${isSel ? 'text-emerald-200' : 'text-emerald-500 dark:text-emerald-400'}`}>✓</span>
                  : Array.from({ length: Math.min(st.total - st.done, 3) }, (_, k) => (
                      <span key={k} className={`h-1 w-1 rounded-full ${isSel ? 'bg-white/80' : 'bg-indigo-400 dark:bg-indigo-500'}`} />
                    )))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

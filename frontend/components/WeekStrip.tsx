'use client';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Check } from 'lucide-react';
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
    <div className="rounded-3xl border border-slate-200/60 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-2 flex items-center justify-between px-1">
        <button onClick={() => setOffset((o) => o - 1)} aria-label="Попередній тиждень"
          className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:text-slate-500 dark:hover:bg-slate-800">
          <ChevronLeft size={16} />
        </button>
        <button onClick={() => { setOffset(0); onSelect(today); }}
          className="text-sm font-semibold capitalize text-slate-600 dark:text-slate-300">{monthLabel}</button>
        <button onClick={() => setOffset((o) => o + 1)} aria-label="Наступний тиждень"
          className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:text-slate-500 dark:hover:bg-slate-800">
          <ChevronRight size={16} />
        </button>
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
                isSel ? 'bg-sky-950 text-white shadow'
                  : isToday ? 'border border-sky-950/20 text-sky-950 dark:border-sky-300/20 dark:text-sky-300'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'}`}>
              <span className={`text-[10px] ${isSel ? 'text-sky-200' : 'text-slate-400 dark:text-slate-500'}`}>{DAYS[i]}</span>
              <span className="text-sm font-semibold">{Number(d.slice(8, 10))}</span>
              <span className="mt-1 flex h-1.5 items-center gap-0.5">
                {st && st.total > 0 && (allDone
                  ? <Check size={10} className={isSel ? 'text-emerald-200' : 'text-emerald-500 dark:text-emerald-400'} />
                  : Array.from({ length: Math.min(st.total - st.done, 3) }, (_, k) => (
                      <span key={k} className={`h-1 w-1 rounded-full ${isSel ? 'bg-white/80' : 'bg-sky-600 dark:bg-sky-500'}`} />
                    )))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

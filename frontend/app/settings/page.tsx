'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthGate from '@/components/AuthGate';
import TabBar from '@/components/TabBar';
import { supabase } from '@/lib/supabase';
import { api } from '@/lib/api';

interface Profile {
  user_id: string; name: string; city: string;
  work_hours: { start: string; end: string };
  energy_window: string; has_car: boolean; travel_minutes: number; rules_text: string;
  telegram_chat_id: number | null; telegram_link_code: string | null;
}

export default function Settings() {
  const [p, setP] = useState<Profile | null>(null);
  const [savedAt, setSavedAt] = useState('');
  const router = useRouter();

  useEffect(() => {
    supabase.from('profiles').select('*').single().then(({ data }) => setP(data as Profile));
  }, []);

  async function save() {
    if (!p) return;
    await supabase.from('profiles').update({
      name: p.name, city: p.city, work_hours: p.work_hours, energy_window: p.energy_window,
      has_car: p.has_car, travel_minutes: p.travel_minutes, rules_text: p.rules_text,
    }).eq('user_id', p.user_id);
    setSavedAt(new Date().toLocaleTimeString());
  }

  const field = 'mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 p-2.5 outline-none focus:border-indigo-400 focus:bg-white dark:border-stone-700 dark:bg-stone-800 dark:focus:bg-stone-800';
  if (!p) return <AuthGate><div className="p-10 text-center text-stone-400 dark:text-stone-500">Завантаження…</div></AuthGate>;
  return (
    <AuthGate>
      <main className="mx-auto max-w-md space-y-4 px-4 pb-28 pt-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Профіль</h1>
          <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">AI планує день, спираючись на ці дані</p>
        </div>

        <div className="space-y-3 rounded-3xl border border-stone-200/60 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <label className="block text-sm font-medium">Імʼя
            <input className={field} value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></label>
          <label className="block text-sm font-medium">Місто (для погоди)
            <input className={field} value={p.city} onChange={(e) => setP({ ...p, city: e.target.value })} /></label>
          <div className="flex gap-2">
            <label className="block flex-1 text-sm font-medium">Початок роботи
              <input type="time" className={field} value={p.work_hours.start}
                onChange={(e) => setP({ ...p, work_hours: { ...p.work_hours, start: e.target.value } })} /></label>
            <label className="block flex-1 text-sm font-medium">Кінець
              <input type="time" className={field} value={p.work_hours.end}
                onChange={(e) => setP({ ...p, work_hours: { ...p.work_hours, end: e.target.value } })} /></label>
          </div>
          <label className="block text-sm font-medium">Пік енергії
            <select className={field} value={p.energy_window}
              onChange={(e) => setP({ ...p, energy_window: e.target.value })}>
              <option value="morning">Ранок</option><option value="afternoon">День</option><option value="evening">Вечір</option>
            </select></label>
          <div className="flex items-end gap-3">
            <label className="flex h-11 flex-1 cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm font-medium dark:border-stone-700 dark:bg-stone-800">
              <input type="checkbox" checked={p.has_car} onChange={(e) => setP({ ...p, has_car: e.target.checked })} /> 🚗 Маю авто
            </label>
            <label className="block flex-1 text-sm font-medium">Дорога, хв
              <input type="number" className={field} value={p.travel_minutes}
                onChange={(e) => setP({ ...p, travel_minutes: Number(e.target.value) })} /></label>
          </div>
          <label className="block text-sm font-medium">Мої правила для AI
            <textarea rows={3} className={field} value={p.rules_text}
              placeholder="Напр.: якщо корпоратив — без авто; спорт не пізніше 20:00"
              onChange={(e) => setP({ ...p, rules_text: e.target.value })} /></label>
          <button onClick={save}
            className="w-full rounded-xl bg-indigo-600 p-3 font-semibold text-white shadow-lg shadow-indigo-600/25 transition active:scale-[0.98]">
            Зберегти
          </button>
          {savedAt && <p className="text-center text-xs text-emerald-600 dark:text-emerald-400">✓ Збережено {savedAt}</p>}
        </div>

        <div className="rounded-3xl border border-stone-200/60 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <p className="mb-1.5 text-sm font-semibold">💬 Telegram</p>
          {p.telegram_chat_id ? (
            <p className="text-sm text-emerald-600 dark:text-emerald-400">✅ Підключено — бот кидає задачі у Вхідні і шле нагадування</p>
          ) : p.telegram_link_code ? (
            <p className="text-sm">Надішли боту <b>@braindump_planner_bot</b> код:{' '}
              <b className="rounded-lg bg-stone-100 px-2 py-0.5 font-mono text-lg tracking-wider dark:bg-stone-800">{p.telegram_link_code}</b></p>
          ) : (
            <button className="rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-500/25 transition active:scale-[0.98]"
              onClick={async () => {
                const code = String(Math.floor(100000 + Math.random() * 900000));
                await supabase.from('profiles').update({ telegram_link_code: code }).eq('user_id', p.user_id);
                setP({ ...p, telegram_link_code: code });
              }}>
              Підключити Telegram
            </button>
          )}
        </div>

        <button onClick={async () => { await supabase.auth.signOut(); router.replace('/login'); }}
          className="w-full rounded-2xl border border-stone-200 bg-white p-3 text-stone-500 shadow-sm transition active:scale-[0.98] dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">Вийти</button>
        <button className="w-full rounded-2xl border border-red-200 bg-red-50/50 p-3 text-red-600 transition active:scale-[0.98] dark:border-red-900 dark:bg-red-950/30 dark:text-red-400"
          onClick={async () => {
            if (!confirm('Видалити ВСІ ваші задачі, плани й дампи? Це незворотно.')) return;
            try {
              await api('/api/account/wipe', { method: 'POST', body: '{}' });
              alert('Дані видалено');
              location.reload();
            } catch {
              alert('Не вдалося видалити дані, спробуй ще раз');
            }
          }}>
          🗑 Видалити всі мої дані
        </button>
        <a href="/privacy" className="block text-center text-xs text-stone-400 underline dark:text-stone-500">Політика приватності</a>
      </main>
      <TabBar />
    </AuthGate>
  );
}

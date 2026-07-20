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

  if (!p) return <AuthGate><div className="p-8 text-center text-gray-400">…</div></AuthGate>;
  return (
    <AuthGate>
      <main className="mx-auto max-w-md space-y-3 p-4 pb-24">
        <h1 className="text-xl font-bold">Профіль</h1>
        <label className="block text-sm">Імʼя
          <input className="mt-1 w-full rounded border p-2" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></label>
        <label className="block text-sm">Місто (для погоди)
          <input className="mt-1 w-full rounded border p-2" value={p.city} onChange={(e) => setP({ ...p, city: e.target.value })} /></label>
        <div className="flex gap-2">
          <label className="block flex-1 text-sm">Початок роботи
            <input type="time" className="mt-1 w-full rounded border p-2" value={p.work_hours.start}
              onChange={(e) => setP({ ...p, work_hours: { ...p.work_hours, start: e.target.value } })} /></label>
          <label className="block flex-1 text-sm">Кінець
            <input type="time" className="mt-1 w-full rounded border p-2" value={p.work_hours.end}
              onChange={(e) => setP({ ...p, work_hours: { ...p.work_hours, end: e.target.value } })} /></label>
        </div>
        <label className="block text-sm">Пік енергії
          <select className="mt-1 w-full rounded border p-2" value={p.energy_window}
            onChange={(e) => setP({ ...p, energy_window: e.target.value })}>
            <option value="morning">Ранок</option><option value="afternoon">День</option><option value="evening">Вечір</option>
          </select></label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={p.has_car} onChange={(e) => setP({ ...p, has_car: e.target.checked })} /> Маю авто
        </label>
        <label className="block text-sm">Час на дорогу, хв
          <input type="number" className="mt-1 w-full rounded border p-2" value={p.travel_minutes}
            onChange={(e) => setP({ ...p, travel_minutes: Number(e.target.value) })} /></label>
        <label className="block text-sm">Мої правила для AI
          <textarea rows={3} className="mt-1 w-full rounded border p-2" value={p.rules_text}
            placeholder="Напр.: якщо корпоратив — без авто; спорт не пізніше 20:00"
            onChange={(e) => setP({ ...p, rules_text: e.target.value })} /></label>
        <button onClick={save} className="w-full rounded-xl bg-blue-600 p-3 font-semibold text-white">Зберегти</button>
        {savedAt && <p className="text-center text-xs text-green-600">Збережено {savedAt}</p>}
        <div className="rounded-xl border p-3">
          <p className="mb-1 text-sm font-semibold">Telegram</p>
          {p.telegram_chat_id ? (
            <p className="text-sm text-green-600">✅ Підключено</p>
          ) : p.telegram_link_code ? (
            <p className="text-sm">Надішли боту <b>@braindump_planner_bot</b> код: <b className="text-lg">{p.telegram_link_code}</b></p>
          ) : (
            <button className="rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-white"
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
          className="w-full rounded-xl border p-3 text-gray-500">Вийти</button>
        <button className="w-full rounded-xl border border-red-300 p-3 text-red-600"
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
        <a href="/privacy" className="block text-center text-xs text-gray-400 underline">Політика приватності</a>
      </main>
      <TabBar />
    </AuthGate>
  );
}

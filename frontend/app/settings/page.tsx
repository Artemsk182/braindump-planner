'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  UserRound, HeartPulse, MapPin, Send, Search, LogOut, Trash2, X, Check,
  Home, Building2, Dumbbell, School, ShoppingCart, BookOpen,
} from 'lucide-react';
import AuthGate from '@/components/AuthGate';
import TabBar from '@/components/TabBar';
import AppHeader from '@/components/AppHeader';
import { supabase } from '@/lib/supabase';
import { api } from '@/lib/api';

interface Profile {
  user_id: string; name: string; city: string;
  work_hours: { start: string; end: string };
  energy_window: string; has_car: boolean; travel_minutes: number; rules_text: string;
  telegram_chat_id: number | null; telegram_link_code: string | null;
  sex: 'm' | 'f' | null; birth_year: number | null; weight_kg: number | null; height_cm: number | null;
  activity_level: number | null; goal: 'lose' | 'maintain' | 'gain' | null; daily_kcal_target: number | null;
}

interface Location { id: string; user_id: string; name: string; address: string; lat: number; lng: number }
interface GeocodeOption { display_name: string; lat: number; lon: number }

function LocationIcon({ name, size = 16 }: { name: string; size?: number }) {
  const n = name.toLowerCase();
  if (n.includes('дім') || n.includes('дом') || n.includes('квартир')) return <Home size={size} />;
  if (n.includes('робот') || n.includes('офіс')) return <Building2 size={size} />;
  if (n.includes('зал') || n.includes('спорт') || n.includes('трену')) return <Dumbbell size={size} />;
  if (n.includes('школ') || n.includes('садок') || n.includes('універ')) return <School size={size} />;
  if (n.includes('лікар') || n.includes('клінік')) return <HeartPulse size={size} />;
  if (n.includes('магазин') || n.includes('маркет')) return <ShoppingCart size={size} />;
  return <MapPin size={size} />;
}

export default function Settings() {
  const [p, setP] = useState<Profile | null>(null);
  const [savedAt, setSavedAt] = useState('');
  const router = useRouter();

  const [locations, setLocations] = useState<Location[]>([]);
  const [locName, setLocName] = useState('');
  const [locAddress, setLocAddress] = useState('');
  const [locOptions, setLocOptions] = useState<GeocodeOption[]>([]);
  const [locBusy, setLocBusy] = useState(false);
  const [locError, setLocError] = useState('');

  useEffect(() => {
    supabase.from('profiles').select('*').single().then(({ data }) => setP(data as Profile));
    supabase.from('locations').select('*').order('created_at').then(({ data }) => setLocations((data as Location[]) ?? []));
  }, []);

  async function save() {
    if (!p) return;
    await supabase.from('profiles').update({
      name: p.name, city: p.city, work_hours: p.work_hours, energy_window: p.energy_window,
      has_car: p.has_car, travel_minutes: p.travel_minutes, rules_text: p.rules_text,
      sex: p.sex, birth_year: p.birth_year, weight_kg: p.weight_kg, height_cm: p.height_cm,
      activity_level: p.activity_level, goal: p.goal, daily_kcal_target: p.daily_kcal_target,
    }).eq('user_id', p.user_id);
    setSavedAt(new Date().toLocaleTimeString());
  }

  function calcKbju() {
    if (!p) return;
    if (!p.sex || !p.birth_year || !p.weight_kg || !p.height_cm || !p.activity_level) {
      alert('Заповни стать, рік народження, вагу, зріст і активність');
      return;
    }
    const age = new Date().getFullYear() - p.birth_year;
    const bmr = 10 * p.weight_kg + 6.25 * p.height_cm - 5 * age + (p.sex === 'm' ? 5 : -161);
    let tdee = bmr * p.activity_level;
    if (p.goal === 'lose') tdee *= 0.85;
    else if (p.goal === 'gain') tdee *= 1.15;
    setP({ ...p, daily_kcal_target: Math.round(tdee) });
  }

  async function findAddress() {
    const q = (locAddress || locName).trim();
    if (q.length < 3) { setLocError('Введи хоча б 3 символи адреси'); return; }
    setLocBusy(true);
    setLocError('');
    setLocOptions([]);
    try {
      const opts = await api<GeocodeOption[]>(`/api/geocode?q=${encodeURIComponent(q)}`);
      if (!opts.length) setLocError('Нічого не знайдено, спробуй іншу адресу');
      setLocOptions(opts);
    } catch {
      setLocError('Геокодинг недоступний, спробуй пізніше');
    } finally {
      setLocBusy(false);
    }
  }

  async function pickAddress(opt: GeocodeOption) {
    if (!p || !locName.trim()) { setLocError('Введи назву місця'); return; }
    const { data } = await supabase.from('locations')
      .insert({ user_id: p.user_id, name: locName.trim(), address: opt.display_name, lat: opt.lat, lng: opt.lon })
      .select().single();
    if (data) setLocations((xs) => [...xs, data as Location]);
    setLocName('');
    setLocAddress('');
    setLocOptions([]);
  }

  async function deleteLocation(id: string) {
    setLocations((xs) => xs.filter((x) => x.id !== id));
    await supabase.from('locations').delete().eq('id', id);
  }

  const field = 'mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 outline-none focus:border-sky-700 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:focus:bg-slate-800';
  if (!p) return (
    <AuthGate>
      <AppHeader subtitle="Профіль" />
      <div className="p-10 text-center text-slate-400 dark:text-slate-500">Завантаження…</div>
    </AuthGate>
  );
  return (
    <AuthGate>
      <AppHeader subtitle="Профіль" />
      <main className="mx-auto max-w-md space-y-4 px-4 pb-28 pt-5">
        <p className="text-sm text-slate-500 dark:text-slate-400">AI планує день, спираючись на ці дані</p>

        <div className="space-y-3 rounded-3xl border border-slate-200/60 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="flex items-center gap-1.5 text-sm font-semibold"><UserRound size={16} /> Основні дані</p>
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
            <label className="flex h-11 flex-1 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium dark:border-slate-700 dark:bg-slate-800">
              <input type="checkbox" checked={p.has_car} onChange={(e) => setP({ ...p, has_car: e.target.checked })} /> Маю авто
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
            className="w-full rounded-full bg-sky-950 p-3 font-semibold text-white shadow-lg shadow-sky-950/20 transition active:scale-[0.98]">
            Зберегти
          </button>
          {savedAt && (
            <p className="flex items-center justify-center gap-1 text-center text-xs text-emerald-600 dark:text-emerald-400">
              <Check size={12} /> Збережено {savedAt}
            </p>
          )}
        </div>

        <div className="space-y-3 rounded-3xl border border-slate-200/60 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="flex items-center gap-1.5 text-sm font-semibold"><HeartPulse size={16} /> Тіло і ціль</p>
          <div className="flex gap-2">
            <label className="block flex-1 text-sm font-medium">Стать
              <select className={field} value={p.sex ?? ''}
                onChange={(e) => setP({ ...p, sex: (e.target.value || null) as Profile['sex'] })}>
                <option value="">—</option>
                <option value="m">Чоловік</option>
                <option value="f">Жінка</option>
              </select></label>
            <label className="block flex-1 text-sm font-medium">Рік народження
              <input type="number" className={field} value={p.birth_year ?? ''}
                onChange={(e) => setP({ ...p, birth_year: e.target.value ? Number(e.target.value) : null })} /></label>
          </div>
          <div className="flex gap-2">
            <label className="block flex-1 text-sm font-medium">Вага, кг
              <input type="number" className={field} value={p.weight_kg ?? ''}
                onChange={(e) => setP({ ...p, weight_kg: e.target.value ? Number(e.target.value) : null })} /></label>
            <label className="block flex-1 text-sm font-medium">Зріст, см
              <input type="number" className={field} value={p.height_cm ?? ''}
                onChange={(e) => setP({ ...p, height_cm: e.target.value ? Number(e.target.value) : null })} /></label>
          </div>
          <label className="block text-sm font-medium">Активність
            <select className={field} value={p.activity_level ?? ''}
              onChange={(e) => setP({ ...p, activity_level: e.target.value ? Number(e.target.value) : null })}>
              <option value="">—</option>
              <option value="1.2">Мінімальна</option>
              <option value="1.375">Легка (1-3 трен/тиж)</option>
              <option value="1.55">Середня (3-5)</option>
              <option value="1.725">Висока (6-7)</option>
            </select></label>
          <label className="block text-sm font-medium">Ціль
            <select className={field} value={p.goal ?? ''}
              onChange={(e) => setP({ ...p, goal: (e.target.value || null) as Profile['goal'] })}>
              <option value="">—</option>
              <option value="lose">Схуднути</option>
              <option value="maintain">Підтримка</option>
              <option value="gain">Набрати</option>
            </select></label>
          <label className="block text-sm font-medium">Денна ціль, ккал
            <input type="number" className={field} value={p.daily_kcal_target ?? ''}
              onChange={(e) => setP({ ...p, daily_kcal_target: e.target.value ? Number(e.target.value) : null })} /></label>
          <button onClick={calcKbju}
            className="w-full rounded-full border border-slate-200 bg-white p-2.5 text-sm font-semibold text-slate-600 transition active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
            Розрахувати КБЖУ
          </button>
          <button onClick={save}
            className="w-full rounded-full bg-sky-950 p-3 font-semibold text-white shadow-lg shadow-sky-950/20 transition active:scale-[0.98]">
            Зберегти
          </button>
        </div>

        <div className="space-y-3 rounded-3xl border border-slate-200/60 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="flex items-center gap-1.5 text-sm font-semibold"><MapPin size={16} /> Мої місця</p>
          {locations.length > 0 && (
            <div className="space-y-1">
              {locations.map((loc) => (
                <div key={loc.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sky-950 dark:bg-slate-700 dark:text-slate-200">
                    <LocationIcon name={loc.name} size={14} />
                  </span>
                  <div className="w-0 min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{loc.name}</p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">{loc.address}</p>
                  </div>
                  <button onClick={() => deleteLocation(loc.id)} aria-label="Видалити місце"
                    className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200 hover:text-red-600 dark:hover:bg-slate-700 dark:hover:text-red-400">
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <label className="block text-sm font-medium">Назва
              <input className={field} value={locName} placeholder="Напр.: Дім, Робота"
                onChange={(e) => setLocName(e.target.value)} /></label>
            <label className="block text-sm font-medium">Адреса
              <input className={field} value={locAddress} placeholder="Напр.: вул. Хрещатик 1, Київ"
                onChange={(e) => setLocAddress(e.target.value)} /></label>
            <button onClick={findAddress} disabled={locBusy}
              className="flex w-full items-center justify-center gap-1.5 rounded-full bg-sky-950 p-2.5 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-40">
              <Search size={14} /> {locBusy ? 'Шукаю…' : 'Знайти'}
            </button>
            {locError && <p className="text-xs text-red-600 dark:text-red-400">{locError}</p>}
            {locOptions.length > 0 && (
              <div className="space-y-1.5">
                {locOptions.map((opt, i) => (
                  <button key={i} onClick={() => pickAddress(opt)}
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-left text-xs text-slate-600 transition active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                    {opt.display_name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200/60 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold"><Send size={16} /> Telegram</p>
          {p.telegram_chat_id ? (
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Підключено
              </span>
              <p className="text-sm text-slate-500 dark:text-slate-400">бот кидає задачі у Вхідні і шле нагадування</p>
            </div>
          ) : p.telegram_link_code ? (
            <p className="text-sm">Надішли боту <b>@braindump_planner_bot</b> код:{' '}
              <b className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-lg tracking-wider dark:bg-slate-800">{p.telegram_link_code}</b></p>
          ) : (
            <button className="rounded-full bg-sky-950 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-950/20 transition active:scale-[0.98]"
              onClick={async () => {
                const code = String(Math.floor(100000 + Math.random() * 900000));
                await supabase.from('profiles').update({ telegram_link_code: code }).eq('user_id', p.user_id);
                setP({ ...p, telegram_link_code: code });
              }}>
              Підключити Telegram
            </button>
          )}
        </div>

        <a href="/story"
          className="flex w-full items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white p-3 text-slate-500 shadow-sm transition active:scale-[0.98] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          <BookOpen size={16} /> Про додаток
        </a>
        <button onClick={async () => { await supabase.auth.signOut(); router.replace('/login'); }}
          className="flex w-full items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white p-3 text-slate-500 shadow-sm transition active:scale-[0.98] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          <LogOut size={16} /> Вийти
        </button>
        <button className="flex w-full items-center justify-center gap-1.5 rounded-full border border-red-200 bg-red-50/50 p-3 text-red-600 transition active:scale-[0.98] dark:border-red-900 dark:bg-red-950/30 dark:text-red-400"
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
          <Trash2 size={16} /> Видалити всі мої дані
        </button>
        <a href="/privacy" className="block text-center text-xs text-slate-400 underline dark:text-slate-500">Політика приватності</a>
      </main>
      <TabBar />
    </AuthGate>
  );
}

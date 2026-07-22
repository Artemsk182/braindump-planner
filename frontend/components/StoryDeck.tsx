'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Mic, Inbox, CalendarDays, ShoppingCart, Check } from 'lucide-react';
import Timeline from '@/components/Timeline';
import type { Plan, Task } from '@/lib/types';

const TOTAL = 9;
const delay = (i: number) => ({ animationDelay: `${i * 120}ms` });
const noop = () => {};

// ---- Мок-дані для слайду 5 (реальний Timeline-компонент) ----
const mkTask = (t: Partial<Task> & { id: string; title: string }): Task => ({
  user_id: 'demo', dump_id: null, type: 'task', priority: 2, estimate_min: 30,
  deadline: null, tags: [], status: 'today', scheduled_date: null,
  is_outdoor: false, is_important: false, bring_items: [], kbju: null, location_id: null, ...t,
});

const deckTasks: Record<string, Task> = Object.fromEntries([
  mkTask({ id: 'landing', title: 'Лендінг', priority: 1, estimate_min: 180 }),
  mkTask({ id: 'investor', title: 'Зустріч з інвестором', type: 'meeting', priority: 1, is_important: true, estimate_min: 60 }),
  mkTask({ id: 'run', title: 'Пробіжка', priority: 3, is_outdoor: true, estimate_min: 45 }),
  mkTask({ id: 'mama', title: 'Подзвонити мамі', priority: 3, estimate_min: 15 }),
].map((t) => [t.id, t]));

const deckPlan: Plan = {
  id: 'deck', date: new Date().toISOString().slice(0, 10), version: 1,
  explanation: '',
  overflow: [{ task_id: 'mama', reason: 'у дні лишилось 15 хв' }],
  slots: [
    { task_id: 'landing', kind: 'task', start: '09:00', end: '12:00', note: 'пік енергії' },
    { task_id: null, kind: 'travel', start: '14:10', end: '14:40', note: 'OSRM: реальні 30 хв' },
    { task_id: null, kind: 'buffer', start: '14:40', end: '15:00', note: null },
    { task_id: 'investor', kind: 'task', start: '15:00', end: '16:00', note: null },
    { task_id: 'run', kind: 'task', start: '18:30', end: '19:15', note: '☀️ без опадів' },
  ],
};

const slides: Array<() => React.ReactNode> = [
  // 1. Титул
  () => (
    <>
      <p className="deck-in text-6xl" style={delay(0)}>🧠</p>
      <h1 className="deck-in mt-6 text-3xl font-bold tracking-tight" style={delay(1)}>BrainDump Planner</h1>
      <p className="deck-in mt-4 text-lg font-medium text-slate-700 dark:text-slate-300" style={delay(2)}>
        Мріяв про особистого асистента, як у мультимільярдера?
      </p>
      <p className="deck-in mt-3 text-sm text-slate-500 dark:text-slate-400" style={delay(3)}>
        Вивали з голови — отримай реалістичний день
      </p>
    </>
  ),

  // 2. Проблема
  () => (
    <>
      <h2 className="deck-in text-2xl font-bold tracking-tight" style={delay(0)}>Проблема</h2>
      <div className="mt-6 w-full space-y-2.5">
        {[
          { icon: '🕰', text: 'Рутина зʼїдає 10+ годин на тиждень: планування, покупки, побут, логістика' },
          { icon: '🌀', text: 'І вона не систематизована — задачі розкидані по голові, чатах і нотатках' },
          { icon: '📚', text: 'Список задач ≠ план: задач на 11 годин, а в дні лише 8' },
        ].map((p, i) => (
          <div key={p.text} className="deck-in flex items-center gap-3 rounded-2xl border border-slate-200/60 bg-white p-4 text-left shadow-sm dark:border-slate-800 dark:bg-slate-900" style={delay(i + 1)}>
            <span className="text-xl">{p.icon}</span>
            <p className="text-sm text-slate-700 dark:text-slate-300">{p.text}</p>
          </div>
        ))}
      </div>
    </>
  ),

  // 3. Рішення
  () => (
    <>
      <h2 className="deck-in text-2xl font-bold tracking-tight" style={delay(0)}>Рішення</h2>
      <p className="deck-in mt-2 text-base font-medium text-sky-950 dark:text-sky-300" style={delay(1)}>
        30 секунд голосом — і хаос стає планом
      </p>
      <div className="mt-6 w-full space-y-2.5">
        {[
          { Icon: Mic, num: '①', title: 'Дамп', text: 'вивалюєш усе підряд' },
          { Icon: Inbox, num: '②', title: 'Вхідні', text: 'AI розбирає на задачі' },
          { Icon: CalendarDays, num: '③', title: 'Сьогодні', text: 'реалістичний таймлайн дня' },
        ].map((s, i) => (
          <div key={s.title} className="deck-in flex items-center gap-3 rounded-2xl border border-slate-200/60 bg-white p-3.5 text-left shadow-sm dark:border-slate-800 dark:bg-slate-900" style={delay(i + 2)}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-950 dark:bg-sky-950/40 dark:text-sky-300">
              <s.Icon size={18} />
            </span>
            <p className="text-sm"><span className="font-semibold">{s.num} {s.title}</span> — {s.text}</p>
          </div>
        ))}
      </div>
    </>
  ),

  // 4. З хаосу — в задачі
  () => (
    <>
      <h2 className="deck-in text-xl font-bold tracking-tight" style={delay(0)}>З хаосу — в задачі</h2>
      <div className="deck-in mt-4 w-full rounded-2xl bg-slate-100 p-4 text-left text-sm italic text-slate-600 dark:bg-slate-800 dark:text-slate-300" style={delay(1)}>
        «завтра о 15 зустріч з інвестором, взяти презентацію… допилити лендінг години на три… на вечерю лазанья — закупитись»
      </div>
      <div className="mt-4 w-full space-y-2">
        {[
          { title: 'Зустріч з інвестором', meta: '📅 15:00 · P1 · 🧳 презентація' },
          { title: 'Допилити лендінг', meta: 'P1 · 180 хв' },
          { title: 'Лазанья на вечерю', meta: '🛒 AI складе список продуктів · ⚖️ і порахує КБЖУ під твою ціль' },
        ].map((c, i) => (
          <div key={c.title} className="deck-in rounded-xl border border-slate-200/60 bg-white p-3 text-left shadow-sm dark:border-slate-800 dark:bg-slate-900" style={delay(i + 2)}>
            <p className="text-sm font-semibold">{c.title}</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{c.meta}</p>
          </div>
        ))}
      </div>
      <p className="deck-in mt-4 text-sm leading-relaxed text-slate-500 dark:text-slate-400" style={delay(5)}>
        AI сам ставить тип, пріоритет, час, локацію і що взяти з собою
      </p>
    </>
  ),

  // 5. Реалістичний день (реальний Timeline)
  () => (
    <>
      <h2 className="deck-in text-xl font-bold tracking-tight" style={delay(0)}>Реалістичний день</h2>
      <div className="deck-in mt-4 w-full text-left" style={delay(1)}>
        <Timeline plan={deckPlan} tasks={deckTasks} onToggleDone={noop} onEditSlot={noop} />
      </div>
      <div className="deck-in mt-2.5 w-full rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-3.5 text-left dark:border-slate-700 dark:bg-slate-900/50" style={delay(2)}>
        <p className="mb-1 text-sm font-semibold text-slate-500 dark:text-slate-400">Не влізло сьогодні</p>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          • Подзвонити мамі <span className="text-slate-400 dark:text-slate-500">(у дні лишилось 15 хв)</span>
        </p>
      </div>
      <p className="deck-in mt-4 text-sm leading-relaxed text-slate-500 dark:text-slate-400" style={delay(3)}>
        Погода, маршрути, твоя енергія — і чесне «не влізло» замість самообману
      </p>
    </>
  ),

  // 6. Асистент скрізь (Telegram-бульбашки)
  () => (
    <>
      <h2 className="deck-in text-xl font-bold tracking-tight" style={delay(0)}>Асистент скрізь</h2>
      <div className="mt-4 w-full space-y-2 text-left">
        {[
          { from: 'bot', text: '🚗 15:40 — час виїжджати: о 16:00 зустріч' },
          { from: 'user', text: 'що в мене завтра?' },
          { from: 'bot', text: 'Синк об 11:00, ревʼю цілей, спортзал…' },
          { from: 'user', text: 'гості о 19, пробіжку скасувати' },
          { from: 'bot', text: 'План оновлено ✅' },
        ].map((m, i) => (
          <div key={i} className={`deck-in flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`} style={delay(i + 1)}>
            <p className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
              m.from === 'user' ? 'bg-sky-950 text-white' : 'bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>
              {m.text}
            </p>
          </div>
        ))}
      </div>
      <p className="deck-in mt-4 text-sm leading-relaxed text-slate-500 dark:text-slate-400" style={delay(6)}>
        Бот сам розуміє: питання, задача чи зміна плану
      </p>
    </>
  ),

  // 7. Побут (grocery-мокап, статична розмітка)
  () => (
    <>
      <h2 className="deck-in text-xl font-bold tracking-tight" style={delay(0)}>Побут</h2>
      <div className="deck-in mt-4 w-full rounded-2xl border border-slate-200/60 bg-white p-4 text-left shadow-sm dark:border-slate-800 dark:bg-slate-900" style={delay(1)}>
        <p className="flex items-center gap-1.5 text-sm font-semibold"><ShoppingCart size={16} /> Лазанья на вечерю — закупитись</p>
        <div className="mt-3 space-y-1.5">
          {[
            { name: 'Листи для лазаньї', qty: '250 г', bought: true },
            { name: 'Фарш', qty: '500 г', bought: false },
            { name: 'Моцарела', qty: '200 г', bought: false },
            { name: 'Томатний соус', qty: '300 г', bought: false },
          ].map((it) => (
            <p key={it.name} className={`flex items-center gap-2 text-sm ${it.bought ? 'text-slate-300 line-through dark:text-slate-600' : 'text-slate-700 dark:text-slate-300'}`}>
              <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded ${it.bought ? 'bg-sky-950 text-white' : 'border border-slate-300 dark:border-slate-600'}`}>
                {it.bought && <Check size={11} />}
              </span>
              {it.name} <span className="text-slate-400 dark:text-slate-500">— {it.qty}</span>
            </p>
          ))}
        </div>
        <div className="mt-3 flex gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-300">540 ккал</span>
          <span>Б 28</span><span>Ж 24</span><span>В 52</span>
          <span className="ml-auto text-slate-400 dark:text-slate-500">на порцію</span>
        </div>
      </div>
      <p className="deck-in mt-4 text-sm leading-relaxed text-slate-500 dark:text-slate-400" style={delay(2)}>
        Скажи, що на вечерю — отримай список покупок і КБЖУ під твою ціль
      </p>
    </>
  ),

  // 8. Цілі (темна картка, North Star + OKR)
  () => (
    <>
      <h2 className="deck-in text-2xl font-bold tracking-tight" style={delay(0)}>Цілі</h2>
      <div className="deck-in mt-4 w-full rounded-2xl bg-slate-900 p-5 text-left text-white shadow-lg" style={delay(1)}>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-400">North Star</p>
        <p className="mt-1 text-lg font-bold leading-snug">Повернути людині 5+ годин щотижня</p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Objective</p>
        <p className="mt-1 text-sm font-semibold leading-snug">Звільнити голову від менеджменту життя</p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Що це означає</p>
        <div className="mt-2 space-y-1.5">
          {[
            'Хвилина на планування — замість 40 щоранку',
            '0 забутих зобовʼязань: памʼять тримає AI',
            'План ніколи не бреше — тільки те, що реально влізе в день',
            'Рутина стає непомітною: нею займається асистент',
          ].map((kr) => (
            <p key={kr} className="border-b border-white/10 pb-1.5 text-sm text-slate-300 last:border-0 last:pb-0">{kr}</p>
          ))}
        </div>
      </div>
    </>
  ),

  // 9. Куди йдемо (roadmap; CTA-кнопка — у футері деку)
  () => (
    <>
      <h2 className="deck-in text-2xl font-bold tracking-tight" style={delay(0)}>Куди йдемо</h2>
      <div className="mt-5 w-full space-y-0 text-left">
        {[
          { icon: '①', title: 'Сьогодні', text: 'План дня, покупки, КБЖУ, Telegram-асистент.', current: true },
          { icon: '②', title: 'Розумна кухня', text: 'Знає запаси вдома, пропонує рецепти з того, що є, докуповує сам — ніщо не летить у смітник.', current: false },
          { icon: '③', title: 'Дії за тебе', text: 'Бронювання, записи, квитки, замовлення: асистент не нагадує — робить.', current: false },
          { icon: '④', title: 'Сімʼя', text: 'Спільний простір: домашні задачі видно всім, можна перехопити таску одне в одного.', current: false },
          { icon: '⑤', title: 'Цифрова тінь', text: 'AI знає твої вподобання, звички, мед-показники, близьких людей. Вчиться з кожного твого дня — і живе твої задачі за тебе.', current: false },
        ].map((r, i, arr) => (
          <div key={r.title} className="deck-in relative flex gap-3 pb-4 last:pb-0" style={delay(i + 1)}>
            {i < arr.length - 1 && (
              <span className="absolute left-[13px] top-7 h-full w-px bg-slate-200 dark:bg-slate-800" />
            )}
            <span className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
              r.current ? 'bg-sky-950 text-white shadow-md shadow-sky-950/30' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
              {r.icon}
            </span>
            <div className={`flex-1 rounded-xl border p-3 shadow-sm ${
              r.current ? 'border-sky-200 bg-sky-50/70 dark:border-sky-900 dark:bg-sky-950/40' : 'border-slate-200/60 bg-white dark:border-slate-800 dark:bg-slate-900'}`}>
              <p className={`text-sm font-semibold ${r.current ? 'text-sky-950 dark:text-sky-100' : ''}`}>
                {r.title}
                {r.current && (
                  <span className="ml-2 rounded-full bg-sky-950 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white">ви тут</span>
                )}
              </p>
              <p className={`mt-1 text-xs leading-relaxed ${r.current ? 'text-sky-950/70 dark:text-sky-100/70' : 'text-slate-600 dark:text-slate-400'}`}>{r.text}</p>
            </div>
          </div>
        ))}
      </div>
    </>
  ),
];

export default function StoryDeck({ mode, onDone }: { mode: 'page' | 'onboarding'; onDone?: () => void }) {
  const [index, setIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const touchY = useRef<number | null>(null);

  const next = useCallback(() => setIndex((i) => Math.min(i + 1, TOTAL - 1)), []);
  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  const finish = useCallback(() => {
    if (typeof window !== 'undefined') localStorage.setItem('onboardingSeen', '1');
    onDone?.();
  }, [onDone]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { prev(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev]);

  function onTouchStart(e: React.TouchEvent) {
    touchX.current = e.touches[0].clientX;
    touchY.current = e.touches[0].clientY;
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    const dy = e.changedTouches[0].clientY - (touchY.current ?? 0);
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) prev(); else next();
    }
    touchX.current = null;
    touchY.current = null;
  }

  const isLast = index === TOTAL - 1;

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className={mode === 'onboarding'
        ? 'fixed inset-0 z-40 flex flex-col bg-[var(--background)]'
        : 'flex min-h-dvh flex-col bg-[var(--background)]'}
    >
      <div className="flex items-center gap-3 px-5 pt-5">
        <div className="flex flex-1 gap-1">
          {Array.from({ length: TOTAL }).map((_, i) => (
            <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${
              i <= index ? 'bg-sky-950 dark:bg-white/90' : 'bg-slate-200 dark:bg-slate-800'}`} />
          ))}
        </div>
        {mode === 'onboarding' && (
          <button onClick={finish}
            className="shrink-0 text-sm text-slate-400 transition-colors hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300">
            Пропустити
          </button>
        )}
      </div>

      <div className="relative flex-1 overflow-y-auto">
        <div key={index} className="mx-auto flex min-h-full w-full max-w-md flex-col items-center justify-center px-6 py-8 text-center">
          {slides[index]()}
        </div>
        <button aria-label="Попередній слайд" onClick={prev} className="absolute inset-y-0 left-0 w-1/3 bg-transparent" />
        <button aria-label="Наступний слайд" onClick={next} className="absolute inset-y-0 right-0 w-2/3 bg-transparent" />
      </div>

      <p className="pb-2 text-center text-xs text-slate-400 dark:text-slate-500">{index + 1}/{TOTAL}</p>

      <div className="px-6 pb-8">
        {isLast ? (
          mode === 'onboarding' ? (
            <button onClick={finish}
              className="w-full rounded-full bg-sky-950 p-4 font-semibold text-white shadow-lg shadow-sky-950/20 transition active:scale-[0.98]">
              Почати
            </button>
          ) : (
            <Link href="/login"
              className="block w-full rounded-full bg-sky-950 p-4 text-center font-semibold text-white shadow-lg shadow-sky-950/20 transition active:scale-[0.98]">
              Спробувати →
            </Link>
          )
        ) : (
          <button onClick={next}
            className="w-full rounded-full bg-sky-950 p-4 font-semibold text-white shadow-lg shadow-sky-950/20 transition active:scale-[0.98]">
            Далі
          </button>
        )}
      </div>
    </div>
  );
}

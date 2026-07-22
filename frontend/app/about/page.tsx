import Link from 'next/link';

export const metadata = { title: 'BrainDump Planner — концепція' };

const pains = [
  { icon: '🌀', text: 'Задачі губляться між головою, нотатками і месенджерами' },
  { icon: '⌛', text: 'Перенести їх у таск-менеджер — окрема робота, яку ніхто не робить' },
  { icon: '📚', text: 'Список задач ≠ план дня: задач на 11 годин, а в дні 8' },
];

const steps = [
  { icon: '🎙', name: 'Дамп', text: 'Вивалюєш усе підряд — голосом або текстом. Без структури, без правил.' },
  { icon: '📥', name: 'Вхідні', text: 'AI розбирає хаос на задачі: пріоритет, тривалість, дедлайн, теги. Ти лише підтверджуєш.' },
  { icon: '📅', name: 'Сьогодні', text: 'Один тап — і готовий реалістичний таймлайн дня з буферами, дорогою та погодою.' },
];

const ai = [
  { icon: '🧩', name: 'Розуміє хаос', text: 'Потік думок стає структурою: типи задач, оцінки часу, дублікати — все саме.' },
  { icon: '⚖️', name: 'Чесний план', text: 'Важке — у твій пік енергії, буфер перед важливими зустрічами, і чесне «не влізло, бо в дні 8 годин».' },
  { icon: '🔁', name: 'Живе перепланування', text: '«Зустрічі 14–16, без важкого» — одна фраза, і день перебудований.' },
  { icon: '💬', name: 'Асистент у Telegram', text: 'Кидаєш думки боту — падають у Вхідні. Бот сам пише: час виїжджати, буде дощ, не забудь документи.' },
];

const krs = [
  { kr: 'Від дампу до плану', target: '≤ 60 секунд' },
  { kr: 'Задач розпізнано коректно (тип, пріоритет, дедлайн)', target: '≥ 90%' },
  { kr: 'План ніколи не перевищує доступні години дня', target: '100%' },
  { kr: 'Пуш «час виїжджати» приходить вчасно', target: '± 2 хв' },
];

const roadmap = [
  { icon: '①', title: 'Зараз — ви тут', text: 'План дня, покупки з КБЖУ, Telegram-асистент.', current: true },
  { icon: '②', title: 'Розумна кухня', text: 'Знає запаси вдома, пропонує рецепти з того, що є, докуповує сам — ніщо не летить у смітник.', current: false },
  { icon: '③', title: 'Дії за тебе', text: 'Бронювання, записи, квитки, замовлення: асистент не нагадує — робить.', current: false },
  { icon: '④', title: 'Сімʼя', text: 'Спільний простір: домашні задачі видно всім, можна перехопити таску одне в одного.', current: false },
  { icon: '⑤', title: 'Цифрова тінь', text: 'AI знає твої вподобання, звички, мед-показники, близьких людей. Вчиться з кожного твого дня — і живе твої задачі за тебе.', current: false },
];

export default function About() {
  return (
    <main className="mx-auto max-w-md px-5 pb-16 pt-14">
      {/* Hero */}
      <div className="text-center">
        <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-sky-950 text-4xl shadow-lg shadow-sky-950/30">🧠</div>
        <h1 className="text-3xl font-bold tracking-tight">BrainDump Planner</h1>
        <p className="mt-2 text-lg text-slate-500 dark:text-slate-400">Вивали з голови — отримай реалістичний день</p>
        <Link href="/login"
          className="mt-6 inline-block rounded-full bg-sky-950 px-8 py-3.5 font-semibold text-white shadow-lg shadow-sky-950/20 transition active:scale-[0.98]">
          Спробувати →
        </Link>
      </div>

      {/* Проблема */}
      <h2 className="mt-14 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Проблема</h2>
      <div className="mt-3 space-y-2.5">
        {pains.map((p) => (
          <div key={p.icon} className="flex items-center gap-3 rounded-2xl border border-slate-200/60 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xl">{p.icon}</span>
            <p className="text-sm text-slate-700 dark:text-slate-300">{p.text}</p>
          </div>
        ))}
      </div>

      {/* Як працює */}
      <h2 className="mt-12 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Як працює</h2>
      <div className="mt-3 space-y-2.5">
        {steps.map((s, i) => (
          <div key={s.name} className="rounded-2xl border border-slate-200/60 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-lg dark:bg-sky-950/40">{s.icon}</span>
              <p className="font-semibold">{i + 1}. {s.name}</p>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{s.text}</p>
          </div>
        ))}
      </div>

      {/* AI */}
      <h2 className="mt-12 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">AI — основа продукту, не декор</h2>
      <div className="mt-3 grid grid-cols-1 gap-2.5">
        {ai.map((a) => (
          <div key={a.name} className="rounded-2xl border border-sky-100 bg-sky-50/50 p-4 dark:border-sky-900 dark:bg-sky-950/40">
            <p className="font-semibold text-sky-950 dark:text-sky-100">{a.icon} {a.name}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-sky-950/70 dark:text-sky-100/70">{a.text}</p>
          </div>
        ))}
      </div>

      {/* Для кого */}
      <h2 className="mt-12 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Для кого</h2>
      <div className="mt-3 rounded-2xl border border-slate-200/60 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          Для зайнятих людей, у яких робота, зустрічі й побут впереміш, а телефон — завжди в руці.
          Застосунок знає твій контекст і планує під тебе:
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {['🌅 пік енергії зранку', '🚗 з авто / без', '🕘 робочі години', '🍷 корпоратив → без авто', '🌧 погода для прогулянок', '🥗 КБЖУ покупок'].map((t) => (
            <span key={t} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">{t}</span>
          ))}
        </div>
      </div>

      {/* OKR */}
      <h2 className="mt-12 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Ціль продукту (OKR)</h2>
      <div className="mt-3 rounded-2xl bg-slate-900 p-5 text-white shadow-lg">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-400">North Star</p>
        <p className="mt-1 text-base font-semibold leading-snug">Повернути людині 5+ годин щотижня · 0 забутих зобовʼязань</p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Objective</p>
        <p className="mt-1 text-lg font-semibold leading-snug">Хаос у голові → реалістичний план дня за хвилину</p>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Key Results</p>
        <div className="mt-2 space-y-2.5">
          {krs.map((k) => (
            <div key={k.kr} className="flex items-baseline justify-between gap-3 border-b border-white/10 pb-2.5 last:border-0 last:pb-0">
              <p className="text-sm text-slate-300">{k.kr}</p>
              <p className="shrink-0 font-mono text-sm font-semibold text-emerald-400">{k.target}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Куди ми йдемо */}
      <h2 className="mt-12 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Куди ми йдемо</h2>
      <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        Мріяв про особистого асистента, як у мультимільярдера? Ми будуємо саме його.
      </p>
      <div className="mt-5 space-y-0">
        {roadmap.map((r, i) => (
          <div key={r.title} className="relative flex gap-3.5 pb-6 last:pb-0">
            {i < roadmap.length - 1 && (
              <span className="absolute left-[15px] top-8 h-full w-px bg-slate-200 dark:bg-slate-800" />
            )}
            <span
              className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                r.current
                  ? 'bg-sky-950 text-white shadow-md shadow-sky-950/30'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              {r.icon}
            </span>
            <div
              className={`flex-1 rounded-2xl border p-4 shadow-sm ${
                r.current
                  ? 'border-sky-200 bg-sky-50/70 dark:border-sky-900 dark:bg-sky-950/40'
                  : 'border-slate-200/60 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <p className={`font-semibold ${r.current ? 'text-sky-950 dark:text-sky-100' : ''}`}>
                {r.title}
                {r.current && (
                  <span className="ml-2 rounded-full bg-sky-950 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                    ви тут
                  </span>
                )}
              </p>
              <p className={`mt-1.5 text-sm leading-relaxed ${r.current ? 'text-sky-950/70 dark:text-sky-100/70' : 'text-slate-600 dark:text-slate-400'}`}>
                {r.text}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Футер */}
      <div className="mt-12 text-center">
        <Link href="/login"
          className="inline-block rounded-full bg-sky-950 px-8 py-3.5 font-semibold text-white shadow-lg shadow-sky-950/20 transition active:scale-[0.98]">
          Спробувати →
        </Link>
        <p className="mt-5 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
          Next.js + Hono на Vercel · Supabase (EU) · OpenAI · Open-Meteo · Telegram Bot API
        </p>
        <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
          Закритий доступ: демо-акаунт надається разом із поданням · <Link href="/privacy" className="underline">Приватність</Link>
        </p>
      </div>
    </main>
  );
}

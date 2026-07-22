'use client';
import { useState } from 'react';

const miniSteps = [
  { icon: '🎙', text: 'Дамп' },
  { icon: '📥', text: 'Вхідні' },
  { icon: '📅', text: 'Сьогодні' },
];

const visionStages = [
  { icon: '①', text: 'План дня, покупки, КБЖУ' },
  { icon: '②', text: 'Запаси вдома' },
  { icon: '③', text: 'Автозамовлення' },
  { icon: '④', text: 'Повний асистент' },
];

function finish() {
  if (typeof window !== 'undefined') localStorage.setItem('onboardingSeen', '1');
}

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const [slide, setSlide] = useState(0);
  const last = slide === 2;

  function next() {
    if (last) {
      finish();
      onDone();
    } else {
      setSlide((s) => s + 1);
    }
  }

  function skip() {
    finish();
    onDone();
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[var(--background)] px-6 pb-8 pt-14">
      <button onClick={skip} className="self-end text-sm text-stone-400 transition-colors hover:text-stone-600 dark:text-stone-500 dark:hover:text-stone-300">
        Пропустити
      </button>

      <div className="flex flex-1 flex-col items-center justify-center text-center">
        {slide === 0 && (
          <>
            <p className="text-5xl">🌀</p>
            <h1 className="mt-6 text-2xl font-bold tracking-tight">Все тримаєш у голові?</h1>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-stone-500 dark:text-stone-400">
              Задачі губляться між головою, нотатками і месенджерами. Список задач — це ще не план дня.
            </p>
          </>
        )}

        {slide === 1 && (
          <>
            <h1 className="text-2xl font-bold tracking-tight">Як це працює</h1>
            <div className="mt-8 flex items-center justify-center gap-3">
              {miniSteps.map((s, i) => (
                <div key={s.text} className="flex items-center gap-3">
                  <div className="flex flex-col items-center gap-2">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-2xl dark:bg-indigo-950/40">{s.icon}</span>
                    <p className="text-xs font-medium text-stone-600 dark:text-stone-400">{s.text}</p>
                  </div>
                  {i < miniSteps.length - 1 && <span className="pb-6 text-stone-300 dark:text-stone-600">→</span>}
                </div>
              ))}
            </div>
            <p className="mt-8 max-w-xs text-sm leading-relaxed text-stone-500 dark:text-stone-400">
              Диктуєш або пишеш — AI розбирає на задачі — отримуєш реалістичний таймлайн дня.
            </p>
          </>
        )}

        {slide === 2 && (
          <>
            <p className="text-5xl">🚀</p>
            <h1 className="mt-6 text-2xl font-bold tracking-tight">Особистий асистент, як у мультимільярдера</h1>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-stone-500 dark:text-stone-400">
              Ми будуємо саме його — крок за кроком.
            </p>
            <div className="mt-6 w-full max-w-xs space-y-2">
              {visionStages.map((v) => (
                <div key={v.text} className="flex items-center gap-3 rounded-xl border border-stone-200/60 bg-white px-3.5 py-2.5 text-left shadow-sm dark:border-stone-800 dark:bg-stone-900">
                  <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">{v.icon}</span>
                  <p className="text-sm text-stone-700 dark:text-stone-300">{v.text}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="flex justify-center gap-1.5 pb-6">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`h-1.5 rounded-full transition-all ${i === slide ? 'w-6 bg-indigo-600' : 'w-1.5 bg-stone-300 dark:bg-stone-700'}`} />
        ))}
      </div>

      <button onClick={next}
        className="w-full rounded-2xl bg-indigo-600 p-4 font-semibold text-white shadow-lg shadow-indigo-600/25 transition active:scale-[0.98]">
        {last ? 'Почати ✨' : 'Далі'}
      </button>
    </div>
  );
}

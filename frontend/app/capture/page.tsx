'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthGate from '@/components/AuthGate';
import TabBar from '@/components/TabBar';
import RecordButton from '@/components/RecordButton';
import Onboarding from '@/components/Onboarding';
import { api } from '@/lib/api';

export default function Capture() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [showOnboarding, setShowOnboarding] = useState(
    () => typeof window !== 'undefined' && !localStorage.getItem('onboardingSeen'),
  );
  const router = useRouter();

  async function parse() {
    setBusy(true); setErr('');
    try {
      const res = await api<{ dump_id: string; result: unknown }>('/api/parse', {
        method: 'POST',
        body: JSON.stringify({ text, source: 'web_text', insert: false }),
      });
      sessionStorage.setItem('pendingParse', JSON.stringify(res));
      router.push('/inbox');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Помилка');
    } finally { setBusy(false); }
  }

  return (
    <AuthGate>
      {showOnboarding && <Onboarding onDone={() => setShowOnboarding(false)} />}
      <main className="mx-auto max-w-md px-4 pb-28 pt-8">
        <h1 className="text-2xl font-bold tracking-tight">Що в голові?</h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Вивали все підряд — задачі, зустрічі, покупки. AI розбереться.</p>

        <div className="mt-5 rounded-3xl border border-stone-200/60 bg-white p-1.5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <textarea value={text} onChange={(e) => setText(e.target.value)}
            rows={7} className="w-full resize-none rounded-[1.25rem] bg-transparent p-3.5 text-[15px] leading-relaxed outline-none placeholder:text-stone-400 dark:placeholder:text-stone-500"
            placeholder="Завтра о 14 зустріч з Олею, купити ліки, на вечерю борщ — треба закупитись…" />
        </div>

        <div className="mt-8 flex flex-col items-center gap-2">
          <RecordButton size="lg" onText={(t) => setText((cur) => (cur ? cur + ' ' : '') + t)} />
          <p className="text-xs text-stone-400 dark:text-stone-500">натисни й диктуй</p>
        </div>

        <button onClick={parse} disabled={busy || !text.trim()}
          className="mt-6 w-full rounded-2xl bg-indigo-600 p-4 font-semibold text-white shadow-lg shadow-indigo-600/25 transition active:scale-[0.98] disabled:opacity-40 disabled:shadow-none">
          {busy ? 'AI розбирає…' : 'Розібрати ✨'}
        </button>
        {err && <p className="mt-3 text-center text-sm text-red-600 dark:text-red-400">{err}</p>}
      </main>
      <TabBar />
    </AuthGate>
  );
}

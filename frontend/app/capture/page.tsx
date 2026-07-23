'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import AuthGate from '@/components/AuthGate';
import TabBar from '@/components/TabBar';
import AppHeader from '@/components/AppHeader';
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
      <AppHeader subtitle="Що в голові?" />
      <main className="mx-auto max-w-md px-4 pb-40 pt-5">
        <h1 className="text-lg font-bold tracking-tight">Що в голові?</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Вивали все підряд — задачі, зустрічі, покупки. AI розбереться.</p>

        <div className="mt-5 rounded-3xl border border-slate-200/60 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <textarea value={text} onChange={(e) => setText(e.target.value)}
            rows={7} className="w-full resize-none rounded-[1.25rem] bg-transparent p-3.5 text-[15px] leading-relaxed outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
            placeholder="Завтра о 14 зустріч з Олею, купити ліки, на вечерю борщ — треба закупитись…" />
        </div>

        <div className="mt-8 flex flex-col items-center gap-2">
          <RecordButton size="lg" onText={(t) => setText((cur) => (cur ? cur + ' ' : '') + t)} />
          <p className="text-xs text-slate-400 dark:text-slate-500">натисни й диктуй</p>
        </div>

        <button onClick={parse} disabled={busy || !text.trim()}
          className="mt-6 flex w-full items-center justify-center gap-1.5 rounded-full bg-sky-950 p-4 font-semibold text-white shadow-lg shadow-sky-950/20 transition active:scale-[0.98] disabled:opacity-40 disabled:shadow-none">
          {busy ? 'AI розбирає…' : <><Sparkles size={16} /> Розібрати</>}
        </button>
        {err && <p className="mt-3 text-center text-sm text-red-600 dark:text-red-400">{err}</p>}
      </main>
      <TabBar />
    </AuthGate>
  );
}

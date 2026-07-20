'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthGate from '@/components/AuthGate';
import TabBar from '@/components/TabBar';
import RecordButton from '@/components/RecordButton';
import { api } from '@/lib/api';

export default function Capture() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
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
      <main className="mx-auto max-w-md p-4 pb-24">
        <h1 className="mb-3 text-xl font-bold">Що в голові?</h1>
        <textarea value={text} onChange={(e) => setText(e.target.value)}
          rows={8} className="w-full rounded-xl border p-3"
          placeholder="Вивали все підряд: справи, зустрічі, покупки…" />
        <div className="mt-4 flex items-center gap-4">
          <RecordButton onText={(t) => setText((cur) => (cur ? cur + ' ' : '') + t)} />
          <button onClick={parse} disabled={busy || !text.trim()}
            className="flex-1 rounded-xl bg-blue-600 p-4 font-semibold text-white disabled:opacity-40">
            {busy ? 'AI розбирає…' : 'Розібрати ✨'}
          </button>
        </div>
        {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
      </main>
      <TabBar />
    </AuthGate>
  );
}

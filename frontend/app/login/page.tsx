'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setErr('Невірний email або пароль');
    else router.replace('/capture');
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 pb-24">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-4xl shadow-lg shadow-indigo-600/30">🧠</div>
        <h1 className="text-2xl font-bold tracking-tight">BrainDump Planner</h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Вивали з голови — отримай реалістичний день</p>
      </div>
      <form onSubmit={submit} className="space-y-3 rounded-3xl border border-stone-200/60 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <input className="w-full rounded-xl border border-stone-200 bg-stone-50 p-3.5 outline-none focus:border-indigo-400 focus:bg-white dark:border-stone-700 dark:bg-stone-800 dark:focus:bg-stone-800 dark:placeholder:text-stone-500" type="email"
          placeholder="Пошта" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="w-full rounded-xl border border-stone-200 bg-stone-50 p-3.5 outline-none focus:border-indigo-400 focus:bg-white dark:border-stone-700 dark:bg-stone-800 dark:focus:bg-stone-800 dark:placeholder:text-stone-500" type="password"
          placeholder="Пароль" value={password} onChange={(e) => setPassword(e.target.value)} />
        {err && <p className="text-sm text-red-600 dark:text-red-400">{err}</p>}
        <button disabled={busy}
          className="w-full rounded-xl bg-indigo-600 p-3.5 font-semibold text-white shadow-lg shadow-indigo-600/25 transition active:scale-[0.98] disabled:opacity-50">
          {busy ? 'Вхід…' : 'Увійти'}
        </button>
      </form>
      <p className="mt-4 text-center text-xs text-stone-400 dark:text-stone-500">Закритий доступ · демо-акаунт видається окремо</p>
      <a href="/about" className="mt-2 text-center text-sm font-medium text-indigo-600 dark:text-indigo-400">Що це? →</a>
    </main>
  );
}

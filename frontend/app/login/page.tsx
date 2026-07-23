'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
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
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-sky-950 text-4xl shadow-lg shadow-sky-950/30">🧠</div>
        <h1 className="text-2xl font-bold tracking-tight">BrainDump Planner</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Вивали з голови — отримай реалістичний день</p>
      </div>
      <form onSubmit={submit} className="space-y-3 rounded-3xl border border-slate-200/60 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <input className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 outline-none focus:border-sky-700 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:focus:bg-slate-800 dark:placeholder:text-slate-500" type="email"
          placeholder="Пошта" value={email} onChange={(e) => setEmail(e.target.value)} />
        <div className="relative">
          <input className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 pr-12 outline-none focus:border-sky-700 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:focus:bg-slate-800 dark:placeholder:text-slate-500"
            type={showPass ? 'text' : 'password'}
            placeholder="Пароль" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" onClick={() => setShowPass((s) => !s)}
            aria-label={showPass ? 'Сховати пароль' : 'Показати пароль'}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300">
            {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {err && <p className="text-sm text-red-600 dark:text-red-400">{err}</p>}
        <button disabled={busy}
          className="w-full rounded-full bg-sky-950 p-3.5 font-semibold text-white shadow-lg shadow-sky-950/20 transition active:scale-[0.98] disabled:opacity-50">
          {busy ? 'Вхід…' : 'Увійти'}
        </button>
      </form>
      <p className="mt-4 text-center text-xs text-slate-400 dark:text-slate-500">Закритий доступ · демо-акаунт видається окремо</p>
      <a href="/story" className="mt-2 text-center text-sm font-medium text-sky-700 dark:text-sky-400">Що це? →</a>
    </main>
  );
}

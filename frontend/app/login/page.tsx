'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setErr('Невірний email або пароль');
    else router.replace('/capture');
  }

  return (
    <main className="mx-auto max-w-sm p-6 pt-20">
      <h1 className="mb-6 text-2xl font-bold">BrainDump Planner</h1>
      <form onSubmit={submit} className="space-y-3">
        <input className="w-full rounded border p-3" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="w-full rounded border p-3" type="password" placeholder="Пароль" value={password} onChange={(e) => setPassword(e.target.value)} />
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button className="w-full rounded bg-blue-600 p-3 font-semibold text-white">Увійти</button>
      </form>
    </main>
  );
}

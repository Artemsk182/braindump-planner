'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { api } from '@/lib/api';
import type { Task } from '@/lib/types';

interface Item { id: string; name: string; qty: string; is_bought: boolean }

export default function GroceryChecklist({ task }: { task: Task }) {
  const [items, setItems] = useState<Item[]>([]);
  const [tip, setTip] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from('task_items').select('*').eq('task_id', task.id)
      .then(({ data }) => setItems((data as Item[]) ?? []));
  }, [task.id]);

  async function generate() {
    setBusy(true);
    try {
      const r = await api<{ tip: string }>('/api/grocery', { method: 'POST', body: JSON.stringify({ task_id: task.id }) });
      setTip(r.tip);
      const { data } = await supabase.from('task_items').select('*').eq('task_id', task.id);
      setItems((data as Item[]) ?? []);
    } finally { setBusy(false); }
  }

  async function toggle(it: Item) {
    setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, is_bought: !x.is_bought } : x)));
    await supabase.from('task_items').update({ is_bought: !it.is_bought }).eq('id', it.id);
  }

  return (
    <div className="mt-2 border-t pt-2">
      {items.length === 0 ? (
        <button onClick={generate} disabled={busy}
          className="w-full rounded-lg bg-green-600 p-2 text-sm font-semibold text-white disabled:opacity-40">
          {busy ? 'AI складає…' : '🛒 Скласти список'}
        </button>
      ) : (
        <>
          {items.map((it) => (
            <label key={it.id} className="flex items-center gap-2 py-1 text-sm">
              <input type="checkbox" checked={it.is_bought} onChange={() => toggle(it)} />
              <span className={it.is_bought ? 'text-gray-400 line-through' : ''}>{it.name} — {it.qty}</span>
            </label>
          ))}
          {task.kbju && (
            <p className="mt-1 text-xs text-gray-500">
              КБЖУ/порція: {task.kbju.kcal} ккал · Б {task.kbju.protein_g} · Ж {task.kbju.fat_g} · В {task.kbju.carbs_g}
            </p>
          )}
          {tip && <p className="mt-1 text-xs text-emerald-700">💡 {tip}</p>}
        </>
      )}
    </div>
  );
}

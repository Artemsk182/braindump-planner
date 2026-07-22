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
    <div className="mt-3 border-t border-stone-100 pt-2.5 dark:border-stone-800">
      {items.length === 0 ? (
        <button onClick={generate} disabled={busy}
          className="w-full rounded-xl bg-emerald-600 p-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-600/20 transition active:scale-[0.98] disabled:opacity-40 disabled:shadow-none">
          {busy ? 'AI складає…' : '🛒 Скласти список'}
        </button>
      ) : (
        <>
          <div className="space-y-0.5">
            {items.map((it) => (
              <label key={it.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1 text-sm transition-colors hover:bg-stone-50 dark:hover:bg-stone-800">
                <input type="checkbox" className="h-4.5 w-4.5" checked={it.is_bought} onChange={() => toggle(it)} />
                <span className={it.is_bought ? 'text-stone-300 line-through dark:text-stone-600' : 'text-stone-700 dark:text-stone-300'}>
                  {it.name} <span className="text-stone-400 dark:text-stone-500">— {it.qty}</span>
                </span>
              </label>
            ))}
          </div>
          {task.kbju && (
            <div className="mt-2 flex gap-3 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-500 dark:bg-stone-800 dark:text-stone-400">
              <span className="font-semibold text-stone-700 dark:text-stone-300">{task.kbju.kcal} ккал</span>
              <span>Б {task.kbju.protein_g}</span>
              <span>Ж {task.kbju.fat_g}</span>
              <span>В {task.kbju.carbs_g}</span>
              <span className="ml-auto text-stone-400 dark:text-stone-500">на порцію</span>
            </div>
          )}
          {tip && <p className="mt-1.5 px-1 text-xs text-emerald-700 dark:text-emerald-400">💡 {tip}</p>}
        </>
      )}
    </div>
  );
}

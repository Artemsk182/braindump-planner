'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default function AppHeader({ subtitle }: { subtitle?: string }) {
  const [name, setName] = useState('');

  useEffect(() => {
    supabase.from('profiles').select('name').single()
      .then(({ data }) => setName((data as { name?: string } | null)?.name ?? ''));
  }, []);

  return (
    <div className="bg-sky-950 px-4 pb-4 pt-6">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 font-semibold text-white">
          {initials(name)}
        </span>
        <div className="w-0 min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-white">{name || 'BrainDump Planner'}</p>
          {subtitle && <p className="truncate text-xs text-sky-200/70">{subtitle}</p>}
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Онлайн
        </span>
      </div>
    </div>
  );
}

'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const tabs = [
  { href: '/capture', icon: '🎙', label: 'Дамп' },
  { href: '/inbox', icon: '📥', label: 'Вхідні' },
  { href: '/today', icon: '📅', label: 'Сьогодні' },
  { href: '/settings', icon: '⚙️', label: 'Профіль' },
];

export default function TabBar() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto mb-4 flex w-fit items-center gap-1 rounded-full border border-white/10 bg-stone-900/90 p-2 shadow-2xl shadow-stone-900/40 backdrop-blur-md">
        {tabs.map((t) => {
          const active = path === t.href;
          return (
            <Link key={t.href} href={t.href}
              className={`flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm transition-all ${
                active
                  ? 'bg-indigo-500 font-semibold text-white shadow-lg shadow-indigo-500/40'
                  : 'text-stone-400 hover:text-stone-200'
              }`}>
              <span>{t.icon}</span>
              <span className={active ? '' : 'hidden'}>{t.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

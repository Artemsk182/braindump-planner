'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const tabs = [
  { href: '/capture', icon: '🎙', label: 'Дамп' },
  { href: '/inbox', icon: '📥', label: 'Inbox' },
  { href: '/today', icon: '📅', label: 'Сьогодні' },
  { href: '/settings', icon: '⚙️', label: 'Профіль' },
];

export default function TabBar() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto mb-3 flex w-fit items-center gap-1 rounded-full border border-stone-200/60 bg-white/90 p-1.5 shadow-lg shadow-stone-900/5 backdrop-blur">
        {tabs.map((t) => {
          const active = path === t.href;
          return (
            <Link key={t.href} href={t.href}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm transition-colors ${
                active ? 'bg-indigo-600 font-semibold text-white' : 'text-stone-500 hover:bg-stone-100'
              }`}>
              <span>{t.icon}</span>
              <span className={active ? '' : 'hidden min-[400px]:inline'}>{t.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Mic, Inbox, CalendarDays, UserRound } from 'lucide-react';

const tabs = [
  { href: '/capture', icon: Mic, label: 'Дамп' },
  { href: '/inbox', icon: Inbox, label: 'Вхідні' },
  { href: '/today', icon: CalendarDays, label: 'Сьогодні' },
  { href: '/settings', icon: UserRound, label: 'Профіль' },
];

export default function TabBar() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto mb-4 flex w-fit items-center gap-1 rounded-full border border-white/10 bg-sky-950/95 p-2 shadow-2xl backdrop-blur">
        {tabs.map((t) => {
          const active = path === t.href;
          const Icon = t.icon;
          return (
            <Link key={t.href} href={t.href} aria-label={t.label}
              className={`flex items-center justify-center rounded-xl p-2.5 transition-colors ${
                active ? 'bg-white/15 text-white' : 'text-sky-200/50 hover:text-sky-100'
              }`}>
              <Icon size={20} />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

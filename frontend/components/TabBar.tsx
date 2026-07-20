'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const tabs = [
  { href: '/capture', label: '🎙 Дамп' },
  { href: '/inbox', label: '📥 Inbox' },
  { href: '/today', label: '📅 Сьогодні' },
  { href: '/settings', label: '⚙️' },
];

export default function TabBar() {
  const path = usePathname();
  return (
    <nav className="fixed bottom-0 inset-x-0 flex border-t bg-white">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href}
          className={`flex-1 py-3 text-center text-sm ${path === t.href ? 'font-bold text-blue-600' : 'text-gray-500'}`}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

'use client';

import { Fuel, Gauge, LogOut, Truck, Users, Wrench } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logout } from '@/app/actions/auth';

const ITEMS = [
  { href: '/', label: 'Aperçu', icon: Gauge },
  { href: '/vehicles', label: 'Véhicules', icon: Truck },
  { href: '/work-orders', label: 'Interventions', icon: Wrench },
  { href: '/fuel', label: 'Carburant', icon: Fuel },
  { href: '/drivers', label: 'Chauffeurs', icon: Users },
];

function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ company, badge }: { company: string; badge: number }) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-card lg:flex">
      <div className="px-5 pt-6 pb-5">
        <p className="font-display text-xl leading-tight font-semibold">{company}</p>
        <p className="text-sm text-steel">Suivi de flotte</p>
      </div>
      <nav aria-label="Navigation principale" className="flex-1 px-3">
        <ul className="space-y-0.5">
          {ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-md px-3 py-2 text-[15px] ${
                    active ? 'bg-ink font-medium text-white' : 'text-steel hover:bg-line-soft hover:text-ink'
                  }`}
                >
                  <Icon className={`h-[18px] w-[18px] ${active ? 'text-signal' : ''}`} aria-hidden />
                  <span className="flex-1">{label}</span>
                  {href === '/work-orders' && badge > 0 && (
                    <span
                      className="rounded-full bg-signal px-1.5 text-[13px] font-semibold text-ink"
                      aria-label={`${badge} à faire`}
                    >
                      {badge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <form action={logout} className="border-t border-line-soft p-3">
        <button
          type="submit"
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-[15px] text-steel hover:bg-line-soft hover:text-ink"
        >
          <LogOut className="h-[18px] w-[18px]" aria-hidden />
          Se déconnecter
        </button>
      </form>
    </aside>
  );
}

/** Bottom tab bar on phones. */
export function TabBar({ badge }: { badge: number }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center gap-0.5 py-2 text-[12px] ${active ? 'font-semibold text-ink' : 'text-steel'}`}
              >
                <Icon className={`h-5 w-5 ${active ? 'text-ink' : ''}`} aria-hidden />
                {label}
                {active && <span aria-hidden className="absolute top-0 h-0.5 w-8 rounded-b bg-signal" />}
                {href === '/work-orders' && badge > 0 && (
                  <span className="absolute top-1 right-[calc(50%-18px)] h-2 w-2 rounded-full bg-over" aria-hidden />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

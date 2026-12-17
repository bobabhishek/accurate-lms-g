'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import AppFooter from './AppFooter';
import AppHeader, { ADMIN_SUBNAV_ITEMS, TUTOR_SUBNAV_ITEMS } from './AppHeader';
import { DashboardSkeleton } from './Skeletons';
import { getDashboardPath, useAuth, type Role } from '../lib/auth-context';
import { normalizePathname } from '../lib/navigation-history';

export default function DashboardShell({
  children,
  role,
}: {
  children: React.ReactNode;
  role: NonNullable<Role>;
}) {
  const pathname = usePathname();
  const normPath = normalizePathname(pathname);
  const router = useRouter();
  const { role: activeRole, isHydrated } = useAuth();

  useEffect(() => {
    if (!isHydrated) return;
    if (!activeRole) {
      router.replace('/login');
      return;
    }
    if (activeRole !== role) {
      router.replace(getDashboardPath(activeRole));
    }
  }, [isHydrated, activeRole, role, router]);

  if (!isHydrated || activeRole !== role) {
    return <DashboardSkeleton isAdmin={role === 'admin' || role === 'tutor'} />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F6F8] text-[#14161A] antialiased">
      <AppHeader />

      {(role === 'admin' || role === 'tutor') && (
        <div className="border-b border-slate-200/90 bg-[#F9FAFB] print:hidden">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10">
            <nav
              className="flex min-h-11 items-center gap-1.5 overflow-x-auto no-scrollbar py-2 pr-4 sm:pr-0 snap-x snap-mandatory"
              aria-label={role === 'tutor' ? 'Tutor console sections' : 'Admin console sections'}
            >
              {(role === 'tutor' ? TUTOR_SUBNAV_ITEMS : ADMIN_SUBNAV_ITEMS).map((item) => {
                const active = normPath === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`inline-flex min-h-9 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs transition-colors ${
                      active
                        ? 'bg-[#14161A] font-semibold text-white'
                        : 'font-medium text-[#4E5563] hover:bg-white hover:text-[#14161A]'
                    }`}
                  >
                    <span className={active ? 'text-[#C81E2B]' : 'text-[#687080]'}>{item.icon}</span>
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      <main className="flex-1 w-full">{children}</main>

      <AppFooter />
    </div>
  );
}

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
    <div className="flex min-h-screen flex-col bg-[#F5F2F3] text-[#18181B] antialiased">
      <AppHeader />

      {(role === 'admin' || role === 'tutor') && (
        <div className="border-b border-[#E4E0E2] bg-white/95 backdrop-blur-xs shadow-[0_1px_3px_rgba(24,24,27,0.04)] print:hidden">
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
                    className={`inline-flex min-h-9 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs transition-all duration-150 ${
                      active
                        ? 'bg-[#18181B] font-semibold text-white shadow-xs'
                        : 'font-medium text-[#64748B] hover:bg-[#FFF1F3] hover:text-[#18181B]'
                    }`}
                  >
                    <span className={active ? 'text-[#C8102E]' : 'text-[#64748B]'}>{item.icon}</span>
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

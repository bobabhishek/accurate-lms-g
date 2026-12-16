'use client';

import Link from 'next/link';
import { getDashboardPath, useAuth } from '../lib/auth-context';

export default function AppFooter() {
  const { role, isHydrated } = useAuth();
  const effectiveRole = isHydrated ? role : null;

  return (
    <footer className="border-t border-slate-200/90 bg-white print:hidden">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10 text-xs text-[#687080]">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-medium text-[#4E5563]">Accurate Academy</span>
          <span className="text-slate-300">·</span>
          <span>Accurate Gauging &amp; Instruments</span>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          {effectiveRole && (
            <Link
              href={getDashboardPath(effectiveRole)}
              className="font-medium text-[#4E5563] transition-colors hover:text-[#14161A]"
            >
              {effectiveRole === 'learner' ? 'My learning' : 'Dashboard'}
            </Link>
          )}
          <Link href="/courses" className="font-medium text-[#4E5563] transition-colors hover:text-[#14161A]">
            Courses
          </Link>
          <Link href="/help" className="font-medium text-[#4E5563] transition-colors hover:text-[#C81E2B]">
            Help &amp; support
          </Link>
        </div>
      </div>
    </footer>
  );
}

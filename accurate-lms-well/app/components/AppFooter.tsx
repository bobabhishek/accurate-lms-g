'use client';

import Link from 'next/link';
import { getDashboardPath, useAuth } from '../lib/auth-context';

export default function AppFooter() {
  const { role, isHydrated } = useAuth();
  const effectiveRole = isHydrated ? role : null;

  return (
    <footer className="border-t border-white/10 bg-[#18181B] text-zinc-400 print:hidden">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 font-semibold text-white">
            <span className="h-2 w-2 rounded-full bg-[#C8102E]" aria-hidden="true" />
            Accurate Academy
          </span>
          <span className="text-zinc-600">·</span>
          <span className="text-zinc-400">Accurate Gauging &amp; Instruments · Center for Quality Excellence</span>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          {effectiveRole && (
            <Link
              href={getDashboardPath(effectiveRole)}
              className="font-medium text-zinc-300 transition-colors hover:text-white"
            >
              {effectiveRole === 'learner' ? 'My learning' : 'Dashboard'}
            </Link>
          )}
          <Link href="/courses" className="font-medium text-zinc-300 transition-colors hover:text-white">
            Courses
          </Link>
          <Link href="/community" className="font-medium text-zinc-300 transition-colors hover:text-white">
            Community
          </Link>
          <Link href="/help" className="font-medium text-zinc-300 transition-colors hover:text-[#FFF1F3]">
            Help &amp; support
          </Link>
        </div>
      </div>
    </footer>
  );
}

'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { getDashboardPath, useAuth } from '../lib/auth-context';
import LmsShell, { Panel } from '../components/LmsShell';
import SignInForm from '../components/SignInForm';
import SmartBackLink from '../components/SmartBackLink';

export default function LoginPage() {
  const { role, isHydrated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isHydrated && role) {
      router.replace(getDashboardPath(role));
    }
  }, [isHydrated, role, router]);

  return (
    <LmsShell>
      <section className="flex flex-1 items-center justify-center px-4 py-12 sm:px-8 sm:py-16 lg:px-10">
        <div className="w-full max-w-md space-y-5">
          <div>
            <SmartBackLink
              fallbackHref="/"
              fallbackLabel="Back to course catalog"
              className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-[#4E5563] transition-colors hover:text-[#C81E2B]"
            />
            <p className="font-mono text-xs font-medium text-[#C81E2B]">Accurate Academy</p>
            <h1 className="mt-1.5 text-2xl sm:text-[28px] font-semibold tracking-[-0.015em] text-[#14161A]">
              Sign in to your portal
            </h1>
            <p className="mt-1.5 text-sm text-[#4E5563]">
              Access your assigned courses, assessments, and progress records.
            </p>
          </div>

          <Panel className="p-6 sm:p-7">
            {isHydrated && role ? (
              <div className="space-y-3 py-4" aria-busy="true" aria-label="Redirecting to workspace">
                <div className="h-4 w-40 rounded shimmer" />
                <div className="h-10 w-full rounded-lg shimmer" />
                <div className="h-10 w-full rounded-lg shimmer" />
              </div>
            ) : (
              <SignInForm />
            )}
          </Panel>

          <div className="flex items-center justify-center gap-2 pt-1 text-xs text-[#687080]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#16A34A]" strokeWidth={1.5} />
            <span>Accurate Center for Quality Excellence</span>
          </div>
        </div>
      </section>
    </LmsShell>
  );
}

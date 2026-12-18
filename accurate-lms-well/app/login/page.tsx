'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Award, CheckCircle2, Globe2, MessageSquare, ShieldCheck } from 'lucide-react';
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
      <section className="mx-auto max-w-[1200px] px-4 py-8 sm:px-8 sm:py-12 lg:px-10">
        <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_8px_30px_rgba(24,24,27,0.06)] lg:grid-cols-12">
          {/* Left Industrial Metrology Brand Panel */}
          <div className="relative flex flex-col justify-between bg-[#18181B] p-7 text-white sm:p-10 lg:col-span-6">
            <div
              className="pointer-events-none absolute inset-0 opacity-15"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.12) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }}
            />
            <div className="relative space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-mono font-medium text-[#FFF1F3]">
                <span className="h-2 w-2 rounded-full bg-[#C8102E]" />
                <span>ACCURATE ACADEMY · INDUSTRIAL METROLOGY</span>
              </div>

              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-tight">
                  Precision engineering training, built for shop-floor &amp; QA teams.
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                  Master ASME Y14.5 GD&amp;T, ISO 286 Limits &amp; Fits, CMM operations, and
                  measurement system analysis with structured assessments and direct instructor Q&amp;A.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                {[
                  {
                    icon: <Globe2 className="h-4 w-4 text-[#C8102E]" />,
                    title: 'Multilingual HD Video & Personal Notes',
                    desc: 'Switch seamlessly between English, Kannada, and Marathi with timestamped notes.',
                  },
                  {
                    icon: <MessageSquare className="h-4 w-4 text-[#C8102E]" />,
                    title: 'Direct Instructor & Batch Q&A',
                    desc: 'Ask moment-specific questions while watching or collaborate in private cohort batches.',
                  },
                  {
                    icon: <Award className="h-4 w-4 text-[#C8102E]" />,
                    title: 'Verified Competency Certification',
                    desc: 'Gate assessments, practical lab verification, and QR-verified completion credentials.',
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5"
                  >
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF1F3]">
                      {item.icon}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-white">{item.title}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-300">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative mt-8 flex items-center gap-2 border-t border-white/10 pt-5 text-xs text-zinc-400">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" />
              <span>Accurate Center for Quality Excellence · Pune, India</span>
            </div>
          </div>

          {/* Right Sign-In Panel */}
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-6">
            <div className="mx-auto w-full max-w-md space-y-5">
              <div>
                <SmartBackLink
                  fallbackHref="/"
                  fallbackLabel="Back to course catalog"
                  className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] transition-colors hover:text-[#C8102E]"
                />
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C8102E]">
                  Portal Access
                </p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#18181B]">
                  Sign in to your account
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#64748B]">
                  Access your assigned courses, Q&amp;A inbox, or management console.
                </p>
              </div>

              <Panel className="p-5 sm:p-6 shadow-none border-[#E5E7EB]">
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

              <div className="flex items-center justify-center gap-2 text-xs text-[#64748B]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#15803D]" strokeWidth={1.5} />
                <span>Role-based Student, Tutor &amp; Admin authentication</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </LmsShell>
  );
}

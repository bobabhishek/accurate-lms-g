'use client';

import Link from 'next/link';
import { Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../lib/auth-context';
import { Eyebrow, Panel } from './LmsShell';
import SignInForm from './SignInForm';
import { LessonWorkspaceSkeleton, QuizWorkspaceSkeleton } from './Skeletons';
import SmartBackLink from './SmartBackLink';

export default function RequireLessonAuth({
  children,
  lessonTitle,
  backHref = '/courses/gdt-fundamentals',
  backLabel = 'Back to course syllabus',
  resourceType = 'video',
}: {
  children: React.ReactNode;
  lessonTitle?: string;
  backHref?: string;
  backLabel?: string;
  resourceType?: 'video' | 'quiz';
}) {
  const { role, isHydrated } = useAuth();

  if (!isHydrated) {
    return resourceType === 'quiz' ? <QuizWorkspaceSkeleton /> : <LessonWorkspaceSkeleton />;
  }

  if (!role) {
    const isQuiz = resourceType === 'quiz';
    return (
      <section className="border-b border-slate-200 bg-[#F7F7F8] py-10 sm:py-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-lg">
            <SmartBackLink
              fallbackHref={backHref}
              fallbackLabel={backLabel}
              className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#4E5563] transition-colors hover:text-[#C81E2B]"
            />

            <Panel className="p-6 sm:p-7">
              <div className="flex items-start gap-3.5 border-b border-slate-200 pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#C81E2B]">
                  <Lock className="h-4 w-4" strokeWidth={1.5} />
                </div>
                <div className="min-w-0">
                  <Eyebrow>Sign in required</Eyebrow>
                  <h1 className="mt-1 text-lg sm:text-xl font-semibold tracking-tight text-[#14161A] leading-snug">
                    {isQuiz ? 'Sign in to take chapter tests' : 'Sign in to watch this lecture'}
                  </h1>
                  {lessonTitle && (
                    <p className="mt-1 text-xs font-medium text-[#4E5563] truncate">{lessonTitle}</p>
                  )}
                </div>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[#4E5563]">
                {isQuiz
                  ? 'Chapter tests and score tracking are reserved for signed-in learners and instructors.'
                  : 'Lecture videos and interactive engineering exercises require an active Accurate Academy login.'}
              </p>

              <div className="mt-5">
                <SignInForm compact stayOnPage />
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs">
                <Link
                  href="/#tracks"
                  className="font-medium text-[#4E5563] transition-colors hover:text-[#C81E2B]"
                >
                  Browse course catalog
                </Link>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" strokeWidth={1.5} /> Protected learning content
                </span>
              </div>
            </Panel>
          </div>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}

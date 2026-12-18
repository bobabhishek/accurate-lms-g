'use client';

import { useState } from 'react';
import { Check, Mail, MapPin, Phone } from 'lucide-react';
import PublicShell, { Panel } from '../components/PublicShell';
import SmartBackLink from '../components/SmartBackLink';

const supportTopics = [
  {
    question: 'How do I access course video lessons and assessments?',
    answer:
      'Sign in using the credentials issued by your Accurate Academy coordinator. Active courses appear under My Learning on your dashboard.',
  },
  {
    question: 'How are chapter completions and quizzes tracked?',
    answer:
      'Progress is recorded per chapter as you watch lectures and complete the associated chapter knowledge checks.',
  },
  {
    question: 'How do I register and enroll in a course?',
    answer:
      'Create your learner account directly using your email address on the sign-in page, then enroll in any available track from the Course Catalog.',
  },
];

export default function HelpSupportPage() {
  const [sent, setSent] = useState(false);

  return (
    <PublicShell>
      <section className="border-b border-[#E5E7EB] bg-[#18181B] text-white">
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 sm:py-10 lg:px-10">
          <SmartBackLink
            fallbackHref="/"
            fallbackLabel="Back to portal"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white"
          />
          <h1 className="mt-3 text-2xl sm:text-[28px] font-semibold tracking-[-0.015em] text-white">
            Help and learner support
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-zinc-300">
            Technical assistance for course access, video playback, assessments, and certificate verification.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1440px] grid-cols-1 gap-8 px-4 py-8 sm:px-8 sm:py-10 lg:grid-cols-12 lg:px-10">
        <div className="lg:col-span-5 space-y-5">
          <h2 className="text-lg font-semibold text-[#14161A]">Common questions</h2>
          <div className="space-y-3">
            {supportTopics.map((item) => (
              <div key={item.question} className="rounded-xl border border-[#E4E0E2] bg-white p-4 shadow-[0_2px_8px_rgba(24,24,27,0.04)]">
                <h3 className="text-sm font-semibold text-[#18181B]">{item.question}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{item.answer}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[#E4E0E2] bg-white p-5 space-y-3 text-xs text-[#4E5563] shadow-[0_2px_8px_rgba(24,24,27,0.04)]">
            <p className="text-sm font-semibold text-[#14161A]">Direct support channels</p>
            <p className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 shrink-0 text-[#687080]" strokeWidth={1.5} />
              <span>academy@accurategauging.com</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-[#687080]" strokeWidth={1.5} />
              <span className="font-mono tabular-nums">+91 80 4000 2026</span>
            </p>
            <p className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 shrink-0 text-[#687080]" strokeWidth={1.5} />
              <span>Pune, Bengaluru, Chennai</span>
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <Panel className="p-6 sm:p-8">
            <h2 className="text-xl font-semibold tracking-tight text-[#14161A]">Submit a support request</h2>
            <p className="mt-1 text-sm text-[#4E5563]">
              Include your registered email address and batch ID for faster resolution.
            </p>

            {sent ? (
              <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
                <div className="flex items-center gap-2 font-semibold">
                  <Check className="h-4 w-4 text-[#16A34A]" strokeWidth={1.5} />
                  <span>Support ticket logged</span>
                </div>
                <p className="mt-1.5 text-xs text-emerald-800">
                  The ACQE support desk has received your request and will reply to your email.
                </p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="mt-4 rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100"
                >
                  Send another request
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSent(true);
                }}
                className="mt-6 space-y-4"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="support-name" className="mb-1.5 block text-xs font-medium text-[#14161A]">
                      Full name
                    </label>
                    <input
                      id="support-name"
                      required
                      placeholder="Your name"
                      className="h-10 w-full rounded-lg border border-slate-200/90 bg-[#F5F6F8] px-3 text-sm text-[#14161A] placeholder:text-[#687080] outline-none transition-colors focus:border-[#C81E2B] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="support-email" className="mb-1.5 block text-xs font-medium text-[#14161A]">
                      Registered email
                    </label>
                    <input
                      id="support-email"
                      required
                      type="email"
                      placeholder="you@company.com"
                      className="h-10 w-full rounded-lg border border-slate-200/90 bg-[#F5F6F8] px-3 text-sm text-[#14161A] placeholder:text-[#687080] outline-none transition-colors focus:border-[#C81E2B] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="support-topic" className="mb-1.5 block text-xs font-medium text-[#14161A]">
                    Issue category
                  </label>
                  <select
                    id="support-topic"
                    className="h-10 w-full rounded-lg border border-slate-200/90 bg-[#F5F6F8] px-3 text-sm text-[#14161A] outline-none transition-colors focus:border-[#C81E2B] focus:bg-white"
                  >
                    <option>Course access or login</option>
                    <option>Video playback issue</option>
                    <option>Quiz or assessment inquiry</option>
                    <option>Certificate verification</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="support-msg" className="mb-1.5 block text-xs font-medium text-[#14161A]">
                    Details
                  </label>
                  <textarea
                    id="support-msg"
                    required
                    rows={5}
                    placeholder="Describe what you encountered"
                    className="w-full rounded-lg border border-slate-200/90 bg-[#F5F6F8] p-3 text-sm text-[#14161A] placeholder:text-[#687080] outline-none transition-colors focus:border-[#C81E2B] focus:bg-white"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex h-10 items-center justify-center rounded-lg bg-[#14161A] px-5 text-sm font-medium text-white transition-colors hover:bg-[#C81E2B]"
                >
                  Send request
                </button>
              </form>
            )}
          </Panel>
        </div>
      </section>
    </PublicShell>
  );
}

'use client';

import { ArrowUpRight, Check, CreditCard, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import LmsShell, { Eyebrow, Panel } from '../../../components/LmsShell';
import SmartBackLink from '../../../components/SmartBackLink';

export default function CheckoutPage() {
  const [plan, setPlan] = useState<'course' | 'bundle'>('course');
  const [submitted, setSubmitted] = useState(false);
  const price = plan === 'course' ? '₹4,999' : '₹11,999';

  return (
    <LmsShell>
      <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 sm:py-12 lg:px-10">
        <SmartBackLink
          fallbackHref="/courses/gdt-fundamentals"
          fallbackLabel="Back to GD&T Fundamentals"
          className="inline-flex h-9 items-center gap-1.5 text-xs font-medium text-[#4E5563] hover:text-[#C81E2B] transition-colors focus-visible:ring-2 focus-visible:ring-[#C81E2B] rounded-lg"
        />

        <div className="mt-6 grid grid-cols-1 gap-8 lg:gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Plan Selection (5 cols) */}
          <div className="min-w-0 lg:col-span-5">
            <Eyebrow>Enrollment · Step 01 of 02</Eyebrow>
            <h1 className="mt-2.5 text-3xl sm:text-[36px] font-semibold tracking-[-0.02em] text-[#14161A] leading-tight">
              Put precision on record
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#4E5563]">
              Choose how you want to build your Accurate learning record. Mirrors the Razorpay checkout handoff.
            </p>

            <div className="mt-6 space-y-3" role="radiogroup" aria-label="Select enrollment plan">
              {/* Option 1: Single Course */}
              <button
                type="button"
                role="radio"
                aria-checked={plan === 'course'}
                onClick={() => setPlan('course')}
                className={`flex min-h-[72px] w-full items-start justify-between gap-3 rounded-xl border p-4 sm:p-5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-[#C81E2B] ${
                  plan === 'course'
                    ? 'border-[#C81E2B] bg-rose-50/40'
                    : 'border-slate-200/90 bg-white hover:border-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-[#14161A]">GD&amp;T Fundamentals</span>
                  <span className="mt-1 block text-xs text-[#4E5563]">
                    Single course · 9 chapters · certificate pathway
                  </span>
                </div>
                <span className="shrink-0 font-mono text-base font-semibold text-[#14161A] tabular-nums">
                  ₹4,999
                </span>
              </button>

              {/* Option 2: Starter Bundle */}
              <button
                type="button"
                role="radio"
                aria-checked={plan === 'bundle'}
                onClick={() => setPlan('bundle')}
                className={`flex min-h-[72px] w-full items-start justify-between gap-3 rounded-xl border p-4 sm:p-5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-[#C81E2B] ${
                  plan === 'bundle'
                    ? 'border-[#C81E2B] bg-rose-50/40'
                    : 'border-slate-200/90 bg-white hover:border-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#14161A]">
                    <span>Precision starter bundle</span>
                    <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-[#C81E2B]">
                      Save 20%
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-[#4E5563]">
                    GD&amp;T, metrology, and gauges · 3 courses
                  </span>
                </div>
                <span className="shrink-0 font-mono text-base font-semibold text-[#14161A] tabular-nums">
                  ₹11,999
                </span>
              </button>
            </div>
          </div>

          {/* Right Column: Checkout Form (7 cols) */}
          <div className="min-w-0 lg:col-span-7">
            <Panel className="p-5 sm:p-8">
              <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 pb-5">
                <div>
                  <Eyebrow>Prototype checkout</Eyebrow>
                  <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#14161A]">
                    Confirm enrollment
                  </h2>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-[#F5F6F8] text-[#4E5563]">
                  <CreditCard className="h-5 w-5" strokeWidth={1.5} />
                </span>
              </div>

              {/* Order Summary */}
              <div className="mt-5 rounded-xl bg-[#F5F6F8] border border-slate-200/80 p-4">
                <div className="flex items-center justify-between gap-3 text-sm font-semibold text-[#14161A]">
                  <span>{plan === 'course' ? 'GD&T Fundamentals' : 'Precision starter bundle'}</span>
                  <span className="shrink-0 font-mono text-base tabular-nums">{price}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#687080]">
                  <span>Secure learner enrollment</span>
                  <span className="tabular-nums">₹0 taxes in prototype preview</span>
                </div>
              </div>

              {/* Form */}
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  setSubmitted(true);
                }}
                className="mt-5 space-y-4"
              >
                <div>
                  <label htmlFor="fullname" className="mb-1.5 block text-xs font-medium text-[#14161A]">
                    Full name
                  </label>
                  <input
                    id="fullname"
                    required
                    placeholder="e.g. Arjun Mehta"
                    className="h-11 w-full rounded-lg border border-slate-200/90 bg-white px-3.5 text-sm text-[#14161A] placeholder:text-[#687080] focus:border-[#C81E2B] outline-none transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-[#14161A]">
                    Work email address
                  </label>
                  <input
                    id="email"
                    required
                    type="email"
                    placeholder="arjun@manufacturing.com"
                    className="h-11 w-full rounded-lg border border-slate-200/90 bg-white px-3.5 text-sm text-[#14161A] placeholder:text-[#687080] focus:border-[#C81E2B] outline-none transition-colors"
                  />
                </div>

                <label className="flex min-h-[44px] items-start gap-3 rounded-lg border border-slate-200/90 bg-[#F5F6F8] p-3.5 text-xs leading-5 text-[#4E5563] cursor-pointer hover:bg-[#F0F2F5] transition-colors">
                  <input required type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#C81E2B]" />
                  <span>
                    I agree to the learner terms and acknowledge that this is an interactive prototype checkout.
                  </span>
                </label>

                <button
                  type="submit"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#14161A] text-sm font-medium text-white hover:bg-[#C81E2B] transition-colors focus-visible:ring-2 focus-visible:ring-[#C81E2B]"
                >
                  <span>Continue to Razorpay Gateway</span>
                  <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                </button>

                {submitted && (
                  <div
                    role="status"
                    className="flex items-center gap-2.5 rounded-lg bg-emerald-50 border border-emerald-200 p-3.5 text-xs font-medium text-emerald-800"
                  >
                    <Check className="h-4 w-4 shrink-0 text-[#16A34A]" strokeWidth={1.5} />
                    <span>Enrollment details captured. The production version will redirect to Razorpay.</span>
                  </div>
                )}
              </form>

              {/* Trust Indicators */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-6 border-t border-slate-200/80 pt-5 text-xs text-[#687080]">
                <span className="inline-flex items-center gap-1.5">
                  <LockKeyhole className="h-3.5 w-3.5 text-[#687080]" strokeWidth={1.5} /> 256-bit Encrypted
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" strokeWidth={1.5} /> Verified Payment Provider
                </span>
              </div>
            </Panel>
          </div>
        </div>
      </section>
    </LmsShell>
  );
}

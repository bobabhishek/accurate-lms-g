'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, X } from 'lucide-react';
import Link from 'next/link';
import AcqeLogo from './AcqeLogo';
import SignInForm from './SignInForm';

export default function LoginDrawer({
  open,
  onClose,
  stayOnPage = false,
}: {
  open: boolean;
  onClose: () => void;
  stayOnPage?: boolean;
}) {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            aria-label="Close portal login"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.01 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={onClose}
            className="fixed inset-0 z-40 cursor-pointer bg-black/35 backdrop-blur-sm"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-title"
            initial={reduceMotion ? { opacity: 0 } : { x: '100%' }}
            animate={reduceMotion ? { opacity: 1 } : { x: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { x: '100%' }}
            transition={
              reduceMotion ? { duration: 0.01 } : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
            }
            className="fixed right-0 top-0 z-50 flex h-[100dvh] w-full max-w-[440px] flex-col overflow-y-auto overscroll-contain border-l border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-4 sm:px-7">
              <div className="min-w-0">
                <AcqeLogo size="sm" />
              </div>
              <button
                onClick={onClose}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-[#4E5563] transition-colors hover:bg-slate-50 hover:text-[#14161A]"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex-1 px-5 py-6 sm:px-7">
              <div className="mb-6">
                <p className="text-xs font-medium text-[#C81E2B]">Accurate Academy</p>
                <h2 id="login-title" className="mt-1.5 text-2xl font-semibold tracking-tight text-[#14161A]">
                  Sign in to your account
                </h2>
                <p className="mt-1.5 text-sm text-[#4E5563]">
                  Enter your credentials to open your learning or admin workspace.
                </p>
              </div>

              <SignInForm compact stayOnPage={stayOnPage} onSuccess={onClose} />

              <div className="my-6 flex items-center gap-3 text-xs text-[#6B7280]">
                <div className="h-px flex-1 bg-slate-200" />
                <span>or</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <Link
                href="/login"
                onClick={onClose}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2.5 text-xs font-medium text-[#14161A] transition-colors hover:bg-slate-50"
              >
                Open full sign-in page <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </div>

            <div className="border-t border-slate-200 px-5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] text-xs text-[#6B7280] sm:px-7">
              Accurate Gauging &amp; Instruments · ACQE
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

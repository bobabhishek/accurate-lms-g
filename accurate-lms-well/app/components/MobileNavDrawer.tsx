'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import AcqeLogo from './AcqeLogo';

export type MobileNavItem = {
  label: string;
  href: string;
  active?: boolean;
  icon?: React.ReactNode;
  badge?: string;
  tone?: 'default' | 'learner' | 'manager';
  onClick?: () => void;
};

export type MobileNavSection = {
  heading?: string;
  items: MobileNavItem[];
};

export interface MobileNavDrawerProps {
  open: boolean;
  onClose: () => void;
  side?: 'left' | 'right';
  eyebrow?: string;
  items?: MobileNavItem[];
  sections?: MobileNavSection[];
  footer?: React.ReactNode;
  ariaLabel?: string;
}

export default function MobileNavDrawer({
  open,
  onClose,
  side = 'right',
  eyebrow = 'Menu',
  items,
  sections,
  footer,
  ariaLabel = 'Mobile navigation menu',
}: MobileNavDrawerProps) {
  const reduceMotion = useReducedMotion();
  const asideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    const prevFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      asideRef.current?.focus({ preventScroll: true });
    }, 50);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    const mediaQuery = window.matchMedia('(min-width: 1024px)');
    const onMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) onClose();
    };
    mediaQuery.addEventListener('change', onMediaChange);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      mediaQuery.removeEventListener('change', onMediaChange);
      if (prevFocused && prevFocused.isConnected) {
        prevFocused.focus({ preventScroll: true });
      }
    };
  }, [open, onClose]);

  const resolvedSections: MobileNavSection[] =
    sections && sections.length > 0 ? sections : items ? [{ items }] : [];

  const isLeft = side === 'left';

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.01 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={onClose}
            className="absolute inset-0 bg-black/35 backdrop-blur-sm"
          />

          <motion.aside
            ref={asideRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            initial={reduceMotion ? { opacity: 0 } : { x: isLeft ? '-100%' : '100%' }}
            animate={reduceMotion ? { opacity: 1 } : { x: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { x: isLeft ? '-100%' : '100%' }}
            transition={{
              duration: reduceMotion ? 0.01 : 0.22,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={`fixed top-0 bottom-0 ${
              isLeft ? 'left-0 border-r' : 'right-0 border-l'
            } z-10 flex h-[100dvh] w-[min(86vw,320px)] flex-col overflow-y-auto overscroll-contain border-slate-200 bg-white shadow-xl outline-none`}
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3.5">
              <Link
                href="/"
                onClick={onClose}
                className="min-w-0 rounded-lg focus-visible:ring-2 focus-visible:ring-[#C81E2B]"
              >
                <AcqeLogo size="sm" />
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#4E5563] transition-colors hover:bg-slate-50 hover:text-[#14161A] focus-visible:ring-2 focus-visible:ring-[#C81E2B]"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <nav className="flex-1 px-4 py-4 space-y-5" aria-label={ariaLabel}>
              {resolvedSections.map((section, idx) => (
                <div key={section.heading || idx}>
                  {(section.heading || idx === 0) && (
                    <div className="mb-2 px-3">
                      <span className="text-xs font-medium text-[#6B7280]">
                        {section.heading || eyebrow}
                      </span>
                    </div>
                  )}
                  <div className="flex flex-col gap-1">
                    {section.items.map((item) => (
                      <Link
                        key={`${item.label}-${item.href}`}
                        href={item.href}
                        onClick={() => {
                          item.onClick?.();
                          onClose();
                        }}
                        className={`flex min-h-[42px] items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-[#C81E2B] ${
                          item.active
                            ? 'bg-slate-100 font-semibold text-[#14161A]'
                            : 'font-medium text-[#4E5563] hover:bg-slate-50 hover:text-[#14161A]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          {item.icon && (
                            <span
                              className={`shrink-0 ${
                                item.active ? 'text-[#C81E2B]' : 'text-[#6B7280]'
                              }`}
                            >
                              {item.icon}
                            </span>
                          )}
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge && (
                          <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#4E5563] tabular-nums">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </nav>

            {footer ? (
              <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                {footer}
              </div>
            ) : (
              <div className="h-[max(1rem,env(safe-area-inset-bottom))] shrink-0" />
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

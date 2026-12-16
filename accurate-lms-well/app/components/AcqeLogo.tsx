'use client';

import { useState } from 'react';

const ACQE_LOGO_URL = '/acqe-logo.png';

export default function AcqeLogo({
  size = 'md',
  showText = true,
  variant = 'light',
}: {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  variant?: 'light' | 'dark';
}) {
  const [hasError, setHasError] = useState(false);
  const isDark = variant === 'dark';

  const dimMap = {
    sm: {
      imgH: 'h-8 max-w-[40px]',
      box: 'h-8 w-8',
      icon: 'h-4 w-4',
      title: 'text-[13px]',
      sub: 'text-[10px]',
    },
    md: {
      imgH: 'h-9 sm:h-10 max-w-[48px] [@media(max-height:520px)_and_(orientation:landscape)]:h-8',
      box: 'h-9 w-9 sm:h-10 sm:w-10',
      icon: 'h-5 w-5',
      title: 'text-sm sm:text-[15px]',
      sub: 'text-[10.5px] sm:text-[11px]',
    },
    lg: {
      imgH: 'h-12 sm:h-14 max-w-[68px]',
      box: 'h-12 w-12 sm:h-14 sm:w-14',
      icon: 'h-6 w-6',
      title: 'text-base sm:text-lg',
      sub: 'text-xs',
    },
  };

  const current = dimMap[size];

  return (
    <div className="flex min-w-0 items-center gap-2.5 select-none">
      {!hasError ? (
        <img
          src={ACQE_LOGO_URL}
          alt={showText ? '' : 'ACQE - Accurate Center for Quality Excellence'}
          aria-hidden={showText || undefined}
          width={40}
          height={40}
          decoding="async"
          className={`${current.imgH} w-auto shrink-0 object-contain`}
          onError={() => setHasError(true)}
        />
      ) : (
        <div
          aria-hidden={showText || undefined}
          role={!showText ? 'img' : undefined}
          aria-label={!showText ? 'ACQE - Accurate Center for Quality Excellence' : undefined}
          className={`flex ${current.box} shrink-0 items-center justify-center rounded-lg bg-[#C81E2B] text-white`}
        >
          <svg viewBox="0 0 24 24" className={current.icon} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
            <circle cx="12" cy="12" r="2.5" fill="currentColor" />
          </svg>
        </div>
      )}

      {showText && (
        <div className="min-w-0 leading-tight">
          <span
            className={`block truncate font-semibold tracking-tight ${
              isDark ? 'text-white' : 'text-[#14161A]'
            } ${current.title}`}
          >
            Accurate <span className="text-[#C81E2B]">Academy</span>
          </span>
          <span
            className={`block truncate font-normal ${
              isDark ? 'text-white/65' : 'text-[#6B7280]'
            } ${current.sub}`}
          >
            Center for Quality Excellence
          </span>
        </div>
      )}
    </div>
  );
}

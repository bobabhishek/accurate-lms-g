'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useNavigationHistory, type BackTargetOptions } from '../lib/navigation-history';

type SmartBackLinkProps = BackTargetOptions & {
  className?: string;
  compactLabel?: string;
};

export default function SmartBackLink({
  fallbackHref,
  fallbackLabel,
  skipPrefixes,
  className = 'inline-flex items-center gap-1.5 text-xs font-medium text-[#C81E2B] transition-colors hover:underline',
  compactLabel,
}: SmartBackLinkProps) {
  const { getBackTarget, popToIndex } = useNavigationHistory();
  const target = getBackTarget({ fallbackHref, fallbackLabel, skipPrefixes });

  return (
    <Link
      href={target.href}
      onClick={() => {
        if (target.historyIndex >= 0) {
          popToIndex(target.historyIndex);
        }
      }}
      className={className}
    >
      <ArrowLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
      {compactLabel ? (
        <>
          <span className="hidden sm:inline">{target.label}</span>
          <span className="sm:hidden">{compactLabel}</span>
        </>
      ) : (
        <span>{target.label}</span>
      )}
    </Link>
  );
}

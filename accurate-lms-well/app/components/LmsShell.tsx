'use client';

import AcqeLogo from './AcqeLogo';
import AppFooter from './AppFooter';
import AppHeader from './AppHeader';

export function BrandMark() {
  return <AcqeLogo size="md" />;
}

export default function LmsShell({
  children,
}: {
  children: React.ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <div className="min-h-screen bg-[#F5F2F3] text-[#18181B] antialiased flex flex-col justify-between">
      <AppHeader />
      <main className="flex-1">{children}</main>
      <AppFooter />
    </div>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <span className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#C8102E]">{children}</span>;
}

export function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-[#E4E0E2] bg-white shadow-[0_2px_8px_rgba(24,24,27,0.05)] ${className}`}>
      {children}
    </div>
  );
}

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
    <div className="min-h-screen bg-[#F5F6F8] text-[#14161A] antialiased flex flex-col justify-between">
      <AppHeader />
      <main className="flex-1">{children}</main>
      <AppFooter />
    </div>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <span className="font-mono text-xs font-medium text-[#C81E2B]">{children}</span>;
}

export function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-slate-200/90 bg-white ${className}`}>
      {children}
    </div>
  );
}

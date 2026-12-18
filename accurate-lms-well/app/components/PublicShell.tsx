'use client';

import AcqeLogo from './AcqeLogo';
import AppFooter from './AppFooter';
import AppHeader from './AppHeader';

export function AccurateBrandMark() {
  return <AcqeLogo size="md" />;
}

export default function PublicShell({
  children,
}: {
  children: React.ReactNode;
  active?: string;
}) {
  return (
    <div className="min-h-screen bg-[#F5F2F3] text-[#18181B] antialiased flex flex-col justify-between">
      <AppHeader />
      <main className="flex-1">{children}</main>
      <AppFooter />
    </div>
  );
}

export function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-[#E4E0E2] bg-white shadow-[0_2px_8px_rgba(24,24,27,0.05)] ${className}`}>
      {children}
    </div>
  );
}

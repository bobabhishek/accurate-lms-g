'use client';

import DashboardShell from '../components/DashboardShell';
import { ManagerProvider } from '../lib/manager-store';

export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return (
    <ManagerProvider>
      <DashboardShell role="manager">{children}</DashboardShell>
    </ManagerProvider>
  );
}


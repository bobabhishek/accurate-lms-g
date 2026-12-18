'use client';

import DashboardShell from '../components/DashboardShell';

export default function TutorLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell role="tutor">{children}</DashboardShell>;
}

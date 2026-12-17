import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from './lib/auth-context';
import { LearnerProgressProvider } from './lib/learner-progress';
import { LmsStoreProvider } from './lib/lms-store';
import { NavigationHistoryProvider } from './lib/navigation-history';

export const metadata: Metadata = {
  title: 'Accurate Academy LMS | Metrology, Gauges & GD&T',
  description: 'Industry-verified learning for precision metrology, gauges, fixtures, and GD&T.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F5F6F8',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600&family=Red+Hat+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AuthProvider>
          <LmsStoreProvider>
            <NavigationHistoryProvider>
              <LearnerProgressProvider>{children}</LearnerProgressProvider>
            </NavigationHistoryProvider>
          </LmsStoreProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

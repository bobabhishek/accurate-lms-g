'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Compass,
  FileCheck2,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Star,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import AcqeLogo from './AcqeLogo';
import MobileNavDrawer, { type MobileNavSection } from './MobileNavDrawer';
import { getDashboardPath, useAuth } from '../lib/auth-context';
import { normalizePathname } from '../lib/navigation-history';

export type HeaderNavItem = {
  id: string;
  label: string;
  href: string;
  icon: React.ReactNode;
};

export const ADMIN_SUBNAV_ITEMS = [
  {
    label: 'Talent overview',
    href: '/manager',
    icon: <LayoutDashboard className="h-3.5 w-3.5" strokeWidth={1.5} />,
  },
  {
    label: 'Cohort roster',
    href: '/manager/students',
    icon: <Users className="h-3.5 w-3.5" strokeWidth={1.5} />,
  },
  {
    label: 'Tutors & courses',
    href: '/manager/tutors',
    icon: <GraduationCap className="h-3.5 w-3.5" strokeWidth={1.5} />,
  },
  {
    label: 'Course quality',
    href: '/manager/analytics',
    icon: <BarChart3 className="h-3.5 w-3.5" strokeWidth={1.5} />,
  },
  {
    label: 'Policies & certs',
    href: '/manager/reports',
    icon: <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.5} />,
  },
] as const;

export const MANAGER_SUBNAV_ITEMS = ADMIN_SUBNAV_ITEMS;

export const TUTOR_SUBNAV_ITEMS = [
  {
    label: 'Overview',
    href: '/tutor',
    icon: <LayoutDashboard className="h-3.5 w-3.5" strokeWidth={1.5} />,
  },
  {
    label: 'My Courses',
    href: '/tutor/courses',
    icon: <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />,
  },
  {
    label: 'My Students',
    href: '/tutor/students',
    icon: <Users className="h-3.5 w-3.5" strokeWidth={1.5} />,
  },
  {
    label: 'Engagement & Ratings',
    href: '/tutor/engagement',
    icon: <Star className="h-3.5 w-3.5" strokeWidth={1.5} />,
  },
  {
    label: 'Q&A Inbox',
    href: '/tutor/qa',
    icon: <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.5} />,
  },
] as const;

export default function AppHeader({
  variant = 'dark',
  onSignInClick,
}: {
  variant?: 'light' | 'dark';
  onSignInClick?: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeHash, setActiveHash] = useState('');
  const pathname = usePathname();
  const normPath = normalizePathname(pathname);
  const { role, user, isHydrated, logout } = useAuth();
  const effectiveRole = isHydrated ? role : null;
  const dashboardPath = effectiveRole ? getDashboardPath(effectiveRole) : '/login';
  const isDark = variant === 'dark';

  useEffect(() => {
    const syncHash = () => {
      setActiveHash(window.location.hash || '');
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('popstate', syncHash);
    return () => {
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('popstate', syncHash);
    };
  }, [pathname]);

  const navItems: HeaderNavItem[] = [
    ...(effectiveRole === 'learner'
      ? [
          {
            id: 'my-learning',
            label: 'My learning',
            href: '/dashboard',
            icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.5} />,
          },
        ]
      : effectiveRole === 'tutor'
      ? [
          {
            id: 'tutor-console',
            label: 'Tutor Dashboard',
            href: '/tutor',
            icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.5} />,
          },
        ]
      : effectiveRole === 'admin'
      ? [
          {
            id: 'admin-console',
            label: 'Admin Dashboard',
            href: '/manager',
            icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.5} />,
          },
        ]
      : []),
    {
      id: 'catalog',
      label: 'Courses',
      href: '/courses',
      icon: <Compass className="h-4 w-4" strokeWidth={1.5} />,
    },
    {
      id: 'community',
      label: 'Community',
      href: '/community',
      icon: <MessageCircle className="h-4 w-4" strokeWidth={1.5} />,
    },
    {
      id: 'help',
      label: 'Help',
      href: '/help',
      icon: <HelpCircle className="h-4 w-4" strokeWidth={1.5} />,
    },
  ];

  const isNavActive = (id: string): boolean => {
    switch (id) {
      case 'my-learning':
        return normPath === '/dashboard';
      case 'tutor-console':
        return normPath === '/tutor' || normPath.startsWith('/tutor/');
      case 'admin-console':
        return normPath === '/manager' || normPath.startsWith('/manager/') || normPath === '/admin' || normPath.startsWith('/admin/');
      case 'catalog':
        return normPath === '/courses' || normPath.startsWith('/courses/');
      case 'community':
        return normPath === '/community' || normPath.startsWith('/community/');
      case 'help':
        return normPath === '/help';
      default:
        return false;
    }
  };

  const handleNavClick = (href: string) => {
    const hashIdx = href.indexOf('#');
    const nextHash = hashIdx >= 0 ? href.slice(hashIdx) : '';
    setActiveHash(nextHash);

    if (href === '/dashboard' && normPath === '/dashboard') {
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const mobileSections: MobileNavSection[] = [
    {
      heading: 'Accurate Academy',
      items: navItems.map((item) => ({
        label: item.label,
        href: item.href,
        icon: item.icon,
        active: isNavActive(item.id),
        onClick: () => handleNavClick(item.href),
      })),
    },
    ...(effectiveRole === 'tutor'
      ? [
          {
            heading: 'Tutor console',
            items: TUTOR_SUBNAV_ITEMS.map((item) => ({
              label: item.label,
              href: item.href,
              icon: item.icon,
              active: normPath === item.href,
            })),
          },
        ]
      : effectiveRole === 'admin'
      ? [
          {
            heading: 'Admin console',
            items: ADMIN_SUBNAV_ITEMS.map((item) => ({
              label: item.label,
              href: item.href,
              icon: item.icon,
              active: normPath === item.href,
            })),
          },
        ]
      : []),
  ];

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors duration-200 ease-precision print:hidden ${
          isDark
            ? 'border-white/10 bg-[#18181B]/95 supports-[backdrop-filter]:bg-[#18181B]/92 shadow-[0_4px_20px_rgba(24,24,27,0.16)]'
            : 'border-[#E4E0E2] bg-white/95 supports-[backdrop-filter]:bg-white/90'
        }`}
      >
        <div className="mx-auto flex h-16 [@media(max-height:520px)_and_(orientation:landscape)]:h-[52px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8 lg:px-10">
          <div className="flex min-w-0 items-center gap-8">
            <Link
              href="/"
              aria-label="ACQE - Accurate Center for Quality Excellence home"
              className="min-w-0 shrink-0 rounded-lg transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#C81E2B]"
            >
              <AcqeLogo size="md" variant={variant} />
            </Link>

            <nav className="hidden h-16 items-center gap-6 lg:flex" aria-label="Portal navigation">
              {navItems.map((item) => {
                const active = isNavActive(item.id);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => handleNavClick(item.href)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative inline-flex h-full items-center whitespace-nowrap text-[14px] transition-colors focus-visible:ring-2 focus-visible:ring-[#C81E2B] ${
                      isDark
                        ? active
                          ? 'font-semibold text-white'
                          : 'font-medium text-white/70 hover:text-white'
                        : active
                        ? 'font-semibold text-[#14161A]'
                        : 'font-medium text-[#4E5563] hover:text-[#14161A]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-[#C8102E]"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {effectiveRole && user ? (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  href={dashboardPath}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    isDark
                      ? 'border-white/15 bg-white/5 text-white hover:border-white/30 hover:bg-white/10'
                      : 'border-slate-200/90 bg-[#F5F6F8] text-[#14161A] hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[11px] font-semibold ${
                      isDark
                        ? 'border-white/15 bg-white/10 text-white'
                        : 'border-slate-200/80 bg-white text-[#14161A]'
                    }`}
                  >
                    {user.avatar}
                  </span>
                  <span className="max-w-[130px] truncate">{user.name}</span>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                    isDark
                      ? 'border-white/15 bg-white/5 text-white/75 hover:border-[#C81E2B] hover:bg-[#C81E2B]/20 hover:text-white'
                      : 'border-slate-200/90 bg-white text-[#4E5563] hover:border-rose-200 hover:bg-rose-50 hover:text-[#C81E2B]'
                  }`}
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            ) : onSignInClick ? (
              <button
                type="button"
                onClick={onSignInClick}
                className={`hidden sm:inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors ${
                  isDark
                    ? 'bg-[#C8102E] text-white hover:bg-[#A50D26]'
                    : 'bg-[#18181B] text-white hover:bg-[#C8102E]'
                }`}
              >
                Sign in <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            ) : (
              <Link
                href="/login"
                className={`hidden sm:inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors ${
                  isDark
                    ? 'bg-[#C8102E] text-white hover:bg-[#A50D26]'
                    : 'bg-[#18181B] text-white hover:bg-[#C8102E]'
                }`}
              >
                Sign in <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-colors lg:hidden ${
                isDark
                  ? 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                  : 'border-slate-200/90 bg-white text-[#14161A] hover:bg-[#F5F6F8]'
              }`}
              aria-label="Toggle navigation menu"
              aria-expanded={menuOpen}
            >
              <Menu className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </header>

      <MobileNavDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        sections={mobileSections}
        footer={
          effectiveRole && user ? (
            <div className="space-y-2.5">
              <Link
                href={dashboardPath}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-2.5 transition-colors hover:bg-[#F5F6F8]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#F0F2F5] text-xs font-semibold text-[#14161A]">
                  {user.avatar}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#14161A]">{user.name}</p>
                  <p className="truncate text-[11px] text-[#687080]">Open workspace</p>
                </div>
                <ArrowUpRight className="h-4 w-4 text-[#687080]" strokeWidth={1.5} />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-[#C81E2B] transition-colors hover:bg-rose-100"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.5} /> Sign out
              </button>
            </div>
          ) : onSignInClick ? (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onSignInClick();
              }}
              className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#14161A] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#C81E2B]"
            >
              Sign in <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          ) : (
            <Link
              onClick={() => setMenuOpen(false)}
              href="/login"
              className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#14161A] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#C81E2B]"
            >
              Sign in <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          )
        }
      />
    </>
  );
}

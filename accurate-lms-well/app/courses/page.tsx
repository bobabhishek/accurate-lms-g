'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useMemo, useState } from 'react';
import CourseCard, { type Course } from '../components/CourseCard';
import PublicShell from '../components/PublicShell';
import { useAuth } from '../lib/auth-context';
import {
  PORTAL_CATEGORIES,
  catalogCourses,
  type PortalCategoryId,
} from '../lib/data';

type CategoryTab = 'all' | PortalCategoryId;

const catalogCards: Course[] = catalogCourses.map((c) => ({
  id: c.id,
  category: c.categoryLabel,
  eyebrow: c.eyebrow,
  title: c.title,
  description: c.description,
  unitCount: c.units.length,
  chapterCount: c.lessons.length,
  duration: c.totalDuration,
  tone: c.tone,
  status: c.status,
}));

export default function CoursesCatalogPage() {
  const [activeTab, setActiveTab] = useState<CategoryTab>('all');
  const { role, isHydrated } = useAuth();
  const reduceMotion = useReducedMotion();

  const filteredCourses = useMemo(
    () =>
      activeTab === 'all'
        ? catalogCards
        : catalogCards.filter((_, idx) => catalogCourses[idx].categoryId === activeTab),
    [activeTab],
  );

  const activeCategoryMeta =
    activeTab === 'all'
      ? null
      : PORTAL_CATEGORIES.find((c) => c.id === activeTab) ?? null;

  return (
    <PublicShell>
      <section className="border-b border-slate-200/90 bg-white">
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 sm:py-10 lg:px-10">
          <h1 className="text-2xl sm:text-[32px] font-semibold tracking-[-0.02em] text-[#14161A] leading-tight">
            Courses
          </h1>
        </div>
      </section>

      <section className="bg-[#F5F6F8] py-10 sm:py-12">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10">
          <div
            className="-mx-4 px-4 sm:mx-0 sm:px-0 flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 border-b border-slate-200/90 pb-3"
            role="tablist"
            aria-label="Course categories"
          >
            <button
              role="tab"
              aria-selected={activeTab === 'all'}
              onClick={() => setActiveTab('all')}
              className={`relative shrink-0 h-9 whitespace-nowrap rounded-lg px-3.5 text-xs font-medium transition-colors ${
                activeTab === 'all'
                  ? 'text-white'
                  : 'border border-slate-200/90 bg-white text-[#4E5563] hover:text-[#14161A]'
              }`}
            >
              {activeTab === 'all' && (
                <motion.span
                  layoutId="courses-catalog-tab-pill"
                  transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 rounded-lg bg-[#14161A]"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">All tracks ({catalogCards.length})</span>
            </button>
            {PORTAL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                role="tab"
                aria-selected={activeTab === cat.id}
                onClick={() => setActiveTab(cat.id)}
                className={`relative inline-flex items-center gap-2 shrink-0 h-9 whitespace-nowrap rounded-lg px-3.5 text-xs font-medium transition-colors ${
                  activeTab === cat.id
                    ? 'text-white'
                    : 'border border-slate-200/90 bg-white text-[#4E5563] hover:text-[#14161A]'
                }`}
              >
                {activeTab === cat.id && (
                  <motion.span
                    layoutId="courses-catalog-tab-pill"
                    transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 rounded-lg bg-[#14161A]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">
                  {cat.number}. {cat.label}
                </span>
                {cat.status === 'coming-soon' && (
                  <span
                    className={`relative z-10 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                      activeTab === cat.id
                        ? 'bg-white/15 text-white'
                        : 'bg-amber-50 text-amber-800 border border-amber-200/70'
                    }`}
                  >
                    Soon
                  </span>
                )}
              </button>
            ))}
          </div>

          {activeCategoryMeta && (
            <div className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-xs">
              <div className="text-[#4E5563]">
                <span className="font-semibold text-[#14161A]">{activeCategoryMeta.label}:</span>{' '}
                {activeCategoryMeta.description}
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCourses.map((course, index) => (
              <CourseCard key={course.id} course={course} index={index} />
            ))}
          </div>

          <div className="mt-8 flex items-center justify-end border-t border-slate-200/90 pt-5 text-xs">
            <Link
              href="/courses/gdt-fundamentals"
              className="inline-flex items-center gap-1 font-medium text-[#C81E2B] hover:underline"
            >
              {isHydrated && role ? 'Open GD&T Fundamentals' : 'Preview GD&T Syllabus'}
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

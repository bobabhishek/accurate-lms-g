'use client';

import Link from 'next/link';
import { ChevronRight, LayoutGrid, List, Search } from 'lucide-react';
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
type StatusFilter = 'all' | 'active' | 'coming-soon';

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
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const { role, isHydrated } = useAuth();
  const reduceMotion = useReducedMotion();

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogCards.filter((card, idx) => {
      const matchesCat = activeTab === 'all' || catalogCourses[idx].categoryId === activeTab;
      const matchesStatus = statusFilter === 'all' || card.status === statusFilter;
      const matchesSearch =
        !q ||
        card.title.toLowerCase().includes(q) ||
        card.description.toLowerCase().includes(q) ||
        card.category.toLowerCase().includes(q);
      return matchesCat && matchesStatus && matchesSearch;
    });
  }, [activeTab, searchQuery, statusFilter]);

  const activeCategoryMeta =
    activeTab === 'all'
      ? null
      : PORTAL_CATEGORIES.find((c) => c.id === activeTab) ?? null;

  return (
    <PublicShell>
      {/* Premium Charcoal Industrial Header */}
      <section className="relative overflow-hidden border-b border-white/10 bg-[#18181B] text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.12) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="relative mx-auto max-w-[1440px] px-4 py-9 sm:px-8 sm:py-11 lg:px-10">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FFF1F3]">
                <span className="h-2 w-2 rounded-full bg-[#C8102E]" />
                Accurate Academy · Engineering Curriculum
              </span>
              <h1 className="mt-2 text-2xl sm:text-[34px] font-semibold tracking-[-0.02em] text-white leading-tight">
                Industrial Metrology &amp; Quality Courses
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                Structured technical training across GD&amp;T (ASME Y14.5), ISO 286 Limits &amp;
                Fits, 3D CMM programming, ISO 9001 QMS, and Gage R&amp;R.
              </p>
            </div>

            {/* Search + Status Filter + View Toggle */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search courses…"
                  aria-label="Search courses"
                  className="h-9 w-full rounded-lg border border-white/15 bg-white/10 pl-8 pr-3 text-xs text-white placeholder:text-zinc-400 focus:border-[#C8102E] focus:bg-[#27272A] focus:outline-none"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                aria-label="Filter by course status"
                className="h-9 rounded-lg border border-white/15 bg-[#27272A] px-3 text-xs text-white focus:border-[#C8102E] focus:outline-none"
              >
                <option value="all">All statuses</option>
                <option value="active">Active now</option>
                <option value="coming-soon">Scheduled</option>
              </select>

              <div className="inline-flex rounded-lg border border-white/15 bg-[#27272A] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  aria-pressed={viewMode === 'grid'}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                    viewMode === 'grid' ? 'bg-[#C8102E] text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  aria-pressed={viewMode === 'list'}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                    viewMode === 'list' ? 'bg-[#C8102E] text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#F5F2F3] py-8 sm:py-10">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10">
          <div
            className="-mx-4 px-4 sm:mx-0 sm:px-0 flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 border-b border-[#E4E0E2] pb-3.5"
            role="tablist"
            aria-label="Course categories"
          >
            <button
              role="tab"
              aria-selected={activeTab === 'all'}
              onClick={() => setActiveTab('all')}
              className={`relative shrink-0 h-9 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                activeTab === 'all'
                  ? 'text-white'
                  : 'border border-[#E4E0E2] bg-white text-[#64748B] hover:border-zinc-300 hover:text-[#18181B]'
              }`}
            >
              {activeTab === 'all' && (
                <motion.span
                  layoutId="courses-catalog-tab-pill"
                  transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 rounded-lg bg-[#C8102E] shadow-xs"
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
                  className={`relative inline-flex items-center gap-2 shrink-0 h-9 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                    activeTab === cat.id
                      ? 'text-white'
                      : 'border border-[#E4E0E2] bg-white text-[#64748B] hover:border-zinc-300 hover:text-[#18181B]'
                  }`}
              >
                {activeTab === cat.id && (
                  <motion.span
                    layoutId="courses-catalog-tab-pill"
                    transition={{ duration: reduceMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 rounded-lg bg-[#C8102E] shadow-xs"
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
                        : 'bg-amber-50 text-[#B45309] border border-amber-200/70'
                    }`}
                  >
                    Soon
                  </span>
                )}
              </button>
            ))}
          </div>

          {activeCategoryMeta && (
            <div className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 text-xs shadow-[0_1px_3px_rgba(24,24,27,0.04)]">
              <div className="text-[#64748B]">
                <span className="font-semibold text-[#18181B]">{activeCategoryMeta.label}:</span>{' '}
                {activeCategoryMeta.description}
              </div>
            </div>
          )}

          {filteredCourses.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-10 text-center">
              <p className="text-sm font-semibold text-[#18181B]">No courses match your filter</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Try clearing your search or switching back to All tracks.
              </p>
            </div>
          ) : (
            <div
              className={
                viewMode === 'list'
                  ? 'mt-6 space-y-4'
                  : 'mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3'
              }
            >
              {filteredCourses.map((course, index) => (
                <CourseCard key={course.id} course={course} index={index} layout={viewMode} />
              ))}
            </div>
          )}

          <div className="mt-8 flex items-center justify-end border-t border-[#E5E7EB] pt-5 text-xs">
            <Link
              href="/courses/gdt-fundamentals"
              className="inline-flex items-center gap-1 font-semibold text-[#C8102E] hover:underline"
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

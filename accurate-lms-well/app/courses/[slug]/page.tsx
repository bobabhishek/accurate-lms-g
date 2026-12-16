import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowUpRight,
  BookOpen,
  Layers,
  Lock,
} from 'lucide-react';
import LmsShell, { Panel } from '../../components/LmsShell';
import ModuleSyllabusAccordion from '../../components/ModuleSyllabusAccordion';
import SmartBackLink from '../../components/SmartBackLink';
import { comingSoonCourses, getCatalogCourse } from '../../lib/data';

export function generateStaticParams() {
  return comingSoonCourses.map((course) => ({ slug: course.id }));
}

export default function ComingSoonCoursePage({
  params,
}: {
  params: { slug: string };
}) {
  const course = getCatalogCourse(params.slug);
  if (!course) {
    notFound();
  }

  const totalChapters = course.units.reduce((sum, u) => sum + u.chapters.length, 0);

  return (
    <LmsShell>
      <section className="border-b border-slate-200/90 bg-white">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-8 sm:py-10">
          <SmartBackLink
            fallbackHref="/#tracks"
            fallbackLabel="Back to course catalog"
          />

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            <div className="min-w-0 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-medium text-[#C81E2B]">{course.categoryLabel}</span>
                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-[#F5F6F8] px-2 py-0.5 text-[11px] font-medium text-[#4E5563]">
                  <Lock className="h-3 w-3" strokeWidth={1.5} /> Upcoming unit
                </span>
              </div>

              <h1 className="mt-2.5 text-2xl sm:text-[34px] font-semibold tracking-[-0.02em] text-[#14161A] leading-tight">
                {course.title}
              </h1>

              <p className="mt-3 text-sm leading-relaxed text-[#4E5563] max-w-2xl">
                {course.description}
              </p>

              <div className="mt-6 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                <Link
                  href="/help"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#14161A] px-5 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                >
                  Request cohort access <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
                <Link
                  href="/courses/gdt-fundamentals"
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-5 text-xs font-medium text-[#14161A] transition-colors hover:bg-slate-50"
                >
                  Open active GD&amp;T course
                </Link>
              </div>
            </div>

            <div className="min-w-0 w-full lg:col-span-5">
              <div className="rounded-xl border border-slate-200/90 bg-[#F5F6F8] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-[#6B7280] tabular-nums">
                    {course.courseCode}
                  </span>
                  <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-[#4E5563]">
                    Scheduled batch
                  </span>
                </div>

                <div className="mt-6 flex items-end justify-between">
                  <div>
                    <div className="text-2xl sm:text-3xl font-semibold text-[#14161A] tabular-nums">
                      {course.units.length} {course.units.length === 1 ? 'unit' : 'units'}
                    </div>
                    <p className="mt-1 text-xs text-[#6B7280]">Planned structure</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-[#14161A] tabular-nums">
                      {totalChapters} {totalChapters === 1 ? 'chapter' : 'chapters'}
                    </p>
                    <p className="text-xs text-[#6B7280] tabular-nums">{course.totalDuration}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 py-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="min-w-0 space-y-6 lg:col-span-8">
            {course.units.map((unit) => (
              <div key={unit.id}>
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <span className="text-xs font-medium text-[#C81E2B]">{unit.unitLabel}</span>
                    <h2 className="mt-1 text-lg sm:text-xl font-semibold tracking-tight text-[#14161A]">
                      {unit.title}
                    </h2>
                    {unit.description && (
                      <p className="mt-1 text-xs text-[#4E5563]">{unit.description}</p>
                    )}
                  </div>
                  <span className="text-xs text-[#6B7280] tabular-nums">
                    {unit.chapters.length} {unit.chapters.length === 1 ? 'chapter' : 'chapters'}
                  </span>
                </div>

                <div className="mt-4">
                  <ModuleSyllabusAccordion unit={unit} />
                </div>
              </div>
            ))}
          </div>

          <div className="min-w-0 lg:col-span-4">
            <Panel className="p-5 sm:p-6">
              <span className="text-xs font-medium text-[#C81E2B]">Course specifications</span>
              <h3 className="mt-1 text-base font-semibold text-[#14161A]">Overview</h3>

              <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 text-xs">
                <div className="flex items-center justify-between text-[#4E5563]">
                  <span>Category</span>
                  <span className="font-semibold text-[#14161A]">{course.categoryLabel}</span>
                </div>
                <div className="flex items-center justify-between text-[#4E5563]">
                  <span className="flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-[#6B7280]" strokeWidth={1.5} /> Units
                  </span>
                  <span className="font-semibold text-[#14161A] tabular-nums">{course.units.length}</span>
                </div>
                <div className="flex items-center justify-between text-[#4E5563]">
                  <span className="flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-[#6B7280]" strokeWidth={1.5} /> Chapters
                  </span>
                  <span className="font-semibold text-[#14161A] tabular-nums">
                    {totalChapters} ({course.totalDuration})
                  </span>
                </div>
              </div>

              <div className="mt-6 border-t border-slate-200 pt-4">
                <Link
                  href="/help"
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#14161A] text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                >
                  Contact training coordinator <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
              </div>
            </Panel>
          </div>
        </div>
      </section>
    </LmsShell>
  );
}

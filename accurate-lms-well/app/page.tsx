'use client';

import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  Award,
  Check,
  CheckCircle2,
  ChevronRight,
  Globe2,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import AcqeLogo from './components/AcqeLogo';
import AppHeader from './components/AppHeader';
import BlueprintCard from './components/BlueprintCard';
import CourseCard, { type Course } from './components/CourseCard';
import LoginDrawer from './components/LoginDrawer';
import { getDashboardPath, useAuth } from './lib/auth-context';
import {
  catalogCourses,
  PORTAL_CATEGORIES,
  type PortalCategoryId,
} from './lib/data';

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

const totalChapters = catalogCourses.reduce((sum, course) => sum + course.lessons.length, 0);

const standardsStrip = [
  { name: 'Accurate Gauging', note: 'Est. 1963' },
  { name: 'ASME Y14.5-2018', note: 'GD&T Baseline' },
  { name: 'ISO 9001:2015', note: 'Quality Systems' },
  { name: 'ISO 286', note: 'Limits & Fits' },
  { name: 'AIAG MSA 4th Ed.', note: 'Gage R&R' },
];

const journeySteps = [
  {
    no: '01',
    title: 'Select your track',
    body: 'Start with GD&T Fundamentals or preview upcoming CMM, ISO 286 Limits & Fits, QMS, and MSA modules.',
  },
  {
    no: '02',
    title: 'Watch and practice',
    body: 'Study narrated chapter lectures in English, Kannada, or Marathi alongside annotated engineering drawings.',
  },
  {
    no: '03',
    title: 'Verify and certify',
    body: 'Pass sequential chapter checks and practical assessments to earn an Accurate Academy credential.',
  },
];

const trainingEnvironments = [
  {
    tag: 'Unit 1 · Machining & Grinding',
    title: 'Production floor surface & fixture control',
    body: 'Connect GD&T datum callouts directly to grinding setups, clamping planes, and operator inspection routines.',
    image: '/images/academy/shop-floor-woman.jpg',
    alt: 'Engineer operating precision machining pendant on the Accurate shop floor',
    href: '/courses/gdt-fundamentals',
    cta: 'View GD&T track',
  },
  {
    tag: 'Unit 1 · Metrology Lab',
    title: 'Granite surface plate & indicator verification',
    body: 'Practice flatness, parallelism, and straightness checks using calibrated dial gauges and master straightedges.',
    image: '/images/academy/shop-floor-lapping.jpg',
    alt: 'Technician inspecting flatness with a dial gauge on a granite surface plate at Accurate',
    href: '/courses/gdt-fundamentals',
    cta: 'Explore lab syllabus',
  },
  {
    tag: 'Unit 4 · CNC & Tolerance Fits',
    title: 'CNC machining & ISO 286 fit verification',
    body: 'Translate IT grades and H7/g6 shaft-hole tolerance classes into repeatable shop-floor machining tolerances.',
    image: '/images/academy/machine-controller-man.jpg',
    alt: 'Technician programming a CNC machining controller on the factory floor',
    href: '/courses/limits-fits-tolerances',
    cta: 'Preview ISO 286 track',
  },
];

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<CategoryTab>('all');
  const [loginOpen, setLoginOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const { role, isHydrated } = useAuth();
  const dashboardPath = role ? getDashboardPath(role) : '/login';

  const activeCategoryMeta = PORTAL_CATEGORIES.find((cat) => cat.id === activeTab);

  const filteredCourses = useMemo(
    () =>
      activeTab === 'all'
        ? catalogCards
        : catalogCards.filter((_, idx) => catalogCourses[idx].categoryId === activeTab),
    [activeTab],
  );

  const heroVariants = {
    hidden: { opacity: 1, y: 0 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: reduceMotion ? 0.01 : 0.3, ease: [0.22, 1, 0.36, 1] },
    },
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] text-[#14161A] antialiased">
      {/* Top Header */}
      <AppHeader variant="light" onSignInClick={() => setLoginOpen(true)} />

      {/* Dark Precision Hero Banner */}
      <section id="top" className="relative overflow-hidden bg-[#14161A] text-white">
        <div className="pointer-events-none absolute inset-0 blueprint-grid opacity-25" />
        {/* Subtle technical contour lines on right side */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 540"
          className="pointer-events-none absolute right-0 top-0 h-full w-full max-w-[780px] opacity-20"
          fill="none"
        >
          <path d="M120 540C240 420 420 390 800 410" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
          <path d="M180 540C300 400 470 350 800 360" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
          <path d="M250 540C360 375 530 305 800 310" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
          <path d="M320 540C425 350 595 260 800 255" stroke="rgba(200,30,43,0.45)" strokeWidth="1.2" />
          <circle cx="585" cy="240" r="190" stroke="rgba(255,255,255,0.08)" strokeDasharray="4 6" />
        </svg>

        <div className="relative mx-auto max-w-[1440px] px-4 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-20">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <motion.div
              variants={heroVariants}
              initial={false}
              animate="show"
              className="min-w-0 lg:col-span-6 flex flex-col justify-center"
            >
              <p className="font-mono text-xs font-medium text-[#C81E2B]">
                Accurate Center for Quality Excellence
              </p>

              <h1 className="mt-3 text-4xl sm:text-[48px] lg:text-[52px] font-semibold tracking-[-0.025em] text-white leading-[1.06] text-balance">
                Precision metrology training built for the shop floor
              </h1>

              <p className="mt-4 text-sm sm:text-base leading-relaxed text-white/75 max-w-xl">
                Video lectures, annotated blueprint exercises, and verified assessments for inspection engineers, quality inspectors, and machining teams.
              </p>

              <div className="mt-7 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                {isHydrated && role ? (
                  <Link
                    href={dashboardPath}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#C81E2B] px-6 text-sm font-medium text-white transition-colors hover:bg-[#A81824]"
                  >
                    Open workspace <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLoginOpen(true)}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#C81E2B] px-6 text-sm font-medium text-white transition-colors hover:bg-[#A81824]"
                  >
                    Sign in to portal <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                )}
                <a
                  href="#tracks"
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-5 text-sm font-medium text-white transition-colors hover:border-white/30 hover:bg-white/10"
                >
                  Browse courses <ChevronRight className="h-4 w-4 text-white/65" strokeWidth={1.5} />
                </a>
              </div>

              {/* Hero Key Metrics row mirroring the 3-number layout */}
              <div className="mt-10 grid max-w-md grid-cols-3 gap-3 sm:gap-6 border-t border-white/10 pt-7">
                <div>
                  <div className="font-mono text-xl sm:text-3xl font-semibold tracking-tight text-white tabular-nums">
                    60<span className="text-[#C81E2B]">+</span>
                  </div>
                  <p className="mt-1 text-[11px] sm:text-xs text-white/65">Years in metrology</p>
                </div>
                <div>
                  <div className="font-mono text-xl sm:text-3xl font-semibold tracking-tight text-white tabular-nums">
                    {catalogCards.length}
                  </div>
                  <p className="mt-1 text-[11px] sm:text-xs text-white/65">Core tracks</p>
                </div>
                <div>
                  <div className="font-mono text-xl sm:text-3xl font-semibold tracking-tight text-white tabular-nums">
                    {totalChapters}
                  </div>
                  <p className="mt-1 text-[11px] sm:text-xs text-white/65">Course chapters</p>
                </div>
              </div>
            </motion.div>

            {/* Right Visual: Real Accurate CMM Photography + Technical Spec Chips */}
            <div className="min-w-0 lg:col-span-6 w-full">
              <div className="relative mx-auto max-w-xl lg:max-w-none">
                <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#1B1E24]">
                  <img
                    src="/images/academy/accurate-cmm-wide.jpg"
                    alt="Accurate 5.6.4 3D Coordinate Measuring Machine probing a machined fixture"
                    className="h-[320px] sm:h-[400px] lg:h-[430px] w-full object-cover object-center"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#14161A] via-[#14161A]/20 to-transparent"
                  />

                  {/* Top-right probe tolerance chip */}
                  <div className="hidden sm:flex absolute right-4 top-4 items-center gap-2 rounded-xl border border-white/15 bg-[#14161A]/90 px-3 py-2 backdrop-blur-sm">
                    <CheckCircle2 className="h-4 w-4 text-[#16A34A]" strokeWidth={1.5} />
                    <span className="font-mono text-[11px] font-medium text-white tabular-nums">
                      3-Axis &amp; 5-Axis CMM
                    </span>
                  </div>

                  {/* Bottom caption */}
                  <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-4 sm:p-5">
                    <div>
                      <p className="font-mono text-[11px] text-white/65">Accurate Gauging Lab · Pune</p>
                      <p className="mt-0.5 text-sm font-medium text-white">
                        Real CMM hardware, surface plates, and gauge fixtures
                      </p>
                    </div>
                    <Link
                      href="/courses/gdt-fundamentals"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-medium text-white transition-colors hover:bg-white/20"
                    >
                      Syllabus <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Standards & Institutional Heritage Text Carousel */}
      <section aria-label="Standards and institutional heritage" className="relative border-b border-slate-200/90 bg-white overflow-hidden">
        <div className="relative w-full py-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 sm:w-28 lg:w-48 backdrop-blur-[6px] bg-white/40 [mask-image:linear-gradient(to_right,black_20%,transparent)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 sm:w-28 lg:w-48 backdrop-blur-[6px] bg-white/40 [mask-image:linear-gradient(to_left,black_20%,transparent)]"
          />
          <div className="flex w-max items-center animate-standards-marquee">
            {[0, 1, 2, 3].map((dup) => (
              <div
                key={dup}
                aria-hidden={dup > 0 ? true : undefined}
                className="flex shrink-0 items-center"
              >
                {standardsStrip.map((item) => (
                  <div
                    key={`${dup}-${item.name}`}
                    className="flex items-baseline gap-2.5 px-6 sm:px-10 whitespace-nowrap"
                  >
                    <span className="text-xs sm:text-sm font-semibold text-[#14161A]">
                      {item.name}
                    </span>
                    <span className="font-mono text-[11px] text-[#687080]">
                      {item.note}
                    </span>
                    <span aria-hidden="true" className="ml-6 sm:ml-10 text-slate-300">
                      ·
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3-Step Learning Journey */}
      <section className="border-b border-slate-200/90 bg-white py-14 sm:py-18 lg:py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10">
          <div className="max-w-xl">
            <p className="font-mono text-xs font-medium text-[#C81E2B]">Instructional flow</p>
            <h2 className="mt-1.5 text-2xl sm:text-[32px] font-semibold tracking-[-0.02em] text-[#14161A] leading-tight">
              Your metrology learning journey made clear
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4E5563]">
              Move from decoding feature control frames on paper to verifying conformance on calibrated inspection equipment.
            </p>
          </div>

          <div className="mt-10 grid gap-8 sm:grid-cols-3 sm:gap-6 lg:gap-10">
            {journeySteps.map((step, index) => (
              <div key={step.no} className="relative">
                <div className="flex items-center gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#14161A] font-mono text-xs font-semibold text-white tabular-nums">
                    {step.no}
                  </span>
                  {index < journeySteps.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="hidden sm:block h-px flex-1 border-t border-dashed border-slate-300"
                    />
                  )}
                </div>
                <h3 className="mt-4 text-base font-semibold tracking-tight text-[#14161A]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#4E5563]">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Course Catalog Preview */}
      <section id="tracks" className="border-b border-slate-200/90 bg-[#F5F6F8] py-14 sm:py-18 lg:py-20 scroll-mt-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="font-mono text-xs font-medium text-[#C81E2B]">Course catalog</p>
              <h2 className="mt-1.5 text-2xl sm:text-[32px] font-semibold tracking-[-0.02em] text-[#14161A] leading-tight">
                Core engineering curriculum
              </h2>
            </div>
            <Link
              href="/courses"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#C81E2B] hover:underline"
            >
              Browse full catalog
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          <div
            className="mt-6 -mx-4 px-4 sm:mx-0 sm:px-0 flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 border-b border-slate-200/90 pb-3"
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
                  layoutId="catalog-tab-pill"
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
                    layoutId="catalog-tab-pill"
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
            {(activeTab === 'all' ? filteredCourses.slice(0, 3) : filteredCourses).map((course, index) => (
              <CourseCard key={course.id} course={course} index={index} />
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/90 pt-5 text-xs">
            <Link
              href="/courses"
              className="inline-flex items-center gap-1 font-medium text-[#14161A] hover:text-[#C81E2B]"
            >
              View all {catalogCards.length} tracks in catalog
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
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

      {/* Interactive Blueprint & Practical Readiness Split */}
      <section id="lab" className="border-b border-slate-200/90 bg-white py-14 sm:py-18 lg:py-20 scroll-mt-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="min-w-0 lg:col-span-7 w-full">
              <BlueprintCard />
            </div>

            <div className="min-w-0 lg:col-span-5">
              <h2 className="text-2xl sm:text-[32px] font-semibold tracking-[-0.02em] text-[#14161A] leading-tight">
                Read tolerances before stepping onto the floor
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#4E5563]">
                Every module pairs clear engineering drawings with practical inspection context so teams interpret datums, bonus tolerances, and limits consistently.
              </p>

              <div className="mt-7 space-y-5">
                {[
                  {
                    icon: Award,
                    title: 'Expert mentorship since 1963',
                    body: 'Built on Accurate Gauging & Instruments’ six decades of precision gauge and CMM engineering.',
                  },
                  {
                    icon: Globe2,
                    title: 'Multilingual shop-floor audio',
                    body: 'Unit 1 GD&T chapters include English, Kannada, and Marathi audio tracks for regional plants.',
                  },
                  {
                    icon: Check,
                    title: 'Sequential checks and audit records',
                    body: 'Chapter quizzes enforce pass thresholds and log progress for training managers.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="flex items-start gap-3.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200/90 bg-[#F5F6F8] text-[#C81E2B]">
                        <Icon className="h-4 w-4" strokeWidth={1.5} />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-[#14161A]">{item.title}</h3>
                        <p className="mt-1 text-xs sm:text-sm leading-relaxed text-[#4E5563]">
                          {item.body}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Hadapsar Metrology Centre Showcase (Split + Editorial Photo Card) */}
      <section className="border-b border-slate-200/90 bg-[#F5F6F8] py-14 sm:py-18 lg:py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="min-w-0 lg:col-span-6">
              <h2 className="text-2xl sm:text-[32px] font-semibold tracking-[-0.02em] text-[#14161A] leading-tight">
                Online theory paired with live metrology labs
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#4E5563] max-w-xl">
                Accurate Academy (ACQE) bridges conventional technical schooling and industry-ready inspection competence across hybrid and self-paced cohorts.
              </p>

              <ul className="mt-6 space-y-3">
                {[
                  'Self-paced video modules paired with scheduled Pune metrology lab sessions',
                  'Hands-on exposure to ruby probing styli, V-blocks, surface plates, and CNC controllers',
                  'Verified company completion records and certificate IDs for employers',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#4E5563]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" strokeWidth={1.5} />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <Link
                  href="/courses/gdt-fundamentals"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#14161A] px-4 text-xs font-medium text-white transition-colors hover:bg-[#C81E2B]"
                >
                  Explore GD&amp;T curriculum <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
                <Link
                  href="/help"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#4E5563] transition-colors hover:text-[#C81E2B]"
                >
                  Contact training desk <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-6">
              <div className="relative mx-auto max-w-lg lg:ml-auto lg:mr-0">
                <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white">
                  <img
                    src="/images/academy/micron-ruby-measurement.jpg"
                    alt="Renishaw ruby stylus probe inspecting a precision machined fixture on a V-block"
                    className="h-[360px] sm:h-[420px] w-full object-cover object-center"
                  />
                </div>

                <div className="relative sm:absolute sm:bottom-5 sm:-left-6 sm:max-w-sm mt-4 sm:mt-0 rounded-xl border border-slate-200/90 border-l-4 border-l-[#C81E2B] bg-white p-4 sm:p-5 shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
                  <p className="text-xs sm:text-sm leading-relaxed text-[#14161A]">
                    &ldquo;Accurate Gauging&rsquo;s 60+ years in precision engineering brings top trainers, real-world tools, and on-the-job learning to up-skill India&rsquo;s workforce.&rdquo;
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 text-[11px] text-[#687080]">
                    <span className="font-semibold text-[#14161A]">Accurate Academy (ACQE)</span>
                    <span className="font-mono">Pune · Est. 1963</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Shop-Floor Training Environments (3-Card Photo Strip) */}
      <section className="border-b border-slate-200/90 bg-white py-14 sm:py-18 lg:py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl sm:text-[32px] font-semibold tracking-[-0.02em] text-[#14161A] leading-tight">
                Real equipment across every curriculum track
              </h2>
            </div>
            <Link
              href="/courses"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#C81E2B] hover:underline"
            >
              Browse all {catalogCards.length} tracks <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {trainingEnvironments.map((env) => (
              <Link
                key={env.title}
                href={env.href}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white transition-colors hover:border-slate-300"
              >
                <div className="aspect-[16/10] overflow-hidden border-b border-slate-200/80 bg-[#F0F2F5]">
                  <img
                    src={env.image}
                    alt={env.alt}
                    className="h-full w-full object-cover object-center transition-transform duration-300 ease-precision group-hover:scale-[1.02]"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <span className="font-mono text-[11px] font-medium text-[#C81E2B]">{env.tag}</span>
                    <h3 className="mt-1.5 text-base font-semibold tracking-tight text-[#14161A] transition-colors group-hover:text-[#C81E2B] leading-snug">
                      {env.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#4E5563]">{env.body}</p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#14161A] group-hover:text-[#C81E2B]">
                    <span>{env.cta}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Batch Enrollment CTA Banner */}
      <section className="bg-[#F5F6F8] py-12 sm:py-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10">
          <div className="flex flex-col justify-between gap-6 rounded-2xl border border-slate-200/90 bg-white p-7 sm:p-10 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <p className="font-mono text-xs font-medium text-[#C81E2B]">
                Q4 GD&amp;T Pilot · BATCH-2026-Q4
              </p>
              <h2 className="mt-1.5 text-2xl sm:text-[28px] font-semibold tracking-[-0.015em] text-[#14161A] leading-tight">
                Enrollment is open for the next metrology batch
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#4E5563]">
                Sign in with your learner account to access Unit 1 chapters and assessments, or call our Pune training centre for corporate cohort onboarding.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0 sm:items-stretch lg:min-w-[220px]">
              {isHydrated && role ? (
                <Link
                  href={dashboardPath}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#C81E2B] px-5 text-sm font-medium text-white transition-colors hover:bg-[#A81824]"
                >
                  Open workspace <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setLoginOpen(true)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#C81E2B] px-5 text-sm font-medium text-white transition-colors hover:bg-[#A81824]"
                >
                  Sign in to portal <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              )}
              <a
                href="tel:+918600847084"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#14161A] px-5 font-mono text-xs font-medium text-white tabular-nums transition-colors hover:bg-[#242830]"
              >
                <Phone className="h-3.5 w-3.5" strokeWidth={1.5} />
                +91 86008 47084
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Corporate LMS Footer */}
      <footer className="border-t border-slate-200/90 bg-white py-8">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <AcqeLogo size="sm" />
              <p className="flex items-center gap-1.5 text-xs text-[#687080]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#687080]" strokeWidth={1.5} />
                <span>67 Gauge House, Hadapsar Industrial Estate, Pune, Maharashtra 411013</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#4E5563]">
              {isHydrated && role && (
                <Link href={dashboardPath} className="font-medium transition-colors hover:text-[#14161A]">
                  {role === 'learner' ? 'My learning' : 'Dashboard'}
                </Link>
              )}
              <Link href="/courses" className="font-medium transition-colors hover:text-[#14161A]">
                Courses
              </Link>
              <Link href="/help" className="font-medium transition-colors hover:text-[#C81E2B]">
                Help &amp; support
              </Link>
              <a href="mailto:info@accurateacademy.org" className="font-mono text-[#687080] hover:text-[#14161A]">
                info@accurateacademy.org
              </a>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2 border-t border-slate-200/80 pt-5 sm:flex-row sm:items-center sm:justify-between text-[11px] text-[#687080]">
            <span>Accurate Center for Quality Excellence · Accurate Gauging &amp; Instruments</span>
          </div>
        </div>
      </footer>

      <LoginDrawer open={loginOpen} onClose={() => setLoginOpen(false)} />
    </div>
  );
}

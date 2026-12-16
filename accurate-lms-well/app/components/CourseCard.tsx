'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, BookOpen, Clock3, Layers, Lock } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '../lib/auth-context';

export type Course = {
  id: string;
  category: string;
  eyebrow: string;
  title: string;
  description: string;
  unitCount: number;
  chapterCount: number;
  duration: string;
  tone: 'red' | 'lavender' | 'charcoal';
  status?: 'active' | 'coming-soon';
  progress?: number;
};

const toneMap = {
  red: { line: '#C81E2B', badge: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  lavender: { line: '#334155', badge: 'border-slate-200 bg-[#F0F2F5] text-[#4E5563]' },
  charcoal: { line: '#334155', badge: 'border-slate-200 bg-[#F0F2F5] text-[#4E5563]' },
};

const tagByCourseId: Record<string, string> = {
  'gdt-fundamentals': 'ASME Y14.5 · GD&T',
  'limits-fits-tolerances': 'ISO 286 · H7 / g6',
  'msa-grr': 'AIAG MSA · Gage R&R',
  'cmm-operations': '3D CMM · Probing',
  'iso-9001-qms': 'ISO 9001:2015 · PDCA',
};

function CourseArtwork({ courseId, line }: { courseId: string; line: string }) {
  switch (courseId) {
    case 'gdt-fundamentals':
      return (
        <>
          <g fill="none" stroke={line} strokeWidth="1.5">
            <rect x="76" y="42" width="150" height="86" rx="4" />
            <circle cx="151" cy="85" r="24" />
            <circle cx="151" cy="85" r="30" strokeDasharray="3 3" opacity="0.55" />
            <path d="M116 85H186M151 50V120" strokeDasharray="3 3" opacity="0.65" />
          </g>
          <g fill="none" stroke={line} strokeWidth="1.4">
            <path d="M76 128L66 144H86Z" />
            <rect x="68" y="144" width="16" height="14" fill="#FFFFFF" />
          </g>
          <text x="73" y="154" fill={line} fontFamily="'Red Hat Mono', ui-monospace, monospace" fontSize="9.5" fontWeight="600">
            A
          </text>
          <g transform="translate(212, 52)">
            <rect x="0" y="0" width="132" height="24" fill="#FFFFFF" stroke={line} strokeWidth="1.4" />
            <path d="M24 0V24M78 0V24M105 0V24" stroke={line} strokeWidth="1.2" />
            <text x="7" y="16" fill={line} fontFamily="'Red Hat Mono', ui-monospace, monospace" fontSize="11" fontWeight="600">
              ⌖
            </text>
            <text x="29" y="15.5" fill={line} fontFamily="'Red Hat Mono', ui-monospace, monospace" fontSize="9.5" fontWeight="600">
              Ø0.05Ⓜ
            </text>
            <text x="88" y="15.5" fill={line} fontFamily="'Red Hat Mono', ui-monospace, monospace" fontSize="10" fontWeight="600">
              A
            </text>
            <text x="115" y="15.5" fill={line} fontFamily="'Red Hat Mono', ui-monospace, monospace" fontSize="10" fontWeight="600">
              B
            </text>
          </g>
          <path d="M172 68L212 64" fill="none" stroke={line} strokeWidth="1.2" />
        </>
      );

    case 'limits-fits-tolerances':
      return (
        <>
          <line x1="64" y1="92" x2="316" y2="92" stroke={line} strokeWidth="1.3" strokeDasharray="5 3" />
          <text x="64" y="86" fill={line} fontFamily="'Red Hat Mono', ui-monospace, monospace" fontSize="8.5" fontWeight="600">
            NOMINAL Ø25
          </text>
          <rect x="146" y="50" width="52" height="42" fill={line} fillOpacity="0.1" stroke={line} strokeWidth="1.5" />
          <text x="163" y="42" fill={line} fontFamily="'Red Hat Mono', ui-monospace, monospace" fontSize="10" fontWeight="600">
            H7
          </text>
          <rect x="220" y="102" width="52" height="32" fill="#C81E2B" fillOpacity="0.1" stroke="#C81E2B" strokeWidth="1.5" />
          <text x="239" y="148" fill="#C81E2B" fontFamily="'Red Hat Mono', ui-monospace, monospace" fontSize="10" fontWeight="600">
            g6
          </text>
        </>
      );

    case 'msa-grr':
      return (
        <>
          <line x1="64" y1="126" x2="316" y2="126" stroke={line} strokeWidth="1.4" />
          <path d="M88 126C110 126 122 50 152 50C182 50 194 126 216 126" fill="#C81E2B" fillOpacity="0.08" stroke="#C81E2B" strokeWidth="1.5" />
          <path d="M156 126C178 126 190 66 220 66C250 66 262 126 284 126" fill="none" stroke={line} strokeWidth="1.4" strokeDasharray="4 3" />
          <text x="116" y="40" fill="#C81E2B" fontFamily="'Red Hat Mono', ui-monospace, monospace" fontSize="9.5" fontWeight="600">
            %GRR = 6.4%
          </text>
        </>
      );

    case 'cmm-operations':
      return (
        <>
          <g fill="none" stroke={line} strokeWidth="1.5">
            <rect x="78" y="118" width="224" height="16" rx="2" fill="#FFFFFF" />
            <path d="M104 118V42H276V118" />
            <rect x="178" y="34" width="24" height="42" fill="#FFFFFF" />
            <line x1="190" y1="76" x2="190" y2="96" stroke="#C81E2B" strokeWidth="1.6" />
            <path d="M154 118V98H226V118" fill={line} fillOpacity="0.06" />
          </g>
          <circle cx="190" cy="98" r="3.5" fill="#C81E2B" />
        </>
      );

    default:
      return (
        <>
          <circle cx="190" cy="86" r="46" fill="none" stroke={line} strokeWidth="1.4" strokeDasharray="5 3" />
          {[
            { x: 190, y: 40, label: 'PLAN' },
            { x: 236, y: 86, label: 'DO' },
            { x: 190, y: 132, label: 'CHECK' },
            { x: 144, y: 86, label: 'ACT' },
          ].map((node) => (
            <g key={node.label}>
              <rect x={node.x - 24} y={node.y - 11} width="48" height="22" rx="6" fill="#FFFFFF" stroke={line} strokeWidth="1.4" />
              <text x={node.x} y={node.y + 3.5} textAnchor="middle" fill={line} fontFamily="'Red Hat Mono', ui-monospace, monospace" fontSize="8.5" fontWeight="600">
                {node.label}
              </text>
            </g>
          ))}
        </>
      );
  }
}

function CourseThumbnail({
  courseId,
  tone,
  comingSoon,
}: {
  courseId: string;
  tone: Course['tone'];
  comingSoon?: boolean;
}) {
  const colors = toneMap[tone];
  const tag = tagByCourseId[courseId] ?? 'Accurate Academy';

  return (
    <div
      className={`relative h-36 overflow-hidden rounded-lg border border-slate-200/80 ${
        comingSoon ? 'bg-[#F0F2F5]' : 'bg-[#F5F6F8]'
      }`}
    >
      <div
        className="absolute inset-0 opacity-35 pointer-events-none"
        style={{
          backgroundImage: 'linear-gradient(#CBD5E1 1px, transparent 1px), linear-gradient(90deg, #CBD5E1 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />
      <svg
        viewBox="0 0 380 180"
        className={`relative h-full w-full ${comingSoon ? 'opacity-75' : ''}`}
        aria-hidden="true"
        shapeRendering="geometricPrecision"
      >
        <CourseArtwork courseId={courseId} line={colors.line} />
      </svg>
      <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
        <span className="rounded-md border border-slate-200/90 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-[#4E5563]">
          {tag}
        </span>
      </div>
    </div>
  );
}

export default function CourseCard({ course, index }: { course: Course; index: number }) {
  const colors = toneMap[course.tone];
  const reduceMotion = useReducedMotion();
  const isComingSoon = course.status === 'coming-soon';
  const { role, isHydrated } = useAuth();
  const isAuthenticated = isHydrated && Boolean(role);

  return (
    <motion.article
      initial={reduceMotion ? { opacity: 1, y: 0 } : { opacity: 0.94, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: reduceMotion ? 0.01 : 0.24,
        delay: reduceMotion ? 0 : Math.min(index * 0.04, 0.16),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 transition-colors hover:border-slate-300"
    >
      <div>
        <CourseThumbnail courseId={course.id} tone={course.tone} comingSoon={isComingSoon} />
        <div className="pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#C81E2B]">{course.category}</span>
            {isComingSoon ? (
              <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                Scheduled
              </span>
            ) : (
              <span className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${colors.badge}`}>
                Active
              </span>
            )}
          </div>

          <h3 className="mt-2 text-base font-semibold tracking-tight text-[#14161A] transition-colors group-hover:text-[#C81E2B] leading-snug">
            {course.title}
          </h3>

          <p className="mt-1.5 text-xs leading-relaxed text-[#4E5563] line-clamp-2">
            {course.description}
          </p>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-200/70 pt-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#687080]">
        <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Layers className="h-3.5 w-3.5" strokeWidth={1.5} />
            {course.unitCount} {course.unitCount === 1 ? 'unit' : 'units'}
          </span>
          <span className="inline-flex items-center gap-1">
            <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
            {course.chapterCount} {course.chapterCount === 1 ? 'ch' : 'chs'}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock3 className="h-3.5 w-3.5" strokeWidth={1.5} />
            {course.duration}
          </span>
        </div>

        <Link
          href={`/courses/${course.id}`}
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[#C81E2B] ${
            isComingSoon || !isAuthenticated
              ? 'border border-slate-200/90 bg-white text-[#14161A] hover:border-[#C81E2B] hover:text-[#C81E2B]'
              : 'bg-[#14161A] text-white hover:bg-[#C81E2B]'
          }`}
        >
          {isComingSoon ? (
            <>
              Syllabus <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </>
          ) : !isAuthenticated ? (
            <>
              <Lock className="h-3 w-3 text-[#C81E2B]" strokeWidth={1.5} /> Preview
            </>
          ) : (
            <>
              Open course <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </>
          )}
        </Link>
      </div>
    </motion.article>
  );
}

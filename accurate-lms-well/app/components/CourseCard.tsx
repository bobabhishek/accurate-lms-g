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
  red: { line: '#C8102E', badge: 'border-emerald-200 bg-emerald-50 text-[#15803D]' },
  lavender: { line: '#18181B', badge: 'border-[#E4E0E2] bg-[#F5F2F3] text-[#4E5563]' },
  charcoal: { line: '#18181B', badge: 'border-[#E4E0E2] bg-[#F5F2F3] text-[#4E5563]' },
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
      className={`relative h-40 overflow-hidden rounded-lg border ${
        comingSoon
          ? 'border-[#E4E0E2] bg-[#F8F7F8]'
          : 'border-[#FDE8EC] bg-gradient-to-br from-[#FFF1F3]/75 via-[#F8FAFC] to-white'
      }`}
    >
      <div
        className="absolute inset-0 opacity-45 pointer-events-none"
        style={{
          backgroundImage: comingSoon
            ? 'linear-gradient(#CBD5E1 1px, transparent 1px), linear-gradient(90deg, #CBD5E1 1px, transparent 1px)'
            : 'linear-gradient(rgba(200,16,46,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(200,16,46,0.14) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />
      <svg
        viewBox="0 0 380 180"
        className="relative h-full w-full"
        aria-hidden="true"
        shapeRendering="geometricPrecision"
      >
        <CourseArtwork courseId={courseId} line={colors.line} />
      </svg>
      <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
        <span
          className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold shadow-xs ${
            comingSoon
              ? 'border border-[#E4E0E2] bg-white/95 text-[#18181B]'
              : 'bg-[#18181B] text-white'
          }`}
        >
          {tag}
        </span>
      </div>
    </div>
  );
}

export default function CourseCard({
  course,
  index,
  layout = 'grid',
}: {
  course: Course;
  index: number;
  layout?: 'grid' | 'list';
}) {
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
        duration: reduceMotion ? 0.01 : 0.22,
        delay: reduceMotion ? 0 : Math.min(index * 0.04, 0.16),
        ease: [0.22, 1, 0.36, 1],
      }}
      className={`group rounded-2xl bg-white p-5 transition-all duration-200 ${
        !isComingSoon
          ? 'border-2 border-[#C8102E] shadow-[0_10px_28px_rgba(200,16,46,0.10)] hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(200,16,46,0.16)]'
          : 'border border-[#E4E0E2] shadow-[0_3px_12px_rgba(24,24,27,0.06)] hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-[0_12px_28px_rgba(24,24,27,0.10)]'
      } ${
        layout === 'list'
          ? 'flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between'
          : 'flex flex-col justify-between'
      }`}
    >
      <div className={layout === 'list' ? 'flex flex-col gap-4 sm:flex-row sm:items-center sm:flex-1 min-w-0' : ''}>
        <div className={layout === 'list' ? 'sm:w-64 shrink-0' : ''}>
          <CourseThumbnail courseId={course.id} tone={course.tone} comingSoon={isComingSoon} />
        </div>
        <div className={layout === 'list' ? 'min-w-0 flex-1' : 'pt-4'}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#C8102E]">{course.category}</span>
            {isComingSoon ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                Scheduled
              </span>
            ) : (
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${colors.badge}`}>
                <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" aria-hidden="true" />
                Active
              </span>
            )}
          </div>

          <h3 className="mt-2 text-base font-semibold tracking-tight text-[#18181B] transition-colors group-hover:text-[#C8102E] leading-snug">
            {course.title}
          </h3>

          <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] line-clamp-2">
            {course.description}
          </p>
        </div>
      </div>

      <div
        className={`${
          layout === 'list'
            ? 'flex flex-col items-start sm:items-end gap-3 shrink-0 sm:border-l sm:border-[#E5E7EB] sm:pl-5'
            : 'mt-5 border-t border-[#E5E7EB] pt-3.5 flex flex-wrap items-center justify-between gap-3'
        } text-xs text-[#64748B]`}
      >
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
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-all duration-150 focus-visible:ring-2 focus-visible:ring-[#C8102E] ${
            isComingSoon || !isAuthenticated
              ? 'border border-[#E4E0E2] bg-[#F5F2F3] text-[#18181B] hover:border-[#18181B] hover:bg-[#18181B] hover:text-white'
              : 'bg-[#C8102E] text-white shadow-[0_2px_8px_rgba(200,16,46,0.28)] hover:bg-[#A50D26]'
          }`}
        >
          {isComingSoon ? (
            <>
              Syllabus <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </>
          ) : !isAuthenticated ? (
            <>
              <Lock className="h-3 w-3 text-[#C8102E]" strokeWidth={1.5} /> Preview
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

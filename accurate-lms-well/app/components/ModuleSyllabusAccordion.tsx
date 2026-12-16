'use client';

import { ChevronDown, Clock3, Lock } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CourseUnit } from '../lib/data';

type SyllabusSectionGroup = {
  id: string;
  sectionLabel: string;
  title: string;
  description?: string;
  chapters: CourseUnit['chapters'];
};

function buildSectionsForUnit(unit: CourseUnit): SyllabusSectionGroup[] {
  const chapters = unit.chapters;
  if (chapters.length <= 6) {
    return [
      {
        id: `${unit.id}-sec-1`,
        sectionLabel: unit.unitLabel,
        title: unit.title,
        description: unit.description,
        chapters,
      },
    ];
  }

  const midpoint = Math.ceil(chapters.length / 2);
  return [
    {
      id: `${unit.id}-sec-1`,
      sectionLabel: `${unit.unitLabel} · Section 1`,
      title: 'Core Foundations & Hardware Principles',
      description: `First ${midpoint} chapters of ${unit.title}.`,
      chapters: chapters.slice(0, midpoint),
    },
    {
      id: `${unit.id}-sec-2`,
      sectionLabel: `${unit.unitLabel} · Section 2`,
      title: 'Applied Measurement, Evaluation & Execution',
      description: `Remaining ${chapters.length - midpoint} chapters of ${unit.title}.`,
      chapters: chapters.slice(midpoint),
    },
  ];
}

export default function ModuleSyllabusAccordion({
  unit,
}: {
  unit: CourseUnit;
}) {
  const sections = useMemo(() => buildSectionsForUnit(unit), [unit]);
  const [openMap, setOpenMap] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    sections.forEach((sec) => {
      initial[sec.id] = true;
    });
    return initial;
  });

  const toggle = (id: string) => {
    setOpenMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-4">
      {sections.map((sec) => {
        const isOpen = openMap[sec.id] ?? true;
        return (
          <div
            key={sec.id}
            className="rounded-xl border border-slate-200 bg-white overflow-hidden"
          >
            <button
              type="button"
              onClick={() => toggle(sec.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-3 bg-slate-50/80 px-4 sm:px-5 py-3.5 text-left transition-colors hover:bg-slate-100/70"
            >
              <div className="flex items-center gap-3 min-w-0">
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#4E5563] transition-transform duration-200 ${
                    isOpen ? 'rotate-0' : '-rotate-90'
                  }`}
                  strokeWidth={1.75}
                />
                <div className="min-w-0">
                  <span className="block text-[11px] font-medium text-[#C81E2B]">
                    {sec.sectionLabel}
                  </span>
                  <span className="block truncate text-sm font-semibold text-[#14161A]">
                    {sec.title}
                  </span>
                </div>
              </div>
              <span className="shrink-0 font-mono text-xs text-[#6B7280] tabular-nums">
                {sec.chapters.length} {sec.chapters.length === 1 ? 'chapter' : 'chapters'}
              </span>
            </button>

            <div
              aria-hidden={!isOpen}
              className={`grid transition-[grid-template-rows,opacity] duration-200 ease-precision ${
                isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
              }`}
            >
              <div className="min-h-0 overflow-hidden">
                <div className="divide-y divide-slate-200 border-t border-slate-200">
                  {sec.chapters.map((chapter) => (
                    <div
                      key={`${unit.id}-${chapter.no}`}
                      className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 opacity-75"
                    >
                      <div className="flex items-start gap-3 sm:contents">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#6B7280]">
                          <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-medium text-[#6B7280] tabular-nums">
                              Chapter {chapter.no}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs text-[#6B7280] tabular-nums">
                              <Clock3 className="h-3.5 w-3.5" strokeWidth={1.5} />
                              {chapter.duration}
                            </span>
                          </div>
                          <h3 className="mt-0.5 text-sm font-semibold text-[#14161A]">
                            {chapter.title}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-[#4E5563]">
                            {chapter.summary}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 pl-11 sm:pl-0">
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-[#6B7280]">
                          <Lock className="h-3 w-3" strokeWidth={1.5} />
                          Scheduled
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}


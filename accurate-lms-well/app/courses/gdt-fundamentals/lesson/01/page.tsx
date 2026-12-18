'use client';

import { useState } from 'react';
import { Eye, FileDown } from 'lucide-react';
import LessonWorkspace, { type LessonExtraTab } from '../../../../components/LessonWorkspace';
import { getCourse } from '../../../../lib/data';

function DrawingInspectorTab() {
  const [activeFcfPart, setActiveFcfPart] = useState<'symbol' | 'tol' | 'datumA' | 'datumB'>('tol');

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#4E5563]">
            Interactive feature control frame (select a cell to inspect)
          </span>
          <span className="font-mono text-[11px] font-medium text-[#C81E2B]">ASME Y14.5</span>
        </div>

        <div className="mt-4 overflow-x-auto no-scrollbar pb-1">
          <div className="mx-auto flex w-fit flex-nowrap items-center justify-center gap-1 font-mono text-base sm:text-lg font-semibold">
            <button
              type="button"
              onClick={() => setActiveFcfPart('symbol')}
              className={`min-h-[42px] shrink-0 whitespace-nowrap rounded-l-lg border px-4 py-2 transition-colors ${
                activeFcfPart === 'symbol'
                  ? 'border-[#C81E2B] bg-rose-50 text-[#C81E2B]'
                  : 'border-slate-300 bg-white text-[#14161A] hover:bg-slate-50'
              }`}
            >
              ⌖
            </button>
            <button
              type="button"
              onClick={() => setActiveFcfPart('tol')}
              className={`min-h-[42px] shrink-0 whitespace-nowrap border px-4 sm:px-5 py-2 transition-colors ${
                activeFcfPart === 'tol'
                  ? 'border-[#C81E2B] bg-rose-50 text-[#C81E2B]'
                  : 'border-slate-300 bg-white text-[#14161A] hover:bg-slate-50'
              }`}
            >
              Ø 0.05 Ⓜ
            </button>
            <button
              type="button"
              onClick={() => setActiveFcfPart('datumA')}
              className={`min-h-[42px] shrink-0 whitespace-nowrap border px-4 py-2 transition-colors ${
                activeFcfPart === 'datumA'
                  ? 'border-[#C81E2B] bg-rose-50 text-[#C81E2B]'
                  : 'border-slate-300 bg-white text-[#14161A] hover:bg-slate-50'
              }`}
            >
              A
            </button>
            <button
              type="button"
              onClick={() => setActiveFcfPart('datumB')}
              className={`min-h-[42px] shrink-0 whitespace-nowrap rounded-r-lg border px-4 py-2 transition-colors ${
                activeFcfPart === 'datumB'
                  ? 'border-[#C81E2B] bg-rose-50 text-[#C81E2B]'
                  : 'border-slate-300 bg-white text-[#14161A] hover:bg-slate-50'
              }`}
            >
              B
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4 text-xs text-[#4E5563] leading-relaxed">
          {activeFcfPart === 'symbol' && (
            <div>
              <strong className="text-sm font-semibold text-[#C81E2B] block">
                Geometric Characteristic: Position (⌖)
              </strong>
              <p className="mt-1">
                Controls how much the center point, axis, or center plane of a feature is permitted to deviate from its true position.
              </p>
            </div>
          )}
          {activeFcfPart === 'tol' && (
            <div>
              <strong className="text-sm font-semibold text-[#C81E2B] block">
                Tolerance Zone &amp; Material Modifier: Ø 0.05 Ⓜ
              </strong>
              <p className="mt-1">
                Cylindrical tolerance zone of diameter 0.05 mm applicable at Maximum Material Condition (MMC). Allows bonus tolerance as the hole departs from smallest diameter.
              </p>
            </div>
          )}
          {activeFcfPart === 'datumA' && (
            <div>
              <strong className="text-sm font-semibold text-[#C81E2B] block">
                Primary Datum Feature: [ A ]
              </strong>
              <p className="mt-1">
                Establishes the primary mounting face; constrains 3 degrees of freedom (1 translation, 2 rotations).
              </p>
            </div>
          )}
          {activeFcfPart === 'datumB' && (
            <div>
              <strong className="text-sm font-semibold text-[#C81E2B] block">
                Secondary Datum Feature: [ B ]
              </strong>
              <p className="mt-1">
                Perpendicular to Datum A; establishes orientation alignment and constrains 2 additional degrees of freedom.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4E5563]">
        <span>
          Reference drawing: <strong className="font-semibold text-[#14161A]">AGI-042 Housing Section A (Rev 03)</strong>
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-[#6B7280]">
          <Eye className="h-3.5 w-3.5" strokeWidth={1.5} /> Section A callout active
        </span>
      </div>
    </div>
  );
}

export default function Lesson01Page() {
  const course = getCourse('gdt-fundamentals')!;
  const lesson = course.lessons.find((l) => l.no === '01')!;

  const extraTabs: LessonExtraTab[] = [
    {
      id: 'drawing',
      label: 'Engineering drawing',
      content: <DrawingInspectorTab />,
    },
    {
      id: 'notes',
      label: 'Key concepts',
      content: (
        <div className="space-y-3 text-xs text-[#4E5563]">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h4 className="font-semibold text-sm text-[#14161A]">
              1. Why GD&amp;T over plus/minus tolerancing
            </h4>
            <p className="mt-1.5 leading-relaxed">
              Traditional coordinate tolerances result in rectangular tolerance zones which penalize round features and cause accumulation of tolerance stack-ups. GD&amp;T defines clear 3D cylindrical zones that match functional assembly.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h4 className="font-semibold text-sm text-[#14161A]">
              2. The 3-2-1 datum reference principle
            </h4>
            <p className="mt-1.5 leading-relaxed">
              Primary Datum (A): Minimum 3 contact points (locks 3 DOF)
              <br />
              Secondary Datum (B): Minimum 2 contact points (locks 2 DOF)
              <br />
              Tertiary Datum (C): Minimum 1 contact point (locks 1 DOF)
            </p>
          </div>
        </div>
      ),
    },
    {
      id: 'resources',
      label: 'Worksheets (3)',
      content: (
        <div className="space-y-3">
          {[
            { name: 'ASME Y14.5 Quick Reference Symbols Card', size: '1.4 MB · PDF', date: 'Oct 2026' },
            { name: 'Lesson 01 Exercise Worksheet & Feature Control Practice', size: '820 KB · PDF', date: 'Oct 2026' },
            { name: 'AGI-042 Sample Housing 2D Production Drawing', size: '2.8 MB · DWG/PDF', date: 'Rev 03' },
          ].map((res) => (
            <div
              key={res.name}
              className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-slate-200 p-3.5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#C81E2B]">
                  <FileDown className="h-4 w-4" strokeWidth={1.5} />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#14161A]">{res.name}</p>
                  <p className="text-[11px] text-[#6B7280]">{res.size} · {res.date}</p>
                </div>
              </div>
              <button
                type="button"
                className="h-9 w-full sm:w-auto shrink-0 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-[#14161A] transition-colors hover:bg-slate-50"
              >
                Download
              </button>
            </div>
          ))}
        </div>
      ),
    },
    {
      id: 'transcript',
      label: 'Transcript',
      content: (
        <div className="max-h-[240px] overflow-y-auto space-y-2 pr-1 text-xs">
          <div className="p-3 rounded-lg bg-slate-100 text-[#14161A] font-medium">
            <span className="font-mono text-[11px] font-semibold text-[#C81E2B] mr-2 tabular-nums">00:15</span>
            Welcome to Unit 1, Chapter 1 of GD&amp;T Fundamentals. Today we address design intent.
          </div>
          <div className="p-3 rounded-lg text-[#4E5563] bg-slate-50">
            <span className="font-mono text-[11px] font-medium text-[#6B7280] mr-2 tabular-nums">01:42</span>
            When an engineering drawing leaves the CAD station, the shop floor must interpret it without ambiguity.
          </div>
          <div className="p-3 rounded-lg text-[#4E5563] bg-slate-50">
            <span className="font-mono text-[11px] font-medium text-[#6B7280] mr-2 tabular-nums">03:10</span>
            Let us observe Datum Feature A, which functions as the primary seating surface.
          </div>
          <div className="p-3 rounded-lg text-[#4E5563] bg-slate-50">
            <span className="font-mono text-[11px] font-medium text-[#6B7280] mr-2 tabular-nums">05:22</span>
            Notice the (M) symbol inside the Feature Control Frame. This denotes Maximum Material Condition.
          </div>
        </div>
      ),
    },
  ];

  return (
    <LessonWorkspace
      courseId="gdt-fundamentals"
      lesson={lesson}
      nextHref="/courses/gdt-fundamentals/lesson/02"
      nextLabel="Next: Ch 02"
      extraTabs={extraTabs}
      referenceHeading="Chapter 01 study materials"
    />
  );
}

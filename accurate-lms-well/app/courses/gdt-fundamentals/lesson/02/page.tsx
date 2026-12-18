'use client';

import { useState } from 'react';
import { FileDown } from 'lucide-react';
import LessonWorkspace, { type LessonExtraTab } from '../../../../components/LessonWorkspace';
import { getCourse } from '../../../../lib/data';

type FamilyId = 'form' | 'orientation' | 'location' | 'profile' | 'runout';

const familyOptions: { id: FamilyId; label: string; count: string }[] = [
  { id: 'form', label: '1. Form', count: '4 symbols' },
  { id: 'orientation', label: '2. Orientation', count: '3 symbols' },
  { id: 'location', label: '3. Location', count: '3 symbols' },
  { id: 'profile', label: '4. Profile', count: '2 symbols' },
  { id: 'runout', label: '5. Runout', count: '2 symbols' },
];

const familyDetails: Record<
  FamilyId,
  {
    name: string;
    badge: string;
    symbols: { sym: string; name: string }[];
    rule: string;
    inspection: string;
    shopFloorTip: string;
  }
> = {
  form: {
    name: 'Form Tolerances',
    badge: 'Independent · No Datums',
    symbols: [
      { sym: '—', name: 'Straightness' },
      { sym: '⏢', name: 'Flatness' },
      { sym: '○', name: 'Circularity' },
      { sym: '⌭', name: 'Cylindricity' },
    ],
    rule: 'Controls the shape or geometry of an individual feature in isolation. Datums are never permitted.',
    inspection: 'Inspected with dial indicators on granite surface plates or dedicated roundness instruments.',
    shopFloorTip: 'Form tolerances must always be tighter than the size tolerance unless the independence principle is invoked.',
  },
  orientation: {
    name: 'Orientation Tolerances',
    badge: 'Relational · Datums Required',
    symbols: [
      { sym: '⟂', name: 'Perpendicularity' },
      { sym: '∥', name: 'Parallelism' },
      { sym: '∠', name: 'Angularity' },
    ],
    rule: 'Controls the angular relationship of features relative to one or more datum reference planes.',
    inspection: 'Measured with dial test indicators against precision angle plates or using coordinate measuring machines (CMM).',
    shopFloorTip: 'Orientation controls only control angle or attitude, not feature position or distance.',
  },
  location: {
    name: 'Location Tolerances',
    badge: 'Relational · Datums Required',
    symbols: [
      { sym: '⌖', name: 'Position' },
      { sym: '◎', name: 'Concentricity' },
      { sym: '⌯', name: 'Symmetry' },
    ],
    rule: 'Controls the exact coordinate location, center distance, or coaxiality of features of size relative to datums.',
    inspection: 'Verified using CMM true-position evaluations or functional Go/No-Go receiver gauges.',
    shopFloorTip: 'True Position with MMC permits bonus tolerance as the hole grows larger than its minimum size limit.',
  },
  profile: {
    name: 'Profile Tolerances',
    badge: 'Versatile · With or Without Datums',
    symbols: [
      { sym: '⌒', name: 'Profile of a Line' },
      { sym: '⌓', name: 'Profile of a Surface' },
    ],
    rule: 'Defines a uniform 2D or 3D boundary envelope around a true CAD profile or curved surface.',
    inspection: 'Inspected via optical comparators, contour tracing instruments, or 3D scanning CMM probes.',
    shopFloorTip: 'By default profile tolerances are equally bilateral unless the U modifier is specified.',
  },
  runout: {
    name: 'Runout Tolerances',
    badge: 'Coaxial · Datums Required',
    symbols: [
      { sym: '↗', name: 'Circular Runout' },
      { sym: '⌰', name: 'Total Runout' },
    ],
    rule: 'Controls surface variation relative to a datum axis as a cylindrical part rotates 360 degrees.',
    inspection: 'Inspected between bench centers or precision V-blocks with dial indicators.',
    shopFloorTip: 'Total runout evaluates the entire cylinder simultaneously, whereas circular runout checks one cross-section at a time.',
  },
};

function FamiliesExplorerTab() {
  const [selectedFamily, setSelectedFamily] = useState<FamilyId>('form');
  const data = familyDetails[selectedFamily];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {familyOptions.map((fam) => (
          <button
            key={fam.id}
            type="button"
            onClick={() => setSelectedFamily(fam.id)}
            className={`min-h-[44px] rounded-lg border p-3 text-left transition-colors ${
              fam.id === 'runout' ? 'col-span-2 sm:col-span-1' : ''
            } ${
              selectedFamily === fam.id
                ? 'border-[#C81E2B] bg-rose-50/70'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <p className={`text-xs font-semibold ${selectedFamily === fam.id ? 'text-[#C81E2B]' : 'text-[#14161A]'}`}>
              {fam.label}
            </p>
            <p className="mt-0.5 text-[11px] text-[#6B7280]">{fam.count}</p>
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h3 className="text-base font-semibold text-[#14161A]">{data.name}</h3>
          <span className="rounded-md bg-[#14161A] px-2.5 py-1 text-[11px] font-medium text-white">
            {data.badge}
          </span>
        </div>

        <div>
          <p className="text-xs font-medium text-[#4E5563]">Geometric symbols in this family</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {data.symbols.map((s) => (
              <div
                key={s.name}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
              >
                <span className="font-mono text-base font-semibold text-[#C81E2B]">{s.sym}</span>
                <span className="text-xs font-medium text-[#14161A]">{s.name}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-3.5">
            <p className="text-[11px] font-semibold text-[#14161A]">ASME definition</p>
            <p className="mt-1 text-xs text-[#4E5563] leading-relaxed">{data.rule}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5">
            <p className="text-[11px] font-semibold text-emerald-700">Metrology and inspection</p>
            <p className="mt-1 text-xs text-[#4E5563] leading-relaxed">{data.inspection}</p>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-[#4E5563]">
          <span className="font-semibold text-[#14161A]">Shop-floor note: </span>
          {data.shopFloorTip}
        </div>
      </div>
    </div>
  );
}

export default function Lesson02Page() {
  const course = getCourse('gdt-fundamentals')!;
  const lesson = course.lessons.find((l) => l.no === '02')!;

  const extraTabs: LessonExtraTab[] = [
    {
      id: 'families',
      label: '5 families matrix',
      content: <FamiliesExplorerTab />,
    },
    {
      id: 'notes',
      label: 'ASME rules',
      content: (
        <div className="space-y-3 text-xs leading-relaxed text-[#4E5563]">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h4 className="font-semibold text-[#14161A]">ASME Y14.5 Rule #1: The Envelope Principle</h4>
            <p className="mt-1.5">
              Where only a tolerance of size is specified, the limits of size of an individual feature of size prescribe the extent to which variations in its geometric form, as well as size, are allowed.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h4 className="font-semibold text-[#14161A]">Datum hierarchy in tolerancing</h4>
            <p className="mt-1.5">
              Primary datums constrain at least 3 degrees of freedom; secondary datums constrain 2; tertiary datums constrain the final degree of freedom before measurement coordinates are validated.
            </p>
          </div>
        </div>
      ),
    },
    {
      id: 'resources',
      label: 'Downloads (2)',
      content: (
        <div className="space-y-3">
          {[
            { name: 'GD&T Five Families Reference Chart.pdf', size: '1.8 MB', date: 'ASME Y14.5 Edition' },
            { name: 'Lesson 02 Shop Inspection Worksheet.pdf', size: '820 KB', date: 'Accurate Metrology Lab' },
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
            <span className="font-mono text-[11px] font-semibold text-[#C81E2B] mr-2 tabular-nums">00:10</span>
            Welcome to Unit 1, Chapter 2. In this chapter we deconstruct the 14 symbols into five fundamental families and modifying symbols.
          </div>
          <div className="p-3 rounded-lg text-[#4E5563] bg-slate-50">
            <span className="font-mono text-[11px] font-medium text-[#6B7280] mr-2 tabular-nums">01:30</span>
            The first family is Form. Notice that Form controls never reference datums.
          </div>
          <div className="p-3 rounded-lg text-[#4E5563] bg-slate-50">
            <span className="font-mono text-[11px] font-medium text-[#6B7280] mr-2 tabular-nums">03:45</span>
            Next is Orientation: perpendicularity, parallelism, and angularity.
          </div>
          <div className="p-3 rounded-lg text-[#4E5563] bg-slate-50">
            <span className="font-mono text-[11px] font-medium text-[#6B7280] mr-2 tabular-nums">06:20</span>
            Location controls like True Position ensure assembly mating components align reliably.
          </div>
        </div>
      ),
    },
  ];

  return (
    <LessonWorkspace
      courseId="gdt-fundamentals"
      lesson={lesson}
      prevHref="/courses/gdt-fundamentals/lesson/01"
      prevLabel="Prev: Ch 01"
      nextHref="/courses/gdt-fundamentals/lesson/03"
      nextLabel="Next: Ch 03"
      extraTabs={extraTabs}
      referenceHeading="Five tolerance families reference"
    />
  );
}

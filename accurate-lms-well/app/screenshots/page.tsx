'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Download, Maximize2, X } from 'lucide-react';
import PublicShell from '../components/PublicShell';
import SmartBackLink from '../components/SmartBackLink';

type ScreenshotEntry = {
  id: string;
  title: string;
  route: string;
  category: string;
  auth: string;
  image: string;
  width: number;
  height: number;
};

const CATEGORIES = ['All', 'Public', 'Courses', 'Lessons', 'Catalog', 'Learner', 'Manager'] as const;

export default function ScreenshotsGalleryPage() {
  const [screenshots, setScreenshots] = useState<ScreenshotEntry[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeShot, setActiveShot] = useState<ScreenshotEntry | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/screenshots/manifest.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((data: unknown) => {
        if (active && Array.isArray(data)) {
          setScreenshots(data as ScreenshotEntry[]);
        }
      })
      .catch(() => {
        // Ignore missing manifest in environments without generated screenshots
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return screenshots;
    return screenshots.filter((s) => s.category === selectedCategory);
  }, [screenshots, selectedCategory]);

  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-10">
          <SmartBackLink
            fallbackHref="/"
            fallbackLabel="Back to portal"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-[#C81E2B]"
          />

          <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-medium text-[#C81E2B]">Full-page visual index</p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#14161A]">
                LMS Application Screenshots
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-[#4E5563]">
                Full-length desktop captures (1440px wide, complete scroll height) of every public,
                course, lesson, learner, and manager page in Accurate Academy LMS.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((category) => {
                const count =
                  category === 'All'
                    ? screenshots.length
                    : screenshots.filter((s) => s.category === category).length;
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#14161A] text-white'
                        : 'border border-slate-200 bg-white text-[#4E5563] hover:bg-slate-50'
                    }`}
                  >
                    {category} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-10">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10">
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((shot) => (
              <article
                key={shot.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-medium text-[#C81E2B]">
                        {shot.category}
                      </span>
                      <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-[#4E5563]">
                        {shot.auth}
                      </span>
                      <span className="font-mono text-[10px] text-[#6B7280] tabular-nums">
                        {shot.width}×{shot.height}
                      </span>
                    </div>
                    <h2 className="mt-1 truncate text-sm font-semibold text-[#14161A]">
                      {shot.title}
                    </h2>
                    <Link
                      href={shot.route}
                      className="mt-0.5 inline-flex items-center gap-1 font-mono text-xs text-[#4E5563] hover:text-[#C81E2B]"
                    >
                      {shot.route}
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveShot(shot)}
                      title="Inspect full-page screenshot"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#14161A] transition-colors hover:bg-slate-50"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                    <a
                      href={shot.image}
                      download={`${shot.id}.png`}
                      title="Download PNG"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#14161A] transition-colors hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveShot(shot)}
                  className="group relative block w-full overflow-hidden bg-slate-100 text-left"
                >
                  <div className="max-h-[460px] overflow-y-auto p-3">
                    <img
                      src={shot.image}
                      alt={`Full-page screenshot of ${shot.title} (${shot.route})`}
                      loading="lazy"
                      className="w-full rounded-lg border border-slate-200 bg-white shadow-sm transition-transform duration-200 group-hover:scale-[1.005]"
                    />
                  </div>
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      {activeShot && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/80 backdrop-blur-sm"
          onClick={() => setActiveShot(null)}
        >
          <div
            className="flex items-center justify-between border-b border-white/10 bg-[#14161A] px-4 py-3 text-white sm:px-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">{activeShot.title}</span>
                <span className="font-mono text-xs text-slate-400">{activeShot.route}</span>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  ({activeShot.width}×{activeShot.height}px)
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={activeShot.image}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
              >
                Open raw PNG <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <a
                href={activeShot.image}
                download={`${activeShot.id}.png`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C81E2B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#b01824]"
              >
                <Download className="h-3.5 w-3.5" /> Download
              </a>
              <button
                type="button"
                onClick={() => setActiveShot(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 text-white hover:bg-white/10"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 overflow-y-auto p-4 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto max-w-[1440px]">
              <img
                src={activeShot.image}
                alt={`Full-page screenshot of ${activeShot.title}`}
                className="w-full rounded-lg border border-white/10 bg-white shadow-2xl"
              />
            </div>
          </div>
        </div>
      )}
    </PublicShell>
  );
}

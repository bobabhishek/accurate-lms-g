'use client';

export function DashboardSkeleton({
  isAdmin = false,
  isManager = false,
}: {
  isAdmin?: boolean;
  isManager?: boolean;
}) {
  const showSubnav = isAdmin || isManager;
  return (
    <div
      className="flex min-h-screen flex-col bg-[#F5F6F8] antialiased"
      aria-busy="true"
      aria-label="Loading workspace"
    >
      {/* Top header placeholder matching AppHeader height */}
      <div className="h-16 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-4 sm:px-8 lg:px-10">
          <div className="flex items-center gap-8">
            <div className="h-7 w-28 rounded-lg shimmer" />
            <div className="hidden lg:flex items-center gap-5">
              <div className="h-3.5 w-20 rounded-md shimmer" />
              <div className="h-3.5 w-24 rounded-md shimmer" />
              <div className="h-3.5 w-24 rounded-md shimmer" />
            </div>
          </div>
          <div className="h-8 w-32 rounded-lg shimmer" />
        </div>
      </div>

      {showSubnav && (
        <div className="border-b border-slate-200/90 bg-[#F9FAFB]">
          <div className="mx-auto flex max-w-[1440px] items-center gap-2 px-4 py-2 sm:px-8 lg:px-10">
            <div className="h-7 w-28 rounded-lg shimmer" />
            <div className="h-7 w-28 rounded-lg shimmer" />
            <div className="h-7 w-28 rounded-lg shimmer" />
            <div className="h-7 w-28 rounded-lg shimmer" />
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-4 py-6 sm:px-8 sm:py-8 lg:px-10">
        {/* Header panel skeleton */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2.5">
              <div className="h-3 w-24 rounded shimmer" />
              <div className="h-7 w-56 rounded-lg shimmer" />
              <div className="h-3.5 w-72 max-w-full rounded shimmer" />
            </div>
            <div className="h-14 w-64 max-w-full rounded-xl shimmer" />
          </div>
        </div>

        {/* 4 KPI cards skeleton */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="h-3 w-24 rounded shimmer" />
                <div className="h-4 w-4 rounded shimmer" />
              </div>
              <div className="space-y-2">
                <div className="h-7 w-20 rounded-md shimmer" />
                <div className="h-3 w-36 rounded shimmer" />
              </div>
            </div>
          ))}
        </div>

        {/* Content cards skeleton */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8 rounded-xl border border-slate-200/90 bg-white p-5 space-y-4">
            <div className="h-5 w-48 rounded-md shimmer" />
            <div className="space-y-2.5">
              <div className="h-12 w-full rounded-lg shimmer" />
              <div className="h-12 w-full rounded-lg shimmer" />
              <div className="h-12 w-full rounded-lg shimmer" />
            </div>
          </div>
          <div className="lg:col-span-4 rounded-xl border border-slate-200/90 bg-white p-5 space-y-4">
            <div className="h-5 w-36 rounded-md shimmer" />
            <div className="h-32 w-full rounded-lg shimmer" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function LessonWorkspaceSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading lesson workspace">
      {/* Dark theater strip */}
      <div className="border-b border-slate-200 bg-[#14161A]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-8 lg:px-10">
          <div className="h-4 w-64 max-w-[60%] rounded shimmer-dark" />
          <div className="h-7 w-44 rounded-lg shimmer-dark" />
        </div>
      </div>

      <section className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* 8-col stage */}
          <div className="space-y-5 lg:col-span-8">
            <div className="-mx-4 sm:mx-0 aspect-video sm:rounded-xl border border-slate-800 shimmer-dark" />
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                  <div className="h-3 w-28 rounded shimmer" />
                  <div className="h-5 w-64 max-w-full rounded-md shimmer" />
                </div>
                <div className="flex gap-2">
                  <div className="h-9 w-32 rounded-lg shimmer" />
                  <div className="h-9 w-36 rounded-lg shimmer" />
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="h-4 w-36 rounded shimmer" />
              <div className="h-16 w-full rounded-lg shimmer" />
            </div>
          </div>

          {/* 4-col syllabus rail */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3.5 space-y-2">
              <div className="h-4 w-32 rounded shimmer" />
              <div className="h-3 w-44 rounded shimmer" />
            </div>
            <div className="divide-y divide-slate-100 p-4 space-y-3">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="pt-3 first:pt-0 space-y-2">
                  <div className="h-3.5 w-20 rounded shimmer" />
                  <div className="h-4 w-full rounded shimmer" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function QuizWorkspaceSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading assessments">
      <section className="border-b border-slate-200/90 bg-white">
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8 lg:px-10">
          <div className="h-3.5 w-36 rounded shimmer" />
          <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="h-3 w-28 rounded shimmer" />
              <div className="h-7 w-72 max-w-full rounded-lg shimmer" />
              <div className="h-4 w-96 max-w-full rounded shimmer" />
              <div className="mt-2 h-10 w-80 max-w-full rounded-lg shimmer" />
            </div>
            <div className="lg:col-span-5">
              <div className="h-32 w-full rounded-xl border border-slate-200/90 shimmer" />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8 lg:px-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="h-4 w-40 rounded shimmer" />
            <div className="h-14 w-full rounded-lg shimmer" />
            <div className="h-14 w-full rounded-lg shimmer" />
            <div className="h-14 w-full rounded-lg shimmer" />
          </div>
          <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="h-6 w-56 rounded-md shimmer" />
            <div className="h-24 w-full rounded-lg shimmer" />
            <div className="h-24 w-full rounded-lg shimmer" />
          </div>
        </div>
      </section>
    </div>
  );
}

export function TableWorkspaceSkeleton() {
  return (
    <div
      className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8 lg:px-10 space-y-6"
      aria-busy="true"
      aria-label="Loading cohort roster"
    >
      <div className="rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6 space-y-2.5">
        <div className="h-3 w-24 rounded shimmer" />
        <div className="h-7 w-52 rounded-lg shimmer" />
        <div className="h-4 w-80 max-w-full rounded shimmer" />
      </div>
      <div className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-3">
        <div className="h-9 w-full rounded-lg shimmer" />
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-12 w-full rounded-lg shimmer" />
        ))}
      </div>
    </div>
  );
}

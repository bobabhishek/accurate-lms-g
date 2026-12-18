'use client';

import { CheckCircle2 } from 'lucide-react';
import type { CertificateStatus, PracticalStatus, Student } from '../lib/data';

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
  notice,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description: string;
  actions?: React.ReactNode;
  notice?: string | null;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 border-l-4 border-l-[#C8102E] bg-[#18181B] p-5 sm:p-6 text-white shadow-[0_10px_28px_rgba(24,24,27,0.14)]">
      <div
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.12) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />
      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FFF1F3]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C8102E]" aria-hidden="true" />
            {eyebrow}
          </span>
          <h1 className="mt-1.5 text-2xl sm:text-[30px] font-semibold tracking-[-0.02em] text-white leading-tight [&_span]:text-[#FFF1F3]">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-300 max-w-2xl leading-relaxed">{description}</p>
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:shrink-0 print:hidden">{actions}</div>
        )}
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="relative mt-4 flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-950/60 px-3.5 py-2.5 text-xs font-medium text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" strokeWidth={1.5} />
          <span>{notice}</span>
        </div>
      )}
    </div>
  );
}

export function MetricTile({
  label,
  value,
  subtext,
  icon,
  tone = 'default',
}: {
  label: string;
  value: string;
  subtext: string;
  icon: React.ReactNode;
  tone?: 'default' | 'lavender' | 'emerald' | 'crimson';
}) {
  const valueClass =
    tone === 'emerald'
      ? 'text-[#15803D]'
      : tone === 'crimson'
      ? 'text-[#C8102E]'
      : 'text-[#18181B]';

  const iconBgClass =
    tone === 'crimson'
      ? 'bg-[#FFF1F3] text-[#C8102E]'
      : tone === 'emerald'
      ? 'bg-emerald-50 text-[#15803D]'
      : 'bg-[#F7F5F5] text-[#64748B]';

  return (
    <div className="min-h-[114px] rounded-xl border border-[#E4E0E2] bg-white p-4 sm:p-5 shadow-[0_2px_8px_rgba(24,24,27,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-[0_10px_24px_rgba(24,24,27,0.08)] flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-[#64748B] leading-tight">{label}</span>
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${iconBgClass}`}>
          {icon}
        </span>
      </div>
      <div className="mt-3">
        <p className={`text-2xl sm:text-[28px] font-semibold tracking-[-0.015em] tabular-nums leading-none ${valueClass}`}>
          {value}
        </p>
        <p className="mt-1.5 text-xs text-[#64748B] tabular-nums">{subtext}</p>
      </div>
    </div>
  );
}

export function progressColour(value: number): string {
  if (value >= 75) return '#16A34A';
  if (value >= 40) return '#14161A';
  return '#C81E2B';
}

export function ProgressMeter({
  value,
  label,
  size = 'sm',
  className = '',
}: {
  value: number;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label ?? 'Progress'}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`w-full rounded-full bg-[#F0F2F5] overflow-hidden ${size === 'sm' ? 'h-1.5' : 'h-2'} ${className}`}
    >
      <div
        className="h-full rounded-full transition-[width] duration-200 ease-out"
        style={{
          width: `${clamped}%`,
          backgroundColor: progressColour(clamped),
        }}
      />
    </div>
  );
}

export function LearnerStatusBadge({ status }: { status: Student['status'] }) {
  const styles =
    status === 'completed'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : status === 'active'
      ? 'border-slate-200 bg-[#F0F2F5] text-[#14161A]'
      : 'border-slate-200 bg-white text-[#687080]';

  const text = status === 'completed' ? 'Completed' : status === 'active' ? 'Active' : 'Idle';
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${styles}`}>
      {text}
    </span>
  );
}

export function PracticalBadge({ status }: { status: PracticalStatus }) {
  const styles =
    status === 'verified'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : status === 'scheduled'
      ? 'border-slate-200 bg-[#F0F2F5] text-[#14161A]'
      : 'border-slate-200 bg-white text-[#687080]';

  const text = status === 'verified' ? 'Verified' : status === 'scheduled' ? 'Scheduled' : 'Pending';
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${styles}`}>
      {text}
    </span>
  );
}

export function CertificateBadge({ status }: { status: CertificateStatus }) {
  const map: Record<CertificateStatus, { label: string; cls: string }> = {
    issued: { label: 'Issued', cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
    pending_approval: { label: 'Pending sign-off', cls: 'border-amber-200 bg-amber-50 text-amber-800' },
    in_progress: { label: 'In progress', cls: 'border-slate-200 bg-[#F0F2F5] text-[#4E5563]' },
    hold: { label: 'On hold', cls: 'border-amber-300 bg-amber-50 text-amber-900' },
    revoked: { label: 'Revoked', cls: 'border-rose-200 bg-rose-50 text-[#C81E2B]' },
  };
  const cfg = map[status];
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

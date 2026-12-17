import * as React from 'react';
import { cn } from './card';

export type BadgeVariant = 'default' | 'success' | 'danger' | 'neutral';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  default: 'border-slate-200/90 bg-[#F9FAFB] text-[#14161A]',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  danger: 'border-rose-200 bg-rose-50 text-[#C81E2B]',
  neutral: 'border-slate-200/80 bg-[#F5F6F8] text-[#4E5563]',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-none',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}

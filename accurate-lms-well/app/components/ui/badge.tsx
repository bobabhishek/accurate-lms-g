import * as React from 'react';
import { cn } from './card';

export type BadgeVariant = 'default' | 'success' | 'danger' | 'warning' | 'info' | 'neutral';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  default: 'border-[#E5E7EB] bg-[#F7F5F5] text-[#18181B]',
  success: 'border-emerald-200 bg-emerald-50 text-[#15803D]',
  danger: 'border-[#FDE8EC] bg-[#FFF1F3] text-[#C8102E]',
  warning: 'border-amber-200 bg-amber-50 text-[#B45309]',
  info: 'border-blue-200 bg-blue-50 text-[#2563EB]',
  neutral: 'border-[#E5E7EB] bg-[#F7F5F5] text-[#64748B]',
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

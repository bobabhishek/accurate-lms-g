import * as React from 'react';
import { cn } from './card';

export type ButtonVariant = 'primary' | 'brand' | 'outline' | 'ghost';
export type ButtonSize = 'sm' | 'md';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-[#18181B] text-white hover:bg-[#C8102E] shadow-xs',
  brand: 'bg-[#C8102E] text-white hover:bg-[#A50D26] shadow-xs',
  outline:
    'border border-[#E5E7EB] bg-white text-[#18181B] hover:border-[#C8102E] hover:text-[#C8102E]',
  ghost: 'text-[#64748B] hover:bg-[#F7F5F5] hover:text-[#18181B]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3 text-xs sm:min-h-8',
  md: 'min-h-10 px-3.5 text-sm sm:min-h-9 sm:text-xs',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E2B] disabled:pointer-events-none disabled:opacity-50',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = 'Button';

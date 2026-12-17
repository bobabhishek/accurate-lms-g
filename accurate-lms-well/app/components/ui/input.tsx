import * as React from 'react';
import { cn } from './card';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-10 w-full rounded-lg border border-slate-200/90 bg-white px-3 py-2 text-sm text-[#14161A] placeholder:text-[#9CA3AF] transition-colors focus-visible:outline-none focus-visible:border-[#C81E2B] focus-visible:ring-2 focus-visible:ring-[#C81E2B]/15 disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';

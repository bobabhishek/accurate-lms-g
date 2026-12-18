'use client';

import * as React from 'react';
import { cn } from './card';

type TabsContextValue = {
  value: string;
  onValueChange: (value: string) => void;
};

const TabsContext = React.createContext<TabsContextValue | null>(null);

export function Tabs({
  value,
  onValueChange,
  className,
  children,
}: {
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <TabsContext.Provider value={{ value, onValueChange }}>
      <div className={cn('w-full', className)}>{children}</div>
    </TabsContext.Provider>
  );
}

export function TabsList({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="tablist"
      className={cn(
        'grid w-full grid-cols-2 rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-medium',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function TabsTrigger({
  value,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { value: string }) {
  const ctx = React.useContext(TabsContext);
  const selected = ctx?.value === value;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={() => ctx?.onValueChange(value)}
      className={cn(
        'h-8 rounded-md transition-colors',
        selected
          ? 'bg-white text-[#14161A] shadow-sm font-semibold'
          : 'text-[#6B7280] hover:text-[#14161A]',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
        {
          "border-transparent bg-[var(--color-primary)] text-[var(--color-primary-foreground)] hover:opacity-80": variant === "default",
          "border-transparent bg-[var(--color-surface-muted)] text-[var(--color-text)] hover:opacity-80": variant === "secondary",
          "border-transparent bg-[var(--color-danger)] text-white hover:opacity-80": variant === "destructive",
          "text-[var(--color-text)] border-[var(--color-border)]": variant === "outline",
        },
        className
      )}
      {...props}
    />
  );
}

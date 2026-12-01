import { cva, type VariantProps } from 'class-variance-authority';
import React from 'react';
import { cn } from '@/utils';

const pillVariants = cva(
  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium text-xs whitespace-nowrap border transition-colors',
  {
    variants: {
      variant: {
        success:
          'bg-[#E9F7EE] text-[#1E7B34] border-transparent dark:bg-[#30D158]/15 dark:text-[#30D158] dark:border-transparent',
        warning:
          'bg-[#FFF4E5] text-[#B25000] border-transparent dark:bg-[#FF9F0A]/15 dark:text-[#FF9F0A] dark:border-transparent',
        error:
          'bg-[#FFEDEC] text-[#D70015] border-transparent dark:bg-[#FF453A]/15 dark:text-[#FF6961] dark:border-transparent',
        info:
          'bg-[#EEF5FF] text-[#0066CC] border-transparent dark:bg-[#2997FF]/15 dark:text-[#5AB0FF] dark:border-transparent',
        pending:
          'bg-[#F2F2F7] text-[#6E6E73] border-transparent dark:bg-white/10 dark:text-[#A1A1A6] dark:border-transparent',
        processing:
          'bg-[#EFEFFF] text-[#3634A3] border-transparent dark:bg-[#5E5CE6]/20 dark:text-[#A5A3FF] dark:border-transparent',
        accent:
          'bg-primary-50 text-primary-700 border-transparent dark:bg-primary-500/15 dark:text-primary-300 dark:border-transparent',
        neutral:
          'bg-[#F5F5F7] text-[#6E6E73] border-[#E5E5EA] dark:bg-white/[0.06] dark:text-[#A1A1A6] dark:border-white/10',
      },
      size: {
        sm: 'text-[11px] px-2 py-0.5',
        md: 'text-xs px-2.5 py-1',
        lg: 'text-sm px-3 py-1.5',
      },
    },
    defaultVariants: {
      variant: 'neutral',
      size: 'md',
    },
  },
);

const dotColors: Record<string, string> = {
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  error: 'bg-rose-500',
  info: 'bg-sky-500',
  pending: 'bg-[#8E8E93]',
  processing: 'bg-[#5E5CE6]',
  accent: 'bg-primary-500',
  neutral: 'bg-[#8E8E93]',
};

export interface StatusPillProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'color'>,
    VariantProps<typeof pillVariants> {
  dot?: boolean;
  pulse?: boolean;
}

export function StatusPill({
  className,
  variant = 'neutral',
  size,
  dot = true,
  pulse = false,
  children,
  ...props
}: StatusPillProps) {
  return (
    <span className={cn(pillVariants({ variant, size }), className)} {...props}>
      {dot && (
        <span className="relative flex h-1.5 w-1.5 shrink-0">
          {pulse && (
            <span
              className={cn(
                'absolute inset-0 rounded-full opacity-75 animate-ping',
                dotColors[variant ?? 'neutral'],
              )}
            />
          )}
          <span
            className={cn('relative h-1.5 w-1.5 rounded-full', dotColors[variant ?? 'neutral'])}
          />
        </span>
      )}
      {children}
    </span>
  );
}

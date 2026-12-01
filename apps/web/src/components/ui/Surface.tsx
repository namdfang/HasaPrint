import { cva, type VariantProps } from 'class-variance-authority';
import React from 'react';
import { cn } from '@/utils';

const surfaceVariants = cva('rounded-2xl transition-all duration-200', {
  variants: {
    variant: {
      flat: 'bg-surface-subtle border border-transparent',
      raised: 'bg-surface-raised border border-black/[0.04] dark:border-white/[0.06]',
      glass: 'glass border border-black/[0.04] dark:border-white/[0.06]',
      outline: 'bg-transparent border border-surface-border',
      gradient:
        'bg-gradient-brand-soft dark:bg-gradient-to-br dark:from-primary-900/30 dark:to-primary-800/10 border border-primary-100 dark:border-primary-900/40',
    },
    padding: {
      none: '',
      sm: 'p-4',
      md: 'p-5',
      lg: 'p-6',
      xl: 'p-8',
    },
    interactive: {
      true: 'cursor-pointer hover:-translate-y-0.5 active:translate-y-0',
      false: '',
    },
  },
  defaultVariants: {
    variant: 'raised',
    padding: 'md',
    interactive: false,
  },
});

export interface SurfaceProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof surfaceVariants> {}

export const Surface = React.forwardRef<HTMLDivElement, SurfaceProps>(
  ({ className, variant, padding, interactive, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(surfaceVariants({ variant, padding, interactive }), className)}
      {...props}
    />
  ),
);
Surface.displayName = 'Surface';

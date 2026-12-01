import React from 'react';
import { cn } from '@/utils';

type BadgeStatus = 'success' | 'processing' | 'default' | 'error' | 'warning';

const STATUS_DOT: Record<BadgeStatus, string> = {
  success: 'bg-emerald-500',
  processing: 'bg-sky-500',
  default: 'bg-ink-tertiary',
  error: 'bg-rose-500',
  warning: 'bg-amber-500',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  count?: React.ReactNode;
  overflowCount?: number;
  showZero?: boolean;
  dot?: boolean;
  offset?: [number, number];
  size?: 'default' | 'small';
  color?: string;
  status?: BadgeStatus;
  text?: React.ReactNode;
}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  (
    { count, overflowCount = 99, showZero, dot, offset, size = 'default', color, status, text, className, style, children, ...rest },
    ref,
  ) => {
    if (status) {
      return (
        <span ref={ref} className={cn('inline-flex items-center gap-2', className)} style={style} {...rest}>
          <span
            className={cn(
              'inline-block w-1.5 h-1.5 rounded-full',
              STATUS_DOT[status],
              status === 'processing' && 'animate-pulse',
            )}
            style={color ? { backgroundColor: color } : undefined}
          />
          {text != null && <span className="text-sm text-ink-primary">{text}</span>}
        </span>
      );
    }

    const numeric = typeof count === 'number' ? count : undefined;
    const hidden = !dot && (count == null || (numeric === 0 && !showZero));
    const display = numeric !== undefined && numeric > overflowCount ? `${overflowCount}+` : count;

    const indicator = !hidden && (
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-full bg-rose-500 text-white font-medium leading-none whitespace-nowrap shadow-[0_0_0_1px] shadow-surface-raised',
          dot
            ? 'w-2 h-2 p-0'
            : size === 'small'
              ? 'h-4 min-w-[16px] px-1 text-[10px]'
              : 'h-5 min-w-[20px] px-1.5 text-xs',
        )}
        style={color ? { backgroundColor: color } : undefined}
      >
        {!dot && display}
      </span>
    );

    if (children == null) {
      return (
        <span ref={ref} className={cn('inline-flex align-middle', className)} style={style} {...rest}>
          {indicator}
        </span>
      );
    }

    const [ox, oy] = offset || [0, 0];
    return (
      <span ref={ref} className={cn('relative inline-flex align-middle', className)} style={style} {...rest}>
        {children}
        {indicator && (
          <span
            className="absolute top-0 right-0 z-10 pointer-events-none"
            style={{ transform: `translate(50%, -50%) translate(${ox}px, ${oy}px)` }}
          >
            {indicator}
          </span>
        )}
      </span>
    );
  },
);
Badge.displayName = 'CompatBadge';

import React from 'react';
import { cn } from '@/utils';

export interface DividerProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: 'horizontal' | 'vertical';
  dashed?: boolean;
  orientation?: 'left' | 'right' | 'center';
  plain?: boolean;
}

export const Divider = React.forwardRef<HTMLDivElement, DividerProps>(
  ({ type = 'horizontal', dashed, orientation = 'center', plain, className, children, ...rest }, ref) => {
    if (type === 'vertical') {
      return (
        <div
          ref={ref}
          role="separator"
          aria-orientation="vertical"
          className={cn(
            'inline-block self-stretch h-[0.9em] w-px mx-2 align-middle border-0 border-l border-surface-border',
            dashed ? 'border-dashed' : 'border-solid',
            className,
          )}
          {...rest}
        />
      );
    }

    const line = cn('h-px flex-1 border-0 border-t border-surface-border', dashed ? 'border-dashed' : 'border-solid');

    if (children) {
      return (
        <div
          ref={ref}
          role="separator"
          className={cn('flex items-center w-full my-4', className)}
          {...rest}
        >
          <span className={cn(line, orientation === 'left' && 'max-w-[5%]')} />
          <span
            className={cn(
              'px-4 whitespace-nowrap text-ink-primary text-sm',
              plain ? 'font-normal' : 'font-medium',
            )}
          >
            {children}
          </span>
          <span className={cn(line, orientation === 'right' && 'max-w-[5%]')} />
        </div>
      );
    }

    return (
      <div
        ref={ref}
        role="separator"
        className={cn(
          'w-full my-4 border-0 border-t border-surface-border',
          dashed ? 'border-dashed' : 'border-solid',
          className,
        )}
        {...rest}
      />
    );
  },
);
Divider.displayName = 'CompatDivider';

import React from 'react';
import { cn } from '@/utils';

type SpaceSize = 'small' | 'middle' | 'large' | number;

export interface SpaceProps extends React.HTMLAttributes<HTMLDivElement> {
  direction?: 'horizontal' | 'vertical';
  size?: SpaceSize | [SpaceSize, SpaceSize];
  wrap?: boolean;
  align?: 'start' | 'end' | 'center' | 'baseline';
}

function toPx(size: SpaceSize): number {
  if (typeof size === 'number') return size;
  if (size === 'small') return 8;
  if (size === 'large') return 24;
  return 16;
}

const ALIGN: Record<string, string> = {
  start: 'items-start',
  end: 'items-end',
  center: 'items-center',
  baseline: 'items-baseline',
};

export const Space = React.forwardRef<HTMLDivElement, SpaceProps>(
  ({ direction = 'horizontal', size = 'small', wrap, align, className, style, children, ...rest }, ref) => {
    const [h, v] = Array.isArray(size) ? size : [size, size];
    return (
      <div
        ref={ref}
        className={cn(
          'flex',
          direction === 'vertical' ? 'flex-col' : 'flex-row',
          wrap && 'flex-wrap',
          align ? ALIGN[align] : direction === 'horizontal' ? 'items-center' : undefined,
          className,
        )}
        style={{ columnGap: toPx(h), rowGap: toPx(v), ...style }}
        {...rest}
      >
        {children}
      </div>
    );
  },
);
Space.displayName = 'CompatSpace';

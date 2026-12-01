import React from 'react';
import { cn } from '@/utils';

export interface AffixProps extends React.HTMLAttributes<HTMLDivElement> {
  offsetTop?: number;
  offsetBottom?: number;
}

export const Affix = React.forwardRef<HTMLDivElement, AffixProps>(
  ({ offsetTop, offsetBottom, className, style, children, ...rest }, ref) => {
    const useBottom = offsetBottom !== undefined;
    return (
      <div
        ref={ref}
        className={cn('sticky z-10', className)}
        style={{
          top: !useBottom ? (offsetTop ?? 0) : undefined,
          bottom: useBottom ? offsetBottom : undefined,
          ...style,
        }}
        {...rest}
      >
        {children}
      </div>
    );
  },
);
Affix.displayName = 'CompatAffix';

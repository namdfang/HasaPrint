import React from 'react';
import { PrintLoader } from '@/components/ui/Loading';
import { cn } from '@/utils';

export interface SpinProps {
  spinning?: boolean;
  size?: 'small' | 'default' | 'large';
  tip?: React.ReactNode;
  indicator?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

const SIZE_PX = { small: 18, default: 28, large: 40 } as const;

export function Spin({ spinning = true, size = 'default', tip, indicator, children, className }: SpinProps) {
  const loader = indicator ?? <PrintLoader size={SIZE_PX[size]} />;

  if (children !== undefined && children !== null) {
    return (
      <div className={cn('relative', className)}>
        {children}
        {spinning && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-[inherit] bg-white/60 dark:bg-black/40 backdrop-blur-[1px]">
            {loader}
            {tip && <span className="text-sm text-ink-secondary">{tip}</span>}
          </div>
        )}
      </div>
    );
  }

  if (!spinning) return null;
  return (
    <span className={cn('inline-flex flex-col items-center justify-center gap-2', className)}>
      {loader}
      {tip && <span className="text-sm text-ink-secondary">{tip}</span>}
    </span>
  );
}

import React from 'react';
import { cn } from '@/utils';

// PageShell v2 (R5): tiêu đề lớn kiểu apple.com. Props cũ giữ nguyên; thêm `eyebrow` (dòng nhỏ phía trên tiêu đề).
export interface PageShellProps {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  tabs?: React.ReactNode;
  filters?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  maxWidth?: 'md' | 'lg' | 'xl' | 'full';
}

export function PageShell({
  eyebrow,
  title,
  description,
  actions,
  tabs,
  filters,
  children,
  className,
  contentClassName,
  maxWidth = 'full',
}: PageShellProps) {
  const widthCls = {
    md: 'max-w-4xl',
    lg: 'max-w-6xl',
    xl: 'max-w-7xl',
    full: 'max-w-none',
  }[maxWidth];

  return (
    <div className={cn('mx-auto w-full', widthCls, className)}>
      <div className="flex flex-col gap-5 mb-8">
        <div className="flex flex-col md:flex-row md:flex-wrap md:items-end md:justify-between gap-4">
          <div className="min-w-0">
            {eyebrow && <p className="mb-1 text-[14px] font-semibold text-primary-600 dark:text-primary-400">{eyebrow}</p>}
            <h1 className="text-[32px] sm:text-[40px] font-bold leading-[1.1] tracking-[-0.025em] text-ink-primary">
              {title}
            </h1>
            {description && (
              <p className="mt-2 max-w-2xl text-[17px] leading-snug text-ink-secondary">{description}</p>
            )}
          </div>
          {actions && (
            <div className="flex flex-wrap items-center gap-2 md:shrink-0">
              {actions}
            </div>
          )}
        </div>
        {tabs && <div>{tabs}</div>}
        {filters && <div>{filters}</div>}
      </div>
      <div className={cn('flex flex-col gap-6', contentClassName)}>{children}</div>
    </div>
  );
}

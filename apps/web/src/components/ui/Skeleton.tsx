import React from 'react';
import { cn } from '@/utils';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  rounded?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
}

export function Skeleton({ className, rounded = 'md', ...props }: SkeletonProps) {
  const r = {
    sm: 'rounded-md',
    md: 'rounded-lg',
    lg: 'rounded-xl',
    xl: 'rounded-2xl',
    full: 'rounded-full',
  }[rounded];

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-surface-subtle',
        r,
        className,
      )}
      {...props}
    >
      <div
        className="absolute inset-0 -translate-x-full animate-shimmer"
        style={{
          background:
            'linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)',
          backgroundSize: '200% 100%',
        }}
      />
    </div>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="rounded-2xl bg-surface-raised border border-surface-border shadow-card p-6 flex flex-col gap-4 min-h-[150px]">
      <div className="flex items-start justify-between">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-9 w-9" rounded="lg" />
      </div>
      <Skeleton className="h-8 w-32 mt-auto" />
      <Skeleton className="h-9 w-full" />
    </div>
  );
}

export function TableSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="rounded-2xl bg-surface-raised border border-surface-border overflow-hidden">
      <div className="grid gap-4 p-4 border-b border-surface-border" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
        {Array.from({ length: columns }).map((_, i) => (
          <Skeleton key={i} className="h-3 w-20" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          className="grid gap-4 p-4 border-b border-surface-border last:border-b-0"
          style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
        >
          {Array.from({ length: columns }).map((_, c) => (
            <Skeleton key={c} className="h-4" style={{ width: `${50 + ((r * c) % 40)}%` }} />
          ))}
        </div>
      ))}
    </div>
  );
}

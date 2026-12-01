import { PackageOpen } from '@/components/icons';
import React from 'react';
import { cn } from '@/utils';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center py-16 px-6 text-center',
        className,
      )}
    >
      <div className="relative mb-5">
        <div className="hidden" />
        <div className="relative w-16 h-16 rounded-full bg-black/[0.04] dark:bg-white/[0.08] flex items-center justify-center text-ink-tertiary">
          {icon || <PackageOpen size={28} strokeWidth={1.5} />}
        </div>
      </div>
      <h3 className="text-base font-semibold text-ink-primary mb-1">{title}</h3>
      {description && (
        <p className="text-sm text-ink-secondary max-w-sm leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

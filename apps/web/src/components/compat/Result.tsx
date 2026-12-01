import { CircleCheck, CircleX, FileQuestion, Info, ShieldAlert, ServerCrash, TriangleAlert } from '@/components/icons';
import type { LucideIcon } from '@/components/icons';
import React from 'react';
import { cn } from '@/utils';

type ResultStatus = 'success' | 'error' | 'info' | 'warning' | '404' | '403' | '500';

const STATUS_CONFIG: Record<ResultStatus, { Icon: LucideIcon; color: string }> = {
  success: { Icon: CircleCheck, color: 'text-emerald-500' },
  error: { Icon: CircleX, color: 'text-rose-500' },
  info: { Icon: Info, color: 'text-sky-500' },
  warning: { Icon: TriangleAlert, color: 'text-amber-500' },
  '404': { Icon: FileQuestion, color: 'text-ink-tertiary/60' },
  '403': { Icon: ShieldAlert, color: 'text-ink-tertiary/60' },
  '500': { Icon: ServerCrash, color: 'text-ink-tertiary/60' },
};

export interface ResultProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  status?: ResultStatus;
  title?: React.ReactNode;
  subTitle?: React.ReactNode;
  icon?: React.ReactNode;
  extra?: React.ReactNode;
}

export function Result({ status = 'info', title, subTitle, icon, extra, className, children, ...rest }: ResultProps) {
  const { Icon, color } = STATUS_CONFIG[status] || STATUS_CONFIG.info;

  return (
    <div className={cn('flex flex-col items-center justify-center text-center py-16 px-6', className)} {...rest}>
      <div className={cn('mb-6', color)}>{icon || <Icon size={72} strokeWidth={1.25} />}</div>
      {title != null && (
        <h2 className="text-2xl font-semibold text-ink-primary tracking-tight m-0">{title}</h2>
      )}
      {subTitle != null && <p className="mt-2 text-sm text-ink-secondary max-w-md leading-relaxed">{subTitle}</p>}
      {extra && <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{extra}</div>}
      {children && <div className="mt-6 w-full">{children}</div>}
    </div>
  );
}

import { TrendingDown, TrendingUp } from '@/components/icons';
import React from 'react';
import { cn } from '@/utils';
import { Sparkline } from './Sparkline';
import { Surface } from './Surface';

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  trend?: { value: number; label?: string };
  sparklineData?: number[];
  sparklineColor?: string;
  className?: string;
  onClick?: () => void;
}

export function StatCard({
  label,
  value,
  icon,
  trend,
  sparklineData,
  sparklineColor,
  className,
  onClick,
}: StatCardProps) {
  const up = trend ? trend.value >= 0 : false;
  return (
    <Surface
      variant="raised"
      padding="lg"
      interactive={!!onClick}
      className={cn('flex flex-col gap-4 min-h-[150px]', className)}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] text-ink-secondary font-medium">{label}</span>
        {icon && (
          <div className="w-9 h-9 rounded-full bg-primary-50 text-primary-600 flex items-center justify-center dark:bg-primary-500/15 dark:text-primary-400">
            {icon}
          </div>
        )}
      </div>
      <div className="flex-1 flex flex-col justify-end gap-2">
        <div className="text-[34px] font-semibold text-ink-primary tracking-[-0.03em] leading-none">
          {value}
        </div>
        {trend && (
          <div
            className={cn(
              'inline-flex items-center gap-1 text-xs font-medium',
              up ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
            )}
          >
            {up ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            <span>
              {up ? '+' : ''}
              {trend.value}%
            </span>
            {trend.label && <span className="text-ink-tertiary font-normal">{trend.label}</span>}
          </div>
        )}
      </div>
      {sparklineData && sparklineData.length > 0 && (
        <div className="-mx-2">
          <Sparkline
            data={sparklineData}
            color={sparklineColor || (up ? '#10B981' : '#EF4444')}
            height={36}
          />
        </div>
      )}
    </Surface>
  );
}

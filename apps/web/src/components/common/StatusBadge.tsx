import React from 'react';
import { StatusPill } from '@/components/ui/StatusPill';

type StatusVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'purple';

// 'purple' là tên legacy — render bằng variant accent (xanh) của StatusPill
const VARIANT_MAP: Record<StatusVariant, 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'accent'> = {
  success: 'success',
  warning: 'warning',
  error: 'error',
  info: 'info',
  neutral: 'neutral',
  purple: 'accent',
};

interface StatusBadgeProps {
  label: string;
  variant?: StatusVariant;
  className?: string;
  showDot?: boolean;
}

export default function StatusBadge({ label, variant = 'neutral', className = '', showDot = true }: StatusBadgeProps) {
  return (
    <StatusPill variant={VARIANT_MAP[variant]} dot={showDot} className={className}>
      {label}
    </StatusPill>
  );
}

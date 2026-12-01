import { CircleCheck, CircleX, Info, TriangleAlert, X } from '@/components/icons';
import React, { useState } from 'react';
import { cn } from '@/utils';

type AlertType = 'success' | 'info' | 'warning' | 'error';

const TYPE_STYLES: Record<AlertType, { box: string; icon: string; Icon: React.ComponentType<{ size?: number | string; className?: string }> }> = {
  success: {
    box: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/30',
    icon: 'text-emerald-500 dark:text-emerald-400',
    Icon: CircleCheck,
  },
  info: {
    box: 'bg-sky-50 border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/30',
    icon: 'text-sky-500 dark:text-sky-400',
    Icon: Info,
  },
  warning: {
    box: 'bg-amber-50 border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/30',
    icon: 'text-amber-500 dark:text-amber-400',
    Icon: TriangleAlert,
  },
  error: {
    box: 'bg-rose-50 border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/30',
    icon: 'text-rose-500 dark:text-rose-400',
    Icon: CircleX,
  },
};

export interface AlertProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  type?: AlertType;
  message?: React.ReactNode;
  description?: React.ReactNode;
  showIcon?: boolean;
  icon?: React.ReactNode;
  closable?: boolean;
  onClose?: (e: React.MouseEvent) => void;
  action?: React.ReactNode;
  banner?: boolean;
}

export const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  ({ type = 'info', message, description, showIcon, icon, closable, onClose, action, banner, className, ...rest }, ref) => {
    const [closed, setClosed] = useState(false);
    if (closed) return null;

    const { box, icon: iconColor, Icon } = TYPE_STYLES[type];

    return (
      <div
        ref={ref}
        role="alert"
        className={cn(
          'flex items-start gap-3 border px-4 py-3 text-sm',
          banner ? 'rounded-none border-x-0' : 'rounded-lg',
          box,
          className,
        )}
        {...rest}
      >
        {(showIcon || icon) && (
          <span className={cn('shrink-0 flex items-center', iconColor, description ? 'mt-0.5' : 'mt-px')}>
            {icon || <Icon size={description ? 20 : 16} />}
          </span>
        )}
        <div className="flex-1 min-w-0">
          {message != null && (
            <div className={cn('text-ink-primary', description ? 'font-medium mb-1' : '')}>{message}</div>
          )}
          {description != null && <div className="text-ink-secondary leading-relaxed">{description}</div>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
        {closable && (
          <button
            type="button"
            aria-label="Close"
            onClick={(e) => {
              setClosed(true);
              onClose?.(e);
            }}
            className="shrink-0 inline-flex items-center bg-transparent border-0 p-0 mt-0.5 cursor-pointer text-ink-tertiary hover:text-ink-primary transition-colors"
          >
            <X size={14} />
          </button>
        )}
      </div>
    );
  },
);
Alert.displayName = 'CompatAlert';

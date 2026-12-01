import { X } from '@/components/icons';
import React from 'react';
import { cn } from '@/utils';

const PRESETS: Record<string, string> = {
  default: 'bg-surface-subtle text-ink-secondary border-surface-border',
  green: 'bg-emerald-50 text-emerald-700 border-transparent dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-transparent',
  success: 'bg-emerald-50 text-emerald-700 border-transparent dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-transparent',
  red: 'bg-rose-50 text-rose-700 border-transparent dark:bg-rose-500/10 dark:text-rose-300 dark:border-transparent',
  error: 'bg-rose-50 text-rose-700 border-transparent dark:bg-rose-500/10 dark:text-rose-300 dark:border-transparent',
  volcano: 'bg-orange-50 text-orange-700 border-transparent dark:bg-orange-500/10 dark:text-orange-300 dark:border-transparent',
  orange: 'bg-amber-50 text-amber-700 border-transparent dark:bg-amber-500/10 dark:text-amber-300 dark:border-transparent',
  warning: 'bg-amber-50 text-amber-700 border-transparent dark:bg-amber-500/10 dark:text-amber-300 dark:border-transparent',
  gold: 'bg-primary-50 text-primary-700 border-transparent dark:bg-primary-500/10 dark:text-primary-300 dark:border-transparent',
  blue: 'bg-sky-50 text-sky-700 border-transparent dark:bg-sky-500/10 dark:text-sky-300 dark:border-transparent',
  processing: 'bg-sky-50 text-sky-700 border-transparent dark:bg-sky-500/10 dark:text-sky-300 dark:border-transparent',
  geekblue: 'bg-indigo-50 text-indigo-700 border-transparent dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-transparent',
  purple: 'bg-violet-50 text-violet-700 border-transparent dark:bg-violet-500/10 dark:text-violet-300 dark:border-transparent',
  magenta: 'bg-pink-50 text-pink-700 border-transparent dark:bg-pink-500/10 dark:text-pink-300 dark:border-transparent',
  cyan: 'bg-cyan-50 text-cyan-700 border-transparent dark:bg-cyan-500/10 dark:text-cyan-300 dark:border-transparent',
  lime: 'bg-lime-50 text-lime-700 border-transparent dark:bg-lime-500/10 dark:text-lime-300 dark:border-transparent',
};

export interface TagProps extends React.HTMLAttributes<HTMLSpanElement> {
  color?: string;
  icon?: React.ReactNode;
  closable?: boolean;
  onClose?: (e: React.MouseEvent) => void;
  bordered?: boolean;
}

export function Tag({ color, icon, closable, onClose, bordered = true, className, style, children, ...rest }: TagProps) {
  const isCustom = !!color && !PRESETS[color];
  const customStyle: React.CSSProperties | undefined = isCustom
    ? { backgroundColor: color, borderColor: color, color: '#fff', ...style }
    : style;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 whitespace-nowrap',
        PRESETS[color || 'default'] || (isCustom ? '' : PRESETS.default),
        !bordered && 'border-transparent',
        className,
      )}
      style={customStyle}
      {...rest}
    >
      {icon}
      {children}
      {closable && (
        <button
          type="button"
          onClick={onClose}
          className="ml-0.5 inline-flex items-center bg-transparent border-0 p-0 cursor-pointer opacity-60 hover:opacity-100"
          aria-label="Close"
        >
          <X size={11} />
        </button>
      )}
    </span>
  );
}

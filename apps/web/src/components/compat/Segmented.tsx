import React, { useState } from 'react';
import { cn } from '@/utils';

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface SegmentedOption {
  label?: React.ReactNode;
  value: string | number;
  disabled?: boolean;
  icon?: React.ReactNode;
}

export interface SegmentedProps {
  options: (string | number | SegmentedOption)[];
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (value: any) => void;
  block?: boolean;
  disabled?: boolean;
  size?: 'large' | 'middle' | 'small';
  className?: string;
  style?: React.CSSProperties;
}

export function Segmented({
  options,
  value,
  defaultValue,
  onChange,
  block,
  disabled,
  size,
  className,
  style,
}: SegmentedProps) {
  const normalized: SegmentedOption[] = options.map((opt) =>
    typeof opt === 'object' ? opt : { label: String(opt), value: opt },
  );
  const [innerValue, setInnerValue] = useState<string | number | undefined>(
    defaultValue ?? normalized[0]?.value,
  );
  const current = value !== undefined ? value : innerValue;

  const sizeCls =
    size === 'large' ? 'h-10 px-4 text-base' : size === 'small' ? 'h-6 px-2 text-xs' : 'h-8 px-3 text-sm';

  return (
    <div
      role="radiogroup"
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full bg-black/[0.05] p-[3px] dark:bg-white/[0.08]',
        block ? 'flex w-full' : 'w-fit max-w-full',
        className,
      )}
      style={style}
    >
      {normalized.map((opt) => {
        const active = current === opt.value;
        const isDisabled = disabled || opt.disabled;
        return (
          <button
            key={String(opt.value)}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={isDisabled}
            onClick={() => {
              if (isDisabled || active) return;
              if (value === undefined) setInnerValue(opt.value);
              onChange?.(opt.value);
            }}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border-0 bg-transparent font-medium transition-colors',
              sizeCls,
              block && 'min-w-0 flex-1',
              active
                ? 'bg-white text-ink-primary shadow-[0_1px_3px_rgb(0_0_0/0.12)] dark:bg-white/[0.18]'
                : 'text-ink-secondary hover:text-ink-primary',
              isDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
            )}
          >
            {opt.icon}
            <span className="truncate">{opt.label ?? String(opt.value)}</span>
          </button>
        );
      })}
    </div>
  );
}

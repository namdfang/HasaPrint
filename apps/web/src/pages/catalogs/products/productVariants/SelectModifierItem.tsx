import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/utils';

export interface ModifierOption {
  value: string;
  hint?: string; // vd "+$2" hoặc "$5 ship"
}

export default function SelectModifierItem({
  name,
  options,
  selectedValue,
  onSelect,
}: {
  name: string;
  options: ModifierOption[];
  selectedValue: string;
  onSelect: (value: string) => void;
}) {
  const { t } = useTranslation();
  if (!options.length) return null;

  return (
    <div>
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <span className="text-[14px] font-semibold text-ink-primary">{name}</span>
        <span className="text-[12px] text-ink-tertiary">
          {t('product.options', { count: options.length })}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {options.map((opt) => {
          const active = selectedValue === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(opt.value)}
              className={cn(
                'flex h-11 cursor-pointer items-center justify-between gap-3 rounded-[12px] border bg-surface-raised px-3.5 text-left text-[14px] transition-colors duration-200 outline-none',
                active
                  ? 'border-primary-500 bg-primary-500/[0.06] font-semibold text-primary-700 shadow-[inset_0_0_0_1px_rgb(0_113_227)] dark:text-primary-400'
                  : 'border-surface-border text-ink-secondary hover:border-primary-400 hover:text-ink-primary',
              )}
            >
              <span className="truncate">{opt.value}</span>
              <span className={cn('shrink-0 text-[13px] font-semibold tabular-nums', active ? '' : 'text-ink-primary')}>
                {opt.hint ?? t('product.included')}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

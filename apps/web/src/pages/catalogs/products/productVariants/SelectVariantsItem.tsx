import React from 'react';
import { useTranslation } from 'react-i18next';
import { colorToHex } from '@/utils/colorSwatch';
import { cn } from '@/utils';

export default function SelectVariantsItem({
  item,
  index,
  selectedValue,
  setSelectedOptions,
  colorImageMap,
  disabledValues,
  disabledHint,
}: {
  item: any;
  index: number;
  selectedValue: string;
  setSelectedOptions: (value: any) => void;
  /** map màu (lowercase) → ảnh áo đã gán, để swatch giống áo thật */
  colorImageMap?: Record<string, string>;
  /** giá trị không có biến thể với các lựa chọn khác (vd xưởng không làm size này) → mờ, không bấm được */
  disabledValues?: string[];
  disabledHint?: string;
}) {
  const { t } = useTranslation();
  const handleSelect = (option: string) => {
    setSelectedOptions((prev: string[]) => {
      const newOptions = [...prev];
      newOptions[index] = option;
      return newOptions;
    });
  };

  const isColor = String(item.name).trim().toLowerCase() === 'color';
  const isSize = String(item.name).trim().toLowerCase() === 'size';
  const count = item.values.length;

  const tileCls = (active: boolean) =>
    cn(
      'flex cursor-pointer items-center rounded-[12px] border bg-surface-raised text-left transition-colors duration-200 outline-none',
      active
        ? 'border-primary-500 bg-primary-500/[0.06] font-semibold text-primary-700 shadow-[inset_0_0_0_1px_rgb(0_113_227)] dark:text-primary-400'
        : 'border-surface-border text-ink-secondary hover:border-primary-400 hover:text-ink-primary',
    );

  return (
    <div>
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <span className="text-[14px] font-semibold text-ink-primary">
          {isColor ? t('product.availableColors') : isSize ? t('product.size') : item.name}
        </span>
        <span className="text-[12px] text-ink-tertiary">
          {isColor
            ? `${t('product.colors', { count })}${selectedValue ? ` · ${selectedValue}` : ''}`
            : t('product.options', { count })}
        </span>
      </div>

      {isColor ? (
        <div className="grid max-h-[232px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
          {item.values.map((option: string, i: number) => {
            const active = selectedValue === option;
            const swatchImg = colorImageMap?.[String(option).toLowerCase()];
            return (
              <button
                key={i}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelect(option)}
                className={cn(tileCls(active), 'h-10 gap-2 px-2.5 text-[12.5px]')}
              >
                <span
                  className="relative h-5 w-5 shrink-0 overflow-hidden rounded-[6px] ring-1 ring-black/15 dark:ring-white/20"
                  style={swatchImg ? undefined : { backgroundColor: colorToHex(option) }}
                >
                  {swatchImg && <img src={swatchImg} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                </span>
                <span className="truncate">{option}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {item.values.map((option: string, i: number) => {
            const active = selectedValue === option;
            const disabled = !!disabledValues?.includes(option);
            return (
              <button
                key={i}
                type="button"
                aria-pressed={active}
                disabled={disabled}
                title={disabled ? disabledHint : undefined}
                onClick={() => handleSelect(option)}
                className={cn(
                  tileCls(active),
                  'h-11 justify-center px-3 text-[14px]',
                  disabled && 'cursor-not-allowed border-dashed opacity-40 hover:border-surface-border hover:text-ink-secondary',
                )}
              >
                <span className="truncate">{option}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

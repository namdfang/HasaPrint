import React from 'react';
import { useTranslation } from 'react-i18next';
import dayjs, { type Dayjs } from 'dayjs';
import { CalendarClock } from '@/components/icons';
import type { DateRange } from 'react-day-picker';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/utils';

const FMT = 'YYYY-MM-DD';

export interface PeriodPreset {
  label: string;
  value: () => [Dayjs, Dayjs];
}

const DEFAULT_PRESETS: PeriodPreset[] = [
  { label: 'period.today', value: () => [dayjs().startOf('day'), dayjs().endOf('day')] },
  {
    label: 'period.yesterday',
    value: () => [dayjs().subtract(1, 'day').startOf('day'), dayjs().subtract(1, 'day').endOf('day')],
  },
  { label: 'period.thisWeek', value: () => [dayjs().startOf('week'), dayjs().endOf('week')] },
  {
    label: 'period.lastWeek',
    value: () => [dayjs().subtract(1, 'week').startOf('week'), dayjs().subtract(1, 'week').endOf('week')],
  },
  { label: 'period.thisMonth', value: () => [dayjs().startOf('month'), dayjs().endOf('month')] },
  {
    label: 'period.lastMonth',
    value: () => [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')],
  },
  { label: 'period.thisYear', value: () => [dayjs().startOf('year'), dayjs().endOf('year')] },
  {
    label: 'period.lastYear',
    value: () => [dayjs().subtract(1, 'year').startOf('year'), dayjs().subtract(1, 'year').endOf('year')],
  },
];

interface PeriodRangeBarProps {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
  presets?: PeriodPreset[];
}

export function PeriodRangeBar({ from, to, onChange, presets = DEFAULT_PRESETS }: PeriodRangeBarProps) {
  const { t, i18n } = useTranslation();
  // label preset có thể là key i18n (preset mặc định) hoặc chữ thường (preset truyền vào)
  const presetText = (label?: string) => (label && i18n.exists(label) ? t(label) : label);
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<DateRange | undefined>(undefined);

  const activeLabel = presets.find((p) => {
    const [start, end] = p.value();
    return start.format(FMT) === from && end.format(FMT) === to;
  })?.label;

  React.useEffect(() => {
    if (open) {
      setDraft({
        from: from ? dayjs(from).toDate() : undefined,
        to: to ? dayjs(to).toDate() : undefined,
      });
    }
  }, [open, from, to]);

  const handlePreset = (preset: PeriodPreset) => {
    const [start, end] = preset.value();
    onChange(start.format(FMT), end.format(FMT));
  };

  const handleCustom = (range?: DateRange) => {
    setDraft(range);
    if (range?.from && range?.to) {
      onChange(dayjs(range.from).format(FMT), dayjs(range.to).format(FMT));
      setOpen(false);
    }
  };

  return (
    // Segmented control kiểu iOS: 1 hàng, cuộn ngang khi hẹp (không xếp dọc trên mobile); ô ngày tuỳ chọn là viên riêng.
    <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-black/[0.05] p-[3px] scrollbar-none dark:bg-white/[0.08] sm:w-fit">
        {presets.map((preset) => {
          const active = preset.label === activeLabel;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => handlePreset(preset)}
              className={cn(
                'shrink-0 cursor-pointer whitespace-nowrap rounded-full border-0 px-3.5 py-1.5 text-[13px] font-medium outline-none transition-all',
                'focus-visible:ring-[3px] focus-visible:ring-ring/50',
                active
                  ? 'bg-white text-ink-primary shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_1px_rgba(0,0,0,0.04)] dark:bg-[#636366]'
                  : 'bg-transparent text-ink-secondary hover:text-ink-primary',
              )}
            >
              {presetText(preset.label)}
            </button>
          );
        })}
      </div>

      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              'flex h-9 w-fit shrink-0 cursor-pointer items-center gap-2 rounded-full border-0 px-4 text-[13px] tabular-nums outline-none transition-colors',
              'focus-visible:ring-[3px] focus-visible:ring-ring/50',
              presetText(activeLabel)
                ? 'bg-surface-raised text-ink-secondary shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)] hover:text-ink-primary dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]'
                : 'bg-primary-600 text-white hover:bg-primary-500',
            )}
          >
            <CalendarClock className="h-4 w-4 shrink-0" />
            <span>
              {from} <span className="opacity-60">–</span> {to}
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" sideOffset={8} className="hasaprint-popover w-auto p-0">
          <Calendar
            mode="range"
            numberOfMonths={2}
            showOutsideDays={false}
            defaultMonth={from ? dayjs(from).toDate() : undefined}
            selected={draft}
            onSelect={handleCustom}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

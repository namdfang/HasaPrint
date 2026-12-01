import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import { ArrowRight, Calendar as CalendarIcon, Clock, X } from '@/components/icons';
import React from 'react';
import type { DateRange } from 'react-day-picker';
import { Button as ShadButton } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/utils';

type AntdSize = 'large' | 'middle' | 'small';
type DisabledDate = (current: Dayjs) => boolean;

const DEFAULT_DATE_FORMAT = 'YYYY-MM-DD';

function sizeClasses(size?: AntdSize) {
  if (size === 'small') return 'h-8 text-xs';
  if (size === 'large') return 'h-11';
  return 'h-10';
}

function pickFormat(format: string | string[] | undefined, fallback: string) {
  if (Array.isArray(format)) return format[0] || fallback;
  return format || fallback;
}

function toDate(d?: Dayjs | null): Date | undefined {
  return d ? d.toDate() : undefined;
}

function toMatcher(disabledDate?: DisabledDate) {
  return disabledDate ? (date: Date) => disabledDate(dayjs(date)) : undefined;
}

const pad = (n: number) => String(n).padStart(2, '0');

function numbers(count: number, step: number) {
  const out: number[] = [];
  for (let i = 0; i < count; i += step) out.push(i);
  return out;
}

/* ------------------------------------------------------------------ */
/* Trigger shell (antd-like fake input)                                */
/* ------------------------------------------------------------------ */

interface PickerShellProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: AntdSize;
  disabled?: boolean;
  suffix: React.ReactNode;
  showClear: boolean;
  onClear: () => void;
}

const PickerShell = React.forwardRef<HTMLDivElement, PickerShellProps>(
  ({ size, disabled, suffix, showClear, onClear, className, children, ...rest }, ref) => (
    <div
      ref={ref}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled || undefined}
      className={cn(
        'group relative inline-flex cursor-pointer select-none items-center gap-2 whitespace-nowrap rounded-lg border border-transparent bg-surface-raised shadow-field dark:shadow-field-dark px-3 text-sm outline-none transition-[color,box-shadow]',
        'hover:shadow-field-hover focus-visible:shadow-[inset_0_0_0_1.5px_hsl(var(--ring))] focus-visible:ring-4 focus-visible:ring-primary-500/15',
        sizeClasses(size),
        disabled && 'pointer-events-none cursor-not-allowed opacity-50',
        className,
      )}
      {...rest}
    >
      <span className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">{children}</span>
      <span className="relative flex h-4 w-4 shrink-0 items-center justify-center text-muted-foreground">
        {suffix}
        {showClear && !disabled && (
          <button
            type="button"
            aria-label="clear"
            className="absolute inset-0 hidden items-center justify-center rounded-full bg-background text-muted-foreground hover:text-foreground group-hover:flex"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </span>
    </div>
  ),
);
PickerShell.displayName = 'CompatPickerShell';

/* ------------------------------------------------------------------ */
/* Time columns (shared by TimePicker and DatePicker showTime)         */
/* ------------------------------------------------------------------ */

function TimeColumn({ children }: { children: React.ReactNode }) {
  return <div className="flex max-h-56 flex-col gap-0.5 overflow-y-auto p-1">{children}</div>;
}

function TimeCell({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-7 w-12 shrink-0 items-center justify-center rounded text-sm tabular-nums transition-colors',
        selected
          ? 'bg-primary text-primary-foreground'
          : 'text-foreground hover:bg-accent hover:text-accent-foreground',
      )}
    >
      {children}
    </button>
  );
}

interface TimeColumnsProps {
  value: Dayjs | null;
  onPick: (next: Dayjs) => void;
  use12Hours: boolean;
  showSeconds: boolean;
  hourStep?: number;
  minuteStep?: number;
  secondStep?: number;
}

function TimeColumns({
  value,
  onPick,
  use12Hours,
  showSeconds,
  hourStep = 1,
  minuteStep = 1,
  secondStep = 1,
}: TimeColumnsProps) {
  const base = value ?? dayjs().hour(0).minute(0).second(0).millisecond(0);
  const hour = base.hour();
  const isPM = hour >= 12;

  return (
    <div className="flex divide-x divide-surface-border">
      <TimeColumn>
        {numbers(use12Hours ? 12 : 24, hourStep).map((h) => (
          <TimeCell
            key={h}
            selected={use12Hours ? hour % 12 === h : hour === h}
            onClick={() => onPick(base.hour(use12Hours ? h + (isPM ? 12 : 0) : h))}
          >
            {pad(use12Hours && h === 0 ? 12 : h)}
          </TimeCell>
        ))}
      </TimeColumn>
      <TimeColumn>
        {numbers(60, minuteStep).map((m) => (
          <TimeCell key={m} selected={base.minute() === m} onClick={() => onPick(base.minute(m))}>
            {pad(m)}
          </TimeCell>
        ))}
      </TimeColumn>
      {showSeconds && (
        <TimeColumn>
          {numbers(60, secondStep).map((s) => (
            <TimeCell key={s} selected={base.second() === s} onClick={() => onPick(base.second(s))}>
              {pad(s)}
            </TimeCell>
          ))}
        </TimeColumn>
      )}
      {use12Hours && (
        <TimeColumn>
          {(['AM', 'PM'] as const).map((mer) => (
            <TimeCell
              key={mer}
              selected={(mer === 'PM') === isPM}
              onClick={() => onPick(base.hour((hour % 12) + (mer === 'PM' ? 12 : 0)))}
            >
              {mer}
            </TimeCell>
          ))}
        </TimeColumn>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* DatePicker                                                          */
/* ------------------------------------------------------------------ */

export interface DatePickerProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'placeholder'> {
  value?: Dayjs | null;
  defaultValue?: Dayjs | null;
  onChange?: (date: Dayjs | null, dateString: string) => void;
  format?: string | string[];
  showTime?: boolean | { format?: string; use12Hours?: boolean };
  disabledDate?: DisabledDate;
  allowClear?: boolean;
  placeholder?: string;
  /** Accepted for API compatibility; only the 'date' panel is rendered. */
  picker?: 'date' | 'week' | 'month' | 'quarter' | 'year';
  size?: AntdSize;
  disabled?: boolean;
  popupClassName?: string;
}

const DatePickerBase = React.forwardRef<HTMLDivElement, DatePickerProps>((props, ref) => {
  const {
    value,
    defaultValue,
    onChange,
    format,
    showTime,
    disabledDate,
    allowClear = true,
    placeholder = 'Select date',
    picker: _picker,
    size,
    disabled,
    popupClassName,
    className,
    ...rest
  } = props;

  const withTime = !!showTime;
  const fmt = pickFormat(format, withTime ? 'YYYY-MM-DD HH:mm' : DEFAULT_DATE_FORMAT);
  const timeOpts = typeof showTime === 'object' ? showTime : {};
  const timeFmt = timeOpts.format || 'HH:mm';

  const isControlled = value !== undefined;
  const [inner, setInner] = React.useState<Dayjs | null>(defaultValue ?? null);
  const current = (isControlled ? value : inner) ?? null;

  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<Dayjs | null>(null);

  const commit = (next: Dayjs | null) => {
    if (!isControlled) setInner(next);
    onChange?.(next, next ? next.format(fmt) : '');
  };

  const handleOpenChange = (next: boolean) => {
    if (disabled) return;
    if (next) setDraft(current);
    setOpen(next);
  };

  const handleSelect = (date: Date | undefined) => {
    if (!date) {
      // antd never de-selects on re-click; it just closes the panel.
      if (!withTime) setOpen(false);
      return;
    }
    if (withTime) {
      const base = draft ?? current ?? dayjs().hour(0).minute(0).second(0).millisecond(0);
      setDraft(dayjs(date).hour(base.hour()).minute(base.minute()).second(base.second()));
    } else {
      commit(dayjs(date));
      setOpen(false);
    }
  };

  const display = current ? current.format(fmt) : null;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <PickerShell
          ref={ref}
          size={size}
          disabled={disabled}
          className={className}
          suffix={<CalendarIcon className="h-4 w-4" />}
          showClear={allowClear && !!current}
          onClear={() => commit(null)}
          {...rest}
        >
          <span className={cn('truncate', display ? 'text-foreground' : 'text-muted-foreground')}>
            {display ?? placeholder}
          </span>
        </PickerShell>
      </PopoverTrigger>
      <PopoverContent className={cn('hasaprint-popover w-auto p-0', popupClassName)} align="start">
        <Calendar
          mode="single"
          selected={toDate(withTime ? draft : current)}
          onSelect={handleSelect}
          defaultMonth={toDate(current)}
          disabled={toMatcher(disabledDate)}
        />
        {withTime && (
          <>
            <div className="flex justify-center border-t border-surface-border">
              <TimeColumns
                value={draft}
                onPick={setDraft}
                use12Hours={!!timeOpts.use12Hours || /[aA]/.test(timeFmt)}
                showSeconds={timeFmt.includes('ss')}
              />
            </div>
            <div className="flex items-center justify-between border-t border-surface-border p-2">
              <ShadButton type="button" variant="ghost" size="sm" onClick={() => setDraft(dayjs())}>
                Now
              </ShadButton>
              <ShadButton
                type="button"
                size="sm"
                onClick={() => {
                  commit(draft ?? dayjs());
                  setOpen(false);
                }}
              >
                OK
              </ShadButton>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
});
DatePickerBase.displayName = 'CompatDatePicker';

/* ------------------------------------------------------------------ */
/* RangePicker                                                         */
/* ------------------------------------------------------------------ */

type RangeInput = [Dayjs | null | undefined, Dayjs | null | undefined] | null;
type RangeOutput = [Dayjs | null, Dayjs | null] | null;

export interface RangePickerPreset {
  label: React.ReactNode;
  value: [Dayjs, Dayjs] | (() => [Dayjs, Dayjs]);
}

export interface RangePickerProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'placeholder'> {
  value?: RangeInput;
  defaultValue?: RangeInput;
  onChange?: (dates: RangeOutput, dateStrings: [string, string]) => void;
  format?: string | string[];
  presets?: RangePickerPreset[];
  disabledDate?: DisabledDate;
  allowClear?: boolean;
  placeholder?: [string, string];
  separator?: React.ReactNode;
  size?: AntdSize;
  disabled?: boolean;
  popupClassName?: string;
}

function normalizeRange(v?: RangeInput): RangeOutput {
  if (!v) return null;
  const [a, b] = v;
  if (!a && !b) return null;
  return [a ?? null, b ?? null];
}

const RangePicker = React.forwardRef<HTMLDivElement, RangePickerProps>((props, ref) => {
  const {
    value,
    defaultValue,
    onChange,
    format,
    presets,
    disabledDate,
    allowClear = true,
    placeholder = ['Start date', 'End date'],
    separator,
    size,
    disabled,
    popupClassName,
    className,
    ...rest
  } = props;

  const fmt = pickFormat(format, DEFAULT_DATE_FORMAT);
  const isControlled = value !== undefined;
  const [inner, setInner] = React.useState<RangeOutput>(() => normalizeRange(defaultValue));
  const current = isControlled ? normalizeRange(value) : inner;

  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<DateRange | undefined>();

  const commit = (next: RangeOutput) => {
    if (!isControlled) setInner(next);
    onChange?.(next, [next?.[0] ? next[0].format(fmt) : '', next?.[1] ? next[1].format(fmt) : '']);
  };

  const handleOpenChange = (next: boolean) => {
    if (disabled) return;
    if (next) {
      setDraft(
        current?.[0] && current?.[1]
          ? { from: current[0].toDate(), to: current[1].toDate() }
          : undefined,
      );
    }
    setOpen(next);
  };

  const handleDayClick = (day: Date, modifiers: { disabled?: boolean }) => {
    if (modifiers.disabled) return;
    if (!draft?.from || draft.to) {
      setDraft({ from: day, to: undefined });
      return;
    }
    const [start, end] =
      day.getTime() < draft.from.getTime() ? [day, draft.from] : [draft.from, day];
    setDraft({ from: start, to: end });
    commit([dayjs(start), dayjs(end)]);
    setOpen(false);
  };

  const applyPreset = (preset: RangePickerPreset) => {
    const v = typeof preset.value === 'function' ? preset.value() : preset.value;
    commit([v[0], v[1]]);
    setOpen(false);
  };

  const startText = current?.[0] ? current[0].format(fmt) : null;
  const endText = current?.[1] ? current[1].format(fmt) : null;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <PickerShell
          ref={ref}
          size={size}
          disabled={disabled}
          className={className}
          suffix={<CalendarIcon className="h-4 w-4" />}
          showClear={allowClear && !!(startText || endText)}
          onClear={() => commit(null)}
          {...rest}
        >
          <span className={cn('truncate', startText ? 'text-foreground' : 'text-muted-foreground')}>
            {startText ?? placeholder[0]}
          </span>
          {separator ?? <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
          <span className={cn('truncate', endText ? 'text-foreground' : 'text-muted-foreground')}>
            {endText ?? placeholder[1]}
          </span>
        </PickerShell>
      </PopoverTrigger>
      <PopoverContent className={cn('hasaprint-popover w-auto p-0', popupClassName)} align="start">
        <div className="flex">
          {!!presets?.length && (
            <div className="flex max-h-80 flex-col gap-0.5 overflow-y-auto border-r border-surface-border p-2">
              {presets.map((preset, i) => (
                <button
                  key={i}
                  type="button"
                  className="whitespace-nowrap rounded px-2 py-1 text-left text-xs text-primary transition-colors hover:bg-accent"
                  onClick={() => applyPreset(preset)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
          <Calendar
            mode="range"
            numberOfMonths={2}
            showOutsideDays={false}
            selected={draft}
            onDayClick={handleDayClick}
            defaultMonth={toDate(current?.[0])}
            disabled={toMatcher(disabledDate)}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
});
RangePicker.displayName = 'CompatRangePicker';

/* ------------------------------------------------------------------ */
/* TimePicker                                                          */
/* ------------------------------------------------------------------ */

export interface TimePickerProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'placeholder'> {
  value?: Dayjs | null;
  defaultValue?: Dayjs | null;
  onChange?: (time: Dayjs | null, timeString: string) => void;
  format?: string;
  use12Hours?: boolean;
  allowClear?: boolean;
  placeholder?: string;
  size?: AntdSize;
  disabled?: boolean;
  popupClassName?: string;
  hourStep?: number;
  minuteStep?: number;
  secondStep?: number;
}

export const TimePicker = React.forwardRef<HTMLDivElement, TimePickerProps>((props, ref) => {
  const {
    value,
    defaultValue,
    onChange,
    format = 'HH:mm:ss',
    use12Hours,
    allowClear = true,
    placeholder = 'Select time',
    size,
    disabled,
    popupClassName,
    className,
    hourStep,
    minuteStep,
    secondStep,
    ...rest
  } = props;

  const is12 = !!use12Hours || /[aA]/.test(format);
  const isControlled = value !== undefined;
  const [inner, setInner] = React.useState<Dayjs | null>(defaultValue ?? null);
  const current = (isControlled ? value : inner) ?? null;

  const [open, setOpen] = React.useState(false);

  const commit = (next: Dayjs | null) => {
    if (!isControlled) setInner(next);
    onChange?.(next, next ? next.format(format) : '');
  };

  const display = current ? current.format(format) : null;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (!disabled) setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <PickerShell
          ref={ref}
          size={size}
          disabled={disabled}
          className={className}
          suffix={<Clock className="h-4 w-4" />}
          showClear={allowClear && !!current}
          onClear={() => commit(null)}
          {...rest}
        >
          <span className={cn('truncate', display ? 'text-foreground' : 'text-muted-foreground')}>
            {display ?? placeholder}
          </span>
        </PickerShell>
      </PopoverTrigger>
      <PopoverContent className={cn('hasaprint-popover w-auto p-0', popupClassName)} align="start">
        <div className="flex justify-center">
          <TimeColumns
            value={current}
            onPick={commit}
            use12Hours={is12}
            showSeconds={format.includes('ss')}
            hourStep={hourStep}
            minuteStep={minuteStep}
            secondStep={secondStep}
          />
        </div>
        <div className="flex items-center justify-between border-t border-surface-border p-2">
          <ShadButton type="button" variant="ghost" size="sm" onClick={() => commit(dayjs())}>
            Now
          </ShadButton>
          <ShadButton type="button" size="sm" onClick={() => setOpen(false)}>
            OK
          </ShadButton>
        </div>
      </PopoverContent>
    </Popover>
  );
});
TimePicker.displayName = 'CompatTimePicker';

/* ------------------------------------------------------------------ */
/* Exports                                                             */
/* ------------------------------------------------------------------ */

export const DatePicker = Object.assign(DatePickerBase, { RangePicker });

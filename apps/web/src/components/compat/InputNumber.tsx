import React from 'react';
import { ChevronDown, ChevronUp } from '@/components/icons';
import { cn } from '@/utils';

type AntdSize = 'large' | 'middle' | 'small';
type AntdStatus = '' | 'error' | 'warning';
type ValueType = number | string;

export interface InputNumberProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'size' | 'prefix' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max' | 'step'
  > {
  value?: ValueType | null;
  defaultValue?: ValueType | null;
  onChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
  controls?: boolean;
  formatter?: (value: ValueType | undefined) => string;
  parser?: (displayValue: string | undefined) => ValueType;
  size?: AntdSize;
  status?: AntdStatus;
  prefix?: React.ReactNode;
  addonBefore?: React.ReactNode;
  addonAfter?: React.ReactNode;
  onPressEnter?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onStep?: (value: number, info: { offset: number; type: 'up' | 'down' }) => void;
}

function sizeClasses(size?: AntdSize) {
  if (size === 'small') return 'h-8 px-2 text-sm';
  if (size === 'large') return 'h-11 px-3 text-base';
  return 'h-10 px-3 text-base md:text-sm';
}

function statusFrameClasses(status?: AntdStatus) {
  if (status === 'error') return 'border-destructive focus-within:ring-destructive';
  if (status === 'warning') return 'border-amber-500 focus-within:ring-amber-500/30';
  return '';
}

const ADDON_CLASS =
  'flex items-center border border-input bg-muted px-3 text-sm text-muted-foreground whitespace-nowrap';

function composeRefs<T>(...refs: Array<React.Ref<T> | undefined>) {
  return (node: T | null) => {
    refs.forEach((r) => {
      if (!r) return;
      if (typeof r === 'function') r(node);
      else (r as React.MutableRefObject<T | null>).current = node;
    });
  };
}

function decimalPlaces(n: number): number {
  const s = String(n);
  const idx = s.indexOf('.');
  return idx === -1 ? 0 : s.length - idx - 1;
}

export const InputNumber = React.forwardRef<HTMLInputElement, InputNumberProps>((props, ref) => {
  const {
    value,
    defaultValue,
    onChange,
    min,
    max,
    step = 1,
    precision,
    controls = true,
    formatter,
    parser,
    size,
    status,
    prefix,
    addonBefore,
    addonAfter,
    onPressEnter,
    onStep,
    onKeyDown,
    onBlur,
    onFocus,
    className,
    style,
    disabled,
    readOnly,
    ...rest
  } = props;

  const innerRef = React.useRef<HTMLInputElement>(null);
  const focusedRef = React.useRef(false);

  const clamp = React.useCallback(
    (n: number) => {
      let next = n;
      if (max != null && next > max) next = max;
      if (min != null && next < min) next = min;
      return next;
    },
    [min, max],
  );

  const format = React.useCallback(
    (v: ValueType | null | undefined): string => {
      if (v === undefined || v === null || v === '') return '';
      let out: ValueType = v;
      if (precision != null) {
        const n = Number(v);
        if (Number.isFinite(n)) out = n.toFixed(precision);
      }
      return formatter ? formatter(out) : String(out);
    },
    [precision, formatter],
  );

  const parse = React.useCallback(
    (raw: string): number | null => {
      const parsed = parser ? parser(raw) : raw;
      const s = String(parsed).trim();
      if (!s) return null;
      const n = Number(s);
      return Number.isFinite(n) ? n : Number.NaN;
    },
    [parser],
  );

  const [display, setDisplay] = React.useState<string>(() =>
    format(value !== undefined ? value : defaultValue),
  );

  React.useEffect(() => {
    if (value !== undefined && !focusedRef.current) setDisplay(format(value));
  }, [value, format]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDisplay(raw);
    if (!raw.trim()) {
      onChange?.(null);
      return;
    }
    const n = parse(raw);
    if (n !== null && Number.isFinite(n)) onChange?.(n);
  };

  const commit = () => {
    const n = parse(display);
    if (n === null) {
      setDisplay('');
      return;
    }
    if (Number.isNaN(n)) {
      // Invalid text: revert to last valid value (antd behavior).
      setDisplay(format(value !== undefined ? value : null));
      return;
    }
    let next = clamp(n);
    if (precision != null) next = Number(next.toFixed(precision));
    setDisplay(format(next));
    if (next !== n) onChange?.(next);
  };

  const doStep = (direction: 'up' | 'down') => {
    if (disabled || readOnly) return;
    const offset = direction === 'up' ? step : -step;
    const current = parse(display);
    const base = current !== null && Number.isFinite(current) ? current : 0;
    const prec =
      precision != null
        ? precision
        : Math.min(Math.max(decimalPlaces(step), decimalPlaces(base)), 15);
    let next = clamp(Number((base + offset).toFixed(prec)));
    if (precision != null) next = Number(next.toFixed(precision));
    setDisplay(format(next));
    onChange?.(next);
    onStep?.(next, { offset: step, type: direction });
    innerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      onPressEnter?.(e);
      commit();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      doStep('up');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      doStep('down');
    }
    onKeyDown?.(e);
  };

  const hasAddon = addonBefore != null || addonAfter != null;
  const showControls = controls !== false && !disabled && !readOnly;

  const addonRounding = cn(
    addonBefore != null && 'rounded-l-none border-l-0',
    addonAfter != null && 'rounded-r-none border-r-0',
  );

  const core = (
    <div
      className={cn(
        'group relative flex w-full items-center gap-2 rounded-lg border border-transparent bg-surface-raised shadow-field dark:shadow-field-dark outline-none transition-[color,box-shadow]',
        'hover:shadow-field-hover',
        'focus-within:shadow-[inset_0_0_0_1.5px_hsl(var(--ring))] focus-within:ring-4 focus-within:ring-primary-500/15',
        sizeClasses(size),
        statusFrameClasses(status),
        disabled && 'cursor-not-allowed opacity-50',
        hasAddon ? addonRounding : className,
      )}
      style={hasAddon ? undefined : style}
    >
      {prefix != null && (
        <span className="flex shrink-0 items-center text-muted-foreground">{prefix}</span>
      )}
      <input
        ref={composeRefs(ref, innerRef)}
        inputMode="decimal"
        autoComplete="off"
        className="h-full w-full min-w-0 flex-1 border-0 bg-transparent p-0 outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
        disabled={disabled}
        readOnly={readOnly}
        value={display}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onFocus={(e) => {
          focusedRef.current = true;
          onFocus?.(e);
        }}
        onBlur={(e) => {
          focusedRef.current = false;
          commit();
          onBlur?.(e);
        }}
        {...rest}
      />
      {showControls && (
        <span
          className={cn(
            'absolute inset-y-0 right-0 flex w-6 flex-col overflow-hidden border-l border-surface-border bg-surface-raised',
            'opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100',
            addonAfter != null ? 'rounded-r-none' : 'rounded-r-[calc(var(--radius)-1px)]',
          )}
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Increase Value"
            className="flex flex-1 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => doStep('up')}
          >
            <ChevronUp size={12} />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Decrease Value"
            className="flex flex-1 items-center justify-center border-t border-input text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => doStep('down')}
          >
            <ChevronDown size={12} />
          </button>
        </span>
      )}
    </div>
  );

  if (!hasAddon) return core;

  return (
    <span className={cn('flex w-full items-stretch', className)} style={style}>
      {addonBefore != null && (
        <span className={cn(ADDON_CLASS, 'rounded-l-md border-r-0')}>{addonBefore}</span>
      )}
      {core}
      {addonAfter != null && (
        <span className={cn(ADDON_CLASS, 'rounded-r-md border-l-0')}>{addonAfter}</span>
      )}
    </span>
  );
});
InputNumber.displayName = 'CompatInputNumber';

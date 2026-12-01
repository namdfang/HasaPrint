import React, { createContext, useContext, useRef, useState } from 'react';
import { RadioGroup as ShadRadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/utils';

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface RadioChangeEvent {
  target: {
    value: any;
    checked?: boolean;
  };
  stopPropagation: () => void;
  preventDefault: () => void;
  nativeEvent?: Event;
}

interface RadioContextValue {
  value: any;
  select: (value: any) => void;
  register: (value: any) => void;
  disabled?: boolean;
}

const RadioContext = createContext<RadioContextValue | null>(null);

export interface RadioProps {
  value?: any;
  checked?: boolean;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  onChange?: (e: RadioChangeEvent) => void;
}

function makeEvent(value: any): RadioChangeEvent {
  return {
    target: { value, checked: true },
    stopPropagation: () => undefined,
    preventDefault: () => undefined,
  };
}

function RadioInner({ value, checked, disabled, className, style, children, onChange }: RadioProps) {
  const ctx = useContext(RadioContext);
  ctx?.register(value);
  const isDisabled = disabled || ctx?.disabled;

  const handleSelect = () => {
    if (isDisabled) return;
    ctx?.select(value);
    onChange?.(makeEvent(value));
  };

  const item = ctx ? (
    <RadioGroupItem value={String(value)} disabled={isDisabled} />
  ) : (
    // standalone (hiếm dùng): Radix Item cần Root bao ngoài
    <ShadRadioGroup value={checked ? String(value) : undefined} className="grid-cols-1 gap-0">
      <RadioGroupItem value={String(value)} disabled={isDisabled} />
    </ShadRadioGroup>
  );

  return (
    <label
      className={cn(
        'inline-flex items-center gap-2 text-sm text-ink-secondary',
        isDisabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
        className,
      )}
      style={style}
      onClick={handleSelect}
    >
      {item}
      {children !== undefined && children !== null && <span className="select-none">{children}</span>}
    </label>
  );
}

export interface RadioButtonProps {
  value?: any;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

function RadioButton({ value, disabled, className, style, children }: RadioButtonProps) {
  const ctx = useContext(RadioContext);
  ctx?.register(value);
  const isDisabled = disabled || ctx?.disabled;
  const active = !!ctx && String(ctx.value) === String(value);

  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={() => {
        if (!isDisabled) ctx?.select(value);
      }}
      className={cn(
        'inline-flex h-9 items-center justify-center border border-surface-border bg-surface-raised px-4 text-sm text-ink-secondary transition-colors',
        '-ml-px first:ml-0 first:rounded-l-md last:rounded-r-md',
        !isDisabled && 'cursor-pointer hover:text-primary-600',
        active && 'relative z-10 border-primary-500 text-primary-600 dark:text-primary-400',
        isDisabled && 'cursor-not-allowed opacity-60',
        className,
      )}
      style={style}
    >
      {children}
    </button>
  );
}

export interface RadioGroupProps {
  value?: any;
  defaultValue?: any;
  onChange?: (e: RadioChangeEvent) => void;
  options?: (string | number | { label: React.ReactNode; value: any; disabled?: boolean })[];
  optionType?: 'default' | 'button';
  buttonStyle?: 'outline' | 'solid';
  disabled?: boolean;
  name?: string;
  size?: 'large' | 'middle' | 'small';
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

function RadioGroupCompat({
  value,
  defaultValue,
  onChange,
  options,
  optionType = 'default',
  buttonStyle: _buttonStyle,
  disabled,
  name,
  size: _size,
  className,
  style,
  children,
}: RadioGroupProps) {
  const [innerValue, setInnerValue] = useState<any>(defaultValue);
  const current = value !== undefined ? value : innerValue;
  // map String(value) -> giá trị gốc (number/enum...) để trả đúng kiểu qua onChange
  const registry = useRef(new Map<string, any>());
  // chống fire onChange 2 lần (label onClick + Radix onValueChange trong cùng 1 click)
  const lastSelected = useRef<any>(current);
  lastSelected.current = current;

  const select = (v: any) => {
    if (String(lastSelected.current) === String(v)) return;
    lastSelected.current = v;
    if (value === undefined) setInnerValue(v);
    onChange?.(makeEvent(v));
  };
  const register = (v: any) => {
    registry.current.set(String(v), v);
  };

  const content = options
    ? options.map((opt) => {
        const o = typeof opt === 'object' ? opt : { label: String(opt), value: opt };
        return optionType === 'button' ? (
          <RadioButton key={String(o.value)} value={o.value} disabled={o.disabled}>
            {o.label}
          </RadioButton>
        ) : (
          <RadioInner key={String(o.value)} value={o.value} disabled={o.disabled}>
            {o.label}
          </RadioInner>
        );
      })
    : children;

  return (
    <ShadRadioGroup
      name={name}
      value={current !== undefined && current !== null ? String(current) : ''}
      onValueChange={(v) => select(registry.current.has(v) ? registry.current.get(v) : v)}
      disabled={disabled}
      className={cn('flex flex-wrap items-center gap-x-4 gap-y-2', className)}
      style={style}
    >
      <RadioContext.Provider value={{ value: current, select, register, disabled }}>
        {content}
      </RadioContext.Provider>
    </ShadRadioGroup>
  );
}

type CompoundRadio = typeof RadioInner & {
  Group: typeof RadioGroupCompat;
  Button: typeof RadioButton;
};

export const Radio = Object.assign(RadioInner, {
  Group: RadioGroupCompat,
  Button: RadioButton,
}) as CompoundRadio;

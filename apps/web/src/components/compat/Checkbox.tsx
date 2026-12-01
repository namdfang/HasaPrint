import React, { createContext, useContext, useState } from 'react';
import { Checkbox as ShadCheckbox } from '@/components/ui/checkbox';
import { cn } from '@/utils';

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface CheckboxChangeEvent {
  target: {
    checked: boolean;
    value?: any;
  };
  stopPropagation: () => void;
  preventDefault: () => void;
  nativeEvent?: Event;
}

export interface CheckboxProps {
  checked?: boolean;
  defaultChecked?: boolean;
  disabled?: boolean;
  indeterminate?: boolean;
  onChange?: (e: CheckboxChangeEvent) => void;
  /** dùng khi nằm trong Checkbox.Group */
  value?: any;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  id?: string;
}

interface GroupContextValue {
  value: any[];
  toggle: (value: any, checked: boolean) => void;
  disabled?: boolean;
}

const GroupContext = createContext<GroupContextValue | null>(null);

function makeEvent(checked: boolean, value?: any): CheckboxChangeEvent {
  return {
    target: { checked, value },
    stopPropagation: () => undefined,
    preventDefault: () => undefined,
  };
}

function CheckboxInner({
  checked,
  defaultChecked,
  disabled,
  indeterminate,
  onChange,
  value,
  className,
  style,
  children,
  id,
}: CheckboxProps) {
  const group = useContext(GroupContext);

  const isChecked = group ? group.value.includes(value) : checked;
  const isDisabled = disabled || group?.disabled;

  const handleChange = (next: boolean | 'indeterminate') => {
    const nextChecked = next === true;
    if (group) group.toggle(value, nextChecked);
    onChange?.(makeEvent(nextChecked, value));
  };

  return (
    <label
      className={cn(
        'inline-flex items-center gap-2',
        isDisabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
        className,
      )}
      style={style}
    >
      <ShadCheckbox
        id={id}
        checked={indeterminate ? 'indeterminate' : isChecked}
        defaultChecked={group ? undefined : defaultChecked}
        disabled={isDisabled}
        onCheckedChange={handleChange}
      />
      {children !== undefined && children !== null && (
        <span className="select-none text-sm text-ink-secondary">{children}</span>
      )}
    </label>
  );
}

export interface CheckboxGroupProps {
  value?: any[];
  defaultValue?: any[];
  onChange?: (checkedValues: any[]) => void;
  options?: (string | number | { label: React.ReactNode; value: any; disabled?: boolean })[];
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

function CheckboxGroup({
  value,
  defaultValue,
  onChange,
  options,
  disabled,
  className,
  style,
  children,
}: CheckboxGroupProps) {
  const [innerValue, setInnerValue] = useState<any[]>(defaultValue ?? []);
  const current = value !== undefined ? value : innerValue;

  const toggle = (v: any, checked: boolean) => {
    const next = checked ? [...current.filter((x) => x !== v), v] : current.filter((x) => x !== v);
    if (value === undefined) setInnerValue(next);
    onChange?.(next);
  };

  const content = options
    ? options.map((opt) => {
        const o = typeof opt === 'object' ? opt : { label: String(opt), value: opt };
        return (
          <CheckboxInner key={String(o.value)} value={o.value} disabled={o.disabled}>
            {o.label}
          </CheckboxInner>
        );
      })
    : children;

  return (
    <div className={cn('flex flex-wrap items-center gap-3', className)} style={style}>
      <GroupContext.Provider value={{ value: current, toggle, disabled }}>
        {content}
      </GroupContext.Provider>
    </div>
  );
}

type CompoundCheckbox = typeof CheckboxInner & { Group: typeof CheckboxGroup };

export const Checkbox = Object.assign(CheckboxInner, { Group: CheckboxGroup }) as CompoundCheckbox;

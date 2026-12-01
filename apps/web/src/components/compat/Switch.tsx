import { Loader2 } from '@/components/icons';
import React from 'react';
import { Switch as ShadSwitch } from '@/components/ui/switch';
import { cn } from '@/utils';

export interface SwitchProps {
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean, event?: React.SyntheticEvent) => void;
  onClick?: (checked: boolean, event?: React.SyntheticEvent) => void;
  disabled?: boolean;
  loading?: boolean;
  size?: 'default' | 'small';
  checkedChildren?: React.ReactNode;
  unCheckedChildren?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  id?: string;
}

export const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  (
    {
      checked,
      defaultChecked,
      onChange,
      onClick,
      disabled,
      loading,
      size,
      checkedChildren,
      unCheckedChildren,
      className,
      style,
      id,
    },
    ref,
  ) => {
    const small = size === 'small';
    const hasLabels = checkedChildren !== undefined || unCheckedChildren !== undefined;

    const control = (
      <ShadSwitch
        ref={ref}
        id={id}
        checked={checked}
        defaultChecked={defaultChecked}
        disabled={disabled || loading}
        onCheckedChange={(next) => {
          onChange?.(next);
          onClick?.(next);
        }}
        className={cn(
          small && 'h-4 w-7 [&>span]:h-3 [&>span]:w-3 [&>span]:data-[state=checked]:translate-x-3',
          hasLabels && !small && 'w-auto min-w-[44px]',
          className,
        )}
        style={style}
      />
    );

    if (!hasLabels && !loading) return control;

    return (
      <span className={cn('relative inline-flex items-center', className)} style={style}>
        <ShadSwitch
          ref={ref}
          id={id}
          checked={checked}
          defaultChecked={defaultChecked}
          disabled={disabled || loading}
          onCheckedChange={(next) => {
            onChange?.(next);
            onClick?.(next);
          }}
          className={cn(
            'group',
            small && 'h-4 w-7 [&>span]:h-3 [&>span]:w-3 [&>span]:data-[state=checked]:translate-x-3',
          )}
        />
        {hasLabels && (
          <>
            <span
              className={cn(
                'pointer-events-none absolute left-1.5 text-[10px] font-medium leading-none text-white',
                checked === false && 'hidden',
              )}
            >
              {checkedChildren}
            </span>
            <span
              className={cn(
                'pointer-events-none absolute right-1.5 text-[10px] font-medium leading-none text-ink-tertiary',
                checked !== false && 'hidden',
              )}
            >
              {unCheckedChildren}
            </span>
          </>
        )}
        {loading && (
          <Loader2
            size={small ? 10 : 12}
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 animate-spin text-ink-tertiary"
          />
        )}
      </span>
    );
  },
);
Switch.displayName = 'CompatSwitch';

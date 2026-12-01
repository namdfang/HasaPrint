import { CircleAlert } from '@/components/icons';
import React, { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from './Button';
import { cn } from '@/utils';

type Placement =
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'topLeft'
  | 'topRight'
  | 'bottomLeft'
  | 'bottomRight'
  | 'leftTop'
  | 'leftBottom'
  | 'rightTop'
  | 'rightBottom';

export interface PopconfirmProps {
  title?: React.ReactNode;
  description?: React.ReactNode;
  onConfirm?: (e?: React.MouseEvent<HTMLElement>) => void;
  onCancel?: (e?: React.MouseEvent<HTMLElement>) => void;
  okText?: React.ReactNode;
  cancelText?: React.ReactNode;
  okType?: 'primary' | 'danger' | 'default';
  okButtonProps?: { disabled?: boolean; loading?: boolean; danger?: boolean };
  cancelButtonProps?: { disabled?: boolean };
  icon?: React.ReactNode;
  disabled?: boolean;
  onPopupClick?: (e: React.MouseEvent<HTMLElement>) => void;
  placement?: Placement;
  className?: string;
  children?: React.ReactNode;
}

function mapPlacement(placement: Placement = 'top'): {
  side: 'top' | 'bottom' | 'left' | 'right';
  align: 'start' | 'center' | 'end';
} {
  const side = (placement.match(/^(top|bottom|left|right)/)?.[1] || 'top') as
    | 'top'
    | 'bottom'
    | 'left'
    | 'right';
  let align: 'start' | 'center' | 'end' = 'center';
  if (/Left$|Top$/.test(placement)) align = 'start';
  if (/Right$|Bottom$/.test(placement)) align = 'end';
  return { side, align };
}

export function Popconfirm({
  title,
  description,
  onConfirm,
  onCancel,
  okText = 'OK',
  cancelText = 'Cancel',
  okType = 'primary',
  okButtonProps,
  cancelButtonProps,
  icon,
  disabled,
  onPopupClick,
  placement = 'top',
  className,
  children,
}: PopconfirmProps) {
  const [open, setOpen] = useState(false);
  const { side, align } = mapPlacement(placement);

  const trigger = React.isValidElement(children) ? (
    children
  ) : (
    <span className="inline-flex">{children}</span>
  );

  if (disabled) return <>{trigger}</>;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        side={side}
        align={align}
        className={cn('hasaprint-popover w-auto min-w-[220px] max-w-[300px] p-3', className)}
        onClick={(e) => {
          e.stopPropagation();
          onPopupClick?.(e);
        }}
      >
        <div className="flex gap-2">
          <span className="mt-0.5 shrink-0 text-amber-500">
            {icon ?? <CircleAlert size={15} />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-ink-primary">{title}</div>
            {description && <div className="mt-1 text-xs text-ink-secondary">{description}</div>}
          </div>
        </div>
        <div className="mt-3 flex justify-end gap-2">
          <Button
            size="small"
            disabled={cancelButtonProps?.disabled}
            onClick={(e) => {
              setOpen(false);
              onCancel?.(e);
            }}
          >
            {cancelText}
          </Button>
          <Button
            size="small"
            type="primary"
            danger={okType === 'danger' || okButtonProps?.danger}
            loading={okButtonProps?.loading}
            disabled={okButtonProps?.disabled}
            onClick={(e) => {
              setOpen(false);
              onConfirm?.(e);
            }}
          >
            {okText}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

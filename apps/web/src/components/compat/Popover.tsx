import React, { useRef, useState } from 'react';
import {
  Popover as ShadPopover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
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

type Trigger = 'click' | 'hover' | 'focus';

export interface PopoverProps {
  content?: React.ReactNode;
  title?: React.ReactNode;
  trigger?: Trigger | Trigger[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  placement?: Placement;
  overlayClassName?: string;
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

export function Popover({
  content,
  title,
  trigger = 'hover',
  open,
  onOpenChange,
  placement = 'top',
  overlayClassName,
  className,
  children,
}: PopoverProps) {
  const [innerOpen, setInnerOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>();
  const isOpen = open !== undefined ? open : innerOpen;
  const triggers = Array.isArray(trigger) ? trigger : [trigger];
  const isHover = triggers.includes('hover');
  const { side, align } = mapPlacement(placement);

  const setOpen = (next: boolean) => {
    if (open === undefined) setInnerOpen(next);
    onOpenChange?.(next);
  };

  const hoverProps = isHover
    ? {
        onMouseEnter: () => {
          if (closeTimer.current) clearTimeout(closeTimer.current);
          setOpen(true);
        },
        onMouseLeave: () => {
          if (closeTimer.current) clearTimeout(closeTimer.current);
          closeTimer.current = setTimeout(() => setOpen(false), 150);
        },
      }
    : {};

  const child = React.isValidElement(children) ? (
    children
  ) : (
    <span className="inline-flex">{children}</span>
  );

  return (
    <ShadPopover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger asChild {...hoverProps}>
        {child}
      </PopoverTrigger>
      <PopoverContent
        side={side}
        align={align}
        className={cn('hasaprint-popover w-auto max-w-[90vw] p-0', overlayClassName, className)}
        onOpenAutoFocus={(e) => e.preventDefault()}
        {...hoverProps}
      >
        {title && (
          <div className="border-b border-surface-border px-4 py-2.5 text-sm font-semibold text-ink-primary">
            {title}
          </div>
        )}
        <div className="p-3">{content}</div>
      </PopoverContent>
    </ShadPopover>
  );
}

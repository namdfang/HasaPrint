import React from 'react';
import {
  Tooltip as ShadTooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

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

export interface TooltipProps {
  title?: React.ReactNode;
  placement?: Placement;
  children: React.ReactNode;
  className?: string;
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

export function Tooltip({ title, placement, children, className }: TooltipProps) {
  if (title === undefined || title === null || title === '') return <>{children}</>;
  const { side, align } = mapPlacement(placement);

  const trigger = React.isValidElement(children) ? (
    children
  ) : (
    <span className="inline-flex">{children}</span>
  );

  return (
    <ShadTooltip delayDuration={200}>
      <TooltipTrigger asChild>{trigger}</TooltipTrigger>
      <TooltipContent side={side} align={align} className={className}>
        {title}
      </TooltipContent>
    </ShadTooltip>
  );
}

import React from 'react';
import { cn } from '@/utils';

export interface TimelineItemProps {
  children?: React.ReactNode;
  color?: string;
  dot?: React.ReactNode;
  label?: React.ReactNode;
  className?: string;
}

const DOT_COLORS: Record<string, string> = {
  blue: 'border-sky-500',
  green: 'border-emerald-500',
  red: 'border-rose-500',
  gray: 'border-ink-tertiary',
  grey: 'border-ink-tertiary',
};

export interface TimelineProps extends Omit<React.HTMLAttributes<HTMLUListElement>, 'children'> {
  items?: TimelineItemProps[];
  pending?: React.ReactNode;
  reverse?: boolean;
  children?: React.ReactNode;
}

function TimelineNode({ item, isLast }: { item: TimelineItemProps; isLast: boolean }) {
  const preset = item.color ? DOT_COLORS[item.color] : DOT_COLORS.blue;
  const customColor = item.color && !DOT_COLORS[item.color] ? item.color : undefined;

  return (
    <li className={cn('relative pl-6', !isLast && 'pb-5', item.className)}>
      {!isLast && <span aria-hidden className="absolute left-[4.5px] top-4 bottom-0 w-px bg-surface-border" />}
      <span className="absolute left-0 top-1 flex w-2.5 h-2.5 items-center justify-center">
        {item.dot || (
          <span
            className={cn('w-2.5 h-2.5 rounded-full border-2 bg-surface-raised', preset)}
            style={customColor ? { borderColor: customColor } : undefined}
          />
        )}
      </span>
      {item.label != null && <div className="text-xs text-ink-tertiary mb-0.5">{item.label}</div>}
      <div className="text-sm text-ink-primary leading-relaxed [&_p]:m-0">{item.children}</div>
    </li>
  );
}

function TimelineItem({ children, color, dot, label, className }: TimelineItemProps) {
  return <TimelineNode item={{ children, color, dot, label, className }} isLast={false} />;
}

function TimelineBase({ items, pending, reverse, className, children, ...rest }: TimelineProps) {
  let list = items ? [...items] : undefined;
  if (list && pending) list.push({ children: pending, color: 'blue' });
  if (list && reverse) list = list.reverse();

  return (
    <ul className={cn('list-none m-0 p-0', className)} {...rest}>
      {list
        ? list.map((item, index) => <TimelineNode key={index} item={item} isLast={index === list!.length - 1} />)
        : children}
    </ul>
  );
}

export const Timeline = Object.assign(TimelineBase, { Item: TimelineItem });

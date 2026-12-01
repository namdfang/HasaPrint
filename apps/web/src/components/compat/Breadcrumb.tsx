import React from 'react';
import { cn } from '@/utils';

export interface BreadcrumbItemType {
  title?: React.ReactNode;
  path?: string;
  href?: string;
  [key: string]: unknown;
}

export interface BreadcrumbProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  items?: BreadcrumbItemType[];
  separator?: React.ReactNode;
  itemRender?: (route: BreadcrumbItemType, params: unknown, routes: BreadcrumbItemType[], paths?: string[]) => React.ReactNode;
  params?: unknown;
}

export function Breadcrumb({ items = [], separator = '/', itemRender, params, className, ...rest }: BreadcrumbProps) {
  const renderItem = (item: BreadcrumbItemType, index: number) => {
    if (itemRender) return itemRender(item, params, items);
    const isLast = index === items.length - 1;
    const href = item.href ?? item.path;
    if (href && !isLast) {
      return (
        <a href={href} className="text-ink-tertiary hover:text-primary-500 transition-colors">
          {item.title}
        </a>
      );
    }
    return <span className={isLast ? 'text-ink-primary font-medium' : 'text-ink-tertiary'}>{item.title}</span>;
  };

  return (
    <nav aria-label="Breadcrumb" className={cn('text-sm', className)} {...rest}>
      <ol className="flex flex-wrap items-center gap-1.5 list-none m-0 p-0">
        {items.map((item, index) => (
          <li key={index} className="inline-flex items-center gap-1.5">
            {index > 0 && (
              <span aria-hidden className="text-ink-tertiary/60 select-none">
                {separator}
              </span>
            )}
            {renderItem(item, index)}
          </li>
        ))}
      </ol>
    </nav>
  );
}

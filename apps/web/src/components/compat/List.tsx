import i18n from '@/i18n';
import { Loader2 } from '@/components/icons';
import React from 'react';
import { cn } from '@/utils';

export interface ListItemMetaProps {
  avatar?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
}

function ListItemMeta({ avatar, title, description, className }: ListItemMetaProps) {
  return (
    <div className={cn('flex flex-1 items-start gap-3 min-w-0', className)}>
      {avatar && <div className="shrink-0">{avatar}</div>}
      <div className="min-w-0 flex-1">
        {title != null && <div className="text-sm font-medium text-ink-primary">{title}</div>}
        {description != null && <div className="text-sm text-ink-tertiary mt-0.5">{description}</div>}
      </div>
    </div>
  );
}

export interface ListItemProps extends React.LiHTMLAttributes<HTMLLIElement> {
  actions?: React.ReactNode[];
  extra?: React.ReactNode;
}

function ListItemBase({ actions, extra, className, children, ...rest }: ListItemProps) {
  return (
    <li className={cn('flex items-center gap-4 py-3 px-1', className)} {...rest}>
      {children}
      {extra}
      {actions && actions.length > 0 && (
        <ul className="flex items-center gap-3 list-none m-0 p-0 shrink-0 text-ink-tertiary">
          {actions.map((action, i) => (
            <li key={i}>{action}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

const ListItem = Object.assign(ListItemBase, { Meta: ListItemMeta });

export interface ListProps<T> extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  dataSource?: T[];
  renderItem?: (item: T, index: number) => React.ReactNode;
  loading?: boolean | { spinning?: boolean };
  itemLayout?: 'horizontal' | 'vertical';
  bordered?: boolean;
  split?: boolean;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  locale?: { emptyText?: React.ReactNode };
  rowKey?: string | ((item: T) => React.Key);
  children?: React.ReactNode;
}

function ListBase<T>({
  dataSource,
  renderItem,
  loading,
  itemLayout: _itemLayout,
  bordered,
  split = true,
  header,
  footer,
  locale,
  rowKey,
  className,
  children,
  ...rest
}: ListProps<T>) {
  const isLoading = typeof loading === 'object' ? !!loading.spinning : !!loading;
  const data = dataSource || [];

  const getKey = (item: T, index: number): React.Key => {
    if (typeof rowKey === 'function') return rowKey(item);
    if (typeof rowKey === 'string') return (item as Record<string, React.Key>)[rowKey] ?? index;
    return index;
  };

  return (
    <div className={cn('relative', bordered && 'rounded-lg border border-surface-border', className)} {...rest}>
      {isLoading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-surface-raised/60 rounded-lg min-h-[80px]">
          <Loader2 size={22} className="animate-spin text-primary-500" />
        </div>
      )}
      {header && <div className="py-3 px-1 border-b border-surface-border">{header}</div>}
      <ul className={cn('list-none m-0 p-0', split && 'divide-y divide-surface-border')}>
        {data.length > 0 && renderItem
          ? data.map((item, index) => <React.Fragment key={getKey(item, index)}>{renderItem(item, index)}</React.Fragment>)
          : children}
      </ul>
      {data.length === 0 && !children && !isLoading && (
        <div className="py-8 text-center text-sm text-ink-tertiary">{locale?.emptyText ?? i18n.t('common.noData')}</div>
      )}
      {footer && <div className="py-3 px-1 border-t border-surface-border">{footer}</div>}
    </div>
  );
}

export const List = Object.assign(ListBase, { Item: ListItem });

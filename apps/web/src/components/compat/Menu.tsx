import { ChevronDown } from '@/components/icons';
import React from 'react';
import { cn } from '@/utils';

interface MenuItemDef {
  key: string;
  label?: React.ReactNode;
  children?: MenuItemDef[];
  disabled?: boolean;
  type?: 'divider' | 'group';
  [prop: string]: unknown;
}

interface MenuClickInfo {
  key: string;
  keyPath: string[];
  domEvent: React.MouseEvent;
}

interface MenuCompatProps {
  items?: MenuItemDef[];
  mode?: 'horizontal' | 'vertical' | 'inline';
  selectedKeys?: string[];
  defaultSelectedKeys?: string[];
  onClick?: (info: MenuClickInfo) => void;
  selectable?: boolean;
  triggerSubMenuAction?: 'hover' | 'click';
  expandIcon?: React.ReactNode | null;
  className?: string;
  style?: React.CSSProperties;
}

export function Menu({
  items = [],
  mode = 'vertical',
  selectedKeys,
  defaultSelectedKeys,
  onClick,
  selectable: _selectable,
  triggerSubMenuAction: _trigger,
  expandIcon,
  className,
  style,
}: MenuCompatProps) {
  const selected = new Set(selectedKeys ?? defaultSelectedKeys ?? []);
  const horizontal = mode === 'horizontal';

  const fireClick = (key: string, keyPath: string[], e: React.MouseEvent) => {
    onClick?.({ key, keyPath, domEvent: e });
  };

  const renderLeaf = (item: MenuItemDef, keyPath: string[], nested?: boolean) => (
    <button
      key={item.key}
      type="button"
      disabled={item.disabled}
      onClick={(e) => fireClick(item.key, [item.key, ...keyPath], e)}
      className={cn(
        'bg-transparent border-0 cursor-pointer text-sm whitespace-nowrap transition-colors text-left disabled:opacity-50 disabled:cursor-not-allowed',
        nested
          ? 'block w-full px-3 py-2 rounded-md hover:bg-surface-subtle'
          : horizontal
            ? 'relative px-3 py-3 border-0 border-b-2 border-solid'
            : 'block w-full px-3 py-2 rounded-md hover:bg-surface-subtle',
        selected.has(item.key)
          ? horizontal && !nested
            ? 'text-primary-600 dark:text-primary-400 font-medium border-primary-500'
            : 'text-primary-600 dark:text-primary-400 font-medium bg-primary-50 dark:bg-primary-500/10'
          : cn('text-ink-secondary hover:text-ink-primary', horizontal && !nested && 'border-transparent'),
      )}
    >
      {item.label}
    </button>
  );

  const renderItem = (item: MenuItemDef): React.ReactNode => {
    if (item.type === 'divider') {
      return <li key={item.key} className="my-1 border-0 border-t border-solid border-surface-border" role="separator" />;
    }

    if (!item.children?.length) {
      return <li key={item.key}>{renderLeaf(item, [])}</li>;
    }

    if (horizontal) {
      return (
        <li key={item.key} className="relative group">
          <span className="inline-flex items-center">
            {renderLeaf(item, [])}
            {expandIcon !== null && (expandIcon ?? <ChevronDown size={13} className="text-ink-tertiary -ml-1.5 mr-1" />)}
          </span>
          <div className="absolute left-0 top-full z-30 hidden group-hover:block min-w-[160px] pt-1">
            <ul className="list-none m-0 p-1.5 rounded-lg border border-surface-border bg-surface-raised shadow-card">
              {item.children.map((child) => (
                <li key={child.key}>{renderLeaf(child, [item.key], true)}</li>
              ))}
            </ul>
          </div>
        </li>
      );
    }

    return (
      <li key={item.key}>
        <div className="px-3 py-2 text-xs font-medium uppercase tracking-wide text-ink-tertiary flex items-center gap-1">
          {item.label}
          {expandIcon !== null && (expandIcon ?? <ChevronDown size={12} />)}
        </div>
        <ul className="list-none m-0 p-0 pl-3">
          {item.children.map((child) => (
            <li key={child.key}>{renderLeaf(child, [item.key], true)}</li>
          ))}
        </ul>
      </li>
    );
  };

  return (
    <ul
      role="menu"
      className={cn(
        'list-none m-0 p-0',
        horizontal
          ? 'flex items-center gap-1 overflow-x-auto border-0 border-b border-solid border-surface-border'
          : 'flex flex-col gap-0.5 py-1',
        className,
      )}
      style={style}
    >
      {items.map(renderItem)}
    </ul>
  );
}

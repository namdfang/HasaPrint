import React, { useRef, useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/utils';

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface MenuInfo {
  key: string;
  keyPath: string[];
  domEvent: Event | React.SyntheticEvent;
}

export interface MenuItemType {
  key?: React.Key | null;
  label?: React.ReactNode;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  title?: string;
  type?: 'item' | 'divider' | 'group';
  className?: string;
  onClick?: (info: MenuInfo) => void;
  children?: ItemType[];
}

export type ItemType = MenuItemType | null;

export interface MenuProps {
  items?: ItemType[];
  onClick?: (info: MenuInfo) => void;
  selectable?: boolean;
  selectedKeys?: string[];
  className?: string;
  style?: React.CSSProperties;
}

type Placement = 'top' | 'topLeft' | 'topRight' | 'bottom' | 'bottomLeft' | 'bottomRight';
type Trigger = 'click' | 'hover' | 'contextMenu';

export interface DropdownProps {
  menu?: MenuProps;
  trigger?: Trigger[] | Trigger;
  placement?: Placement;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  dropdownRender?: (menu: React.ReactNode) => React.ReactNode;
  arrow?: boolean | { pointAtCenter?: boolean };
  overlayClassName?: string;
  className?: string;
  children?: React.ReactNode;
}

function mapPlacement(placement: Placement = 'bottomLeft'): {
  side: 'top' | 'bottom';
  align: 'start' | 'center' | 'end';
} {
  const side = placement.startsWith('top') ? 'top' : 'bottom';
  const align = placement.endsWith('Left') ? 'start' : placement.endsWith('Right') ? 'end' : 'center';
  return { side, align };
}

function renderItems(
  items: ItemType[] | undefined,
  menuOnClick: MenuProps['onClick'],
  parentKeys: string[] = [],
): React.ReactNode {
  return (items ?? []).map((item, index) => {
    if (!item) return null;
    if (item.type === 'divider') return <DropdownMenuSeparator key={`divider-${index}`} />;

    const key = String(item.key ?? index);

    if (item.type === 'group') {
      return (
        <React.Fragment key={key}>
          <DropdownMenuLabel className="text-xs font-semibold uppercase tracking-wide text-ink-tertiary">
            {item.label}
          </DropdownMenuLabel>
          {renderItems(item.children, menuOnClick, parentKeys)}
        </React.Fragment>
      );
    }

    if (item.children && item.children.length > 0) {
      return (
        <DropdownMenuSub key={key}>
          <DropdownMenuSubTrigger disabled={item.disabled} className={cn('cursor-pointer', item.className)}>
            {item.icon}
            {item.label}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="hasaprint-popover">
            {renderItems(item.children, menuOnClick, [key, ...parentKeys])}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      );
    }

    // antd-compat: nhiều call site gắn onClick vào element trong label (<p onClick>...)
    // thay vì item.onClick. Radix dispatch click trực tiếp trên item nên element con
    // không nhận được click — gỡ onClick khỏi label và gọi nó qua onSelect.
    let labelNode = item.label;
    let labelOnClick: ((e: unknown) => void) | undefined;
    if (React.isValidElement(item.label) && typeof (item.label.props as any)?.onClick === 'function') {
      labelOnClick = (item.label.props as any).onClick;
      labelNode = React.cloneElement(item.label as React.ReactElement<any>, { onClick: undefined });
    }

    return (
      <DropdownMenuItem
        key={key}
        disabled={item.disabled}
        className={cn(
          'cursor-pointer',
          item.danger && 'text-rose-500 focus:text-rose-500 focus:bg-rose-500/10',
          item.className,
        )}
        onSelect={(e) => {
          const info: MenuInfo = { key, keyPath: [key, ...parentKeys], domEvent: e };
          labelOnClick?.(e);
          item.onClick?.(info);
          menuOnClick?.(info);
        }}
      >
        {item.icon}
        {labelNode}
      </DropdownMenuItem>
    );
  });
}

export function Dropdown({
  menu,
  trigger = 'hover',
  placement = 'bottomLeft',
  disabled,
  open,
  onOpenChange,
  dropdownRender,
  arrow: _arrow,
  overlayClassName,
  className,
  children,
}: DropdownProps) {
  const [innerOpen, setInnerOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>();
  const triggers = Array.isArray(trigger) ? trigger : [trigger];
  const isHover = triggers.includes('hover');
  const isOpen = open !== undefined ? open : innerOpen;
  const { side, align } = mapPlacement(placement);

  const setOpen = (next: boolean) => {
    if (disabled) return;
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

  const menuNode = renderItems(menu?.items, menu?.onClick);

  return (
    <DropdownMenu open={isOpen} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild disabled={disabled} className={className} {...hoverProps}>
        {child}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={side}
        align={align}
        className={cn('hasaprint-popover min-w-[160px]', overlayClassName, menu?.className)}
        style={menu?.style}
        {...hoverProps}
      >
        {dropdownRender ? dropdownRender(menuNode) : menuNode}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

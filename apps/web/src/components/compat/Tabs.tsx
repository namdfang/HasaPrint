import React from 'react';
import {
  Tabs as ShadTabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import { cn } from '@/utils';

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface TabItem {
  key: string;
  label: React.ReactNode;
  children?: React.ReactNode;
  disabled?: boolean;
  icon?: React.ReactNode;
}

export interface TabsProps {
  items?: TabItem[];
  activeKey?: string;
  defaultActiveKey?: string;
  onChange?: (activeKey: string) => void;
  type?: 'line' | 'card';
  size?: 'large' | 'middle' | 'small';
  tabBarExtraContent?: React.ReactNode | { left?: React.ReactNode; right?: React.ReactNode };
  tabBarStyle?: React.CSSProperties;
  destroyInactiveTabPane?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

function sizeCls(size?: 'large' | 'middle' | 'small') {
  if (size === 'large') return 'text-base px-4 py-2.5';
  if (size === 'small') return 'text-xs px-2 py-1.5';
  return 'text-sm px-3 py-2';
}

export function Tabs({
  items = [],
  activeKey,
  defaultActiveKey,
  onChange,
  type = 'line',
  size,
  tabBarExtraContent,
  tabBarStyle,
  // Radix unmounts inactive panes by default — accepted for compat.
  destroyInactiveTabPane: _destroyInactiveTabPane,
  className,
  style,
}: TabsProps) {
  const extra =
    tabBarExtraContent && typeof tabBarExtraContent === 'object' && !React.isValidElement(tabBarExtraContent)
      ? (tabBarExtraContent as { left?: React.ReactNode; right?: React.ReactNode })
      : { right: tabBarExtraContent as React.ReactNode };

  const isCard = type === 'card';

  return (
    <ShadTabs
      value={activeKey}
      defaultValue={defaultActiveKey ?? items[0]?.key}
      onValueChange={(v) => onChange?.(v)}
      className={className}
      style={style}
    >
      <div className="flex items-center gap-3" style={tabBarStyle}>
        {extra.left}
        <TabsList
          className={cn(
            'h-auto justify-start overflow-x-auto overflow-y-hidden scrollbar-none',
            isCard
              ? 'w-fit max-w-full flex-initial gap-1 rounded-full bg-black/[0.05] p-[3px] dark:bg-white/[0.08]'
              : 'flex-1 gap-2 rounded-none border-b border-surface-border bg-transparent p-0',
          )}
        >
          {items.map((item) => (
            <TabsTrigger
              key={item.key}
              value={item.key}
              disabled={item.disabled}
              className={cn(
                'cursor-pointer gap-1.5 font-medium text-ink-secondary',
                sizeCls(size),
                isCard
                  ? 'rounded-full data-[state=active]:bg-white data-[state=active]:text-ink-primary data-[state=active]:shadow-[0_1px_3px_rgb(0_0_0/0.12)] dark:data-[state=active]:bg-white/[0.18]'
                  : cn(
                      '-mb-px rounded-none border-b-2 border-transparent bg-transparent',
                      'hover:text-ink-primary data-[state=active]:border-ink-primary',
                      'data-[state=active]:bg-transparent data-[state=active]:text-ink-primary data-[state=active]:shadow-none',
                      'dark:data-[state=active]:text-ink-primary',
                    ),
              )}
            >
              {item.icon}
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {extra.right}
      </div>
      {items.map((item) => (
        <TabsContent key={item.key} value={item.key} className="mt-4">
          {item.children}
        </TabsContent>
      ))}
    </ShadTabs>
  );
}

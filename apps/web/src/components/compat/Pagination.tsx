import i18n from '@/i18n';
import { ChevronLeft, ChevronRight } from '@/components/icons';
import React, { useState } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from './Button';
import { cn } from '@/utils';

export interface PaginationProps {
  current?: number;
  defaultCurrent?: number;
  pageSize?: number;
  defaultPageSize?: number;
  total?: number;
  onChange?: (page: number, pageSize: number) => void;
  onShowSizeChange?: (current: number, size: number) => void;
  showSizeChanger?: boolean;
  pageSizeOptions?: (string | number)[];
  showTotal?: (total: number, range: [number, number]) => React.ReactNode;
  size?: 'default' | 'small';
  simple?: boolean;
  disabled?: boolean;
  hideOnSinglePage?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/** Dãy trang kiểu antd: 1 … (current-2 .. current+2) … last */
function pageRange(current: number, totalPages: number): (number | 'prev-ellipsis' | 'next-ellipsis')[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages: (number | 'prev-ellipsis' | 'next-ellipsis')[] = [1];
  const start = Math.max(2, current - 2);
  const end = Math.min(totalPages - 1, current + 2);
  if (start > 2) pages.push('prev-ellipsis');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < totalPages - 1) pages.push('next-ellipsis');
  pages.push(totalPages);
  return pages;
}

export function Pagination({
  current,
  defaultCurrent = 1,
  pageSize,
  defaultPageSize = 10,
  total = 0,
  onChange,
  onShowSizeChange,
  showSizeChanger,
  pageSizeOptions = [10, 20, 50, 100],
  showTotal,
  size,
  simple,
  disabled,
  hideOnSinglePage,
  className,
  style,
}: PaginationProps) {
  const [innerCurrent, setInnerCurrent] = useState(defaultCurrent);
  const [innerPageSize, setInnerPageSize] = useState(pageSize ?? defaultPageSize);

  const activePage = current ?? innerCurrent;
  const activeSize = pageSize ?? innerPageSize;
  const totalPages = Math.max(1, Math.ceil(total / activeSize));
  const page = Math.min(Math.max(1, activePage), totalPages);

  if (hideOnSinglePage && totalPages <= 1) return null;

  const from = total === 0 ? 0 : (page - 1) * activeSize + 1;
  const to = Math.min(page * activeSize, total);
  const small = size === 'small';
  const btnCls = small ? 'h-7 min-w-7 w-auto px-2 text-xs' : 'h-8 min-w-8 w-auto px-2.5 text-[13px]';

  const changePage = (nextPage: number, nextSize = activeSize) => {
    const clamped = Math.min(Math.max(1, nextPage), Math.max(1, Math.ceil(total / nextSize)));
    if (current === undefined) setInnerCurrent(clamped);
    if (pageSize === undefined) setInnerPageSize(nextSize);
    onChange?.(clamped, nextSize);
  };

  const changeSize = (nextSize: number) => {
    onShowSizeChange?.(page, nextSize);
    changePage(1, nextSize);
  };

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)} style={style}>
      {showTotal && (
        <span className="mr-2 text-sm text-ink-tertiary">{showTotal(total, [from, to])}</span>
      )}
      <Button
        size="small"
        className={btnCls}
        icon={<ChevronLeft size={14} />}
        disabled={disabled || page <= 1}
        onClick={() => changePage(page - 1)}
        aria-label="Previous page"
      />
      {simple ? (
        <span className="px-1 text-sm font-semibold text-ink-secondary">
          {page} / {totalPages}
        </span>
      ) : (
        pageRange(page, totalPages).map((p) =>
          typeof p === 'number' ? (
            <Button
              key={p}
              size="small"
              className={cn(
                btnCls,
                p === page &&
                  'bg-ink-primary text-white font-medium shadow-none hover:bg-ink-primary dark:bg-white dark:text-black dark:hover:bg-white',
              )}
              disabled={disabled}
              onClick={() => changePage(p)}
            >
              {p}
            </Button>
          ) : (
            <span key={p} className="px-1 text-ink-tertiary select-none">
              …
            </span>
          ),
        )
      )}
      <Button
        size="small"
        className={btnCls}
        icon={<ChevronRight size={14} />}
        disabled={disabled || page >= totalPages}
        onClick={() => changePage(page + 1)}
        aria-label="Next page"
      />
      {showSizeChanger && (
        <Select
          value={String(activeSize)}
          onValueChange={(v) => changeSize(Number(v))}
          disabled={disabled}
        >
          <SelectTrigger className={cn('w-[110px]', small ? 'h-7 text-xs' : 'h-8')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="hasaprint-popover">
            {(pageSizeOptions.map(Number).includes(activeSize)
              ? pageSizeOptions
              : [...pageSizeOptions, activeSize].sort((a, b) => Number(a) - Number(b))
            ).map((o) => (
              <SelectItem key={String(o)} value={String(o)}>
                {i18n.t('common.perPage', { size: o })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

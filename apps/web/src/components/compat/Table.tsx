import i18n from '@/i18n';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Filter as FilterIcon } from '@/components/icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from './Button';
import { Spin } from './Spin';
import { cn } from '@/utils';

/* eslint-disable @typescript-eslint/no-explicit-any */

export type FilterValue = string | number | boolean;

export interface ColumnType<T = any> {
  title?: React.ReactNode;
  dataIndex?: string | string[];
  key?: string;
  render?: (value: any, record: T, index: number) => React.ReactNode;
  width?: number | string;
  align?: 'left' | 'center' | 'right';
  fixed?: 'left' | 'right' | boolean;
  sorter?: boolean | ((a: T, b: T) => number) | { compare?: (a: T, b: T) => number };
  ellipsis?: boolean;
  className?: string;
  hidden?: boolean;
  // Column filters (antd compatible)
  filters?: { text: React.ReactNode; value: FilterValue }[];
  onFilter?: (value: any, record: T) => boolean;
  filterMultiple?: boolean;
  filteredValue?: FilterValue[] | null;
  defaultFilteredValue?: FilterValue[];
  filterSearch?: boolean;
  // Column groups: nested columns render a two-tier header, body uses leaf columns
  children?: ColumnType<T>[];
  // Type widened to match antd (accepts a tooltip config object); compat ignores it at runtime.
  showSorterTooltip?: boolean | { target?: string };
  // Type-only, matches antd's SortOrder[]; compat ignores it at runtime.
  sortDirections?: ('ascend' | 'descend' | null)[];
}

export type ColumnsType<T = any> = ColumnType<T>[];

export interface PaginationConfig {
  current?: number;
  pageSize?: number;
  defaultPageSize?: number;
  total?: number;
  onChange?: (page: number, pageSize: number) => void;
  showSizeChanger?: boolean;
  pageSizeOptions?: (string | number)[];
  showTotal?: (total: number, range: [number, number]) => React.ReactNode;
  size?: string;
}

export interface RowSelection<T = any> {
  selectedRowKeys?: React.Key[];
  onChange?: (keys: React.Key[], rows: T[]) => void;
  getCheckboxProps?: (record: T) => { disabled?: boolean };
  type?: 'checkbox' | 'radio';
  fixed?: boolean;
  columnWidth?: number | string;
}

export interface ExpandableConfig<T = any> {
  expandedRowRender?: (record: T, index: number) => React.ReactNode;
  rowExpandable?: (record: T) => boolean;
  expandedRowKeys?: React.Key[];
  defaultExpandedRowKeys?: React.Key[];
  onExpand?: (expanded: boolean, record: T) => void;
  onExpandedRowsChange?: (keys: React.Key[]) => void;
  expandIcon?: (props: {
    expanded: boolean;
    onExpand: (record: T, e: React.MouseEvent) => void;
    record: T;
  }) => React.ReactNode;
  showExpandColumn?: boolean;
}

export interface TableProps<T = any> {
  columns?: ColumnsType<T>;
  dataSource?: T[];
  rowKey?: string | ((record: T, index?: number) => React.Key);
  loading?: boolean | { spinning?: boolean; indicator?: React.ReactNode };
  pagination?: PaginationConfig | false;
  onChange?: (pagination: any, filters: any, sorter: any, extra?: any) => void;
  rowSelection?: RowSelection<T>;
  expandable?: ExpandableConfig<T>;
  scroll?: { x?: number | string; y?: number | string };
  rowClassName?: string | ((record: T, index: number) => string);
  onRow?: (record: T, index?: number) => React.HTMLAttributes<HTMLTableRowElement>;
  size?: 'small' | 'middle' | 'large';
  bordered?: boolean;
  rowHoverable?: boolean;
  className?: string;
  style?: React.CSSProperties;
  locale?: { emptyText?: React.ReactNode };
  footer?: (data: readonly T[]) => React.ReactNode;
  title?: (data: readonly T[]) => React.ReactNode;
  // JSX column definitions via <Table.Column> / <Table.ColumnGroup>
  children?: React.ReactNode;
}

function getByPath(obj: any, path?: string | string[]) {
  if (path === undefined) return undefined;
  const parts = Array.isArray(path) ? path : [path];
  return parts.reduce((acc, k) => (acc == null ? acc : acc[k]), obj);
}

function getRowKey<T>(record: T, index: number, rowKey?: string | ((r: T) => React.Key)): React.Key {
  if (typeof rowKey === 'function') return rowKey(record);
  if (typeof rowKey === 'string') return (record as any)[rowKey] ?? index;
  return (record as any)?.key ?? (record as any)?._id ?? index;
}

function colIdOf<T>(col: ColumnType<T>, leafIndex: number): string {
  const dataIndexId = Array.isArray(col.dataIndex) ? col.dataIndex.join('.') : col.dataIndex;
  // `||` (not `??`): antd code thường khai báo `dataIndex: ''` cho cột action —
  // chuỗi rỗng phải rơi xuống fallback index, TanStack không chấp nhận id rỗng.
  return col.key || dataIndexId || String(leafIndex);
}

/** Flattens a (possibly grouped) column tree into visible leaf columns, in display order. */
function flattenVisible<T>(cols: ColumnType<T>[]): ColumnType<T>[] {
  const out: ColumnType<T>[] = [];
  cols.forEach((c) => {
    if (c.hidden) return;
    if (c.children && c.children.length) out.push(...flattenVisible(c.children));
    else out.push(c);
  });
  return out;
}

function filterHiddenTree<T>(cols: ColumnType<T>[]): ColumnType<T>[] {
  return cols
    .filter((c) => !c.hidden)
    .map((c) => (c.children && c.children.length ? { ...c, children: filterHiddenTree(c.children) } : c));
}

/** JSX column definition stubs — parsed by Table, never rendered. */
function TableColumn<T = any>(_props: ColumnType<T>): null {
  return null;
}
function TableColumnGroup<T = any>(
  _props: Omit<ColumnType<T>, 'children'> & { children?: React.ReactNode },
): null {
  return null;
}

function parseJsxColumns<T>(nodes: React.ReactNode): ColumnType<T>[] {
  const out: ColumnType<T>[] = [];
  React.Children.forEach(nodes, (node) => {
    if (!React.isValidElement(node)) return;
    if (node.type === TableColumnGroup) {
      const { children: groupChildren, ...rest } = node.props as any;
      out.push({
        key: node.key ?? undefined,
        ...(rest as ColumnType<T>),
        children: parseJsxColumns<T>(groupChildren),
      });
    } else if (node.type === TableColumn) {
      out.push({ key: node.key ?? undefined, ...(node.props as ColumnType<T>) });
    } else if (node.type === React.Fragment) {
      out.push(...parseJsxColumns<T>((node.props as any).children));
    }
  });
  return out;
}

function FilterDropdown({
  col,
  selected,
  onConfirm,
}: {
  col: ColumnType<any>;
  selected: FilterValue[];
  onConfirm: (values: FilterValue[] | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<FilterValue[]>(selected);
  const [search, setSearch] = useState('');
  const multiple = col.filterMultiple !== false;
  const active = selected.length > 0;
  const items = (col.filters ?? []).filter((f) => {
    if (!col.filterSearch || !search) return true;
    const q = search.toLowerCase();
    const text = typeof f.text === 'string' || typeof f.text === 'number' ? String(f.text) : '';
    return text.toLowerCase().includes(q) || String(f.value).toLowerCase().includes(q);
  });

  const itemCls =
    'flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm font-normal normal-case tracking-normal text-ink-secondary hover:bg-surface-subtle';

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setPending(selected);
          setSearch('');
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Filter"
          onClick={(e) => e.stopPropagation()}
          className={cn(
            'inline-flex items-center justify-center rounded p-0.5 transition-colors',
            active ? 'text-primary-500' : 'text-ink-tertiary hover:text-ink-secondary',
          )}
        >
          <FilterIcon size={12} fill={active ? 'currentColor' : 'none'} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="hasaprint-popover w-auto min-w-[180px] max-w-[280px] p-0"
        onClick={(e) => e.stopPropagation()}
      >
        {col.filterSearch && (
          <div className="border-b border-surface-border p-2">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search in filters"
              className="h-7 text-sm"
            />
          </div>
        )}
        <div className="max-h-64 overflow-y-auto py-1">
          {items.length === 0 ? (
            <div className="px-3 py-2 text-sm text-ink-tertiary">No filters</div>
          ) : multiple ? (
            items.map((f, i) => (
              <label key={`${String(f.value)}-${i}`} className={itemCls}>
                <Checkbox
                  checked={pending.includes(f.value)}
                  onCheckedChange={(c) =>
                    setPending((prev) => (c ? [...prev, f.value] : prev.filter((v) => v !== f.value)))
                  }
                />
                <span>{f.text}</span>
              </label>
            ))
          ) : (
            <RadioGroup
              value={pending.length ? String(pending[0]) : ''}
              onValueChange={(v) => {
                const item = (col.filters ?? []).find((f) => String(f.value) === v);
                if (item) setPending([item.value]);
              }}
              className="gap-0"
            >
              {items.map((f, i) => (
                <label key={`${String(f.value)}-${i}`} className={itemCls}>
                  <RadioGroupItem value={String(f.value)} />
                  <span>{f.text}</span>
                </label>
              ))}
            </RadioGroup>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-surface-border px-3 py-2">
          <button
            type="button"
            disabled={pending.length === 0}
            className={cn(
              'text-sm font-normal normal-case tracking-normal transition-colors',
              pending.length > 0
                ? 'text-primary-500 hover:text-primary-600'
                : 'cursor-not-allowed text-ink-tertiary/60',
            )}
            onClick={() => {
              setPending([]);
              onConfirm(null);
            }}
          >
            {i18n.t('common.reset')}
          </button>
          <Button
            type="primary"
            size="small"
            onClick={() => {
              onConfirm(pending.length > 0 ? pending : null);
              setOpen(false);
            }}
          >
            {i18n.t('common.ok')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function Table<T extends Record<string, any> = any>({
  columns: columnsProp,
  dataSource = [],
  rowKey,
  loading,
  pagination,
  onChange,
  rowSelection,
  expandable,
  scroll,
  rowClassName,
  onRow,
  size,
  bordered,
  rowHoverable = true,
  className,
  style,
  locale,
  footer,
  title,
  children,
}: TableProps<T>) {
  const columns = (
    columnsProp && (columnsProp as ColumnType<T>[]).length > 0
      ? columnsProp
      : children
        ? parseJsxColumns<T>(children)
        : columnsProp ?? []
  ) as ColumnType<T>[];

  const visibleTree = filterHiddenTree(columns);
  const visibleColumns = flattenVisible(columns);

  const [sorting, setSorting] = useState<SortingState>([]);
  const [innerPage, setInnerPage] = useState(1);
  const [innerPageSize, setInnerPageSize] = useState(
    (pagination && (pagination.defaultPageSize || pagination.pageSize)) || 10,
  );
  const [innerFilters, setInnerFilters] = useState<Record<string, FilterValue[] | null>>(() => {
    const init: Record<string, FilterValue[] | null> = {};
    flattenVisible(columns).forEach((c, i) => {
      if (c.defaultFilteredValue && c.defaultFilteredValue.length) {
        init[colIdOf(c, i)] = c.defaultFilteredValue;
      }
    });
    return init;
  });
  const [innerExpandedKeys, setInnerExpandedKeys] = useState<React.Key[]>(
    expandable?.defaultExpandedRowKeys ?? [],
  );

  const isSpinning = typeof loading === 'object' ? !!loading.spinning : !!loading;

  // ---- Column filters -------------------------------------------------------
  // Per-column value: `filteredValue` (controlled) wins over internal state.
  const activeFilters: Record<string, FilterValue[] | null> = {};
  visibleColumns.forEach((c, i) => {
    if (c.filters || c.onFilter) {
      const id = colIdOf(c, i);
      activeFilters[id] = c.filteredValue !== undefined ? c.filteredValue : innerFilters[id] ?? null;
    }
  });

  // Client-side filtering only for columns providing `onFilter` (antd semantics:
  // values within a column are OR'd, columns are AND'd). Columns without
  // `onFilter` are server-side: state is only reported through `onChange`.
  const filteredData = useMemo(() => {
    const clientFilters = visibleColumns
      .map((c, i) => ({ col: c, values: activeFilters[colIdOf(c, i)] }))
      .filter((x) => x.col.onFilter && x.values && x.values.length > 0);
    if (clientFilters.length === 0) return dataSource;
    return dataSource.filter((rec) =>
      clientFilters.every(({ col, values }) => values!.some((v) => col.onFilter!(v, rec))),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataSource, columns, innerFilters]);

  // antd filters shape for onChange: { [columnKey]: values[] | null }
  const buildFilters = (override?: Record<string, FilterValue[] | null>) => {
    const out: Record<string, FilterValue[] | null> = {};
    visibleColumns.forEach((c, i) => {
      if (c.filters || c.onFilter) {
        const id = colIdOf(c, i);
        out[id] = override && id in override ? override[id] : activeFilters[id] ?? null;
      }
    });
    return out;
  };

  const buildSorter = (state: SortingState = sorting) => {
    const s = state[0];
    if (!s) return {};
    const col = visibleColumns.find((c, i) => colIdOf(c, i) === s.id);
    return { field: col?.dataIndex, columnKey: s.id, order: s.desc ? 'descend' : 'ascend', column: col };
  };

  // Controlled (server) or uncontrolled (client) pagination
  const isServerPaging = !!(pagination && (pagination.onChange || pagination.total !== undefined));
  const current = pagination === false ? 1 : pagination?.current ?? innerPage;
  const pageSize =
    pagination === false ? filteredData.length || 1 : pagination?.pageSize ?? innerPageSize;
  const total = pagination === false ? filteredData.length : pagination?.total ?? filteredData.length;

  const handleFilterConfirm = (col: ColumnType<T>, id: string, values: FilterValue[] | null) => {
    if (col.filteredValue === undefined) {
      setInnerFilters((prev) => ({ ...prev, [id]: values }));
    }
    if (!isServerPaging && pagination !== false) setInnerPage(1);
    onChange?.({ current: 1, pageSize, total }, buildFilters({ [id]: values }), buildSorter(), {
      currentDataSource: filteredData,
      action: 'filter',
    });
  };

  if (import.meta.env.DEV) {
    const seen = new Set<string>();
    for (let i = 0; i < visibleColumns.length; i++) {
      const id = colIdOf(visibleColumns[i], i);
      if (seen.has(id)) {
        // Trùng column id (thường do copy-paste `key`) → TanStack lẫn accessor,
        // cột render sai dữ liệu (vd Status hiện value của Updated). Đặt `key` duy nhất.
        // eslint-disable-next-line no-console
        console.error(`[compat/Table] Duplicate column id "${id}" — mỗi cột visible cần key/dataIndex riêng.`);
      }
      seen.add(id);
    }
  }

  const columnDefs = useMemo<ColumnDef<T>[]>(
    () =>
      visibleColumns.map((col, i) => {
        const id = colIdOf(col, i);
        const sorterFn =
          typeof col.sorter === 'function'
            ? col.sorter
            : typeof col.sorter === 'object' && col.sorter?.compare
              ? col.sorter.compare
              : undefined;
        return {
          id,
          accessorFn: (row: T) => getByPath(row, col.dataIndex),
          enableSorting: !!col.sorter,
          sortingFn: sorterFn ? (a, b) => sorterFn(a.original, b.original) : 'auto',
          header: () => col.title,
          cell: (info) =>
            col.render
              ? col.render(info.getValue(), info.row.original, info.row.index)
              : (info.getValue() as React.ReactNode) ?? null,
          meta: { col },
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [columns],
  );

  // Cắt trang giống antd: dữ liệu đã đủ (length >= total) hoặc dài hơn 1 trang thì cắt;
  // còn lại (server đã trả đúng 1 trang) thì hiển thị nguyên.
  const pageData = useMemo(() => {
    if (pagination === false) return filteredData;
    const start = (current - 1) * pageSize;
    if (isServerPaging && filteredData.length < total && filteredData.length <= pageSize) return filteredData;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, pagination, isServerPaging, current, pageSize, total]);

  const hasClientSorter = visibleColumns.some((c) => typeof c.sorter === 'function' || (typeof c.sorter === 'object' && c.sorter));

  const table = useReactTable({
    data: pageData,
    columns: columnDefs,
    state: { sorting },
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater;
      setSorting(next);
      if (onChange && !hasClientSorter) {
        onChange({ current, pageSize, total }, buildFilters(), buildSorter(next), {
          currentDataSource: filteredData,
          action: 'sort',
        });
      }
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: hasClientSorter ? getSortedRowModel() : undefined,
    manualSorting: !hasClientSorter,
  });

  // ---- Expandable rows ------------------------------------------------------
  const showExpandColumn = !!expandable?.expandedRowRender && expandable.showExpandColumn !== false;
  const expandedKeys = expandable?.expandedRowKeys ?? innerExpandedKeys;
  const toggleExpand = (record: T, index: number) => {
    const key = getRowKey(record, index, rowKey);
    const expanded = expandedKeys.includes(key);
    const next = expanded ? expandedKeys.filter((k) => k !== key) : [...expandedKeys, key];
    if (expandable?.expandedRowKeys === undefined) setInnerExpandedKeys(next);
    expandable?.onExpand?.(!expanded, record);
    expandable?.onExpandedRowsChange?.(next);
  };
  const expandColWidth = 40;

  // Bóng cột cố định chỉ hiện khi bảng đang có nội dung bị che phía đó (cuộn ngang)
  const scrollRef = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  const updateEdge = () => {
    const el = scrollRef.current;
    if (!el) return;
    const left = el.scrollLeft > 1;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setEdge((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  };
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateEdge();
    const ro = new ResizeObserver(updateEdge);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, []);

  // Sticky offsets for fixed columns
  const selectionOffset = rowSelection ? Number(rowSelection.columnWidth) || 48 : 0;
  const leftOffsets: number[] = [];
  let acc = selectionOffset + (showExpandColumn ? expandColWidth : 0);
  visibleColumns.forEach((c) => {
    leftOffsets.push(acc);
    if (c.fixed === 'left' || c.fixed === true) acc += Number(c.width) || 120;
  });
  const rightOffsets: number[] = new Array(visibleColumns.length).fill(0);
  let raccum = 0;
  for (let i = visibleColumns.length - 1; i >= 0; i--) {
    rightOffsets[i] = raccum;
    if (visibleColumns[i].fixed === 'right') raccum += Number(visibleColumns[i].width) || 120;
  }

  const stickyCls = (col: ColumnType<T>, idx: number, isHeader: boolean) => {
    const fixedLeft = col.fixed === 'left' || col.fixed === true;
    const fixedRight = col.fixed === 'right';
    if (!fixedLeft && !fixedRight) return { className: '', style: {} as React.CSSProperties };
    return {
      className: cn(
        'sticky z-10',
        'bg-surface-raised transition-shadow',
        fixedLeft && edge.left && 'shadow-[6px_0_8px_-6px_rgba(0,0,0,0.12)] dark:shadow-[6px_0_8px_-6px_rgba(0,0,0,0.6)]',
        fixedRight && edge.right && 'shadow-[-6px_0_8px_-6px_rgba(0,0,0,0.12)] dark:shadow-[-6px_0_8px_-6px_rgba(0,0,0,0.6)]',
      ),
      style: fixedLeft ? { left: leftOffsets[idx] } : { right: rightOffsets[idx] },
    };
  };

  // ---- Header matrix (supports grouped columns via `children`) --------------
  type HeaderCellInfo = { col: ColumnType<T>; colSpan: number; rowSpan: number; leafIdx: number };
  const headerDepth = (function depth(cols: ColumnType<T>[]): number {
    const childDepths = cols
      .filter((c) => c.children && c.children.length)
      .map((c) => depth(c.children!));
    return 1 + (childDepths.length ? Math.max(...childDepths) : 0);
  })(visibleTree);
  const headerRows: HeaderCellInfo[][] = Array.from({ length: headerDepth }, () => []);
  {
    const countLeaves = (cols: ColumnType<T>[]): number =>
      cols.reduce((n, c) => n + (c.children && c.children.length ? countLeaves(c.children) : 1), 0);
    let leafCounter = 0;
    const fill = (cols: ColumnType<T>[], d: number) => {
      cols.forEach((c) => {
        if (c.children && c.children.length) {
          headerRows[d].push({ col: c, colSpan: countLeaves(c.children), rowSpan: 1, leafIdx: -1 });
          fill(c.children, d + 1);
        } else {
          headerRows[d].push({ col: c, colSpan: 1, rowSpan: headerDepth - d, leafIdx: leafCounter++ });
        }
      });
    };
    fill(visibleTree, 0);
  }

  const allKeys = pageData.map((r, i) => getRowKey(r, i, rowKey));
  const selectedKeys = rowSelection?.selectedRowKeys ?? [];
  const selectableRows = pageData.filter(
    (r) => !rowSelection?.getCheckboxProps?.(r)?.disabled,
  );
  const selectableKeys = selectableRows.map((r, i) => getRowKey(r, pageData.indexOf(r), rowKey));
  const allSelected = selectableKeys.length > 0 && selectableKeys.every((k) => selectedKeys.includes(k));
  const someSelected = selectableKeys.some((k) => selectedKeys.includes(k));

  const toggleAll = () => {
    if (!rowSelection?.onChange) return;
    if (allSelected) {
      const remaining = selectedKeys.filter((k) => !selectableKeys.includes(k));
      rowSelection.onChange(remaining, []);
    } else {
      const merged = [...new Set([...selectedKeys, ...selectableKeys])];
      const rows = dataSource.filter((r, i) => merged.includes(getRowKey(r, i, rowKey)));
      rowSelection.onChange(merged, rows);
    }
  };

  const toggleRow = (key: React.Key, record: T) => {
    if (!rowSelection?.onChange) return;
    const next = selectedKeys.includes(key)
      ? selectedKeys.filter((k) => k !== key)
      : [...selectedKeys, key];
    const rows = dataSource.filter((r, i) => next.includes(getRowKey(r, i, rowKey)));
    rowSelection.onChange(next, rows);
  };

  const cellPadding = size === 'small' ? 'px-3 py-2' : 'px-4 py-3.5';
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, total);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const totalColSpan = visibleColumns.length + (rowSelection ? 1 : 0) + (showExpandColumn ? 1 : 0);

  const changePage = (page: number, nextSize = pageSize) => {
    if (pagination === false) return;
    if (pagination?.onChange) pagination.onChange(page, nextSize);
    else {
      setInnerPage(page);
      setInnerPageSize(nextSize);
    }
    // antd giữ nguyên sorter hiện hành khi paginate — handler server đọc sorter.order để build query
    onChange?.({ current: page, pageSize: nextSize, total }, buildFilters(), buildSorter(), {
      currentDataSource: filteredData,
      action: 'paginate',
    });
  };

  const headerCellCls = 'text-xs font-semibold text-ink-secondary whitespace-nowrap';

  return (
    <div className={cn('relative', className)} style={style}>
      {title && <div className="mb-3">{title(dataSource)}</div>}
      <div
        ref={scrollRef}
        onScroll={updateEdge}
        className={cn(
          'rounded-xl border border-black/[0.04] bg-surface-raised overflow-x-auto dark:border-white/[0.06]',
          bordered && '[&_td]:border-r [&_th]:border-r [&_td:last-child]:border-r-0 [&_th:last-child]:border-r-0',
        )}
        style={scroll?.y ? { maxHeight: scroll.y, overflowY: 'auto' } : undefined}
      >
        <table
          className="w-full caption-bottom text-sm"
          style={scroll?.x ? { minWidth: scroll.x === 'max-content' ? undefined : scroll.x, width: scroll.x === 'max-content' ? 'max-content' : undefined } : undefined}
        >
          <TableHeader className={cn('bg-surface-raised', scroll?.y && 'sticky top-0 z-20 shadow-[0_1px_0_rgba(0,0,0,0.06)]')}>
            {headerRows.map((cells, rowIdx) => (
              <TableRow key={rowIdx} className="hover:bg-transparent">
                {rowIdx === 0 && rowSelection && (
                  <TableHead
                    rowSpan={headerDepth > 1 ? headerDepth : undefined}
                    className={cn('w-12', cellPadding, rowSelection.fixed !== false && 'sticky left-0 z-10 bg-surface-raised')}
                    style={{ width: selectionOffset }}
                  >
                    <Checkbox
                      checked={allSelected ? true : someSelected ? 'indeterminate' : false}
                      onCheckedChange={toggleAll}
                      aria-label="Select all"
                    />
                  </TableHead>
                )}
                {rowIdx === 0 && showExpandColumn && (
                  <TableHead
                    rowSpan={headerDepth > 1 ? headerDepth : undefined}
                    className={cn('w-10', cellPadding)}
                    style={{ width: expandColWidth }}
                  />
                )}
                {cells.map((cellInfo, i) => {
                  const col = cellInfo.col;
                  if (cellInfo.leafIdx < 0) {
                    // Group header cell
                    return (
                      <TableHead
                        key={`group-${rowIdx}-${i}`}
                        colSpan={cellInfo.colSpan}
                        className={cn(cellPadding, headerCellCls, 'text-center', col.className)}
                      >
                        {col.title}
                      </TableHead>
                    );
                  }
                  const leafIdx = cellInfo.leafIdx;
                  const id = colIdOf(col, leafIdx);
                  const tanCol = table.getColumn(id);
                  const sticky = stickyCls(col, leafIdx, true);
                  const sorted = tanCol?.getIsSorted();
                  return (
                    <TableHead
                      key={`h-${id}`}
                      rowSpan={cellInfo.rowSpan > 1 ? cellInfo.rowSpan : undefined}
                      className={cn(
                        cellPadding,
                        headerCellCls,
                        col.align === 'center' && 'text-center',
                        col.align === 'right' && 'text-right',
                        col.sorter && 'cursor-pointer select-none hover:text-ink-secondary',
                        sticky.className,
                        col.className,
                      )}
                      style={{ width: col.width, ...sticky.style }}
                      onClick={
                        col.sorter
                          ? () => {
                              // tôn trọng col.sortDirections (vd ['descend'] chỉ toggle desc↔none)
                              const dirs = col.sortDirections ?? ['ascend', 'descend'];
                              const seq: ('ascend' | 'descend' | null)[] = [...dirs, null];
                              const cur = tanCol?.getIsSorted();
                              const curAntd = cur === 'asc' ? 'ascend' : cur === 'desc' ? 'descend' : null;
                              const next = seq[(seq.indexOf(curAntd) + 1) % seq.length];
                              if (next === null) tanCol?.clearSorting();
                              else tanCol?.toggleSorting(next === 'descend');
                            }
                          : undefined
                      }
                    >
                      <span className="inline-flex items-center gap-1">
                        {col.title}
                        {col.sorter && (
                          <span className="inline-flex flex-col -space-y-1.5 text-ink-tertiary">
                            <ChevronUp size={11} className={cn(sorted === 'asc' && 'text-primary-500')} />
                            <ChevronDown size={11} className={cn(sorted === 'desc' && 'text-primary-500')} />
                          </span>
                        )}
                        {col.filters && (
                          <FilterDropdown
                            col={col}
                            selected={activeFilters[id] ?? []}
                            onConfirm={(values) => handleFilterConfirm(col, id, values)}
                          />
                        )}
                      </span>
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length === 0 && isSpinning ? (
              // Tải lần đầu (chưa có dòng): khung xương theo hàng thay cho vòng xoay
              Array.from({ length: 6 }, (_, i) => (
                <TableRow key={`sk-${i}`} className="hover:bg-transparent">
                  <TableCell colSpan={totalColSpan} className={cellPadding}>
                    <div className="flex items-center gap-4">
                      <div className="h-9 w-9 shrink-0 animate-pulse rounded-lg bg-black/[0.06] dark:bg-white/[0.08]" />
                      <div className="h-3 flex-1 animate-pulse rounded-full bg-black/[0.06] dark:bg-white/[0.08]" style={{ maxWidth: `${60 - (i % 3) * 12}%` }} />
                      <div className="ml-auto h-3 w-16 animate-pulse rounded-full bg-black/[0.06] dark:bg-white/[0.08]" />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={totalColSpan} className="text-center text-ink-tertiary">
                  {locale?.emptyText ?? <EmptyState title={i18n.t('common.noData')} className="py-10" />}
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => {
                const record = row.original;
                const key = getRowKey(record, row.index, rowKey);
                const extraRow = onRow?.(record, row.index) || {};
                const rowCls =
                  typeof rowClassName === 'function' ? rowClassName(record, row.index) : rowClassName;
                const checked = selectedKeys.includes(key);
                const canExpand =
                  !!expandable?.expandedRowRender &&
                  (expandable.rowExpandable ? expandable.rowExpandable(record) : true);
                const isExpanded = canExpand && expandedKeys.includes(key);
                return (
                  <React.Fragment key={String(key)}>
                    <TableRow
                      {...extraRow}
                      data-state={checked ? 'selected' : undefined}
                      className={cn(
                        !rowHoverable && 'hover:bg-transparent',
                        checked && 'bg-primary-50/60 dark:bg-primary-500/10',
                        rowCls,
                        (extraRow as any).className,
                      )}
                    >
                      {rowSelection && (
                        <TableCell
                          className={cn('w-12', cellPadding, rowSelection.fixed !== false && 'sticky left-0 z-10 bg-surface-raised')}
                          style={{ width: selectionOffset }}
                        >
                          <Checkbox
                            checked={checked}
                            disabled={rowSelection.getCheckboxProps?.(record)?.disabled}
                            onCheckedChange={() => toggleRow(key, record)}
                            aria-label="Select row"
                          />
                        </TableCell>
                      )}
                      {showExpandColumn && (
                        <TableCell className={cn('w-10', cellPadding)} style={{ width: expandColWidth }}>
                          {canExpand &&
                            (expandable?.expandIcon ? (
                              expandable.expandIcon({
                                expanded: isExpanded,
                                onExpand: (rec, e) => {
                                  e?.stopPropagation?.();
                                  toggleExpand(rec, row.index);
                                },
                                record,
                              })
                            ) : (
                              <button
                                type="button"
                                aria-label={isExpanded ? 'Collapse row' : 'Expand row'}
                                className="inline-flex h-5 w-5 items-center justify-center rounded border border-surface-border text-ink-tertiary transition-colors hover:border-ink-tertiary hover:text-ink-secondary"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleExpand(record, row.index);
                                }}
                              >
                                <ChevronRight
                                  size={12}
                                  className={cn('transition-transform', isExpanded && 'rotate-90')}
                                />
                              </button>
                            ))}
                        </TableCell>
                      )}
                      {row.getVisibleCells().map((cell, idx) => {
                        const col = (cell.column.columnDef.meta as any)?.col as ColumnType<T>;
                        const sticky = stickyCls(col, idx, false);
                        return (
                          <TableCell
                            key={cell.id}
                            className={cn(
                              cellPadding,
                              'text-sm text-ink-primary',
                              col.align === 'center' && 'text-center',
                              col.align === 'right' && 'text-right',
                              col.ellipsis && 'max-w-0 truncate',
                              sticky.className,
                              col.className,
                            )}
                            style={{ width: col.width, ...sticky.style }}
                          >
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                    {isExpanded && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={totalColSpan} className="bg-surface-subtle/50 p-3">
                          {expandable!.expandedRowRender!(record, row.index)}
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </TableBody>
        </table>
      </div>
      {footer && <div className="mt-3">{footer(dataSource)}</div>}

      {pagination !== false && total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
          <span className="text-sm text-ink-tertiary">
            {pagination?.showTotal ? pagination.showTotal(total, [from, to]) : `${from}–${to} of ${total}`}
          </span>
          <div className="flex items-center gap-2">
            {pagination?.showSizeChanger && (
              <Select
                value={String(pageSize)}
                onValueChange={(v) => changePage(1, Number(v))}
              >
                <SelectTrigger className="h-8 w-[110px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(pagination.pageSizeOptions ?? [10, 20, 50, 100]).map((o) => (
                    <SelectItem key={String(o)} value={String(o)}>
                      {o} / page
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button size="small" icon={<ChevronLeft size={14} />} disabled={current <= 1} onClick={() => changePage(current - 1)} />
            <span className="text-sm text-ink-secondary font-semibold px-1">
              {current} / {totalPages}
            </span>
            <Button size="small" icon={<ChevronRight size={14} />} disabled={current >= totalPages} onClick={() => changePage(current + 1)} />
          </div>
        </div>
      )}

      {isSpinning && table.getRowModel().rows.length > 0 && (
        <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-white/50 dark:bg-black/40">
          <Spin />
        </div>
      )}
    </div>
  );
}

Table.Column = TableColumn;
Table.ColumnGroup = TableColumnGroup;

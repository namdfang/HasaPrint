import { ChevronDown, ChevronRight, Download, Package, Search, Users, Wallet } from '@/components/icons';
import React, { useEffect, useMemo, useState } from 'react';

import { Modal } from '@/components/compat';
import { Badge } from '@/components/ui/badge';
import { ImagePeek } from '@/components/ui/ImagePeek';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RepositoryRemote } from '@/services';
import { handleAxiosError } from '@/utils';
import { formatMoney } from '@/components/Orders/ordersTable/cells';
import type { ProductStatistics } from 'shared';

interface ProductStatisticsModalProps {
  open: boolean;
  onClose: () => void;
  /** Query string (đã có dấu ?) gồm toàn bộ filter + from/to đang chọn trên trang. */
  query: string;
  from: string;
  to: string;
  /** Bấm vào số "Đơn thiếu basecost" ở tab Tài chính — đóng modal, bật quick-filter trên trang Orders. */
  onFilterMissingBaseCost: () => void;
}

type ProductSortKey = 'quantity' | 'totalCost' | 'name';

const nf = new Intl.NumberFormat('en-US');
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);
// 'InProduction' → 'In Production', 'ShipOut' → 'Ship Out'
const statusLabel = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
const chipCls = (active: boolean) =>
  `inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
    active
      ? 'border-primary-500 bg-primary-500/10 text-ink-primary'
      : 'border-border text-ink-secondary hover:bg-surface-subtle'
  }`;

function SummaryCard({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface-raised px-4 py-3">
      <div className="text-xs font-medium uppercase tracking-wide text-ink-tertiary">{label}</div>
      <div className="mt-1 text-xl font-semibold text-ink-primary">{value}</div>
      {hint ? <div className="mt-0.5 text-xs text-ink-tertiary">{hint}</div> : null}
    </div>
  );
}

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const escape = (cell: string | number) => {
    const s = String(cell ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = rows.map((r) => r.map(escape).join(',')).join('\n');
  // BOM để Excel đọc đúng UTF-8
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ProductStatisticsModal({
  open,
  onClose,
  query,
  from,
  to,
  onFilterMissingBaseCost,
}: ProductStatisticsModalProps) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ProductStatistics | null>(null);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<ProductSortKey>('quantity');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<'product' | 'user' | 'financial'>('product');
  // '' = tất cả trạng thái. Khi chọn → override param status trong query gửi lên BE.
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const raw = query.startsWith('?') ? query.slice(1) : query;
    const params = new URLSearchParams(raw);
    if (statusFilter) params.set('status', statusFilter);
    else params.delete('status');
    const qs = params.toString();
    const effectiveQuery = qs ? `?${qs}` : '';
    const fetchStats = async () => {
      setLoading(true);
      try {
        const resp = await RepositoryRemote.order.getProductStatistics(effectiveQuery);
        if (!cancelled) setData(resp?.data?.data ?? null);
      } catch (error) {
        handleAxiosError(error);
      }
      if (!cancelled) setLoading(false);
    };
    fetchStats();
    return () => {
      cancelled = true;
    };
  }, [open, query, statusFilter]);

  // Reset state tìm kiếm/expand/status mỗi lần mở lại
  useEffect(() => {
    if (open) {
      setSearch('');
      setSortBy('quantity');
      setExpanded({});
      setTab('product');
      setStatusFilter('');
    }
  }, [open]);

  const summary = data?.summary;
  const hasBaseCost = Boolean(summary?.hasBaseCost);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = (data?.byProduct ?? []).filter(
      (p) => !term || p.productCode.toLowerCase().includes(term) || p.productTitle.toLowerCase().includes(term),
    );
    const sorted = [...list];
    if (sortBy === 'quantity') sorted.sort((a, b) => b.quantity - a.quantity);
    else if (sortBy === 'totalCost') sorted.sort((a, b) => b.totalCost - a.totalCost);
    else sorted.sort((a, b) => a.productTitle.localeCompare(b.productTitle));
    return sorted;
  }, [data, search, sortBy]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return data?.byUser ?? [];
    return (data?.byUser ?? []).filter(
      (u) =>
        (u.userName ?? '').toLowerCase().includes(term) ||
        (u.userEmail ?? '').toLowerCase().includes(term) ||
        u.products.some((p) => p.productCode.toLowerCase().includes(term) || p.productTitle.toLowerCase().includes(term)),
    );
  }, [data, search]);

  // Mockup đại diện theo productCode (giống nhau mọi user) → tái dùng cho bảng chi tiết từng user.
  const productMockups = useMemo(() => {
    const map = new Map<string, string>();
    (data?.byProduct ?? []).forEach((p) => {
      if (p.mockupThumb) map.set(p.productCode, p.mockupThumb);
    });
    return map;
  }, [data]);

  const totalQuantity = summary?.totalQuantity ?? 0;

  const handleExport = () => {
    if (!data) return;
    const range = `${from}_${to}`;
    if (tab === 'product') {
      const rows: (string | number)[][] = [['Product Code', 'Product Title', 'Orders', 'Quantity', 'Lines', 'Total Cost']];
      filteredProducts.forEach((p) =>
        rows.push([p.productCode, p.productTitle, p.orderCount ?? 0, p.quantity, p.lineCount ?? 0, p.totalCost]),
      );
      downloadCsv(`product-stats_${range}.csv`, rows);
    } else {
      // Base cost là order-level (theo user) nên để ở cột user, product rows chỉ có total cost.
      const rows: (string | number)[][] = [
        ['User', 'Email', 'User Base Cost', 'Product Code', 'Product Title', 'Orders', 'Quantity', 'Total Cost'],
      ];
      filteredUsers.forEach((u) =>
        u.products.forEach((p) =>
          rows.push([
            u.userName ?? '',
            u.userEmail ?? '',
            u.hasBaseCost ? u.baseCost : '',
            p.productCode,
            p.productTitle,
            p.orderCount ?? 0,
            p.quantity,
            p.totalCost,
          ]),
        ),
      );
      downloadCsv(`product-stats-by-user_${range}.csv`, rows);
    }
  };

  const toggleUser = (userId: string) => setExpanded((prev) => ({ ...prev, [userId]: !prev[userId] }));

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={`Thống kê sản phẩm · ${from} → ${to}`}
      width={1120}
      footer={null}
      destroyOnClose
    >
      <div className="max-h-[72vh] overflow-y-auto pr-1">
        {loading ? (
          <div className="flex h-40 items-center justify-center text-sm text-ink-tertiary">Đang tải thống kê…</div>
        ) : !data || (data.byProduct.length === 0 && data.byUser.length === 0) ? (
          <div className="flex h-40 items-center justify-center text-sm text-ink-tertiary">
            Không có dữ liệu trong khoảng/thời gian &amp; filter đang chọn.
          </div>
        ) : (
          <>
            {/* Summary KPIs */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <SummaryCard label="Đơn" value={nf.format(summary?.orderCount ?? 0)} />
              <SummaryCard label="Loại SP" value={nf.format(summary?.productTypeCount ?? 0)} />
              <SummaryCard label="Người dùng" value={nf.format(summary?.userCount ?? 0)} />
              <SummaryCard label="Tổng SL" value={nf.format(totalQuantity)} />
              <SummaryCard label="Total cost" value={formatMoney(summary?.totalCost ?? 0)} />
              <SummaryCard
                label="Base cost"
                value={hasBaseCost ? formatMoney(summary?.totalBaseCost ?? 0) : '—'}
                hint={hasBaseCost ? undefined : 'chưa có base cost'}
              />
            </div>

            {/* Trạng thái đơn — breakdown + filter */}
            {(data.byStatus?.length ?? 0) > 0 ? (
              <div className="mt-4">
                <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-ink-tertiary">
                  Trạng thái đơn {statusFilter ? `· đang lọc: ${statusLabel(statusFilter)}` : ''}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setStatusFilter('')} className={chipCls(statusFilter === '')}>
                    Tất cả
                    <span className="rounded bg-ink-tertiary/15 px-1.5 py-0.5 tabular-nums">
                      {nf.format(data.byStatus.reduce((acc, s) => acc + s.orderCount, 0))}
                    </span>
                  </button>
                  {data.byStatus.map((s) => (
                    <button
                      key={s.status}
                      type="button"
                      onClick={() => setStatusFilter(s.status === statusFilter ? '' : s.status)}
                      className={chipCls(statusFilter === s.status)}
                      title={`${nf.format(s.quantity)} sp · ${formatMoney(s.totalCost)}`}
                    >
                      {statusLabel(s.status)}
                      <span className="rounded bg-ink-tertiary/15 px-1.5 py-0.5 tabular-nums">{nf.format(s.orderCount)}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Toolbar */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={tab === 'product' ? 'Tìm mã / tên sản phẩm…' : 'Tìm user / email / sản phẩm…'}
                  className="pl-8"
                />
              </div>
              {tab === 'product' ? (
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as ProductSortKey)}
                  className="h-9 rounded-md border border-border bg-surface-raised px-2 text-sm text-ink-secondary"
                >
                  <option value="quantity">Sắp theo số lượng</option>
                  <option value="totalCost">Sắp theo total cost</option>
                  <option value="name">Sắp theo tên</option>
                </select>
              ) : null}
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-surface-raised px-3 text-sm font-medium text-ink-secondary hover:bg-surface-subtle"
              >
                <Download size={15} /> Export CSV
              </button>
            </div>

            <Tabs value={tab} onValueChange={(v) => setTab(v as 'product' | 'user' | 'financial')} className="mt-3">
              <TabsList>
                <TabsTrigger value="product">
                  <Package size={15} className="mr-1.5" /> Theo sản phẩm ({data.byProduct.length})
                </TabsTrigger>
                <TabsTrigger value="user">
                  <Users size={15} className="mr-1.5" /> Theo người dùng ({data.byUser.length})
                </TabsTrigger>
                <TabsTrigger value="financial">
                  <Wallet size={15} className="mr-1.5" /> Tài chính
                </TabsTrigger>
              </TabsList>

              {/* ---- Theo sản phẩm ---- */}
              <TabsContent value="product" className="mt-3">
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-sm">
                    <thead className="bg-surface-subtle text-left text-xs uppercase tracking-wide text-ink-tertiary">
                      <tr>
                        <th className="px-3 py-2 font-medium">#</th>
                        <th className="px-3 py-2 font-medium">Sản phẩm</th>
                        <th className="px-3 py-2 text-right font-medium">Số đơn</th>
                        <th className="px-3 py-2 text-right font-medium">Số lượng</th>
                        <th className="px-3 py-2 text-right font-medium">% SL</th>
                        <th className="px-3 py-2 text-right font-medium">Total cost</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.map((p, i) => (
                        <tr key={p.productCode} className="border-t border-border/60">
                          <td className="px-3 py-2 text-ink-tertiary">{i + 1}</td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2.5">
                              {p.mockupThumb ? (
                                <ImagePeek src={p.mockupThumb} alt={p.productTitle} size={36} className="shrink-0 rounded-md border border-border" />
                              ) : (
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface-subtle text-ink-tertiary">
                                  <Package size={15} />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="truncate font-medium text-ink-primary">{p.productTitle}</div>
                                <div className="truncate text-xs text-ink-tertiary">{p.productCode}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right text-ink-secondary">{nf.format(p.orderCount ?? 0)}</td>
                          <td className="px-3 py-2 text-right font-medium text-ink-primary">{nf.format(p.quantity)}</td>
                          <td className="px-3 py-2 text-right text-ink-tertiary">{pct(p.quantity, totalQuantity)}%</td>
                          <td className="px-3 py-2 text-right text-ink-secondary">{formatMoney(p.totalCost)}</td>
                        </tr>
                      ))}
                      {filteredProducts.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-3 py-6 text-center text-ink-tertiary">
                            Không tìm thấy sản phẩm khớp.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </TabsContent>

              {/* ---- Theo người dùng ---- */}
              <TabsContent value="user" className="mt-3">
                <div className="space-y-2">
                  {filteredUsers.map((u) => {
                    const key = u.userId ?? u.userEmail ?? 'unknown';
                    const isOpen = Boolean(expanded[key]);
                    return (
                      <div key={key} className="rounded-xl border border-border">
                        <button
                          type="button"
                          onClick={() => toggleUser(key)}
                          className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-surface-subtle"
                        >
                          {isOpen ? <ChevronDown size={16} className="text-ink-tertiary" /> : <ChevronRight size={16} className="text-ink-tertiary" />}
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-medium text-ink-primary">{u.userName || u.userEmail || 'Không rõ user'}</div>
                            {u.userEmail ? <div className="truncate text-xs text-ink-tertiary">{u.userEmail}</div> : null}
                          </div>
                          <Badge variant="secondary">{nf.format(u.productTypeCount)} loại</Badge>
                          <div className="w-16 text-right text-sm text-ink-secondary">{nf.format(u.orderCount)} đơn</div>
                          <div className="w-20 text-right text-sm font-medium text-ink-primary">{nf.format(u.quantity)} sp</div>
                          <div className="w-24 text-right text-sm text-ink-secondary">{formatMoney(u.totalCost)}</div>
                          <div className="w-24 text-right text-sm text-ink-tertiary">{u.hasBaseCost ? formatMoney(u.baseCost) : '—'}</div>
                        </button>
                        {isOpen ? (
                          <div className="overflow-x-auto border-t border-border/60">
                            <table className="w-full text-sm">
                              <thead className="bg-surface-subtle/60 text-left text-xs uppercase tracking-wide text-ink-tertiary">
                                <tr>
                                  <th className="px-3 py-1.5 font-medium">Sản phẩm</th>
                                  <th className="px-3 py-1.5 text-right font-medium">Số đơn</th>
                                  <th className="px-3 py-1.5 text-right font-medium">Số lượng</th>
                                  <th className="px-3 py-1.5 text-right font-medium">Total cost</th>
                                </tr>
                              </thead>
                              <tbody>
                                {u.products.map((p) => {
                                  const thumb = productMockups.get(p.productCode);
                                  return (
                                  <tr key={p.productCode} className="border-t border-border/40">
                                    <td className="px-3 py-1.5">
                                      <div className="flex items-center gap-2">
                                        {thumb ? (
                                          <ImagePeek src={thumb} alt={p.productTitle} size={28} className="shrink-0 rounded border border-border" />
                                        ) : (
                                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-border bg-surface-subtle text-ink-tertiary">
                                            <Package size={13} />
                                          </div>
                                        )}
                                        <span className="min-w-0">
                                          <span className="font-medium text-ink-secondary">{p.productTitle}</span>
                                          <span className="ml-1.5 text-xs text-ink-tertiary">{p.productCode}</span>
                                        </span>
                                      </div>
                                    </td>
                                    <td className="px-3 py-1.5 text-right text-ink-secondary">{nf.format(p.orderCount ?? 0)}</td>
                                    <td className="px-3 py-1.5 text-right text-ink-primary">{nf.format(p.quantity)}</td>
                                    <td className="px-3 py-1.5 text-right text-ink-secondary">{formatMoney(p.totalCost)}</td>
                                  </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                  {filteredUsers.length === 0 ? (
                    <div className="rounded-xl border border-border px-3 py-6 text-center text-ink-tertiary">Không tìm thấy user khớp.</div>
                  ) : null}
                </div>
              </TabsContent>

              {/* ---- Tài chính ---- */}
              <TabsContent value="financial" className="mt-3">
                {data.financial ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      <SummaryCard label="Tổng item" value={nf.format(data.financial.totalItem)} />
                      <SummaryCard label="Tổng doanh thu" value={formatMoney(data.financial.revenue)} />
                      <SummaryCard label="Tổng tiền refund" value={formatMoney(data.financial.refundAmount)} />
                      <SummaryCard
                        label="Tổng tiền cancel"
                        value={formatMoney(data.financial.cancelAmount)}
                        hint="chỉ tham khảo, không trừ net profit"
                      />
                      <SummaryCard label="Tổng cost (factory)" value={formatMoney(data.financial.cost)} />
                      <SummaryCard
                        label="Net profit"
                        value={
                          <span className={data.financial.netProfit < 0 ? 'text-destructive' : undefined}>
                            {formatMoney(data.financial.netProfit)}
                          </span>
                        }
                        hint={`Margin ${data.financial.marginPercent}%`}
                      />
                      <SummaryCard label="Cost ratio" value={`${data.financial.costRatioPercent}%`} />
                      <div className="rounded-xl border border-border bg-surface-raised px-4 py-3">
                        <div className="text-xs font-medium uppercase tracking-wide text-ink-tertiary">Đơn thiếu basecost</div>
                        {data.financial.missingBaseCostCount > 0 ? (
                          <button
                            type="button"
                            onClick={onFilterMissingBaseCost}
                            className="mt-1 text-xl font-semibold text-primary-600 underline-offset-2 hover:underline dark:text-primary-400"
                          >
                            {nf.format(data.financial.missingBaseCostCount)}
                          </button>
                        ) : (
                          <div className="mt-1 text-xl font-semibold text-ink-primary">0</div>
                        )}
                        {data.financial.missingBaseCostByStatus.length > 0 ? (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {data.financial.missingBaseCostByStatus.map((s) => (
                              <span
                                key={s.status}
                                className="rounded bg-ink-tertiary/15 px-1.5 py-0.5 text-xs text-ink-tertiary"
                              >
                                {statusLabel(s.status)}: {nf.format(s.orderCount)}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-ink-tertiary">
                        Cost theo Provider / Factory
                      </div>
                      <div className="overflow-x-auto rounded-xl border border-border">
                        <table className="w-full text-sm">
                          <thead className="bg-surface-subtle text-left text-xs uppercase tracking-wide text-ink-tertiary">
                            <tr>
                              <th className="px-3 py-2 font-medium">Provider</th>
                              <th className="px-3 py-2 text-right font-medium">Số đơn</th>
                              <th className="px-3 py-2 text-right font-medium">Tổng cost</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.financial.costByProvider.map((p) => (
                              <tr key={p.providerId ?? 'unknown'} className="border-t border-border/60">
                                <td className="px-3 py-2 text-ink-primary">{p.providerName}</td>
                                <td className="px-3 py-2 text-right text-ink-secondary">{nf.format(p.orderCount)}</td>
                                <td className="px-3 py-2 text-right font-medium text-ink-primary">{formatMoney(p.totalCost)}</td>
                              </tr>
                            ))}
                            {data.financial.costByProvider.length === 0 ? (
                              <tr>
                                <td colSpan={3} className="px-3 py-6 text-center text-ink-tertiary">
                                  Chưa có đơn nào có basecost trong khoảng/filter đang chọn.
                                </td>
                              </tr>
                            ) : null}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-32 items-center justify-center text-sm text-ink-tertiary">Không có dữ liệu tài chính.</div>
                )}
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </Modal>
  );
}

import { Segmented } from '@/components/compat';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  ClipboardList,
  CircleDollarSign,
  ShoppingBag,
  Layers,
  Package,
  WalletCards,
  Inbox,
} from '@/components/icons';
import React, { useEffect, useRef, useState } from 'react';
import dayjs from 'dayjs';
import type { OrderStatus } from 'shared';
import { OrderStatisticChartType, OrderStatus as OrderStatusEnum, RoleType, TransactionStatus } from 'shared';
import { Button } from '@/components/ui/button';
import { PageShell } from '@/components/shell/PageShell';
import { PATHS } from '@/constants/paths';
import { cn } from '@/utils';

import { useAuthStore } from '../../store/authStore';
import { RepositoryRemote } from '../../services';
import TopSellingProductsTable from '../../components/home/top-selling-product/Table';
import { PeriodRangeBar } from '@/components/home/PeriodRangeBar';
import { handleAxiosError, upperCaseFistChar } from '../../utils';

const chartOptions = [
  { label: 'Year', value: OrderStatisticChartType.Year },
  { label: 'Quarter', value: OrderStatisticChartType.ThreeMonth },
  { label: 'Month', value: OrderStatisticChartType.Month },
  { label: 'Week', value: OrderStatisticChartType.Week },
];

export type RangeValueType<DateType> = [start: DateType | null | undefined, end: DateType | null | undefined];

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

const nf = new Intl.NumberFormat('en-US');
const fmtCount = (n?: number | string) => nf.format(Number(n || 0));
const fmtMoney = (n?: number | string) => `$${nf.format(Number(n || 0))}`;
const fmtMoney2 = (n: number) =>
  `$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/* ------------------------------------------------------------------ */
/* Order-status donut palette (Apple system colors)                    */
/* ------------------------------------------------------------------ */

const STATUS_META: { key: OrderStatus; label: string; color: string }[] = [
  { key: OrderStatusEnum.Pending, label: 'Pending', color: '#FF9F0A' },
  { key: OrderStatusEnum.Processing, label: 'Processing', color: '#0071E3' },
  { key: OrderStatusEnum.InProduction, label: 'In Production', color: '#5E5CE6' },
  { key: OrderStatusEnum.InTransit, label: 'In Transit', color: '#32ADE6' },
  { key: OrderStatusEnum.Delivered, label: 'Delivered', color: '#34C759' },
  { key: OrderStatusEnum.Completed, label: 'Completed', color: '#248A3D' },
];

/* ------------------------------------------------------------------ */
/* Bento tiles (R7 — upgrate/hasaprint-redesign-plan.md)               */
/* ------------------------------------------------------------------ */

const tile = 'rounded-[22px] bg-surface-raised shadow-card';

function KpiTile({ label, value, icon, tint }: { label: string; value: React.ReactNode; icon: React.ReactNode; tint: string }) {
  return (
    <div className={cn(tile, 'flex min-h-[124px] flex-col justify-between p-5')}>
      <span className={cn('flex', tint)}>{icon}</span>
      <div className="min-w-0">
        <p className="truncate text-[28px] font-bold leading-none tracking-[-0.02em] tabular-nums text-ink-primary">{value}</p>
        <p className="mt-1.5 truncate text-[13px] text-ink-secondary">{label}</p>
      </div>
    </div>
  );
}

function BalanceTile({ balance, totalSpent, className }: { balance: number; totalSpent?: number; className?: string }) {
  const isDebt = balance < 0;
  return (
    <div className={cn(tile, 'relative flex min-h-[264px] flex-col justify-between overflow-hidden p-7 md:p-8', className)}>
      {/* quầng xanh mờ góc phải — chỉ trang trí */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_100%_0%,rgba(41,151,255,0.16),transparent_55%)]" />
      <div className="relative">
        <p className="text-[17px] font-semibold text-ink-primary">Balance</p>
        <p
          className={cn(
            'mt-3 text-[48px] font-bold leading-none tracking-[-0.03em] tabular-nums md:text-[56px]',
            isDebt ? 'text-[#D70015] dark:text-[#FF6961]' : 'text-ink-primary',
          )}
        >
          {isDebt ? '-' : ''}
          {fmtMoney2(balance)}
        </p>
        <p className="mt-3 text-[14px] text-ink-secondary">
          {isDebt ? 'Your balance is negative. Top up to keep orders moving.' : 'Available for new orders.'}
        </p>
      </div>
      <div className="relative mt-8 flex flex-wrap items-center justify-between gap-3">
        <Button asChild>
          <Link to={PATHS.TOPUPS}>
            Top up
            <ArrowRight size={16} />
          </Link>
        </Button>
        <p className="text-[13px] text-ink-tertiary">
          Total spent <span className="font-semibold tabular-nums text-ink-secondary">{fmtMoney(totalSpent)}</span>
        </p>
      </div>
    </div>
  );
}

function SectionTile({
  title,
  subtitle,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(tile, 'p-6 md:p-7', className)}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[21px] font-semibold tracking-[-0.02em] text-ink-primary">{title}</h3>
          {subtitle && <p className="mt-0.5 text-[13px] text-ink-tertiary">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="flex h-[280px] flex-col items-center justify-center gap-2 text-ink-tertiary">
      <Inbox className="h-8 w-8 opacity-60" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Chart tooltips                                                      */
/* ------------------------------------------------------------------ */

const tooltipShell =
  'rounded-xl border border-black/[0.06] bg-popover px-3.5 py-2.5 text-popover-foreground shadow-pop dark:border-white/[0.08]';

function LineTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className={tooltipShell}>
      <p className="text-sm font-medium text-ink-primary">{label}</p>
      <ul className="mt-1 space-y-1">
        {payload.map((item: any, key: number) => (
          <li key={key} className="flex items-center gap-2 text-sm text-ink-secondary">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
            {`${upperCaseFistChar(item.name)}: `}
            <span className="font-semibold tabular-nums text-ink-primary">{fmtCount(item.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DonutTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className={tooltipShell}>
      <p className="flex items-center gap-2 text-sm text-ink-secondary">
        <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: p.payload.color }} />
        {p.name}
        <span className="font-semibold tabular-nums text-ink-primary">{fmtCount(p.value)}</span>
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Home() {
  const [orderStatistic, setOrderStatistic] = useState<
    | (Record<OrderStatus, number> & {
      total: number;
      totalItem: number;
      totalQuantity: number;
      totalMoney: number;
    })
    | null
  >(null);
  const [orderStatisticChart, setOrderStatisticChart] = useState<any>([]);
  const [productStatistic, setProductStatistic] = useState<any>({});
  const [transactionStatistic, setTransactionStatistic] = useState<any>({});
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { profile } = useAuthStore();

  const to = searchParams.get('to') || dayjs().endOf('month').format('YYYY-MM-DD');
  const from = searchParams.get('from') || dayjs().startOf('month').format('YYYY-MM-DD');
  const storeId = searchParams.get('storeId') || '';
  const chart = searchParams.get('type') || OrderStatisticChartType.Month;

  const updateSearchParams = (key: string, value: string) => {
    if (!value) {
      searchParams.delete(key);
      setSearchParams({ ...Object.fromEntries(searchParams) });
    } else {
      setSearchParams({ ...Object.fromEntries(searchParams), [key]: value });
    }
  };

  const getQuery = (params?: any) => {
    const paramsPrimary = { from, to, storeId, chart };
    const query = { ...paramsPrimary, ...params };

    return (
      `?${query.from ? `&from=${query.from}` : ''}` +
      `${query.to ? `&to=${query.to}` : ''}` +
      `${query.storeId ? `&storeId=${query.storeId}` : ''}` +
      `${query.providerCode ? `&providerCode=${query.providerCode}` : ''}` +
      `${query.chart ? `&type=${query.chart}` : ''}`
    );
  };

  const fetchStatisticOrders = async (query: string) => {
    try {
      const resp = await RepositoryRemote.order.getStatisticOrders(query);
      setOrderStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchStatisticOrdersChart = async (query: string) => {
    try {
      const resp = await RepositoryRemote.order.getStatisticOrdersChart(query);
      setOrderStatisticChart(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchStatisticProduct = async (query: string) => {
    try {
      const resp = await RepositoryRemote.product.statisticProducts(query);
      setProductStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchStatisticTransaction = async (query: string) => {
    const querySubmit = `${query}&status=${TransactionStatus.Pending}`;
    try {
      const resp = await RepositoryRemote.transactions.getStatistics(querySubmit);
      setTransactionStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const lastFetchedSearch = useRef<string | null>(null);
  const hasFetchedInitial = useRef(false);

  useEffect(() => {
    if (lastFetchedSearch.current === location.search) return;
    lastFetchedSearch.current = location.search;
    fetchStatisticOrders(getQuery());
    fetchStatisticOrdersChart(getQuery());
  }, [location.search]);

  useEffect(() => {
    if (hasFetchedInitial.current) return;
    hasFetchedInitial.current = true;
    fetchStatisticProduct(getQuery());
    fetchStatisticTransaction(getQuery());
  }, []);

  const handleChangeChart = (event: string) => {
    updateSearchParams('type', event);
  };

  const handlePeriodChange = (nextFrom: string, nextTo: string) => {
    setSearchParams({ ...Object.fromEntries(searchParams), from: nextFrom, to: nextTo });
  };

  const role = profile?.role?.name as RoleType | undefined;
  const isManager = (role === RoleType.Admin || role === RoleType.SuperAdmin) || role === RoleType.Manager;

  const kpis = [
    { label: 'All Orders', value: fmtCount(orderStatistic?.total), icon: <ClipboardList size={22} />, tint: 'text-primary-600 dark:text-primary-400' },
    { label: 'Revenue', value: fmtMoney(orderStatistic?.totalMoney), icon: <CircleDollarSign size={22} />, tint: 'text-[#34C759]' },
    { label: 'All Items', value: fmtCount(orderStatistic?.totalItem), icon: <ShoppingBag size={22} />, tint: 'text-[#5E5CE6] dark:text-[#7D7AFF]' },
    { label: 'Quantity', value: fmtCount(orderStatistic?.totalQuantity), icon: <Layers size={22} />, tint: 'text-[#32ADE6]' },
    { label: 'Products', value: fmtCount(productStatistic.total), icon: <Package size={22} />, tint: 'text-[#FF9F0A]' },
    { label: 'Pending Topups', value: fmtCount(transactionStatistic.total), icon: <WalletCards size={22} />, tint: 'text-[#FF375F]' },
  ];

  const statusData = STATUS_META.map((m) => ({
    name: m.label,
    value: orderStatistic?.[m.key] || 0,
    color: m.color,
  })).filter((d) => d.value > 0);
  const statusTotal = statusData.reduce((sum, d) => sum + d.value, 0);

  const hour = new Date().getHours();
  const daypart = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  const givenName = profile?.fullName?.trim().split(' ').pop();

  return (
    <PageShell
      title={`Good ${daypart}${givenName ? `, ${givenName}` : ''}.`}
      description="Your studio at a glance — orders, revenue, and what's moving right now."
      filters={<PeriodRangeBar from={from} to={to} onChange={handlePeriodChange} />}
      contentClassName="gap-4"
    >
      {/* Hàng 1: số dư + lưới KPI */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <BalanceTile balance={profile?.balance ?? 0} totalSpent={profile?.totalSpent} className="lg:col-span-5" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:col-span-7">
          {kpis.map((k) => (
            <KpiTile key={k.label} {...k} />
          ))}
        </div>
      </div>

      {/* Hàng 2: tăng trưởng + phân bố trạng thái */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <SectionTile
          title="Order Growth"
          subtitle="Orders placed over the selected period"
          className="min-w-0 lg:col-span-8"
          action={<Segmented size="small" options={chartOptions} value={chart} onChange={handleChangeChart} />}
        >
          {orderStatisticChart?.length ? (
            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={orderStatisticChart} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="orderGrowthFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0071E3" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#0071E3" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="rgba(142,142,147,0.2)" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#8E8E93', fontSize: 12 }} minTickGap={16} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8E8E93', fontSize: 12 }} allowDecimals={false} />
                <Tooltip cursor={{ stroke: '#86BFFF', strokeWidth: 1 }} content={<LineTooltip />} />
                <Area
                  type="monotone"
                  dataKey="orders"
                  stroke="#0071E3"
                  strokeWidth={2}
                  fill="url(#orderGrowthFill)"
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff', fill: '#0071E3' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart label="No order data for this period" />
          )}
        </SectionTile>

        <SectionTile title="Status Mix" subtitle="Distribution across key statuses" className="lg:col-span-4">
          {statusData.length ? (
            <div className="flex flex-col items-center gap-6">
              <div className="relative h-[200px] w-[200px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={72}
                      outerRadius={96}
                      paddingAngle={2}
                      cornerRadius={4}
                      stroke="none"
                    >
                      {statusData.map((d) => (
                        <Cell key={d.name} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<DonutTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[32px] font-bold leading-none tracking-[-0.02em] tabular-nums text-ink-primary">
                    {fmtCount(statusTotal)}
                  </span>
                  <span className="mt-1 text-[13px] text-ink-secondary">Orders</span>
                </div>
              </div>
              <ul className="w-full space-y-2.5">
                {statusData.map((d) => (
                  <li key={d.name} className="flex items-center gap-3 text-[14px]">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
                    <span className="truncate text-ink-secondary">{d.name}</span>
                    <span className="ml-auto font-semibold tabular-nums text-ink-primary">{fmtCount(d.value)}</span>
                    <span className="w-10 text-right text-[12px] tabular-nums text-ink-tertiary">
                      {statusTotal ? Math.round((d.value / statusTotal) * 100) : 0}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <EmptyChart label="No status data for this period" />
          )}
        </SectionTile>
      </div>

      {isManager && (
        <SectionTile title="Top Selling Products" subtitle="Best performers in this period">
          <TopSellingProductsTable query={getQuery()} />
        </SectionTile>
      )}
    </PageShell>
  );
}

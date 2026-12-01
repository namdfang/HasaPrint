import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowLeftRight,
  CircleDashed,
  CircleDollarSign,
  ClipboardList,
  Factory,
  Inbox,
  Layers,
  Package,
  PackageSearch,
  ShoppingBag,
  Truck,
  Wallet,
  WalletCards,
  WalletMinimal,
} from '@/components/icons';
import type { Department, OrderStatus, Provider, Store } from 'shared';
import { OrderStatisticChartType, TransactionStatus } from 'shared';
import { Button, Select } from '@/components/compat';
import { PageShell } from '@/components/shell/PageShell';
import { Surface } from '@/components/ui/Surface';
import { StatCard } from '@/components/ui/StatCard';
import { Skeleton, StatCardSkeleton } from '@/components/ui/Skeleton';

import { useAuthStore } from '../../store/authStore';
import { RepositoryRemote } from '../../services';
import { PeriodRangeBar } from '@/components/home/PeriodRangeBar';
import { OrderStatusSummary } from '@/components/home/OrderStatusSummary';
import OrderStatsRangePieChart from '@/components/home/order-stats-range/PieChart';
import OrderStatsStackedBarChart from '@/components/home/order-stats-range/StackedBarChart';
import OrderCountByProviderChart from '../../components/home/order-by-provider/BarChart';
import TopSellingProductsPieChart from '../../components/home/top-selling-product/PieChart';
import TopSellingProductsTable from '../../components/home/top-selling-product/Table';
import TotalPaidOrdersByDayChart from '../../components/home/total-paid-orders-by-day/LineChart';
import { cn, handleAxiosError, upperCaseFistChar } from '../../utils';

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

/* ------------------------------------------------------------------ */
/* Presentational building blocks                                      */
/* ------------------------------------------------------------------ */

interface MiniStatProps {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  accent: string;
  loading?: boolean;
}

function MiniStat({ label, value, icon, accent, loading }: MiniStatProps) {
  return (
    <div className="flex flex-1 items-center gap-3 px-5 py-4">
      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', accent)}>{icon}</span>
      <div className="min-w-0">
        <p className="text-micro font-bold uppercase tracking-wider text-ink-tertiary">{label}</p>
        {loading ? (
          <Skeleton className="mt-1.5 h-5 w-16" />
        ) : (
          <p className="truncate text-lg font-bold tabular-nums text-ink-primary">{value}</p>
        )}
      </div>
    </div>
  );
}

function StatStrip({ children }: { children: React.ReactNode }) {
  return (
    <Surface
      variant="raised"
      padding="none"
      className="flex flex-col divide-y divide-surface-border sm:grid sm:grid-cols-2 sm:divide-y-0 lg:flex lg:flex-row lg:divide-x"
    >
      {children}
    </Surface>
  );
}

function SectionCard({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Surface variant="raised" padding="lg" className={className}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="min-w-0 text-base font-semibold text-ink-primary">{title}</h3>
        {action}
      </div>
      {children}
    </Surface>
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
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: item.color || item.fill }} />
            {`${upperCaseFistChar(item.name)}: `}
            <span className="font-semibold tabular-nums text-ink-primary">{fmtCount(item.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Home() {
  const today = new Date();
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 7);
  const [stores, setStores] = useState<Store[]>([]);
  const [storeOptions, setStoreOptions] = useState<any>([{ label: 'All stores', value: '' }]);
  const [providers, setProviders] = useState<Provider[]>([{ label: 'All providers', value: '' }]);
  const [departments, setDepartments] = useState<Department[]>([{ label: 'All departments', value: '' }]);
  const [departmentChart, setDepartmentChart] = useState<{ name: string; orders: number }[]>([]);
  const [departmentStatistic, setDepartmentStatistic] = useState<{ _id: string; count: string }[]>([]);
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
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [chartLoading, setChartLoading] = useState(true);
  const [productLoading, setProductLoading] = useState(true);
  const [transactionLoading, setTransactionLoading] = useState(true);
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { profile } = useAuthStore();

  const to = searchParams.get('to') || today.toISOString().slice(0, 10);
  const from = searchParams.get('from') || sevenDaysAgo.toISOString().slice(0, 10);
  const storeId = searchParams.get('storeId') || '';
  const chart = searchParams.get('type') || OrderStatisticChartType.Month;
  const providerId = searchParams.get('providerId') || '';
  const departmentId = searchParams.get('departmentId') || '';

  const [params, setParams] = useState({
    storeId: storeId || '',
    chart: chart || '',
    providerId: providerId || '',
    departmentId: departmentId || '',
  });

  const updateSearchParams = (key: string, value: string) => {
    if (!value) {
      searchParams.delete(key);
      setSearchParams({ ...Object.fromEntries(searchParams) });
    } else {
      setSearchParams({ ...Object.fromEntries(searchParams), [key]: value });
    }
  };

  const getQuery = (params?: any) => {
    const paramsPrimary = { from, to, storeId, chart, providerId, departmentId };
    const query = { ...paramsPrimary, ...params };

    return (
      `?${query.from ? `&from=${query.from}` : ''}` +
      `${query.to ? `&to=${query.to}` : ''}` +
      `${query.storeId ? `&storeId=${query.storeId}` : ''}` +
      `${query.providerId ? `&providerId=${query.providerId}` : ''}` +
      `${query.departmentId ? `&departmentId=${query.departmentId}` : ''}` +
      `${query.chart ? `&type=${query.chart}` : ''}`
    );
  };

  const fetchStatisticOrders = async (query: string) => {
    try {
      const resp = await RepositoryRemote.order.getStatisticOrders(query);
      setOrderStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setOrdersLoading(false);
    }
  };

  const fetchStatisticOrdersChart = async (query: string) => {
    try {
      const resp = await RepositoryRemote.order.getStatisticOrdersChart(query);
      setOrderStatisticChart(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setChartLoading(false);
    }
  };

  const fetchStatisticProduct = async (query: string) => {
    try {
      const resp = await RepositoryRemote.product.statisticProducts(query);
      setProductStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setProductLoading(false);
    }
  };

  const fetchStatisticTransaction = async (query: string) => {
    const querySubmit = `${query}&status=${TransactionStatus.Pending}`;
    try {
      const resp = await RepositoryRemote.transactions.getStatistics(querySubmit);
      setTransactionStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setTransactionLoading(false);
    }
  };

  const fetchAllStores = async (query: string) => {
    try {
      const resp = await RepositoryRemote.stores.getAllStores(query);
      setStores(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchAllProviders = async () => {
    try {
      const resp = await RepositoryRemote.providers.getProviders('?page=1&limit=100');
      const options = resp?.data.data.map((item: any) => ({ label: item.name, value: item._id }));
      setProviders([...providers, ...options]);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchAllDepartments = async () => {
    try {
      const resp = await RepositoryRemote.departments.getDepartments('?page=1&limit=100');
      const options = resp?.data.data.map((item: any) => ({ label: item.name, value: item._id }));
      setDepartments([...departments, ...options]);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchOrdersDepartmentStatistic = async (query: string) => {
    try {
      const resp = await RepositoryRemote.order.getStatisticDepartments(query);
      setDepartmentStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const lastFetchedSearch = useRef<string | null>(null);
  const hasFetchedInitial = useRef(false);

  useEffect(() => {
    if (storeOptions.length === 1) {
      const options = stores?.map((store: any) => ({ label: store.name, value: store._id }));
      setStoreOptions([...storeOptions, ...options]);
    }
  }, [stores]);

  useEffect(() => {
    if (lastFetchedSearch.current === location.search) return;
    lastFetchedSearch.current = location.search;
    fetchStatisticOrders(getQuery());
    fetchStatisticOrdersChart(getQuery());
    fetchOrdersDepartmentStatistic(getQuery());
  }, [location.search]);

  useEffect(() => {
    if (hasFetchedInitial.current) return;
    hasFetchedInitial.current = true;
    fetchAllStores(getQuery());
    fetchStatisticProduct(getQuery());
    fetchStatisticTransaction(getQuery());
    fetchAllDepartments();
    fetchAllProviders();
    fetchOrdersDepartmentStatistic(getQuery());
  }, []);

  // Update department chart when data changes
  useEffect(() => {
    if (departments.length > 1 && departmentStatistic.length > 0) {
      setDepartmentChart(
        departments
          .filter((d: any) => typeof d.name === 'string' && d.value)
          .map((department: any) => {
            const statistic = departmentStatistic.find((item) => item._id === department.label);
            const orders = statistic && typeof statistic?.count === 'number' ? statistic.count : 0;
            return { name: department.label, orders };
          }),
      );
    }
  }, [departments, departmentStatistic]);

  const handleChangeStoreId = (event: string) => {
    setParams({ ...params, storeId: event });
    updateSearchParams('storeId', event);
  };

  const handleChangeProviderId = (event: string) => {
    setParams({ ...params, providerId: event });
    updateSearchParams('providerId', event);
  };

  const handleChangeDepartmentId = (event: string) => {
    setParams({ ...params, departmentId: event });
    updateSearchParams('departmentId', event);
  };

  const handleChangeChart = (event: string) => {
    setParams({ ...params, chart: event });
    updateSearchParams('type', event);
  };

  const handlePeriodChange = (nextFrom: string, nextTo: string) => {
    setSearchParams({ ...Object.fromEntries(searchParams), from: nextFrom, to: nextTo });
  };

  const [showAllStats, setShowAllStats] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus | null>(null);

  const heroStats = [
    { label: 'All Orders', value: fmtCount(orderStatistic?.total), icon: <ClipboardList size={18} /> },
    { label: 'Total Money', value: fmtMoney(orderStatistic?.totalMoney), icon: <CircleDollarSign size={18} /> },
    { label: 'All Items', value: fmtCount(orderStatistic?.totalItem), icon: <ShoppingBag size={18} /> },
    { label: 'Quantity', value: fmtCount(orderStatistic?.totalQuantity), icon: <Layers size={18} /> },
  ];

  const pipelineStats = [
    {
      label: 'Pending',
      value: fmtCount(orderStatistic?.Pending),
      icon: <CircleDashed size={18} />,
      accent: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300',
    },
    {
      label: 'Processing',
      value: fmtCount(orderStatistic?.Processing),
      icon: <PackageSearch size={18} />,
      accent: 'bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-primary-300',
    },
    {
      label: 'In Production',
      value: fmtCount(orderStatistic?.InProduction),
      icon: <Factory size={18} />,
      accent: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300',
    },
    {
      label: 'In Transit',
      value: fmtCount(orderStatistic?.InTransit),
      icon: <ArrowLeftRight size={18} />,
      accent: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300',
    },
    {
      label: 'Delivered',
      value: fmtCount(orderStatistic?.Delivered),
      icon: <Truck size={18} />,
      accent: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300',
    },
  ];

  const financeStats = [
    {
      label: 'Products',
      value: fmtCount(productStatistic.total),
      icon: <Package size={18} />,
      accent: 'bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-primary-300',
      loading: productLoading,
    },
    {
      label: 'Pending Topups',
      value: fmtCount(transactionStatistic.total),
      icon: <WalletCards size={18} />,
      accent: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300',
      loading: transactionLoading,
    },
    {
      label: 'Total Topups',
      value: fmtMoney(profile?.totalTopup),
      icon: <Wallet size={18} />,
      accent: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300',
      loading: false,
    },
    {
      label: 'Total Spent',
      value: fmtMoney(profile?.totalSpent),
      icon: <WalletMinimal size={18} />,
      accent: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300',
      loading: false,
    },
  ];

  return (
    <PageShell
      title="Dashboard"
      description="Orders, fulfillment and finances across all stores and departments"
      filters={
        <div className="flex flex-col gap-3">
          <PeriodRangeBar from={from} to={to} onChange={handlePeriodChange} />
          <div className="flex flex-wrap items-center gap-3">
            <Select
              showSearch
              filterOption={(input, option): boolean =>
                option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
              }
              placeholder="Store"
              onChange={handleChangeStoreId}
              className="w-[220px]"
              options={storeOptions}
              defaultValue={storeId}
            />
            <Select
              showSearch
              filterOption={(input, option): boolean =>
                option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
              }
              placeholder="Department"
              onChange={handleChangeDepartmentId}
              className="w-[220px]"
              options={departments}
              defaultValue={departmentId}
              value={departmentId}
            />
            <Select
              showSearch
              filterOption={(input, option): boolean =>
                option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
              }
              placeholder="Provider"
              onChange={handleChangeProviderId}
              className="w-[220px]"
              options={providers}
              defaultValue={providerId}
            />
          </div>
        </div>
      }
    >
      {/* Hero KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ordersLoading
          ? Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
          : heroStats.map((s) => <StatCard key={s.label} {...s} />)}
      </div>

      {/* Order pipeline strip */}
      <StatStrip>
        {pipelineStats.map((s) => (
          <MiniStat key={s.label} {...s} loading={ordersLoading} />
        ))}
      </StatStrip>

      {/* Catalog & wallet strip */}
      <StatStrip>
        {financeStats.map((s) => (
          <MiniStat key={s.label} {...s} />
        ))}
      </StatStrip>

      {/* Order Growth */}
      <SectionCard
        title="Order Growth"
        action={
          <Select
            showSearch
            filterOption={(input, option): boolean =>
              option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
            }
            placeholder="Filter"
            onChange={handleChangeChart}
            className="w-[160px]"
            options={chartOptions}
            defaultValue={chart}
          />
        }
      >
        {chartLoading ? (
          <Skeleton className="h-[340px] w-full" rounded="xl" />
        ) : orderStatisticChart?.length ? (
          <ResponsiveContainer width="100%" height={340}>
            <LineChart data={orderStatisticChart} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#F5F5F4" strokeDasharray="3 3" />
              <XAxis
                dataKey="name"
                axisLine={{ stroke: '#E7E5E4', strokeWidth: 1 }}
                tickLine={false}
                tick={{ fill: '#A8A29E', fontSize: 12 }}
              />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#A8A29E', fontSize: 12 }} allowDecimals={false} />
              <Tooltip cursor={{ stroke: '#E2C876', strokeWidth: 1 }} content={<LineTooltip />} />
              <Line
                type="monotone"
                dataKey="orders"
                stroke="#B8860B"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5, strokeWidth: 0, fill: '#B8860B' }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <EmptyChart label="No order data for this period" />
        )}
      </SectionCard>

      {/* Department Chart */}
      {departmentChart.length > 0 && (
        <SectionCard title="Orders by Department">
          <ResponsiveContainer width="100%" height={340}>
            <BarChart data={departmentChart} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#F5F5F4" strokeDasharray="3 3" />
              <XAxis
                dataKey="name"
                axisLine={{ stroke: '#E7E5E4', strokeWidth: 1 }}
                tickLine={false}
                tick={{ fill: '#A8A29E', fontSize: 12 }}
              />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#A8A29E', fontSize: 12 }} allowDecimals={false} />
              <Tooltip cursor={{ fill: 'rgba(184, 134, 11, 0.06)' }} content={<LineTooltip />} />
              <Bar dataKey="orders" fill="#B8860B" radius={[6, 6, 0, 0]} maxBarSize={44} />
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>
      )}

      {/* Order Status Range */}
      <SectionCard
        title="Order Status Range"
        action={
          <Button type="primary" onClick={() => setShowAllStats(!showAllStats)} size="small">
            {showAllStats ? 'Show Details' : 'Show All'}
          </Button>
        }
      >
        {showAllStats ? (
          <OrderStatsStackedBarChart
            query={getQuery()}
            onBarClick={(status: OrderStatus) => {
              setShowAllStats(false);
              setSelectedStatus(status);
            }}
          />
        ) : (
          <OrderStatsRangePieChart
            query={getQuery()}
            selectedStatus={selectedStatus}
            onBackToAll={() => setShowAllStats(true)}
          />
        )}
      </SectionCard>

      {/* Order Status Summary */}
      <SectionCard title="Order Status Summary">
        <OrderStatusSummary />
      </SectionCard>

      {/* Top selling products */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <SectionCard title="Top Selling Products" className="xl:col-span-7">
          <TopSellingProductsTable query={getQuery()} />
        </SectionCard>

        <SectionCard title="Top Selling Products PieChart" className="xl:col-span-5">
          <TopSellingProductsPieChart query={getQuery()} />
        </SectionCard>
      </div>

      {/* Providers */}
      <SectionCard title="Order Count By Provider">
        <OrderCountByProviderChart query={getQuery()} />
      </SectionCard>

      {/* Paid orders over time */}
      <SectionCard title="Total Paid Orders By Time">
        <TotalPaidOrdersByDayChart nameYAxis="Total Amount" />
      </SectionCard>
    </PageShell>
  );
}

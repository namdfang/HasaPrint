// Dashboard seller (R17 — upgrate/hasaprint-redesign-plan.md): lời chào + mascot logo, 4 KPI, biểu đồ 30 ngày
// (Orders/Amount), "Needs attention", "Orders by status". Số liệu: 2 lần gọi /orders/statistic
// (30 ngày gần nhất + daily, và toàn thời gian cho trạng thái hiện tại).
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  CircleCheck,
  Clock,
  Factory,
  ImageOff,
  RefreshCw,
  ShoppingCart,
  Truck,
  Wallet,
} from '@/components/icons';
import { Segmented } from '@/components/compat';
import { OrderStatus, RoleType } from 'shared';
import { PageShell } from '@/components/shell/PageShell';
import { PATHS } from '@/constants/paths';

import { useAuthStore } from '../../store/authStore';
import { RepositoryRemote } from '../../services';
import TopSellingProductsTable from '../../components/home/top-selling-product/Table';
import LogoMark from '../../assets/images/hasaprint-mark.svg';
import LogoMarkDark from '../../assets/images/hasaprint-mark-dark.svg';
import { cn, handleAxiosError } from '../../utils';

type Counts = Record<string, number>;
interface DailyStat {
  date: string;
  orders: number;
  amount: number;
}

const nf = new Intl.NumberFormat('en-US');
const fmtCount = (n?: number) => nf.format(Number(n || 0));
const fmtMoney = (n?: number) =>
  `${Number(n || 0) < 0 ? '-' : ''}$${Math.abs(Number(n || 0)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const sum = (counts: Counts | null, statuses: OrderStatus[]) =>
  statuses.reduce((acc, s) => acc + (counts?.[s] || 0), 0);

/* ------------------------------------------------------------------ */
/* Nhóm trạng thái (khớp các tab của All Orders)                       */
/* ------------------------------------------------------------------ */

const IN_PRODUCTION: OrderStatus[] = [
  OrderStatus.InProduction,
  OrderStatus.Produced,
  OrderStatus.Packaging,
  OrderStatus.PickupReady,
  OrderStatus.ShipOut,
  OrderStatus.ShipmentReceived,
  OrderStatus.Manifest,
  OrderStatus.USArrival,
  OrderStatus.CarrierReceived,
  OrderStatus.Pickup,
];
const IN_TRANSIT: OrderStatus[] = [
  OrderStatus.PickedUp,
  OrderStatus.PreTransit,
  OrderStatus.InTransit,
  OrderStatus.OutForDelivery,
  OrderStatus.PartiallyDelivered,
  OrderStatus.TrackingHold,
];

const STATUS_GROUPS: { label: string; color: string; link: OrderStatus; statuses: OrderStatus[] }[] = [
  { label: 'Pending', color: '#FF9F0A', link: OrderStatus.Pending, statuses: [OrderStatus.Pending, OrderStatus.Created, OrderStatus.Imported] },
  { label: 'Processing', color: '#0071E3', link: OrderStatus.Processing, statuses: [OrderStatus.Processing] },
  { label: 'In production', color: '#5E5CE6', link: OrderStatus.InProduction, statuses: IN_PRODUCTION },
  { label: 'In transit', color: '#32ADE6', link: OrderStatus.InTransit, statuses: IN_TRANSIT },
  { label: 'Delivered', color: '#34C759', link: OrderStatus.Delivered, statuses: [OrderStatus.Delivered, OrderStatus.Completed] },
  { label: 'On hold', color: '#FFCC00', link: OrderStatus.OnHold, statuses: [OrderStatus.OnHold] },
  { label: 'Artwork issues', color: '#FF375F', link: OrderStatus.NoArtwork, statuses: [OrderStatus.NoArtwork, OrderStatus.Unmatched, OrderStatus.ArtworkError] },
  { label: 'Canceled', color: '#8E8E93', link: OrderStatus.Canceled, statuses: [OrderStatus.Canceled, OrderStatus.Rejected] },
  { label: 'Refunded', color: '#AF52DE', link: OrderStatus.Refunded, statuses: [OrderStatus.Refunded, OrderStatus.PartiallyRefunded, OrderStatus.Returned] },
];

const ATTENTION: { label: string; hint: string; status: OrderStatus; icon: React.ReactNode }[] = [
  { label: 'Missing artwork', hint: 'Add designs so production can start', status: OrderStatus.NoArtwork, icon: <ImageOff size={16} /> },
  { label: 'Unmatched products', hint: 'Map these items to a HasaPrint product', status: OrderStatus.Unmatched, icon: <AlertTriangle size={16} /> },
  { label: 'Artwork errors', hint: 'Fix the files flagged by our team', status: OrderStatus.ArtworkError, icon: <ImageOff size={16} /> },
  { label: 'On hold', hint: 'Waiting on you before we continue', status: OrderStatus.OnHold, icon: <Clock size={16} /> },
  { label: 'Tracking on hold', hint: 'Carrier needs attention', status: OrderStatus.TrackingHold, icon: <Truck size={16} /> },
];

const ordersLink = (status: OrderStatus) => `${PATHS.ALL_ORDER}?status=${status}`;

/* ------------------------------------------------------------------ */
/* Khối giao diện                                                      */
/* ------------------------------------------------------------------ */

const card = 'rounded-[18px] border border-black/[0.06] bg-surface-raised shadow-card dark:border-white/[0.08]';

function KpiCard({
  label,
  value,
  sub,
  icon,
  tint,
  to,
}: {
  label: string;
  value: React.ReactNode;
  sub: React.ReactNode;
  icon: React.ReactNode;
  tint: string;
  to?: string;
}) {
  const body = (
    <div className={cn(card, 'flex h-full items-start justify-between gap-3 p-5 transition-all duration-300', to && 'hover:-translate-y-0.5 hover:shadow-pop')}>
      <div className="min-w-0">
        <p className="text-[13px] text-ink-secondary">{label}</p>
        <p className="mt-2 truncate text-[28px] font-bold leading-none tracking-[-0.02em] tabular-nums text-ink-primary">{value}</p>
        <p className="mt-2.5 truncate text-[12.5px] text-ink-tertiary">{sub}</p>
      </div>
      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tint)}>{icon}</span>
    </div>
  );
  return to ? (
    <Link to={to} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}

function Panel({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn(card, 'flex min-w-0 flex-col', className)}>
      <header className="flex min-h-[56px] items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-3 dark:border-white/[0.08]">
        <h2 className="text-[15px] font-semibold text-ink-primary">{title}</h2>
        {action}
      </header>
      <div className="flex-1 p-5">{children}</div>
    </section>
  );
}

function ChartTooltip({ active, payload, metric }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as DailyStat & { label: string };
  return (
    <div className="rounded-xl border border-black/[0.06] bg-popover px-3 py-2 text-popover-foreground shadow-pop dark:border-white/[0.08]">
      <p className="text-[12px] text-ink-tertiary">{dayjs(d.date).format('ddd, MMM D')}</p>
      <p className="text-[14px] font-semibold tabular-nums text-ink-primary">
        {metric === 'amount' ? fmtMoney(d.amount) : `${fmtCount(d.orders)} orders`}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Home() {
  const { profile } = useAuthStore();
  const [recent, setRecent] = useState<(Counts & { daily?: DailyStat[] }) | null>(null);
  const [current, setCurrent] = useState<Counts | null>(null);
  const [metric, setMetric] = useState<'orders' | 'amount'>('orders');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [loading, setLoading] = useState(false);

  const from = dayjs().subtract(29, 'day').format('YYYY-MM-DD');
  const to = dayjs().format('YYYY-MM-DD');

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [r, c] = await Promise.all([
        RepositoryRemote.order.getStatisticOrders(`?from=${from}&to=${to}&daily=true`),
        RepositoryRemote.order.getStatisticOrders(''),
      ]);
      setRecent(r?.data.data);
      setCurrent(c?.data.data);
      setUpdatedAt(new Date());
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // 30 ngày liên tục (ngày không có đơn = 0)
  const days = useMemo(() => {
    const byDate = new Map((recent?.daily ?? []).map((d) => [d.date, d]));
    return Array.from({ length: 30 }, (_, i) => {
      const date = dayjs(from).add(i, 'day').format('YYYY-MM-DD');
      const d = byDate.get(date);
      return { date, label: dayjs(date).format('MMM D'), orders: d?.orders ?? 0, amount: d?.amount ?? 0 };
    });
  }, [recent, from]);
  const ticks = days.filter((_, i) => (days.length - 1 - i) % 7 === 0).map((d) => d.label);

  const total30 = Number(recent?.total || 0);
  const today = days[days.length - 1]?.orders ?? 0;
  const last7 = days.slice(-7).reduce((a, d) => a + d.orders, 0);
  const amount30 = days.reduce((a, d) => a + d.amount, 0);

  const awaiting = sum(current, [OrderStatus.Processing]);
  const inProduction = sum(current, IN_PRODUCTION);
  const inTransit = sum(current, IN_TRANSIT);
  const delivered30 = sum(recent, [OrderStatus.Delivered, OrderStatus.Completed]);
  const balance = profile?.balance ?? 0;

  const attention = ATTENTION.map((a) => ({ ...a, count: current?.[a.status] || 0 })).filter((a) => a.count > 0);
  const attentionTotal = attention.reduce((a, x) => a + x.count, 0);

  const groups = STATUS_GROUPS.map((g) => ({ ...g, count: sum(current, g.statuses) }));
  const groupsTotal = groups.reduce((a, g) => a + g.count, 0);

  const role = profile?.role?.name as RoleType | undefined;
  const isManager = role === RoleType.Admin || role === RoleType.SuperAdmin || role === RoleType.Manager;

  const hour = new Date().getHours();
  const daypart = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  const bubble = !current
    ? 'Checking on your orders…'
    : balance < 0
      ? 'Your balance is negative — top up so orders keep flying.'
      : attentionTotal > 0
        ? `${fmtCount(attentionTotal)} order${attentionTotal > 1 ? 's' : ''} need${attentionTotal > 1 ? '' : 's'} you. Let's get them airborne!`
        : 'All clear! Nothing is waiting — smooth flying today.';

  return (
    <PageShell
      eyebrow={
        <span className="flex items-center gap-2.5 text-[13px] font-medium">
          {role && (
            <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-[12px] font-semibold text-primary-700 dark:bg-primary-400/15 dark:text-primary-300">
              {role}
            </span>
          )}
          <span className="text-ink-tertiary">{dayjs().format('dddd, MMMM D, YYYY')}</span>
        </span>
      }
      title={`Good ${daypart}${profile?.fullName ? `, ${profile.fullName}` : ''}`}
      actions={
        <div className="flex items-end gap-3">
          <div className="hidden items-end gap-1 md:flex">
            <p className="relative mb-6 max-w-[240px] rounded-2xl rounded-br-md border border-black/[0.06] bg-surface-raised px-3.5 py-2 text-[12.5px] leading-snug text-ink-secondary shadow-card dark:border-white/[0.08]">
              {bubble}
            </p>
            <img src={LogoMark} alt="" className="h-20 w-20 select-none dark:hidden" />
            <img src={LogoMarkDark} alt="" className="hidden h-20 w-20 select-none dark:block" />
          </div>
          <button
            type="button"
            onClick={fetchAll}
            disabled={loading}
            className="flex h-10 cursor-pointer items-center gap-2 rounded-full border border-black/[0.08] bg-surface-raised px-4 text-[13px] font-medium text-ink-primary transition-colors hover:border-primary-300 disabled:opacity-60 dark:border-white/[0.12]"
          >
            <RefreshCw size={15} className={cn(loading && 'animate-spin')} />
            {updatedAt ? `Updated ${dayjs(updatedAt).format('hh:mm A')}` : 'Loading…'}
          </button>
        </div>
      }
      contentClassName="gap-4"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Orders · 30 days"
          value={fmtCount(total30)}
          sub={`Today ${fmtCount(today)} · 7 days ${fmtCount(last7)}`}
          icon={<ShoppingCart size={19} />}
          tint="bg-primary-50 text-primary-600 dark:bg-primary-400/15 dark:text-primary-400"
          to={PATHS.ALL_ORDER}
        />
        <KpiCard
          label="In progress"
          value={fmtCount(awaiting + inProduction)}
          sub={`Awaiting production ${fmtCount(awaiting)} · In production ${fmtCount(inProduction)}`}
          icon={<Factory size={19} />}
          tint="bg-[#5E5CE6]/10 text-[#5E5CE6] dark:text-[#7D7AFF]"
          to={ordersLink(OrderStatus.InProduction)}
        />
        <KpiCard
          label="On the way"
          value={fmtCount(inTransit)}
          sub={`Delivered ${fmtCount(delivered30)} in 30 days`}
          icon={<Truck size={19} />}
          tint="bg-[#32ADE6]/10 text-[#32ADE6]"
          to={ordersLink(OrderStatus.InTransit)}
        />
        <KpiCard
          label="Balance"
          value={<span className={cn(balance < 0 && 'text-[#D70015] dark:text-[#FF6961]')}>{fmtMoney(balance)}</span>}
          sub={`Spent ${fmtMoney(Number(recent?.totalMoney || 0))} in 30 days`}
          icon={<Wallet size={19} />}
          tint="bg-[#34C759]/10 text-[#248A3D] dark:text-[#30D158]"
          to={PATHS.TOPUPS}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel
          title="Last 30 days"
          className="lg:col-span-2"
          action={
            <Segmented
              size="small"
              value={metric}
              onChange={(v: string) => setMetric(v as 'orders' | 'amount')}
              options={[
                { label: 'Orders', value: 'orders' },
                { label: 'Amount', value: 'amount' },
              ]}
            />
          }
        >
          <p className="text-[13px] text-ink-secondary">
            {metric === 'orders' ? 'Orders created: ' : 'Amount spent: '}
            <span className="font-semibold tabular-nums text-ink-primary">
              {metric === 'orders' ? fmtCount(total30) : fmtMoney(amount30)}
            </span>
          </p>
          <div className="mt-3 h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={days} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} barCategoryGap="18%">
                <XAxis
                  dataKey="label"
                  ticks={ticks}
                  interval={0}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#8E8E93', fontSize: 11 }}
                />
                <Tooltip cursor={{ fill: 'rgba(0,113,227,0.06)' }} content={<ChartTooltip metric={metric} />} />
                <Bar dataKey={metric} fill="#0071E3" fillOpacity={0.75} radius={[6, 6, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Needs attention">
          {balance < 0 && (
            <Link
              to={PATHS.TOPUPS}
              className="mb-2 flex items-center gap-3 rounded-xl bg-[#FF3B30]/[0.08] px-3.5 py-3 text-[13px] text-[#D70015] transition-colors hover:bg-[#FF3B30]/[0.12] dark:text-[#FF6961]"
            >
              <Wallet size={16} />
              <span className="flex-1">Negative balance — top up to resume production</span>
              <ArrowRight size={14} />
            </Link>
          )}
          {attention.length ? (
            <ul className="space-y-2">
              {attention.map((a) => (
                <li key={a.status}>
                  <Link
                    to={ordersLink(a.status)}
                    className="group flex items-center gap-3 rounded-xl border border-black/[0.06] px-3.5 py-3 transition-colors hover:border-primary-300 hover:bg-primary-50/50 dark:border-white/[0.08] dark:hover:bg-primary-400/10"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF9F0A]/10 text-[#C93400] dark:text-[#FFB340]">
                      {a.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-medium text-ink-primary">{a.label}</span>
                      <span className="block truncate text-[12px] text-ink-tertiary">{a.hint}</span>
                    </span>
                    <span className="text-[15px] font-semibold tabular-nums text-ink-primary">{fmtCount(a.count)}</span>
                    <ArrowRight size={14} className="text-ink-tertiary transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            balance >= 0 && (
              <p className="flex items-center gap-2 rounded-xl bg-[#34C759]/10 px-3.5 py-3 text-[13px] font-medium text-[#248A3D] dark:text-[#30D158]">
                <CircleCheck size={16} />
                All clear — nothing is waiting.
              </p>
            )
          )}
        </Panel>
      </div>

      <Panel
        title="Orders by status"
        action={
          <Link to={PATHS.ALL_ORDER} className="flex items-center gap-1 text-[13px] font-medium text-primary-600 hover:underline dark:text-primary-400">
            Open Orders
            <ArrowRight size={14} />
          </Link>
        }
      >
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
          {groupsTotal > 0 &&
            groups
              .filter((g) => g.count > 0)
              .map((g) => (
                <span
                  key={g.label}
                  className="h-full transition-[width] duration-700 ease-apple"
                  style={{ width: `${(g.count / groupsTotal) * 100}%`, background: g.color }}
                  title={`${g.label}: ${fmtCount(g.count)}`}
                />
              ))}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <Link
              key={g.label}
              to={ordersLink(g.link)}
              className={cn(
                'flex items-center gap-2.5 rounded-xl border border-black/[0.06] px-3.5 py-2.5 text-[13.5px] transition-colors hover:border-primary-300 dark:border-white/[0.08]',
                g.count ? 'text-ink-primary' : 'text-ink-tertiary',
              )}
            >
              <span className={cn('h-2 w-2 shrink-0 rounded-full', !g.count && 'opacity-50')} style={{ background: g.color }} />
              <span className="flex-1 truncate">{g.label}</span>
              <span className={cn('tabular-nums', g.count && 'font-semibold')}>{fmtCount(g.count)}</span>
            </Link>
          ))}
        </div>
      </Panel>

      {isManager && (
        <Panel title="Top selling products · 30 days">
          <TopSellingProductsTable query={`?from=${from}&to=${to}`} />
        </Panel>
      )}
    </PageShell>
  );
}

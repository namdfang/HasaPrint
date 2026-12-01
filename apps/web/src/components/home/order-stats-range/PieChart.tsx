import { Button, Select } from '@/components/compat';
/* eslint-disable react/no-unstable-nested-components */
import React, { useEffect, useState } from 'react';
import { PieChart, Pie, Tooltip, Legend, Cell, ResponsiveContainer } from 'recharts';
import { Inbox } from '@/components/icons';
import { NEXT_ORDER_STATUS, OrderStatus, RoleType, STATUS_TIME_RANGES, TIME_RANGES } from 'shared';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Skeleton } from '@/components/ui/Skeleton';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';
import { PATHS } from '@/constants/paths';
import { useAuthStore } from '@/store/authStore';

// Aging severity ramp: on time (emerald) → overdue (red)
const COLORS = ['#34C759', '#FF9F0A', '#EA580C', '#DC2626', '#991B1B'];
interface RangeData {
  count: number;
  cacheKey: string;
  notChange: number;
}

interface OrderStatsItem {
  name: string;
  value: number;
  notChange: number;
  cacheKey: string;
}

interface OrderStatsRangePieChartProps {
  query: string;
  selectedStatus: OrderStatus | null;
  onBackToAll: () => void;
}

const RADIAN = Math.PI / 180;
const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  return (
    <text x={x} y={y} fill="white" textAnchor={x > cx ? 'start' : 'end'} dominantBaseline="central">
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
};

const OrderStatsRangePieChart: React.FC<OrderStatsRangePieChartProps> = ({ query, selectedStatus, onBackToAll }) => {
  const [data, setData] = React.useState<OrderStatsItem[]>([]);
  const [searchParams] = useSearchParams();
  const from = searchParams.get('from') || undefined;
  const to = searchParams.get('to') || undefined;
  const departmentId = searchParams.get('departmentId') || undefined;
  const providerId = searchParams.get('providerId') || undefined;
  const [status, setStatus] = useState<OrderStatus>(selectedStatus || OrderStatus.Processing);
  const { profile } = useAuthStore();

  const navigate = useNavigate();

  const parseData = (data: Record<string, RangeData>) => {
    const result = Object.entries(data)?.map(([key, value]) => ({
      name: (STATUS_TIME_RANGES[status] || TIME_RANGES)[key as string].label,
      value: value.count,
      notChange: value.notChange,
      cacheKey: value.cacheKey,
    }));

    const formatResult = result.slice(0, -1);

    return [formatResult[formatResult.length - 1], ...formatResult.slice(0, -1)];
  };

  const getQuery = (status?: OrderStatus) => {
    let queryStr = query;
    if (status) {
      queryStr += `&status=${status}`;
    }
    if (departmentId) {
      queryStr += `&departmentId=${departmentId}`;
    }
    if (providerId) {
      queryStr += `&providerId=${providerId}`;
    }

    return queryStr;
  };

  const [loading, setLoading] = useState(true);

  const fetchStatsChartRange = async () => {
    try {
      const response = await RepositoryRemote.order.getStatsChartRange(getQuery(status));
      setData(parseData(response.data.data));
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedStatus) {
      setStatus(selectedStatus);
    }
  }, [selectedStatus]);

  useEffect(() => {
    fetchStatsChartRange();
  }, [from, to, status, departmentId, providerId]);

  const handleClick = (entry: OrderStatsItem) => {
    navigate(`${PATHS.ALL_ORDER}?cacheKey=${entry.cacheKey}`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {(profile?.role.name === RoleType.Admin || profile?.role.name === RoleType.SuperAdmin) ? (
          <Button type="link" onClick={onBackToAll}>
            ← Back to All
          </Button>
        ) : null}
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          placeholder="Filter"
          onChange={(value: OrderStatus) => setStatus(value)}
          className="w-[220px]"
          options={Object.keys(NEXT_ORDER_STATUS).map((key) => ({
            value: key,
            label: key,
          }))}
          value={status}
        />
      </div>
      {loading ? (
        <Skeleton className="h-[360px] w-full" rounded="xl" />
      ) : !data.some((entry) => (entry?.value ?? 0) > 0) ? (
        <div className="flex h-[300px] flex-col items-center justify-center gap-2 text-ink-tertiary">
          <Inbox className="h-8 w-8 opacity-60" />
          <p className="text-sm">No order data for this status</p>
        </div>
      ) : (
        <ResponsiveContainer minHeight={360} className="flex justify-center">
          <PieChart width={800} height={400}>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={150}
              stroke="none"
              paddingAngle={1}
              labelLine={false}
              label={renderCustomizedLabel}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} onClick={() => handleClick(entry)} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }: any) => {
                if (!active || !payload?.length) return null;
                const p = payload[0];
                return (
                  <div className="rounded-xl border border-black/[0.06] bg-popover px-3.5 py-2.5 text-popover-foreground shadow-pop dark:border-white/[0.08]">
                    <p className="flex items-center gap-2 text-sm text-ink-secondary">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: p.payload.fill }}
                      />
                      {p.name}
                      <span className="font-semibold tabular-nums text-ink-primary">
                        {`${p.payload.value} orders (Not Change: ${p.payload.notChange})`}
                      </span>
                    </p>
                  </div>
                );
              }}
            />
            <Legend
              onClick={(entry) => {
                const item = data.find((item) => item.name === entry.value);
                if (item) {
                  handleClick(item);
                }
              }}
              cursor="pointer"
              content={({ payload }) => (
                <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
                  {payload?.map((entry, index) => (
                    <li
                      key={`legend-${index}`}
                      className="flex cursor-pointer items-center gap-1.5 text-xs text-ink-secondary hover:text-ink-primary"
                      onClick={() => {
                        const item = data.find((item) => item.name === entry.value);
                        if (item) handleClick(item);
                      }}
                    >
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: entry.color }}
                      />
                      {entry.value}
                    </li>
                  ))}
                </ul>
              )}
            />
          </PieChart>
        </ResponsiveContainer>
      )}
    </div>
  );
};

export default OrderStatsRangePieChart;

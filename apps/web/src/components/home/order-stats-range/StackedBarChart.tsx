/* eslint-disable react/no-unstable-nested-components */
import React, { useEffect } from 'react';
import { BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { OrderStatus } from 'shared';
import { NEXT_ORDER_STATUS, STATUS_TIME_RANGES, TIME_RANGES } from 'shared';
import { useSearchParams } from 'react-router-dom';
import { Skeleton } from '@/components/ui/Skeleton';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

const SERIES_COLORS = {
  onTime: '#34C759', // emerald-600
  overdue: '#DC2626', // red-600
};

interface RangeData {
  count: number;
  cacheKey: string;
  notChange: number;
}

interface OrderStatsStackedBarChartProps {
  query: string;
  onBarClick: (status: OrderStatus) => void;
}

const OrderStatsStackedBarChart: React.FC<OrderStatsStackedBarChartProps> = ({ query, onBarClick }) => {
  const [data, setData] = React.useState<any[]>([]);
  const [searchParams] = useSearchParams();
  const from = searchParams.get('from') || undefined;
  const to = searchParams.get('to') || undefined;
  const departmentId = searchParams.get('departmentId') || undefined;
  const providerId = searchParams.get('providerId') || undefined;

  const parseData = (status: OrderStatus, rawData: Record<string, RangeData>) => {
    const statusKey = Object.values(STATUS_TIME_RANGES).flatMap((ranges) => Object.keys(ranges).slice(-2));
    const defaultKey = Object.keys(TIME_RANGES).slice(-2);
    const keys = [...statusKey, ...defaultKey];

    const result = {
      status,
      'On Time': 0,
      'On Time_notChange': 0,
      'On Time_cacheKey': '',
      'On Time_key': '',
      Overdue: 0,
      Overdue_notChange: 0,
      Overdue_cacheKey: '',
      Overdue_key: '',
    };

    Object.entries(rawData)
      .filter(([key]) => keys.includes(key))
      .forEach(([key, value]) => {
        const type = key.includes('0') ? 'On Time' : 'Overdue';
        result[type] += value.count;
        result[`${type}_notChange`] += value.notChange;
        result[`${type}_cacheKey`] = value.cacheKey;
        result[`${type}_key`] = key;
      });

    return result;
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

  const [loading, setLoading] = React.useState(true);

  const fetchAllStatsChartRange = async () => {
    try {
      const statuses = Object.keys(NEXT_ORDER_STATUS) as OrderStatus[];
      const promises = statuses.map((status) => RepositoryRemote.order.getStatsChartRange(getQuery(status)));

      const responses = await Promise.all(promises);
      const formattedData = responses.map((response, index) => {
        const data = response.data.data;

        return parseData(statuses[index], data);
      });

      setData(formattedData);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllStatsChartRange();
  }, [from, to, departmentId, providerId]);

  if (loading) {
    return <Skeleton className="h-[360px] w-full" rounded="xl" />;
  }

  return (
    <>
      <ResponsiveContainer minHeight={360} className="flex justify-center">
        <BarChart
          width={800}
          height={400}
          data={data}
          margin={{ top: 8, right: 8, left: -4, bottom: 0 }}
          onClick={(data) => {
            if (data.activePayload) {
              onBarClick(data.activePayload[0].payload.status);
            }
          }}
        >
          <CartesianGrid vertical={false} stroke="rgba(142,142,147,0.22)" strokeDasharray="3 3" />
          <XAxis
            dataKey="status"
            axisLine={{ stroke: '#E5E5EA', strokeWidth: 1 }}
            tickLine={false}
            tick={{ fill: '#8E8E93', fontSize: 12 }}
          />
          <YAxis
            domain={[0, 'auto']}
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#8E8E93', fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: 'rgba(184, 134, 11, 0.06)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;

              type RangeInfo = { min?: number; max?: number; label: string; index: number };

              const defaultRanges: [string, RangeInfo][] = Object.entries(TIME_RANGES).map(
                ([key, range], index) => [key, { ...range, index }],
              );
              const statusRanges: [string, RangeInfo][] = Object.entries(STATUS_TIME_RANGES).flatMap(([, ranges]) =>
                Object.entries(ranges).map(([key, range], index): [string, RangeInfo] => [key, { ...range, index }]),
              );

              const allRanges = [...defaultRanges, ...statusRanges];

              const uniqueData: Record<
                'On Time' | 'Overdue',
                { value: number; notChange: number; label?: string } | null
              > = {
                'On Time': null,
                Overdue: null,
              };

              payload.forEach((entry) => {
                const name = entry.name;
                if ((name === 'On Time' || name === 'Overdue') && uniqueData[name] === null) {
                  uniqueData[name] = {
                    value: entry.value as number,
                    notChange: entry.payload[`${name}_notChange`],
                    label: allRanges.find((range) => range[0] === entry.payload[`${name}_key`])?.[1]?.label,
                  };
                }
              });

              return (
                <div className="rounded-xl border border-black/[0.06] bg-popover px-3.5 py-2.5 text-popover-foreground shadow-pop dark:border-white/[0.08]">
                  <p className="text-sm font-medium text-ink-primary">{payload[0].payload.status}</p>
                  <ul className="mt-1 space-y-1">
                    {Object.entries(uniqueData).map(([name, data]) => {
                      if (data === null) return null;

                      return (
                        <li key={name} className="flex items-center gap-2 text-sm text-ink-secondary">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ background: name === 'On Time' ? SERIES_COLORS.onTime : SERIES_COLORS.overdue }}
                          />
                          {`${name} (${data.label}): `}
                          <span className="font-semibold tabular-nums text-ink-primary">
                            {`${data.value} orders (Not Change: ${data.notChange})`}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            }}
          />
          <Legend
            content={(props) => {
              const { payload } = props;

              const uniquePayload = payload?.filter(
                (entry, index, self) => index === self.findIndex((t) => t.value === entry.value),
              );

              return (
                <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
                  {uniquePayload?.map((entry, index) => (
                    <li key={`item-${index}`} className="flex items-center gap-1.5 text-xs text-ink-secondary">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: entry.color }}
                      />
                      {entry.value}
                    </li>
                  ))}
                </ul>
              );
            }}
          />
          <Bar dataKey="On Time" stackId="a" fill={SERIES_COLORS.onTime} maxBarSize={44} />
          <Bar dataKey="Overdue" stackId="a" fill={SERIES_COLORS.overdue} radius={[6, 6, 0, 0]} maxBarSize={44} />
        </BarChart>
      </ResponsiveContainer>
    </>
  );
};

export default OrderStatsStackedBarChart;

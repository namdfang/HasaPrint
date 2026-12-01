/* eslint-disable react/no-unstable-nested-components */
import React, { useEffect, useState } from 'react';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { useSearchParams } from 'react-router-dom';
import { Inbox } from '@/components/icons';
import { Select } from '@/components/compat';
import { Skeleton } from '@/components/ui/Skeleton';
import { OrderStatisticChartGroupBy, OrderStatisticChartType } from 'shared';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

interface TopSellingProduct {
  _id: string;
  totalAmount: number;
}

const typeOptions = [
  { label: 'Year', value: OrderStatisticChartType.Year },
  { label: 'Quarter', value: OrderStatisticChartType.ThreeMonth },
  { label: 'Month', value: OrderStatisticChartType.Month },
  { label: 'Week', value: OrderStatisticChartType.Week },
];

const groupByOptions = [
  { label: 'Day', value: OrderStatisticChartGroupBy.Day },
  { label: 'Week', value: OrderStatisticChartGroupBy.Week },
  { label: 'Month', value: OrderStatisticChartGroupBy.Month },
];

const nf = new Intl.NumberFormat('en-US');

const TotalPaidOrdersByDayChart: React.FC<{ nameYAxis: string }> = ({ nameYAxis }) => {
  const [searchParams] = useSearchParams();
  const [data, setData] = useState<TopSellingProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [queryChart, setQueryChart] = useState<string>(OrderStatisticChartType.ThreeMonth);
  const [groupBy, setGroupBy] = useState<string>(OrderStatisticChartGroupBy.Day);

  // Get parameters from searchParams
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const storeId = searchParams.get('storeId') || '';

  const fetchTotalPaidOrdersByDay = async () => {
    try {
      const params = {
        from,
        to,
        storeId,
        type: queryChart,
        groupBy,
      };

      const response = await RepositoryRemote.order.getTotalPaidOrdersByDay(getQuery(params));
      setData(response.data.data);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  };

  const getQuery = (params: Record<string, any>): string => {
    const searchParams = new URLSearchParams();

    // Add parameters to searchParams
    Object.keys(params).forEach((key) => {
      if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
        searchParams.append(key, params[key]);
      }
    });

    return `?${searchParams.toString()}`;
  };

  useEffect(() => {
    fetchTotalPaidOrdersByDay();
  }, [queryChart, groupBy, from, to, storeId]); // Fetch data when any of the parameters change

  const handleChangeType = (value: string) => {
    setQueryChart(value);
  };

  const handleChangeGroupById = (value: string) => {
    setGroupBy(value);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select
          showSearch
          filterOption={(input, option) => option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false}
          placeholder="Filter"
          onChange={handleChangeType}
          className="w-[160px]"
          options={typeOptions}
          value={queryChart}
        />
        <Select
          showSearch
          filterOption={(input, option) => option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false}
          placeholder="Group By"
          onChange={handleChangeGroupById}
          className="w-[160px]"
          options={groupByOptions}
          value={groupBy}
        />
      </div>

      {loading ? (
        <Skeleton className="h-[400px] w-full" rounded="xl" />
      ) : data.length ? (
        <ResponsiveContainer width="100%" height={400}>
          <LineChart data={data} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
            <XAxis
              dataKey="_id"
              axisLine={{ stroke: '#E5E5EA', strokeWidth: 1 }}
              tickLine={false}
              tick={{ fill: '#8E8E93', fontSize: 12 }}
            />
            <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8E8E93', fontSize: 12 }} />
            <CartesianGrid vertical={false} stroke="rgba(142,142,147,0.22)" strokeDasharray="3 3" />
            <Tooltip
              cursor={{ stroke: '#86BFFF', strokeWidth: 1 }}
              content={({ active, payload, label }: any) => {
                if (!active || !payload?.length) return null;
                return (
                  <div className="rounded-xl border border-black/[0.06] bg-popover px-3.5 py-2.5 text-popover-foreground shadow-pop dark:border-white/[0.08]">
                    <p className="text-sm font-medium text-ink-primary">{label}</p>
                    <ul className="mt-1 space-y-1">
                      {payload.map((item: any, key: number) => (
                        <li key={key} className="flex items-center gap-2 text-sm text-ink-secondary">
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-full"
                            style={{ background: item.color || item.stroke }}
                          />
                          {`${nameYAxis}: `}
                          <span className="font-semibold tabular-nums text-ink-primary">{nf.format(item.value)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              }}
            />
            <Line
              type="monotone"
              dataKey="totalAmount"
              stroke="#5E5CE6"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5, strokeWidth: 0, fill: '#5E5CE6' }}
            />
          </LineChart>
        </ResponsiveContainer>
      ) : (
        <div className="flex h-[300px] flex-col items-center justify-center gap-2 text-ink-tertiary">
          <Inbox className="h-8 w-8 opacity-60" />
          <p className="text-sm">No paid order data for this period</p>
        </div>
      )}
    </div>
  );
};

export default TotalPaidOrdersByDayChart;

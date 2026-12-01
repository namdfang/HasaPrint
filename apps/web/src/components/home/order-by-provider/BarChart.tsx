/* eslint-disable react/no-unstable-nested-components */
import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Inbox } from '@/components/icons';
import { Skeleton } from '@/components/ui/Skeleton';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

interface OrderCountByProvider {
  productId: string;
  itemCount: number;
  providerName: string;
  totalQuantity: number;
  totalCost: number;
}

const SERIES_COLORS: Record<string, string> = {
  itemCount: '#0071E3', // primary-500
  totalQuantity: '#5E5CE6', // indigo
  totalCost: '#8E8E93', // stone-400
};

const nf = new Intl.NumberFormat('en-US');

function BarsTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-black/[0.06] bg-popover px-3.5 py-2.5 text-popover-foreground shadow-pop dark:border-white/[0.08]">
      <p className="text-sm font-medium text-ink-primary">{label}</p>
      <ul className="mt-1 space-y-1">
        {payload.map((item: any, key: number) => (
          <li key={key} className="flex items-center gap-2 text-sm text-ink-secondary">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: item.color || item.fill }} />
            {`${item.name}: `}
            <span className="font-semibold tabular-nums text-ink-primary">{nf.format(item.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const OrderCountByProviderChart: React.FC<{ query: string }> = ({ query }) => {
  const [data, setData] = useState<OrderCountByProvider[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrderCountByProvider = async () => {
    try {
      const response = await RepositoryRemote.order.getOrderCountByProvider(query);
      setData(response.data.data);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrderCountByProvider();
  }, []);

  if (loading) {
    return <Skeleton className="h-[400px] w-full" rounded="xl" />;
  }

  if (!data.length) {
    return (
      <div className="flex h-[300px] flex-col items-center justify-center gap-2 text-ink-tertiary">
        <Inbox className="h-8 w-8 opacity-60" />
        <p className="text-sm">No provider data for this period</p>
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={400}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="rgba(142,142,147,0.22)" strokeDasharray="3 3" />
        <XAxis
          dataKey="providerName"
          axisLine={{ stroke: '#E5E5EA', strokeWidth: 1 }}
          tickLine={false}
          tick={{ fill: '#8E8E93', fontSize: 12 }}
        />
        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8E8E93', fontSize: 12 }} />
        <Tooltip cursor={{ fill: 'rgba(184, 134, 11, 0.06)' }} content={<BarsTooltip />} />
        <Legend
          content={({ payload }) => (
            <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
              {payload?.map((entry, index) => (
                <li key={`legend-${index}`} className="flex items-center gap-1.5 text-xs text-ink-secondary">
                  <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: entry.color }} />
                  {entry.value}
                </li>
              ))}
            </ul>
          )}
        />
        <Bar dataKey="itemCount" fill={SERIES_COLORS.itemCount} radius={[6, 6, 0, 0]} maxBarSize={32} />
        <Bar dataKey="totalQuantity" fill={SERIES_COLORS.totalQuantity} radius={[6, 6, 0, 0]} maxBarSize={32} />
        <Bar dataKey="totalCost" fill={SERIES_COLORS.totalCost} radius={[6, 6, 0, 0]} maxBarSize={32} />
      </BarChart>
    </ResponsiveContainer>
  );
};

export default OrderCountByProviderChart;

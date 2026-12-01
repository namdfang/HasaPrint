/* eslint-disable react/no-unstable-nested-components */
import { Bar, BarChart, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Inbox } from '@/components/icons';
import { RepositoryRemote } from '@/services';
import { handleAxiosError, upperCaseFistChar } from '@/utils';

interface StatusDatum {
  name: string;
  orders: number;
}

const nf = new Intl.NumberFormat('en-US');

function StatusTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-black/[0.06] bg-popover px-3.5 py-2.5 text-popover-foreground shadow-pop dark:border-white/[0.08]">
      <p className="text-sm font-medium text-ink-primary">{upperCaseFistChar(label)}</p>
      <p className="mt-1 flex items-center gap-2 text-sm text-ink-secondary">
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-primary-500" />
        Orders
        <span className="font-semibold tabular-nums text-ink-primary">{nf.format(payload[0].value)}</span>
      </p>
    </div>
  );
}

export const OrderStatusSummary = ({ date }: { date?: string }) => {
  const [searchParams] = useSearchParams();
  const departmentId = searchParams.get('departmentId') || undefined;
  const providerId = searchParams.get('providerId') || undefined;
  const [data, setData] = useState<StatusDatum[]>([]);
  const effectiveDate = date || new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const buildQuery = () => {
      let queryStr = `?date=${effectiveDate}`;
      if (departmentId) queryStr += `&departmentId=${departmentId}`;
      if (providerId) queryStr += `&providerId=${providerId}`;
      return queryStr;
    };

    const fetchStatusSummary = async () => {
      try {
        const response = await RepositoryRemote.order.getOrderStatusSummary(buildQuery());
        const summary = response.data.data;
        setData(Object.entries(summary).map(([name, orders]) => ({ name, orders: Number(orders) })));
      } catch (error) {
        handleAxiosError(error);
      }
    };

    fetchStatusSummary();
  }, [effectiveDate, departmentId, providerId]);

  if (!data.length) {
    return (
      <div className="flex h-[300px] flex-col items-center justify-center gap-2 text-ink-tertiary">
        <Inbox className="h-8 w-8 opacity-60" />
        <p className="text-sm">No status data for this date</p>
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={340}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="rgba(142,142,147,0.22)" strokeDasharray="3 3" />
        <XAxis
          dataKey="name"
          axisLine={{ stroke: '#E5E5EA', strokeWidth: 1 }}
          tickLine={false}
          tick={{ fill: '#8E8E93', fontSize: 11 }}
          interval={0}
          angle={-30}
          textAnchor="end"
          height={64}
        />
        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8E8E93', fontSize: 12 }} allowDecimals={false} />
        <Tooltip cursor={{ fill: 'rgba(184, 134, 11, 0.06)' }} content={<StatusTooltip />} />
        <Bar dataKey="orders" fill="#0071E3" radius={[6, 6, 0, 0]} maxBarSize={44} />
      </BarChart>
    </ResponsiveContainer>
  );
};

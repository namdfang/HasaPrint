/* eslint-disable react/no-unstable-nested-components */
import React, { useEffect } from 'react';
import { PieChart, Pie, Tooltip, Legend, Cell, ResponsiveContainer } from 'recharts';
import { Inbox } from '@/components/icons';
import { Skeleton } from '@/components/ui/Skeleton';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

const COLORS = [
  '#0071E3', // primary-500
  '#5E5CE6', // indigo
  '#8E8E93', // stone-500
  '#0066CC', // primary-700
  '#3634A3', // indigo đậm
  '#636366', // stone-600
  '#2997FF', // primary-600
  '#7D7AFF', // indigo nhạt
  '#004F9E', // primary-800
  '#AF52DE', // tím
];

const nf = new Intl.NumberFormat('en-US');

interface TopSellingProduct {
  productId: string;
  productName: string;
  categoryName: string;
  totalItems: number;
  totalQuantity: number;
  totalRevenue: number;
}

interface TopSellingProductsPieChartProps {
  name: string;
  value: number;
}

const RADIAN = Math.PI / 180;
const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  return (
    <text x={x} y={y} fill="white" textAnchor={x > cx ? 'start' : 'end'} dominantBaseline="central" fontSize={12}>
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
};

function PieTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="rounded-xl border border-black/[0.06] bg-popover px-3.5 py-2.5 text-popover-foreground shadow-pop dark:border-white/[0.08]">
      <p className="flex items-center gap-2 text-sm text-ink-secondary">
        <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.payload.fill }} />
        <span className="max-w-[240px] truncate">{p.name}</span>
        <span className="font-semibold tabular-nums text-ink-primary">{nf.format(p.value)}</span>
      </p>
    </div>
  );
}

const TopSellingProductsPieChart: React.FC<{ query: string }> = ({ query }) => {
  const [data, setData] = React.useState<TopSellingProductsPieChartProps[]>([]);
  const [loading, setLoading] = React.useState(true);

  const parseData = (data: TopSellingProduct[]) => {
    return data.map((item) => ({
      name: item.productName,
      value: item.totalItems,
    }));
  };

  const fetchTopSellingProducts = async () => {
    try {
      const response = await RepositoryRemote.order.getTopSellingProducts(query);
      setData(parseData(response.data.data));
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTopSellingProducts();
  }, []);

  if (loading) {
    return <Skeleton className="h-[360px] w-full" rounded="xl" />;
  }

  if (!data.length) {
    return (
      <div className="flex h-[360px] flex-col items-center justify-center gap-2 text-ink-tertiary">
        <Inbox className="h-8 w-8 opacity-60" />
        <p className="text-sm">No product data for this period</p>
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" minHeight={360}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          outerRadius={130}
          stroke="none"
          paddingAngle={1}
          labelLine={false}
          label={renderCustomizedLabel}
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip content={<PieTooltip />} />
        <Legend
          content={({ payload }) => (
            <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
              {payload?.map((entry, index) => (
                <li key={`legend-${index}`} className="flex items-center gap-1.5 text-xs text-ink-secondary">
                  <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: entry.color }} />
                  <span className="max-w-[160px] truncate">{entry.value}</span>
                </li>
              ))}
            </ul>
          )}
        />
      </PieChart>
    </ResponsiveContainer>
  );
};

export default TopSellingProductsPieChart;

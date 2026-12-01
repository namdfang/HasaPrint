/* eslint-disable react/no-unstable-nested-components */
import React, { useEffect, useState } from 'react';
import { XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { Select, Typography } from '@/components/compat';
import { OrderStatisticChartType } from 'shared';
import { useSearchParams } from 'react-router-dom';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError, toTitleCase } from '../../../utils';

interface OrderCountByProvider {
  productId: string;
  itemCount: number;
  providerName: string;
  totalQuantity: number;
  totalCost: number;
}

const OrderCountByProviderChart: React.FC<{ query?: string }> = ({ query }) => {
  const [data, setData] = useState<OrderCountByProvider[]>([]);

  const parseData = (data: OrderCountByProvider[]) => {
    const parsedData = data.map((item) => ({
      ...item,
      providerName: item.providerName || 'Unknown',
    }));

    return parsedData;
  };

  const fetchOrderCountByProvider = async () => {
    try {
      const response = await RepositoryRemote.order.getOrderCountByProvider(query);
      setData(parseData(response.data.data));
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    fetchOrderCountByProvider();
  }, []);

  return (
    <>
      <Typography.Title className="px-6 pb-5" level={4}>
        Order Count By Provider
      </Typography.Title>

      <ResponsiveContainer width="100%" height={400}>
        <LineChart data={data}>
          <Legend
            verticalAlign="top"
            content={(prop) => {
              const { payload } = prop;

              console.log('🚀 ~ payload:', payload);

              return (
                <ul className="text-right text-[#999] text-[14px]">
                  {payload?.map((item, key) => (
                    <li key={key} className="h-[48px] line-clamp-[48px] inline-block ml-[24px]">
                      <span
                        className="w-[12px] h-[12px] mr-[8px] rounded-[50%] inline-block"
                        style={{ background: item.color }}
                      />
                      {toTitleCase(item?.dataKey)}
                    </li>
                  ))}
                </ul>
              );
            }}
          />
          {/* <XAxis dataKey="providerName" axisLine={{ stroke: '#e5e5e5', strokeWidth: 1 }} tickLine={false} /> */}
          <XAxis dataKey="providerName" />
          <YAxis axisLine={false} tickLine={false} />
          <CartesianGrid vertical={false} stroke="#e5e5e5" strokeDasharray="3 3" />
          <Tooltip
            wrapperStyle={{
              border: 'none',
              boxShadow: '4px 4px 40px rgba(0, 0, 0, 0.05)',
              backgroundColor: '#fff',
              padding: '20px',
              borderRadius: '10px',
            }}
            content={(content: any) => {
              const list = content?.payload.map((item: any, key: any) => (
                <li key={key} className="flex items-center">
                  <span
                    className="w-[12px] h-[12px] mr-[8px] rounded-[50%] inline-block my-[10px]"
                    style={{ background: item.color }}
                  />
                  {`${toTitleCase(item.dataKey)}: ${item.value}`}
                </li>
              ));

              return (
                <div>
                  <p className="font-medium">{content.label}</p>
                  {content.payload && <ul>{list}</ul>}
                </div>
              );
            }}
          />
          <Line
            type="monotone"
            dataKey="itemCount"
            stroke="#AF52DE"
            strokeWidth={3}
            dot={{ fill: '#AF52DE' }}
            activeDot={{ r: 5, strokeWidth: 0 }}
          />
          <Line
            type="monotone"
            dataKey="totalQuantity"
            stroke="#5E5CE6"
            strokeWidth={3}
            dot={{ fill: '#5E5CE6' }}
            activeDot={{ r: 5, strokeWidth: 0 }}
          />
          <Line
            type="monotone"
            dataKey="totalCost"
            stroke="#FF9F0A"
            strokeWidth={3}
            dot={{ fill: '#FF9F0A' }}
            activeDot={{ r: 5, strokeWidth: 0 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </>
  );
};

export default OrderCountByProviderChart;

/* eslint-disable react/no-unstable-nested-components */
import React, { useEffect, useState } from 'react';
import { XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { Select, Typography } from '@/components/compat';
import { OrderStatisticChartType } from 'shared';
import { useSearchParams } from 'react-router-dom';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

interface TopSellingProduct {
  name: string;
  orders: number;
}

const typeOptions = [
  { label: 'Year', value: OrderStatisticChartType.Year },
  { label: 'Quarter', value: OrderStatisticChartType.ThreeMonth },
  { label: 'Month', value: OrderStatisticChartType.Month },
  { label: 'Week', value: OrderStatisticChartType.Week },
];

const OrderStatisticChart: React.FC<{ nameYAxis: string }> = ({ nameYAxis }) => {
  const [searchParams] = useSearchParams();
  const [data, setData] = useState<TopSellingProduct[]>([]);
  const [type, setType] = useState<string>(OrderStatisticChartType.Month);
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [departments, setDepartments] = useState<any[]>([]);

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
        type,
        departmentId,
      };

      const response = await RepositoryRemote.order.getStatisticOrdersChart(getQuery(params));
      setData(response.data.data);
    } catch (error) {
      handleAxiosError(error);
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
  }, [type, departmentId, from, to, storeId]); // Fetch data when any of the parameters change

  const handleChangeType = (value: string) => {
    setType(value);
  };

  const handleChangeDepartmentId = (value: string) => {
    setDepartmentId(value);
  };

  const fetchDepartments = async (query: string) => {
    try {
      const resp = await RepositoryRemote.departments.getDepartments(query);
      setDepartments(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    fetchDepartments('?page=1&limit=100');
  }, []);

  return (
    <>
      <Typography.Title className="px-6 pb-5" level={4}>
        Order Count by Time
      </Typography.Title>
      <Select
        showSearch
        filterOption={(input, option) => option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false}
        placeholder="Filter"
        onChange={handleChangeType}
        className="w-[300px]"
        options={typeOptions}
        value={type}
        style={{ marginLeft: '30px', marginRight: '30px' }}
      />

      <Select
        showSearch
        filterOption={(input, option): boolean =>
          option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
        }
        placeholder="Departments"
        onChange={handleChangeDepartmentId}
        className="w-[300px]"
        options={[
          { label: 'All Departments', value: null },
          ...departments.map((item) => ({ label: item.name, value: item._id })),
        ]}
        defaultValue={departmentId}
        value={departmentId}
        style={{ marginLeft: '30px', marginRight: '30px' }}
      />

      <ResponsiveContainer width="100%" height={400}>
        <LineChart data={data}>
          <Legend
            verticalAlign="top"
            content={(prop) => {
              const { payload } = prop;

              return (
                <ul className="text-right text-[#999] text-[14px]">
                  {payload?.map((item, key) => (
                    <li key={key} className="h-[48px] line-clamp-[48px] inline-block ml-[24px]">
                      <span
                        className="w-[12px] h-[12px] mr-[8px] rounded-[50%] inline-block"
                        style={{ background: item.color }}
                      />
                      {nameYAxis}
                    </li>
                  ))}
                </ul>
              );
            }}
          />
          <XAxis dataKey="name" axisLine={{ stroke: '#e5e5e5', strokeWidth: 1 }} tickLine={false} />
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
                  {`${nameYAxis}: ${item.value}`}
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
            dataKey="orders"
            stroke="#AF52DE"
            strokeWidth={3}
            dot={{ fill: '#AF52DE' }}
            activeDot={{ r: 5, strokeWidth: 0 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </>
  );
};

export default OrderStatisticChart;

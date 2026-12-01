import { Col, DatePicker, Row, Select } from '@/components/compat';
import { useLocation, useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Hash } from '@/components/icons';
import React, { useEffect, useState } from 'react';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import type { OrderStatus } from 'shared';
import { OrderStatisticChartType } from 'shared';
import { NoteIcon } from '../../assets/icons';
import type { BreadCrumbItem } from '../../types';
import BreadCrumb from '../../components/common/BreadCrumb';
import { useDebounce } from '../../hooks/useDebounce';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';
import departments from '../departments';

const breadCrumbItems: BreadCrumbItem[] = [];

export type RangeValueType<DateType> = [start: DateType | null | undefined, end: DateType | null | undefined];

const { RangePicker } = DatePicker;
const rangePresets: any = [
  { label: 'Today', value: [dayjs().add(0, 'd'), dayjs()] },
  { label: 'Yesterday', value: [dayjs().add(-1, 'd'), dayjs().add(-1, 'd')] },
  { label: '7 days', value: [dayjs().add(-7, 'd'), dayjs()] },
  { label: '14 days', value: [dayjs().add(-14, 'd'), dayjs()] },
  { label: '30 days', value: [dayjs().add(-30, 'd'), dayjs()] },
  { label: '365 days', value: [dayjs().add(-365, 'd'), dayjs()] },
];

const chartOptions = [
  {
    label: 'Month',
    value: OrderStatisticChartType.Month,
  },
];

const pkds = [
  'pkd0',
  'pkd1',
  'pkd2',
  'pkd3',
  'pkd4',
  'pkd5',
  'pkd6',
  'pkd7',
  'pkd8',
  'pkd9',
  'pkd10',
  'pkd11',
  'pkd12',
  'pkd13',
];

export default function Home() {
  const today = new Date();
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 7);
  // const { departments, setDepartments } = useDepartmentsStore();
  const [departmentChart, setDepartmentChart] = useState<{ name: string; orders: number }[]>([]);
  const [departmentStatistic, setDepartmentStatistic] = useState<{ _id: string; count: string }[]>([]);
  const [orderStatistic, setOrderStatistic] = useState<
    | (Record<OrderStatus, number> & {
        total: number;
        totalItem: number;
        totalQuantity: number;
      })
    | null
  >(null);
  const [orderStatisticChart, setOrderStatisticChart] = useState<any>([]);
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const to = searchParams.get('to') || today.toISOString().slice(0, 10);
  const from = searchParams.get('from') || sevenDaysAgo.toISOString().slice(0, 10);
  const storeId = searchParams.get('storeId') || '';
  const providerId = searchParams.get('providerId');
  const departmentId = searchParams.get('departmentId');
  const chart = searchParams.get('type') || OrderStatisticChartType.Month;

  const [params, setParams] = useState({
    storeId: storeId || '',
    providerId: providerId || '',
    departmentId: departmentId || '',
    chart: chart || '',
  });

  const debouncedStoreId = useDebounce(params.storeId, 500);
  const debouncedProviderCode = useDebounce(params.providerId, 500);
  const debouncedDepartmentId = useDebounce(params.departmentId, 500);
  const debouncedChart = useDebounce(params.chart, 500);

  const updateSearchParams = (key: string, value: string) => {
    if (!value) {
      searchParams.delete(key);
      setSearchParams({ ...Object.fromEntries(searchParams) });
    } else {
      setSearchParams({ ...Object.fromEntries(searchParams), [key]: value });
    }
  };

  useEffect(() => {
    updateSearchParams('storeId', debouncedStoreId);
  }, [debouncedStoreId]);

  useEffect(() => {
    updateSearchParams('providerId', debouncedProviderCode);
  }, [debouncedProviderCode]);

  useEffect(() => {
    updateSearchParams('departmentId', debouncedDepartmentId);
  }, [debouncedDepartmentId]);

  useEffect(() => {
    updateSearchParams('type', debouncedChart);
  }, [debouncedChart]);

  const getQuery = (params?: any) => {
    const paramsPrimary = { from, to, storeId, providerId, departmentId, chart };
    const query = { ...paramsPrimary, ...params };

    // eslint-disable-next-line no-useless-concat
    return (
      `?${query.from ? `from=${query.from}` : ''}` +
      `${query.to ? `&to=${query.to}` : ''}` +
      `${query.storeId ? `&storeId=${query.storeId}` : ''}` +
      `${query.providerId ? `&providerId=${query.providerId}` : ''}` +
      `${query.departmentId ? `&departmentId=${query.departmentId}` : ''}` +
      `${query.chart ? `&type=${query.chart}` : ''}`
    );
  };
  const fetchStatisticOrders = async (query: string) => {
    try {
      const resp = await RepositoryRemote.order.getTTSStatisticOrders(query);
      setOrderStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchStatisticOrdersChart = async (query: string) => {
    try {
      const resp = await RepositoryRemote.order.getTTSOrderDashboardStatistics(query);
      setOrderStatisticChart(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  // const fetchDepartments = async (query: string) => {
  //   try {
  //     const resp = await RepositoryRemote.departments.getDepartments(query);
  //     setDepartments(resp?.data.data);
  //   } catch (error) {
  //     handleAxiosError(error);
  //   }
  // };

  const fetchOrdersDepartmentStatistic = async (query: string) => {
    try {
      const resp = await RepositoryRemote.order.getTTSDepartmentStatistics(query);

      setDepartmentStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    fetchStatisticOrders(getQuery());
    fetchOrdersDepartmentStatistic(getQuery());
  }, [location.search]);

  useEffect(() => {
    fetchStatisticOrdersChart(getQuery());
  }, [location.search]);

  useEffect(() => {
    // fetchDepartments('?page=1&limit=100');
    fetchOrdersDepartmentStatistic(getQuery());
  }, []);

  const handleChangeDepartmentId = (event: string) => {
    setParams({
      ...params,
      departmentId: event,
    });
  };

  const handleChangeChart = (event: string) => {
    setParams({
      ...params,
      chart: event,
    });
  };

  const onRangeChange = (_: any, dateStrings: string[]) => {
    if (!dateStrings[0] && !dateStrings[1]) {
      searchParams.delete('from');
      searchParams.delete('to');
      setSearchParams({
        ...Object.fromEntries(searchParams),
      });
    } else
      setSearchParams({
        ...Object.fromEntries(searchParams),
        from: dateStrings[0] || '',
        to: dateStrings[1] || '',
      });
  };

  const badgeData = [
    // {
    //   name: 'NCC cần định danh',
    //   value: sellers_progressing,
    //   icon: <IdentityIcon className='text-[#5B93FF] w-[40px] h-[40px]' />,
    //   colorBgIcon: '#5B93FF33',
    //   path: '/identity-request',
    // },
    {
      name: 'All Orders',
      value: orderStatistic?.total || 0,
      icon: <NoteIcon className="text-[#FFC327] w-[40px] h-[40px]" />,
      colorBgIcon: '#FFC32733',
      path: '/order/list',
    },
    {
      name: 'Revenue',
      value: orderStatistic?.totalRevenue || 0,
      icon: <Hash className="text-[#FFC327] w-[40px] h-[40px]" />,
      colorBgIcon: '#FFC32733',
    },
    {
      name: 'Profit',
      value: orderStatistic?.totalProfit || 0,
      icon: <Hash className="text-[#FFC327] w-[40px] h-[40px]" />,
      colorBgIcon: '#FFC32733',
    },
    {
      name: 'Quantity',
      value: orderStatistic?.totalQuantity || 0,
      icon: <Hash className="text-[#FFC327] w-[40px] h-[40px]" />,
      colorBgIcon: '#FFC32733',
    },
  ];

  useEffect(() => {
    if (pkds.length) {
      setDepartmentChart(
        pkds.map((pkd) => {
          const statistic = departmentStatistic.find((item) => item._id === pkd);

          if (statistic === undefined) return { name: pkd, orders: 0 };

          const orders = typeof statistic?.count === 'number' ? statistic.count : 0;

          return { name: pkd, orders };
        }),
      );
    }
  }, [departments, departmentStatistic]);

  return (
    <div className="p-5 px-10 bg-transparent">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="flex justify-between items-end mt-4">
        <div>
          <h3 className="text-[25px]">TTS Dashboard</h3>
        </div>
      </div>

      <div className="flex gap-3 items-center mt-6">
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          placeholder="Departments"
          onChange={handleChangeDepartmentId}
          className="w-[400px]"
          options={[{ label: 'All Departments', value: null }, ...pkds.map((item) => ({ label: item, value: item }))]}
          defaultValue={departmentId}
          value={departmentId}
        />
        <RangePicker
          className="w-[400px]"
          popupClassName="text-[12px]"
          presets={[...rangePresets.map((item: any) => ({ ...item, value: item.value as RangeValueType<Dayjs> }))]}
          format="YYYY-MM-DD"
          onChange={onRangeChange}
          value={[from ? dayjs(from) : undefined, to ? dayjs(to) : undefined] as any}
        />
      </div>
      <div className="mt-4">
        <Row gutter={[20, 20]} className="bg-transparent">
          {badgeData.map((item) => {
            const { name, value, icon, colorBgIcon, path } = item;

            return (
              <Col md={{ span: 8 }} span={240} key={name}>
                <div>
                  <div className="bg-white h-[114px] flex items-center gap-[20px] px-[20px] rounded-[10px] text-stone-700 hover:shadow-card duration-300">
                    <div
                      className="p-[10px] rounded-full w-[50px] h-[50px] flex justify-center items-center"
                      style={{ backgroundColor: colorBgIcon }}
                    >
                      {icon}
                    </div>
                    <div className="flex flex-col justify-between h-[50px]">
                      <p className="text-[16px]">{name as string}</p>{' '}
                      <p className="font-medium text-[24px]">{value as string}</p>
                    </div>
                  </div>
                </div>
              </Col>
            );
          })}
        </Row>
        <div className="bg-transparent h-[15px]" />
        <div className="bg-white h-[450px]  pt-[30px] pr-[30px] rounded-[10px] hover:shadow-card">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              width={500}
              height={300}
              data={departmentChart}
              margin={{
                top: 20,
                right: 30,
                left: 20,
                bottom: 5,
              }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="orders" stackId="a" fill="#8884d8" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-transparent h-[15px]" />

        <div className="bg-white pt-[30px] pr-[30px] rounded-[10px] hover:shadow-card">
          <Select
            showSearch
            filterOption={(input, option): boolean =>
              option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
            }
            placeholder="Filter"
            onChange={handleChangeChart}
            className="w-[300px]"
            options={chartOptions}
            defaultValue={chart}
            style={{ marginLeft: '30px', marginRight: '30px' }}
          />

          {/* <Select
            showSearch
            filterOption={(input, option): boolean =>
              option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
            }
            placeholder="Departments"
            onChange={handleChangeDepartmentId}
            className="w-[300px]"
            options={[{ label: 'All', value: null }, ...pkds.map((item) => ({ label: item, value: item }))]}
            defaultValue={departmentId}
            value={departmentId}
            style={{ marginLeft: '30px', marginRight: '30px' }}
          /> */}

          <ResponsiveContainer minHeight={360}>
            <LineChart data={orderStatisticChart}>
              <Legend
                verticalAlign="top"
                // eslint-disable-next-line react/no-unstable-nested-components
                content={(prop) => {
                  const { payload } = prop;

                  return (
                    <ul className="text-right text-[#999] text-[14px]">
                      {payload?.map((item, key) => (
                        <li key={key} className="h-[48px] line-clamp-[48px] inline-block ml-[24px]">
                          <span
                            // className={styles.radiusdot}
                            className="w-[12px] h-[12px] mr-[8px] rounded-[50%] inline-block"
                            style={{ background: item.color }}
                          />
                          {item.value}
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
                // eslint-disable-next-line react/no-unstable-nested-components
                content={(content: any) => {
                  const list = content?.payload.map((item: any, key: any) => (
                    <li key={key} className="flex items-center">
                      <span
                        className="w-[12px] h-[12px] mr-[8px] rounded-[50%] inline-block my-[10px]"
                        style={{ background: item.color }}
                      />
                      {`${item.name}: ${item.value}`}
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
                stroke="#d897eb"
                strokeWidth={3}
                dot={{ fill: '#d897eb' }}
                activeDot={{ r: 5, strokeWidth: 0 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

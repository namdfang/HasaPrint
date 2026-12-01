import React, { useEffect, useState } from 'react';
import { Button, Tag, Table, Tabs, type TablePaginationConfig } from '@/components/compat';
import { toast } from 'sonner';
import { useSearchParams } from 'react-router-dom';

import type { DropShipOrder, Order } from 'shared';
import { DropshipOrderStatus, OrderStatus, PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS, toQueryString } from 'shared';
import type { ColumnType } from '@/components/compat';
import { Copy } from 'lucide-react';
import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';

import BreadCrumb from '../../components/common/BreadCrumb';
import { useAuthStore } from '../../store/authStore';
import CopyButton from '../../components/common/CopyButton';
import { RepositoryRemote } from '../../services';
import { formatDate, handleAxiosError, renderStatusOrder } from '../../utils';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.DROP_SHIP_COMMISSION,
    title: 'Drop Ship Commission',
  },
];

export type RangeValueType<DateType> = [start: DateType | null | undefined, end: DateType | null | undefined];

export default function DropShipCommission() {
  const [orderStatistic, setOrderStatistic] = useState<any>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [orders, setOrders] = useState<Order[]>([]);

  const [total, setTotal] = useState<number>(0);
  const [activeKey, setActiveKey] = useState('');

  const [searchParams, setSearchParams] = useSearchParams();

  const pageNumber = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;
  const status = searchParams.get('status') || '';

  const { profile } = useAuthStore();

  const getQuery = () => {
    const params = {
      page: pageNumber.toString(),
      limit: pageSize.toString(),
      status,
    };
    const query = toQueryString({ ...params });

    return query;
  };

  const fetchOrderStatistics = async () => {
    try {
      const resp = await RepositoryRemote.dropShipOrder.getStatisticDropShipOrders(getQuery());
      setOrderStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.referrer.getAllDropShipOrders(getQuery());
      setOrders(resp?.data.data);
      setTotal(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const statusItems = [
    {
      key: '',
      label: `All orders (${orderStatistic?.total || 0})`,
    },
    {
      key: OrderStatus.Pending,
      label: `Pending (${orderStatistic?.Pending || 0})`,
    },
    {
      key: DropshipOrderStatus.Confirmed,
      label: `Confirmed (${orderStatistic?.Confirmed || 0})`,
    },
    {
      key: OrderStatus.TrackingMissing,
      label: `TrackingMissing (${orderStatistic?.TrackingMissing || 0})`,
    },
    {
      key: DropshipOrderStatus.ScanMissing,
      label: `ScanMissing (${orderStatistic?.ScanMissing || 0})`,
    },
    {
      key: OrderStatus.Processing,
      label: `Processing (${orderStatistic?.Processing || 0})`,
    },
    {
      key: DropshipOrderStatus.ShipOut,
      label: `ShipOut (${orderStatistic?.ShipOut || 0})`,
    },
    {
      key: DropshipOrderStatus.ShipmentReceived,
      label: `Shipment Received (${orderStatistic?.ShipmentReceived || 0})`,
    },
    {
      key: DropshipOrderStatus.Fulfillment,
      label: `Fulfillment (${orderStatistic?.Fulfillment || 0})`,
    },
    {
      key: OrderStatus.Manifest,
      label: `Manifest (${orderStatistic?.Manifest || 0})`,
    },
    {
      key: OrderStatus.USArrival,
      label: `US Arrival (${orderStatistic?.USArrival || 0})`,
    },
    {
      key: DropshipOrderStatus.InTransit,
      label: `In Transit (${orderStatistic?.InTransit || 0})`,
    },
    {
      key: DropshipOrderStatus.OutForDelivery,
      label: `Out For Delivery (${orderStatistic?.OutForDelivery || 0})`,
    },
    {
      key: DropshipOrderStatus.Delivered,
      label: `Delivered (${orderStatistic?.Delivered || 0})`,
    },
    {
      key: DropshipOrderStatus.TrackingHold,
      label: `Tracking Hold (${orderStatistic?.TrackingHold || 0})`,
    },
    {
      key: OrderStatus.Canceled,
      label: `Canceled (${orderStatistic?.Canceled || 0})`,
    },
    {
      key: OrderStatus.Refunded,
      label: `Refunded (${orderStatistic?.Refunded || 0})`,
    },
  ];
  const fetchData = () => {
    fetchOrders();
    fetchOrderStatistics();
  };

  useEffect(() => {
    fetchData();
  }, [status, pageNumber, pageSize]);

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  const handleStatusChange = (status: string) => {
    setOrders([]);
    if (!status) {
      setActiveKey('');
      searchParams.delete('status');
      setSearchParams({ ...Object.fromEntries(searchParams), page: '1', limit: pageSize.toString() });
    } else {
      setActiveKey(status);
      setSearchParams({ ...Object.fromEntries(searchParams), status, page: '1', limit: pageSize.toString() });
    }
  };

  const columns = [
    {
      title: 'Order ID',
      dataIndex: 'code',
      key: 'code',
      align: 'left',
      width: 220,
      render: (
        text: any,
        record: { _id: string; code: string; orderId: string; sellerNote: string; systemNote: string },
      ) => {
        return (
          <div className="">
            <div className="flex gap-2 items-center">
              <CopyButton content={record.orderId} size={14} />
              <div className="font-semibold cursor-pointer hover:text-primary transition-all duration-300 truncate">
                #{record.orderId}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Order Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: string) => renderStatusOrder(status),
    },
    {
      title: 'Commission Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (_: any, record: Order) => {
        const createdAt = new Date(record.createdAt);
        const now = new Date();
        const diffTime = Math.abs(now.getTime() - createdAt.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays <= 30) {
          return <Tag color="orange">Pending</Tag>;
        }

        return <Tag color="green">Completed</Tag>;
      },
    },
    {
      title: 'Paid',
      dataIndex: 'isPaid',
      key: 'isPaid',
      width: 70,
      render: (isPaid: boolean) => {
        return isPaid ? <Tag color="green">Paid</Tag> : <Tag color="default">No</Tag>;
      },
    },

    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 140,
      render: (date: string, order: Order) => {
        return (
          <>
            <p>{formatDate(date)}</p>
            <>
              <p className="text-sm font-semibold">{order.user?.email}</p>
            </>
          </>
        );
      },
    },

    {
      title: 'Total',
      dataIndex: 'total',
      key: 'total',
      align: 'right',
      fixed: 'right',
      width: 90,
      render: (text: any, order: DropShipOrder) => {
        return <p className="font-semibold">${order.total}</p>;
      },
    },

    ...(activeKey === OrderStatus.Completed
      ? [
          {
            title: 'Commission',
            dataIndex: 'commission',
            key: 'commission',
            align: 'right',
            fixed: 'right',
            width: 90,
            render: (text: any, order: Order) => {
              return <p className="font-semibold">${(order.subTotal / 10).toFixed(2)}</p>;
            },
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-[calc(100vh-100px)] w-full bg-transparent p-5 px-10">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <p className="font-semibold text-[28px] my-4">Commission </p>
      <div
        className="bg-white rounded-md p-7 flex justify-between items-center"
        style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}
      >
        <div>
          <p className="text-[18px] font-semibold">Referrer Code</p>
          <p className="text-[30px] font-semibold mt-2 text-primary">
            {profile?.refCode} <CopyButton content={profile?.refCode} size={14} />
          </p>
        </div>
        <Button
          type="primary"
          size="large"
          className="flex gap-2 items-center font-semibold"
          onClick={() => {
            const content = `${window.location.origin}/app${PATHS.REGISTER}?ref=${profile?.refCode}`;
            const tempInput = document.createElement('input');
            tempInput.value = content;
            document.body.appendChild(tempInput);

            tempInput.select();
            tempInput.setSelectionRange(0, 99999);

            try {
              document.execCommand('copy');
              toast.success(`Copied`);
            } catch (err) {
              toast.error(`${err} copy!`);
            }

            document.body.removeChild(tempInput);
          }}
        >
          <Copy size={18} />
          Copy invitation link
        </Button>
      </div>
      <div className="mt-2">
        <Tabs
          items={statusItems?.map((item) => ({
            ...item,
          }))}
          activeKey={activeKey}
          onChange={handleStatusChange}
          className="font-semibold"
          size="large"
        />

        <Table
          rowKey={(record) => record._id}
          scroll={{ x: 1500 }}
          columns={columns as ColumnType<any>[]}
          dataSource={orders}
          className="font-normal"
          loading={loading}
          bordered
          pagination={{
            current: pageNumber,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: [...PAGE_SIZE_OPTIONS, '500'],
          }}
          onChange={handleTableChange}
        />
      </div>
    </div>
  );
}

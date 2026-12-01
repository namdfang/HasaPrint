import { toast } from 'sonner';
import { Button, DatePicker, Drawer, Dropdown, Input, Tabs, InputNumber, Select } from '@/components/compat';
/* eslint-disable react/no-unstable-nested-components */
import type { MenuProps, TablePaginationConfig } from '@/components/compat';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { FileDown, FileUp, Filter, RefreshCcw, Search, SquareMenu } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { useIsMobile } from '@/hooks/useMediaQuery';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { Department, DropShipOrder, ExportOrdersDto } from 'shared';
import {
  DROPSHIP_ORDER_EXPORT_HEADERS,
  DROPSHIP_ORDER_TYPE,
  DropshipOrderStatus,
  OrderStatus,
  PAGE_ORDER_SIZE_DEFAULT,
  PAGE_SIZE_OPTIONS,
  RoleType,
  toQueryString,
} from 'shared';
import * as XLSX from 'xlsx';
import { Search as SearchIcon } from 'lucide-react';
import BreadCrumb from '@/components/common/BreadCrumb';
import { PATHS } from '@/constants/paths';
import type { BreadCrumbItem } from '@/types';
import OrderTable from '@/components/Orders/ordersTable/DropShipOrderTable';
import { useAuthStore } from '@/store/authStore';
import { RepositoryRemote } from '@/services';
import { handleAxiosError } from '@/utils';
import BulkOrderId from '@/components/Orders/ordersTable/BulkOrderId';
import { useDebounce } from '@/hooks/useDebounce';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.ALL_ORDER,
    title: 'Orders',
  },
  {
    path: PATHS.ALL_ORDER,
    title: 'Drop Shipping Orders',
  },
];

const { RangePicker } = DatePicker;

export type RangeValueType<DateType> = [start: DateType | null | undefined, end: DateType | null | undefined];

export type ExportableDropShipOrder = Record<
  Exclude<keyof typeof DROPSHIP_ORDER_EXPORT_HEADERS, 'fulfillmentFee'>,
  unknown | string
> & {
  fulfillmentFee?: unknown | string;
};

export default function DropShipOrders() {
  const location = useLocation();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [orderStatistic, setOrderStatistic] = useState<any>([]);
  const [exportOrders, setExportOrders] = useState<ExportableDropShipOrder[]>([]);
  const [orders, setOrders] = useState<DropShipOrder[]>([]);
  const [customDays, setCustomDays] = useState(0);
  const [previousSearch, setPreviousSearch] = useState('');
  const [departments, setDepartments] = useState<Department>([]);

  const rangePresets = [
    { label: 'Today', value: [dayjs(), dayjs()] },
    { label: 'Yesterday', value: [dayjs().subtract(1, 'day'), dayjs().subtract(1, 'day')] },
    { label: '7 days', value: [dayjs().subtract(7, 'day'), dayjs()] },
    { label: '14 days', value: [dayjs().subtract(14, 'day'), dayjs()] },
    { label: '30 days', value: [dayjs().subtract(30, 'day'), dayjs()] },
  ];

  const profile = useMemo(() => useAuthStore.getState().profile, []);

  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') || '';
  const pageNumber = parseInt(searchParams.get('page') as string) || 1;
  const pageSize = parseInt(searchParams.get('limit') as string) || 50;
  const search = searchParams.get('search') || '';
  const trackingNumber = searchParams.get('trackingNumber') || '';
  const type = searchParams.get('type') || '';
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const orderId = searchParams.get('orderId') || '';
  const email = searchParams.get('email') || '';
  const sort = searchParams.get('sort') || '';
  const order = searchParams.get('order') || '';
  const orderIds = searchParams.getAll('orderIds') || [];
  const idOrderDetail = searchParams.get('idOrderDetail') || '';
  const departmentId = searchParams.get('departmentId') || '';

  const debounceSearch = useDebounce(search, 500);

  const [openEditBulkOrderModal, setOpenEditBulkOrderModal] = useState(false);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const isMobile = useIsMobile();

  const [activeKey, setActiveKey] = useState(status);

  const exportItems: MenuProps['items'] = [
    {
      key: '1',
      label: <p onClick={() => handleSelectExport()}>By Order Selected</p>,
    },
    {
      key: '2',
      label: <p onClick={() => handleSendExportOrders()}>By Time Selected</p>,
    },
  ];

  const departmentOptions = departments
    ? departments.map((department: any) => ({
        label: department.name,
        value: department._id,
      }))
    : [];

  const updateSearchParams = (key: string, value: string) => {
    if (!value || value === '') {
      searchParams.delete(key);
      setSearchParams({ ...Object.fromEntries(searchParams) });
    } else {
      setSearchParams({ ...Object.fromEntries(searchParams), [key]: value });
    }
  };

  function renameOrder(order: any) {
    const renamedOrder = {};
    for (const key in order) {
      if (key in DROPSHIP_ORDER_EXPORT_HEADERS) {
        // @ts-expect-error types
        renamedOrder[DROPSHIP_ORDER_EXPORT_HEADERS[key]] = order[key];
      }
    }

    return renamedOrder;
  }

  const handleSelectExport = () => {
    const statistics = exportOrders.reduce(
      (acc: { quantity: number; orderTotal: number }, order) => {
        // @ts-expect-error type
        acc.quantity += order.quantity || 0;
        // @ts-expect-error type
        acc.orderTotal += order.orderTotal || 0;

        return acc;
      },
      { quantity: 0, orderTotal: 0 },
    );

    const formattedOrders = structuredClone(exportOrders);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    formattedOrders.push({
      orderId: 'Total',
      quantity: statistics.quantity,
      orderTotal: statistics.orderTotal,
    } as any);

    const ws = XLSX.utils.json_to_sheet(formattedOrders.map(renameOrder));

    XLSX.utils.sheet_add_json(ws, formattedOrders, { origin: 'A2', skipHeader: true });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, `Orders-${Date.now()}.xlsx`);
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
      key: DropshipOrderStatus.Adjustment,
      label: `Adjustment (${orderStatistic?.Adjustment || 0})`,
    },
    {
      key: DropshipOrderStatus.AdjustmentCompleted,
      label: `Adjustment Completed (${orderStatistic?.AdjustmentCompleted || 0})`,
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
    // {
    //   key: OrderStatus.CarrierReceived,
    //   label: `Carrier Received (${orderStatistic?.CarrierReceived || 0})`,
    // },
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

  const handleTableChange = (pagination: TablePaginationConfig, filters: any, sorter: any) => {
    const updateTable: Record<string, string> = {
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? PAGE_ORDER_SIZE_DEFAULT),
    };

    if (sorter && sorter.order) {
      updateTable.sort = sorter.field;
      updateTable.order = sorter.order === 'ascend' ? 'asc' : 'desc';
    } else {
      searchParams.delete('sort');
      searchParams.delete('order');
    }

    setSearchParams({
      ...Object.fromEntries(searchParams),
      ...updateTable,
    });
  };

  const handleCustomDaysChange = (value: any) => {
    setCustomDays(value);
    onRangeChange(
      null,
      [dayjs().subtract(value, 'day').subtract(3, 'month').toString(), dayjs().subtract(value, 'day').toString()],
      true,
    );
  };

  const getQuery = () => {
    const params = {
      page: pageNumber,
      limit: pageSize,
      status,
      search,
      orderId,
      trackingNumber,
      type,
      from,
      to,
      email,
      sort,
      order,
      // orderIds: Array.isArray(orderIds) ? orderIds : [orderIds],
      orderIds,
      scan: false,
      departmentId,
    };

    if (profile?.role.name === RoleType.Shipment) {
      params.scan = true;
    }

    const query = toQueryString({ ...params });

    return query;
  };

  const handleSendExportOrders = async () => {
    if (!from && !to) {
      toast.error('Please select time to export!');

      return;
    }

    // const params: ExportOrdersDto = {
    //   status,
    //   search,
    //   orderId,
    //   trackingNumber,
    //   from,
    //   to,
    //   orderIds,
    // };

    // const dataSubmit: ExportOrdersDto = Object.entries(params).reduce((acc, [key, value]) => {
    //   if (value !== '') {
    //     acc[key] = value;
    //   }

    //   return acc;
    // }, {} as ExportOrdersDto);

    try {
      await RepositoryRemote.exports.sendExportDropShipOrders(getQuery());
      toast.success('Send export orders successfully');
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchOrders = async () => {
    setLoading(true);
    setPreviousSearch(location.search);
    try {
      const resp = await RepositoryRemote.dropShipOrder.getAllDropShipOrders(getQuery());
      setOrders(resp?.data.data);
      setTotal(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const fetchDepartments = async (query: string) => {
    try {
      const resp = await RepositoryRemote.departments.getDepartments(query);
      setDepartments(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchOrderStatistics = async () => {
    try {
      const resp = await RepositoryRemote.dropShipOrder.getStatisticDropShipOrders(getQuery());
      setOrderStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const refetchTrackings = async () => {
    setLoading(true);
    try {
      await RepositoryRemote.dropShipOrder.refetchTracking();
      toast.success('Refetch tracking successfully!');
      fetchData();
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const fetchData = () => {
    fetchOrders();
    fetchOrderStatistics();

    if (profile?.role.name !== RoleType.Seller && profile?.role.name !== RoleType.SellerManager) {
      fetchDepartments('?page=1&limit=100');
    }
  };

  // const summaryOrders = async () => {
  //   setLoading(true);
  //   try {
  //     const summariedData = await RepositoryRemote.order.summaryOrders();
  //   } catch (error) {
  //     handleAxiosError(error);
  //   }
  //   setLoading(false);
  // };

  useEffect(() => {
    if (!idOrderDetail) {
      fetchOrderStatistics();
    }
  }, []);

  useEffect(() => {
    if (!idOrderDetail && previousSearch !== location.search) {
      fetchData();
    }
  }, [
    debounceSearch,
    status,
    search,
    from,
    to,
    idOrderDetail,
    orderId,
    email,
    sort,
    order,
    orderIds,
    trackingNumber,
    type,
  ]);

  useEffect(() => {
    if (!idOrderDetail) {
      fetchOrders();
    }
  }, [pageNumber, pageSize]);

  const handleStatusChange = (status: string) => {
    console.log('🚀 ~ handleStatusChange ~ handleStatusChange:', status);

    setOrders([]);
    if (status === 'Archived') {
      setActiveKey('Archived');
      setSearchParams({
        ...Object.fromEntries(searchParams),
        archived: 'true',
        page: '1',
      });
      searchParams.delete('status');

      return;
    }
    if (!status) {
      setActiveKey('');
      searchParams.delete('status');
      searchParams.delete('archived');
      setSearchParams({ ...Object.fromEntries(searchParams), page: '1', limit: pageSize.toString() });
    } else {
      setActiveKey(status);
      setSearchParams({ ...Object.fromEntries(searchParams), status, page: '1', limit: pageSize.toString() });
      searchParams.delete('archived');
    }
  };

  const handleChangeExternalId = (orderId: string) => {
    updateSearchParams('orderId', orderId);
  };

  const handleChangeTrackingNumber = (trackingNumber: string) => {
    updateSearchParams('trackingNumber', trackingNumber);
  };

  const handleChangeEmail = (email: string) => {
    updateSearchParams('email', email);
  };

  const handleChangeType = (type: string) => {
    updateSearchParams('type', type);
  };

  const handleChangeDepartmentId = (value: string) => {
    updateSearchParams('departmentId', value);
  };

  const handleChangeExternalIds = (values: { externalIds: string }) => {
    searchParams.delete('orderIds');
    if (values.externalIds === '')
      setSearchParams({
        ...Object.fromEntries(searchParams),
      });
    else if (values.externalIds) {
      const orderIds = values.externalIds.split('\n').join(',');
      setSearchParams({
        ...Object.fromEntries(searchParams),
        orderIds,
      });
    }

    setOpenEditBulkOrderModal(false);
  };

  const onRangeChange = (_: any, dateStrings: string[], notResetCustomDays?: boolean) => {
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

    if (!notResetCustomDays) setCustomDays(0);
  };

  return (
    <div className="p-3 md:p-5 md:px-10">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="flex flex-col md:flex-row md:justify-between md:items-end mt-4 gap-3">
        <div>
          <h3 className="text-[20px] md:text-[25px]">Orders</h3>
        </div>
        <div className="flex flex-wrap gap-2 items-center md:justify-end">
          {[RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics, RoleType.Fulfillment, RoleType.SellerManager, RoleType.Seller].includes(
            profile?.role.name as RoleType,
          ) && (
            <Button onClick={() => refetchTrackings()}>
              <div className="flex items-center gap-1">
                <SquareMenu size={18} />
                Summary
              </div>
            </Button>
          )}
          {[RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics].includes(profile?.role.name as RoleType) && (
            <Button onClick={() => refetchTrackings()}>
              <div className="flex items-center gap-1">
                <RefreshCcw size={18} />
                Refresh Tracking
              </div>
            </Button>
          )}

          <div className="flex flex-wrap gap-2">
            <Dropdown menu={{ items: exportItems }} placement="bottomLeft">
              <Button>
                <div className="flex items-center gap-1">
                  <FileDown size={18} />
                  Export order
                </div>
              </Button>
            </Dropdown>

            {[RoleType.Admin, RoleType.SuperAdmin, RoleType.SellerManager, RoleType.Seller].includes(profile?.role.name as RoleType) && (
              <div className="flex gap-2">
                <Button onClick={() => navigate('/orders/dropship/import')}>
                  <div className="flex items-center gap-1">
                    <FileUp size={18} />
                    Import CSV
                  </div>
                </Button>
                {import.meta.env.VITE_PROD && (
                  <Button onClick={() => navigate(`/orders/dropship/import?type=${DROPSHIP_ORDER_TYPE.CUSTOM}`)}>
                    <div className="flex items-center gap-1">
                      <FileUp size={18} />
                      Import External Order
                    </div>
                  </Button>
                )}
              </div>
            )}

            {[RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Logistics].includes(profile?.role.name as RoleType) && (
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => navigate(PATHS.IMPORT_DROPSHIP_ORDER_TRACKING)}>
                  <div className="flex items-center gap-1">
                    <FileUp size={18} />
                    Import Trackings
                  </div>
                </Button>
                <Button onClick={() => navigate('/orders/dropship/import-price')}>
                  <div className="flex items-center gap-1">
                    <FileUp size={18} />
                    Update Price
                  </div>
                </Button>
                <Button onClick={() => navigate(PATHS.IMPORT_DROPSHIP_ORDER_ITEM_INFO)}>
                  <div className="flex items-center gap-1">
                    <FileUp size={18} />
                    Update Item Info
                  </div>
                </Button>
                <Button onClick={() => navigate(PATHS.IMPORT_DROPSHIP_ORDER_ITEM_WEIGHT)}>
                  <div className="flex items-center gap-1">
                    <FileUp size={18} />
                    Update Weight
                  </div>
                </Button>
                <Button onClick={() => navigate(PATHS.IMPORT_DROPSHIP_ORDER_STATUS)}>
                  <div className="flex items-center gap-1">
                    <FileUp size={18} />
                    Import Status
                  </div>
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile: filter button + stats summary */}
      <div className="md:hidden mt-4 flex gap-2 items-center">
        <Button icon={<Filter size={16} />} onClick={() => setFilterDrawerOpen(true)} className="flex-1">
          Filters
        </Button>
      </div>
      <div className="md:hidden mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px]">
        <p>
          Orders: <span className="font-semibold text-primary">{total}</span>
        </p>
        <p>
          Items: <span className="font-semibold text-primary">{orderStatistic?.totalItem}</span>
        </p>
        <p>
          Quantity: <span className="font-semibold text-primary">{orderStatistic?.totalQuantity}</span>
        </p>
      </div>

      <div className="hidden md:flex gap-3 items-center mt-6 flex-wrap">
        <Input
          allowClear
          placeholder="Order ID"
          defaultValue={orderId}
          value={orderId}
          onChange={(e) => {
            handleChangeExternalId(e.target.value);
          }}
          className="w-[400px]"
        />
        <Input
          allowClear
          placeholder="Tracking Number"
          defaultValue={trackingNumber}
          value={trackingNumber}
          onChange={(e) => {
            handleChangeTrackingNumber(e.target.value);
          }}
          className="w-[400px]"
        />
        <Input
          allowClear
          placeholder="Email"
          defaultValue={email}
          value={email}
          onChange={(e) => {
            handleChangeEmail(e.target.value);
          }}
          className="w-[400px]"
        />

        <Select
          allowClear
          placeholder="Select Type"
          defaultValue={type}
          value={type}
          onChange={handleChangeType}
          className="w-[400px]"
          options={Object.values(DROPSHIP_ORDER_TYPE).map((type) => ({
            label: type === DROPSHIP_ORDER_TYPE.CUSTOM ? 'External' : 'Direct',
            value: type,
          }))}
        />
        <Button
          onClick={() => {
            setOpenEditBulkOrderModal(true);
          }}
        >
          <SearchIcon size={16} />
        </Button>
        {profile.role.name !== RoleType.Seller && profile.role.name !== RoleType.SellerManager && (
          <Select
            allowClear
            showSearch
            filterOption={(input, option): boolean =>
              option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
            }
            placeholder="Department"
            onChange={handleChangeDepartmentId}
            className="w-[300px]"
            options={departmentOptions}
            defaultValue={departmentId || undefined}
          />
        )}
        <RangePicker
          popupClassName="text-[12px]"
          presets={[...rangePresets.map((item: any) => ({ ...item, value: item.value as RangeValueType<Dayjs> }))]}
          format="YYYY-MM-DD"
          onChange={onRangeChange}
          value={[from ? dayjs(from) : undefined, to ? dayjs(to) : undefined] as any}
        />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCustomDaysChange(customDays);
          }}
        >
          <InputNumber
            type="number"
            min={1}
            value={customDays}
            onChange={(value: any) => setCustomDays(value)}
            placeholder="Custom days"
          />
        </form>
        <span className="font-semibold">Days Ago</span>
        <Button type="primary">
          <div className="flex items-center gap-1">
            <Search size={18} />
            Search
          </div>
        </Button>
        <p>
          Orders: <span className="font-semibold text-primary">{total}</span>
        </p>
        <p>
          Items: <span className="font-semibold text-primary">{orderStatistic?.totalItem}</span>
        </p>
        <p>
          Quantity: <span className="font-semibold text-primary">{orderStatistic?.totalQuantity}</span>
        </p>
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

        <OrderTable
          pagination={{
            current: pageNumber,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: [...PAGE_SIZE_OPTIONS, '500'],
          }}
          orders={orders}
          loading={loading}
          handleTableChange={handleTableChange}
          selectExportOrders={[exportOrders, setExportOrders]}
          reload={fetchData}
        />
      </div>

      <BulkOrderId
        modalTitle="Bulk Order Search"
        isOpenModal={[openEditBulkOrderModal, setOpenEditBulkOrderModal]}
        onFinish={handleChangeExternalIds}
      />

      {/* Mobile filter drawer */}
      <Drawer
        title="Filters"
        placement="right"
        open={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        width="92vw"
        styles={{ body: { padding: 16 } }}
        extra={
          <Button type="primary" onClick={() => setFilterDrawerOpen(false)}>
            Apply
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <div>
            <label className="text-xs text-stone-500 mb-1 block">Order ID</label>
            <Input
              allowClear
              placeholder="Order ID"
              value={orderId}
              onChange={(e) => handleChangeExternalId(e.target.value)}
              className="w-full"
            />
          </div>
          <div>
            <label className="text-xs text-stone-500 mb-1 block">Tracking Number</label>
            <Input
              allowClear
              placeholder="Tracking Number"
              value={trackingNumber}
              onChange={(e) => handleChangeTrackingNumber(e.target.value)}
              className="w-full"
            />
          </div>
          <div>
            <label className="text-xs text-stone-500 mb-1 block">Email</label>
            <Input
              allowClear
              placeholder="Email"
              value={email}
              onChange={(e) => handleChangeEmail(e.target.value)}
              className="w-full"
            />
          </div>
          <div>
            <label className="text-xs text-stone-500 mb-1 block">Type</label>
            <Select
              allowClear
              placeholder="Select Type"
              value={type}
              onChange={handleChangeType}
              className="w-full"
              options={Object.values(DROPSHIP_ORDER_TYPE).map((t) => ({
                label: t === DROPSHIP_ORDER_TYPE.CUSTOM ? 'External' : 'Direct',
                value: t,
              }))}
            />
          </div>
          {profile.role.name !== RoleType.Seller && profile.role.name !== RoleType.SellerManager && (
            <div>
              <label className="text-xs text-stone-500 mb-1 block">Department</label>
              <Select
                allowClear
                showSearch
                filterOption={(input, option): boolean =>
                  option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
                }
                placeholder="Department"
                onChange={handleChangeDepartmentId}
                className="w-full"
                options={departmentOptions}
                value={departmentId || undefined}
              />
            </div>
          )}
          <div>
            <label className="text-xs text-stone-500 mb-1 block">Date range</label>
            <RangePicker
              format="YYYY-MM-DD"
              onChange={onRangeChange}
              presets={[...rangePresets.map((item: any) => ({ ...item, value: item.value as RangeValueType<Dayjs> }))]}
              value={[from ? dayjs(from) : undefined, to ? dayjs(to) : undefined] as any}
              className="w-full"
            />
          </div>
        </div>
      </Drawer>
    </div>
  );
}

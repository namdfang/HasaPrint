import type { TablePaginationConfig, TabsProps } from '@/components/compat';
import { Button, DatePicker, Input, InputNumber, Select, Tabs } from '@/components/compat';
import { toast } from 'sonner';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { FileDown, FileUp, Search } from '@/components/icons';
import React, { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Department, Provider, Order, RoleType } from 'shared';
import {
  ORDER_EXPORT_HEADERS,
  OrderStatus,
  PAGE_ORDER_SIZE_DEFAULT,
  PAGE_SIZE_OPTIONS,
  ShippingType,
  TrackingStatus,
  toQueryString,
} from 'shared';
import * as XLSX from 'xlsx';
import { Search as SearchIcon } from '@/components/icons';
import BreadCrumb from '../../../components/common/BreadCrumb';
import { PATHS } from '../../../constants/paths';
import { useDebounce } from '../../../hooks/useDebounce';
import type { BreadCrumbItem } from '../../../types';
import MangerOrderTable from '../../../components/Orders/ordersTable/ManagerOrderTable';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';
import BulkOrderIdModal from '../../../components/Orders/ordersTable/BulkOrderId';
import StoreSearchDynamic from '../../../components/Orders/ordersTable/StoreSearchDynamic';
import ProductSearchDynamic from '../../../components/Orders/ordersTable/ProductSearchDynamic';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.ORDER_MANAGER,
    title: 'Order Manager',
  },
];

const { RangePicker } = DatePicker;

export type RangeValueType<DateType> = [start: DateType | null | undefined, end: DateType | null | undefined];

export interface ExportItemProps {
  externalId?: string;
  orderCode?: string;
  store?: string;
  labelService?: string;
  shippingMethod?: string;
  shippingType?: string;
  status?: string;
  idPaid?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  country?: string;
  region?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  zip?: string;
  provider?: string;
  productName?: string;
  variantId?: string;
  providerOptionalSku?: string;
  variantLabel?: string;
  printArea?: string;
  quantity?: number;
  frontArtworkUrl?: string;
  backArtworkUrl?: string;
  shippingLabelUrl?: string;
  trackingNumber?: string;
  sellerNote?: string;
  orderTotal?: string;
  itemTotal?: number;
  barCodeUrl?: string;
  qrCodeUrl?: string;
  createdAt?: string;
  updatedAt?: string;
  sellerEmail?: string;
  department?: string;
}

export default function ManagerOrder() {
  const location = useLocation();
  const [orderStatistic, setOrderStatistic] = useState<any>([]);
  const [exportOrders, setExportOrders] = useState<ExportItemProps[]>([]);
  const [providers, setProviders] = useState<Provider>([]);
  const [departments, setDepartments] = useState<Department>([]);
  const [providerOptions, setProviderOptions] = useState<any>([{ label: 'Providers', value: '' }]);
  const [departmentOptions, setDepartmentOptions] = useState<any>([{ label: 'All Department', value: '' }]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [previousSearch, setPreviousSearch] = useState('');
  const [customDays, setCustomDays] = useState(0);

  const [orders, setOrders] = useState<Order>([]);

  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') || '';
  const page = searchParams.get('page') || '1';
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_ORDER_SIZE_DEFAULT;
  const search = searchParams.get('search') || '';
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const idOrderDetail = searchParams.get('idOrderDetail') || '';
  const storeId = searchParams.get('storeId') || '';
  const externalId = searchParams.get('externalId') || '';
  const providerId = searchParams.get('providerId') || '';
  const country = searchParams.get('country') || '';
  const departmentId = searchParams.get('departmentId') || '';
  const trackingNumber = searchParams.get('trackingNumber') || '';
  const email = searchParams.get('email') || '';
  const archived = searchParams.get('archived') || '';
  const providerOrderId = searchParams.get('providerOrderId') || '';
  const shippingType = searchParams.get('shippingType') || '';
  const trackingStatus = searchParams.get('trackingStatus') || '';
  const sort = searchParams.get('sort') || '';
  const order = searchParams.get('order') || '';
  const externalIds = searchParams.getAll('externalIds') || '';
  const rangePresets = [
    { label: 'Today', value: [dayjs(), dayjs()] },
    { label: 'Yesterday', value: [dayjs().subtract(1, 'day'), dayjs().subtract(1, 'day')] },
    { label: '7 days', value: [dayjs().subtract(7, 'day'), dayjs()] },
    { label: '14 days', value: [dayjs().subtract(14, 'day'), dayjs()] },
    { label: '30 days', value: [dayjs().subtract(30, 'day'), dayjs()] },
  ];

  const [openEditBulkOrderModal, setOpenEditBulkOrderModal] = useState(false);

  const handleChangeExternalIds = (values: { externalIds: string }) => {
    searchParams.delete('externalIds');
    if (values.externalIds === '')
      setSearchParams({
        ...Object.fromEntries(searchParams),
      });
    else if (values.externalIds) {
      const externalIds = values.externalIds.split('\n').join(',');
      setSearchParams({
        ...Object.fromEntries(searchParams),
        externalIds,
      });
    }

    setOpenEditBulkOrderModal(false);
  };
  const productId = searchParams.get('productId') || '';

  const shippingTypeOptions = [
    { label: 'Shipping Type', value: '' },
    { label: 'Seller', value: ShippingType.Normal },
    { label: 'Label', value: ShippingType.Label },
  ];
  const trackingStatusOptions = [
    { label: 'Tracking', value: '' },
    ...Object.entries(TrackingStatus).map(([key, value]) => ({ label: value, value })),
  ];

  function renameOrder(order: any) {
    const renamedOrder = {};
    for (const key in order) {
      if (key in ORDER_EXPORT_HEADERS) {
        // @ts-expect-error types
        renamedOrder[ORDER_EXPORT_HEADERS[key]] = order[key];
      }
    }

    return renamedOrder;
  }

  const handleExport = () => {
    const statistics = exportOrders.reduce(
      (acc: { quantity: number; itemTotal: number }, order) => {
        acc.quantity += order.quantity || 0;
        acc.itemTotal += order.itemTotal || 0;

        return acc;
      },
      { quantity: 0, itemTotal: 0 },
    );

    const exports = structuredClone(exportOrders);

    exports.push({
      externalId: 'Total',
      quantity: statistics.quantity,
      itemTotal: statistics.itemTotal,
    });

    const ws = XLSX.utils.json_to_sheet(exports.map(renameOrder));

    XLSX.utils.sheet_add_json(ws, exports, { origin: 'A2', skipHeader: true });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, `Orders-${Date.now()}.xlsx`);
  };

  const debounceSearch = useDebounce(search, 500);

  useEffect(() => {
    if (!location.search) setSearchParams({ page: '1', limit: '50' });
  }, []);

  const updateSearchParams = (key: string, value: string) => {
    if (!value || value === '') {
      searchParams.delete(key);
      setSearchParams({ ...Object.fromEntries(searchParams), page: '1', limit: pageSize.toString() });
    } else {
      setSearchParams({ ...Object.fromEntries(searchParams), [key]: value, page: '1', limit: pageSize.toString() });
    }
  };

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

  const getQuery = (params?: any) => {
    const paramsPrimary = {
      page,
      limit: pageSize,
      status,
      search,
      storeId,
      externalId,
      trackingNumber,
      email,
      providerId,
      country,
      departmentId,
      from,
      to,
      archived,
      providerOrderId,
      shippingType,
      trackingStatus,
      sort,
      order,
      externalIds,
      productId,
    };
    const query = toQueryString({ ...paramsPrimary, ...params });

    return query;
  };

  const fetchOrders = async () => {
    setLoading(true);
    setPreviousSearch(location.search);
    try {
      const resp = await RepositoryRemote.order.getAllOrders(getQuery());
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
      setDepartments(resp?.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchOrderStatistics = async () => {
    try {
      const resp = await RepositoryRemote.order.getStatisticOrders(getQuery());
      setOrderStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const onChangeStatus = (key: string) => {
    if (key === 'Archived') {
      setSearchParams({
        ...Object.fromEntries(searchParams),
        archived: 'true',
        page: '1',
        limit: pageSize.toString(),
      });
      searchParams.delete('status');

      return;
    }
    const status = key === 'none' ? '' : key;
    if (!status) {
      searchParams.delete('status');
      searchParams.delete('archived');
      setSearchParams({ ...Object.fromEntries(searchParams), page: '1', limit: pageSize.toString() });
    } else {
      setSearchParams({ ...Object.fromEntries(searchParams), status, limit: pageSize.toString(), page: '1' });
      searchParams.delete('archived');
    }
  };

  const fetchProviders = async (query: string) => {
    try {
      const resp = await RepositoryRemote.providers.getProviders(query);
      setProviders(resp?.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleCustomDaysChange = (value: any) => {
    setCustomDays(value);
    onRangeChange(
      null,
      [dayjs().subtract(value, 'day').subtract(3, 'month').toString(), dayjs().subtract(value, 'day').toString()],
      true,
    );
  };

  useEffect(() => {
    if (!idOrderDetail) {
      fetchProviders('?page=1&limit=100');
      fetchDepartments('?page=1&limit=100');
      fetchOrderStatistics();
    }
  }, []);

  useEffect(() => {
    if (providers?.data && providerOptions.length === 1) {
      const options = providers?.data.map((provider: any) => ({ label: provider.name, value: provider._id }));
      setProviderOptions([...providerOptions, ...options]);
    }
  }, [providers]);

  useEffect(() => {
    if (departments?.data && departmentOptions.length === 1) {
      const options = departments?.data.map((department: any) => ({
        label: department.name,
        value: department._id,
      }));
      setDepartmentOptions([...departmentOptions, ...options]);
    }
  }, [departments]);

  const handleChangeSearch = (event: React.ChangeEvent<HTMLInputElement>) => {
    updateSearchParams('search', event.target.value);
  };

  const handleChangeExternalId = (event: React.ChangeEvent<HTMLInputElement>) => {
    updateSearchParams('externalId', event.target.value);
  };

  const handleChangeProviderId = (value: string) => {
    updateSearchParams('providerId', value);
  };

  const handleChangeCountry = (country: string) => {
    updateSearchParams('country', country);
  };

  const handleChangeDepartmentId = (value: string) => {
    updateSearchParams('departmentId', value);
  };

  const handleChangeProviderOrderId = (event: React.ChangeEvent<HTMLInputElement>) => {
    updateSearchParams('providerOrderId', event.target.value);
  };

  const handleChangeTrackingNumber = (event: React.ChangeEvent<HTMLInputElement>) => {
    updateSearchParams('trackingNumber', event.target.value);
  };

  const handleChangeEmail = (event: React.ChangeEvent<HTMLInputElement>) => {
    updateSearchParams('email', event.target.value);
  };

  const handleChangeShippingType = (shippingType: string) => {
    updateSearchParams('shippingType', shippingType);
  };

  const handleChangeTrackingStatus = (trackingStatus: string) => {
    updateSearchParams('trackingStatus', trackingStatus);
  };

  const getTableParams = () => {
    return {
      page: Number(page),
      pageSize: Number(pageSize),
      total,
      pageSizeOptions: [...PAGE_SIZE_OPTIONS, '500'],
      showSizeChanger: true,
    };
  };

  const fetchData = () => {
    fetchOrders();
    fetchOrderStatistics();
  };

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
    storeId,
    externalId,
    providerId,
    country,
    trackingNumber,
    archived,
    email,
    providerOrderId,
    shippingType,
    trackingStatus,
    sort,
    order,
    externalIds,
    productId,
  ]);

  useEffect(() => {
    if (!idOrderDetail) {
      fetchOrders();
    }
  }, [page, pageSize]);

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

  const itemsTab: TabsProps['items'] = [
    {
      key: 'none',
      label: `All orders (${orderStatistic?.total || 0})`,
    },
    {
      key: OrderStatus.Pending,
      label: `Pending (${orderStatistic?.Pending || 0})`,
    },
    {
      key: OrderStatus.OnHold,
      label: `On hold (${orderStatistic?.OnHold || 0})`,
    },
    {
      key: OrderStatus.Processing,
      label: `Processing (${orderStatistic?.Processing || 0})`,
    },
    {
      key: OrderStatus.TrackingMissing,
      label: `TrackingMissing (${orderStatistic?.TrackingMissing || 0})`,
    },
    {
      key: OrderStatus.InProduction,
      label: `In production (${orderStatistic?.InProduction || 0})`,
    },
    {
      key: OrderStatus.OutForDelivery,
      label: `Out For Delivery (${orderStatistic?.OutForDelivery || 0})`,
    },
    {
      key: OrderStatus.Delivered,
      label: `Delivered (${orderStatistic?.Delivered || 0})`,
    },
    {
      key: OrderStatus.TrackingHold,
      label: `Tracking Hold (${orderStatistic?.TrackingHold || 0})`,
    },
    {
      key: OrderStatus.Completed,
      label: `Completed (${orderStatistic?.Completed || 0})`,
    },
    {
      key: OrderStatus.Canceled,
      label: `Canceled (${orderStatistic?.Canceled || 0})`,
    },
    {
      key: 'Archived',
      label: `Archived`,
    },
  ];

  function download(filename: string, text: string) {
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const element = document.createElement('a');
    element.setAttribute('href', url);
    element.setAttribute('download', filename);

    element.style.display = 'none';
    document.body.appendChild(element);

    element.click();

    document.body.removeChild(element);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="flex justify-between items-end mt-4">
        <div>
          <h3 className="text-[25px]">Orders</h3>
        </div>
        <div className="flex justify-end gap-2">
          <Button onClick={handleExport}>
            <div className="flex items-center gap-1">
              <FileDown size={18} />
              Export
            </div>
          </Button>

          {/* {[RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Logistics].includes(profile?.role.name as RoleType) && ( */}
          <>
            <Button
              onClick={() => {
                // upload a csv file to /import-order-base-cost endpoint
                const fileInput = document.createElement('input');
                fileInput.type = 'file';
                fileInput.accept = '.csv';
                fileInput.onchange = (event) => {
                  const file = (event.target as HTMLInputElement).files?.[0];
                  fileInput.remove();
                  // read file content as text
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = async (event) => {
                      const fileContent = event.target?.result;
                      const resp = await RepositoryRemote.order.importOrderBaseCost({
                        fileContent: fileContent as string,
                      });
                      download('order-base-cost.csv', resp.data);
                    };
                    reader.readAsText(file);

                    toast.success('Success');
                  }
                };

                fileInput.click();
              }}
            >
              <div className="flex items-center gap-1">
                <FileUp size={18} />
                Import Base Cost
              </div>
            </Button>
          </>
          {/* )} */}
        </div>
      </div>
      <div className="flex gap-3 items-center mt-6">
        <Input
          placeholder="External ID"
          defaultValue={externalId || ''}
          value={externalId}
          onChange={handleChangeExternalId}
          className="w-[250px]"
        />
        <Button
          onClick={() => {
            setOpenEditBulkOrderModal(true);
          }}
        >
          <SearchIcon size={16} />
        </Button>
        <Input
          placeholder="ID / Code"
          defaultValue={search || ''}
          value={search}
          onChange={handleChangeSearch}
          className="w-[250px]"
        />
        <Input
          placeholder="Tracking number"
          defaultValue={trackingNumber || ''}
          value={trackingNumber}
          onChange={handleChangeTrackingNumber}
          className="w-[250px]"
        />
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          placeholder="Shipping type"
          onChange={(value) => {
            handleChangeShippingType(value);
          }}
          className="w-[250px]"
          options={shippingTypeOptions}
          defaultValue={shippingType}
        />
        {/* <Input
          placeholder="Provider"
          defaultValue={providerId || ''}
          value={params.providerId}
          onChange={handleChangeProviderId}
          className="w-[250px]"
        /> */}
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          placeholder="Provider"
          onChange={handleChangeProviderId}
          className="w-[250px]"
          options={providerOptions}
          defaultValue={providerId}
        />
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          placeholder="Tracking Status"
          onChange={handleChangeTrackingStatus}
          className="w-[250px]"
          options={trackingStatusOptions}
          defaultValue={trackingStatus}
        />
        <ProductSearchDynamic idOrderDetail={idOrderDetail} />
        <StoreSearchDynamic idOrderDetail={idOrderDetail} />
      </div>

      <div className="flex gap-3 items-center mt-6">
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          placeholder="Provider"
          onChange={handleChangeDepartmentId}
          className="w-[300px]"
          options={departmentOptions}
          defaultValue={departmentId}
        />
        <Input
          placeholder="Seller Email"
          defaultValue={email || ''}
          value={email}
          onChange={handleChangeEmail}
          className="w-[300px]"
        />
        <Input
          placeholder="Provider Order ID"
          value={providerOrderId}
          defaultValue={providerOrderId || ''}
          onChange={handleChangeProviderOrderId}
          className="w-[300px]"
        />
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          placeholder="Country"
          onChange={(value) => {
            handleChangeCountry(value);
          }}
          className="w-[250px]"
          options={[
            {
              label: 'All',
              value: '',
            },
            {
              label: 'China',
              value: 'China',
            },
            {
              label: 'Non-China',
              value: 'Non-China',
            },
            {
              label: 'Stock',
              value: 'Stock',
            },
          ]}
          defaultValue={country}
        />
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
          items={itemsTab?.map((item) => ({
            children: (
              <MangerOrderTable
                params={getTableParams()}
                orders={orders && orders.length ? orders : []}
                loading={loading}
                handleTableChange={handleTableChange}
                selectExportOrders={[exportOrders, setExportOrders]}
                reload={fetchData}
              />
            ),
            ...item,
          }))}
          activeKey={archived ? 'Archived' : status || 'none'}
          onChange={onChangeStatus}
          className="font-semibold"
          size="large"
        />
      </div>

      <BulkOrderIdModal
        modalTitle="Bulk Order Search"
        isOpenModal={[openEditBulkOrderModal, setOpenEditBulkOrderModal]}
        onFinish={handleChangeExternalIds}
      />
    </div>
  );
}

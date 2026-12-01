import type { MenuProps, TabsProps } from '@/components/compat';
import { Button, DatePicker, Dropdown, Input, Select, Tabs } from '@/components/compat';
import { toast } from 'sonner';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { FileDown, FileUp, Plus, RefreshCcw, Search } from '@/components/icons';
import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { Tracking, Provider, Department } from 'shared';
import { RoleType, TrackingStatus, PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS, TRACKING_EXPORT_HEADERS } from 'shared';
import * as XLSX from 'xlsx';
import BreadCrumb from '../../components/common/BreadCrumb';
import BulkOrderId from '../../components/Orders/ordersTable/BulkOrderId';
import { PATHS } from '../../constants/paths';
import { useDebounce } from '../../hooks/useDebounce';
import type { BreadCrumbItem } from '../../types';
import TrackingTable from '../../components/tracking/TrackingTable';
import TrackingFormModal from '../../components/tracking/TrackingFormModal';
import { useAuthStore } from '../../store/authStore';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

export interface ExportItemTrackingProps {
  trackingNumber?: string;
  orderId?: string;
  status?: string;
  startDate?: Date;
  detail?: string;
  lastFetchedAt?: Date;
  carrier?: string;
  userId?: string;
  providerId?: string;
  weight?: string;
  note?: string;
  price?: number;
}

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.TRACKING,
    title: 'Trackings',
  },
  {
    path: PATHS.TRACKING,
    title: 'All Trackings',
  },
];

const { RangePicker } = DatePicker;
const rangePresets: any = [
  { label: 'Today', value: [dayjs().add(0, 'd'), dayjs()] },
  { label: 'Yesterday', value: [dayjs().add(-1, 'd'), dayjs().add(-1, 'd')] },
  { label: '7 days', value: [dayjs().add(-7, 'd'), dayjs()] },
  { label: '14 days', value: [dayjs().add(-14, 'd'), dayjs()] },
  { label: '30 days', value: [dayjs().add(-30, 'd'), dayjs()] },
];

export type RangeValueType<DateType> = [start: DateType | null | undefined, end: DateType | null | undefined];

export default function AllTrackings() {
  const location = useLocation();
  const navigate = useNavigate();
  const { profile } = useAuthStore();
  const [trackingStatistic, setTrackingStatistic] = useState<any>([]);
  const [openCreateTrackingModal, setOpenCreateTrackingModal] = useState(false);

  const [trackings, setTrackings] = useState<Tracking[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status');
  const page = searchParams.get('page') || '1';
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const orderId = searchParams.get('orderId');
  const trackingNumber = searchParams.get('trackingNumber');
  const orderIdIn = searchParams.get('orderIdIn') || '';
  const trackingNumberIn = searchParams.get('trackingNumberIn') || '';
  const providerId = searchParams.get('providerId') || '';
  const departmentId = searchParams.get('departmentId') || '';

  const [params, setParams] = useState({
    orderId: orderId || '',
    trackingNumber: trackingNumber || '',
    providerId: providerId || '',
    departmentId: departmentId || '',
  });

  const [openBulkOrderIdModal, setOpenBulkOrderIdModal] = useState(false);
  const [openBulkTrackingModal, setOpenBulkTrackingModal] = useState(false);

  const [exportTrackings, setExportTrackings] = useState<ExportItemTrackingProps[]>([]);
  const exportItems: MenuProps['items'] = [
    {
      key: '1',
      label: <p onClick={() => handleSelectExport()}>By Tracking Selected</p>,
    },
    {
      key: '2',
      label: <p onClick={() => handleSendExportTrackings()}>By Time Selected</p>,
    },
  ];

  const refreshItems: MenuProps['items'] = [
    {
      key: '1',
      label: <p onClick={() => handleRefetchNormal()}>Normal</p>,
    },
    {
      key: '2',
      label: <p onClick={() => handleRefetchOverride()}>Override</p>,
    },
  ];

  const handleSendExportTrackings = async () => {
    if (!from && !to) {
      toast.error('Please select time to export!');

      return;
    }

    const dataSubmit = {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    };

    try {
      await RepositoryRemote.exports.exportTrackings(dataSubmit);
      toast.success('Send export trackings successfully');
    } catch (error) {
      handleAxiosError(error);
    }
  };

  function renameTracking(order: any) {
    const renamedOrder = {};
    for (const key in order) {
      if (key in TRACKING_EXPORT_HEADERS) {
        // @ts-expect-error types
        renamedOrder[TRACKING_EXPORT_HEADERS[key]] = order[key];
      }
    }

    return renamedOrder;
  }

  const handleSelectExport = () => {
    console.log('🚀 ~ handleSelectExport ~ exportTrackings:', exportTrackings);

    const ws = XLSX.utils.json_to_sheet(exportTrackings.map(renameTracking));

    XLSX.utils.sheet_add_json(ws, exportTrackings, { origin: 'A2', skipHeader: true });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, `Orders-${Date.now()}.xlsx`);
  };

  const debouncedExternal = useDebounce(params.orderId, 500);
  const debouncedTrackingNumber = useDebounce(params.trackingNumber, 500);

  const isInitialMount = useRef(true);

  useEffect(() => {
    if (!location.search) setSearchParams({ page: '1', limit: '20' });
  }, []);

  const onFinish = async (values: any) => {
    const dataSubmit = {
      ...values,
      startDate: values.startDate ? values.startDate.format('YYYY-MM-DD') : undefined,
    };

    try {
      await RepositoryRemote.trackings.createTracking(dataSubmit);
      toast.success('Create tracking success!');
      setOpenCreateTrackingModal(false);
      handleReload();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const updateSearchParams = (key: string, value: string) => {
    if (!value) {
      searchParams.delete(key);
      setSearchParams({ ...Object.fromEntries(searchParams), page: '1', limit: pageSize.toString() });
    } else {
      setSearchParams({ ...Object.fromEntries(searchParams), [key]: value, page: '1', limit: pageSize.toString() });
    }
  };

  useEffect(() => {
    if (isInitialMount.current) return;
    updateSearchParams('orderId', debouncedExternal);
  }, [debouncedExternal]);

  useEffect(() => {
    if (isInitialMount.current) return;
    updateSearchParams('trackingNumber', debouncedTrackingNumber);
  }, [debouncedTrackingNumber]);
  const handleTableChange = (pagination: { current: number; pageSize: number }) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current),
      limit: String(pagination.pageSize),
    });
  };

  const handleRefetchNormal = async () => {
    try {
      await RepositoryRemote.trackings.refetchTrackings();
      handleReload();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleRefetchOverride = async () => {
    try {
      await RepositoryRemote.trackings.refetchOverrideTrackings();
      handleReload();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const getQuery = (params?: any) => {
    const paramsPrimary = {
      page,
      pageSize,
      status,
      orderId,
      orderIdIn,
      trackingNumber,
      trackingNumberIn,
      providerId,
      departmentId,
      from,
      to,
    };
    const query = { ...paramsPrimary, ...params };

    return (
      `?page=${query.page}&limit=${query.pageSize}` +
      `${query.status ? (Object.values(TrackingStatus).includes(query.status) ? `&status=${query.status}` : `&${query.status}=true`) : ''}` +
      `${query.orderId ? `&orderId=${query.orderId}` : ''}` +
      `${query.orderIdIn ? `&orderIdIn=${query.orderIdIn}` : ''}` +
      `${query.trackingNumber ? `&trackingNumber=${query.trackingNumber}` : ''}` +
      `${query.trackingNumberIn ? `&trackingNumberIn=${query.trackingNumberIn}` : ''}` +
      `${query.providerId ? `&providerId=${query.providerId}` : ''}` +
      `${query.departmentId ? `&departmentId=${query.departmentId}` : ''}` +
      `${query.from ? `&from=${query.from}` : ''}` +
      `${query.to ? `&to=${query.to}` : ''}`
    );
  };

  const fetchProviders = async () => {
    try {
      const resp = await RepositoryRemote.providers.getProviders('?page=1&limit=100');
      setProviders(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchDepartments = async () => {
    try {
      const resp = await RepositoryRemote.departments.getDepartments('?page=1&limit=100');
      setDepartments(resp?.data.data);
    } catch (error) {
      // handleAxiosError(error);
      console.log(error);
    }
  };

  // useEffect(() => {
  //   fetchProviders();
  //   fetchDepartments();
  // }, []);

  const fetchDataAllTrackings = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.trackings.getTrackings(getQuery());
      setTrackings(resp?.data.data);
      setTotal(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const fetchStatisticTrackings = async () => {
    try {
      const resp = await RepositoryRemote.trackings.getTrackingStatistics(getQuery());
      setTrackingStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleReload = () => {
    fetchDataAllTrackings();
    fetchStatisticTrackings();
  };

  useEffect(() => {
    isInitialMount.current = false;
    fetchDataAllTrackings();
    fetchStatisticTrackings();
  }, [location.search]);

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

  const handleChangeOrderId = (event: React.ChangeEvent<HTMLInputElement>) => {
    setParams({
      ...params,
      orderId: event.target.value,
    });
  };

  const handleChangeTrackingNumber = (event: React.ChangeEvent<HTMLInputElement>) => {
    setParams({
      ...params,
      trackingNumber: event.target.value,
    });
  };

  const handleChangeProviderId = (providerId: string) => {
    updateSearchParams('providerId', providerId);
  };

  const handleChangeDepartmentId = (departmentId: string) => {
    updateSearchParams('departmentId', departmentId);
  };

  const handleChangeBulkOrderIds = (values: { orderIdIn: string }) => {
    searchParams.delete('orderIdIn');
    if (!values.orderIdIn || values.orderIdIn === '') {
      setSearchParams({ ...Object.fromEntries(searchParams) });
    } else {
      const ids = values.orderIdIn
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .join(',');
      setSearchParams({ ...Object.fromEntries(searchParams), orderIdIn: ids });
    }
    setOpenBulkOrderIdModal(false);
  };

  const handleChangeBulkTrackingNumbers = (values: { trackingNumberIn: string }) => {
    searchParams.delete('trackingNumberIn');
    if (!values.trackingNumberIn || values.trackingNumberIn === '') {
      setSearchParams({ ...Object.fromEntries(searchParams) });
    } else {
      const nums = values.trackingNumberIn
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .join(',');
      setSearchParams({ ...Object.fromEntries(searchParams), trackingNumberIn: nums });
    }
    setOpenBulkTrackingModal(false);
  };

  const getTableParams = () => {
    return {
      page: Number(page),
      pageSize: Number(pageSize),
      total,
      pageSizeOptions: PAGE_SIZE_OPTIONS,
      showSizeChanger: true,
    };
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

  const itemsTab: TabsProps['items'] = [
    {
      key: 'none',
      label: `All (${trackingStatistic?.total || 0})`,
    },
    {
      key: TrackingStatus.Pending,
      label: `Pending (${trackingStatistic?.Pending || 0})`,
    },
    {
      key: TrackingStatus.Created,
      label: `Created (${trackingStatistic?.Created || 0})`,
    },
    {
      key: TrackingStatus.InTransit,
      label: `In Transit (${trackingStatistic?.InTransit || 0})`,
    },
    {
      key: TrackingStatus.Delivered,
      label: `Delivered (${trackingStatistic?.Delivered || 0})`,
    },
    // {
    //   key: TrackingStatus.Error,
    //   label: `Error (${trackingStatistic?.Error || 0})`,
    // },
    // {
    //   key: TrackingStatus.PickupHeld,
    //   label: `Pickup Held (${trackingStatistic?.PickupHeld || 0})`,
    // },
    // {
    //   key: TrackingStatus.NotFound,
    //   label: `Not Found (${trackingStatistic?.NotFound || 0})`,
    // },
    // {
    //   key: 'overdue3Days',
    //   label: `Overdue 3 days (${trackingStatistic?.overdue3Days || 0})`,
    // },
    // {
    //   key: 'overdue5Days',
    //   label: `Overdue 5 days (${trackingStatistic?.overdue5Days || 0})`,
    // },
    // {
    //   key: 'overdue30Days',
    //   label: `Deliver Overdue 30 days (${trackingStatistic?.overdue30Days || 0})`,
    // },
  ];


  return (
    <div className="">
      
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="flex flex-col md:flex-row md:justify-between md:items-end mt-4 gap-3">
        <div>
          <h3 className="text-[20px] md:text-[25px]">Trackings</h3>
        </div>
        {[RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics].includes(profile?.role.name as RoleType) && (
          <div className="flex gap-2 flex-wrap">
            <Dropdown menu={{ items: refreshItems }} placement="bottomLeft">
              <Button>
                <div className="flex items-center gap-1">
                  <RefreshCcw size={18} />
                  Refresh
                </div>
              </Button>
            </Dropdown>
            <Dropdown menu={{ items: exportItems }} placement="bottomLeft">
              <Button>
                <div className="flex items-center gap-1">
                  <FileDown size={18} />
                  Export tracking
                </div>
              </Button>
            </Dropdown>
            <Button onClick={() => navigate(PATHS.IMPORT_TRACKING)}>
              <div className="flex items-center gap-1">
                <FileUp size={18} />
                Import CSV
              </div>
            </Button>
            <Button type="primary" onClick={() => setOpenCreateTrackingModal(true)}>
              <div className="flex items-center gap-1">
                <Plus size={18} />
                Create new tracking
              </div>
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:gap-3 sm:items-center gap-2 mt-4 md:mt-6 flex-wrap">
        <div className="flex gap-1 items-center">
          <Input
            placeholder="Order ID"
            defaultValue={orderId || ''}
            value={params.orderId}
            onChange={handleChangeOrderId}
            className="w-full sm:w-[250px]"
          />
          <Button onClick={() => setOpenBulkOrderIdModal(true)}>
            <Search size={16} />
          </Button>
        </div>

        <div className="flex gap-1 items-center">
          <Input
            placeholder="Tracking number"
            defaultValue={trackingNumber || ''}
            value={params.trackingNumber}
            onChange={handleChangeTrackingNumber}
            className="w-full sm:w-[250px]"
          />
          <Button onClick={() => setOpenBulkTrackingModal(true)}>
            <Search size={16} />
          </Button>
        </div>

        {/* <Select
          showSearch
          filterOption={false}
          placeholder="Provider"
          onChange={handleChangeProviderId}
          className="w-[250px]"
          options={[
            {
              label: 'Providers',
              value: '',
            },
            ...(providers?.map((provider) => ({
              label: provider.name,
              value: provider._id,
            })) || []),
          ]}
          defaultValue={providerId}
        /> */}

        {/* {profile && [RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics].includes(profile?.role.name as RoleType) && (
          <Select
            showSearch
            filterOption={false}
            placeholder="Department"
            onChange={handleChangeDepartmentId}
            className="w-[250px]"
            options={[
              {
                label: 'All Departments',
                value: '',
              },
              ...(departments?.map((department) => ({
                label: department.name,
                value: department._id,
              })) || []),
            ]}
            defaultValue={departmentId}
          />
        )} */}

        <RangePicker
          popupClassName="text-[12px]"
          presets={[...rangePresets.map((item: any) => ({ ...item, value: item.value as RangeValueType<Dayjs> }))]}
          format="YYYY-MM-DD"
          onChange={onRangeChange}
          value={[from ? dayjs(from) : undefined, to ? dayjs(to) : undefined] as any}
        />
        <Button type="primary">
          <div className="flex items-center gap-1">
            <Search size={18} />
            Search
          </div>
        </Button>
        <p>
          Total: <span className="font-semibold text-primary">{total} trackings</span>
        </p>
      </div>
      <div className="mt-2">
        <Tabs
          items={itemsTab?.map((item) => ({
            children: (
              <TrackingTable
                params={getTableParams()}
                trackings={trackings && trackings.length ? trackings : []}
                loading={loading}
                handleTableChange={handleTableChange}
                reload={handleReload}
                selectExportTrackings={[exportTrackings, setExportTrackings]}
              />
            ),
            ...item,
          }))}
          activeKey={status || 'none'}
          onChange={onChangeStatus}
          className="font-semibold"
          size="large"
        />
      </div>

      <TrackingFormModal
        modalTitle="Create new tracking"
        isOpenModal={[openCreateTrackingModal, setOpenCreateTrackingModal]}
        onFinish={onFinish}
      />

      <BulkOrderId
        modalTitle="Bulk Order ID Search"
        isOpenModal={[openBulkOrderIdModal, setOpenBulkOrderIdModal]}
        onFinish={handleChangeBulkOrderIds}
        fieldName="orderIdIn"
        paramKey="orderIdIn"
        placeholder="Maximum is 100 orders, each line is an order ID"
      />

      <BulkOrderId
        modalTitle="Bulk Tracking Number Search"
        isOpenModal={[openBulkTrackingModal, setOpenBulkTrackingModal]}
        onFinish={handleChangeBulkTrackingNumbers}
        fieldName="trackingNumberIn"
        paramKey="trackingNumberIn"
        placeholder="Maximum is 100 tracking numbers, each line is a tracking number"
      />
    </div>
  );
}

import { Trans, useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Checkbox, Drawer, Dropdown, Select, Input, Tabs, InputNumber } from '@/components/compat';
/* eslint-disable react/no-unstable-nested-components */
import type { MenuProps, TablePaginationConfig } from '@/components/compat';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { BarChart3, Copy, FileDown, FileUp, Filter, Hash, PlusCircle, RefreshCcw, Search, SquareMenu, Truck, X } from '@/components/icons';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { useIsMobile } from '@/hooks/useMediaQuery';
import type { Order, Store, User, Provider, Department } from 'shared';
import {
  ORDER_EXPORT_HEADERS,
  OrderStatus,
  PAGE_ORDER_SIZE_DEFAULT,
  PAGE_SIZE_OPTIONS,
  RoleType,
  ShippingMethod,
  ShippingType,
  toQueryString,
  TrackingStatus,
} from 'shared';
import * as XLSX from 'xlsx';
import { PageShell } from '@/components/shell/PageShell';
import { PATHS } from '@/constants/paths';
import { useDebounce } from '@/hooks/useDebounce';
import OrderTable from '@/components/Orders/ordersTable';
import { useAuthStore } from '@/store/authStore';
import { RepositoryRemote } from '@/services';
import { handleAxiosError } from '@/utils';
import ProductSearchDynamic from '@/components/Orders/ordersTable/ProductSearchDynamic';
import { PeriodRangeBar } from '@/components/home/PeriodRangeBar';
import StoreSearchDynamic from '@/components/Orders/ordersTable/StoreSearchDynamic';
import ProductStatisticsModal from './ProductStatisticsModal';

const createOrderDropdownItems: MenuProps['items'] = [
  // {
  //   key: '1',
  //   label: <Link to="/orders/create">Manual order</Link>,
  // },
  {
    key: '2',
    label: <Link to="/orders/create-label-order">Label order</Link>,
  },
];

export type RangeValueType<DateType> = [start: DateType | null | undefined, end: DateType | null | undefined];

export type ExportableOrder = Record<keyof typeof ORDER_EXPORT_HEADERS, unknown> & {
  // Field bổ sung cho export "By Order Selected" (factory format)
  sellerRemark?: unknown;
  shopName?: unknown;
  providerSku?: unknown;
  variantCode?: unknown;
  printSide?: unknown;
  printType?: unknown;
  frontPushedName?: unknown;
  backPushedName?: unknown;
  mockupPushedName?: unknown;
  // Field bổ sung cho export "By Design Tracking" (SuperAdmin only)
  color?: unknown;
  size?: unknown;
  // Field bổ sung cho export "By Skin Card" — design cánh tay (sleeve)
  leftArtworkUrl?: unknown;
  rightArtworkUrl?: unknown;
};

export default function AllOrders() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [stores, setStores] = useState<Store>([]);
  const [orderStatistic, setOrderStatistic] = useState<any>([]);
  const [providers, setProviders] = useState<Provider>([]);
  const [departments, setDepartments] = useState<Department>([]);
  const [exportOrders, setExportOrders] = useState<ExportableOrder[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [orders, setOrders] = useState<Order>([]);
  const [customDays, setCustomDays] = useState(0);
  const [statsOpen, setStatsOpen] = useState(false);
  const [syncingBaseCost, setSyncingBaseCost] = useState(false);
  const [syncingTracking, setSyncingTracking] = useState(false);
  const [copyingPhysical, setCopyingPhysical] = useState(false);


  const profile = useMemo(() => useAuthStore.getState().profile, []);
  const isAdmin =
    profile?.role?.name === RoleType.Admin || profile?.role?.name === RoleType.SuperAdmin;

  const [searchParams, setSearchParams] = useSearchParams(
    {
      from: dayjs().startOf('month').format('YYYY-MM-DD'),
      to: dayjs().endOf('month').format('YYYY-MM-DD'),
    }
  );
  const status = searchParams.get('status') || '';
  const pageNumber = parseInt(searchParams.get('page') as string) || 1;
  const pageSize = parseInt(searchParams.get('limit') as string) || 20;
  const search = searchParams.get('search') || '';
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const idOrderDetail = searchParams.get('idOrderDetail') || '';
  const storeId = searchParams.get('storeId') || '';
  const externalId = searchParams.get('externalId') || '';
  const country = searchParams.get('country') || '';
  const providerId = searchParams.get('providerId') || '';
  const departmentId = searchParams.get('departmentId') || '';
  const productId = searchParams.get('productId') || '';
  const trackingNumber = searchParams.get('trackingNumber') || '';
  const archived = searchParams.get('archived') || '';
  const email = searchParams.get('email') || '';
  const shippingType = searchParams.get('shippingType') || '';
  const shippingMethod = searchParams.get('shippingMethod') || '';
  const trackingStatus = searchParams.get('trackingStatus') || '';
  const sort = searchParams.get('sort') || '';
  const order = searchParams.get('order') || '';
  const externalIds = searchParams.getAll('externalIds') || [];
  const trackingNumberIn = searchParams.get('trackingNumberIn') || '';
  const cacheKey = searchParams.get('cacheKey') || '';
  const referrerEmail = searchParams.get('referrerEmail') || '';
  const missingBaseCost = searchParams.get('missingBaseCost') === 'true';
  const designIncomplete7d = searchParams.get('designIncomplete7d') === 'true';

  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const [externalIdInput, setExternalIdInput] = useState(
    externalIds.length ? externalIds.join(', ') : externalId,
  );
  const [trackingInput, setTrackingInput] = useState(
    trackingNumberIn ? trackingNumberIn.split(',').join(', ') : trackingNumber,
  );
  const debouncedExternalId = useDebounce(externalIdInput, 500);
  const debouncedTracking = useDebounce(trackingInput, 500);

  // Bulk-search: 1 token → single param, nhiều token (paste list) → bulk param
  const parseTokens = (raw: string) => raw.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);

  const buildTokenParams = (
    next: Record<string, string>,
    raw: string,
    singleKey: string,
    bulkKey: string,
  ) => {
    const tokens = parseTokens(raw);
    delete next[singleKey];
    delete next[bulkKey];
    if (tokens.length > 1) next[bulkKey] = tokens.join(',');
    else if (tokens.length === 1) next[singleKey] = tokens[0];
  };

  const applyTokenSearch = (
    raw: string,
    singleKey: string,
    bulkKey: string,
    curSingle: string,
    curBulk: string,
  ) => {
    const tokens = parseTokens(raw);
    const nextSingle = tokens.length === 1 ? tokens[0] : '';
    const nextBulk = tokens.length > 1 ? tokens.join(',') : '';
    if (nextSingle === curSingle && nextBulk === curBulk) return;
    const next: Record<string, string> = { ...Object.fromEntries(searchParams) };
    buildTokenParams(next, raw, singleKey, bulkKey);
    next.page = '1';
    setSearchParams(next);
  };

  useEffect(() => {
    applyTokenSearch(debouncedExternalId, 'externalId', 'externalIds', externalId, externalIds.join(','));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedExternalId]);

  useEffect(() => {
    applyTokenSearch(debouncedTracking, 'trackingNumber', 'trackingNumberIn', trackingNumber, trackingNumberIn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedTracking]);

  // Reverse-sync khi param đổi từ ngoài (clear filters, URL...)
  useEffect(() => {
    const fromParams = externalIds.length ? externalIds.join(', ') : externalId;
    if (parseTokens(externalIdInput).join(',') !== parseTokens(fromParams).join(',')) setExternalIdInput(fromParams);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalId, externalIds.join(',')]);

  useEffect(() => {
    const fromParams = trackingNumberIn ? trackingNumberIn.split(',').join(', ') : trackingNumber;
    if (parseTokens(trackingInput).join(',') !== parseTokens(fromParams).join(',')) setTrackingInput(fromParams);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackingNumber, trackingNumberIn]);

  const isMobile = useIsMobile();
  const activeFilterCount =
    [externalId, trackingNumber, productId, email, departmentId].filter((v) => v && v !== '').length;

  const [activeKey, setActiveKey] = useState('');

  if (activeKey === '') {
    if (archived !== '') {
      setActiveKey('Archived');
    } else if (status) {
      setActiveKey(status);
    }
  }

  const debounceSearch = useDebounce(search, 500);

  const shippingTypeOptions = [
    { label: 'Seller', value: ShippingType.Normal },
    { label: 'Label', value: ShippingType.Label },
  ];
  let providerOptions = [];
  const trackingStatusOptions = [...Object.entries(TrackingStatus).map(([key, value]) => ({ label: value, value }))];

  const exportItems: MenuProps['items'] = [
    {
      key: '1',
      label: <p onClick={() => handleSelectExport()}>By Order Selected</p>,
    },
    {
      key: '2',
      label: <p onClick={() => handleSendExportOrders()}>By Time Selected</p>,
    },
    {
      key: '3',
      label: <p onClick={() => handleSkinCardExport()}>By Skin Card</p>,
    },
    ...(profile?.role?.name === RoleType.SuperAdmin
      ? [
          {
            key: '4',
            label: <p onClick={() => handleDesignTrackingExport()}>By Design Tracking</p>,
          },
        ]
      : []),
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

  // Export "By Order Selected" — định dạng factory (mỗi dòng = 1 line item).
  // File đã đẩy hệ thống mới → dùng id (remoteName) trên hệ thống mới; chưa đẩy → fallback url gốc của khách.
  const pushedOrUrl = (name: unknown, url: unknown) => String(name || '') || String(url || '');
  const FACTORY_PROCESS_TYPES: Record<string, string> = {
    DTF: 'White Ink Hot Stamping',
    DTG: 'White Ink Direct Spray',
  };
  const FACTORY_EXPORT_COLUMNS: [string, (r: any) => unknown][] = [
    ['OrderNumber', (r) => r.externalId || ''],
    ['Seller Remark', (r) => r.sellerRemark || ''],
    ['Shop', (r) => '1805'],
    ['Factory', (r) => '汉森'],
    ['Consignee', (r) => `${r.firstName || ''} ${r.lastName || ''}`.trim()],
    ['Mobile', (r) => '1'],
    ['Country', (r) => r.country || ''],
    ['Province/State', (r) => r.region || ''],
    ['City', (r) => r.city || ''],
    ['District', () => ''],
    ['Address 1', (r) => r.addressLine1 || ''],
    ['Address 2', (r) => r.addressLine2 || ''],
    ['Zip Code', (r) => r.zip || ''],
    ['Company Name', () => ''],
    ['Delivery Express', () => 'USPS'],
    ['Product Code', (r) => r.providerSku || r.variantCode || ''],
    ['Redering One', (r) => pushedOrUrl(r.mockupPushedName, r.mockupUrl1 || r.mockupUrl2)],
    ['Redering Two', () => ''],
    [
      'Print Pictures',
      (r) =>
        [pushedOrUrl(r.frontPushedName, r.frontArtworkUrl), pushedOrUrl(r.backPushedName, r.backArtworkUrl)]
          .filter(Boolean)
          .join('+'),
    ],
    ['Number', (r) => r.quantity || 0],
    ['Process Type', (r) => FACTORY_PROCESS_TYPES[String(r.printType || '')] || r.printType || 'White Ink Hot Stamping'],
    [
      'Printing Position',
      (r) => {
        const front = !!(r.frontPushedName || r.frontArtworkUrl);
        const back = !!(r.backPushedName || r.backArtworkUrl);
        return front && back ? 'Front+Back' : front ? 'Front' : back ? 'Back' : '';
      },
    ],
    ['Tracking number', (r) => r.trackingNumber || ''],
    ['label url', (r) => r.shippingLabelUrl || ''],
    ['mockup', (r) => r.mockupUrl1 || r.mockupUrl2 || ''],
    ['design front', (r) => r.frontArtworkUrl || ''],
    ['design back', (r) => r.backArtworkUrl || ''],
  ];

  const handleSelectExport = () => {
    const header = FACTORY_EXPORT_COLUMNS.map(([title]) => title);
    const rows = exportOrders.map((order) => FACTORY_EXPORT_COLUMNS.map(([, get]) => get(order)));

    const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, `Orders-${Date.now()}.xlsx`);
  };

  // Export "By Skin Card" — đơn selected, mỗi dòng = 1 line item.
  // Da Lam Xong / Da in Xong / SHIP / Final price để trống cho team điền tay.
  const SKIN_CARD_EXPORT_COLUMNS: [string, (r: any) => unknown][] = [
    ['Price', (r) => r.itemTotal || 0],
    ['Order ID', (r) => r.externalId || ''],
    ['Qty', (r) => r.quantity || 0],
    ['Link Mockup', (r) => r.mockupUrl1 || r.mockupUrl2 || ''],
    ['Link Design', (r) => [r.frontArtworkUrl, r.backArtworkUrl].filter(Boolean).join('\n')],
    ['Link Label', (r) => r.shippingLabelUrl || ''],
    ['Ten Khach Hang', (r) => `${r.firstName || ''} ${r.lastName || ''}`.trim()],
    ['Da Lam Xong', () => ''],
    ['Da in Xong', () => ''],
    ['SHIP', () => ''],
    ['Final price', () => ''],
    ['Note', (r) => r.sellerNote || ''],
    // Design cánh tay (sleeve) — trống nếu item không có design Left/Right.
    ['Sleeve Left', (r) => r.leftArtworkUrl || ''],
    ['Sleeve Right', (r) => r.rightArtworkUrl || ''],
  ];

  const handleSkinCardExport = () => {
    const header = SKIN_CARD_EXPORT_COLUMNS.map(([title]) => title);
    const rows = exportOrders.map((order) => SKIN_CARD_EXPORT_COLUMNS.map(([, get]) => get(order)));

    const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, `Orders-SkinCard-${Date.now()}.xlsx`);
  };

  // Export "By Design Tracking" — SuperAdmin only, đơn selected, mỗi dòng = 1 line item.
  // Date = ngày xuất file (không phải ngày tạo đơn). SKU = factory SKU (providerSku, ẩn khách/seller).
  const DESIGN_TRACKING_EXPORT_COLUMNS: [string, (r: any) => unknown][] = [
    ['Date', () => dayjs().format('YYYY-MM-DD')],
    ['Order ID', (r) => r.externalId || ''],
    // Chỉ lấy đúng Factory SKU (providerSku) — KHÔNG fallback variantCode (mã ID nội bộ tự sinh, nhìn như random,
    // không phải SKU). Trống nếu seller/admin chưa điền "Factory SKU" khi edit sản phẩm.
    ['SKU', (r) => r.providerSku || ''],
    ['Quantity', (r) => r.quantity || 0],
    ['Size', (r) => r.size || ''],
    ['Color', (r) => r.color || ''],
    ['Logo Link Front', (r) => r.frontArtworkUrl || ''],
    ['Logo Link Back', (r) => r.backArtworkUrl || ''],
    ['Mock Up', (r) => r.mockupUrl1 || r.mockupUrl2 || ''],
    ['Tracking Number', (r) => r.trackingNumber || ''],
    ['Label', (r) => r.shippingLabelUrl || ''],
  ];

  const handleDesignTrackingExport = () => {
    const header = DESIGN_TRACKING_EXPORT_COLUMNS.map(([title]) => title);
    const rows = exportOrders.map((order) => DESIGN_TRACKING_EXPORT_COLUMNS.map(([, get]) => get(order)));

    const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, `Orders-DesignTracking-${Date.now()}.xlsx`);
  };

  // «Copy đơn vật lý» (SuperAdmin): mọi đơn khớp bộ lọc hiện tại (mọi trang), mỗi line item 1 dòng, cột cách nhau Tab,
  // không dòng tiêu đề — cùng định dạng dòng dán của luồng lên đơn Nexus. Cột 2 = Factory SKU (providerSku), trống nếu chưa điền.
  const handleCopyPhysicalOrders = async () => {
    setCopyingPhysical(true);
    try {
      const limit = 100;
      const allOrders: any[] = [];
      for (let page = 1; ; page += 1) {
        const resp = await RepositoryRemote.order.getAllOrders(getQuery({ page, limit }));
        const data: any[] = resp?.data.data || [];
        allOrders.push(...data);
        if (data.length < limit || allOrders.length >= (resp?.data.total || 0)) break;
      }

      const clean = (value: unknown) => String(value ?? '').replace(/[\t\r\n]+/g, ' ').trim();
      const optionOf = (item: any, name: string) => {
        const idx = (item.optionNames || []).findIndex((n: string) => n?.trim().toLowerCase() === name);
        return idx >= 0 ? item.options?.[idx] || '' : '';
      };
      const lines = allOrders.flatMap((o) =>
        (o.lineItems || []).map((item: any) =>
          [
            o.externalId,
            item.providerSku,
            item.quantity || 0,
            optionOf(item, 'size'),
            optionOf(item, 'color'),
            item.frontArtwork?.url,
            item.backArtwork?.url,
            item.mockups?.[0]?.url || item.mockups?.[1]?.url,
            o.tracking?.trackingNumber,
            o.labelFile?.url,
          ]
            .map(clean)
            .join('\t'),
        ),
      );

      if (!lines.length) {
        toast.error(t('orders.copyPhysicalEmpty'));
      } else {
        await navigator.clipboard.writeText(lines.join('\n'));
        toast.success(t('orders.copyPhysicalDone', { lines: lines.length, orders: allOrders.length }));
      }
    } catch (error) {
      handleAxiosError(error);
    }
    setCopyingPhysical(false);
  };

  if (providers) {
    providerOptions = providers.map((provider: any) => ({ label: provider.name, value: provider._id }));
  }

  const tabLabel = (name: string, count: number) => (
    <span className="inline-flex items-center gap-1.5">
      {name}
      <span className="font-normal tabular-nums text-ink-tertiary">{(count || 0).toLocaleString()}</span>
    </span>
  );

  const statusItems = [
    {
      key: '',
      label: tabLabel(t('orders.allOrders'), orderStatistic?.total || 0),
    },
    {
      key: OrderStatus.Pending,
      label: tabLabel(t('orderStatus.Pending'), orderStatistic?.Pending || 0),
    },
    {
      key: OrderStatus.Processing,
      label: tabLabel(t('orderStatus.Processing'), orderStatistic?.Processing || 0),
    },
    {
      key: OrderStatus.InProduction,
      label: tabLabel(t('orderStatus.InProduction'), orderStatistic?.InProduction || 0),
    },
    // ...(!import.meta.env.VITE_PROD
    //   ? [
    //       {
    //         key: OrderStatus.ShipOut,
    //         label: `Ship Out (${orderStatistic?.ShipOut || 0})`,
    //       },
    //       {
    //         key: OrderStatus.ShipmentReceived,
    //         label: `Shipment Received (${orderStatistic?.ShipmentReceived || 0})`,
    //       },
    //       {
    //         key: OrderStatus.Manifest,
    //         label: `Manifest (${orderStatistic?.Manifest || 0})`,
    //       },
    //       {
    //         key: OrderStatus.USArrival,
    //         label: `US Arrival (${orderStatistic?.USArrival || 0})`,
    //       },
    //       {
    //         key: OrderStatus.CarrierReceived,
    //         label: `Carrier Received (${orderStatistic?.CarrierReceived || 0})`,
    //       },
    //     ]
    //   : []),
    {
      key: OrderStatus.InTransit,
      label: tabLabel(t('orderStatus.InTransit'), orderStatistic?.InTransit || 0),
    },
    {
      key: OrderStatus.Delivered,
      label: tabLabel(t('orderStatus.Delivered'), orderStatistic?.Delivered || 0),
    },
    // {
    //   key: OrderStatus.TrackingHold,
    //   label: `Tracking Hold (${orderStatistic?.TrackingHold || 0})`,
    // },
    // {
    //   key: OrderStatus.Completed,
    //   label: `Completed (${orderStatistic?.Completed || 0})`,
    // },
    {
      key: OrderStatus.Canceled,
      label: tabLabel(t('orderStatus.Canceled'), orderStatistic?.Canceled || 0),
    },
    {
      key: OrderStatus.Refunded,
      label: tabLabel(t('orderStatus.Refunded'), orderStatistic?.Refunded || 0),
    },
    // {
    //   key: 'Archived',
    //   label: `Archived`,
    // },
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

  const getQuery = (paging?: { page: number; limit: number }) => {
    const params = {
      page: paging?.page ?? pageNumber,
      limit: paging?.limit ?? pageSize,
      status,
      search,
      storeId,
      externalId,
      country,
      trackingNumber,
      providerId,
      from,
      to,
      archived,
      email,
      departmentId,
      productId,
      shippingType,
      shippingMethod,
      trackingStatus,
      sort,
      order,
      externalIds,
      trackingNumberIn,
      scan: false,
      cacheKey,
      referrerEmail,
      // toQueryString gửi nguyên "false" lên BE, mà GetOrdersZod coerce boolean theo kiểu Boolean("false") === true
      // (xem toQueryString.ts) → PHẢI bỏ hẳn key này khi false, không gửi missingBaseCost: false.
      ...(missingBaseCost ? { missingBaseCost: true } : {}),
      ...(designIncomplete7d ? { designIncomplete7d: true } : {}),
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
    //   storeId,
    //   externalId,
    //   trackingNumber,
    //   providerId,
    //   country,
    //   from,
    //   to,
    //   archived,
    //   productId,
    //   shippingType,
    //   shippingMethod,
    //   trackingStatus,
    //   externalIds,
    //   referrerEmail,
    // };

    // const dataSubmit: ExportOrdersDto = Object.entries(params).reduce((acc, [key, value]) => {
    //   if (value !== '') {
    //     acc[key] = value;
    //   }

    //   return acc;
    // }, {} as ExportOrdersDto);

    // console.log('🚀 ~ handleSendExportOrders ~ dataSubmit:', dataSubmit);

    try {
      await RepositoryRemote.exports.sendExportOrders(getQuery());
      toast.success('Send export orders successfully');
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.order.getAllOrders(getQuery());
      setOrders(resp?.data.data);
      setTotal(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  // Trigger thủ công đồng bộ baseCost từ orbit funds (cùng logic cron hàng giờ). Chỉ Admin/SuperAdmin.
  const handleSyncBaseCost = async () => {
    setSyncingBaseCost(true);
    try {
      const resp = await RepositoryRemote.order.syncOrbitBaseCost();
      const scanned = resp?.data?.data?.scanned ?? 0;
      const updated = resp?.data?.data?.updated ?? 0;
      toast.success(`Sync base cost: quét ${scanned} đơn, cập nhật ${updated} đơn`);
      if (updated > 0) {
        fetchOrders();
      }
    } catch (error) {
      handleAxiosError(error);
    }
    setSyncingBaseCost(false);
  };

  // Click "Đơn thiếu basecost" trong tab Tài chính → đóng modal, bật quick-filter trên trang Orders.
  const handleFilterMissingBaseCost = () => {
    setStatsOpen(false);
    setSearchParams({ ...Object.fromEntries(searchParams), missingBaseCost: 'true', page: '1' });
  };

  // Tích/bỏ tích "Chưa đầy đủ design (7 ngày)" → lọc đơn 7 ngày gần nhất có file design/mockup
  // (diện đẩy Orbit) chưa đẩy xong hết hoặc có file lỗi (BE: findDesignIncompleteOrderIds).
  const handleToggleDesignIncomplete7d = (checked: boolean) => {
    if (checked) {
      searchParams.set('designIncomplete7d', 'true');
    } else {
      searchParams.delete('designIncomplete7d');
    }
    setSearchParams({ ...Object.fromEntries(searchParams), page: '1' });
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
      const resp = await RepositoryRemote.order.getStatisticOrders(getQuery());
      setOrderStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchUsers = async (query: string) => {
    try {
      const resp = await RepositoryRemote.users.getUsers(query);
      setUsers(resp.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchData = () => {
    fetchOrders();
    fetchOrderStatistics();
  };

  // const fetchStores = async (storeQuery: string) => {
  //   try {
  //     const resp = await RepositoryRemote.stores.getAllStores(storeQuery);
  //     setStores(resp?.data.data);
  //   } catch (error) {
  //     handleAxiosError(error);
  //   }
  // };

  const fetchProviders = async (query: string) => {
    try {
      const resp = await RepositoryRemote.providers.getProviders(query);
      setProviders(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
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

  const refetchTrackings = async () => {
    setSyncingTracking(true);
    try {
      await RepositoryRemote.order.refetchTracking();
      toast.success('Sync tracking successfully!');
      fetchData();
    } catch (error) {
      handleAxiosError(error);
    }
    setSyncingTracking(false);
  };

  useEffect(() => {
    if (!idOrderDetail) {
      fetchProviders('?page=1&limit=100');

      if (
        (profile?.role.name === RoleType.Admin || profile?.role.name === RoleType.SuperAdmin) ||
        profile?.role.name === RoleType.SuperAdmin
      ) {
        fetchUsers('?page=1&limit=1000');
      }
    }
  }, []);

  useEffect(() => {
    if (!idOrderDetail) {
      fetchOrders();
      fetchOrderStatistics();
    }
  }, [location.search]);

  const handleStatusChange = (status: string) => {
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

  const handleChangeSearch = (searchValue: string) => {
    updateSearchParams('search', searchValue);
  };

  const handleChangeExternalId = (externalId: string) => {
    updateSearchParams('externalId', externalId);
  };

  const handleChangeDepartmentId = (value: string) => {
    updateSearchParams('departmentId', value);
  };

  const handleChangeEmail = (email: string) => {
    updateSearchParams('email', email);
  };
  const handleChangeReferrerEmail = (referrerEmail: string) => {
    updateSearchParams('referrerEmail', referrerEmail);
  };

  const handleChangeTrackingNumber = (trackingNumber: string) => {
    updateSearchParams('trackingNumber', trackingNumber);
  };

  const handleChangeShippingMethod = (shippingMethod: string) => {
    updateSearchParams('shippingMethod', shippingMethod);
  };

  const handlePeriodChange = (nextFrom: string, nextTo: string) => {
    setSearchParams({ ...Object.fromEntries(searchParams), from: nextFrom, to: nextTo, page: '1' });
    setCustomDays(0);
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

  const numberFmt = new Intl.NumberFormat('en-US');
  const shippingTypeLabel = shippingTypeOptions.find((o) => o.value === shippingType)?.label;
  const providerLabel = providerOptions.find((o: any) => o.value === providerId)?.label;
  const bulkOrderCount = externalIds.join(',').split(',').filter(Boolean).length;
  const bulkTrackingCount = trackingNumberIn.split(',').filter(Boolean).length;

  const appliedFilters = [
    externalId ? { key: 'externalId', label: t('orders.chip.externalId'), value: externalId } : null,
    trackingNumber ? { key: 'trackingNumber', label: t('orders.chip.tracking'), value: trackingNumber } : null,
    productId ? { key: 'productId', label: t('orders.chip.product'), value: productId } : null,
    email ? { key: 'email', label: t('orders.chip.user'), value: email } : null,
    bulkOrderCount > 0 ? { key: 'externalIds', label: t('orders.chip.bulkOrders'), value: t('orders.chip.ids', { count: bulkOrderCount }) } : null,
    bulkTrackingCount > 0 ? { key: 'trackingNumberIn', label: t('orders.chip.bulkTrackings'), value: t('orders.chip.numbers', { count: bulkTrackingCount }) } : null,
    missingBaseCost ? { key: 'missingBaseCost', label: 'Basecost', value: 'Thiếu' } : null,
    designIncomplete7d ? { key: 'designIncomplete7d', label: 'Design', value: 'Chưa đủ (7 ngày)' } : null,
  ].filter(Boolean) as { key: string; label: string; value: string }[];

  const clearFilter = (key: string) => {
    if (key === 'externalId') setExternalIdInput('');
    if (key === 'trackingNumber') setTrackingInput('');
    searchParams.delete(key);
    setSearchParams({ ...Object.fromEntries(searchParams) });
  };

  const clearAllFilters = () => {
    setExternalIdInput('');
    setTrackingInput('');
    appliedFilters.forEach((f) => searchParams.delete(f.key));
    setSearchParams({ ...Object.fromEntries(searchParams) });
  };

  const handleSearchNow = () => {
    const next: Record<string, string> = { ...Object.fromEntries(searchParams) };
    buildTokenParams(next, externalIdInput, 'externalId', 'externalIds');
    buildTokenParams(next, trackingInput, 'trackingNumber', 'trackingNumberIn');
    next.page = '1';
    setSearchParams(next);
  };

  const filterBar = (
    <div className="flex flex-col gap-3">
      <div className="md:hidden">
        <Button icon={<Filter size={16} />} onClick={() => setFilterDrawerOpen(true)} className="w-full">
          {t('common.filters')} {activeFilterCount > 0 && `(${activeFilterCount})`}
        </Button>
      </div>

      <div className="hidden md:flex flex-wrap items-center gap-2.5">
        <Input
          allowClear
          prefix={<Hash size={15} className="text-ink-tertiary" />}
          placeholder={t('orders.pasteOrderIds')}
          value={externalIdInput}
          onChange={(e) => setExternalIdInput(e.target.value)}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text');
            if (/[\n\r,\t]/.test(text)) {
              e.preventDefault();
              setExternalIdInput(parseTokens(text).join(', '));
            }
          }}
          onPressEnter={handleSearchNow}
          className="w-[240px] rounded-full"
        />

        <Input
          allowClear
          prefix={<Truck size={15} className="text-ink-tertiary" />}
          placeholder={t('orders.pasteTrackings')}
          value={trackingInput}
          onChange={(e) => setTrackingInput(e.target.value)}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text');
            if (/[\n\r,\t]/.test(text)) {
              e.preventDefault();
              setTrackingInput(parseTokens(text).join(', '));
            }
          }}
          onPressEnter={handleSearchNow}
          className="w-[240px] rounded-full"
        />

        <ProductSearchDynamic idOrderDetail={idOrderDetail} />

        {(profile?.role?.name === RoleType.Admin || profile?.role?.name === RoleType.SuperAdmin) && (
          <Select
            allowClear
            showSearch
            options={users.map((item) => ({
              label: `${item.fullName} (${item.email})`,
              value: item.email,
            }))}
            filterOption={(input, option) =>
              option ? option.label.toLowerCase().includes(input.toLowerCase()) : true
            }
            placeholder={t('orders.allUsers')}
            value={email || undefined}
            onChange={(value) => handleChangeEmail(value || '')}
            className="w-[220px] rounded-full"
          />
        )}

        <Button type="primary" onClick={handleSearchNow} className="rounded-full">
          <div className="flex items-center gap-1.5">
            <Search size={16} />
            {t('common.search')}
          </div>
        </Button>

        {isAdmin && (
          <Button onClick={() => setStatsOpen(true)} className="rounded-full">
            <div className="flex items-center gap-1.5">
              <BarChart3 size={16} />
              Xem thống kê
            </div>
          </Button>
        )}

        {isAdmin && (
          <Button onClick={handleSyncBaseCost} loading={syncingBaseCost} className="rounded-full">
            <div className="flex items-center gap-1.5">
              <RefreshCcw size={16} />
              Sync base cost
            </div>
          </Button>
        )}

        {isAdmin && (
          <Button onClick={refetchTrackings} loading={syncingTracking} className="rounded-full">
            <div className="flex items-center gap-1.5">
              <RefreshCcw size={16} />
              Sync tracking
            </div>
          </Button>
        )}

        {isAdmin && (
          <Checkbox
            checked={designIncomplete7d}
            onChange={(e) => handleToggleDesignIncomplete7d(e.target.checked)}
            className="rounded-full border border-surface-200 px-3 py-1.5"
          >
            Chưa đầy đủ design (7 ngày)
          </Checkbox>
        )}

        {profile?.role?.name === RoleType.SuperAdmin && (
          <Button onClick={handleCopyPhysicalOrders} loading={copyingPhysical} className="rounded-full">
            <div className="flex items-center gap-1.5">
              <Copy size={16} />
              {t('orders.copyPhysical')}
            </div>
          </Button>
        )}

        {(profile?.role?.name === RoleType.Admin || profile?.role?.name === RoleType.SuperAdmin) && (
          <Dropdown menu={{ items: exportItems }} placement="bottomLeft">
            <Button className="rounded-full">
              <div className="flex items-center gap-1.5">
                <FileDown size={16} />
                Export order
              </div>
            </Button>
          </Dropdown>
        )}
      </div>

      {appliedFilters.length > 0 && (
        <div className="hidden md:flex flex-wrap items-center gap-2">
          {appliedFilters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => clearFilter(f.key)}
              className="group inline-flex items-center gap-1.5 rounded-full border-0 bg-primary-50 px-3 py-1 text-[12px] font-medium text-primary-700 transition-colors hover:bg-primary-100 focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-primary-500/15 dark:text-primary-300 dark:hover:bg-primary-500/25"
            >
              <span className="opacity-70">{f.label}:</span> {f.value}
              <X size={12} className="opacity-60 group-hover:opacity-100" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="rounded-sm border-0 bg-transparent text-[12px] font-medium text-primary-600 hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:text-primary-400"
          >
            {t('common.clearAll')}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <PageShell
      title={t('orders.title')}
      description={
        <span className="tabular-nums">
          <Trans
            i18nKey="orders.summary"
            values={{
              orders: numberFmt.format(total || 0),
              items: numberFmt.format(orderStatistic?.totalItem || 0),
              quantity: numberFmt.format(orderStatistic?.totalQuantity || 0),
            }}
            components={{ b: <strong className="font-semibold text-ink-primary" /> }}
          />
        </span>
      }
      actions={
        <>
          {[RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Logistics].includes(profile?.role.name as RoleType) && (
            <Button onClick={() => navigate(PATHS.IMPORT_ORDER_TRACKING)}>
              <div className="flex items-center gap-1">
                <FileUp size={16} />
                {t('orders.importTrackings')}
              </div>
            </Button>
          )}
          {[RoleType.Seller, RoleType.SellerManager, RoleType.Admin, RoleType.SuperAdmin].includes(profile?.role.name as RoleType) && (
            <Button type="primary" onClick={() => navigate('/orders/import')}>
              <div className="flex items-center gap-1.5">
                <PlusCircle size={16} />
                {t('orders.createOrder')}
              </div>
            </Button>
          )}
        </>
      }
      tabs={
        <div className="flex flex-col gap-3">
          <PeriodRangeBar from={from} to={to} onChange={handlePeriodChange} />
          <Tabs
            items={statusItems?.map((item) => ({
              ...item,
            }))}
            activeKey={activeKey}
            onChange={handleStatusChange}
            type="card"
          />
        </div>
      }
      filters={filterBar}
    >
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

      {/* Mobile filters drawer */}
      <Drawer
        title={t('common.filters')}
        placement="right"
        open={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        width="92vw"
        styles={{ body: { padding: 16 } }}
        extra={
          <Button type="primary" onClick={() => setFilterDrawerOpen(false)}>
            {t('common.apply')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-ink-tertiary">{t('orders.externalId')}</label>
            <Input
              allowClear
              placeholder={t('orders.pasteOrderIdsHint')}
              value={externalIdInput}
              onChange={(e) => setExternalIdInput(e.target.value)}
              onPaste={(e) => {
                const text = e.clipboardData.getData('text');
                if (/[\n\r,\t]/.test(text)) {
                  e.preventDefault();
                  setExternalIdInput(parseTokens(text).join(', '));
                }
              }}
              className="w-full rounded-full"
            />
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-ink-tertiary">{t('orders.trackingNumber')}</label>
            <Input
              allowClear
              placeholder={t('orders.pasteTrackingsHint')}
              value={trackingInput}
              onChange={(e) => setTrackingInput(e.target.value)}
              onPaste={(e) => {
                const text = e.clipboardData.getData('text');
                if (/[\n\r,\t]/.test(text)) {
                  e.preventDefault();
                  setTrackingInput(parseTokens(text).join(', '));
                }
              }}
              className="w-full rounded-full"
            />
          </div>

          {(profile?.role?.name === RoleType.Admin || profile?.role?.name === RoleType.SuperAdmin) && (
            <div>
              <label className="mb-1 block text-[12px] font-medium text-ink-tertiary">{t('orders.filterByUser')}</label>
              <Select
                allowClear
                showSearch
                options={users.map((item) => ({
                  label: `${item.fullName} (${item.email})`,
                  value: item.email,
                }))}
                filterOption={(input, option) =>
                  option ? option.label.toLowerCase().includes(input.toLowerCase()) : true
                }
                placeholder={t('orders.filterByUser')}
                value={email || undefined}
                onChange={(value) => handleChangeEmail(value || '')}
                className="w-full rounded-full"
              />
            </div>
          )}
        </div>
      </Drawer>

      {isAdmin && (
        <ProductStatisticsModal
          open={statsOpen}
          onClose={() => setStatsOpen(false)}
          query={getQuery()}
          from={from}
          to={to}
          onFilterMissingBaseCost={handleFilterMissingBaseCost}
        />
      )}
    </PageShell>
  );
}

import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Tag, Tooltip, Modal, Dropdown, Table } from '@/components/compat';
/* eslint-disable @typescript-eslint/no-unused-vars */
import type { MenuProps, ColumnType, TablePaginationConfig } from '@/components/compat';
import { EllipsisVertical, MessageCircleWarning, DownloadCloud, FileStack, X, Ban, CopyPlus, CreditCard, ScanSearch, Factory } from '@/components/icons';
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { TFunction } from 'i18next';
import {
  OrderReviewStatus,
  OrderStatus,
  ProviderIcon,
  RoleType,
  NexusLabelStatus,
  NexusPushStatus,
  type NexusOrder,
  type LineItem,
  type Order,
  type Provider,
} from 'shared';
import { RefreshCw } from '@/components/icons';
import { AxiosError } from 'axios';
import { CONFIG } from '@/constants';
import { translateApiError } from '@/i18n/apiError';
import { PATHS } from '@/constants/paths';
import OrderDetailDrawer from '@/pages/orders/allOrders/OrderDetailDrawer';
import { UniqueItemFullAttribute, formatDate, formatDateOnly, handleAxiosError } from '@/utils/index';
import { renderStatusCancelOrder, renderStatusTracking } from '@/utils/orders';
import CopyButton from '../../common/CopyButton';
import MobileOrderList from './MobileOrderList';
import { TopUpModal } from './TopUpModal';
import type { ExportableOrder } from '@/pages/orders/allOrders';
import { useAuthStore } from '@/store/authStore';
import { useIsMobile } from '@/hooks/useMediaQuery';
import UpdateTrackingFormModal from './UpdateTrackingFormModal';
import { RepositoryRemote } from '@/services';
import OrderSellerNoteFormModal from './OrderSellerNoteFormModal';
import OrderSystemNoteFormModal from './OrderSystemNoteFormModal';
import { OrderChangeShippingAddressFormModal } from './OrderChangeShippingAddressFormModal';
import { ImagePeek } from '@/components/ui/ImagePeek';
import { StatusPill } from '@/components/ui/StatusPill';
import { ActivityCell, CopyChip, MetaLine, MoneyCell, StatusLine } from './cells';
import OrderReviewModal from '../review/OrderReviewModal';
import EditArtworksModal from './EditArtworksModal';

// Đơn CHƯA vào InProduction mới sửa được design/mockup gốc (đồng bộ ARTWORK_EDITABLE_STATUSES ở BE).
const ARTWORK_EDITABLE_STATUSES = new Set<string>([
  OrderStatus.Created,
  OrderStatus.Imported,
  OrderStatus.NoArtwork,
  OrderStatus.Unmatched,
  OrderStatus.Pending,
  OrderStatus.OnHold,
  OrderStatus.Processing,
  OrderStatus.TrackingMissing,
  OrderStatus.ArtworkError,
]);

const REVIEW_BADGE: Record<string, { label: string; className: string }> = {
  [OrderReviewStatus.Approved]: { label: 'Đi đơn', className: 'bg-emerald-500/12 text-emerald-600' },
  [OrderReviewStatus.WaitingDesign]: { label: 'Chờ des', className: 'bg-amber-500/12 text-amber-600' },
  [OrderReviewStatus.ManualFix]: { label: 'Sửa tay', className: 'bg-rose-500/12 text-rose-600' },
  [OrderReviewStatus.Partial]: { label: 'Đang soát', className: 'bg-sky-500/12 text-sky-600' },
};

// Tổng hợp trạng thái đẩy hệ thống ngoài cấp ĐƠN — BE tính live từ record từng file trên tài khoản orbit
// active (dedupe ảnh trùng giữa item), thay cho snapshot designPushStatus vốn có thể lệch với thực tế.
interface PushSummary {
  total: number;
  pushed: number;
  uploading: number;
  failed: number;
}

// Trạng thái gộp resize + đẩy orbit của 1 mặt, tính qua các line item của đơn.
interface SideChipState {
  short: string;
  present: number;
  resized: number;
  pushed: number; // record orbit Success
  uploading: number; // record orbit đang Uploading
  failed: number; // record orbit Failed
}

// Chip rút gọn trạng thái TỪNG design/mockup (F/B/L/R/C/MU) — 1 dòng cho gọn. Ưu tiên màu:
// đỏ = đẩy LỖI, vàng nháy = đang đẩy, xanh lá = đã đẩy hệ thống ngoài, sky = đã resize (chưa đẩy),
// sky nhạt = resize một phần, xám = chưa resize. Tooltip ghi rõ số lượng.
function renderDesignChip(side: string, s: SideChipState) {
  let cls = 'bg-surface-subtle text-ink-tertiary ring-1 ring-surface-border';
  let note = 'chưa resize';

  if (s.failed > 0) {
    cls = 'bg-rose-500 text-white';
    note = `đẩy LỖI${s.failed < s.present ? ` ${s.failed}/${s.present}` : ''}`;
  } else if (s.uploading > 0) {
    cls = 'animate-pulse bg-amber-500 text-white';
    note = 'đang đẩy…';
  } else if (s.pushed > 0) {
    cls = 'bg-emerald-500 text-white';
    note = s.pushed >= s.present ? 'đã đẩy hệ thống ngoài' : `đã đẩy ${s.pushed}/${s.present}`;
  } else if (s.resized >= s.present && s.resized > 0) {
    cls = 'bg-sky-500 text-white';
    note = 'đã resize (chưa đẩy)';
  } else if (s.resized > 0) {
    cls = 'bg-sky-300 text-sky-900';
    note = `resize ${s.resized}/${s.present}`;
  }

  return (
    <span
      key={s.short}
      title={`${side}: ${note}`}
      className={`inline-flex h-4 min-w-4 items-center justify-center rounded px-0.5 text-[9px] font-bold leading-none ${cls}`}
    >
      {s.short}
    </span>
  );
}

// Ưu tiên hiển thị: đang đẩy > có lỗi > đẩy đủ > đẩy một phần > chưa đẩy. Đếm theo file, ví dụ "Đã đẩy 4/6".
function renderPushBadge(summary?: PushSummary) {
  if (!summary || summary.total === 0) return null;
  const { total, pushed, uploading, failed } = summary;
  let label = `Chưa đẩy 0/${total}`;
  let className = 'bg-surface-subtle text-ink-tertiary';
  if (uploading > 0) {
    label = `Đang đẩy ${pushed}/${total}`;
    className = 'animate-pulse bg-amber-500/12 text-amber-600';
  } else if (failed > 0) {
    label = `Lỗi đẩy ${failed}/${total}`;
    className = 'bg-rose-500/12 text-rose-600';
  } else if (pushed >= total) {
    label = `Đã đẩy ${total}/${total}`;
    className = 'bg-emerald-500/12 text-emerald-600';
  } else if (pushed > 0) {
    label = `Đã đẩy ${pushed}/${total}`;
    className = 'bg-sky-500/12 text-sky-600';
  }

  return (
    <span className={`inline-flex w-fit items-center rounded-md px-1.5 py-0.5 text-[9px] font-bold ${className}`}>
      {label}
    </span>
  );
}

// Hàng mở rộng chi tiết đẩy TỪNG ITEM (bấm mũi tên đầu dòng đơn): mỗi item 1 dòng, mỗi file (mặt design +
// mockup đầu) 1 pill màu theo trạng thái đẩy trên tài khoản orbit active.
const ITEM_FILE_STATE = {
  Success: { text: 'Đã đẩy', cls: 'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30' },
  Uploading: { text: 'Đang đẩy…', cls: 'animate-pulse bg-amber-500/12 text-amber-600 ring-amber-500/30' },
  Failed: { text: 'Đẩy LỖI', cls: 'bg-rose-500/12 text-rose-600 ring-rose-500/30' },
  Resized: { text: 'Chưa đẩy · có bản in', cls: 'bg-sky-500/12 text-sky-600 ring-sky-500/30' },
  NotPushed: { text: 'Chưa đẩy', cls: 'bg-surface-subtle text-ink-tertiary ring-surface-border' },
} as const;

function renderOrderItemsPushDetail(order: any) {
  const SIDES = [
    ['frontArtwork', 'Front'],
    ['backArtwork', 'Back'],
    ['leftArtwork', 'Left'],
    ['rightArtwork', 'Right'],
    ['collarArtwork', 'Collar'],
  ] as const;
  const statusFor = (pushStatus?: string, resized?: boolean): keyof typeof ITEM_FILE_STATE =>
    pushStatus === 'Success' || pushStatus === 'Uploading' || pushStatus === 'Failed'
      ? (pushStatus as keyof typeof ITEM_FILE_STATE)
      : resized
        ? 'Resized'
        : 'NotPushed';

  return (
    <div className="flex flex-col gap-1.5 py-1">
      {(order.lineItems ?? []).map((item: any, idx: number) => {
        const files: Array<{ label: string; status: keyof typeof ITEM_FILE_STATE }> = [];
        SIDES.forEach(([field, key]) => {
          if (item[field]) {
            files.push({ label: key, status: statusFor(item.pushStatuses?.[key], !!item.printReadyImageIds?.[key]) });
          }
        });
        if (item.mockups?.length) {
          files.push({
            label: 'Mockup',
            status: statusFor(item.pushStatuses?.Mockup, !!item.printReadyImageIds?.Mockup0),
          });
        }
        const pushed = files.filter((f) => f.status === 'Success').length;
        const failed = files.filter((f) => f.status === 'Failed').length;
        const countCls =
          files.length === 0
            ? 'text-ink-tertiary'
            : failed > 0
              ? 'text-rose-600'
              : pushed >= files.length
                ? 'text-emerald-600'
                : 'text-ink-tertiary';

        return (
          <div
            key={item._id ?? idx}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-surface-subtle/60 px-2.5 py-1.5"
          >
            {item.mockups?.[0]?.thumbUrl ? (
              <span className="inline-flex shrink-0 overflow-hidden rounded-md ring-1 ring-surface-border">
                <ImagePeek
                  src={item.mockups[0].thumbUrl}
                  previewSrc={item.mockups[0].previewUrl}
                  alt="mockup"
                  size={36}
                />
              </span>
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-surface-subtle text-[10px] text-ink-tertiary">
                —
              </span>
            )}
            <span className="text-[11px] font-bold text-ink-secondary">#{idx + 1}</span>
            <span className="max-w-[220px] truncate text-[11px] text-ink-secondary" title={item.productTitle}>
              {item.productTitle || '—'}
            </span>
            {item.variantLabel && (
              <span className="max-w-[160px] truncate text-[11px] text-ink-tertiary">{item.variantLabel}</span>
            )}
            <span className="text-[11px] font-semibold text-ink-tertiary">×{item.quantity ?? 1}</span>
            <div className="flex flex-wrap items-center gap-1">
              {files.map((f) => {
                const meta = ITEM_FILE_STATE[f.status];

                return (
                  <span
                    key={f.label}
                    className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ring-1 ${meta.cls}`}
                  >
                    {f.label} · {meta.text}
                  </span>
                );
              })}
              {files.length === 0 && (
                <span className="text-[11px] italic text-ink-tertiary">Không có file diện đẩy</span>
              )}
            </div>
            {files.length > 0 && (
              <span className={`ml-auto text-[11px] font-bold ${countCls}`}>
                {pushed}/{files.length} đã đẩy{failed > 0 ? ` · ${failed} lỗi` : ''}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function renderReviewBadge(reviewStatus?: string) {
  if (!reviewStatus || reviewStatus === OrderReviewStatus.Pending) return null;
  const meta = REVIEW_BADGE[reviewStatus];
  if (!meta) return null;
  return (
    <span className={`inline-flex w-fit items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ${meta.className}`}>
      {meta.label}
    </span>
  );
}

// Trạng thái đẩy nhà máy Nexus (bảng nexusOrders) — chip nhỏ dưới cột Mockup, chỉ SuperAdmin.
const NEXUS_STATUS_SHIPPED = 6;

function nexusBadgeMeta(record: NexusOrder): { key: string; className: string } {
  if (record.pushStatus === NexusPushStatus.Canceled) return { key: 'canceled', className: 'bg-surface-subtle text-ink-tertiary' };
  if (record.pushStatus === NexusPushStatus.Pushing) return { key: 'pushing', className: 'animate-pulse bg-sky-500/12 text-sky-600' };
  if (record.pushStatus === NexusPushStatus.Failed) return { key: 'failed', className: 'bg-rose-500/12 text-rose-600' };
  if (!record.isPaid) return { key: 'unpaid', className: 'bg-amber-500/12 text-amber-600' };
  if (record.labelStatus === NexusLabelStatus.Uploading) {
    return { key: 'labelUploading', className: 'animate-pulse bg-sky-500/12 text-sky-600' };
  }
  if (record.labelStatus === NexusLabelStatus.Failed) return { key: 'labelFailed', className: 'bg-rose-500/12 text-rose-600' };
  if (record.nexusStatus === NEXUS_STATUS_SHIPPED) return { key: 'shipped', className: 'bg-emerald-500/12 text-emerald-600' };
  return { key: 'paid', className: 'bg-emerald-500/12 text-emerald-600' };
}

function renderNexusBadge(record: NexusOrder | undefined, t: TFunction) {
  if (!record) return null;
  const meta = nexusBadgeMeta(record);
  const tip = [
    record.nexusOrderId ? `${t('orders.nexus.tip.order')}: ${record.nexusOrderId}` : '',
    record.totalAmount !== undefined ? `${t('orders.nexus.tip.amount')}: ¥${record.totalAmount}` : '',
    record.nexusStatusText ? `Nexus: ${record.nexusStatusText}` : '',
    record.error ? `${t('orders.nexus.tip.error')}: ${record.error}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <span
      title={tip || undefined}
      className={`inline-flex w-fit items-center whitespace-nowrap rounded-md px-1.5 py-0.5 text-[9px] font-bold ${meta.className}`}
    >
      Nexus · {t(`orders.nexus.status.${meta.key}`)}
    </span>
  );
}

const isNexusBusy = (record: NexusOrder) =>
  record.pushStatus === NexusPushStatus.Pushing || record.labelStatus === NexusLabelStatus.Uploading;

interface SelectedItemProps {
  _id: string;
  total: number;
  isPaid: boolean;
}

interface SelectedCancelItemProps {
  _id: string;
  code: string;
  status: string;
}

export default function OrderTable({
  pagination,
  orders,
  loading,
  selectExportOrders,
  handleTableChange,
  reload,
}: {
  pagination: TablePaginationConfig;
  orders: Order[];
  loading: boolean;
  selectExportOrders: any;
  handleTableChange: (pagination: TablePaginationConfig, filters: any, sorter: any) => void;
  reload: () => void;
}) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const location = useLocation();
  const isMobile = useIsMobile();
  const [dataFormDefault, setDataFormDefault] = useState<any>({});
  const [searchParams, setSearchParams] = useSearchParams();
  const [exportOrders, setExportOrders] = selectExportOrders;
  const [openUpdateModal, setOpenUpdateModal] = useState(false);
  const idOrderDetail = searchParams.get('idOrderDetail');
  const [orderSelected, setOrderSelected] = useState<SelectedItemProps[]>([]);
  const [downloadingLabels, setDownloadingLabels] = useState(false);
  const [mergingLabels, setMergingLabels] = useState(false);
  const [isModalBalanceOpen, setIsModalBalanceOpen] = useState(false);
  const [isModalTopUp, setIsModalTopUp] = useState(false);
  const [isModalTopUpStep, setIsModalTopUpStep] = useState(false);
  const [refund, setRefund] = useState(false);
  const [isModalCancelOrderOpen, setIsModalCancelOrderOpen] = useState(false);
  const [editArtworksOrder, setEditArtworksOrder] = useState<any>(null);
  const [isModalArchivedOrderOpen, setIsModalArchivedOrderOpen] = useState(false);
  const [cancelOrderSelected, setCancelOrderSelected] = useState<SelectedCancelItemProps[]>([]);
  const [recordAction, setRecordAction] = useState<any>({});
  const [orderDataTable, setOrderDataTable] = useState(orders);
  const [isOpenModalChangeShippingAddress, setIsOpenModalChangeShippingAddress] = useState<boolean>(false);
  const [orderChangeShippingAddress, setOrderChangeShippingAddress] = useState<any>({});
  const [openReviewModal, setOpenReviewModal] = useState<boolean>(false);
  // Soát nhanh 1 đơn từ nút trên từng hàng (không cần select).
  const [singleReviewId, setSingleReviewId] = useState<string | null>(null);
  const [nexusOrders, setNexusOrders] = useState<Record<string, NexusOrder>>({});
  const [nexusAction, setNexusAction] = useState<'pay' | 'cancel' | null>(null);
  const [nexusLoading, setNexusLoading] = useState(false);

  // Soát được ở MỌI status đơn (chỉ cần quyền admin/superadmin — đã chặn ở chỗ render nút).
  const reviewableOrderIds = useMemo(() => cancelOrderSelected.map((o) => o._id), [cancelOrderSelected]);

  useEffect(() => {
    setOrderDataTable(orders);
  }, [orders]);

  const profile = useMemo(() => {
    return useAuthStore.getState().profile;
  }, []);
  // Trạng thái đẩy hệ thống ngoài là công cụ nội bộ — hàng mở rộng chi tiết item chỉ Admin/SuperAdmin thấy.
  const canSeePushDetail = [RoleType.Admin, RoleType.SuperAdmin].includes(profile?.role?.name);
  // Mọi chức năng Nexus (chip, menu đẩy/thanh toán/huỷ) chỉ SuperAdmin — API cũng chặn tương tự.
  const canUseNexus = profile?.role?.name === RoleType.SuperAdmin;

  const fetchNexusOrders = async (orderIds: string[]) => {
    if (!orderIds.length) return;
    try {
      const resp = await RepositoryRemote.nexus.getNexusOrders(orderIds);
      const list: NexusOrder[] = resp?.data?.data ?? [];
      setNexusOrders((prev) => {
        const next = { ...prev };
        orderIds.forEach((id) => delete next[id]);
        list.forEach((record) => {
          next[record.orderId] = record;
        });
        return next;
      });
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    if (canUseNexus) fetchNexusOrders(orders.map((order) => order._id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders]);

  // Đơn đang đẩy / đang tải label chạy nền ở server -> hỏi lại mỗi 5 giây tới khi xong.
  const busyNexusIds = useMemo(
    () => Object.values(nexusOrders).filter(isNexusBusy).map((record) => record.orderId),
    [nexusOrders],
  );
  useEffect(() => {
    if (!busyNexusIds.length) return undefined;
    const timer = setTimeout(() => fetchNexusOrders(busyNexusIds), 5000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busyNexusIds]);

  const showNexusSkipped = (skipped: Array<{ code: string; reason: string }>) => {
    if (!skipped.length) return;
    const preview = skipped
      .slice(0, 5)
      .map((item) => `${item.code || '?'}: ${translateApiError(item.reason)}`)
      .join('\n');
    toast.warning(t('orders.nexus.skipped', { count: skipped.length }), {
      description: `${preview}${skipped.length > 5 ? '\n…' : ''}`,
    });
  };

  const handleNexusPush = async () => {
    const orderIds = orderSelected.map((item: SelectedItemProps) => item._id);
    setNexusLoading(true);
    try {
      const resp = await RepositoryRemote.nexus.pushNexusOrders(orderIds);
      const { queued, skipped } = resp.data.data;
      if (queued > 0) toast.success(t('orders.nexus.pushQueued', { count: queued }));
      showNexusSkipped(skipped);
      await fetchNexusOrders(orderIds);
    } catch (error) {
      handleAxiosError(error);
    }
    setNexusLoading(false);
  };

  const handleNexusSync = async () => {
    const orderIds = orderSelected.map((item: SelectedItemProps) => item._id);
    setNexusLoading(true);
    try {
      await RepositoryRemote.nexus.syncNexusOrders(orderIds);
      await fetchNexusOrders(orderIds);
      toast.success(t('orders.nexus.synced'));
    } catch (error) {
      handleAxiosError(error);
    }
    setNexusLoading(false);
  };

  const handleNexusConfirm = async () => {
    const orderIds = orderSelected.map((item: SelectedItemProps) => item._id);
    setNexusLoading(true);
    try {
      if (nexusAction === 'pay') {
        const resp = await RepositoryRemote.nexus.payNexusOrders(orderIds);
        const { paid, totalAmount, balance, skipped } = resp.data.data;
        if (paid > 0) {
          toast.success(t('orders.nexus.paid', { count: paid, amount: totalAmount }), {
            description: balance !== undefined ? t('orders.nexus.paidBalance', { balance }) : undefined,
          });
        } else if (skipped.length < orderIds.length) {
          toast.success(t('orders.nexus.labelRetry'));
        }
        showNexusSkipped(skipped);
      } else if (nexusAction === 'cancel') {
        const resp = await RepositoryRemote.nexus.cancelNexusOrders(orderIds);
        const { canceled, skipped } = resp.data.data;
        if (canceled > 0) toast.success(t('orders.nexus.canceled', { count: canceled }));
        showNexusSkipped(skipped);
      }
      setNexusAction(null);
      await fetchNexusOrders(orderIds);
    } catch (error) {
      handleAxiosError(error);
    }
    setNexusLoading(false);
  };

  const nexusMenuItems: MenuProps['items'] = [
    { key: 'nexus-push', label: <span onClick={handleNexusPush}>{t('orders.nexus.push')}</span> },
    { key: 'nexus-pay', label: <span onClick={() => setNexusAction('pay')}>{t('orders.nexus.pay')}</span> },
    { key: 'nexus-sync', label: <span onClick={handleNexusSync}>{t('orders.nexus.sync')}</span> },
    {
      key: 'nexus-cancel',
      label: (
        <span onClick={() => setNexusAction('cancel')} className="text-red-600">
          {t('orders.nexus.cancel')}
        </span>
      ),
    },
  ];
  const [showDetailOrder, setShowDetailOrder] = useState({
    show: !!idOrderDetail,
    orderId: idOrderDetail || '',
    previousSearch: new URLSearchParams(),
    orderCode: '',
  });
  const [openEditSellerNoteModal, setOpenEditSellerNoteModal] = useState<boolean>(false);
  const [dataSellerNoteFormDefault, setDataSellerNoteFormDefault] = useState<any>({});
  const [openEditSystemNoteModal, setOpenEditSystemNoteModal] = useState<boolean>(false);
  const [dataSystemNoteFormDefault, setDataSystemNoteFormDefault] = useState<any>({});

  const rowSelection = {
    selectedRowKeys: orderSelected.map((item: SelectedItemProps) => item._id),
    onChange: (_: any, selectedRows: any[]) => {
      const selectedRowsPackageId: SelectedItemProps[] = [];
      const exportRows: ExportableOrder[] = [];
      const cancelRows: SelectedCancelItemProps[] = [];

      selectedRows.forEach((order: Order) => {
        selectedRowsPackageId.push({
          _id: order._id,
          total: order.total,
          isPaid: order.isPaid,
        });

        cancelRows.push({
          _id: order._id,
          code: order.code,
          status: order.status,
        });

        order.lineItems?.forEach((lineItem: any) => {
          const quantity = lineItem.quantity || 0;
          const options = lineItem.variantLabel.split(' / ');
          // Variant chỉ Color × Size -> lấy theo tên trục (robust với thứ tự), giống resolveColorSize BE
          // (apps/api/src/modules/product/product.service.ts).
          const colorIdx = (lineItem.optionNames || []).findIndex(
            (name: string) => name?.trim().toLowerCase() === 'color',
          );
          const sizeIdx = (lineItem.optionNames || []).findIndex(
            (name: string) => name?.trim().toLowerCase() === 'size',
          );

          exportRows.push({
            externalId: order.externalId || '',
            orderCode: order.code || '',
            store: order.store?.name || '',
            labelService: order.labelService || '',
            shippingMethod: order.shippingMethod || '',
            shippingType: order.shippingType || '',
            status: order.status || '',
            idPaid: order.isPaid ? 'Paid' : 'Unpaid',
            firstName: order.shippingAddress?.firstName || '',
            lastName: order.shippingAddress?.lastName || '',
            email: order.shippingAddress?.email || '',
            phone: order.shippingAddress?.phone || '',
            country: order.shippingAddress?.country || '',
            region: order.shippingAddress?.region || '',
            addressLine1: order.shippingAddress?.addressLine1 || '',
            addressLine2: order.shippingAddress?.addressLine2 || '',
            city: order.shippingAddress?.city || '',
            zip: order.shippingAddress?.zip || '',
            provider: order.provider.name || '',
            productName: lineItem.productTitle || '',
            variantId: lineItem.variantId || '',
            variantSku: lineItem.variantSku || '',
            variantLabel: lineItem.variantLabel || '',
            printArea: options[2] || '',
            quantity,
            frontArtworkUrl: lineItem.frontArtwork?.url || '',
            backArtworkUrl: lineItem.backArtwork?.url || '',
            leftArtworkUrl: lineItem.leftArtwork?.url || '',
            rightArtworkUrl: lineItem.rightArtwork?.url || '',
            mockupUrl1: (lineItem.mockups && lineItem.mockups[0]?.url) || '',
            mockupUrl2: (lineItem.mockups && lineItem.mockups[1]?.url) || '',
            shippingLabelUrl: order.labelFile?.url || '',
            trackingNumber: order.tracking?.trackingNumber || '',
            sellerNote: order.sellerNote || '',
            orderTotal: order.total || '',
            // kế toán không cần tính tiền cho các đơn đã refunded
            // itemTotal:
            //   order.status === OrderStatus.Refunded &&
            //   (profile?.role.name === RoleType.Accountant || (profile?.role.name === RoleType.Admin || profile?.role.name === RoleType.SuperAdmin))
            //     ? 0
            //     : lineItem.total || '',
            itemTotal: lineItem.total || 0,
            refundAmount: order?.refundAmount || 0,
            refundPercentage: order?.refundPercentage || 0,
            barCodeUrl: order.barCodeUrl || '',
            qrCodeUrl: order.qrCodeUrl || '',
            createdAt: order.createdAt || '',
            updatedAt: order.updatedAt || '',
            sellerEmail: order.user?.email || '',
            department: order.user?.department || '',
            providerOptionalSku: lineItem.providerOptionalSku || '',
            // Cho export "By Order Selected" (factory format)
            sellerRemark: order.user?.sellerRemark || '',
            shopName: order.user?.shopName || '',
            providerSku: lineItem.providerSku || '',
            variantCode: lineItem.variantCode || '',
            printSide: lineItem.printSide || '',
            printType: lineItem.printType || '',
            frontPushedName: lineItem.pushNames?.Front || '',
            backPushedName: lineItem.pushNames?.Back || '',
            mockupPushedName: lineItem.pushNames?.Mockup || '',
            // Cho export "By Design Tracking" (SuperAdmin)
            color: colorIdx >= 0 ? lineItem.options?.[colorIdx] || '' : '',
            size: sizeIdx >= 0 ? lineItem.options?.[sizeIdx] || '' : '',

            shipOutDate: order.shipOutDate ? formatDateOnly(order.shipOutDate) : '',
            carrierReceiveDate: order.carrierReceiveDate ? formatDateOnly(order.carrierReceiveDate) : '',
            client: `${order.user.fullName} (${order.user.email})`,
            ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Accountant, RoleType.Logistics].includes(
              profile?.role?.name as RoleType,
            )
              ? {
                pendingDate: order.logs?.find((log: any) => log.status === OrderStatus.Pending)?.date || '',
                deliveryDate: order.logs?.find((log: any) => log.status === OrderStatus.Delivered)?.date || '',
                cancelDate:
                  order.logs?.find(
                    (log: any) => log.status === OrderStatus.Canceled || log.status === OrderStatus.Refunded,
                  )?.date || '',
              }
              : {}),
          });
        });
      });

      const uniqueArray = UniqueItemFullAttribute(selectedRowsPackageId);
      setOrderSelected(uniqueArray);
      setCancelOrderSelected(cancelRows);
      setExportOrders(exportRows);
    },
  };

  const cancelOrdersSelected = async (record: Order) => {
    const dataSubmit = {
      orderIds:
        cancelOrderSelected.length > 0
          ? cancelOrderSelected.map((item: SelectedCancelItemProps) => item._id)
          : [record._id],
      refund,
    };

    if (record) {
      try {
        await RepositoryRemote.order.cancelOrders(dataSubmit);
        toast.success(t('orders.toast.cancelSuccess'));
        setIsModalCancelOrderOpen(false);
        setRefund(false);
        reload();
      } catch (error) {
        handleAxiosError(error);
        setIsModalCancelOrderOpen(false);
        setRefund(false);
      }
    }
  };

  const archiveOrdersSelected = async () => {
    const dataSubmit = {
      orderIds: orderSelected.map((item: SelectedItemProps) => item._id),
      archived: true,
    };

    try {
      await RepositoryRemote.order.archivedOrders(dataSubmit);
      toast.success('Archive orders success !');
      setIsModalArchivedOrderOpen(false);
      reload();
    } catch (error) {
      handleAxiosError(error);
      setIsModalArchivedOrderOpen(false);
    }
  };

  const onCloseDrawer = () => {
    const params = showDetailOrder.previousSearch;
    const hasValues = params.toString() !== '';
    if (hasValues) {
      setSearchParams({ ...Object.fromEntries(showDetailOrder.previousSearch || '') });
    } else setSearchParams({ page: '1', limit: '20' });
    setShowDetailOrder({ show: false, orderId: '', previousSearch: new URLSearchParams(), orderCode: '' });
    searchParams.delete('idOrderDetail');
  };

  const handleMakePayment = () => {
    const dataPayOrder = {
      orderIds: orderSelected.map((item: SelectedItemProps) => item._id),
    };

    navigate('/orders/make-payment', { state: { orders: dataPayOrder } });

    // if (profile?.balance !== 0) {
    //   navigate('/orders/make-payment', { state: { orders: dataPayOrder } });
    // } else {
    //   setIsModalBalanceOpen(true);
    // }
  };

  const handleInsufficientBalance = () => {
    setIsModalBalanceOpen(false);
    setIsModalTopUp(true);
  };

  const columnsConfirm = [
    {
      title: 'Code',
      dataIndex: 'code',
      key: 'code',
      align: 'left',
      width: 200,
      render: (text: string) => <p className="text-left">{text}</p>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      align: 'center',
      width: 200,
      render: (status: string) => renderStatusCancelOrder(status, profile?.role?.name),
    },
  ];

  const handleMatchProduct = () => {
    const orderIds = orderSelected.map((item: SelectedItemProps) => item._id);
    navigate('/orders/match-product', { state: { orderIds } });
  };

  const handleDuplicateProduct = () => {
    const orderIds = orderSelected.map((item: SelectedItemProps) => item._id);
    navigate('/orders/duplicate-product', { state: { orderIds } });
  };

  const handleDownloadLabels = async () => {
    const orderIds = orderSelected.map((item: SelectedItemProps) => item._id);
    if (!orderIds.length) return;
    setDownloadingLabels(true);
    try {
      const resp = await RepositoryRemote.order.downloadLabels(orderIds);
      const total = Number(resp.headers['x-total-labels'] || 0);
      let skipped: string[] = [];
      try {
        skipped = JSON.parse(resp.headers['x-skipped-orders'] || '[]');
      } catch {
        skipped = [];
      }

      if (total > 0) {
        const disposition: string = resp.headers['content-disposition'] || '';
        const matched = /filename=([^;]+)/.exec(disposition);
        const fileName = matched ? matched[1].trim() : `labels_${formatDateOnly(new Date().toISOString())}.zip`;
        const url = window.URL.createObjectURL(resp.data);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();
      }

      if (skipped.length) {
        const preview = skipped.slice(0, 5).join(', ');
        toast.warning(
          `Đã tải ${total} label. ${skipped.length} đơn chưa có label: ${preview}${skipped.length > 5 ? '…' : ''}`,
        );
      } else {
        toast.success(`Đã tải ${total} label`);
      }
    } catch (error) {
      handleAxiosError(error);
    }
    setDownloadingLabels(false);
  };

  const handleMergeLabels = async () => {
    const orderIds = orderSelected.map((item: SelectedItemProps) => item._id);
    if (!orderIds.length) return;
    setMergingLabels(true);
    try {
      await RepositoryRemote.labelMerge.createLabelMerge(orderIds);
      toast.success(`Đang gộp label của ${orderIds.length} đơn — xem tiến trình và lấy link ở trang Label Merges`, {
        action: {
          label: 'Mở Label Merges',
          onClick: () => navigate(PATHS.LABEL_MERGES),
        },
      });
    } catch (error) {
      handleAxiosError(error);
    }
    setMergingLabels(false);
  };

  const handleRefresh = async (id: string) => {
    try {
      const resp = await RepositoryRemote.order.refreshSingleOrderTracking(id);

      const updatedOrder = resp.data.data;
      const newTableData = orderDataTable.map((item) =>
        item._id === updatedOrder._id
          ? {
            ...item,
            ...updatedOrder,
          }
          : item,
      );
      setOrderDataTable(newTableData);
      toast.success(t('orders.toast.refreshed'));
    } catch (error) {
      if (error instanceof AxiosError) {
        toast.error(translateApiError(error.response?.data.message ?? error.message));
      }
    }
  };

  const handleChangeShippingAddress = async (order: Order) => {
    setIsOpenModalChangeShippingAddress(true);
    setOrderChangeShippingAddress(order);
  };

  const columns = [
    {
      title: t('orders.col.order'),
      dataIndex: 'code',
      key: 'code',
      align: 'left',
      width: 420,
      render: (text: any, order: any) => {
        const openDetail = () => {
          setShowDetailOrder({
            show: true,
            orderId: order._id,
            previousSearch: searchParams,
            orderCode: order.code,
          });
          setSearchParams({ idOrderDetail: order._id });
        };

        const first = order.lineItems?.find((item: any) => item.product);
        const productCount = order.lineItems?.filter((item: any) => item.product).length || 0;

        const canSellerNote = [RoleType.Admin, RoleType.SuperAdmin, RoleType.SellerManager, RoleType.Seller].includes(profile?.role?.name);
        const canSystemNote = [RoleType.Admin, RoleType.SuperAdmin].includes(profile?.role?.name);

        // R8d: ảnh lớn bên trái = mockup đầu tiên (fallback ảnh sản phẩm)
        const firstMockup = order.lineItems?.find((item: any) => item.mockups?.length)?.mockups?.[0];
        const heroImg = firstMockup?.thumbUrl || first?.product?.images?.[0]?.thumbUrl;
        const recipient = `${order.shippingAddress?.firstName || ''} ${order.shippingAddress?.lastName || ''}`.trim();

        return (
          <div className="flex min-w-0 items-start gap-4 py-1">
            <button
              type="button"
              onClick={openDetail}
              aria-label={t('orders.openDetail')}
              className="flex h-[72px] w-[72px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[14px] border-0 bg-surface-subtle p-0"
            >
              {heroImg ? (
                <img src={heroImg} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-[11px] text-ink-tertiary">{t('orders.noImage')}</span>
              )}
            </button>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex min-w-0 items-center gap-1.5">
                <Tooltip title={first?.productTitle}>
                  <button
                    type="button"
                    onClick={openDetail}
                    className="block min-w-0 max-w-[320px] cursor-pointer truncate border-0 bg-transparent p-0 text-left text-[15px] font-semibold tracking-[-0.01em] text-ink-primary hover:text-primary-600"
                  >
                    {first?.productTitle || `Order ${order.externalId || order.code}`}
                  </button>
                </Tooltip>
                {productCount > 1 && (
                  <span className="shrink-0 text-[13px] font-medium text-ink-tertiary">+{productCount - 1} more</span>
                )}
              </div>
              {first?.variantLabel && (
                <Tooltip title={first.variantLabel}>
                  <p className="max-w-[320px] truncate text-[13px] text-ink-secondary">{first.variantLabel}</p>
                </Tooltip>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                {order.externalId ? <CopyChip value={order.externalId} /> : <CopyChip value={order.code} />}
                {order.partnerEnv && (
                  <StatusPill
                    variant={order.partnerEnv === 'test' ? 'warning' : 'accent'}
                    dot={false}
                    size="sm"
                  >
                    {order.partnerEnv === 'test' ? 'Test' : 'API'}
                  </StatusPill>
                )}
                {(recipient || order.shippingType) && (
                  <span className="truncate text-[12px] text-ink-tertiary">
                    {recipient ? `Ship to ${recipient}` : ''}
                    {recipient && order.shippingType ? ' · ' : ''}
                    {order.shippingType || ''}
                  </span>
                )}
              </div>
              {order.providerOrderId && <MetaLine value={order.providerOrderId} copy={order.providerOrderId} />}
              {order.providerOrderStatus && <MetaLine value={order.providerOrderStatus} />}
              {order.lastProviderUpdatedAt && <MetaLine value={formatDate(order.lastProviderUpdatedAt)} />}
              {canSellerNote && order.sellerNote && (
                <button
                  type="button"
                  onClick={() => {
                    setRecordAction(order);
                    handleDropdownAction('seller-note', order);
                  }}
                  className="min-w-0 text-left text-[11px] italic text-ink-tertiary transition-colors hover:text-primary-600"
                >
                  <span className="line-clamp-1">“{order.sellerNote}”</span>
                </button>
              )}
              {canSystemNote && order.systemNote && (
                <button
                  type="button"
                  onClick={() => {
                    setRecordAction(order);
                    handleDropdownAction('system-note', order);
                  }}
                  className="min-w-0 text-left text-[11px] italic text-ink-tertiary/80 transition-colors hover:text-primary-600"
                >
                  <span className="line-clamp-1">{order.systemNote}</span>
                </button>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: t('orders.col.mockup'),
      dataIndex: 'lineItems',
      key: 'media',
      width: 210,
      hidden: ![RoleType.Admin, RoleType.SuperAdmin].includes(profile?.role?.name),
      render: (_: any, order: any) => {
        const mockups: { thumbUrl?: string; previewUrl?: string }[] = [];
        const designs: { thumbUrl?: string; previewUrl?: string; title?: string }[] = [];
        // Trạng thái resize TỪNG mặt (gộp qua các line item: present = số item có mặt đó, resized = số đã có bản in).
        const SIDE_DEFS = [
          ['frontArtwork', 'Front', 'F'],
          ['backArtwork', 'Back', 'B'],
          ['leftArtwork', 'Left', 'L'],
          ['rightArtwork', 'Right', 'R'],
          ['collarArtwork', 'Collar', 'C'],
        ] as const;
        const emptyState = (short: string): SideChipState => ({
          short,
          present: 0,
          resized: 0,
          pushed: 0,
          uploading: 0,
          failed: 0,
        });
        const countPush = (state: SideChipState, status?: string) => {
          if (status === 'Success') state.pushed += 1;
          else if (status === 'Uploading') state.uploading += 1;
          else if (status === 'Failed') state.failed += 1;
        };
        const sideState = new Map<string, SideChipState>();
        const mockupState = emptyState('MU');
        // Trạng thái resize/đẩy hệ thống ngoài là công cụ nội bộ — chỉ Admin/SuperAdmin thấy.
        const canSeePushStatus = [RoleType.Admin, RoleType.SuperAdmin].includes(profile?.role?.name);

        order.lineItems?.forEach((item: any) => {
          const printReady = item.printReadyImageIds || {};
          const pushStatuses = item.pushStatuses || {};
          item.mockups?.forEach((m: any) => mockups.push({ thumbUrl: m.thumbUrl, previewUrl: m.previewUrl }));
          if (item.mockups?.length) {
            mockupState.present += 1; // chỉ mockup đầu mỗi item được resize/đẩy
            if (printReady.Mockup0) mockupState.resized += 1;
            countPush(mockupState, pushStatuses.Mockup);
          }
          SIDE_DEFS.forEach(([field, key, short]) => {
            const art = item[field];
            if (art) {
              const state = sideState.get(key) ?? emptyState(short);
              state.present += 1;
              if (printReady[key]) state.resized += 1;
              countPush(state, pushStatuses[key]);
              sideState.set(key, state);
              if (field !== 'collarArtwork')
                designs.push({
                  thumbUrl: art.thumbUrl?.replace('.abc.com', '.iamzic.com'),
                  previewUrl: art.previewUrl?.replace('.abc.com', '.iamzic.com'),
                  title: key,
                });
            }
          });
        });

        if (!mockups.length && !designs.length) return null;

        return (
          <div className="flex items-start gap-3">
            <div className="flex flex-col items-center gap-1">
              {mockups[0] ? (
                <span className="inline-flex overflow-hidden rounded-lg ring-1 ring-surface-border">
                  <ImagePeek src={mockups[0].thumbUrl} previewSrc={mockups[0].previewUrl} alt="mockup" size={56} />
                </span>
              ) : (
                <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-surface-subtle text-[10px] text-ink-tertiary">
                  —
                </span>
              )}
              <span className="text-[9px] font-semibold uppercase tracking-wider text-ink-tertiary">Mockup</span>
              {canSeePushStatus && mockupState.present > 0 && (
                <div className="flex items-center gap-0.5">{renderDesignChip('Mockup', mockupState)}</div>
              )}
              {canSeePushStatus && renderPushBadge(order.pushSummary)}
              {canUseNexus && renderNexusBadge(nexusOrders[order._id], t)}
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1.5">
                {designs.length ? (
                  designs.slice(0, 2).map((design, i) => (
                    <span key={i} className="inline-flex overflow-hidden rounded-lg ring-1 ring-surface-border">
                      <ImagePeek
                        src={design.thumbUrl}
                        previewSrc={design.previewUrl}
                        alt={design.title || 'design'}
                        size={56}
                      />
                    </span>
                  ))
                ) : (
                  <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-surface-subtle text-[10px] text-ink-tertiary">
                    —
                  </span>
                )}
              </div>
              <span className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-ink-tertiary">
                Design
                {designs.length > 2 && (
                  <span className="rounded-full bg-primary-600 px-1 py-px text-[9px] font-bold normal-case tracking-normal text-white">
                    +{designs.length - 2}
                  </span>
                )}
              </span>
              {canSeePushStatus && sideState.size > 0 && (
                <div className="flex items-center gap-0.5">
                  {[...sideState.entries()].map(([key, s]) => renderDesignChip(key, s))}
                </div>
              )}
              {canSeePushStatus && renderPushBadge(order.pushSummary)}
            </div>
          </div>
        );
      },
    },
    {
      title: t('orders.col.status'),
      dataIndex: 'status',
      key: 'status',
      width: 190,
      render: (status: string, record: Order) => (
        <div className="flex flex-col gap-1">
          <StatusLine
            status={status}
            isPaid={!!record.isPaid}
            trackingNumber={record.tracking?.trackingNumber}
            carrierCode={record.tracking?.carrierCode}
          />
          {renderReviewBadge((record as any).reviewStatus)}
        </div>
      ),
    },
    {
      title: t('orders.col.updated'),
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 130,
      sorter: true,
      sortDirections: ['descend'],
      render: (updatedAt: string, order: Order) => {
        const showUser = [RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Support, RoleType.SellerManager].includes(
          profile?.role.name,
        );

        return (
          <ActivityCell
            createdAt={order.createdAt}
            updatedAt={updatedAt}
            byName={showUser ? order.user?.fullName : undefined}
            byEmail={showUser ? order.user?.email : undefined}
          />
        );
      },
    },
    {
      title: t('orders.col.total'),
      dataIndex: 'total',
      key: 'total',
      align: 'right',
      fixed: 'right',
      width: 110,
      render: (text: any, order: Order) => {
        const totalQuantity =
          order.lineItems?.length && order.lineItems.reduce((acc: any, item: LineItem) => acc + item.quantity, 0);

        return <MoneyCell total={order.total} items={order.lineItems?.length} quantity={totalQuantity || 0} />;
      },
    },
    {
      title: '',
      dataIndex: '',
      fixed: 'right',
      width: 84,
      hidden: ![
        RoleType.Admin,
        RoleType.SuperAdmin,
        RoleType.Seller,
        RoleType.SellerManager,
      ].includes(profile?.role.name),
      render: (_: any, record: any) =>
        orderSelected.length === 0 && (
          <div className="flex items-center">
            {[RoleType.Admin, RoleType.SuperAdmin].includes(profile?.role.name) && (
              <Tooltip title="Soát đơn này">
                <button
                  type="button"
                  aria-label="Soát đơn"
                  onClick={() => setSingleReviewId(record._id)}
                  className="inline-flex items-center justify-center rounded-md p-1.5 text-ink-secondary hover:bg-accent hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ScanSearch size={16} />
                </button>
              </Tooltip>
            )}
            <Dropdown
              menu={{
                items: [
                  RoleType.Admin,
                  RoleType.SuperAdmin,
                  RoleType.Manager,
                  RoleType.Logistics,
                  RoleType.Seller,
                  RoleType.SellerManager,
                ].includes(profile?.role.name)
                  ? items
                  : [],
              }}
              trigger={['click']}
              placement="bottom"
              onOpenChange={() => setRecordAction(record)}
            >
              <button type="button" aria-label={t('orders.rowActions')} className="inline-flex items-center justify-center rounded-md p-1.5 text-ink-secondary hover:bg-accent hover:text-ink-primary focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <EllipsisVertical size={16} />
              </button>
            </Dropdown>
          </div>
        ),
    },
  ];

  const onFinish = async (values: any) => {
    try {
      const res = await RepositoryRemote.order.updateOrderTracking(recordAction._id, values);
      if (res) {
        toast.success('Update tracking success !');
        setOpenUpdateModal(false);
        reload();
      }
    } catch (error) {
      toast.error(handleAxiosError(error));
    }
  };

  const handleDropdownAction = (key: string, record?: any) => {
    if (key === 'updateTracking') {
      const dataDefaultValue = {
        trackingNumber: recordAction?.tracking?.trackingNumber,
        shippingLabelUrl: recordAction?.tracking?.shippingLabelUrl,
        carrierCode: recordAction?.tracking?.carrierCode,
      };

      setOpenUpdateModal(true);
      setDataFormDefault(dataDefaultValue);
    } else if (key === 'seller-note') {
      const dataDefaultValue = {
        note: record?.sellerNote,
      };
      setOpenEditSellerNoteModal(true);
      setDataSellerNoteFormDefault(dataDefaultValue);
    } else if (key === 'system-note') {
      const dataDefaultValue = {
        note: record?.systemNote,
      };
      setOpenEditSystemNoteModal(true);
      setDataSystemNoteFormDefault(dataDefaultValue);
    }
  };

  const handleUpdateToInProduction = async () => {
    const dataSubmit = {
      ids: orderSelected.map((item: SelectedItemProps) => item._id),
    };
    try {
      const resp = await RepositoryRemote.order.updateToInProduction(dataSubmit);
      const ids: string[] = resp.data.data;
      if (ids.length > 0) {
        ids.forEach((id) => {
          toast.error(`Update to In Production failed: ${id}`);
        });
      }
      reload();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleUpdateToShipOut = async () => {
    const dataSubmit = {
      ids: orderSelected.map((item: SelectedItemProps) => item._id),
    };
    try {
      const resp = await RepositoryRemote.order.updateToShipOut(dataSubmit);
      const ids: string[] = resp.data.data;
      if (ids.length > 0) {
        ids.forEach((id) => {
          toast.error(`Update to "Ship Out" failed: ${id}`);
        });
      }
      reload();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const items: MenuProps['items'] = [
    ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Provider, RoleType.Logistics].includes(profile?.role?.name)
      ? [
        {
          key: '1',
          label: (
            <span onClick={() => handleUpdateToInProduction()}>
              Update to <Tag color="green">In Production</Tag>
            </span>
          ),
        },
        // {
        //   key: '2',
        //   label: (
        //     <span onClick={() => handleUpdateToShipOut()}>
        //       Update to <Tag color="green">Shipout</Tag>
        //     </span>
        //   ),
        // },
        {
          key: '3',
          label: <span onClick={() => handleChangeShippingAddress(recordAction)}>{t('orders.action.editAddress')}</span>,
        },
      ]
      : []),
    ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Logistics].includes(profile?.role.name)
      ? [
        {
          key: '4',
          label: (
            <p onClick={() => handleDropdownAction('updateTracking')} className="cursor-pointer">
              {t('orders.action.updateTracking')}
            </p>
          ),
        },
      ]
      : []),
    ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.SellerManager, RoleType.Seller].includes(profile?.role?.name)
      ? [
        {
          key: 'seller-note',
          label: (
            <p onClick={() => handleDropdownAction('seller-note', recordAction)} className="cursor-pointer">
              {t('orders.action.sellerNote')}
            </p>
          ),
        },
      ]
      : []),
    ...([RoleType.Admin, RoleType.SuperAdmin].includes(profile?.role?.name)
      ? [
        {
          key: 'system-note',
          label: (
            <p onClick={() => handleDropdownAction('system-note', recordAction)} className="cursor-pointer">
              System note
            </p>
          ),
        },
      ]
      : []),
    // Seller sửa được đơn của chính mình (BE check sở hữu); SellerManager thêm đơn seller cùng phòng.
    ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.Seller, RoleType.SellerManager].includes(profile?.role?.name) &&
      ARTWORK_EDITABLE_STATUSES.has(recordAction?.status)
      ? [
        {
          key: 'edit-artworks',
          label: (
            <p onClick={() => setEditArtworksOrder(recordAction)} className="cursor-pointer">
              Sửa design / mockup
            </p>
          ),
        },
      ]
      : []),
    ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Logistics].includes(profile?.role?.name)
      ? [
        {
          key: '5',
          label: (
            <span
              onClick={() => {
                setIsModalArchivedOrderOpen(true);
              }}
              className="text-red-600"
            >
              Archived order
            </span>
          ),
        },
      ]
      : []),
  ];

  const onFinishSellerNote = async (values: any) => {
    console.log('Success:', values);
    const dataSubmit = {
      ...values,
    };

    try {
      await RepositoryRemote.order.updateSellerNote(recordAction._id, dataSubmit);
      toast.success(t('orders.toast.sellerNoteUpdated'));
      setOpenEditSellerNoteModal(false);
      reload();
    } catch (error) {
      toast.error(handleAxiosError(error));
    }
  };

  const onFinishSystemNote = async (values: any) => {
    console.log('Success:', values);
    const dataSubmit = {
      ...values,
    };

    try {
      await RepositoryRemote.order.updateSystemNote(recordAction._id, dataSubmit);
      toast.success('Update tracking success !');
      setOpenEditSystemNoteModal(false);
      reload();
    } catch (error) {
      toast.error(handleAxiosError(error));
    }
  };


  return (
    <div>

      {isMobile ? (
        <MobileOrderList
          orders={orderDataTable}
          loading={loading}
          pagination={pagination}
          onChange={(page, pageSize) => {
            handleTableChange({ current: page, pageSize, total: pagination.total }, {}, {});
          }}
          onOpenDetail={(record: any) => {
            setShowDetailOrder({
              show: true,
              orderId: record._id,
              previousSearch: searchParams,
              orderCode: record.code,
            });
            setSearchParams({ idOrderDetail: record._id });
          }}
        />
      ) : (
        <Table
          rowSelection={{
            type: 'checkbox',
            ...rowSelection,
          }}
          rowKey={(record) => record._id}
          expandable={
            canSeePushDetail
              ? {
                  expandedRowRender: (record: any) => renderOrderItemsPushDetail(record),
                  rowExpandable: (record: any) => (record.lineItems?.length ?? 0) > 0,
                }
              : undefined
          }
          columns={columns as ColumnType<any>[]}
          dataSource={orderDataTable}
          className="font-normal"
          rowClassName={(record: any) =>
            record.isPaid
              ? ''
              : 'shadow-[inset_3px_0_0_#FF9F0A] hover:!bg-[#FF9F0A]/[0.06] dark:hover:!bg-[#FF9F0A]/[0.08]'
          }
          loading={loading}
          pagination={pagination}
          onChange={(pagination, filters, sorter) => {
            handleTableChange(pagination, filters, sorter);
          }}
        />
      )}

      {showDetailOrder.show && (
        <OrderDetailDrawer
          orderCode={showDetailOrder.orderCode}
          orderId={showDetailOrder.orderId}
          onCloseDrawer={onCloseDrawer}
          isOpen={showDetailOrder.show}
        />
      )}

      {orderSelected.length > 0 &&
        createPortal(
          (() => {
            const isAdmin = (profile?.role?.name === RoleType.Admin || profile?.role?.name === RoleType.SuperAdmin);
            const selectedTotal = orderSelected.reduce((acc, item) => acc + (item.total || 0), 0);
            const canAct = ![RoleType.Accountant, RoleType.Shipment, RoleType.Logistics].includes(
              profile?.role?.name,
            );
            return (
              <div className="fixed bottom-5 left-1/2 z-40 w-[calc(100vw-1rem)] max-w-fit -translate-x-1/2">
                <div className="flex flex-wrap items-center gap-1.5 rounded-[28px] bg-[#1D1D1F]/90 p-2 text-white shadow-modal backdrop-blur-xl backdrop-saturate-150 dark:bg-[#3A3A3C]/90">
                  {/* Count cluster */}
                  <div className="flex items-center gap-2.5 pl-1 pr-2">
                    <span className="grid h-9 min-w-9 shrink-0 place-items-center rounded-full bg-primary-600 px-2 text-[14px] font-semibold text-white">
                      {orderSelected.length}
                    </span>
                    <div className="leading-tight">
                      <p className="text-[13px] font-semibold text-white">{t('orders.bulk.selected')}</p>
                      <p className="text-[11px] font-medium text-white/60">${selectedTotal}</p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        aria-label={t('orders.bulk.deselectAll')}
                        onClick={() => setOrderSelected([])}
                        className="ml-0.5 grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-tertiary transition-colors hover:bg-surface-subtle hover:text-ink-primary"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>

                  {canAct && (
                    <>
                      <span className="mx-0.5 hidden h-8 w-px bg-surface-border sm:block" />
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          danger
                          icon={<Ban size={15} />}
                          onClick={() => {
                            setIsModalCancelOrderOpen(true);
                            setRefund(false);
                          }}
                        >
                          {t('orders.bulk.cancel')}
                        </Button>
                        {isAdmin && (
                          <Button icon={<CopyPlus size={15} />} onClick={handleDuplicateProduct}>
                            Duplicate
                          </Button>
                        )}
                        <Button type="primary" icon={<CreditCard size={15} />} onClick={() => handleMakePayment()}>
                          {t('orders.bulk.makePayment')}
                        </Button>
                        {isAdmin && (
                          <Button
                            icon={<DownloadCloud size={15} />}
                            loading={downloadingLabels}
                            onClick={handleDownloadLabels}
                          >
                            Labels
                          </Button>
                        )}
                        {isAdmin && (
                          <Button icon={<FileStack size={15} />} loading={mergingLabels} onClick={handleMergeLabels}>
                            Merge Labels
                          </Button>
                        )}
                        {canUseNexus && (
                          <Dropdown menu={{ items: nexusMenuItems }} placement="top">
                            <Button icon={<Factory size={15} />} loading={nexusLoading}>
                              {t('orders.nexus.menu')}
                            </Button>
                          </Dropdown>
                        )}
                        {isAdmin && reviewableOrderIds.length > 0 && (
                          <Button
                            type="primary"
                            icon={<ScanSearch size={15} />}
                            onClick={() => setOpenReviewModal(true)}
                          >
                            Soát đơn ({reviewableOrderIds.length})
                          </Button>
                        )}
                        {isAdmin && (
                          <Dropdown menu={{ items }} placement="top">
                            <Button aria-label={t('orders.bulk.moreActions')} icon={<EllipsisVertical size={16} />} />
                          </Dropdown>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })(),
          document.body,
        )}

      <OrderReviewModal
        open={openReviewModal || !!singleReviewId}
        orderIds={singleReviewId ? [singleReviewId] : reviewableOrderIds}
        onClose={() => {
          setOpenReviewModal(false);
          setSingleReviewId(null);
        }}
        onDone={() => {
          setOrderSelected([]);
          setCancelOrderSelected([]);
          reload();
        }}
      />

      <EditArtworksModal
        open={!!editArtworksOrder}
        order={editArtworksOrder}
        onClose={() => setEditArtworksOrder(null)}
        onDone={reload}
      />

      {isModalArchivedOrderOpen ? (
        <Modal
          title="Archived Orders"
          open={isModalArchivedOrderOpen}
          onOk={archiveOrdersSelected}
          onCancel={() => setIsModalArchivedOrderOpen(false)}
        >
          <p className="mb-4">Are you sure you want to archived these orders?</p>
        </Modal>
      ) : null}

      <Modal
        title={t(nexusAction === 'cancel' ? 'orders.nexus.cancelConfirmTitle' : 'orders.nexus.payConfirmTitle', {
          count: orderSelected.length,
        })}
        open={!!nexusAction}
        onOk={handleNexusConfirm}
        onCancel={() => setNexusAction(null)}
        okText={nexusAction === 'cancel' ? t('orders.nexus.cancel') : t('orders.nexus.payConfirmOk')}
        confirmLoading={nexusLoading}
      >
        <p>{t(nexusAction === 'cancel' ? 'orders.nexus.cancelConfirmBody' : 'orders.nexus.payConfirmBody')}</p>
      </Modal>

      {isModalCancelOrderOpen ? (
        <Modal
          title={t('orders.cancelModal.title')}
          open={isModalCancelOrderOpen}
          onOk={cancelOrdersSelected}
          onCancel={() => setIsModalCancelOrderOpen(false)}
        >
          <p className="mb-4">{t('orders.cancelModal.body')}</p>
          <Table
            scroll={{ x: 400 }}
            columns={columnsConfirm as ColumnType<any>[]}
            dataSource={cancelOrderSelected}
            className="font-normal"
            loading={loading}
            pagination={false}
            bordered
          />
        </Modal>
      ) : null}

      {isModalBalanceOpen ? (
        <Modal
          title={t('orders.balanceModal.title')}
          open={isModalBalanceOpen}
          onOk={handleInsufficientBalance}
          onCancel={() => setIsModalBalanceOpen(false)}
        >
          <p className="mb-4">{t('orders.balanceModal.body')}</p>
          <div className="mb-6 border border-solid border-[rgb(234,236,240)] rounded-md pt-[20px] px-[12px] pb-[12px]">
            <p>{t('orders.balanceModal.balance')}</p>
            {profile && <strong className="text-[20px]">${profile?.balance.toFixed(2)}</strong>}
          </div>
          <p className="mb-10 flex flex-wrap items-center justify-between">
            <span>{t('orders.balanceModal.total')}</span>
            <span>${orderSelected.reduce((acc, item) => acc + item.total, 0)}</span>
          </p>
        </Modal>
      ) : null}

      {isModalTopUp ? (
        <TopUpModal
          isOpen={[isModalTopUp, setIsModalTopUp]}
          isOpenStep={[isModalTopUpStep, setIsModalTopUpStep]}
          balance={profile?.balance}
        />
      ) : null}

      {openUpdateModal ? (
        <UpdateTrackingFormModal
          modalTitle="Update tracking"
          isOpenModal={[openUpdateModal, setOpenUpdateModal]}
          dataDefault={dataFormDefault}
          onFinish={onFinish}
        />
      ) : null}

      {openEditSellerNoteModal ? (
        <OrderSellerNoteFormModal
          modalTitle="Update seller note"
          isOpenModal={[openEditSellerNoteModal, setOpenEditSellerNoteModal]}
          dataDefault={dataSellerNoteFormDefault}
          onFinish={onFinishSellerNote}
        />
      ) : null}

      <UpdateTrackingFormModal
        modalTitle="Update tracking"
        isOpenModal={[openUpdateModal, setOpenUpdateModal]}
        dataDefault={dataFormDefault}
        onFinish={onFinish}
      />

      <OrderSellerNoteFormModal
        modalTitle="Update seller note"
        isOpenModal={[openEditSellerNoteModal, setOpenEditSellerNoteModal]}
        dataDefault={dataSellerNoteFormDefault}
        onFinish={onFinishSellerNote}
      />

      {openEditSystemNoteModal ? (
        <OrderSystemNoteFormModal
          modalTitle="Update system note"
          isOpenModal={[openEditSystemNoteModal, setOpenEditSystemNoteModal]}
          dataDefault={dataSystemNoteFormDefault}
          onFinish={onFinishSystemNote}
        />
      ) : null}

      {isOpenModalChangeShippingAddress && (
        <OrderChangeShippingAddressFormModal
          modalTitle="Change Shipping Address"
          isOpenModal={[isOpenModalChangeShippingAddress, setIsOpenModalChangeShippingAddress]}
          dataDefault={orderChangeShippingAddress}
          reload={reload}
        />
      )}
    </div>
  );
}

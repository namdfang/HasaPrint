import React from 'react';
import { useTranslation } from 'react-i18next';
import { Spin, Tag, Empty, Pagination } from '@/components/compat';
import { ImagePeek } from '@/components/ui/ImagePeek';
import type { TablePaginationConfig } from '@/components/compat';
import type { Order } from 'shared';
import { OrderStatus } from 'shared';
import { ImageOff, Package } from '@/components/icons';

import { formatDate } from '@/utils';

interface MobileOrderListProps {
  orders: Order[];
  loading: boolean;
  pagination: TablePaginationConfig;
  onChange: (page: number, pageSize: number) => void;
  onOpenDetail: (order: Order) => void;
}

const STATUS_COLOR: Partial<Record<OrderStatus, string>> = {
  [OrderStatus.Pending]: 'orange',
  [OrderStatus.OnHold]: 'gold',
  [OrderStatus.Processing]: 'blue',
  [OrderStatus.InProduction]: 'cyan',
  [OrderStatus.ShipOut]: 'geekblue',
  [OrderStatus.ShipmentReceived]: 'geekblue',
  [OrderStatus.Manifest]: 'purple',
  [OrderStatus.USArrival]: 'purple',
  [OrderStatus.CarrierReceived]: 'purple',
  [OrderStatus.InTransit]: 'blue',
  [OrderStatus.OutForDelivery]: 'blue',
  [OrderStatus.Delivered]: 'green',
  [OrderStatus.Completed]: 'green',
  [OrderStatus.Canceled]: 'red',
  [OrderStatus.Refunded]: 'red',
  [OrderStatus.TrackingMissing]: 'volcano',
};

const MobileOrderList: React.FC<MobileOrderListProps> = ({
  orders,
  loading,
  pagination,
  onChange,
  onOpenDetail,
}) => {
  const { t } = useTranslation();
  if (!loading && orders.length === 0) {
    return (
      <Empty
        image={<Package size={48} className="text-ink-tertiary/50 mx-auto" />}
        description={<span className="text-ink-tertiary">{t('orders.empty')}</span>}
        className="py-12"
      />
    );
  }

  /** Collect up to 4 thumbnail URLs from an order — prefer mockups, fallback to artwork */
  const collectThumbs = (order: any): Array<{ thumb: string; preview: string }> => {
    const thumbs: Array<{ thumb: string; preview: string }> = [];

    order.lineItems?.forEach((li: any) => {
      li.mockups?.forEach((m: any) => {
        if (m?.thumbUrl) thumbs.push({ thumb: m.thumbUrl, preview: m.previewUrl || m.thumbUrl });
      });
      if (li.frontArtwork?.thumbUrl) {
        thumbs.push({
          thumb: li.frontArtwork.thumbUrl,
          preview: li.frontArtwork.previewUrl || li.frontArtwork.thumbUrl,
        });
      }
    });

    return thumbs.slice(0, 4);
  };

  return (
    <Spin spinning={loading}>
      <div className="flex flex-col gap-2 mt-3">
        {orders.map((order: any) => {
          const thumbs = collectThumbs(order);
          const primary = thumbs[0];
          const extraCount = thumbs.length - 1;
          // Order không có field quantity — cộng từ line item giống cột Value ở bảng desktop
          const totalQuantity = order.lineItems?.reduce((acc: number, li: any) => acc + (li.quantity || 0), 0) || 0;

          return (
            <div
              key={order._id}
              className="w-full rounded-[18px] bg-surface-raised p-3.5 shadow-card transition-transform active:scale-[0.99]"
            >
              <div className="flex gap-3">
                {/* Thumbnail */}
                <div
                  className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-subtle"
                  onClick={(e) => e.stopPropagation()}
                >
                  {primary ? (
                    <ImagePeek
                      src={primary.thumb}
                      alt="thumb"
                      size={64}
                      previewSrc={primary.preview}
                      className="!w-16 !h-16"
                      imgClassName="object-cover"
                    />
                  ) : (
                    <ImageOff size={20} className="text-ink-tertiary" />
                  )}
                  {extraCount > 0 && (
                    <span className="absolute bottom-1 right-1 rounded-full bg-black/60 px-1.5 text-[10px] font-semibold text-white backdrop-blur">
                      +{extraCount}
                    </span>
                  )}
                </div>

                {/* Content */}
                <button
                  type="button"
                  onClick={() => onOpenDetail(order)}
                  className="flex-1 min-w-0 text-left bg-transparent border-none p-0 cursor-pointer active:opacity-70"
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex-1 min-w-0">
                      <div className="truncate text-[15px] font-semibold text-ink-primary">
                        {order.code}
                      </div>
                      {order.externalId && (
                        <div className="mt-0.5 truncate text-[12px] text-ink-secondary">
                          ext: {order.externalId}
                        </div>
                      )}
                    </div>
                    <Tag
                      color={STATUS_COLOR[order.status as OrderStatus] || 'default'}
                      className="m-0 shrink-0 text-xs"
                    >
                      {t(`orderStatus.${order.status}`, { defaultValue: order.status })}
                    </Tag>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[12px]">
                    <div>
                      <span className="text-ink-tertiary">{t('orders.mobile.total')}</span>{' '}
                      <span className="font-semibold tabular-nums text-ink-primary">
                        ${order.total?.toFixed(2)}
                      </span>
                    </div>
                    <div>
                      <span className="text-ink-tertiary">{t('orders.mobile.qty')}</span>{' '}
                      <span className="font-semibold tabular-nums text-ink-primary">{totalQuantity}</span>
                    </div>
                    <div className="col-span-2 truncate">
                      <span className="text-ink-tertiary">{t('orders.mobile.track')}</span>{' '}
                      <span className="font-mono text-[11px] text-ink-secondary">
                        {order.tracking?.trackingNumber || '—'}
                      </span>
                    </div>
                    <div className="col-span-2 text-[11px] text-ink-tertiary">
                      {order.createdAt ? formatDate(order.createdAt) : ''}
                    </div>
                  </div>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {pagination?.total && pagination.total > 0 && (
        <div className="mt-4 flex justify-center">
          <Pagination
            current={pagination.current}
            pageSize={pagination.pageSize}
            total={pagination.total}
            simple
            onChange={onChange}
          />
        </div>
      )}
    </Spin>
  );
};

export default MobileOrderList;

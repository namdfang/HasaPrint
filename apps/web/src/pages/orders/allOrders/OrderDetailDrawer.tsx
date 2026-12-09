import { useTranslation } from 'react-i18next';
import { Drawer, Timeline, Spin, Tag } from '@/components/compat';
import { ImagePeek } from '@/components/ui/ImagePeek';
import moment from 'moment';
import { useEffect, useState } from 'react';
import { Package, Info, Truck, Clock, Download, CheckCircle2, XCircle } from '@/components/icons';
import type { LineItem, Order } from 'shared';
import { formatDate } from '../../../utils/date';
import { renderStatusOrder } from '../../../utils/orders';
import { CONFIG } from '../../../constants';
import { useIsMobile } from '../../../hooks/useMediaQuery';
import { RepositoryRemote } from '../../../services';
import { downloadUrl, handleAxiosError } from '../../../utils';
import React from 'react';

const fixCdn = (u?: string) => u?.replace('.abc.com', '.iamzic.com');
const money = (n?: number) => `$${n || 0}`;

function SectionCard({
  icon,
  title,
  extra,
  children,
  className,
}: {
  icon?: React.ReactNode;
  title?: React.ReactNode;
  extra?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`overflow-hidden rounded-[18px] bg-surface-raised shadow-card ${className || ''}`}
    >
      {title && (
        <header className="flex items-center gap-2.5 px-5 pb-1 pt-4">
          {icon && <span className="text-primary-600 dark:text-primary-400">{icon}</span>}
          <h3 className="flex-1 text-[17px] font-semibold tracking-[-0.01em] text-ink-primary">{title}</h3>
          {extra}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-black/[0.06] py-2.5 last:border-0 dark:border-white/[0.08]">
      <span className="text-[13px] text-ink-tertiary">{label}</span>
      <span className="text-right text-[13px] font-medium text-ink-primary">{value}</span>
    </div>
  );
}

function Field({
  label,
  value,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="text-[12px] text-ink-tertiary">{label}</div>
      <div className="mt-0.5 break-words text-[13px] font-medium text-ink-primary">{value}</div>
    </div>
  );
}

function ArtworkTile({ label, src, previewSrc }: { label: string; src?: string; previewSrc?: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="text-[11px] font-medium text-ink-tertiary">{label}</span>
      {src ? (
        <ImagePeek
          src={src || CONFIG.DEFAULT_IMAGE}
          alt={label}
          size={60}
          className="rounded-lg border border-surface-border bg-transparent-image"
          imgClassName="object-contain"
          previewSrc={previewSrc}
        />
      ) : (
        <div className="grid h-[60px] w-[60px] place-items-center rounded-lg border border-dashed border-surface-border text-[10px] text-ink-tertiary">
          —
        </div>
      )}
    </div>
  );
}

export default function OrderDetailDrawer({
  orderId,
  orderCode,
  onCloseDrawer,
  isOpen,
}: {
  orderId: string;
  orderCode: string;
  onCloseDrawer: () => void;
  isOpen: boolean;
}) {
  const isMobile = useIsMobile();
  const { t } = useTranslation();
  const [orderById, setOrderById] = useState<Order>({} as Order);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchDataOrder();
  }, []);

  const fetchDataOrder = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.order.getDetailOrder(orderId);
      setOrderById(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const convertHistory = (logs: { date: string; status: string; message?: string }[]) => {
    if (!logs || logs.length === 0) return [];
    return logs.map((log, index) => ({
      children: (
        <div key={index}>
          <p className="text-[12px] text-ink-tertiary">{formatDate(log.date, 'DD-MM-YYYY HH:mm')}</p>
          <p className="text-[13px] text-ink-primary">{log.message || log.status}</p>
        </div>
      ),
    }));
  };

  const {
    createdAt,
    updatedAt,
    subTotal,
    total,
    logs,
    status,
    shippingType,
    sellerNote,
    shippingMethod,
    isPaid,
    lineItems,
    type,
    shippingAddress,
    labelFile,
    labelFee,
    shippingFee,
    extraItemFee,
  } = orderById;
  const { firstName, lastName, addressLine1, addressLine2, city, zip, region, country } = shippingAddress || {};

  let expeditedFee = 0;
  lineItems?.forEach((item: LineItem) => {
    expeditedFee += item.expeditedFee || 0;
  });

  return (
    <Drawer
      title={
        <div className="min-w-0">
          <p className="truncate">
            <span className="text-[17px] font-semibold tracking-[-0.01em] text-ink-primary md:text-[21px]">
              #{orderCode}
            </span>
            <span className="text-[13px] text-ink-tertiary md:text-[15px]"> · {`${type}`}</span>
          </p>
          <p className="mt-0.5 text-[11px] font-normal text-ink-tertiary md:text-[13px]">
            {t('orders.detail.created')} <span className="italic">{moment(createdAt).format('YY/MM/DD HH:mm')}</span>
            <span className="hidden md:inline">
              {' '}
              · {t('orders.detail.updated')} <span className="italic">{moment(updatedAt).format('YY/MM/DD HH:mm')}</span>
            </span>
          </p>
        </div>
      }
      placement="right"
      closable
      onClose={onCloseDrawer}
      open={isOpen}
      width={isMobile ? '100vw' : 'min(1000px, 92vw)'}
      className="order-detail-drawer"
      bodyStyle={{ padding: 0 }}
    >
      <Spin spinning={loading}>
        <div className="flex min-h-[calc(100vh-80px)] flex-col gap-4 bg-surface-base p-4 md:p-6">
          {/* Summary strip */}
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4 rounded-[18px] bg-surface-raised px-5 py-4 shadow-card">
            <div className="flex flex-col gap-1">
              <span className="text-[12px] text-ink-tertiary">{t('orders.detail.status')}</span>
              <span>{renderStatusOrder(status, 'me-0')}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[12px] text-ink-tertiary">{t('orders.detail.payment')}</span>
              <span>
                {isPaid ? (
                  <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#248A3D] dark:text-[#30D158]">
                    <CheckCircle2 size={15} /> {t('orders.detail.paid')}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-ink-tertiary">
                    <XCircle size={15} /> {t('orders.detail.unpaid')}
                  </span>
                )}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[12px] text-ink-tertiary">{t('orders.detail.items')}</span>
              <span className="text-[15px] font-semibold text-ink-primary">{lineItems?.length || 0}</span>
            </div>
            <div className="ml-auto flex flex-col items-end gap-1">
              <span className="text-[12px] text-ink-tertiary">{t('orders.detail.total')}</span>
              <span className="text-[28px] font-bold leading-none tracking-[-0.02em] tabular-nums text-ink-primary">{money(total)}</span>
            </div>
          </div>

          {/* Products */}
          <SectionCard
            icon={<Package size={17} />}
            title={t('orders.detail.products')}
            extra={
              <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[12px] font-semibold text-ink-secondary">
                {lineItems?.length || 0}
              </span>
            }
          >
            <div className="flex flex-col divide-y divide-surface-border/70">
              {lineItems?.map((item: LineItem, idx: number) => {
                const {
                  productTitle,
                  basePrice,
                  quantity,
                  extraItemFee,
                  sellerNote,
                  frontArtwork,
                  backArtwork,
                  leftArtwork,
                  rightArtwork,
                  mockups,
                  product,
                  variantLabel,
                  variantCode,
                  providerOptionalSku,
                  provider,
                  expeditedFee,
                } = item ?? {};

                return (
                  <div key={idx} className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 md:flex-row">
                    <div className="flex flex-1 gap-3">
                      <ImagePeek
                        src={product.images[0]?.thumbUrl || CONFIG.DEFAULT_IMAGE}
                        alt="mockup"
                        size={88}
                        className="shrink-0 rounded-xl bg-surface-subtle"
                        imgClassName="object-contain"
                        previewSrc={product.images[0]?.previewUrl}
                      />
                      <div className="flex min-w-0 flex-col gap-1">
                        <p className="line-clamp-2 text-[14px] font-semibold text-ink-primary">{productTitle}</p>
                        {provider?.name && <p className="text-[12px] text-ink-secondary">{provider.name}</p>}
                        <p className="text-[15px] font-semibold tabular-nums text-ink-primary">{money(basePrice)}</p>
                        {variantLabel && (
                          <p className="text-[12px] text-ink-tertiary">
                            {variantCode ? `${variantCode}: ` : ''}
                            {variantLabel}
                          </p>
                        )}
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] text-ink-secondary">
                            {t('orders.detail.qty', { n: quantity })}
                          </span>
                          {!!extraItemFee && (
                            <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] text-ink-secondary">
                              {t('orders.detail.extra', { v: money(extraItemFee) })}
                            </span>
                          )}
                          {!!expeditedFee && (
                            <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] text-ink-secondary">
                              {t('orders.detail.expedited', { v: money(expeditedFee) })}
                            </span>
                          )}
                        </div>
                        {sellerNote && <p className="mt-1 text-[12px] text-ink-tertiary">{t('orders.detail.note', { v: sellerNote })}</p>}
                        {providerOptionalSku && (
                          <p className="text-[12px] text-ink-tertiary">{t('orders.detail.providerSku', { v: providerOptionalSku })}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3 md:justify-end">
                      <ArtworkTile label={t('orders.detail.front')} src={fixCdn(frontArtwork?._id ? frontArtwork.thumbUrl : undefined)} previewSrc={fixCdn(frontArtwork?.previewUrl)} />
                      <ArtworkTile label={t('orders.detail.back')} src={fixCdn(backArtwork?._id ? backArtwork.thumbUrl : undefined)} previewSrc={fixCdn(backArtwork?.previewUrl)} />
                      <ArtworkTile label={t('orders.detail.left')} src={leftArtwork?._id ? leftArtwork.thumbUrl : undefined} previewSrc={leftArtwork?.previewUrl} />
                      <ArtworkTile label={t('orders.detail.right')} src={rightArtwork?._id ? rightArtwork.thumbUrl : undefined} previewSrc={rightArtwork?.previewUrl} />
                      <ArtworkTile label={t('orders.detail.mockup')} src={mockups?.[0]?._id ? mockups[0].thumbUrl : undefined} previewSrc={mockups?.[0]?.previewUrl} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Totals — chỉ hiện phí có giá trị */}
            <div className="mt-5 flex flex-col gap-2 border-t border-surface-border pt-4">
              <Row label={t('orders.detail.subTotal', { n: lineItems?.length || 0 })} value={money(subTotal)} />
              {!!labelFee && <Row label={t('orders.detail.labelFee')} value={money(labelFee)} />}
              {!!shippingFee && <Row label={t('orders.detail.shippingFee')} value={money(shippingFee)} />}
              {!!extraItemFee && <Row label={t('orders.detail.extraItemFee')} value={money(extraItemFee)} />}
              {!!expeditedFee && <Row label={t('orders.detail.expeditedFee')} value={money(expeditedFee)} />}
              <div className="mt-1 flex items-center justify-between">
                <span className="text-[15px] font-semibold text-ink-primary">{t('orders.detail.total')}</span>
                <span className="text-[21px] font-bold tabular-nums text-ink-primary">{money(total)}</span>
              </div>
            </div>
          </SectionCard>

          {/* Info + Shipping + History — 3 cột cạnh nhau, giảm scroll */}
          <div className="grid gap-5 lg:grid-cols-3">
            <SectionCard icon={<Info size={17} />} title={t('orders.detail.info')}>
              <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
                <Field label={t('orders.detail.status')} value={renderStatusOrder(status, 'me-0')} />
                <Field
                  label={t('orders.detail.paid')}
                  value={
                    isPaid ? (
                      <Tag className="me-0" color="green">
                        {t('orders.detail.paid')}
                      </Tag>
                    ) : (
                      <Tag className="me-0" color="default">
                        {t('orders.detail.no')}
                      </Tag>
                    )
                  }
                />
                <Field label={t('orders.detail.shippingType')} value={shippingType || '—'} />
                <Field label={t('orders.detail.shippingMethod')} value={shippingMethod || '—'} />
                <Field className="col-span-2" label={t('orders.detail.sellerNote')} value={sellerNote || '—'} />
              </div>
            </SectionCard>

            <SectionCard icon={<Truck size={17} />} title={t('orders.detail.shippingInfo')}>
              <div className="flex flex-col gap-3.5">
                {labelFile && (
                  <Field
                    label={t('orders.detail.label')}
                    value={
                      <button
                        type="button"
                        onClick={() => downloadUrl(orderById?.labelFile?.url, orderById?.tracking.trackingNumber)}
                        className="inline-flex max-w-full cursor-pointer items-center gap-1 truncate text-primary-600 hover:text-primary-700"
                      >
                        <Download size={13} className="shrink-0" />
                        <span className="truncate">{`${orderById?.tracking?.trackingNumber}.pdf`}</span>
                      </button>
                    }
                  />
                )}
                <div className="rounded-xl border border-surface-border bg-surface-subtle/50 p-3.5">
                  <p className="text-[14px] font-semibold text-ink-primary">
                    {[firstName, lastName].filter(Boolean).join(' ') || '—'}
                  </p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-secondary">
                    {addressLine1 || '—'}
                    {addressLine2 ? `, ${addressLine2}` : ''}
                    <br />
                    {[city, region].filter(Boolean).join(', ')} {zip}
                    {(city || region || zip) && <br />}
                    {(country || '').toUpperCase()}
                  </p>
                </div>
              </div>
            </SectionCard>

            <SectionCard icon={<Clock size={17} />} title={t('orders.detail.history')}>
              <div className="max-h-[320px] overflow-y-auto pr-1">
                <Timeline items={[...convertHistory(logs)]} />
              </div>
            </SectionCard>
          </div>
        </div>
      </Spin>
    </Drawer>
  );
}

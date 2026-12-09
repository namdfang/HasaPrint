import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy, MessageCircleWarning, RefreshCw } from '@/components/icons';
import { OrderStatus } from 'shared';
import { Tooltip } from '@/components/compat';
import { ImagePeek } from '@/components/ui/ImagePeek';
import { StatusPill } from '@/components/ui/StatusPill';
import { CONFIG } from '@/constants';
import { cn, formatDate } from '@/utils/index';
import gofoLogo from '@/assets/images/carriers/gofo.jpg';
import uspsLogo from '@/assets/images/carriers/usps.jpg';
import CopyButton from '../../common/CopyButton';

// Logo hãng vận chuyển hiển thị cạnh tracking number — match case-insensitive theo
// `order.tracking.carrierCode` (string tự do, không ép theo enum ShippingCarrier backend).
// Carrier chưa có logo (DHL/UPS/FEDEX/khác) thì không hiện icon, chỉ hiện text như cũ.
const CARRIER_LOGOS: Record<string, string> = {
  usps: uspsLogo,
  gofo: gofoLogo,
};

function CarrierLogo({ carrierCode }: { carrierCode?: string }) {
  const logo = carrierCode ? CARRIER_LOGOS[carrierCode.trim().toLowerCase()] : undefined;
  if (!logo) return null;

  return <img src={logo} alt={carrierCode} title={carrierCode} className="h-3 w-auto shrink-0" />;
}

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const int = new Intl.NumberFormat('en-US');

export function formatMoney(value: unknown): string {
  const n = Number(value);
  return Number.isFinite(n) ? money.format(n) : String(value ?? '');
}

/* ---------------------------------- Order identity ---------------------------------- */

export interface OrderIdentityCellProps {
  externalId?: string;
  code: string;
  partnerEnv?: 'test' | 'live';
  onOpen: () => void;
  sellerNote?: string;
  systemNote?: string;
  showSellerNote?: boolean;
  showSystemNote?: boolean;
  onEditSellerNote?: () => void;
  onEditSystemNote?: () => void;
}

function NoteLine({ note, label, onEdit }: { note?: string; label: string; onEdit?: () => void }) {
  const { t } = useTranslation();

  return (
    <Tooltip title={note || t('orders.note.add', { label })}>
      <button
        type="button"
        aria-label={t('orders.note.edit', { label })}
        onClick={onEdit}
        className="flex max-w-full items-center gap-1 text-[11px] text-ink-tertiary hover:text-primary-600"
      >
        <MessageCircleWarning size={12} className="shrink-0" />
        {note ? <span className="truncate italic">{note}</span> : null}
      </button>
    </Tooltip>
  );
}

export function OrderIdentityCell({
  externalId,
  code,
  partnerEnv,
  onOpen,
  sellerNote,
  systemNote,
  showSellerNote,
  showSystemNote,
  onEditSellerNote,
  onEditSystemNote,
}: OrderIdentityCellProps) {
  return (
    <div className="flex flex-col gap-0.5 min-w-0">
      {partnerEnv && (
        <Tooltip
          title={
            partnerEnv === 'test'
              ? 'Đơn được tạo qua Partner API ở môi trường TEST (sandbox). KHÔNG charge wallet, KHÔNG fulfill thật.'
              : 'Đơn được tạo qua Partner API (production)'
          }
        >
          <span>
            <StatusPill variant={partnerEnv === 'test' ? 'warning' : 'accent'} dot={false} size="sm" className="uppercase tracking-wider">
              {partnerEnv === 'test' ? 'Test' : 'API'}
            </StatusPill>
          </span>
        </Tooltip>
      )}
      {externalId && (
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onOpen}
            className="truncate text-sm font-semibold text-ink-primary transition-colors hover:text-primary-600 text-left"
          >
            #{externalId}
          </button>
          <CopyButton content={externalId} size={12} />
        </div>
      )}
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={onOpen}
          className="truncate font-mono text-[11px] text-ink-tertiary transition-colors hover:text-primary-600 text-left"
        >
          {code}
        </button>
        <CopyButton content={code} size={12} />
      </div>
      {showSellerNote && <NoteLine note={sellerNote} label={i18n.t('orders.note.seller')} onEdit={onEditSellerNote} />}
      {showSystemNote && <NoteLine note={systemNote} label={i18n.t('orders.note.system')} onEdit={onEditSystemNote} />}
    </div>
  );
}

/* ---------------------------------- Image stack ---------------------------------- */

export interface ThumbItem {
  thumbUrl?: string;
  previewUrl?: string;
  title?: string;
}

export function ThumbStack({ items, max = 3, size = 40 }: { items: ThumbItem[]; max?: number; size?: number }) {
  if (!items.length) return null;
  const visible = items.slice(0, max);
  const rest = items.length - visible.length;
  return (
    <div className="flex items-center -space-x-2">
      {visible.map((item, i) => (
        <span
          key={i}
          className="inline-flex overflow-hidden rounded-lg ring-2 ring-surface-raised bg-surface-subtle"
          style={{ zIndex: visible.length - i }}
          title={item.title}
        >
          <ImagePeek src={item.thumbUrl} previewSrc={item.previewUrl} alt={item.title || `image-${i}`} size={size} />
        </span>
      ))}
      {rest > 0 && (
        <span
          className="z-0 inline-flex items-center justify-center rounded-lg bg-primary-600 ring-2 ring-surface-raised text-[11px] font-bold text-white"
          style={{ width: size, height: size }}
        >
          +{rest}
        </span>
      )}
    </div>
  );
}

/* ---------------------------------- Product summary ---------------------------------- */

export interface MetaLineItem {
  label?: string;
  value: React.ReactNode;
  copy?: string;
}

export function MetaLine({ label, value, copy }: MetaLineItem) {
  return (
    <p className="flex min-w-0 items-center gap-1 font-mono text-[11px] text-ink-tertiary">
      {label && <span className="font-sans uppercase tracking-wider text-[9px]">{label}</span>}
      <span className="truncate">{value}</span>
      {copy && <CopyButton content={copy} size={11} />}
    </p>
  );
}

export interface ProductSummaryCellProps {
  title?: string;
  thumbUrl?: string;
  previewUrl?: string;
  variantLabel?: string;
  providerName?: string;
  extraCount?: number;
  meta?: MetaLineItem[];
}

export function ProductSummaryCell({
  title,
  thumbUrl,
  previewUrl,
  variantLabel,
  providerName,
  extraCount = 0,
  meta = [],
}: ProductSummaryCellProps) {
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      {thumbUrl && (
        <span className="mt-0.5 inline-flex shrink-0 overflow-hidden rounded-lg ring-1 ring-surface-border">
          <ImagePeek src={thumbUrl} previewSrc={previewUrl} alt="product" size={44} />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-[13px] font-medium leading-snug text-ink-primary">
          {title}
          {extraCount > 0 && (
            <span className="ml-1.5 rounded-full bg-primary-600 px-1.5 py-px text-[10px] font-bold text-white">
              +{extraCount}
            </span>
          )}
        </p>
        {variantLabel && <p className="truncate text-[11px] text-ink-tertiary">{variantLabel}</p>}
        {providerName && (
          <p className="truncate text-xs font-medium text-sky-600 dark:text-sky-300">{providerName}</p>
        )}
        {meta.map((m, i) => (
          <MetaLine key={i} {...m} />
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------- Logistics ---------------------------------- */

export interface LogisticsCellProps {
  recipient?: string;
  shippingType?: string;
  statusNode?: React.ReactNode;
  trackingNumber?: string;
  onRefresh?: () => void;
}

export function LogisticsCell({ recipient, shippingType, statusNode, trackingNumber, onRefresh }: LogisticsCellProps) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-2">
      <div className="flex min-w-0 flex-col gap-1">
        {recipient?.trim() && <p className="truncate text-xs text-ink-secondary">{recipient}</p>}
        <div className="flex flex-wrap items-center gap-1.5">
          {shippingType && (
            <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary">{shippingType}</span>
          )}
          {statusNode}
        </div>
        {trackingNumber && (
          <div className="flex items-center gap-1.5">
            <a
              href={`${CONFIG.CHECK_TRACKING_URL}${trackingNumber}`}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[11px] text-ink-secondary transition-colors hover:text-primary-600"
            >
              {trackingNumber.length >= 8 ? `…${trackingNumber.slice(-8)}` : trackingNumber}
            </a>
            <CopyButton content={trackingNumber} size={11} />
          </div>
        )}
      </div>
      {onRefresh && (
        <button
          type="button"
          aria-label={i18n.t('orders.refreshTracking')}
          onClick={onRefresh}
          className="mt-0.5 shrink-0 rounded-md p-1 text-ink-tertiary transition-colors hover:bg-accent hover:text-primary-600"
        >
          <RefreshCw size={13} />
        </button>
      )}
    </div>
  );
}

/* ---------------------------------- Money / date / paid ---------------------------------- */

export function MoneyCell({ total, items, quantity }: { total: unknown; items?: number; quantity?: number }) {
  return (
    <div className="flex flex-col items-end gap-0.5">
      <span className="text-[15px] font-semibold tabular-nums text-ink-primary">{formatMoney(total)}</span>
      {(items != null || quantity != null) && (
        <span className="text-[12px] tabular-nums text-ink-tertiary">
          {items != null ? `${int.format(items)} item${items === 1 ? '' : 's'}` : ''}
          {items != null && quantity != null ? ' · ' : ''}
          {quantity != null ? `${int.format(quantity)} qty` : ''}
        </span>
      )}
    </div>
  );
}

export function DateCell({ date, byName, byEmail }: { date: React.ReactNode; byName?: string; byEmail?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-xs tabular-nums text-ink-secondary">{date}</span>
      {byName && <span className="truncate text-xs font-medium text-ink-primary">{byName}</span>}
      {byEmail && <span className="truncate text-[11px] text-ink-tertiary">{byEmail}</span>}
    </div>
  );
}

export function PaidCell({ isPaid }: { isPaid: boolean }) {
  return (
    <StatusPill
      variant={isPaid ? 'success' : 'warning'}
      size="sm"
      pulse={!isPaid}
      className={!isPaid ? 'font-semibold' : undefined}
    >
      {isPaid ? 'Paid' : 'Unpaid'}
    </StatusPill>
  );
}

/* ---------------------------------- Copy chip ---------------------------------- */

export function CopyChip({ value, display }: { value: string; display?: string }) {
  const [copied, setCopied] = useState(false);

  const onCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const el = document.createElement('textarea');
      el.value = value;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <button
      type="button"
      onClick={onCopy}
      title={`Copy ${value}`}
      className="group/chip inline-flex max-w-full items-center gap-1 rounded-md bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary transition-colors hover:bg-primary-500/10 hover:text-primary-700 dark:hover:text-primary-300"
    >
      <span className="truncate">{display ?? value}</span>
      {copied ? (
        <Check size={10} className="shrink-0 text-emerald-600" />
      ) : (
        <Copy size={10} className="shrink-0 opacity-0 transition-opacity group-hover/chip:opacity-60" />
      )}
    </button>
  );
}

/* ---------------------------------- Fulfillment progress track ---------------------------------- */

// Mỗi mốc một màu riêng để nhìn vị trí chấm là biết ngay giai đoạn
const STAGES: { label: string; dotClass: string }[] = [
  { label: 'Paid', dotClass: 'bg-primary-500' },
  { label: 'Processing', dotClass: 'bg-sky-500' },
  { label: 'Production', dotClass: 'bg-violet-500' },
  { label: 'Shipped', dotClass: 'bg-orange-500' },
  { label: 'Transit', dotClass: 'bg-blue-600' },
  { label: 'Delivered', dotClass: 'bg-emerald-500' },
];

const STAGE_BY_STATUS: Partial<Record<string, number>> = {
  [OrderStatus.Pending]: 1,
  [OrderStatus.OnHold]: 1,
  [OrderStatus.TrackingMissing]: 1,
  [OrderStatus.Processing]: 1,
  [OrderStatus.InProduction]: 2,
  [OrderStatus.Produced]: 2,
  [OrderStatus.Packaging]: 2,
  [OrderStatus.ShipOut]: 3,
  [OrderStatus.ShipmentReceived]: 3,
  [OrderStatus.Manifest]: 3,
  [OrderStatus.USArrival]: 3,
  [OrderStatus.CarrierReceived]: 3,
  [OrderStatus.PickupReady]: 3,
  [OrderStatus.PreTransit]: 3,
  [OrderStatus.InTransit]: 4,
  [OrderStatus.OutForDelivery]: 4,
  [OrderStatus.PartiallyDelivered]: 4,
  [OrderStatus.Delivered]: 5,
  [OrderStatus.Completed]: 5,
};

const TERMINAL_STATUSES = new Set<string>([
  OrderStatus.Canceled,
  OrderStatus.Refunded,
  OrderStatus.PartiallyRefunded,
  OrderStatus.Returned,
  OrderStatus.ArtworkError,
  OrderStatus.NoArtwork,
]);

export function orderProgress(status: string): { stage: number; done: boolean; terminal: boolean } {
  if (TERMINAL_STATUSES.has(status)) return { stage: 0, done: false, terminal: true };
  const stage = STAGE_BY_STATUS[status] ?? 1;
  const done = status === OrderStatus.Delivered || status === OrderStatus.Completed;
  return { stage, done, terminal: false };
}

export interface ProgressTrackProps {
  status: string;
  isPaid: boolean;
  trackingNumber?: string;
  carrierCode?: string;
  /** Render thay thế cho trạng thái terminal (Canceled/Refunded/...) */
  fallback?: React.ReactNode;
}

export function ProgressTrack({ status, isPaid, trackingNumber, carrierCode, fallback }: ProgressTrackProps) {
  const { stage, done, terminal } = orderProgress(status);
  if (terminal) return <>{fallback}</>;

  const label = status.replace(/([a-z])([A-Z])/g, '$1 $2');
  // Chưa thanh toán: cả track "đóng băng" — không dot nào reached, chấm pulse (amber)
  // nằm ở dot đầu (Paid) để báo "đang chờ thanh toán". Đã trả tiền: logic tiến trình bình thường.
  const reached = (i: number) => (isPaid ? (i === 0 ? true : done || i < stage) : false);
  const isCurrent = (i: number) => (isPaid ? !done && i === stage : i === 0);

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center" role="img" aria-label={`${label}${isPaid ? '' : ', unpaid'}`}>
        {STAGES.map(({ label: stageLabel, dotClass }, i) => {
          const active = reached(i) || isCurrent(i);
          const amberDot = !isPaid && isCurrent(i);
          return (
            <React.Fragment key={stageLabel}>
              {i > 0 && (
                <span className={cn('h-px w-3 shrink-0', active ? 'bg-primary-400/60' : 'bg-surface-border')} />
              )}
              <span title={stageLabel} className="relative flex h-2 w-2 shrink-0">
                {isCurrent(i) && (
                  <span
                    className={cn(
                      'absolute inset-0 rounded-full opacity-60 animate-ping',
                      amberDot ? 'bg-[#FF9F0A]' : dotClass,
                    )}
                  />
                )}
                <span
                  className={cn(
                    'relative h-2 w-2 rounded-full',
                    amberDot ? 'bg-[#FF9F0A]' : active ? dotClass : 'bg-surface-border',
                  )}
                />
              </span>
            </React.Fragment>
          );
        })}
      </div>
      <p className="flex items-center gap-1.5 truncate text-[11px] font-medium text-ink-secondary">
        {label}
        {!isPaid && (
          <span className="rounded-full bg-[#FF9F0A]/15 px-2 py-px text-[10px] font-semibold uppercase tracking-wide text-[#B25000] dark:text-[#FF9F0A]">
            Unpaid
          </span>
        )}
      </p>
      {trackingNumber && (
        <span className="flex items-center gap-1">
          <CarrierLogo carrierCode={carrierCode} />
          <CopyChip
            value={trackingNumber}
            display={trackingNumber.length >= 8 ? `…${trackingNumber.slice(-8)}` : trackingNumber}
          />
          <a
            href={`${CONFIG.CHECK_TRACKING_URL}${trackingNumber}`}
            target="_blank"
            rel="noreferrer"
            aria-label="Track shipment"
            className="text-ink-tertiary transition-colors hover:text-primary-600"
          >
            <ArrowUpRight size={12} />
          </a>
        </span>
      )}
    </div>
  );
}

/* ---------------------------------- Status line (R8d — chấm màu + chữ) ---------------------------------- */

// Màu chấm theo giai đoạn (bảng màu hệ thống kiểu Apple); terminal (Canceled/Refunded/...) = đỏ.
const STAGE_DOT = ['#8E8E93', '#32ADE6', '#5E5CE6', '#FF9F0A', '#0071E3', '#34C759'];

export interface StatusLineProps {
  status: string;
  isPaid: boolean;
  trackingNumber?: string;
  carrierCode?: string;
}

export function StatusLine({ status, isPaid, trackingNumber, carrierCode }: StatusLineProps) {
  const { t } = useTranslation();
  const { stage, terminal } = orderProgress(status);
  const label = t(`orderStatus.${status}`, { defaultValue: status.replace(/([a-z])([A-Z])/g, '$1 $2') });
  const dot = terminal ? '#FF3B30' : !isPaid ? '#FF9F0A' : STAGE_DOT[stage] ?? STAGE_DOT[1];

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="flex items-center gap-2 text-[14px] font-medium text-ink-primary">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: dot }} />
        <span className="truncate">{label}</span>
      </span>
      {!isPaid && !terminal && (
        <span className="pl-4 text-[12px] font-medium text-[#B25000] dark:text-[#FF9F0A]">{t('orders.unpaid')}</span>
      )}
      {trackingNumber && (
        <span className="flex items-center gap-1 pl-4">
          <CarrierLogo carrierCode={carrierCode} />
          <CopyChip
            value={trackingNumber}
            display={trackingNumber.length >= 8 ? `…${trackingNumber.slice(-8)}` : trackingNumber}
          />
          <a
            href={`${CONFIG.CHECK_TRACKING_URL}${trackingNumber}`}
            target="_blank"
            rel="noreferrer"
            aria-label="Track shipment"
            className="text-ink-tertiary transition-colors hover:text-primary-600"
          >
            <ArrowUpRight size={12} />
          </a>
        </span>
      )}
    </div>
  );
}

/* ---------------------------------- Activity (relative time) ---------------------------------- */

export function timeAgo(input: string | number | Date): string {
  const t = new Date(input).getTime();
  if (!Number.isFinite(t)) return '';
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return i18n.t('time.justNow');
  if (m < 60) return i18n.t('time.minutesAgo', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return i18n.t('time.hoursAgo', { n: h });
  const d = Math.floor(h / 24);
  if (d < 30) return i18n.t('time.daysAgo', { n: d });
  const mo = Math.floor(d / 30);
  if (mo < 12) return i18n.t('time.monthsAgo', { n: mo });
  return i18n.t('time.yearsAgo', { n: Math.floor(mo / 12) });
}

export interface ActivityCellProps {
  createdAt?: string;
  updatedAt?: string;
  byName?: string;
  byEmail?: string;
}

export function ActivityCell({ createdAt, updatedAt, byName, byEmail }: ActivityCellProps) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {createdAt && (
        <span className="text-[13px] tabular-nums text-ink-secondary" title={`Created ${formatDate(createdAt)}`}>
          {timeAgo(createdAt)}
        </span>
      )}
      {updatedAt && (
        <span
          className="flex items-center gap-1 text-[11px] tabular-nums text-ink-tertiary"
          title={`Updated ${formatDate(updatedAt)}`}
        >
          <RefreshCw size={10} className="shrink-0" />
          {timeAgo(updatedAt)}
        </span>
      )}
      {byName && <span className="truncate text-xs font-medium text-ink-primary">{byName}</span>}
      {byEmail && <span className="truncate text-[11px] text-ink-tertiary">{byEmail}</span>}
    </div>
  );
}

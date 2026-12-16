import { useTranslation } from 'react-i18next';
import { Button, Modal, Table, Tooltip, type ColumnType } from '@/components/compat';
import { Package, Layers, Hash, AlertTriangle, CheckCircle2, Send, TableProperties } from '@/components/icons';
import { ImagePeek } from '@/components/ui/ImagePeek';
import { toast } from 'sonner';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Dayjs } from 'dayjs';
import {
  ExcelImportOrderZod,
  type ProductVariant,
  type ProductModifiers,
  type PriceModifier,
  type ShippingModifier,
  type ImportOrderResult,
} from 'shared';
import CopyButton from '../../../components/common/CopyButton';
import { translateApiError } from '@/i18n/apiError';
import { handleAxiosError } from '../../../utils';
import { RepositoryRemote } from '../../../services';
import { PATHS } from '../../../constants/paths';

/** 1 ô giá trị: cắt ngắn 1 dòng (...) khi vượt maxWidth, hover hiện tooltip đầy đủ; highlight đỏ khi field lỗi. */
function ValueCell({
  value,
  err,
  mono,
  width,
}: {
  value: React.ReactNode;
  err?: string;
  mono?: boolean;
  width?: number;
}) {
  if (value === null || value === undefined || value === '') {
    return <span className="text-ink-tertiary">—</span>;
  }
  const text = String(value);
  return (
    <Tooltip title={err ? `${text} — ${err}` : text}>
      <span
        className={`inline-block max-w-full truncate align-middle ${mono ? 'font-mono ' : ''}${
          err ? 'rounded bg-red-50 px-1.5 font-medium text-red-600 ring-1 ring-red-200' : 'text-ink-primary'
        }`}
        style={width ? { maxWidth: width } : undefined}
      >
        {value}
      </span>
    </Tooltip>
  );
}

/** Ô URL: thumb + link cắt 1 dòng (...) + tooltip đầy đủ + copy; link đỏ khi lỗi. */
function UrlCell({ url, thumb, err, width }: { url?: string; thumb?: string; err?: string; width?: number }) {
  if (!url) return <span className="text-ink-tertiary">—</span>;
  return (
    <div className="flex items-center gap-2" style={width ? { maxWidth: width } : undefined}>
      {thumb ? <ImagePeek src={thumb} size={40} className="shrink-0 rounded" /> : null}
      <Tooltip title={err ? `${url} — ${err}` : url}>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className={`min-w-0 flex-1 truncate text-xs hover:underline ${err ? 'text-red-600' : 'text-primary-600'}`}
        >
          {url}
        </a>
      </Tooltip>
      <CopyButton content={url} size={13} />
    </div>
  );
}

export default function PreviewOrders({
  dataPreview,
  fileContent,
  variantsProductInfo,
  targetUserId,
  orderDate,
}: {
  dataPreview: any[];
  fileContent: string;
  stores: any[];
  variantsProductInfo: {
    nonExisting: ProductVariant[];
    existing: ProductVariant[];
  };
  // "Nhập hộ" (chỉ SuperAdmin, chọn ở index.tsx — giá/modifier preview trong bảng này đã resolve
  // theo targetUserId từ đó): forward nguyên 2 giá trị này lên khi submit import.
  targetUserId?: string;
  orderDate?: Dayjs | null;
}) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const existing = variantsProductInfo?.existing ?? [];

  const [importResult, setImportResult] = useState<ImportOrderResult[]>([]);
  const [isOpenResultImport, setIsOpenResultImport] = useState(false);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'all' | 'error'>('all');

  const resolveVariant = (record: any) =>
    existing.find((item: any) => item.code === String(record.image) || item.sku === String(record.image));

  /** Gom tất cả lỗi của 1 dòng (Zod + variant không tồn tại). */
  const getIssues = (record: any): string[] => {
    const issues: string[] = [];
    const parsed = ExcelImportOrderZod.safeParse(record);
    if (!parsed.success) issues.push(...parsed.error.issues.map((i) => translateApiError(i.message)));
    if (!resolveVariant(record)) issues.push(t('importOrder.preview.variantMissing'));
    return [...new Set(issues)];
  };

  /** Lỗi Zod của riêng 1 field (để highlight ô). */
  const fieldErr = (record: any, ...paths: string[]): string => {
    const parsed = ExcelImportOrderZod.safeParse(record);
    if (!parsed.success) {
      const issue = parsed.error.issues.find((is) => paths.some((p) => is.path.includes(p)));
      if (issue) return translateApiError(issue.message);
    }
    return '';
  };

  const safeUrl = (url?: string) => {
    if (!url) return '';
    try {
      return new URL(url).toString();
    } catch {
      return '';
    }
  };

  const artworkThumb = (url?: string) => {
    if (!url) return '';
    try {
      let imageId = new URL(url).pathname.split('/')[3];
      if (!imageId) imageId = new URL(url).searchParams.get('id') || '';
      return imageId ? `https://gimagecdn.iamzic.com/thumb/${imageId}` : '';
    } catch {
      return '';
    }
  };

  const orderCount = [...new Set(dataPreview.map((item) => item.externalId))].length;
  const itemCount = dataPreview.length;
  const quantityCount = dataPreview.reduce((acc: number, item: any) => acc + (parseInt(item.quantity) || 0), 0);
  const invalidCount = dataPreview.filter((item) => getIssues(item).length > 0).length;
  const isReady = invalidCount === 0 && itemCount > 0;

  const visibleRows = filter === 'error' ? dataPreview.filter((item) => getIssues(item).length > 0) : dataPreview;

  // Cột text gọn: cắt ngắn theo width (≤350), tooltip đầy đủ khi hover.
  const textCol = (
    title: string,
    field: string,
    width: number,
    opts?: { mono?: boolean; paths?: string[] },
  ): ColumnType<any> => ({
    title,
    dataIndex: field,
    width,
    render: (_: any, r: any) => (
      <ValueCell value={r[field]} err={fieldErr(r, ...(opts?.paths ?? [field]))} mono={opts?.mono} width={width - 24} />
    ),
  });

  const urlCol = (title: string, field: string, width: number, thumb?: (u?: string) => string): ColumnType<any> => ({
    title,
    dataIndex: field,
    width,
    render: (_: any, r: any) => (
      <UrlCell url={r[field]} thumb={thumb ? thumb(r[field]) : undefined} err={fieldErr(r, field)} width={width - 16} />
    ),
  });

  // Giá đầy đủ 1 dòng = (base + delta Print Side + delta Type Print + phí Ship By) × qty.
  // Modifier lấy từ product.modifiers (đã merge override theo user) trả kèm variant từ BE.
  type VariantWithMods = ProductVariant & { modifiers?: ProductModifiers };
  const round2 = (n: number) => Math.round(n * 100) / 100;
  // Match name modifier không phân biệt hoa/thường ('1 Side' paste vào vẫn ăn delta của '1 side')
  const sameModName = (a?: string, b?: string) =>
    (a ?? '').trim().replace(/\s+/g, ' ').toLowerCase() === (b ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  const priceInfo = (r: any) => {
    const variant = resolveVariant(r) as VariantWithMods | undefined;
    const base = Number(variant?.price) || 0;
    const qty = parseInt(r.quantity) || 0;
    const mods = variant?.modifiers;
    const printSideDelta = mods?.printSide?.find((m: PriceModifier) => sameModName(m.name, r.printSide))?.priceDelta ?? 0;
    const printTypeDelta = mods?.printType?.find((m: PriceModifier) => sameModName(m.name, r.printType))?.priceDelta ?? 0;
    const shipFee =
      mods?.shippingMethod?.find((m: ShippingModifier) => sameModName(m.name, r.shippingMethod))?.shippingFee ?? 0;
    const unit = round2(base + printSideDelta + printTypeDelta + shipFee);
    return { variant, base: round2(base), qty, printSideDelta, printTypeDelta, shipFee, unit, total: round2(unit * qty) };
  };

  const DeltaTag = ({ v }: { v: number }) =>
    v ? (
      <span
        className={`ml-1 shrink-0 rounded px-1 py-0.5 text-[10.5px] font-semibold ${
          v > 0 ? 'bg-primary-50 text-primary-600' : 'bg-emerald-50 text-emerald-600'
        }`}
      >
        {v > 0 ? '+' : ''}${round2(v)}
      </span>
    ) : null;

  // Cột modifier: nhãn (cắt gọn) + chip cộng giá.
  const modCol = (
    title: string,
    field: string,
    width: number,
    getDelta: (r: any) => number,
  ): ColumnType<any> => ({
    title,
    dataIndex: field,
    width,
    render: (_: any, r: any) => (
      <div className="flex items-center" style={{ maxWidth: width - 16 }}>
        <ValueCell value={r[field]} err={fieldErr(r, field)} width={width - 68} />
        <DeltaTag v={getDelta(r)} />
      </div>
    ),
  });

  const columns: ColumnType<any>[] = [
    {
      title: 'Order Number',
      dataIndex: 'externalId',
      width: 280,
      fixed: 'left',
      render: (_: any, record: any) => {
        const issues = getIssues(record);
        const hasError = issues.length > 0;
        return (
          <div className="max-w-[256px]">
            <div className="flex items-center gap-1.5">
              <span className={`h-2 w-2 shrink-0 rounded-full ${hasError ? 'bg-red-500' : 'bg-emerald-500'}`} />
              <span className="shrink-0 font-mono text-[11px] text-ink-tertiary">{record.id}</span>
              <CopyButton content={record.externalId || ''} size={13} />
              <ValueCell value={record.externalId} err={fieldErr(record, 'externalId')} mono width={180} />
            </div>
            {hasError && (
              <div className="mt-1.5 space-y-0.5">
                {issues.map((message, i) => (
                  <div key={i} className="flex items-start gap-1 text-[11px] leading-tight text-red-600">
                    <AlertTriangle size={11} className="mt-0.5 shrink-0" />
                    <span>{message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Product SKU',
      dataIndex: 'sku',
      width: 240,
      render: (_: any, r: any) => {
        const { variant, base } = priceInfo(r);
        const err = fieldErr(r, 'sku', 'variantId') || (!variant ? t('importOrder.preview.variantMissing') : '');
        const opts: string[] = variant?.options ?? [];
        return (
          <div className="max-w-[216px]">
            <ValueCell value={r.sku || r.variantId} err={err} mono width={216} />
            {variant && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[15px] font-semibold leading-none tabular-nums text-ink-primary">${base}</span>
                {opts.map((o, i) => (
                  <span
                    key={i}
                    className="rounded-md bg-surface-subtle px-1.5 py-0.5 text-[11px] font-semibold text-ink-secondary"
                  >
                    {o}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      },
    },
    modCol('Print Sides', 'printSide', 160, (r) => priceInfo(r).printSideDelta),
    modCol('Print Method', 'printType', 230, (r) => priceInfo(r).printTypeDelta),
    modCol('Fulfillment', 'fulfillShipping', 180, () => 0),
    textCol('Qty', 'quantity', 80, { mono: true }),
    textCol('Recipient First Name', 'firstName', 170),
    textCol('Recipient Last Name', 'lastName', 170),
    textCol('Country Code', 'country', 120, { mono: true }),
    textCol('State', 'region', 110, { mono: true }),
    textCol('Street 1', 'addressLine1', 300),
    textCol('Street 2', 'addressLine2', 220),
    textCol('City', 'city', 160),
    textCol('Postal Code', 'zip', 110, { mono: true }),
    urlCol('Design Front', 'frontArtworkUrl', 260, artworkThumb),
    urlCol('Design Back', 'backArtworkUrl', 260, artworkThumb),
    urlCol('Design Left', 'leftArtworkUrl', 260, artworkThumb),
    urlCol('Design Right', 'rightArtworkUrl', 260, artworkThumb),
    urlCol('Mockup 1', 'mockupUrl1', 260, safeUrl),
    urlCol('Mockup 2', 'mockupUrl2', 260, safeUrl),
    urlCol('Label URL', 'shippingLabelUrl', 240),
    textCol('Tracking Code', 'trackingNumber', 180, { mono: true }),
    textCol('Notes', 'sellerNote', 220),
    {
      title: 'Total',
      dataIndex: '__total',
      width: 130,
      fixed: 'right',
      align: 'right',
      render: (_: any, r: any) => {
        const { variant, unit, qty, total } = priceInfo(r);
        if (!variant) return <span className="text-ink-tertiary">—</span>;
        return (
          <Tooltip title={`$${unit} × ${qty} (base + Print Side + Type Print + Ship By)`}>
            <span className="text-[15px] font-semibold tabular-nums text-ink-primary">${total}</span>
          </Tooltip>
        );
      },
    },
  ];

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.order.importOrders({
        fileContent,
        targetUserId,
        orderDate: orderDate ? orderDate.toDate() : undefined,
      });
      const results: ImportOrderResult[] = resp.data.data ?? [];
      const failed = results.filter((item) => !item.success).length;
      setImportResult(results);
      setIsOpenResultImport(true);
      if (failed) toast.error(t('importOrder.preview.toastFailed', { failed, total: results.length }));
      else toast.success(t('importOrder.toast.success'));
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const failedResults = importResult.filter((item) => !item.success);
  const successResults = importResult.filter((item) => item.success);

  return (
    <div>
      {/* Toolbar + readiness + action */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600 ring-1 ring-primary-100">
            <TableProperties size={20} />
          </span>
          <div>
            <h3 className="text-[19px] font-semibold tracking-[-0.01em] text-ink-primary">{t('importOrder.preview.title')}</h3>
            <p className="text-xs text-ink-secondary">{t('importOrder.preview.hint')}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${
              isReady ? 'bg-emerald-50 text-emerald-600 ring-emerald-100' : 'bg-red-50 text-red-600 ring-red-100'
            }`}
          >
            {isReady ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
            {isReady ? t('importOrder.preview.ready') : t('importOrder.preview.invalidRows', { n: invalidCount })}
          </span>
          <Button type="primary" disabled={!isReady} loading={loading} onClick={handleSubmit} icon={<Send size={16} />}>
            {t('importOrder.preview.importRows', { n: itemCount })}
          </Button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="flex items-center gap-3 rounded-[14px] bg-surface-subtle p-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-50 text-primary-600 ring-1 ring-primary-100">
            <Package size={18} />
          </span>
          <div>
            <p className="text-[12px] text-ink-tertiary">{t('importOrder.preview.orders')}</p>
            <p className="text-[22px] font-bold leading-none tracking-[-0.01em] tabular-nums text-ink-primary">{orderCount}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-[14px] bg-surface-subtle p-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-500/15 dark:text-primary-400">
            <Layers size={18} />
          </span>
          <div>
            <p className="text-[12px] text-ink-tertiary">{t('importOrder.preview.items')}</p>
            <p className="text-[22px] font-bold leading-none tracking-[-0.01em] tabular-nums text-ink-primary">{itemCount}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-[14px] bg-surface-subtle p-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-raised text-ink-secondary">
            <Hash size={18} />
          </span>
          <div>
            <p className="text-[12px] text-ink-tertiary">{t('importOrder.preview.quantity')}</p>
            <p className="text-[22px] font-bold leading-none tracking-[-0.01em] tabular-nums text-ink-primary">{quantityCount}</p>
          </div>
        </div>
        <div
          className={`flex items-center gap-3 rounded-xl p-3 ring-1 ${
            invalidCount > 0 ? 'bg-red-50 ring-red-100' : 'bg-emerald-50 ring-emerald-100'
          }`}
        >
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-lg bg-white ring-1 ${
              invalidCount > 0 ? 'text-red-600 ring-red-100' : 'text-emerald-600 ring-emerald-100'
            }`}
          >
            {invalidCount > 0 ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          </span>
          <div>
            <p className={`text-[12px] ${invalidCount > 0 ? 'text-red-500/80' : 'text-emerald-600/80'}`}>
              {t('importOrder.preview.invalid')}
            </p>
            <p className={`text-[22px] font-bold leading-none tracking-[-0.01em] tabular-nums ${invalidCount > 0 ? 'text-[#D70015] dark:text-[#FF6961]' : 'text-[#248A3D] dark:text-[#30D158]'}`}>
              {invalidCount}
            </p>
          </div>
        </div>
      </div>

      {/* Filter */}
      <div className="mt-5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-colors ${
            filter === 'all'
              ? 'bg-ink-primary text-surface-raised ring-ink-primary'
              : 'bg-surface-raised text-ink-secondary ring-surface-border hover:text-ink-primary'
          }`}
        >
          {t('importOrder.preview.all', { n: itemCount })}
        </button>
        <button
          type="button"
          onClick={() => setFilter('error')}
          disabled={invalidCount === 0}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            filter === 'error'
              ? 'bg-red-500 text-white ring-red-500'
              : 'bg-surface-raised text-ink-secondary ring-surface-border hover:text-red-600'
          }`}
        >
          {t('importOrder.preview.errorsOnly', { n: invalidCount })}
        </button>
      </div>

      {/* Table */}
      <div className="mt-3 overflow-hidden rounded-[14px] border border-black/[0.06] dark:border-white/[0.08]">
        <Table
          scroll={{ x: 4700, y: 640 }}
          rowKey="id"
          dataSource={visibleRows}
          columns={columns}
          pagination={false}
          rowClassName={(record: any) => (getIssues(record).length > 0 ? 'bg-red-50/40' : '')}
        />
      </div>

      <Modal
        title={t('importOrder.preview.results')}
        open={isOpenResultImport}
        onOk={() => {
          setIsOpenResultImport(false);
          setImportResult([]);
          navigate(PATHS.ALL_ORDER);
        }}
        onCancel={() => {
          setIsOpenResultImport(false);
          setImportResult([]);
          navigate(PATHS.ALL_ORDER);
        }}
        width={800}
      >
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-600 ring-1 ring-red-100">
            <AlertTriangle size={14} />
            {t('importOrder.preview.resultFailed', { n: failedResults.length })}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-600 ring-1 ring-emerald-100">
            <CheckCircle2 size={14} />
            {t('importOrder.preview.resultSuccess', { n: successResults.length })}
          </span>
        </div>
        <div className="mt-3 max-h-[60vh] space-y-2 overflow-y-auto">
          {failedResults.map((item) => (
            <div
              key={item.externalId}
              className="rounded-xl bg-red-50 p-3 ring-1 ring-red-100 dark:bg-red-500/10 dark:ring-red-500/20"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-red-700 dark:text-red-400">
                <AlertTriangle size={16} />
                <CopyButton content={item.externalId} size={14} />
                <span>{item.externalId}</span>
                {item.orderCode && <span className="font-normal text-red-600/80">→ {item.orderCode}</span>}
              </div>
              <ul className="mt-1 list-disc space-y-0.5 pl-9 text-[13px] text-red-700 dark:text-red-300">
                {item.errors.map((message) => (
                  <li key={message}>{translateApiError(message)}</li>
                ))}
              </ul>
            </div>
          ))}
          {successResults.map((item) => (
            <div
              key={item.externalId}
              className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20"
            >
              <CheckCircle2 size={16} />
              <CopyButton content={item.externalId} size={14} />
              <span>{item.externalId}</span>
              <span className="font-normal">→ {item.orderCode}</span>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}

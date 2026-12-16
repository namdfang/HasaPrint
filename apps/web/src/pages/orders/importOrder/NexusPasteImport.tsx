import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import type { NexusImportIssue, NexusImportRow } from 'shared';

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Factory,
  Info,
  ListOrdered,
  XCircle,
} from '@/components/icons';
import { Button, Modal } from '@/components/compat';

import { PATHS } from '@/constants/paths';

import { RepositoryRemote } from '@/services';

import { handleAxiosError } from '@/utils';

interface NexusPasteImportProps {
  open: boolean;
  onClose: () => void;
}

// Cột 11–18 tuỳ chọn (địa chỉ thật); thiếu thì server dùng địa chỉ giữ chỗ.
const COLUMN_KEYS = [
  'orderId',
  'code',
  'quantity',
  'size',
  'color',
  'front',
  'backOrSku',
  'mockup',
  'tracking',
  'label',
  'firstName',
  'lastName',
  'address1',
  'address2',
  'city',
  'state',
  'zip',
  'phone',
] as const;
const REQUIRED_COLUMNS = 10;

type Step = 'input' | 'preview' | 'result';

// Import đơn dán từ bảng tính bằng mã phôi Nexus (chỉ SuperAdmin) — đơn vào tài khoản đang đăng nhập,
// chưa đẩy Nexus (đẩy bằng menu Nexus ở bảng Orders).
export default function NexusPasteImport({ open, onClose }: NexusPasteImportProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [rows, setRows] = useState<NexusImportRow[]>([]);
  const [step, setStep] = useState<Step>('input');
  const [loading, setLoading] = useState(false);
  const [imported, setImported] = useState(0);

  const rowCount = text.split(/\r?\n/).filter((line) => line.trim()).length;

  const readyOrderCount = useMemo(() => {
    const failed = new Set(rows.filter((row) => row.errors.length).map((row) => row.externalId));

    return new Set(rows.filter((row) => !failed.has(row.externalId)).map((row) => row.externalId)).size;
  }, [rows]);
  const errorRowCount = rows.filter((row) => row.errors.length).length;
  const warningRowCount = rows.filter((row) => !row.errors.length && row.warnings.length).length;

  const reset = () => {
    setText('');
    setRows([]);
    setStep('input');
    setImported(0);
  };

  const handleClose = () => {
    if (loading) return;
    reset();
    onClose();
  };

  const handleCheck = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.nexus.checkNexusImport(text);
      setRows(resp?.data?.data?.rows ?? []);
      setStep('preview');
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.nexus.importNexusOrders(text);
      const data = resp?.data?.data;
      setRows(data?.rows ?? []);
      setImported(data?.imported ?? 0);
      setStep('result');
      if (data?.imported) toast.success(t('importOrder.nexus.toast.imported', { count: data.imported }));
      else toast.error(t('importOrder.nexus.toast.none'));
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  };

  const issueText = (issue: NexusImportIssue) => t(`importOrder.nexus.issue.${issue.code}`, { ...issue.params });

  const renderStatus = (row: NexusImportRow) => {
    if (step === 'result' && row.imported) {
      return (
        <span className="inline-flex items-center gap-1 text-[#248A3D] dark:text-[#30D158]">
          <CheckCircle2 size={14} /> {row.orderCode}
        </span>
      );
    }
    const errors = [...row.errors.map(issueText), ...(row.result ? [row.result] : [])];

    return (
      <div className="space-y-0.5">
        {errors.map((message) => (
          <div key={message} className="flex items-start gap-1 text-[#D70015] dark:text-[#FF453A]">
            <XCircle size={13} className="mt-0.5 shrink-0" /> <span>{message}</span>
          </div>
        ))}
        {row.warnings.map((issue) => (
          <div key={issue.code} className="flex items-start gap-1 text-[#B25000] dark:text-[#FF9F0A]">
            <AlertTriangle size={13} className="mt-0.5 shrink-0" /> <span>{issueText(issue)}</span>
          </div>
        ))}
        {!errors.length && !row.warnings.length && (
          <span className="inline-flex items-center gap-1 text-[#248A3D] dark:text-[#30D158]">
            <CheckCircle2 size={14} /> {t('importOrder.nexus.ok')}
          </span>
        )}
      </div>
    );
  };

  const footer = (
    <div className="flex w-full items-center justify-between gap-3">
      <span className="text-xs text-ink-tertiary">
        {step === 'input' && t('importOrder.nexus.detected', { n: rowCount })}
        {step === 'preview' &&
          t('importOrder.nexus.summary', { ready: readyOrderCount, errors: errorRowCount, warnings: warningRowCount })}
        {step === 'result' && t('importOrder.nexus.resultSummary', { count: imported })}
      </span>
      <div className="flex items-center gap-2">
        {step === 'input' && (
          <>
            <Button onClick={handleClose}>{t('common.cancel')}</Button>
            <Button
              type="primary"
              icon={<ArrowRight size={16} />}
              disabled={!rowCount}
              loading={loading}
              onClick={handleCheck}
            >
              {t('importOrder.nexus.check')}
            </Button>
          </>
        )}
        {step === 'preview' && (
          <>
            <Button icon={<ArrowLeft size={16} />} disabled={loading} onClick={() => setStep('input')}>
              {t('importOrder.nexus.back')}
            </Button>
            <Button type="primary" disabled={!readyOrderCount} loading={loading} onClick={handleImport}>
              {t('importOrder.nexus.importN', { count: readyOrderCount })}
            </Button>
          </>
        )}
        {step === 'result' && (
          <>
            <Button onClick={reset}>{t('importOrder.nexus.again')}</Button>
            <Link to={PATHS.ALL_ORDER}>
              <Button type="primary">{t('importOrder.nexus.viewOrders')}</Button>
            </Link>
          </>
        )}
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onCancel={handleClose}
      width={step === 'input' ? 880 : 1100}
      destroyOnClose
      maskClosable={!loading}
      title={
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-primary-600 dark:bg-primary-500/15 dark:text-primary-400">
            <Factory size={20} />
          </span>
          <div className="leading-tight">
            <p className="text-[21px] font-semibold tracking-[-0.01em] text-ink-primary">
              {t('importOrder.nexus.title')}
            </p>
            <p className="text-xs font-normal text-ink-tertiary">{t('importOrder.nexus.sub')}</p>
          </div>
        </div>
      }
      footer={footer}
    >
      {step === 'input' ? (
        <div className="grid gap-4 md:grid-cols-[1fr_232px]">
          <div className="overflow-hidden rounded-xl bg-[#1D1D1F]">
            <div className="flex items-center justify-between border-b border-white/10 bg-black/25 px-3.5 py-2">
              <span className="font-mono text-micro text-white/45">nexus-orders.tsv</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-micro text-white/70">
                {t('importOrder.modal.rows', { n: rowCount })}
              </span>
            </div>
            <textarea
              spellCheck={false}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={`577756537204544189\tWDT85W\t1\t40*30 IN\tAll Color\thttps://drive…\t8QKNMD-JEHKW7\thttps://…mockup\t9200…\thttps://…label.pdf`}
              className="block h-[340px] w-full resize-none bg-transparent px-3.5 py-3 font-mono text-[12.5px] leading-relaxed text-white/90 outline-none placeholder:text-white/25"
            />
          </div>
          <aside className="flex flex-col rounded-xl bg-surface-subtle p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
              <ListOrdered size={14} className="text-primary-600 dark:text-primary-400" />{' '}
              {t('importOrder.modal.columnOrder')}
            </div>
            <ol className="min-h-0 flex-1 space-y-0.5 overflow-auto pr-1">
              {COLUMN_KEYS.map((key, index) => (
                <li key={key} className="flex items-center gap-2 text-[11px]">
                  <span className="w-4 shrink-0 text-right font-mono text-ink-tertiary">{index + 1}</span>
                  <span
                    className={index < REQUIRED_COLUMNS ? 'truncate text-ink-secondary' : 'truncate text-ink-tertiary'}
                  >
                    {t(`importOrder.nexus.col.${key}`)}
                    {index >= REQUIRED_COLUMNS && ` (${t('importOrder.nexus.optional')})`}
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-2 flex items-start gap-1.5 border-t border-surface-border pt-2 text-micro text-ink-tertiary">
              <Info size={12} className="mt-0.5 shrink-0 text-primary-500" />
              <span>{t('importOrder.nexus.tip')}</span>
            </div>
          </aside>
        </div>
      ) : (
        <div className="max-h-[60vh] overflow-auto rounded-xl border border-surface-border">
          <table className="w-full text-left text-[12px]">
            <thead className="sticky top-0 bg-surface-subtle text-[11px] uppercase tracking-wide text-ink-tertiary">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">{t('importOrder.nexus.th.order')}</th>
                <th className="px-3 py-2">{t('importOrder.nexus.th.product')}</th>
                <th className="px-3 py-2">{t('importOrder.nexus.th.sku')}</th>
                <th className="px-3 py-2">{t('importOrder.nexus.th.qty')}</th>
                <th className="px-3 py-2">{t('importOrder.nexus.th.shipTo')}</th>
                <th className="px-3 py-2">{t('importOrder.nexus.th.status')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.line} className="border-t border-surface-border align-top">
                  <td className="px-3 py-2 font-mono text-ink-tertiary">{row.line}</td>
                  <td className="px-3 py-2">
                    <div className="font-mono text-ink-primary">{row.externalId}</div>
                    <div className="font-mono text-[11px] text-ink-tertiary">{row.trackingNumber}</div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-medium text-ink-primary">
                      {row.nexusCode}
                      {row.basicProductId ? <span className="text-ink-tertiary"> · #{row.basicProductId}</span> : null}
                    </div>
                    {row.productName && <div className="text-ink-secondary">{row.productName}</div>}
                    <div className="text-[11px] text-ink-tertiary">
                      {[row.nexusColor || row.color, row.nexusSize || row.size, row.itemCode].filter(Boolean).join(' · ')}
                    </div>
                    {row.designPixels && (
                      <div className="text-[11px] text-ink-tertiary">
                        {t('importOrder.nexus.designPixels', { size: row.designPixels })}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-ink-secondary">{row.sku ?? '—'}</td>
                  <td className="px-3 py-2 text-ink-primary">{row.quantity}</td>
                  <td className="px-3 py-2 text-[11px] text-ink-secondary">
                    {row.addressPlaceholder ? (
                      <span className="text-ink-tertiary">{t('importOrder.nexus.placeholderAddress')}</span>
                    ) : (
                      <>
                        <div className="text-ink-primary">
                          {[row.address.firstName, row.address.lastName].filter(Boolean).join(' ')}
                        </div>
                        <div>
                          {row.address.city}, {row.address.region} {row.address.zip}
                        </div>
                      </>
                    )}
                  </td>
                  <td className="max-w-[300px] px-3 py-2">{renderStatus(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

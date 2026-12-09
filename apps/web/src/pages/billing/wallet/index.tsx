// Trang Top-up (R19 — upgrate/hasaprint-redesign-plan.md): hướng dẫn nạp 3 bước + tài khoản nhận tiền, thanh lọc
// (tìm kiếm, trạng thái, khoảng ngày), số dư, bảng yêu cầu có ảnh chứng từ. Admin/Accountant/Manager dùng bảng
// TopUpList cũ (duyệt/từ chối).
import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import { ChevronDown, ChevronLeft, ChevronRight, Eye, Info, Plus, RefreshCw, Search, Wallet } from '@/components/icons';
import type { TablePaginationConfig } from '@/components/compat';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import {
  RoleType,
  toQueryString,
  TransactionMethod,
  TransactionStatus,
  TransactionType,
  type Transaction,
} from 'shared';
import { PATHS } from '@/constants/paths';

import TopUpList from './TopUpList';
import { PaymentAccountCard, TOPUP_ACCOUNTS } from './NewTopup';
import { useDebounce } from '../../../hooks/useDebounce';
import { useAuthStore } from '../../../store/authStore';
import { RepositoryRemote } from '../../../services';
import { cn, handleAxiosError } from '../../../utils';

export interface ExportItemProps {
  code: string;
  sellerNote: string;
  systemNote: string;
  externalId: string;
  amount: string;
  balanceBefore: string;
  balanceAfter: string;
  imageId: string;
  referenceIds: string;
  storeCode: string;
  status: string;
  method: string;
  type: string;
  topupType: string;
  currency: string;
  userId: string;
  processById: string;
}

type TopupRow = Transaction & { image?: { url?: string; previewUrl?: string; thumbUrl?: string } };

const STAFF: string[] = [RoleType.Admin, RoleType.SuperAdmin, RoleType.Accountant, RoleType.Manager];

const STATUS_UI: Record<string, { label: string; cls: string }> = {
  [TransactionStatus.Pending]: { label: 'pending', cls: 'bg-[#FF9F0A]/[0.12] text-[#B25000]' },
  [TransactionStatus.Processing]: { label: 'processing', cls: 'bg-primary-50 text-primary-700' },
  [TransactionStatus.Completed]: { label: 'approved', cls: 'bg-[#34C759]/[0.12] text-[#248A3D]' },
  [TransactionStatus.Rejected]: { label: 'rejected', cls: 'bg-[#FF3B30]/10 text-[#D70015]' },
  [TransactionStatus.Failed]: { label: 'failed', cls: 'bg-[#FF3B30]/10 text-[#D70015]' },
};

const RANGES = [
  { value: '7', label: 'd7' },
  { value: '30', label: 'd30' },
  { value: '90', label: 'd90' },
  { value: 'all', label: 'all' },
];

const STEPS = ['step1', 'step2', 'step3'];

const money = (n: number) =>
  `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const card = 'rounded-[20px] border border-black/[0.06] bg-surface-raised shadow-card';
const control =
  'h-10 rounded-full border border-black/[0.08] bg-surface-raised px-4 text-[13.5px] text-ink-primary outline-none transition-colors focus:border-primary-400';

function SelectBox({
  value,
  onChange,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <span className="relative inline-flex">
      <select value={value} onChange={(e) => onChange(e.target.value)} className={cn(control, 'cursor-pointer pr-9')}>
        {children}
      </select>
      <ChevronDown
        size={14}
        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-tertiary"
      />
    </span>
  );
}

function readGuideOpen() {
  try {
    return localStorage.getItem('hs-topup-guide') !== 'closed';
  } catch {
    return true;
  }
}

export default function Topups() {
  const { t } = useTranslation();
  const { profile } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [rows, setRows] = useState<TopupRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [guideOpen, setGuideOpen] = useState(readGuideOpen);
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [exportTopups, setExportTopups] = useState<ExportItemProps[]>([]);

  const isStaff = STAFF.includes(profile?.role?.name ?? '');
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '10', 10);
  const search = searchParams.get('search') || '';
  const status = searchParams.get('status') || '';
  const range = searchParams.get('range') || '30';
  const debouncedSearch = useDebounce(search, 400);

  const setParam = (key: string, value: string) => {
    const next = Object.fromEntries(searchParams);
    if (value) next[key] = value;
    else delete next[key];
    if (key !== 'page') delete next.page;
    setSearchParams(next);
  };

  const fetchRows = async () => {
    setLoading(true);
    try {
      const query = toQueryString({
        page: String(page),
        limit: String(limit),
        search: debouncedSearch.trim(),
        status,
        method: TransactionMethod.Wallet,
        types: [TransactionType.Topup, TransactionType.CreditTopup],
        from:
          range === 'all'
            ? ''
            : dayjs()
                .subtract(Number(range) - 1, 'day')
                .format('YYYY-MM-DD'),
        to: range === 'all' ? '' : dayjs().format('YYYY-MM-DD'),
      });
      const resp = await RepositoryRemote.transactions.getAllTransactions(query);
      setRows(resp?.data?.data ?? []);
      setTotal(resp?.data?.total ?? 0);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, debouncedSearch, status, range]);

  const toggleGuide = () => {
    setGuideOpen((o) => {
      try {
        localStorage.setItem('hs-topup-guide', o ? 'closed' : 'open');
      } catch {
        // bỏ qua khi storage bị chặn
      }
      return !o;
    });
  };

  const handleProcess = async (data: any) => {
    try {
      await RepositoryRemote.transactions.processTopupRequest(data);
      toast.success(t('billing.topup.approved'));
      fetchRows();
    } catch (error) {
      handleAxiosError(error);
    }
  };
  const handleReject = async (data: any) => {
    try {
      await RepositoryRemote.transactions.rejectTopupRequest(data);
      toast.success(t('billing.topup.rejected'));
      fetchRows();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const balance = profile?.balance ?? 0;
  const pages = Math.max(1, Math.ceil(total / limit));
  const pageSum = rows.reduce((a, r) => a + Number(r.amount || 0), 0);

  return (
    <div className="mx-auto w-full max-w-7xl pb-12">
      {/* ---------- Header ---------- */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[32px] font-bold leading-[1.1] tracking-[-0.025em] text-ink-primary sm:text-[40px]">
            {t('billing.topup.title')}
          </h1>
          <p className="mt-2 text-[17px] text-ink-secondary">{t('billing.topup.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={fetchRows}
          disabled={loading}
          className="flex h-9 w-fit cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.08] bg-surface-raised px-3.5 text-[13px] font-medium text-ink-primary transition-colors hover:border-primary-300 disabled:opacity-60"
        >
          <RefreshCw size={14} className={cn(loading && 'animate-spin')} /> {t('common.refresh')}
        </button>
      </div>

      <>
        {/* ---------- How to top up ---------- */}
        <section className={cn(card, 'mt-6 overflow-hidden')}>
          <button
            type="button"
            onClick={toggleGuide}
            className="flex w-full cursor-pointer items-center gap-2.5 bg-gradient-to-r from-[#0071E3] to-[#2997FF] px-6 py-3.5 text-left text-white"
          >
            <Info size={17} />
            <span className="flex-1 text-[15px] font-semibold">{t('billing.topup.howTo')}</span>
            <ChevronDown size={17} className={cn('transition-transform duration-300', guideOpen && 'rotate-180')} />
          </button>
          {guideOpen && (
            <div className="p-6">
              <ol className="grid gap-5 md:grid-cols-3">
                {STEPS.map((s, i) => (
                  <li key={s} className="flex gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-600 text-[14px] font-bold text-white shadow-[0_4px_12px_-4px_rgba(0,113,227,0.7)]">
                      {i + 1}
                    </span>
                    <div>
                      <p className="text-[14.5px] font-semibold text-ink-primary">{t(`billing.topup.${s}.title`)}</p>
                      <p className="mt-0.5 text-[13px] leading-snug text-ink-secondary">{t(`billing.topup.${s}.text`)}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-5 grid gap-3 border-t border-black/[0.06] pt-5 md:grid-cols-2">
                {TOPUP_ACCOUNTS.map((a) => (
                  <PaymentAccountCard key={a.type} name={a.name} account={a.account} logo={a.logo} />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ---------- Toolbar ---------- */}
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative w-full lg:w-[300px]">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-tertiary"
            />
            <input
              value={search}
              onChange={(e) => setParam('search', e.target.value)}
              placeholder={t('billing.topup.searchPh')}
              className={cn(control, 'w-full pl-9')}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SelectBox value={status} onChange={(v) => setParam('status', v)}>
              <option value="">{t('billing.topup.allStatuses')}</option>
              <option value={TransactionStatus.Pending}>{t('billing.status.pending')}</option>
              <option value={TransactionStatus.Completed}>{t('billing.status.approved')}</option>
              <option value={TransactionStatus.Rejected}>{t('billing.status.rejected')}</option>
            </SelectBox>
            <SelectBox value={range} onChange={(v) => setParam('range', v)}>
              {RANGES.map((r) => (
                <option key={r.value} value={r.value}>
                  {t(`billing.range.${r.label}`)}
                </option>
              ))}
            </SelectBox>
            <span className="text-[12.5px] text-ink-tertiary">
              {t('billing.topup.requests', { count: total })}
              {total > 0 && total <= limit ? ` · ${money(pageSum)}` : ''}
            </span>
          </div>
          <Link
            to={PATHS.TOPUP_NEW}
            className="flex h-10 items-center justify-center gap-1.5 rounded-full bg-primary-600 px-5 text-[14px] font-semibold text-white shadow-[0_6px_20px_-6px_rgba(0,113,227,0.6)] transition-all hover:bg-primary-500 lg:ml-auto"
          >
            <Plus size={16} weight="bold" /> {t('billing.topup.newTopup')}
          </Link>
        </div>

        {/* ---------- Balance strip ---------- */}
        <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-2 rounded-2xl bg-gradient-to-r from-primary-50 to-[#EEF6FF] px-5 py-3.5 ring-1 ring-primary-100">
          <span className="flex items-center gap-2 text-[14px] text-ink-secondary">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#5AB0FF] to-[#0060D0] text-white">
              <Wallet size={15} />
            </span>
            {t('billing.topup.currentBalance')}
            <span
              className={cn('text-[17px] font-bold tabular-nums', balance < 0 ? 'text-[#D70015]' : 'text-ink-primary')}
            >
              {money(balance)}
            </span>
          </span>
          {profile?.totalTopup !== undefined && (
            <span className="text-[13.5px] text-ink-secondary">
              {t('billing.topup.totalTopup')}{' '}
              <span className="font-semibold tabular-nums text-ink-primary">
                {money(Number(profile.totalTopup) || 0)}
              </span>
            </span>
          )}
        </div>

        {/* ---------- Table ---------- */}
        {isStaff ? (
          <div className={cn(card, 'mt-4 p-3 md:p-5')}>
            <TopUpList
              total={total}
              data={rows}
              loading={loading}
              tableChange={(p: TablePaginationConfig) => {
                setSearchParams({
                  ...Object.fromEntries(searchParams),
                  page: String(p.current ?? 1),
                  limit: String(p.pageSize ?? 10),
                });
              }}
              pageNumber={page}
              pageSize={limit}
              userRole={profile?.role?.name}
              processTopUp={handleProcess}
              rejectTopUp={handleReject}
              selectExportTopups={[exportTopups, setExportTopups]}
            />
          </div>
        ) : (
          <div className={cn(card, 'mt-4 overflow-hidden')}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-black/[0.06] bg-black/[0.015] text-[12px] font-medium text-ink-tertiary">
                    <th className="w-12 px-5 py-3 font-medium">#</th>
                    <th className="px-3 py-3 font-medium">{t('billing.topup.col.date')}</th>
                    <th className="px-3 py-3 font-medium">{t('billing.topup.col.txId')}</th>
                    <th className="px-3 py-3 font-medium">{t('billing.topup.col.method')}</th>
                    <th className="px-3 py-3 text-right font-medium">{t('billing.topup.col.amount')}</th>
                    <th className="px-3 py-3 font-medium">{t('billing.topup.col.status')}</th>
                    <th className="px-3 py-3 font-medium">{t('billing.topup.col.note')}</th>
                    <th className="px-5 py-3 font-medium">{t('billing.topup.col.proof')}</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && !rows.length
                    ? Array.from({ length: 4 }, (_, i) => (
                        <tr key={i} className="border-b border-black/[0.04]">
                          <td colSpan={8} className="px-5 py-3.5">
                            <div className="h-4 animate-pulse rounded bg-black/[0.05]" />
                          </td>
                        </tr>
                      ))
                    : rows.map((r, i) => {
                        const st = STATUS_UI[r.status] ?? {
                          label: r.status,
                          cls: 'bg-black/[0.05] text-ink-secondary',
                        };
                        const img = r.image?.url || r.image?.previewUrl;
                        const note = r.sellerNote || r.systemNote;
                        return (
                          <tr
                            key={r._id}
                            className="border-b border-black/[0.04] transition-colors last:border-0 hover:bg-primary-50/30"
                          >
                            <td className="px-5 py-3 tabular-nums text-ink-tertiary">{(page - 1) * limit + i + 1}</td>
                            <td className="whitespace-nowrap px-3 py-3 text-ink-secondary">
                              {dayjs(r.createdAt).format(t('fmt.dateTime'))}
                            </td>
                            <td className="px-3 py-3 font-mono text-[12.5px] text-ink-primary">
                              {r.externalId || r.code || '—'}
                            </td>
                            <td className="px-3 py-3 text-ink-secondary">
                              {r.type === TransactionType.CreditTopup ? t('billing.topup.credit') : r.topupType || '—'}
                            </td>
                            <td className="px-3 py-3 text-right font-semibold tabular-nums text-ink-primary">
                              {money(Number(r.amount || 0))}
                            </td>
                            <td className="px-3 py-3">
                              <span
                                className={cn(
                                  'inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-semibold',
                                  st.cls,
                                )}
                              >
                                {STATUS_UI[r.status] ? t(`billing.status.${st.label}`) : st.label}
                              </span>
                            </td>
                            <td className="max-w-[220px] truncate px-3 py-3 text-ink-secondary" title={note || ''}>
                              {note || '—'}
                            </td>
                            <td className="px-5 py-3">
                              {img ? (
                                <button
                                  type="button"
                                  onClick={() => setProofUrl(img)}
                                  className="flex cursor-pointer items-center gap-1.5 font-medium text-primary-600 hover:underline"
                                >
                                  <Eye size={14} /> {t('billing.topup.viewImage')}
                                </button>
                              ) : (
                                <span className="text-ink-tertiary">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                </tbody>
              </table>
            </div>

            {!loading && !rows.length && (
              <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-50 text-primary-600">
                  <Wallet size={22} />
                </span>
                <p className="text-[15px] font-semibold text-ink-primary">{t('billing.topup.empty')}</p>
                <p className="text-[13px] text-ink-secondary">{t('billing.topup.emptyHint')}</p>
                <Link
                  to={PATHS.TOPUP_NEW}
                  className="mt-1 flex h-9 items-center gap-1.5 rounded-full bg-primary-600 px-4 text-[13px] font-semibold text-white hover:bg-primary-500"
                >
                  <Plus size={14} weight="bold" /> {t('billing.topup.newTopup')}
                </Link>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] px-5 py-3 text-[12.5px] text-ink-secondary">
              <span className="flex items-center gap-2">
                {total ? t('common.rangeOf', { from: (page - 1) * limit + 1, to: Math.min(page * limit, total), total }) : t('billing.topup.zero')}
                <span className="relative inline-flex">
                  <select
                    value={limit}
                    onChange={(e) => setParam('limit', e.target.value)}
                    className="h-8 cursor-pointer rounded-lg border border-black/[0.08] bg-surface-raised pl-2.5 pr-7 text-[12.5px] outline-none"
                  >
                    {[10, 20, 50].map((n) => (
                      <option key={n} value={n}>
                        {t('common.perPage', { size: n })}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={12}
                    className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-ink-tertiary"
                  />
                </span>
              </span>
              <span className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setParam('page', String(page - 1))}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-black/[0.08] disabled:cursor-default disabled:opacity-40"
                  aria-label={t('common.prevPage')}
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="font-medium text-ink-primary">
                  {t('common.pageOf', { page, pages })}
                </span>
                <button
                  type="button"
                  disabled={page >= pages}
                  onClick={() => setParam('page', String(page + 1))}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-black/[0.08] disabled:cursor-default disabled:opacity-40"
                  aria-label={t('common.nextPage')}
                >
                  <ChevronRight size={14} />
                </button>
              </span>
            </div>
          </div>
        )}
      </>

      <Dialog open={!!proofUrl} onOpenChange={(o) => !o && setProofUrl(null)}>
        <DialogContent className="max-w-3xl p-3">
          <DialogTitle className="px-2 pt-1 text-[15px]">{t('billing.topup.proofTitle')}</DialogTitle>
          {proofUrl && (
            <img src={proofUrl} alt={t('billing.topup.proofTitle')} className="max-h-[75vh] w-full rounded-xl object-contain" />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

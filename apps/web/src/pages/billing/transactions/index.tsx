// Trang Transactions (R20 — upgrate/hasaprint-redesign-plan.md): lịch sử thay đổi số dư (nạp, cộng credit, trừ tiền
// đơn, hoàn tiền, rút) — chỉ giao dịch Completed. Tìm theo mã đơn / mã giao dịch, xuất Excel theo bộ lọc hiện tại.
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleArrowDown,
  CircleArrowUp,
  Download,
  History,
  Loader2,
  Search,
} from '@/components/icons';
import { RoleType, toQueryString, TransactionStatus, TransactionType, type Transaction } from 'shared';

import { useAuthStore } from '../../../store/authStore';
import { RepositoryRemote } from '../../../services';
import { cn, handleAxiosError } from '../../../utils';

type Row = Transaction & { orderIds?: string[]; user?: { fullName?: string; email?: string } };

const STAFF: string[] = [RoleType.Admin, RoleType.SuperAdmin, RoleType.Accountant, RoleType.Manager];
const BALANCE_TYPES = [
  TransactionType.Topup,
  TransactionType.DirectTopup,
  TransactionType.CreditTopup,
  TransactionType.Charge,
  TransactionType.Refund,
  TransactionType.PartiallyRefund,
  TransactionType.Withdraw,
];
const DEBIT_TYPES: string[] = [TransactionType.Charge, TransactionType.Withdraw];

const ACTIVITY: Record<string, { label: string; reason: string }> = {
  [TransactionType.Topup]: { label: 'Top-up', reason: 'Approved top-up request' },
  [TransactionType.DirectTopup]: { label: 'Top-up', reason: 'Direct top-up' },
  [TransactionType.CreditTopup]: { label: 'Credit added', reason: 'Balance credited by HasaPrint' },
  [TransactionType.Charge]: { label: 'Order charged', reason: 'Order payment' },
  [TransactionType.Refund]: { label: 'Order refunded', reason: 'Order refund' },
  [TransactionType.PartiallyRefund]: { label: 'Partial refund', reason: 'Partial order refund' },
  [TransactionType.Withdraw]: { label: 'Withdrawal', reason: 'Balance withdrawn' },
};

const money = (n: number) =>
  `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Số tiền có dấu: ưu tiên chênh lệch balanceAfter − balanceBefore, không có thì suy theo loại giao dịch. */
function signedAmount(r: Row) {
  const before = Number(r.balanceBefore);
  const after = Number(r.balanceAfter);
  if (Number.isFinite(before) && Number.isFinite(after) && after !== before) return after - before;
  const amt = Math.abs(Number(r.amount || 0));
  return DEBIT_TYPES.includes(r.type) ? -amt : amt;
}

const reference = (r: Row) => (r.orderIds?.length ? r.orderIds.join(', ') : r.externalId || r.code || '—');
const reason = (r: Row) => r.systemNote || r.sellerNote || ACTIVITY[r.type]?.reason || r.type;

export default function Transactions() {
  const { profile } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const isStaff = STAFF.includes(profile?.role?.name ?? '');
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const search = searchParams.get('search') || '';
  const [draft, setDraft] = useState(search);
  const balance = profile?.balance ?? 0;

  const setParams = (patch: Record<string, string>) => {
    const next = { ...Object.fromEntries(searchParams), ...patch };
    Object.keys(next).forEach((k) => !next[k] && delete next[k]);
    setSearchParams(next);
  };

  const buildQuery = (p: number, l: number) =>
    toQueryString({
      page: String(p),
      limit: String(l),
      search,
      status: TransactionStatus.Completed,
      types: BALANCE_TYPES,
    });

  const fetchRows = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.transactions.getAllTransactions(buildQuery(page, limit));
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
  }, [page, limit, search]);

  useEffect(() => setDraft(search), [search]);

  const submitSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    setParams({ search: draft.trim(), page: '' });
  };

  const exportExcel = async () => {
    setExporting(true);
    try {
      const resp = await RepositoryRemote.transactions.getAllTransactions(buildQuery(1, Math.max(total, 1)));
      const all: Row[] = resp?.data?.data ?? [];
      if (!all.length) {
        toast.info('Nothing to export.');
        return;
      }
      const sheet = XLSX.utils.json_to_sheet(
        all.map((r) => ({
          Date: dayjs(r.createdAt).format('YYYY-MM-DD HH:mm:ss'),
          Activity: ACTIVITY[r.type]?.label ?? r.type,
          Reference: reference(r),
          Reason: reason(r),
          Amount: Number(signedAmount(r).toFixed(2)),
          'Balance after': Number(Number(r.balanceAfter ?? 0).toFixed(2)),
          ...(isStaff ? { User: r.user?.email ?? '' } : {}),
        })),
      );
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, 'Transactions');
      XLSX.writeFile(book, `HasaPrint-transactions-${dayjs().format('YYYYMMDD-HHmm')}.xlsx`);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setExporting(false);
    }
  };

  const pages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="mx-auto w-full max-w-7xl pb-12">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5AB0FF] to-[#0060D0] text-white shadow-[0_6px_18px_-6px_rgba(0,113,227,0.6)]">
          <ArrowLeftRight size={20} weight="bold" />
        </span>
        <div>
          <h1 className="text-[32px] font-bold leading-[1.1] tracking-[-0.025em] text-ink-primary sm:text-[40px]">Transactions</h1>
        </div>
      </div>
      <p className="mt-2 text-[17px] text-ink-secondary">Balance credits, debits, refunds and order activity.</p>

      <section className="mt-8 overflow-hidden rounded-[20px] border border-black/[0.06] bg-surface-raised shadow-card">
        {/* ---------- Header ---------- */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.06] px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
              <History size={19} />
            </span>
            <div>
              <p className="text-[15px] font-semibold text-ink-primary">Balance activity</p>
              <p className="text-[12.5px] text-ink-tertiary">Every credit, debit and order adjustment on your account</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-tertiary">{profile?.fullName || 'Balance'}</p>
            <p className={cn('text-[22px] font-bold leading-tight tabular-nums', balance < 0 ? 'text-[#D70015]' : 'text-primary-600')}>
              {money(balance)}
            </p>
          </div>
        </div>

        {/* ---------- Toolbar ---------- */}
        <form onSubmit={submitSearch} className="flex flex-col gap-2 border-b border-black/[0.06] px-6 py-4 sm:flex-row">
          <div className="relative flex-1">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-tertiary" />
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Customer order ID or transaction ID"
              className="h-10 w-full rounded-full border border-black/[0.08] bg-surface-raised pl-9 pr-4 text-[13.5px] text-ink-primary outline-none transition-colors focus:border-primary-400"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-primary-600 px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-primary-500 sm:flex-none"
            >
              <Search size={15} /> Search
            </button>
            <button
              type="button"
              onClick={exportExcel}
              disabled={exporting || !total}
              className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-black/[0.1] bg-surface-raised px-4 text-[13.5px] font-medium text-ink-primary transition-colors hover:border-primary-300 disabled:cursor-default disabled:opacity-50 sm:flex-none"
            >
              {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Export Excel
            </button>
          </div>
        </form>

        {/* ---------- Table ---------- */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left text-[13.5px]">
            <thead>
              <tr className="bg-black/[0.015] text-[12px] text-ink-tertiary">
                <th className="px-6 py-3 font-medium">Date</th>
                <th className="px-3 py-3 font-medium">Activity</th>
                <th className="px-3 py-3 font-medium">Reference</th>
                <th className="px-3 py-3 font-medium">Reason</th>
                {isStaff && <th className="px-3 py-3 font-medium">User</th>}
                <th className="px-3 py-3 text-right font-medium">Amount</th>
                <th className="px-6 py-3 text-right font-medium">Balance after</th>
              </tr>
            </thead>
            <tbody>
              {loading && !rows.length
                ? Array.from({ length: 6 }, (_, i) => (
                    <tr key={i} className="border-t border-black/[0.04]">
                      <td colSpan={isStaff ? 7 : 6} className="px-6 py-3.5">
                        <div className="h-4 animate-pulse rounded bg-black/[0.05]" />
                      </td>
                    </tr>
                  ))
                : rows.map((r) => {
                    const amt = signedAmount(r);
                    const credit = amt >= 0;
                    return (
                      <tr key={r._id} className="border-t border-black/[0.04] transition-colors hover:bg-primary-50/30">
                        <td className="whitespace-nowrap px-6 py-3 text-[12.5px] text-ink-secondary">
                          {dayjs(r.createdAt).format('MM/DD/YYYY, h:mm:ss A')}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 font-semibold text-ink-primary">{ACTIVITY[r.type]?.label ?? r.type}</td>
                        <td className="max-w-[240px] truncate px-3 py-3 font-mono text-[12.5px] text-ink-primary" title={reference(r)}>
                          {reference(r)}
                        </td>
                        <td className="max-w-[260px] truncate px-3 py-3 text-ink-secondary" title={reason(r)}>
                          {reason(r)}
                        </td>
                        {isStaff && <td className="max-w-[180px] truncate px-3 py-3 text-ink-secondary">{r.user?.email ?? '—'}</td>}
                        <td className="whitespace-nowrap px-3 py-3 text-right">
                          <span className={cn('inline-flex items-center gap-1 font-semibold tabular-nums', credit ? 'text-[#248A3D]' : 'text-[#D70015]')}>
                            {credit ? <CircleArrowUp size={15} /> : <CircleArrowDown size={15} />}
                            {credit ? '+' : '-'}
                            {money(Math.abs(amt))}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-6 py-3 text-right font-semibold tabular-nums text-ink-primary">
                          {money(Number(r.balanceAfter ?? 0))}
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>

        {!loading && !rows.length && (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-50 text-primary-600">
              <History size={22} />
            </span>
            <p className="text-[15px] font-semibold text-ink-primary">{search ? 'No matching transactions' : 'No balance activity yet'}</p>
            <p className="text-[13px] text-ink-secondary">
              {search ? 'Try another order or transaction ID.' : 'Top-ups, order charges and refunds will appear here.'}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] px-6 py-3 text-[12.5px] text-ink-secondary">
          <span className="flex items-center gap-2">
            {total ? `${(page - 1) * limit + 1}–${Math.min(page * limit, total)} of ${total}` : '0 transactions'}
            <span className="relative inline-flex">
              <select
                value={limit}
                onChange={(e) => setParams({ limit: e.target.value, page: '' })}
                className="h-8 cursor-pointer rounded-lg border border-black/[0.08] bg-surface-raised pl-2.5 pr-7 text-[12.5px] outline-none"
              >
                {[20, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n} / page
                  </option>
                ))}
              </select>
              <ChevronDown size={12} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-ink-tertiary" />
            </span>
          </span>
          <span className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setParams({ page: String(page - 1) })}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-black/[0.08] disabled:cursor-default disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="font-medium text-ink-primary">
              Page {page} / {pages}
            </span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setParams({ page: String(page + 1) })}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-black/[0.08] disabled:cursor-default disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight size={14} />
            </button>
          </span>
        </div>
      </section>
    </div>
  );
}

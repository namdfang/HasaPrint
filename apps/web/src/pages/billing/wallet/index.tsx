import React, { useEffect, useState } from 'react';
import { Dropdown, Input } from '@/components/compat';
import { toast } from 'sonner';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileDown, Search, TrendingUp, WalletCards } from '@/components/icons';
import type { MenuProps, TablePaginationConfig } from '@/components/compat';

import * as XLSX from 'xlsx';

import {
  PAGE_SIZE_DEFAULT,
  toQueryString,
  TRANSACTION_EXPORT_HEADERS,
  TransactionMethod,
  TransactionType,
  type Transaction,
} from 'shared';
import { cn, handleAxiosError } from '../../../utils';

import TopUpList from './TopUpList';
import Payments from '../payments/Payments';
import { PeriodRangeBar } from '../../../components/home/PeriodRangeBar';
import { TopUpModal } from '../../../components/Orders/ordersTable/TopUpModal';
import { useDebounce } from '../../../hooks/useDebounce';
import { useAuthStore } from '../../../store/authStore';
import { RepositoryRemote } from '../../../services';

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


export default function Topups() {
  const navigate = useNavigate();
  const [transactionsTotal, setTransactionsTotal] = useState<number>(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isModalTopUp, setIsModalTopUp] = useState<boolean>(false);
  const [isModalTopUpStep, setIsModalTopUpStep] = useState<boolean>(false);
  const [reloadTopUpList, setReloadTopupList] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);

  const [searchParams, setSearchParams] = useSearchParams();

  const pageNumber = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;
  const trxId = searchParams.get('trxId') || '';
  const email = searchParams.get('email') || '';
  const topupType = searchParams.get('topupType') || '';
  const types = searchParams.get('types') || '';
  const method = searchParams.get('method') || TransactionMethod.Wallet;
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';

  const debounceTrxId = useDebounce(trxId, 500);
  const debounceEmail = useDebounce(email, 500);

  const { profile } = useAuthStore();

  const activeView: 'topup' | 'statements' =
    searchParams.get('view') === 'statements' ? 'statements' : 'topup';

  const handleSwitchView = (view: 'topup' | 'statements') => {
    // Reset shared filter/pagination params so the two panels don't leak into each other
    const next: Record<string, string> = {};
    if (view === 'statements') next.view = 'statements';
    setSearchParams(next);
  };

  const updateSearchParams = (key: string, value: string) => {
    if (!value) {
      searchParams.delete(key);
      setSearchParams({ ...Object.fromEntries(searchParams) });
    } else {
      setSearchParams({ ...Object.fromEntries(searchParams), [key]: value });
    }
  };

  const handleChangeTrxId = (event: React.ChangeEvent<HTMLInputElement>) => {
    updateSearchParams('trxId', event.target.value);
  };

  const getQuery = () => {
    const transactionType = types || [TransactionType.Topup, TransactionType.CreditTopup];
    const params = {
      page: pageNumber.toString(),
      limit: pageSize.toString(),
      externalId: trxId,
      email,
      topupType,
      types: transactionType,
      method,
      from,
      to,
    };
    const query = toQueryString({ ...params, types: transactionType });

    return query;
  };

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  const handleReloadTopupList = (isReload: boolean) => {
    setReloadTopupList(isReload);
  };

  const handleFetchGetAllTransactions = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.transactions.getAllTransactions(getQuery());
      setTransactionsTotal(resp?.data?.total);
      setTransactions(resp?.data?.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleProcessTopUp = async (dataSubmit: any) => {
    try {
      await RepositoryRemote.transactions.processTopupRequest(dataSubmit);
      toast.success('Process topup request success.');
      handleFetchGetAllTransactions();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleRejectTopUp = async (dataSubmit: any) => {
    try {
      await RepositoryRemote.transactions.rejectTopupRequest(dataSubmit);
      toast.success('Reject topup request success.');
      handleFetchGetAllTransactions();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    if (activeView !== 'topup') return;
    handleFetchGetAllTransactions();
    if (reloadTopUpList) handleFetchGetAllTransactions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView, pageNumber, pageSize, reloadTopUpList, debounceTrxId, debounceEmail, topupType, types, method, from, to]);

  const [exportTopups, setExportTopups] = useState<ExportItemProps[]>([]);
  const exportItems: MenuProps['items'] = [
    {
      key: '1',
      label: <p onClick={() => handleSelectExport()}>By Topup Selected</p>,
    },
    {
      key: '2',
      label: <p onClick={() => handleSendExportTopups()}>By Time Selected</p>,
    },
  ];

  function renameTopup(transaction: any) {
    const renamedTransaction = {};
    for (const key in transaction) {
      if (key in TRANSACTION_EXPORT_HEADERS) {
        // @ts-expect-error types
        renamedTransaction[TRANSACTION_EXPORT_HEADERS[key]] = transaction[key];
      }
    }

    return renamedTransaction;
  }

  const handleSelectExport = () => {
    const ws = XLSX.utils.json_to_sheet(exportTopups.map(renameTopup));

    XLSX.utils.sheet_add_json(ws, exportTopups, { origin: 'A2', skipHeader: true });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, `Topups-${Date.now()}.xlsx`);
  };

  const handleSendExportTopups = async () => {
    if (!from && !to) {
      toast.error('Please select time to export!');

      return;
    }

    const dataSubmit = {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    };

    try {
      await RepositoryRemote.exports.exportTopups(dataSubmit);
      toast.success('Send export topups successfully');
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handlePeriodChange = (nextFrom: string, nextTo: string) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      from: nextFrom,
      to: nextTo,
    });
  };

  return (
    <div className="pb-12">
      {/* ── Header + balance tile kiểu apple.com (R11) ─────── */}
      <h1 className="text-[32px] font-bold leading-[1.1] tracking-[-0.025em] text-ink-primary sm:text-[40px]">Wallet</h1>
      <p className="mt-2 text-[17px] text-ink-secondary">Top up your balance and review every transaction.</p>

      <section className="relative mt-8 overflow-hidden rounded-[22px] bg-surface-raised p-6 shadow-card md:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_100%_0%,rgba(41,151,255,0.16),transparent_55%)]" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[14px] font-medium text-ink-secondary">
              <WalletCards size={16} />
              {(profile?.balance ?? 0) < 0 ? 'Outstanding debt' : 'Available balance'}
            </p>
            {(profile?.balance ?? 0) < 0 ? (
              <p className="mt-2 text-[48px] font-bold leading-none tracking-[-0.03em] tabular-nums text-[#D70015] md:text-[56px] dark:text-[#FF6961]">
                -${Math.abs(profile?.balance ?? 0).toFixed(2)}
              </p>
            ) : (
              <p className="mt-2 text-[48px] font-bold leading-none tracking-[-0.03em] tabular-nums text-ink-primary md:text-[56px]">
                ${(profile?.balance ?? 0).toFixed(2)}
              </p>
            )}
            <p className="mt-4 inline-flex items-center gap-1.5 text-[14px] text-ink-secondary">
              <TrendingUp size={15} /> Total topped up{' '}
              <span className="font-semibold tabular-nums text-ink-primary">
                ${(profile?.totalTopup ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsModalTopUp(true)}
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-primary-600 px-7 text-[15px] font-medium text-white transition-colors hover:bg-primary-500"
          >
            <WalletCards size={18} /> Top up
          </button>
        </div>
      </section>

      {/* ── Sub-tabs: Topup history | Statements ──────────────── */}
      <div className="mt-8 inline-flex rounded-full bg-black/[0.05] p-[3px] dark:bg-white/[0.08]">
        {([
          { key: 'topup', label: 'Topup history' },
          { key: 'statements', label: 'Statements' },
        ] as const).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => handleSwitchView(t.key)}
            className={cn(
              'cursor-pointer rounded-full border-0 px-5 py-1.5 text-[13px] font-medium transition-all',
              activeView === t.key
                ? 'bg-surface-raised text-ink-primary shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-white/[0.16]'
                : 'bg-transparent text-ink-secondary hover:text-ink-primary',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeView === 'topup' ? (
        <>
          {/* ── Control bar ───────────────────────────────────── */}
          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center">
            <Input
              defaultValue={trxId || ''}
              value={trxId}
              onChange={handleChangeTrxId}
              placeholder="Search Trx ID"
              className="w-full rounded-full sm:w-[280px]"
              prefix={<Search size={16} />}
            />
            <div className="min-w-0 flex-1">
              <PeriodRangeBar from={from} to={to} onChange={handlePeriodChange} />
            </div>
          </div>
          <div className="mt-4 rounded-[22px] bg-surface-raised p-3 shadow-card md:p-5">
            <TopUpList
              total={transactionsTotal}
              data={transactions}
              loading={loading}
              tableChange={handleTableChange}
              pageNumber={pageNumber}
              pageSize={pageSize}
              userRole={profile?.role.name}
              processTopUp={handleProcessTopUp}
              rejectTopUp={handleRejectTopUp}
              selectExportTopups={[exportTopups, setExportTopups]}
            />
          </div>
        </>
      ) : (
        <div className="mt-4">
          <Payments />
        </div>
      )}
      <TopUpModal
        isOpen={[isModalTopUp, setIsModalTopUp]}
        isOpenStep={[isModalTopUpStep, setIsModalTopUpStep]}
        reloadTopUpList={handleReloadTopupList}
      />
    </div>
  );
}

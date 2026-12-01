import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Input, Select } from '@/components/compat';
import { Search } from '@/components/icons';
import type { TablePaginationConfig } from '@/components/compat';

import {
  PAGE_SIZE_DEFAULT,
  TopupType,
  toQueryString,
  TransactionMethod,
  TransactionType,
  type Transaction,
  type User,
} from 'shared';
import type { BreadCrumbItem } from '../../../types';
import { PATHS } from '../../../constants/paths';
import { handleAxiosError } from '../../../utils';

import BreadCrumb from '../../../components/common/BreadCrumb';
import TopUpList from './TopUpList';
import { TopUpModal } from '../../../components/Orders/ordersTable/TopUpModal';
import { useDebounce } from '../../../hooks/useDebounce';
import { RepositoryRemote } from '../../../services';
import { useAuthStore } from '@/store/authStore';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.TOPUP_MANAGER,
    title: 'Topup Manager',
  },
];

const TopupTypeOptions = [
  { label: 'All Via', value: '' },
  ...Object.values(TopupType).map((value) => ({ label: value, value })),
];

const TypeOptions = [
  { label: 'All Type', value: '' },
  ...Object.values(TransactionType)
    .filter((value) => [TransactionType.Topup, TransactionType.CreditTopup].includes(value))
    .map((value) => ({ label: value, value })),
];

const MethodOptions = [
  { label: 'All Method', value: '' },
  ...Object.values(TransactionMethod).map((value) => ({ label: value, value })),
];

export default function Topups() {
  const { profile } = useAuthStore();

  const [transactionsTotal, setTransactionsTotal] = useState<number>(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isModalTopUp, setIsModalTopUp] = useState<boolean>(false);
  const [isModalTopUpStep, setIsModalTopUpStep] = useState<boolean>(false);
  const [reloadTopUpList, setReloadTopupList] = useState<boolean>(false);
  const [exportTopups, setExportTopups] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const [searchParams, setSearchParams] = useSearchParams();

  const pageNumber = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;
  const trxId = searchParams.get('trxId') || '';
  const topupType = searchParams.get('topupType') || '';
  const types = searchParams.get('types') || '';
  const method = searchParams.get('method') || '';
  const email = searchParams.get('email') || '';

  const debounceEmail = useDebounce(email, 500);
  const debounceTrxId = useDebounce(trxId, 500);

  const handleChangeEmail = (event: React.ChangeEvent<HTMLInputElement>) => {
    updateSearchParams('email', event.target.value);
  };

  const handleChangeTopUpType = (value: string) => {
    updateSearchParams('topupType', value);
  };

  const handleChangeType = (value: string) => {
    updateSearchParams('types', value);
  };

  const handleChangeMethod = (value: string) => {
    updateSearchParams('method', value);
  };

  const handleChangeTrxId = (event: React.ChangeEvent<HTMLInputElement>) => {
    updateSearchParams('trxId', event.target.value);
  };

  const updateSearchParams = (key: string, value: string) => {
    if (!value) {
      searchParams.delete(key);
      setSearchParams({ ...Object.fromEntries(searchParams) });
    } else {
      setSearchParams({ ...Object.fromEntries(searchParams), [key]: value });
    }
  };

  const getQuery = () => {
    const transactionType = types || [TransactionType.Topup, TransactionType.CreditTopup];
    const params = {
      page: pageNumber.toString(),
      limit: pageSize.toString(),
      trxId,
      topupType,
      types: transactionType,
      method,
      email,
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
    handleFetchGetAllTransactions();
    if (reloadTopUpList) handleFetchGetAllTransactions();
  }, [pageNumber, pageSize, reloadTopUpList, debounceEmail, debounceTrxId, topupType, types, method]);

  return (
    <div className="min-h-[calc(100vh-100px)] w-full bg-transparent">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <p className="font-semibold text-[28px] my-4">Topup Manager</p>
      <div
        className="bg-white rounded-md p-7 flex justify-between items-center"
        style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}
      >
        <div>
          <p className="text-[18px] font-semibold">E-Wallet&apos;s Balance</p>
          <p className="text-[30px] font-semibold mt-2 text-primary">${profile?.balance.toFixed(2)}</p>
        </div>
      </div>
      <div className="flex gap-3 items-center mt-6">
        <Input
          defaultValue={trxId || ''}
          value={trxId}
          onChange={handleChangeTrxId}
          placeholder="Trx ID"
          className="w-fit"
          prefix={<Search size={16} />}
        />
        <Input
          placeholder="Email"
          defaultValue={email}
          onChange={handleChangeEmail}
          className="w-fit"
          prefix={<Search size={16} />}
        />
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          placeholder="Via"
          onChange={handleChangeTopUpType}
          className="w-[300px]"
          options={TopupTypeOptions}
          defaultValue={topupType}
        />
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          placeholder="Type"
          onChange={handleChangeType}
          className="w-[300px]"
          options={TypeOptions}
          defaultValue={types}
        />
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          placeholder="Method"
          onChange={handleChangeMethod}
          className="w-[300px]"
          options={MethodOptions}
          defaultValue={method}
        />
      </div>
      <div className="bg-white rounded-md p-7 mt-5" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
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
      <TopUpModal
        isOpen={[isModalTopUp, setIsModalTopUp]}
        isOpenStep={[isModalTopUpStep, setIsModalTopUpStep]}
        reloadTopUpList={handleReloadTopupList}
      />
    </div>
  );
}

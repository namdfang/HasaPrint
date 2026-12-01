import React, { useEffect, useState } from 'react';
import { Tag, Table, Dropdown, Input, Select } from '@/components/compat';
import { toast } from 'sonner';
import type { MenuProps, TableProps } from '@/components/compat';

import type { User, Transaction } from 'shared';
import {
  PAGE_SIZE_DEFAULT,
  RoleType,
  toQueryString,
  TRANSACTION_EXPORT_HEADERS,
  TransactionType,
} from 'shared';
import { useSearchParams } from 'react-router-dom';
import { Search, Download, ArrowUpRight, ArrowDownLeft } from '@/components/icons';
import * as XLSX from 'xlsx';
import type { ColumnType } from '@/components/compat';
import type { TablePaginationConfig } from '@/components/compat';
import dayjs from 'dayjs';
import { getTablePagination, handleAxiosError, UniqueItemFullAttribute } from '../../../utils';
import { PeriodRangeBar } from '../../../components/home/PeriodRangeBar';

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
  orderIds: string;
  storeCode: string;
  status: string;
  method: string;
  type: string;
  topupType: string;
  currency: string;
  userId: string;
  processById: string;
  createdAt: string;
  updatedAt: string;
}

interface SelectedItemProps {
  _id: string;
}

const TypeOptions = [
  { label: 'All types', value: '' },
  ...Object.values(TransactionType)
    .filter((value) => [TransactionType.Charge, TransactionType.Refund].includes(value))
    .map((value) => ({ label: value, value })),
];

const Payments: React.FC = () => {
  const [transactionsTotal, setTransactionsTotal] = useState<number>(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const [searchParams, setSearchParams] = useSearchParams();

  const { profile } = useAuthStore();
  const [users, setUsers] = useState<User[]>([]);
  const isAdmin = (profile?.role?.name === RoleType.Admin || profile?.role?.name === RoleType.SuperAdmin);

  const pageNumber = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;
  const trxId = searchParams.get('trxId') || '';
  const email = searchParams.get('email') || '';
  const types = searchParams.get('types') || '';
  const method = searchParams.get('method') || '';
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';

  const debounceTrxId = useDebounce(trxId, 500);
  const debounceEmail = useDebounce(email, 500);

  const updateSearchParams = (key: string, value: string) => {
    if (!value) {
      searchParams.delete(key);
      setSearchParams({ ...Object.fromEntries(searchParams) });
    } else {
      setSearchParams({ ...Object.fromEntries(searchParams), [key]: value });
    }
  };

  const getQuery = () => {
    const transactionType = types || [TransactionType.Charge, TransactionType.Refund];
    const params = {
      page: pageNumber.toString(),
      limit: pageSize.toString(),
      trxId,
      email,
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

  const handleChangeType = (value: string) => {
    updateSearchParams('types', value);
  };

  const handleChangeTrxId = (event: React.ChangeEvent<HTMLInputElement>) => {
    updateSearchParams('trxId', event.target.value);
  };

  const handleChangeEmail = (value: string) => {
    updateSearchParams('email', value);
  };

  useEffect(() => {
    handleFetchGetAllTransactions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageNumber, pageSize, debounceTrxId, debounceEmail, types, method, from, to]);

  const handleGetUsers = async (query: string) => {
    try {
      const resp = await RepositoryRemote.users.getUsers(query);
      setUsers(resp.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    if (isAdmin) handleGetUsers('?page=1&limit=100');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const chip =
    'inline-flex items-center rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary ring-1 ring-surface-border';

  const columns: TableProps<Transaction>['columns'] = [
    {
      title: 'Transaction',
      dataIndex: 'code',
      key: 'transaction',
      fixed: 'left',
      width: '230px',
      render: (_, record: any) => {
        const isRefund = record.type === TransactionType.Refund;
        return (
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${
                isRefund ? 'bg-emerald-50 text-emerald-600 ring-emerald-100' : 'bg-rose-50 text-rose-600 ring-rose-100'
              }`}
            >
              {isRefund ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-ink-primary">{record.code || '—'}</p>
              {record.type && <span className={`${chip} mt-1`}>{record.type}</span>}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Orders',
      dataIndex: 'orderIds',
      key: 'orderIds',
      width: '190px',
      render: (text: string[]) =>
        text?.length ? (
          <div className="flex flex-col gap-1">
            {text.map((id, index) => (
              <Tag key={index} className="m-0 rounded-md px-2 py-0.5 text-center text-xs font-medium">
                {id}
              </Tag>
            ))}
          </div>
        ) : (
          <span className="text-ink-tertiary">—</span>
        ),
    },
    {
      title: 'Amount & balance',
      dataIndex: 'amount',
      key: 'amount',
      width: '190px',
      render: (_, record: any) => (
        <div>
          <p className="text-base font-bold text-ink-primary">${record.amount}</p>
          <p className="mt-0.5 text-[11px] text-ink-tertiary">
            ${Number(record.balanceBefore ?? 0).toFixed(2)} → ${Number(record.balanceAfter ?? 0).toFixed(2)}
          </p>
        </div>
      ),
    },
    {
      title: 'Date',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: '180px',
      render: (_, record: any) => (
        <div className="text-[12px] leading-snug">
          <p className="text-ink-secondary">{dayjs(record.createdAt).format('MMM DD, YYYY HH:mm')}</p>
          <p className="mt-0.5 text-[11px] text-ink-tertiary">
            upd {dayjs(record.updatedAt).format('MMM DD, HH:mm')}
          </p>
        </div>
      ),
    },
    ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.SellerManager].includes(profile?.role.name)
      ? [
          {
            title: 'User',
            dataIndex: 'user',
            key: 'user',
            render: (text: any) => <p className="font-semibold">{text.fullName}</p>,
            width: '150px',
          },
        ]
      : []),
  ];

  const [exportPayments, setExportPayments] = useState<ExportItemProps[]>([]);
  const exportItems: MenuProps['items'] = [
    {
      key: '1',
      label: <p onClick={() => handleSelectExport()}>By Payment Selected</p>,
    },
    {
      key: '2',
      label: <p onClick={() => handleSendExportPayments()}>By Time Selected</p>,
    },
  ];

  function renamePayment(transaction: any) {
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
    const ws = XLSX.utils.json_to_sheet(exportPayments.map(renamePayment));

    XLSX.utils.sheet_add_json(ws, exportPayments, { origin: 'A2', skipHeader: true });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, `Payments-${Date.now()}.xlsx`);
  };

  const handleSendExportPayments = async () => {
    if (!from && !to) {
      toast.error('Please select time to export!');

      return;
    }

    const dataSubmit = {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    };

    try {
      await RepositoryRemote.exports.exportPayments(dataSubmit);
      toast.success('Send export payments successfully');
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const [transactionSelected, setTransactionSelected] = useState<SelectedItemProps[]>([]);
  const rowSelection = {
    selectedRowKeys: transactionSelected.map((item: SelectedItemProps) => item._id),
    onChange: (_: any, selectedRows: any[]) => {
      const selectedRowsPackageId: SelectedItemProps[] = [];
      const exportRows: ExportItemProps[] = [];

      selectedRows.forEach((transaction: Transaction) => {
        selectedRowsPackageId.push({
          _id: transaction._id,
        });

        exportRows.push({
          code: transaction.code || '',
          sellerNote: transaction.sellerNote || '',
          systemNote: transaction.systemNote || '',
          externalId: transaction.externalId || '',
          amount: transaction.amount || '',
          balanceBefore: transaction.balanceBefore || '',
          balanceAfter: transaction.balanceAfter || '',
          imageId: transaction.imageId || '',
          orderIds: transaction.orderIds?.map((id: string) => id.toString()).join(';') || '',
          storeCode: transaction.storeCode || '',
          status: transaction.status || '',
          method: transaction.method || '',
          type: transaction.type || '',
          topupType: transaction.topupType || '',
          currency: transaction.currency || '',
          userId: transaction.userId || '',
          processById: transaction.processById || '',
          createdAt: transaction.createdAt || '',
          updatedAt: transaction.updatedAt || '',
        });
      });

      const uniqueArray = UniqueItemFullAttribute(selectedRowsPackageId);
      setTransactionSelected(uniqueArray);
      setExportPayments(exportRows);
    },
  };

  const handlePeriodChange = (nextFrom: string, nextTo: string) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      from: nextFrom,
      to: nextTo,
    });
  };

  return (
    <div>
      {/* ── Control bar ───────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface-raised p-3 shadow-card ring-1 ring-surface-border">
        <Input
          defaultValue={trxId || ''}
          value={trxId}
          onChange={handleChangeTrxId}
          placeholder="Search Trx ID"
          className="w-full rounded-full sm:w-[240px]"
          prefix={<Search size={16} />}
        />
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          placeholder="Type"
          onChange={handleChangeType}
          className="w-full sm:w-[180px]"
          options={TypeOptions}
          defaultValue={types}
        />
        <div className="min-w-0 flex-1">
          <PeriodRangeBar from={from} to={to} onChange={handlePeriodChange} />
        </div>
        {isAdmin && (
          <Select
            showSearch
            options={[
              { label: 'All users', value: '' },
              ...users.map((item) => ({
                label: `${item.fullName} (${item.email})`,
                value: item.email,
              })),
            ]}
            filterOption={(input, option) =>
              option ? option?.label.toLowerCase().includes(input.toLowerCase()) : true
            }
            placeholder="User"
            defaultValue={email}
            onChange={handleChangeEmail}
            className="w-full sm:w-[240px]"
          />
        )}
        <Dropdown menu={{ items: exportItems }} placement="bottomRight">
          <button
            type="button"
            className="ml-auto inline-flex items-center justify-center gap-2 rounded-full border border-surface-border bg-surface-subtle px-4 py-2 text-sm font-semibold text-ink-secondary transition-colors hover:border-primary-300 hover:text-ink-primary cursor-pointer"
          >
            <Download size={16} /> Export
          </button>
        </Dropdown>
      </div>
      <div className="mt-5 rounded-2xl bg-surface-raised p-3 shadow-card ring-1 ring-surface-border md:p-6">
        <Table
          rowSelection={{
            type: 'checkbox',
            ...rowSelection,
          }}
          rowKey={(record) => record._id}
          scroll={{ x: 1080 }}
          columns={columns as ColumnType<any>[]}
          dataSource={transactions}
          loading={loading}
          onChange={handleTableChange}
          pagination={getTablePagination(pageNumber, pageSize, transactionsTotal)}
        />
      </div>
    </div>
  );
};

export default Payments;

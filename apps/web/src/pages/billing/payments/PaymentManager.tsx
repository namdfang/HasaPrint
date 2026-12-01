import React, { useEffect, useState } from 'react';
import { Button, Tag, Table, DatePicker, Input, Select } from '@/components/compat';
import { toast } from 'sonner';
import type { TablePaginationConfig, TableProps } from '@/components/compat';

import { PAGE_SIZE_DEFAULT, toQueryString, TransactionMethod, TransactionType, type Transaction } from 'shared';
import { Search } from '@/components/icons';
import { useSearchParams } from 'react-router-dom';
import { FileDown } from '@/components/icons';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { PATHS } from '../../../constants/paths';
import type { BreadCrumbItem } from '../../../types';
import { getTablePagination, handleAxiosError } from '../../../utils';

import SectionTitle from '../../../components/common/SectionTitle';
import BreadCrumb from '../../../components/common/BreadCrumb';
import { useDebounce } from '../../../hooks/useDebounce';
import { RepositoryRemote } from '../../../services';

const { RangePicker } = DatePicker;
const rangePresets: any = [
  { label: 'Today', value: [dayjs().add(0, 'd'), dayjs()] },
  { label: 'Yesterday', value: [dayjs().add(-1, 'd'), dayjs().add(-1, 'd')] },
  { label: '7 days', value: [dayjs().add(-7, 'd'), dayjs()] },
  { label: '14 days', value: [dayjs().add(-14, 'd'), dayjs()] },
  { label: '30 days', value: [dayjs().add(-30, 'd'), dayjs()] },
];
export type RangeValueType<DateType> = [start: DateType | null | undefined, end: DateType | null | undefined];

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.PAYMENT_MANAGER,
    title: 'Payment Manager',
  },
];
const columns: TableProps<Transaction>['columns'] = [
  {
    title: 'ID',
    dataIndex: '_id',
    key: '_id',
    fixed: 'left',
    width: '200px',
  },
  {
    title: 'Order IDs',
    dataIndex: 'orderIds',
    key: 'orderIds',
    render: (text: string[]) => (
      <div className="flex flex-col gap-1">
        {text.map((id, index) => (
          <Tag key={index} className="text-xs font-medium px-2 py-1 rounded-md text-center">
            {id}
          </Tag>
        ))}
      </div>
    ),
    width: '200px',
  },
  {
    title: 'Code',
    dataIndex: 'code',
    key: 'code',
    width: '200px',
  },
  {
    title: 'Type',
    dataIndex: 'type',
    key: 'type',
    width: '100px',
  },
  {
    title: 'Method',
    dataIndex: 'method',
    key: 'method',
    width: '100px',
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    render: (text) => <Tag color={text === 'Pending' ? 'orange' : 'green'}>{text}</Tag>,
    width: '120px',
  },
  {
    title: 'Amount',
    dataIndex: 'amount',
    key: 'amount',
    render: (text) => <p>${text}</p>,
    align: 'right',
    width: '120px',
  },
  {
    title: 'Before',
    dataIndex: 'balanceBefore',
    key: 'balanceBefore',
    render: (text) => <p>${text}</p>,
    align: 'right',
    width: '150px',
  },
  {
    title: 'After',
    dataIndex: 'balanceAfter',
    key: 'balanceAfter',
    render: (text) => <p>${text}</p>,
    align: 'right',
    width: '150px',
  },
  {
    title: 'User',
    dataIndex: 'user',
    key: 'user',
    render: (text) => <p>{text.fullName}</p>,
    width: '120px',
  },
  {
    title: 'Created At',
    dataIndex: 'createdAt',
    key: 'createdAt',
    render: (text) => dayjs(text).format('MMM DD, YYYY HH:mm'),
    width: '150px',
  },
  {
    title: 'Updated At',
    dataIndex: 'updatedAt',
    key: 'updatedAt',
    render: (text) => dayjs(text).format('MMM DD, YYYY HH:mm'),
    width: '150px',
  },
];

const TypeOptions = [
  { label: 'All types', value: '' },
  ...Object.values(TransactionType)
    .filter((value) => [TransactionType.Charge, TransactionType.Refund].includes(value))
    .map((value) => ({ label: value, value })),
];

const MethodOptions = [
  { label: 'All methods', value: '' },
  ...Object.values(TransactionMethod)
    .filter((value) => value === TransactionMethod.Wallet)
    .map((value) => ({ label: value, value })),
];

const PaymentManager: React.FC = () => {
  const [total, setTotal] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const [searchParams, setSearchParams] = useSearchParams();

  const pageNumber = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;
  const trxId = searchParams.get('trxId') || '';
  const types = searchParams.get('types') || '';
  const method = searchParams.get('method') || '';
  const email = searchParams.get('email') || '';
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

  const handleFetchGetAllTransactions = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.transactions.getAllTransactions(getQuery());
      setTotal(resp?.data?.total);
      setTransactions(resp?.data?.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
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

  const onRangeChange = (_: any, dateStrings: string[]) => {
    if (!dateStrings[0] && !dateStrings[1]) {
      searchParams.delete('from');
      searchParams.delete('to');
      setSearchParams({
        ...Object.fromEntries(searchParams),
      });
    } else
      setSearchParams({
        ...Object.fromEntries(searchParams),
        from: dateStrings[0] || '',
        to: dateStrings[1] || '',
      });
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

  const handleChangeEmail = (event: React.ChangeEvent<HTMLInputElement>) => {
    updateSearchParams('email', event.target.value);
  };

  useEffect(() => {
    handleFetchGetAllTransactions();
  }, [pageNumber, pageSize, debounceTrxId, debounceEmail, types, method]);

  return (
    <div className="">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="Payment Manager" className="text-2xl" />
      </div>
      <div className="flex gap-2 justify-end">
        <Button onClick={handleSendExportPayments}>
          <div className="flex items-center gap-1">
            <FileDown size={18} />
            Export Payment
          </div>
        </Button>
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
          placeholder="Type"
          onChange={handleChangeType}
          className="w-[300px]"
          options={TypeOptions}
          defaultValue={types}
        />
        <RangePicker
          popupClassName="text-[12px]"
          presets={[...rangePresets.map((item: any) => ({ ...item, value: item.value as RangeValueType<Dayjs> }))]}
          format="YYYY-MM-DD"
          onChange={onRangeChange}
          value={[from ? dayjs(from) : undefined, to ? dayjs(to) : undefined] as any}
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
        <Table
          columns={columns}
          dataSource={transactions}
          loading={loading}
          onChange={handleTableChange}
          pagination={getTablePagination(pageNumber, pageSize, total)}
          scroll={{ x: 1500 }}
        />
      </div>
    </div>
  );
};

export default PaymentManager;

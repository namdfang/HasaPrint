import React, { useEffect, useState } from 'react';
import { Tag, Tooltip, Table } from '@/components/compat';
import type { TableProps } from '@/components/compat';

import { ExportStatus, PAGE_SIZE_DEFAULT, type Export, type Transaction } from 'shared';
import { PATHS } from '../../constants/paths';
import type { BreadCrumbItem } from '../../types';
import { formatDate, getTablePagination, handleAxiosError } from '../../utils';

import SectionTitle from '../../components/common/SectionTitle';
import BreadCrumb from '../../components/common/BreadCrumb';
import CopyButton from '../../components/common/CopyButton';
import { RepositoryRemote } from '../../services';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.ORDER_EXPORTED,
    title: 'Exported',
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
    title: 'URL',
    dataIndex: 'url',
    key: 'url',
    fixed: 'left',
    width: '200px',
    render: (url) => (
      <div className="flex justify-between gap-2 items-center">
        <Tooltip title={url}>
          <a href={url} target="_blank" rel="noreferrer" className="line-clamp-1 w-fit">
            {url}
          </a>
        </Tooltip>
        <div className="shrink-0 flex justify-center items-center">
          <CopyButton content={url} size={16} />
        </div>
      </div>
    ),
  },
  {
    title: 'Type',
    dataIndex: 'type',
    key: 'type',
    fixed: 'left',
    width: '200px',
  },
  {
    title: 'Total',
    dataIndex: 'total',
    key: 'total',
    fixed: 'left',
    width: '200px',
  },
  {
    title: 'Summary',
    dataIndex: 'summary',
    key: 'summary',
    fixed: 'left',
    width: '200px',
  },
  {
    title: 'From',
    dataIndex: 'from',
    key: 'from',
    fixed: 'left',
    width: '200px',
  },
  {
    title: 'To',
    dataIndex: 'to',
    key: 'to',
    fixed: 'left',
    width: '200px',
  },
  {
    title: 'Created At',
    dataIndex: 'createdAt',
    key: 'createdAt',
    fixed: 'left',
    width: '200px',
    render: (date: string) => {
      return formatDate(date);
    },
  },
  {
    title: 'Updated At',
    dataIndex: 'updatedAt',
    key: 'updatedAt',
    fixed: 'left',
    width: '200px',
    render: (date: string) => {
      return formatDate(date);
    },
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    render: (text) => <Tag color={text === ExportStatus.Pending ? 'orange' : 'green'}>{text}</Tag>,
    align: 'center',
    width: '130px',
  },
];

const OrderExport: React.FC = () => {
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE_DEFAULT);
  const [orderExported, setOrderExported] = useState<{ data: Export[]; total: number }>({ data: [], total: 0 });
  const [loading, setLoading] = useState<boolean>(false);

  const handleFetchOrdersExported = async (query: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.exports.getExports(query);
      setOrderExported(resp.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const onChangeTable: TableProps<Transaction>['onChange'] = (pagination) => {
    if (pagination?.pageSize) setPageSize(pagination.pageSize);
    if (pagination?.current) setPageNumber(pagination.current);
  };

  useEffect(() => {
    handleFetchOrdersExported(`?page=${pageNumber}&limit=${pageSize}`);
  }, [pageNumber, pageSize]);

  useEffect(() => {
    console.log('orderExported', orderExported);
  }, [orderExported]);

  return (
    <div className="px-10 py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="Exported History" className="text-2xl" />
      </div>
      <Table
        columns={columns}
        dataSource={orderExported.data}
        loading={loading}
        onChange={onChangeTable}
        pagination={getTablePagination(pageNumber, pageSize, orderExported.total)}
      />
    </div>
  );
};

export default OrderExport;

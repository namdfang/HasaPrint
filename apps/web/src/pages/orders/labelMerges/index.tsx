import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCcw } from '@/components/icons';

import { Button, Table, Tag, Tooltip } from '@/components/compat';
import type { TableProps } from '@/components/compat';
import { LabelMergeStatus, PAGE_SIZE_DEFAULT, type LabelMerge } from 'shared';

import { PageShell } from '@/components/shell/PageShell';
import CopyButton from '@/components/common/CopyButton';
import { RepositoryRemote } from '@/services';
import { formatDate, getTablePagination, handleAxiosError } from '@/utils';

const STATUS_COLOR: Record<string, string> = {
  [LabelMergeStatus.Pending]: 'orange',
  [LabelMergeStatus.Processing]: 'blue',
  [LabelMergeStatus.Done]: 'green',
  [LabelMergeStatus.Error]: 'red',
  [LabelMergeStatus.Expired]: 'default',
};

const formatDuration = (durationMs?: number) => {
  if (!durationMs) return '—';
  if (durationMs < 1000) return `${durationMs}ms`;

  const seconds = durationMs / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;

  return `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`;
};

const columns: TableProps<LabelMerge>['columns'] = [
  {
    title: 'Created At',
    dataIndex: 'createdAt',
    key: 'createdAt',
    width: '140px',
    render: (date: string) => formatDate(date),
  },
  {
    title: 'Created By',
    dataIndex: 'user',
    key: 'user',
    width: '180px',
    render: (user) => user?.email || '—',
  },
  {
    title: 'Orders',
    dataIndex: 'totalOrders',
    key: 'totalOrders',
    align: 'center',
    width: '90px',
  },
  {
    title: 'Merged',
    dataIndex: 'mergedCount',
    key: 'mergedCount',
    align: 'center',
    width: '90px',
    render: (mergedCount) => mergedCount ?? '—',
  },
  {
    title: 'Skipped',
    dataIndex: 'skippedOrders',
    key: 'skippedOrders',
    align: 'center',
    width: '100px',
    render: (skippedOrders: string[]) =>
      skippedOrders?.length ? (
        <Tooltip title={skippedOrders.join(', ')}>
          <span className="cursor-help text-rose-600">{skippedOrders.length}</span>
        </Tooltip>
      ) : (
        0
      ),
  },
  {
    title: 'Duration',
    dataIndex: 'durationMs',
    key: 'durationMs',
    align: 'center',
    width: '100px',
    render: (durationMs: number) => formatDuration(durationMs),
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    align: 'center',
    width: '110px',
    render: (status: string, record) => (
      <Tooltip title={record.error}>
        <Tag color={STATUS_COLOR[status] || 'default'}>{status}</Tag>
      </Tooltip>
    ),
  },
  {
    title: 'URL',
    dataIndex: 'url',
    key: 'url',
    render: (url: string | undefined, record) => {
      if (!url) {
        return record.status === LabelMergeStatus.Expired ? 'Expired' : '—';
      }

      return (
        <div className="flex items-center justify-between gap-2">
          <a href={url} target="_blank" rel="noreferrer" className="line-clamp-1 w-fit break-all">
            {url}
          </a>
          <div className="flex shrink-0 items-center justify-center">
            <CopyButton content={url} size={16} />
          </div>
        </div>
      );
    },
  },
  {
    title: 'Expires At',
    dataIndex: 'expiresAt',
    key: 'expiresAt',
    width: '130px',
    render: (date: string | undefined) => (date ? formatDate(date) : '—'),
  },
];

export default function LabelMerges() {
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE_DEFAULT);
  const [labelMerges, setLabelMerges] = useState<{ data: LabelMerge[]; total: number }>({ data: [], total: 0 });
  const [loading, setLoading] = useState(false);
  const pollingRef = useRef<ReturnType<typeof setInterval>>();

  const fetchLabelMerges = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const resp = await RepositoryRemote.labelMerge.getLabelMerges(`?page=${pageNumber}&limit=${pageSize}`);
        setLabelMerges({ data: resp.data.data, total: resp.data.total });
      } catch (error) {
        handleAxiosError(error);
      }
      if (!silent) setLoading(false);
    },
    [pageNumber, pageSize],
  );

  useEffect(() => {
    fetchLabelMerges();
  }, [fetchLabelMerges]);

  // Tự refresh khi còn job đang chạy
  useEffect(() => {
    const hasRunning = labelMerges.data.some(
      (labelMergeRecord) =>
        labelMergeRecord.status === LabelMergeStatus.Pending ||
        labelMergeRecord.status === LabelMergeStatus.Processing,
    );

    if (!hasRunning) return;

    pollingRef.current = setInterval(() => fetchLabelMerges(true), 5000);

    return () => clearInterval(pollingRef.current);
  }, [labelMerges, fetchLabelMerges]);

  const onChangeTable: TableProps<LabelMerge>['onChange'] = (pagination) => {
    if (pagination?.pageSize) setPageSize(pagination.pageSize);
    if (pagination?.current) setPageNumber(pagination.current);
  };

  return (
    <PageShell
      title="Label Merges"
      description="Gộp label các đơn đã chọn thành 1 file PDF — link public để gửi đi, tự xoá sau 7 ngày"
      actions={
        <Button icon={<RefreshCcw size={16} />} onClick={() => fetchLabelMerges()}>
          Refresh
        </Button>
      }
    >
      <Table
        rowKey="_id"
        columns={columns}
        dataSource={labelMerges.data}
        loading={loading}
        onChange={onChangeTable}
        pagination={getTablePagination(pageNumber, pageSize, labelMerges.total)}
      />
    </PageShell>
  );
}

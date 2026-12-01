import type { TablePaginationConfig } from '@/components/compat';
import { Spin, Tag, Drawer, Pagination, Timeline } from '@/components/compat';
import React, { useEffect, useState } from 'react';
import { PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS, UserLogType, toQueryString, type UserLog } from 'shared';
import { useSearchParams } from 'react-router-dom';
import { formatDate, handleAxiosError } from '../../utils';
import { RepositoryRemote } from '../../services';

export default function UserLogs({
  userId,
  onCloseDrawer,
  isOpen,
}: {
  userId: string;
  onCloseDrawer: () => void;
  isOpen: boolean;
}) {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const pageNumber = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;

  const getQuery = () => {
    const params = {
      page: pageNumber,
      limit: pageSize,
    };

    return toQueryString({ ...params });
  };

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  const fetchUserLog = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.users.getLogs(getQuery(), userId);
      setLogs(resp?.data.data);
      setTotal(resp.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchUserLog();
  }, [pageSize, pageNumber]);

  const convertHistory = () => {
    if (!logs || logs.length === 0) return [];

    return logs.map((log: UserLog, index) => {
      return {
        children: (
          <p key={index}>
            <p>{formatDate(log.createdAt, 'DD-MM-YYYY HH:mm')}</p>
            {log.type === UserLogType.Update && (
              <p>
                {' '}
                <div className="flex">
                  <p className="font-semibold flex mr-1">{log.actor.email}</p> update{' '}
                  <Tag color="green" className="ml-1">
                    {log.field}
                  </Tag>{' '}
                  of{' '}
                </div>
                <div className="flex">
                  <p className="font-semibold">{log.user.email}</p>:
                </div>
                {log.field !== 'status' ? (
                  <p>
                    <Tag>{log.before}</Tag>
                    {'-> '}
                    <Tag>{log.after}</Tag>
                  </p>
                ) : (
                  <p>
                    <Tag color={log.before === '1' ? 'success' : 'error'}>
                      {log.before === '1' ? 'Active' : 'InActive'}
                    </Tag>
                    {'-> '}
                    <Tag color={log.after === '1' ? 'success' : 'error'}>
                      {log.after === '1' ? 'Active' : 'InActive'}
                    </Tag>
                  </p>
                )}
              </p>
            )}
            {log.type === UserLogType.Create && (
              <p>
                {' '}
                <div>
                  <p className="font-semibold">{log.actor.email}</p> create user
                  <p className="font-semibold ml-1">{log.user.email}</p>{' '}
                </div>
              </p>
            )}
            {log.type === UserLogType.ResetPassword && (
              <p>
                {' '}
                <div>
                  <p className="font-semibold">{log.actor.email}</p> reset passord
                  <p className="font-semibold ml-1">{log.user.email}</p>{' '}
                </div>
              </p>
            )}
            {log.type === UserLogType.ChangePassword && (
              <p>
                {' '}
                <div>
                  <p className="font-semibold">{log.actor.email}</p> change passord
                  <p className="font-semibold ml-1">{log.user.email}</p>{' '}
                </div>
              </p>
            )}
          </p>
        ),
      };
    });
  };

  return (
    <Drawer
      title={
        <div>
          <p>
            <span className="text-[20px]">History</span>
          </p>
        </div>
      }
      placement="right"
      closable={isOpen}
      onClose={onCloseDrawer}
      open={isOpen}
      closeIcon={false}
      width="600"
      className="order-detail-drawer"
    >
      <div className="w-fullrounded-md">
        <Spin spinning={loading}>
          <div className="flex gap-5 flex-col h-full">
            <div>
              <div className="bg-white rounded-md p-8">
                <Timeline items={[...convertHistory()]} />
              </div>
            </div>
          </div>
        </Spin>
      </div>
      <div className="mt-4 w-fit ml-auto">
        <Pagination
          current={pageNumber}
          total={total}
          pageSize={pageSize}
          onChange={(page, pageSize) => handleTableChange({ current: page, pageSize })}
          showSizeChanger
          pageSizeOptions={PAGE_SIZE_OPTIONS}
        />
      </div>
    </Drawer>
  );
}

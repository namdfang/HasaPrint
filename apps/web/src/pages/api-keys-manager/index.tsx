import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Spin, Tag, Tooltip, Table, Empty, Input, Popconfirm, Select } from '@/components/compat';
import { toast } from 'sonner';
import type { ColumnType } from '@/components/compat';
import { KeyRound, RotateCw, Search, Trash2 } from '@/components/icons';
import { ApiKeyEnv, ApiKeyStatus, type ApiKeyWithUser } from 'shared';

import BreadCrumb from '@/components/common/BreadCrumb';
import SectionTitle from '@/components/common/SectionTitle';
import { PATHS } from '@/constants/paths';
import { useDebounce } from '@/hooks/useDebounce';
import { RepositoryRemote } from '@/services';
import type { BreadCrumbItem } from '@/types';
import { formatDate, handleAxiosError } from '@/utils';

const breadCrumbItems: BreadCrumbItem[] = [
  { path: PATHS.API_KEYS_MANAGER, title: 'API Keys Manager' },
];

const ENV_COLORS: Record<ApiKeyEnv, string> = {
  [ApiKeyEnv.Test]: 'orange',
  [ApiKeyEnv.Live]: 'green',
};

const STATUS_COLORS: Record<ApiKeyStatus, string> = {
  [ApiKeyStatus.Active]: 'green',
  [ApiKeyStatus.Revoked]: 'default',
};

const PAGE_SIZE = 50;

const ApiKeysManagerPage: React.FC = () => {
  const [keys, setKeys] = useState<ApiKeyWithUser[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [envFilter, setEnvFilter] = useState<ApiKeyEnv | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<ApiKeyStatus | undefined>(undefined);

  const debouncedSearch = useDebounce(search, 400);

  const fetchKeys = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.apiKey.listAll({
        page,
        limit: PAGE_SIZE,
        env: envFilter,
        status: statusFilter,
        search: debouncedSearch || undefined,
      });
      setKeys(resp.data.data?.items || []);
      setTotal(resp.data.data?.total || 0);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  }, [page, envFilter, statusFilter, debouncedSearch]);

  useEffect(() => {
    fetchKeys();
  }, [fetchKeys]);

  const handleRevoke = async (id: string) => {
    try {
      await RepositoryRemote.apiKey.adminRevoke(id);
      toast.success('Đã disable API key');
      fetchKeys();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const columns: ColumnType<ApiKeyWithUser>[] = useMemo(
    () => [
      {
        title: 'Người tạo',
        dataIndex: 'user',
        key: 'user',
        width: 220,
        render: (_: unknown, record) =>
          record.user ? (
            <div className="flex flex-col">
              <span className="font-semibold text-sm">{record.user.fullName || '—'}</span>
              <span className="text-xs text-gray-500">{record.user.email}</span>
            </div>
          ) : (
            <span className="text-gray-400 text-xs">User không tồn tại</span>
          ),
      },
      {
        title: 'Tên key',
        dataIndex: 'name',
        key: 'name',
        width: 180,
        render: (name: string) => <span className="font-medium">{name}</span>,
      },
      {
        title: 'Môi trường',
        dataIndex: 'env',
        key: 'env',
        width: 110,
        render: (env: ApiKeyEnv) => (
          <Tag color={ENV_COLORS[env]} className="m-0 uppercase">
            {env}
          </Tag>
        ),
      },
      {
        title: 'Public Key',
        dataIndex: 'publicKey',
        key: 'publicKey',
        render: (publicKey: string, record) => (
          <div className="flex flex-col">
            <code className="text-xs bg-gray-100 px-2 py-0.5 rounded w-fit">{publicKey}</code>
            <span className="text-xs text-gray-400 mt-0.5">Secret: sk_*****{record.secretLast4}</span>
          </div>
        ),
      },
      {
        title: 'Scopes',
        dataIndex: 'scopes',
        key: 'scopes',
        width: 220,
        render: (scopes: string[]) => (
          <div className="flex flex-wrap gap-1">
            {scopes.map((s) => (
              <Tag key={s} className="m-0 text-xs">
                {s}
              </Tag>
            ))}
          </div>
        ),
      },
      {
        title: 'Trạng thái',
        dataIndex: 'status',
        key: 'status',
        width: 110,
        render: (status: ApiKeyStatus) => (
          <Tag color={STATUS_COLORS[status]} className="m-0">
            {status === ApiKeyStatus.Active ? 'Active' : 'Disabled'}
          </Tag>
        ),
      },
      {
        title: 'Last used',
        dataIndex: 'lastUsedAt',
        key: 'lastUsedAt',
        width: 160,
        render: (date) =>
          date ? (
            <span className="text-xs">{formatDate(date as unknown as string)}</span>
          ) : (
            <span className="text-gray-400 text-xs">—</span>
          ),
      },
      {
        title: 'Tạo lúc',
        dataIndex: 'createdAt',
        key: 'createdAt',
        width: 160,
        render: (date) => <span className="text-xs">{date ? formatDate(date as unknown as string) : ''}</span>,
      },
      {
        title: '',
        key: 'actions',
        width: 80,
        render: (_: unknown, record) =>
          record.status === ApiKeyStatus.Active ? (
            <Popconfirm
              title="Disable API key này?"
              description="Key sẽ bị thu hồi và partner không thể dùng được nữa."
              okText="Disable"
              okType="danger"
              cancelText="Hủy"
              onConfirm={() => handleRevoke(record._id as string)}
            >
              <Tooltip title="Disable key">
                <Button danger size="small" icon={<Trash2 size={14} />} />
              </Tooltip>
            </Popconfirm>
          ) : null,
      },
    ],
    [],
  );

  return (
    <div>
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="flex justify-between items-end mt-4">
        <SectionTitle title="API Keys Manager" />
        <Button icon={<RotateCw size={14} />} onClick={fetchKeys} loading={loading}>
          Refresh
        </Button>
      </div>

      <div className="mt-4 bg-white rounded-md shadow-sm p-4">
        <div className="flex flex-wrap gap-3 mb-4">
          <Input
            allowClear
            prefix={<Search size={14} className="text-gray-400" />}
            placeholder="Tìm theo tên key hoặc public key..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            style={{ width: 320 }}
          />
          <Select
            allowClear
            placeholder="Môi trường"
            value={envFilter}
            onChange={(v) => {
              setPage(1);
              setEnvFilter(v);
            }}
            style={{ width: 140 }}
            options={[
              { value: ApiKeyEnv.Test, label: 'Test' },
              { value: ApiKeyEnv.Live, label: 'Live' },
            ]}
          />
          <Select
            allowClear
            placeholder="Trạng thái"
            value={statusFilter}
            onChange={(v) => {
              setPage(1);
              setStatusFilter(v);
            }}
            style={{ width: 140 }}
            options={[
              { value: ApiKeyStatus.Active, label: 'Active' },
              { value: ApiKeyStatus.Revoked, label: 'Disabled' },
            ]}
          />
        </div>

        <Spin spinning={loading}>
          {keys.length === 0 && !loading ? (
            <Empty
              image={<KeyRound size={48} className="text-gray-300 mx-auto" />}
              description={<span className="text-gray-500">Không có API key nào khớp filter.</span>}
              className="py-12"
            />
          ) : (
            <Table
              columns={columns}
              dataSource={keys}
              loading={loading}
              rowKey={(r) => r._id as string}
              pagination={{
                current: page,
                pageSize: PAGE_SIZE,
                total,
                onChange: (p) => setPage(p),
                showSizeChanger: false,
              }}
              scroll={{ x: 1300 }}
              size="middle"
            />
          )}
        </Spin>
      </div>
    </div>
  );
};

export default ApiKeysManagerPage;

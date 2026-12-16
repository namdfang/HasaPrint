import React, { useCallback, useEffect, useState } from 'react';
import { Button, Spin, Tag, Tooltip, Modal, Table, Alert, Empty, Popconfirm } from '@/components/compat';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import type { ColumnType } from '@/components/compat';
import { Check, Copy, KeyRound, Pencil, Plus, Shield, Trash2 } from '@/components/icons';
import { ApiKeyEnv, ApiKeyStatus, type ApiKey } from 'shared';

import BreadCrumb from '@/components/common/BreadCrumb';
import SectionTitle from '@/components/common/SectionTitle';
import { PATHS } from '@/constants/paths';
import { RepositoryRemote } from '@/services';
import type { BreadCrumbItem } from '@/types';
import { formatDate, handleAxiosError } from '@/utils';

import CreateKeyModal from './CreateKeyModal';
import EditKeyModal from './EditKeyModal';
import ShowSecretModal from './ShowSecretModal';

const breadCrumbItems: BreadCrumbItem[] = [
  { path: PATHS.ACCOUNT, title: 'Account' },
  { path: PATHS.ACCOUNT_API_KEYS, title: 'API Keys' },
];

const ENV_COLORS: Record<ApiKeyEnv, string> = {
  [ApiKeyEnv.Test]: 'orange',
  [ApiKeyEnv.Live]: 'green',
};

const STATUS_COLORS: Record<ApiKeyStatus, string> = {
  [ApiKeyStatus.Active]: 'green',
  [ApiKeyStatus.Revoked]: 'default',
};

const ApiKeysPage: React.FC = () => {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<ApiKey | null>(null);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [secretToShow, setSecretToShow] = useState<{ publicKey: string; secretKey: string; env: ApiKeyEnv } | null>(
    null,
  );

  const handleCopyPublicKey = async (publicKey: string, keyId: string) => {
    try {
      await navigator.clipboard.writeText(publicKey);
      setCopiedKeyId(keyId);
      toast.success('Đã copy public key');
      setTimeout(() => setCopiedKeyId((c) => (c === keyId ? null : c)), 1500);
    } catch {
      toast.error('Không copy được');
    }
  };

  const fetchKeys = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.apiKey.listKeys();
      setKeys(resp.data.data || []);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchKeys();
  }, [fetchKeys]);

  const handleRevoke = async (id: string) => {
    try {
      await RepositoryRemote.apiKey.revokeKey(id);
      toast.success('Đã thu hồi key');
      fetchKeys();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleCreated = (publicKey: string, secretKey: string, env: ApiKeyEnv) => {
    setCreateOpen(false);
    setSecretToShow({ publicKey, secretKey, env });
    fetchKeys();
  };

  const columns: ColumnType<ApiKey>[] = [
    {
      title: 'Tên',
      dataIndex: 'name',
      key: 'name',
      width: 200,
      render: (name: string) => <span className="font-semibold">{name}</span>,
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
      render: (publicKey: string, record) => {
        const keyId = record._id as string;
        const copied = copiedKeyId === keyId;

        return (
          <div className="flex flex-col">
            <div className="flex items-center gap-1 w-fit">
              <code className="text-xs bg-gray-100 px-2 py-0.5 rounded">{publicKey}</code>
              <Tooltip title={copied ? 'Đã copy' : 'Copy public key'}>
                <Button
                  size="small"
                  type="text"
                  icon={copied ? <Check size={12} className="text-green-600" /> : <Copy size={12} />}
                  onClick={() => handleCopyPublicKey(publicKey, keyId)}
                />
              </Tooltip>
            </div>
            <span className="text-xs text-gray-400 mt-0.5">Secret: sk_*****{record.secretLast4}</span>
          </div>
        );
      },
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
          {status === ApiKeyStatus.Active ? 'Active' : 'Revoked'}
        </Tag>
      ),
    },
    {
      title: 'Last used',
      dataIndex: 'lastUsedAt',
      key: 'lastUsedAt',
      width: 160,
      render: (date) =>
        date ? <span className="text-xs">{formatDate(date as unknown as string)}</span> : <span className="text-gray-400 text-xs">—</span>,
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
      width: 110,
      render: (_: unknown, record) =>
        record.status === ApiKeyStatus.Active ? (
          <div className="flex gap-1">
            <Tooltip title="Chỉnh sửa">
              <Button size="small" icon={<Pencil size={14} />} onClick={() => setEditingKey(record)} />
            </Tooltip>
            <Popconfirm
              title="Thu hồi key này?"
              description="Key đã thu hồi sẽ không thể dùng được nữa."
              okText="Thu hồi"
              okType="danger"
              cancelText="Hủy"
              onConfirm={() => handleRevoke(record._id as string)}
            >
              <Tooltip title="Thu hồi">
                <Button danger size="small" icon={<Trash2 size={14} />} />
              </Tooltip>
            </Popconfirm>
          </div>
        ) : null,
    },
  ];

  return (
    <div>
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="flex justify-between items-end mt-4">
        <SectionTitle title="API Keys" />
        <Button type="primary" icon={<Plus size={16} />} onClick={() => setCreateOpen(true)}>
          Tạo key mới
        </Button>
      </div>

      <Alert
        type="info"
        showIcon
        className="mt-4"
        icon={<Shield size={16} />}
        message="Bảo mật key của bạn"
        description={
          <div className="text-sm">
            Secret key chỉ hiển thị <b>một lần duy nhất</b> khi tạo. Lưu vào nơi an toàn (vault, password manager). Tham khảo cách dùng tại{' '}
            <Link to={PATHS.DEVELOPERS} target="_blank" rel="noreferrer" className="text-primary">
              tài liệu Developer
            </Link>
            .
          </div>
        }
      />

      <div className="mt-4 bg-white rounded-md shadow-sm">
        <Spin spinning={loading}>
          {keys.length === 0 && !loading ? (
            <Empty
              image={<KeyRound size={48} className="text-gray-300 mx-auto" />}
              description={
                <div className="text-gray-500">
                  <p className="mb-1">Chưa có API key nào.</p>
                  <p className="text-xs">Tạo key để bắt đầu tích hợp HasaPrint vào hệ thống của bạn.</p>
                </div>
              }
              className="py-12"
            />
          ) : (
            <Table
              columns={columns}
              dataSource={keys}
              loading={loading}
              rowKey={(r) => r._id as string}
              pagination={false}
              scroll={{ x: 1100 }}
              size="middle"
            />
          )}
        </Spin>
      </div>

      <CreateKeyModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={handleCreated}
      />

      <EditKeyModal apiKey={editingKey} onClose={() => setEditingKey(null)} onUpdated={fetchKeys} />

      {secretToShow && (
        <ShowSecretModal
          isOpen={!!secretToShow}
          publicKey={secretToShow.publicKey}
          secretKey={secretToShow.secretKey}
          env={secretToShow.env}
          onClose={() => setSecretToShow(null)}
        />
      )}
    </div>
  );
};

export default ApiKeysPage;

import React, { useState } from 'react';
import { Tag, Table, Dropdown } from '@/components/compat';
import { toast } from 'sonner';
import type { MenuProps, TableProps } from '@/components/compat';

import { type Action } from 'shared';

import { EllipsisVertical } from '@/components/icons';
import { formatDate, handleAxiosError } from '../../utils';
import { useAuthStore } from '../../store/authStore';
import CopyButton from '../common/CopyButton';
import { RepositoryRemote } from '../../services';

interface ActionsTablePropsProp {
  data: Action[];
  loading: boolean;
  reload: () => void;
}

const ActionsTable: React.FC<ActionsTablePropsProp> = ({ data, loading, reload }) => {
  const [recordAction, setRecordAction] = useState<Action>();
  const { setLoading } = useAuthStore();

  const handleDeactivateSession = async () => {
    if (!recordAction || !recordAction.sessionId || !recordAction.userId) {
      toast.error('Session ID or User ID is missing.');

      return;
    }
    setLoading(true);
    try {
      await RepositoryRemote.auth.deactivateSession(recordAction.sessionId as string, recordAction.userId as string);
      reload();
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const columns: TableProps<Action>['columns'] = [
    {
      title: 'User',
      dataIndex: 'user',
      key: 'user',
      render: (_, record: any) => (
        <div className="flex">
          <CopyButton content={record?.user?.email} size={14} />

          <div className="font-semibold cursor-pointer hover:text-primary transition-all duration-300">
            #{record?.user?.email}
          </div>
        </div>
      ),
    },
    {
      title: 'IP',
      dataIndex: 'ip',
      key: 'ip',
      render: (_, record: any) => (
        <div className="flex">
          <CopyButton content={record.ip} size={14} />

          <div className="font-semibold cursor-pointer hover:text-primary transition-all duration-300">{record.ip}</div>
        </div>
      ),
    },
    {
      title: 'Region',
      dataIndex: 'region',
      key: 'region',
    },
    {
      title: 'Country',
      dataIndex: 'country',
      key: 'country',
    },
    {
      title: 'User-Agent',
      dataIndex: 'userAgent',
      key: 'userAgent',
    },
    {
      title: 'Session',
      dataIndex: 'sessionId',
      key: 'sessionId',
      render: (_, record: any) => (
        <div className="flex">
          <CopyButton content={record.sessionId} size={14} />

          <div className="font-semibold cursor-pointer hover:text-primary transition-all duration-300">
            {record.sessionId}
          </div>
        </div>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
    },
    {
      title: 'Time',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => {
        return formatDate(date);
      },
    },
    {
      title: 'Active',
      dataIndex: 'active',
      key: 'active',
      render: (_, record: any) => (
        <Tag color={record.active ? 'success' : 'error'}>{record.active ? 'Active' : 'InActive'}</Tag>
      ),
    },
    {
      title: 'Actions',
      dataIndex: '',
      align: 'center',
      render: (_, record: any) => (
        <Dropdown menu={{ items }} trigger={['click']} placement="bottom" onOpenChange={() => setRecordAction(record)}>
          <span className="cursor-pointer">
            <EllipsisVertical size={17} />
          </span>
        </Dropdown>
      ),
    },
  ];

  const handleDropdownAction = (key: string) => {
    if (key === 'deactivate') {
      handleDeactivateSession();
    }
  };

  const items: MenuProps['items'] = [
    {
      label: (
        <p onClick={() => handleDropdownAction('deactivate')} className="cursor-pointer">
          Deactivate
        </p>
      ),
      key: '0',
    },
  ];

  return (
    <div>
      <Table columns={columns} dataSource={data} loading={loading} pagination={false} />
    </div>
  );
};

export default ActionsTable;

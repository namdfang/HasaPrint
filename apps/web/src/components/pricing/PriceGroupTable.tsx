import React, { useState } from 'react';
import { Tag, Dropdown, Table } from '@/components/compat';
import { toast } from 'sonner';
import type { MenuProps, TableProps } from '@/components/compat';
import { ChevronDown, ChevronRight, EllipsisVertical } from '@/components/icons';

import { formatDate, handleAxiosError } from '../../utils';
import { RepositoryRemote } from '../../services';
import PriceGroupFormModal from './PriceGroupFormModal';
import PriceGroupItemTable from './PriceGroupItemTable';

interface PriceGroupTableProps {
  data: any[];
  loading: boolean;
  reloadData: () => void;
}

const PriceGroupTable: React.FC<PriceGroupTableProps> = ({ data, loading, reloadData }) => {
  const [recordAction, setRecordAction] = useState<any>({});
  const [openEditModal, setOpenEditModal] = useState(false);
  const [expandedRowKeys, setExpandedRowKeys] = useState<string[]>([]);

  const handleEdit = () => {
    setOpenEditModal(true);
  };

  const handleDelete = async () => {
    try {
      await RepositoryRemote.pricing.deletePriceGroup(recordAction._id);
      toast.success('Price group deleted');
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleUpdate = async (values: { name?: string; code?: string; description?: string }) => {
    try {
      await RepositoryRemote.pricing.updatePriceGroup(recordAction._id, values);
      toast.success('Price group updated');
      setOpenEditModal(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const items: MenuProps['items'] = [
    {
      label: <span onClick={handleEdit} className="cursor-pointer">Edit</span>,
      key: 'edit',
    },
    {
      label: <span onClick={handleDelete} className="cursor-pointer text-red-500">Delete</span>,
      key: 'delete',
    },
  ];

  const columns: TableProps<any>['columns'] = [
    {
      title: '',
      width: 40,
      render: (_, record) => {
        const isExpanded = expandedRowKeys.includes(record._id);
        return (
          <span
            className="cursor-pointer text-gray-400 hover:text-gray-600"
            onClick={() => {
              setExpandedRowKeys(
                isExpanded
                  ? expandedRowKeys.filter((k) => k !== record._id)
                  : [...expandedRowKeys, record._id],
              );
            }}
          >
            {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </span>
        );
      },
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (text: string) => <span className="font-medium">{text}</span>,
    },
    {
      title: 'Code',
      dataIndex: 'code',
      key: 'code',
      render: (text: string) => (
        <Tag color="blue" className="font-mono">
          {text}
        </Tag>
      ),
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: 'Users',
      dataIndex: 'usersCount',
      key: 'usersCount',
      align: 'center',
      render: (count: number) => (
        <Tag color={count > 0 ? 'processing' : 'default'}>
          {count} {count === 1 ? 'user' : 'users'}
        </Tag>
      ),
    },
    {
      title: 'Items',
      dataIndex: 'itemsCount',
      key: 'itemsCount',
      align: 'center',
      render: (count: number) => <span className="text-gray-500">{count}</span>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === '1' ? 'success' : 'error'}>
          {status === '1' ? 'Active' : 'Inactive'}
        </Tag>
      ),
    },
    {
      title: 'Updated',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      render: (date: string) => formatDate(date),
    },
    {
      title: 'Actions',
      align: 'center',
      width: 60,
      render: (_, record) => (
        <Dropdown
          menu={{ items }}
          trigger={['click']}
          placement="bottom"
          onOpenChange={() => setRecordAction(record)}
        >
          <span className="cursor-pointer">
            <EllipsisVertical size={17} />
          </span>
        </Dropdown>
      ),
    },
  ];

  return (
    <div>
      <Table
        columns={columns}
        dataSource={data}
        loading={loading}
        pagination={false}
        rowKey="_id"
        expandable={{
          expandedRowKeys,
          onExpandedRowsChange: (keys) => setExpandedRowKeys(keys as string[]),
          expandedRowRender: (record) => (
            <div className="py-2 px-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
              <PriceGroupItemTable groupId={record._id} groupName={record.name} />
            </div>
          ),
          showExpandColumn: false,
        }}
      />

      <PriceGroupFormModal
        open={openEditModal}
        onClose={() => setOpenEditModal(false)}
        onSubmit={handleUpdate}
        title="Edit Price Group"
        initialValues={{
          name: recordAction?.name,
          code: recordAction?.code,
          description: recordAction?.description,
        }}
      />
    </div>
  );
};

export default PriceGroupTable;

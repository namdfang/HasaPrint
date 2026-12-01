import React, { useState } from 'react';
import { Tag, Table, Dropdown } from '@/components/compat';
import { toast } from 'sonner';
import type { TableProps, MenuProps } from '@/components/compat';
import { EllipsisVertical } from '@/components/icons';

import { RoleType, type Store } from 'shared';

import StoreFormModal from './StoreFormModal';
import { formatDate, handleAxiosError } from '../../utils';
import { useAuthStore } from '../../store/authStore';
import { RepositoryRemote } from '../../services';

interface StoresTablePropsProp {
  data: Store[];
  loading: boolean;
  reloadData: any;
  pagination: any;
  onChangeTable: any;
}

const StoresTable: React.FC<StoresTablePropsProp> = ({ data, loading, reloadData, pagination, onChangeTable }) => {
  const [recordAction, setRecordAction] = useState<any>({});
  const [openEditModal, setOpenEditModal] = useState<boolean>(false);
  const [dataFormDefault, setDataFormDefault] = useState<any>({});
  const { profile } = useAuthStore();

  const handleDropdownAction = (key: string) => {
    const dataDefaultValue = {
      name: recordAction?.name,
      description: recordAction?.description,
      status: recordAction?.status,
    };
    if (key === 'edit') {
      setOpenEditModal(true);
      setDataFormDefault(dataDefaultValue);
    }
  };

  const items: MenuProps['items'] = [
    {
      label: (
        <span onClick={() => handleDropdownAction('edit')} className="cursor-pointer">
          Edit
        </span>
      ),
      key: '0',
    },
    {
      label: (
        <span onClick={() => handleDropdownAction('delete')} className="cursor-pointer text-red-500">
          Delete
        </span>
      ),
      key: '1',
    },
  ];

  const columns: TableProps<Store>['columns'] = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Code',
      dataIndex: 'code',
      key: 'code',
    },
    ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.SellerManager].includes(profile?.role.name)
      ? [
          {
            title: 'Seller',
            key: 'sellerEmail',
            width: 200,
            render: (store: any) => {
              return (
                <div>
                  <p className="text-left font-semibold">{store.user?.email}</p>
                  <p className="text-left text-primary truncate">{store.user?.department?.name}</p>
                </div>
              );
            },
          },
        ]
      : []),
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      width: 200,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (text) => <Tag color={text === '1' ? 'success' : 'error'}>{text === '1' ? 'Active' : 'InActive'}</Tag>,
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
    },
    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'created',
      width: 110,
      render: (date: string) => {
        return formatDate(date);
      },
    },
    {
      title: '',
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

  const onFinish = async (values: Store) => {
    const dataSubmit = {
      ...values,
      otherPermissionIds: [],
    };

    try {
      await RepositoryRemote.stores.updateStore(recordAction?._id, dataSubmit);
      toast.success('Update store success !');
      setOpenEditModal(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <div>
      <Table columns={columns} dataSource={data} loading={loading} onChange={onChangeTable} pagination={pagination} />

      <StoreFormModal
        modalTitle="Update provider"
        isOpenModal={[openEditModal, setOpenEditModal]}
        dataDefault={dataFormDefault}
        onFinish={onFinish}
      />
    </div>
  );
};

export default StoresTable;

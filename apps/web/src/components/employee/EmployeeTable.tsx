import React, { useState } from 'react';
import { Tag, Table, Dropdown, Avatar } from '@/components/compat';
import { toast } from 'sonner';
import type { TableProps, MenuProps } from '@/components/compat';
import { EllipsisVertical } from '@/components/icons';

import { Status, type User } from 'shared';
import { CONFIG as C } from '../../constants';

import EmployeeFormModal from './EmployeeFormModal';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

interface UsersTablePropsProp {
  data: User[];
  loading: boolean;
  reloadData: any;
}

const UsersTable: React.FC<UsersTablePropsProp> = ({ data, loading, reloadData }) => {
  const [recordAction, setRecordAction] = useState<any>({});
  const [openEditModal, setOpenEditModal] = useState<boolean>(false);
  const [dataFormDefault, setDataFormDefault] = useState<any>({});

  const handleDropdownAction = (key: string) => {
    const dataDefaultValue = {
      fullName: recordAction?.fullName,
      email: recordAction?.email,
      phone: recordAction?.phone,
      roleId: recordAction?.roleId,
      otherPermissionIds: recordAction?.otherPermissionIds,
      gender: recordAction?.gender,
      address: recordAction?.address,
      department: recordAction?.department,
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

  const columns: TableProps<User>['columns'] = [
    {
      title: 'Avatar',
      dataIndex: 'avatar',
      key: 'avatar',
      render: (text) => (
        <Avatar src={text || C.DEFAULT_IMAGE} size={60} className="border border-solid border-[#f0f0f0]" />
      ),
    },
    {
      title: 'Full Name & Email',
      dataIndex: 'name',
      key: 'name',
      render: (_: any, record: User) => (
        <div className="font-medium">
          <p>{record?.fullName}</p>
          <p>{record?.email}</p>
        </div>
      ),
    },
    {
      title: 'Balance',
      dataIndex: 'balance',
      key: 'balance',
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
      render: (text: { [key: string]: string }) => <span className="font-medium">{text.name}</span>,
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (text) => <Tag color={text === '1' ? 'success' : 'error'}>{text === '1' ? 'Active' : 'InActive'}</Tag>,
    },
    {
      title: '',
      dataIndex: 'updatedAt',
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

  const onFinish = async (values: User) => {
    console.log('Success:', values);

    const dataSubmit = {
      ...values,
      status: values.status ? Status.Active : Status.Inactive,
      otherPermissionIds: [],
    };

    console.log('dataSubmit', dataSubmit);

    try {
      await RepositoryRemote.users.updateUserByAdmin(dataSubmit);
      toast.success('Update user success !');
      setOpenEditModal(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <div>
      <Table columns={columns} dataSource={data} loading={loading} pagination={false} />

      <EmployeeFormModal
        modalTitle="Update user"
        isOpenModal={[openEditModal, setOpenEditModal]}
        dataDefault={dataFormDefault}
        onFinish={onFinish}
      />
    </div>
  );
};

export default UsersTable;

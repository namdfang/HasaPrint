import React, { useState } from 'react';
import { Tag, Tooltip, Table, Dropdown, Avatar } from '@/components/compat';
import type { TableProps, MenuProps } from '@/components/compat';
import { EllipsisVertical, MessageCircleWarning } from '@/components/icons';

import { type Role, type User, RoleType, Status } from 'shared';
import { CONFIG as C } from '../../constants';

import { formatDate } from '../../utils';
import { useAuthStore } from '@/store/authStore';

interface ReferrerUsersTablePropsProp {
  data: User[];
  loading: boolean;
  reloadData: any;
  onChangeTable: TableProps<User>['onChange'];
  pagination: TableProps<User>['pagination'];
}

const ReferrerUsersTable: React.FC<ReferrerUsersTablePropsProp> = ({
  data,
  loading,
  reloadData,
  onChangeTable,
  pagination,
}) => {
  const [recordAction, setRecordAction] = useState<User>({});
  const { profile } = useAuthStore();
  console.log('🚀 ~ profile:', profile);
  const [openEditModal, setOpenEditModal] = useState(false);
  const [dataFormDefault, setDataFormDefault] = useState<any>({});
  const [active, setActive] = useState(false);
  const [userId, setUserId] = useState('');

  const handleDropdownAction = (key: string) => {
    if (key === 'edit') {
      const dataDefaultValue = {
        fullName: recordAction?.fullName,
        email: recordAction?.email,
        phone: recordAction?.phone,
        roleId: recordAction?.roleId,
        customRoleId: recordAction?.customRoleId,
        otherPermissionIds: recordAction?.otherPermissionIds,
        gender: recordAction?.gender,
        address: recordAction?.address,
        department: recordAction?.department,
        departmentId: recordAction?.departmentId,
      };
      setActive(recordAction.status === Status.Active);
      setOpenEditModal(true);
      setDataFormDefault(dataDefaultValue);
    }
  };

  const items: MenuProps['items'] = [
    {
      label: (
        <p onClick={() => handleDropdownAction('edit')} className="cursor-pointer">
          Edit
        </p>
      ),
      key: '0',
    },
  ];

  const columns: TableProps<User>['columns'] = [
    {
      title: 'Avatar',
      dataIndex: 'avatar',
      key: 'avatar',
      render: (text) => (
        <Avatar src={text || C.DEFAULT_IMAGE} size={100} className="border border-solid border-[#f0f0f0]" />
      ),
    },
    {
      title: 'Name & Email',
      dataIndex: 'name',
      key: 'name',
      render: (_: any, record: User) => (
        <div>
          <div
            className="font-semibold cursor-pointer hover:text-primary transition-all duration-300"
            onClick={() => {
              setUserId(record?._id);
            }}
          >
            <p>{record?.fullName}</p>
            <p>{record?.email}</p>
          </div>
          {record?.forcePassChange && (
            <Tooltip title="Force change password" className="text-primary">
              <MessageCircleWarning size={16} className="cursor-pointer text-[#77808f] font-normal rounded-sm mr-1" />
              Force change password
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: 'Ref Code',
      dataIndex: 'refCode',
      key: 'refCode',
      render: (refCode: string, user: User) => {
        return refCode;
      },
    },
    {
      title: 'Ref User',
      dataIndex: 'refUser',
      key: 'refUser',
      render: (refUser: User) => {
        return (
          <div>
            <p>{refUser?.fullName}</p>
            <p>{refUser?.email}</p>
          </div>
        );
      },
      hidden: (profile.role?.name !== RoleType.Admin && profile.role?.name !== RoleType.SuperAdmin),
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
      render: (role: Role, user: User) => {
        return (
          <div>
            <p className="text-left font-semibold">{role.name}</p>
          </div>
        );
      },
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (text) => <Tag color={text === '1' ? 'success' : 'error'}>{text === '1' ? 'Active' : 'InActive'}</Tag>,
    },
    {
      title: 'Updated',
      dataIndex: 'updatedAt',
      key: 'status',
      render: (date: string, user) => {
        return (
          <div>
            <p>{formatDate(date)}</p>
            <p>{formatDate(user.createdAt)}</p>
          </div>
        );
      },
    },
    {
      title: 'Actions',
      dataIndex: '',
      align: 'center',
      render: (_, record: any) => (
        <Dropdown menu={{ items }} trigger={['click']} placement="bottom">
          <span className="cursor-pointer">
            <EllipsisVertical size={17} onClick={() => setRecordAction(record)} />
          </span>
        </Dropdown>
      ),
    },
  ];

  return (
    <div>
      <Table onChange={onChangeTable} columns={columns} dataSource={data} loading={loading} pagination={pagination} />
    </div>
  );
};

export default ReferrerUsersTable;

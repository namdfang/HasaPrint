import React, { useState } from 'react';
import { Tag, Table, Dropdown } from '@/components/compat';
import { toast } from 'sonner';
import type { TableProps, MenuProps } from '@/components/compat';
import { EllipsisVertical } from '@/components/icons';

// import { useSearchParams } from 'react-router-dom';

import type { CustomRole } from 'shared';
import { formatDate, handleAxiosError } from '../../utils';
import CustomRoleFormModal from './CustomRoleFormModal';
import { RepositoryRemote } from '../../services';

interface CustomRoleTablePropsProp {
  data: CustomRole[];
  reloadData: any;
  loading?: boolean;
}

const CustomRoleTable: React.FC<CustomRoleTablePropsProp> = ({ data, reloadData, loading }) => {
  const [recordAction, setRecordAction] = useState<any>({});
  const [openEditModal, setOpenEditModal] = useState<boolean>(false);
  const [dataFormDefault, setDataFormDefault] = useState<any>({});
  const [active, setActive] = useState(false);
  const [permissions, setPermissions] = useState([]);
  //   const [searchParams, setSearchParams] = useSearchParams();

  const handleDropdownAction = (key: string) => {
    if (key === 'edit') {
      const dataDefaultValue = {
        name: recordAction?.name,
        description: recordAction?.description,
        status: recordAction?.status,
        permissionIds: recordAction?.permissionIds,
      };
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

  const columns: TableProps<CustomRole>['columns'] = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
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
      title: 'Updated',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      render: (date: string) => {
        return formatDate(date);
      },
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

  const parsePermission = (permissionIds: string[]) => {
    return permissionIds.filter((key) => !key.toString().includes('-'));
  };

  const onFinish = async (values: CustomRole) => {
    console.log('Success:', values);
    const dataSubmit = {
      ...values,
      status: active ? '1' : '0',
      otherPermissionIds: [],
      permissionIds: parsePermission(permissions),
    };

    try {
      await RepositoryRemote.customRoles.updateCustomRole(recordAction._id, dataSubmit);
      toast.success('Update custom role success !');
      setOpenEditModal(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <div>
      <Table columns={columns} dataSource={data} loading={loading} pagination={false} />

      <CustomRoleFormModal
        modalTitle="Update custom role"
        isOpenModal={[openEditModal, setOpenEditModal]}
        dataDefault={dataFormDefault}
        onFinish={onFinish}
        activeRole={[active, setActive]}
        permissionsRole={[permissions, setPermissions]}
      />
    </div>
  );
};

export default CustomRoleTable;

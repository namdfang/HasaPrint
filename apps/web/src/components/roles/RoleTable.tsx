import React, { useState } from 'react';
import { Tag, Table, Dropdown } from '@/components/compat';
import { toast } from 'sonner';
import type { TableProps, MenuProps } from '@/components/compat';
import { EllipsisVertical } from '@/components/icons';

// import { useSearchParams } from 'react-router-dom';

import type { Role } from 'shared';
import { formatDate, handleAxiosError } from '../../utils';
import RoleFormModal from './RoleFormModal';
import { RepositoryRemote } from '../../services';

interface RoleTablePropsProp {
  data: Role[];
  loading: boolean;
  reloadData: any;
}

const RoleTable: React.FC<RoleTablePropsProp> = ({ data, loading, reloadData }) => {
  const [recordAction, setRecordAction] = useState<any>({});
  const [openEditModal, setOpenEditModal] = useState<boolean>(false);
  const [dataFormDefault, setDataFormDefault] = useState<any>({});
  const [active, setActive] = useState(false);
  //   const [searchParams, setSearchParams] = useSearchParams();

  const handleDropdownAction = (key: string) => {
    if (key === 'edit') {
      const dataDefaultValue = {
        name: recordAction?.name,
        description: recordAction?.description,
        status: recordAction?.status,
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

  const columns: TableProps<Role>['columns'] = [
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

  const onFinish = async (values: Role) => {
    console.log('Success:', values);
    const dataSubmit = {
      ...values,
      status: active ? '1' : '0',
      otherPermissionIds: [],
    };

    try {
      await RepositoryRemote.roles.updateRole(recordAction._id, dataSubmit);
      toast.success('Update role success !');
      setOpenEditModal(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <div>
      <Table columns={columns} dataSource={data} loading={loading} pagination={false} />

      <RoleFormModal
        modalTitle="Update role"
        isOpenModal={[openEditModal, setOpenEditModal]}
        dataDefault={dataFormDefault}
        onFinish={onFinish}
        activeRole={[active, setActive]}
      />
    </div>
  );
};

export default RoleTable;

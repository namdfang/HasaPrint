import React, { useState } from 'react';
import { Tag, Table, Dropdown } from '@/components/compat';
import { toast } from 'sonner';
import type { TableProps, MenuProps } from '@/components/compat';
import { EllipsisVertical } from '@/components/icons';

import type { Provider } from 'shared';

import ProviderFormModal from './ProviderFormModal';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

interface ProvidersTablePropsProp {
  data: Provider[];
  loading: boolean;
  reloadData: any;
  pagination: any;
  onChangeTable: any;
}

const ProvidersTable: React.FC<ProvidersTablePropsProp> = ({
  data,
  loading,
  reloadData,
  pagination,
  onChangeTable,
}) => {
  const [recordAction, setRecordAction] = useState<any>({});
  const [openEditModal, setOpenEditModal] = useState<boolean>(false);
  const [dataFormDefault, setDataFormDefault] = useState<any>({});
  const [active, setActive] = useState<boolean>(false);

  const handleDropdownAction = (key: string) => {
    console.log('recordAction', recordAction);
    const dataDefaultValue = {
      name: recordAction?.name,
      address: recordAction?.address,
      country: recordAction?.country,
      description: recordAction?.description,
      status: recordAction?.status,
      type: recordAction?.type,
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

  const columns: TableProps<Provider>['columns'] = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (_, record: any) => {
        return (
          <div className="flex items-center gap-2">
            <div>{record?.name}</div>
          </div>
        );
      },
    },
    {
      title: 'Address',
      dataIndex: 'address',
      key: 'address',
    },
    {
      title: 'Country',
      dataIndex: 'country',
      key: 'country',
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (text) => <Tag color={text === '1' ? 'success' : 'error'}>{text === '1' ? 'Active' : 'InActive'}</Tag>,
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

  const onFinish = async (values: Provider) => {
    const dataSubmit = {
      ...values,
      status: active ? '1' : '0',
      otherPermissionIds: [],
    };

    try {
      await RepositoryRemote.providers.updateProvider(recordAction?._id, dataSubmit);
      toast.success('Update provider success !');
      setOpenEditModal(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <div>
      <Table columns={columns} dataSource={data} loading={loading} onChange={onChangeTable} pagination={pagination} />

      {openEditModal && (
        <ProviderFormModal
          modalTitle="Update provider"
          isOpenModal={[openEditModal, setOpenEditModal]}
          dataDefault={dataFormDefault}
          onFinish={onFinish}
          activeRole={[active, setActive]}
        />
      )}
    </div>
  );
};

export default ProvidersTable;

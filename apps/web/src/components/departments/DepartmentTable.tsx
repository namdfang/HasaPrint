import React, { useState } from 'react';
import { Tag, Table, Dropdown } from '@/components/compat';
import type { TableProps, MenuProps } from '@/components/compat';
import { EllipsisVertical } from '@/components/icons';

import type { Department } from 'shared';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

import { formatDate, handleAxiosError } from '../../utils';
import DepartmentFormModal from './DepartmentFormModal';
import { RepositoryRemote } from '../../services';

interface DepartmentTablePropsProp {
  data: Department[];
  loading: boolean;
  reloadData: any;
}

const DepartmentTable: React.FC<DepartmentTablePropsProp> = ({ data, loading, reloadData }) => {
  const [recordAction, setRecordAction] = useState<any>({});
  const [openEditModal, setOpenEditModal] = useState<boolean>(false);
  const [dataFormDefault, setDataFormDefault] = useState<any>({});
  const [active, setActive] = useState(false);
  const [openDeleteConfirm, setOpenDeleteConfirm] = useState(false);

  const handleDropdownAction = (key: string) => {
    if (key === 'edit') {
      const dataDefaultValue = {
        name: recordAction?.name,
        description: recordAction?.description,
        status: recordAction?.status,
      };
      setOpenEditModal(true);
      setDataFormDefault(dataDefaultValue);
    } else if (key === 'delete') {
      setOpenDeleteConfirm(true);
    }
  };

  const handleDeleteDepartment = async () => {
    try {
      await RepositoryRemote.departments.deleteDepartment(recordAction?._id);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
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
    {
      label: (
        <p onClick={() => handleDropdownAction('delete')} className="cursor-pointer text-red-500">
          Delete
        </p>
      ),
      key: '2',
    },
  ];

  const columns: TableProps<Department>['columns'] = [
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
      render: (text) => <Tag color={text === '1' ? 'success' : 'error'}>{text === '1' ? 'Active' : 'Inactive'}</Tag>,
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
          <button
            type="button"
            aria-label="Department actions"
            className="inline-flex items-center justify-center rounded-md p-1.5 text-ink-secondary hover:bg-accent hover:text-ink-primary focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <EllipsisVertical size={16} />
          </button>
        </Dropdown>
      ),
    },
  ];

  const onFinish = async (values: Department) => {
    const dataSubmit: Department = {
      ...values,
      status: active ? '1' : '0',
    };

    try {
      await RepositoryRemote.departments.updateDepartment(recordAction._id, dataSubmit);
      setOpenEditModal(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <div>
      <Table columns={columns} dataSource={data} loading={loading} pagination={false} />

      <DepartmentFormModal
        modalTitle="Update department"
        isOpenModal={[openEditModal, setOpenEditModal]}
        dataDefault={dataFormDefault}
        onFinish={onFinish}
        activeDepartment={[active, setActive]}
      />

      <AlertDialog open={openDeleteConfirm} onOpenChange={setOpenDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete department{recordAction?.name ? ` "${recordAction.name}"` : ''}?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDeleteDepartment}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default DepartmentTable;

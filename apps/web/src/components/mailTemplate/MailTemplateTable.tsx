import React, { useState } from 'react';
import { Tag, Button, Modal, Table, Dropdown } from '@/components/compat';
import { toast } from 'sonner';
import type { TableProps, MenuProps } from '@/components/compat';
import { EllipsisVertical, Eye } from '@/components/icons';

import type { MailTemplate } from 'shared';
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
import MailTemplateFormModal from './MailTemplateFormModal';
import { RepositoryRemote } from '../../services';

interface MailTemplateTablePropsProp {
  data: MailTemplate[];
  loading: boolean;
  reloadData: any;
}

const MailTemplateTable: React.FC<MailTemplateTablePropsProp> = ({ data, loading, reloadData }) => {
  const [recordAction, setRecordAction] = useState<any>({});
  const [openEditModal, setOpenEditModal] = useState<boolean>(false);
  const [dataFormDefault, setDataFormDefault] = useState<any>({});
  const [bodyPreview, setBodyPreview] = useState('');
  const [openModalPreview, setOpenModalPreview] = useState(false);
  const [openDeleteConfirm, setOpenDeleteConfirm] = useState(false);

  const handleDeleteMailTemplate = async (id: string) => {
    try {
      await RepositoryRemote.mailTemplates.deleteMailTemplate(id);
      toast.success('Delete successfully');
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleDropdownAction = (key: string) => {
    if (key === 'edit') {
      const dataDefaultValue = {
        _id: recordAction?._id,
        name: recordAction?.name,
        body: recordAction?.body,
        variables: recordAction?.variables,
      };
      setDataFormDefault(dataDefaultValue);
      setOpenEditModal(true);
    } else if (key === 'delete') {
      setOpenDeleteConfirm(true);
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

  const columns: TableProps<MailTemplate>['columns'] = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Body',
      dataIndex: 'body',
      key: 'body',
      render: (text) => (
        <Button
          className="flex gap-2"
          onClick={() => {
            setOpenModalPreview(true);
            setBodyPreview(text);
          }}
        >
          <Eye display="Preview" color="#e8a671" aria-label="Preview" />
          Preview
        </Button>
      ),
    },
    {
      title: 'Variables',
      dataIndex: 'variables',
      key: 'variables',
      render: (variables: string[]) => {
        return variables.map((item) => (
          <Tag color="orange" key={item} className="mx-1 m-2">
            {item}
          </Tag>
        ));
      },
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
            aria-label="Mail template actions"
            className="inline-flex items-center justify-center rounded-md p-1.5 text-ink-secondary hover:bg-accent hover:text-ink-primary focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <EllipsisVertical size={16} />
          </button>
        </Dropdown>
      ),
    },
  ];

  return (
    <div>
      <Table columns={columns} dataSource={data} loading={loading} pagination={false} />

      {openEditModal && (
        <MailTemplateFormModal
          modalTitle="Update Mail Template"
          isOpenModal={[openEditModal, setOpenEditModal]}
          dataDefault={dataFormDefault}
          reloadData={reloadData}
        />
      )}
      <Modal
        title="Email Template Preview"
        open={openModalPreview}
        onCancel={() => setOpenModalPreview(false)}
        footer={null}
        width="80%"
        centered
      >
        <iframe
          srcDoc={bodyPreview}
          style={{ width: '100%', height: '400px', border: 'none' }}
          className="flex"
          sandbox="allow-same-origin allow-scripts"
          title="HTML Content Preview"
        />
      </Modal>

      <AlertDialog open={openDeleteConfirm} onOpenChange={setOpenDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete mail template{recordAction?.name ? ` "${recordAction.name}"` : ''}?</AlertDialogTitle>
            <AlertDialogDescription>
              Emails using this template will no longer be sent. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => handleDeleteMailTemplate(recordAction?._id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default MailTemplateTable;

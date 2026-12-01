import React, { useState } from 'react';
import { Tag, Tooltip, Table, Dropdown } from '@/components/compat';
import { toast } from 'sonner';
import type { TableProps, MenuProps } from '@/components/compat';
import { EllipsisVertical } from '@/components/icons';

import type { UpdateWebhookDto, Webhook } from 'shared';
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
import WebhookFormModal from './WebhookFormModal';
import CopyButton from '../common/CopyButton';
import { RepositoryRemote } from '../../services';

interface WebhookTablePropsProp {
  data: Webhook[];
  loading: boolean;
  reloadData: any;
}

const WebhookTable: React.FC<WebhookTablePropsProp> = ({ data, loading, reloadData }) => {
  const [recordAction, setRecordAction] = useState<any>({});
  const [openEditModal, setOpenEditModal] = useState<boolean>(false);
  const [dataFormDefault, setDataFormDefault] = useState<any>({});
  const [active, setActive] = useState(false);
  const [openDeleteConfirm, setOpenDeleteConfirm] = useState(false);

  const handleDeleteWebhook = async (id: string) => {
    try {
      await RepositoryRemote.webhooks.deleteWebhook(id);
      toast.success('Delete successfully');
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleDropdownAction = (key: string) => {
    if (key === 'edit') {
      const dataDefaultValue = {
        name: recordAction?.name,
        url: recordAction?.url,
        topic: recordAction?.topic,
        status: recordAction?.status,
      };
      setOpenEditModal(true);
      setDataFormDefault(dataDefaultValue);
    } else if (key === 'delete') {
      setOpenDeleteConfirm(true);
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
      key: '2',
    },
  ];

  const columns: TableProps<Webhook>['columns'] = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Delivery URL',
      dataIndex: 'url',
      key: 'url',
      render: (url) => (
        <div className="flex justify-between gap-2 items-center">
          <Tooltip title={url}>
            <a href={url} target="_blank" rel="noreferrer" className="line-clamp-1 w-fit">
              {url}
            </a>
          </Tooltip>
          <div className="shrink-0 flex justify-center items-center">
            <CopyButton content={url} size={16} />
          </div>
        </div>
      ),
    },
    {
      title: 'Topic',
      dataIndex: 'topic',
      key: 'topic',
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
            aria-label="Webhook actions"
            className="inline-flex items-center justify-center rounded-md p-1.5 text-ink-secondary hover:bg-accent hover:text-ink-primary focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <EllipsisVertical size={16} />
          </button>
        </Dropdown>
      ),
    },
  ];

  const onFinish = async (values: Webhook) => {
    const dataSubmit = {
      ...values,
      status: active ? '1' : '0',
    };

    try {
      await RepositoryRemote.webhooks.updateWebhook(recordAction._id, dataSubmit as UpdateWebhookDto);
      toast.success('Update webhook success !');
      setOpenEditModal(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <div>
      <Table columns={columns} dataSource={data} loading={loading} pagination={false} />

      <WebhookFormModal
        modalTitle="Update webhook"
        isOpenModal={[openEditModal, setOpenEditModal]}
        dataDefault={dataFormDefault}
        onFinish={onFinish}
        activeWebhook={[active, setActive]}
      />

      <AlertDialog open={openDeleteConfirm} onOpenChange={setOpenDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete webhook{recordAction?.name ? ` "${recordAction.name}"` : ''}?</AlertDialogTitle>
            <AlertDialogDescription>
              Deliveries to this endpoint will stop immediately. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => handleDeleteWebhook(recordAction?.id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default WebhookTable;

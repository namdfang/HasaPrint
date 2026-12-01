import React, { useState } from 'react';
import { Button, Tag, Modal, Table } from '@/components/compat';
import type { TableProps } from '@/components/compat';

import { MailStatus, type Department } from 'shared';
// import { useSearchParams } from 'react-router-dom';

import { Eye } from '@/components/icons';
import { formatDate } from '../../utils';

interface DepartmentTablePropsProp {
  data: Department[];
  loading: boolean;
}

const DepartmentTable: React.FC<DepartmentTablePropsProp> = ({ data, loading }) => {
  const [bodyPreview, setBodyPreview] = useState('');
  const [openModalPreview, setOpenModalPreview] = useState(false);
  const columns: TableProps<Department>['columns'] = [
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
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
          <Eye display="Preview" color="#e8a671" aria-description="Preview" />
          Preview
        </Button>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (text) => {
        const statusConfig = {
          [MailStatus.Done]: { color: 'success', label: 'Done' },
          [MailStatus.Sending]: { color: 'processing', label: 'Sending' },
          [MailStatus.Pending]: { color: 'warning', label: 'Pending' },
          [MailStatus.Error]: { color: 'error', label: 'Error' },
        };

        const { color, label } = statusConfig[text] || statusConfig[MailStatus.Error];

        return <Tag color={color}>{label}</Tag>;
      },
    },
    {
      title: 'Scheduled Time',
      dataIndex: 'scheduledTime',
      key: 'scheduledTime',
      render: (date: string) => {
        return formatDate(date);
      },
    },
    {
      title: 'Created At',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => {
        return formatDate(date);
      },
    },
  ];

  return (
    <div>
      <Table columns={columns} dataSource={data} loading={loading} pagination={false} />
      <Modal
        title="Email Preview"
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
    </div>
  );
};

export default DepartmentTable;

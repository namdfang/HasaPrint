import React from 'react';
import { Tag, Table } from '@/components/compat';
import type { TableProps } from '@/components/compat';

import type { Store } from 'shared';

interface ActivitiesManagerTableProps {
  data: Store[];
  loading: boolean;
  pagination: any;
  onChangeTable: any;
}

const ActivitiesManagerTable: React.FC<ActivitiesManagerTableProps> = ({
  data,
  loading,
  pagination,
  onChangeTable,
}) => {
  const columns: TableProps<Store>['columns'] = [
    {
      title: 'User',
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: 'Action',
      dataIndex: 'message',
      key: 'message',
    },
    {
      title: 'Method',
      dataIndex: 'method',
      key: 'method',
      render: (text) => {
        let color;
        switch (text) {
          case 'GET':
            color = 'green';
            break;
          case 'POST':
            color = 'blue';
            break;
          case 'PATCH':
            color = 'orange';
            break;
          case 'DELETE':
            color = 'red';
            break;
          default:
            color = 'default';
            break;
        }

        return <Tag color={color}>{text}</Tag>;
      },
    },
    {
      title: 'Timestamp',
      dataIndex: 'timestamp',
      key: 'timestamp',
      render: (text) => <>{new Date(text).toLocaleString()}</>,
    },
  ];

  return (
    <div>
      <Table columns={columns} dataSource={data} loading={loading} onChange={onChangeTable} pagination={pagination} />
    </div>
  );
};

export default ActivitiesManagerTable;

import React, { useEffect, useState } from 'react';
import { Tag, Popconfirm, Table } from '@/components/compat';
import { ImagePeek } from '@/components/ui/ImagePeek';
import type { PopconfirmProps, TableColumnsType, TableProps } from '@/components/compat';
import { Trash2 } from '@/components/icons';

import type { ResArtwork } from 'shared';
import { formatDate } from '../../utils';

interface ArtworksTableProps {
  data: ResArtwork[];
  loading?: boolean;
  deletedArtWork: (id: string) => void;
  params: any;
  changePagination: (current: number, pageSize: number) => void;
}

const cancel: PopconfirmProps['onCancel'] = (e) => {
  console.log(e);
};

const ArtworksTable: React.FC<ArtworksTableProps> = ({ data, loading, deletedArtWork, params, changePagination }) => {
  const [pagination, setPagination] = useState({});

  const handleDeleteArtwork = (id: string) => {
    deletedArtWork(id);
  };

  const onChangeTable: TableProps<ResArtwork>['onChange'] = (pagination) => {
    if (pagination.current && pagination.pageSize) {
      setPagination((prev: any) => ({
        ...prev,
        page: pagination.current,
        pageSize: pagination.pageSize,
      }));
      changePagination(pagination.current, pagination.pageSize);
    }
  };

  const columns: TableColumnsType<ResArtwork> = [
    {
      title: 'ID',
      dataIndex: 'id',
    },
    {
      title: 'Image',
      dataIndex: 'thumbUrl',
      render: (_, record: any) => (
        <div className="cursor-pointer border border-[#f0f0f0] border-solid inline-block w-[100px] h-[100px] overflow-hidden">
          <ImagePeek
            src={record.thumbUrl}
            alt={record.thumbUrl}
            size={100}
            previewSrc={record.previewUrl}
            imgClassName="object-contain"
          />
        </div>
      ),
    },
    {
      title: 'Original Name',
      dataIndex: 'fileName',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (text) => <>{text === '0' ? <Tag color="error">Inactive</Tag> : <Tag color="success">Active</Tag>}</>,
      filters: [
        {
          text: 'Inactive',
          value: '0',
        },
        {
          text: 'Active',
          value: '1',
        },
      ],
      onFilter: (value, record: any) => record.status === value,
    },
    {
      title: 'Uploaded At',
      dataIndex: 'updatedAt',
      render: (text: string) => formatDate(text),
    },
    {
      title: 'Actions',
      dataIndex: 'actions',
      render: (_, record) => (
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Popconfirm
            className="text-lg cursor-pointer"
            title="Are you sure to delete this record?"
            onConfirm={() => {
              if (record._id) handleDeleteArtwork(record._id);
            }}
            onCancel={cancel}
            okText="Yes"
            cancelText="No"
          >
            <Trash2 size={18} />
          </Popconfirm>
        </div>
      ),
    },
  ];

  useEffect(() => {
    setPagination(params);
  }, [params]);

  return (
    <>
      <Table columns={columns} dataSource={data} onChange={onChangeTable} loading={loading} pagination={pagination} />
    </>
  );
};

export default ArtworksTable;

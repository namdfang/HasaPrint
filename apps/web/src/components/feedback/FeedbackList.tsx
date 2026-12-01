import React from 'react';
import { Tag, Tooltip, Table } from '@/components/compat';
import { ImagePeek } from '@/components/ui/ImagePeek';
import type { ColumnType } from '@/components/compat';
import { EyeOff, MessageSquare } from '@/components/icons';
import { FeedbackStatus, FeedbackType, type Feedback } from 'shared';

import { formatDate } from '@/utils';

const TYPE_COLORS: Record<FeedbackType, string> = {
  [FeedbackType.Bug]: 'red',
  [FeedbackType.Feature]: 'blue',
  [FeedbackType.Improvement]: 'purple',
  [FeedbackType.Compliment]: 'gold',
  [FeedbackType.Other]: 'default',
};

const STATUS_COLORS: Record<FeedbackStatus, string> = {
  [FeedbackStatus.Open]: 'orange',
  [FeedbackStatus.InProgress]: 'blue',
  [FeedbackStatus.Resolved]: 'green',
  [FeedbackStatus.Closed]: 'default',
};

interface FeedbackListProps {
  data: Feedback[];
  loading: boolean;
  emptyText: string;
  showOwner: boolean;
  onSelect: (item: Feedback) => void;
}

const FeedbackList: React.FC<FeedbackListProps> = ({ data, loading, emptyText, showOwner, onSelect }) => {
  const columns: ColumnType<Feedback>[] = [
    {
      title: 'Loại',
      dataIndex: 'type',
      key: 'type',
      width: 130,
      render: (type: FeedbackType, record) => (
        <div className="flex flex-col gap-1">
          <Tag color={TYPE_COLORS[type]} className="m-0 w-fit">
            {type}
          </Tag>
          {record.isAnonymous && (
            <Tooltip title="Sếp này gửi ẩn danh">
              <Tag className="m-0 w-fit flex items-center gap-1">
                <EyeOff size={10} /> Ẩn danh
              </Tag>
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: 'Nội dung',
      dataIndex: 'content',
      key: 'content',
      render: (content: string, record) => (
        <div>
          {record.title && <p className="font-semibold mb-0.5">{record.title}</p>}
          <p className="text-sm text-gray-600 line-clamp-2 mb-0">{content}</p>
        </div>
      ),
    },
    {
      title: 'Ảnh',
      key: 'images',
      width: 200,
      render: (_: unknown, record: Feedback) => {
        if (!record.images || record.images.length === 0) {
          return <span className="text-gray-400 text-xs">—</span>;
        }

        return (
          <div className="flex flex-wrap gap-1" onClick={(e) => e.stopPropagation()}>
            {record.images.slice(0, 4).map((img, idx) => (
              <ImagePeek
                key={img._id || idx}
                src={img.thumbUrl || img.url}
                previewSrc={img.previewUrl || img.url}
                size={40}
                className="object-cover rounded"
              />
            ))}
            {record.images.length > 4 && (
              <div className="w-10 h-10 flex items-center justify-center rounded bg-gray-100 text-[10px] text-gray-500">
                +{record.images.length - 4}
              </div>
            )}
          </div>
        );
      },
    },
    ...(showOwner
      ? [
          {
            title: 'Người gửi',
            key: 'owner',
            width: 180,
            render: (_: unknown, record: Feedback) =>
              record.userName ? (
                <div>
                  <p className="text-sm mb-0">{record.userName}</p>
                  {record.userEmail && <p className="text-xs text-gray-500 mb-0">{record.userEmail}</p>}
                </div>
              ) : (
                <span className="text-gray-400 italic text-xs">Ẩn danh</span>
              ),
          } as ColumnType<Feedback>,
        ]
      : []),
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (status: FeedbackStatus, record) => (
        <div className="flex flex-col gap-1">
          <Tag color={STATUS_COLORS[status]} className="m-0 w-fit">
            {status}
          </Tag>
          {record.replies && record.replies.length > 0 && (
            <Tag color="cyan" className="m-0 w-fit flex items-center gap-1">
              <MessageSquare size={10} /> {record.replies.length}
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Tạo lúc',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 150,
      render: (date: string | Date | undefined) => (
        <span className="text-xs text-gray-500">{date ? formatDate(date as unknown as string) : ''}</span>
      ),
    },
  ];

  return (
    <Table
      columns={columns}
      dataSource={data}
      loading={loading}
      rowKey={(record) => (record._id as string) || `${record.userId}-${record.createdAt}`}
      pagination={false}
      locale={{ emptyText }}
      onRow={(record) => ({
        onClick: () => onSelect(record),
        className: 'cursor-pointer',
      })}
      scroll={{ x: 800 }}
      size="middle"
    />
  );
};

export default FeedbackList;

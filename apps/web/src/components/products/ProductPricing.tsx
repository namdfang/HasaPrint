import React from 'react';
import { Table, type TableColumnsType } from '@/components/compat';
import { Crown } from '@/components/icons';

interface DataType {
  key: React.Key;
  color?: string;
  size: string;
  style: string;
  titanium: string;
  platinum: string;
  diamond: string;
  children?: DataType[];
}
const titleColumn = (title: string, color?: string) => {
  return (
    <div className="flex items-center gap-2">
      <span
        className="w-[27px] h-[27px] rounded-full text-white flex items-center justify-center"
        style={{ backgroundColor: color }}
      >
        <Crown size={18} />
      </span>
      {title}
    </div>
  );
};

const columns: TableColumnsType<DataType> = [
  {
    title: 'Color',
    dataIndex: 'color',
    key: 'color',
  },
  {
    title: 'Size',
    dataIndex: 'size',
    key: 'size',
  },
  {
    title: 'Style',
    dataIndex: 'style',
    key: 'style',
  },
  {
    title: titleColumn('Titanium', '#C6C1F0'),
    key: 'titanium',
    dataIndex: 'titanium',
  },
  {
    title: titleColumn('Platinum', '#B1CDE6'),
    key: 'platinum',
    dataIndex: 'platinum',
  },
  {
    title: titleColumn('Diamond', '#FCCB73'),
    key: 'diamond',
    dataIndex: 'diamond',
  },
];

const data: DataType[] = [
  {
    key: 1,
    color: 'Grey Black',
    size: '7 Size',
    style: '3 Style',
    titanium: '$11.45 - $19.45',
    platinum: '$11.20 - $19.20',
    diamond: '$10.95 - $18.95',
    children: [
      {
        key: 11,
        size: 'Xs',
        style: 'Front',
        titanium: '$11.45',
        platinum: '$11.20',
        diamond: '$10.95',
      },
      {
        key: 12,
        size: 'Xs',
        style: 'Bothsides',
        titanium: '$16.45',
        platinum: '$16.20',
        diamond: '$15.95',
      },
      {
        key: 13,
        size: 'M',
        style: 'Front',
        titanium: '$11.45',
        platinum: '$11.20',
        diamond: '$10.95',
      },
      {
        key: 14,
        size: 'Xs',
        style: 'Back',
        titanium: '$11.45',
        platinum: '$11.20',
        diamond: '$10.95',
      },
    ],
  },
  {
    key: 2,
    color: 'White Black',
    size: '7 Size',
    style: '3 Style',
    titanium: '$11.45 - $19.45',
    platinum: '$11.20 - $19.20',
    diamond: '$10.95 - $18.95',
    children: [
      {
        key: 21,
        size: 'Xs',
        style: 'Front',
        titanium: '$11.45',
        platinum: '$11.20',
        diamond: '$10.95',
      },
      {
        key: 22,
        size: 'Xs',
        style: 'Bothsides',
        titanium: '$16.45',
        platinum: '$16.20',
        diamond: '$15.95',
      },
      {
        key: 23,
        size: 'M',
        style: 'Front',
        titanium: '$11.45',
        platinum: '$11.20',
        diamond: '$10.95',
      },
      {
        key: 24,
        size: 'Xs',
        style: 'Back',
        titanium: '$11.45',
        platinum: '$11.20',
        diamond: '$10.95',
      },
    ],
  },
];

const ProductPricing = () => {
  return (
    <>
      <Table columns={columns} dataSource={data} />
    </>
  );
};

export default ProductPricing;

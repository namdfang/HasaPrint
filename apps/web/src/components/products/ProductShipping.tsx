import React from 'react';
import { Table } from '@/components/compat';
import type { TableColumnsType } from '@/components/compat';

interface DataType {
  key: React.Key;
  color?: string;
  size: string;
  style: string;
  firstItem: string;
  additionalItem: string;
  shippingTime: string;
  quantityBreak: number;
  shippingTo: string;
  children?: DataType[];
}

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
    title: 'First item',
    key: 'firstItem',
    dataIndex: 'firstItem',
    align: 'center',
  },
  {
    title: 'Additional item',
    key: 'additionalItem',
    dataIndex: 'additionalItem',
    align: 'center',
  },
  {
    title: 'Shipping time',
    key: 'shippingTime',
    dataIndex: 'shippingTime',
    align: 'center',
  },
  {
    title: 'Quantity Break',
    key: 'quantityBreak',
    dataIndex: 'quantityBreak',
    align: 'center',
  },
  {
    title: 'Shipping to',
    key: 'shippingTo',
    dataIndex: 'shippingTo',
  },
];

const data: DataType[] = [
  {
    key: 1,
    color: 'Grey Black',
    size: '7 Size',
    style: '3 Style',
    firstItem: '$5.99 - $5.99',
    additionalItem: '$1.50 - $1.50',
    shippingTime: '3 - 5 days',
    quantityBreak: 1,
    shippingTo: 'US',
    children: [
      {
        key: 11,
        size: 'Xs',
        style: 'Front',
        firstItem: '$5.99',
        additionalItem: '$1.50',
        shippingTime: '3 - 5 days',
        quantityBreak: 1,
        shippingTo: 'US',
      },
      {
        key: 12,
        size: 'Xs',
        style: 'Bothsides',
        firstItem: '$5.99',
        additionalItem: '$1.50',
        shippingTime: '3 - 5 days',
        quantityBreak: 1,
        shippingTo: 'US',
      },
      {
        key: 13,
        size: 'M',
        style: 'Front',
        firstItem: '$5.99',
        additionalItem: '$1.50',
        shippingTime: '3 - 5 days',
        quantityBreak: 1,
        shippingTo: 'US',
      },
      {
        key: 14,
        size: 'Xs',
        style: 'Back',
        firstItem: '$5.99',
        additionalItem: '$1.50',
        shippingTime: '3 - 5 days',
        quantityBreak: 1,
        shippingTo: 'US',
      },
    ],
  },
  {
    key: 2,
    color: 'White Black',
    size: '7 Size',
    style: '3 Style',
    firstItem: '$5.99 - $5.99',
    additionalItem: '$1.50 - $1.50',
    shippingTime: '3 - 5 days',
    quantityBreak: 1,
    shippingTo: 'US',
    children: [
      {
        key: 21,
        size: 'Xs',
        style: 'Front',
        firstItem: '$5.99',
        additionalItem: '$1.50',
        shippingTime: '3 - 5 days',
        quantityBreak: 1,
        shippingTo: 'US',
      },
      {
        key: 22,
        size: 'Xs',
        style: 'Bothsides',
        firstItem: '$5.99',
        additionalItem: '$1.50',
        shippingTime: '3 - 5 days',
        quantityBreak: 1,
        shippingTo: 'US',
      },
      {
        key: 23,
        size: 'M',
        style: 'Front',
        firstItem: '$5.99',
        additionalItem: '$1.50',
        shippingTime: '3 - 5 days',
        quantityBreak: 1,
        shippingTo: 'US',
      },
    ],
  },
];

const ProductShipping: React.FC = () => {
  return (
    <>
      <Table columns={columns} dataSource={data} />
    </>
  );
};

export default ProductShipping;

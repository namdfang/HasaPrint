import React, { useEffect } from 'react';
import { ImageOff } from '@/components/icons';
import { Table } from '@/components/compat';
import i18n from '@/i18n';
import { handleAxiosError } from '../../../utils';
import { RepositoryRemote } from '../../../services';

interface TopSellingProduct {
  productId: string;
  productName: string;
  categoryName: string;
  productImage?: string | null;
  totalItems: number;
  totalQuantity: number;
  totalRevenue: number;
}

const ProductThumb: React.FC<{ src?: string | null; name: string }> = ({ src, name }) => {
  const [errored, setErrored] = React.useState(false);
  const showImg = !!src && !errored;

  return (
    <div className="flex items-center gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-surface-border bg-surface-subtle">
        {showImg ? (
          <img
            src={src as string}
            alt={name}
            loading="lazy"
            onError={() => setErrored(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <ImageOff className="h-4 w-4 text-ink-tertiary" />
        )}
      </div>
      <span className="min-w-0 truncate font-medium text-ink-primary">{name}</span>
    </div>
  );
};

const num = (v: number) => v.toLocaleString('en-US');
const money = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const getColumns = () => [
  {
    title: i18n.t('dashboard.top.product'),
    dataIndex: 'productName',
    key: 'product',
    render: (_: string, record: TopSellingProduct) => (
      <ProductThumb src={record.productImage} name={record.productName} />
    ),
  },
  {
    title: i18n.t('dashboard.top.category'),
    dataIndex: 'categoryName',
    key: 'categoryName',
    render: (text: string) => <span className="text-ink-secondary">{text}</span>,
  },
  {
    title: i18n.t('dashboard.top.items'),
    dataIndex: 'totalItems',
    key: 'totalItems',
    align: 'right' as const,
    sorter: (a: TopSellingProduct, b: TopSellingProduct) => a.totalItems - b.totalItems,
    render: (v: number) => <span className="tabular-nums">{num(v)}</span>,
  },
  {
    title: i18n.t('dashboard.top.quantity'),
    dataIndex: 'totalQuantity',
    key: 'totalQuantity',
    align: 'right' as const,
    sorter: (a: TopSellingProduct, b: TopSellingProduct) => a.totalQuantity - b.totalQuantity,
    render: (v: number) => <span className="tabular-nums">{num(v)}</span>,
  },
  {
    title: i18n.t('dashboard.top.revenue'),
    dataIndex: 'totalRevenue',
    key: 'totalRevenue',
    align: 'right' as const,
    sorter: (a: TopSellingProduct, b: TopSellingProduct) => a.totalRevenue - b.totalRevenue,
    render: (v: number) => <span className="font-semibold tabular-nums text-ink-primary">{money(v)}</span>,
  },
];

const TopSellingProductsTable: React.FC<{ query: string }> = ({ query }) => {
  const [data, setData] = React.useState<TopSellingProduct[]>([]);

  const fetchTopSellingProducts = async () => {
    try {
      const response = await RepositoryRemote.order.getTopSellingProducts(query);
      setData(response.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    fetchTopSellingProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return <Table columns={getColumns()} dataSource={data} rowKey="productId" pagination={false} />;
};

export default TopSellingProductsTable;

import React, { useCallback, useEffect, useState } from 'react';
import { Button, Tag, Table, Popconfirm } from '@/components/compat';
import { toast } from 'sonner';
import type { TableProps } from '@/components/compat';
import { Plus, Trash2, SlidersHorizontal } from '@/components/icons';

import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';
import SelectVariantModal from './SelectVariantModal';
import ModifierPriceModal from './ModifierPriceModal';

interface PriceGroupItemTableProps {
  groupId: string;
  groupName: string;
}

const PriceGroupItemTable: React.FC<PriceGroupItemTableProps> = ({ groupId, groupName }) => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [openAddModal, setOpenAddModal] = useState(false);
  const [openModifierModal, setOpenModifierModal] = useState(false);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.pricing.getPriceGroupItems(groupId, `?page=${page}&limit=20`);
      setItems(resp?.data?.data || []);
      setTotal(resp?.data?.total || 0);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  }, [groupId, page]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleDelete = async (itemId: string) => {
    try {
      await RepositoryRemote.pricing.deletePriceGroupItem(groupId, itemId);
      toast.success('Item removed from group');
      fetchItems();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleAddVariants = async (
    selectedItems: Array<{ variantId: string; productId: string; providerId?: string; price: number; shippingFee?: number; extraItemFee?: number }>,
  ) => {
    try {
      await RepositoryRemote.pricing.bulkUpsertPriceGroupItems(groupId, { items: selectedItems });
      toast.success(`${selectedItems.length} variant prices added to ${groupName}`);
      setOpenAddModal(false);
      fetchItems();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const columns: TableProps<any>['columns'] = [
    {
      title: 'Product',
      key: 'product',
      render: (_, record) => (
        <span className="font-medium">{record.product?.title || record.product?.name || record.productId}</span>
      ),
    },
    {
      title: 'Provider',
      key: 'provider',
      width: 120,
      render: (_, record) => (
        <span className="text-gray-500">{record.provider?.name || '—'}</span>
      ),
    },
    {
      title: 'Variant',
      key: 'variant',
      render: (_, record) => (
        <div>
          <span>{record.variant?.title || record.variant?.name || record.variant?.sku || record.variantId}</span>
          {record.variant?.options?.length > 0 && (
            <div className="flex gap-1 mt-1">
              {(record.variant.options || []).map((opt: string, idx: number) => (
                <Tag key={idx} className="text-xs">
                  {opt}
                </Tag>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Default Price',
      key: 'defaultPrice',
      align: 'right',
      render: (_, record) => (
        <span className="text-gray-400">${record.variant?.price?.toFixed(2) || '—'}</span>
      ),
    },
    {
      title: 'Group Price',
      dataIndex: 'price',
      key: 'price',
      align: 'right',
      render: (price: number) => <span className="font-semibold text-green-600">${price.toFixed(2)}</span>,
    },
    {
      title: 'Shipping',
      dataIndex: 'shippingFee',
      key: 'shippingFee',
      align: 'right',
      render: (fee?: number) => (fee !== undefined ? `$${fee.toFixed(2)}` : '—'),
    },
    {
      title: 'Extra Item',
      dataIndex: 'extraItemFee',
      key: 'extraItemFee',
      align: 'right',
      render: (fee?: number) => (fee !== undefined ? `$${fee.toFixed(2)}` : '—'),
    },
    {
      title: '',
      width: 50,
      align: 'center',
      render: (_, record) => (
        <Popconfirm
          title="Remove this variant price?"
          onConfirm={() => handleDelete(record._id)}
          okText="Remove"
          okType="danger"
        >
          <span className="cursor-pointer text-red-400 hover:text-red-600">
            <Trash2 size={15} />
          </span>
        </Popconfirm>
      ),
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-gray-600">
          Variant Prices ({total})
        </h4>
        <div className="flex items-center gap-2">
          <Button
            size="small"
            onClick={() => setOpenModifierModal(true)}
            className="flex items-center gap-1"
          >
            <SlidersHorizontal size={13} /> Modifier Prices
          </Button>
          <Button
            type="dashed"
            size="small"
            onClick={() => setOpenAddModal(true)}
            className="flex items-center gap-1"
          >
            <Plus size={14} /> Add Variant Prices
          </Button>
        </div>
      </div>

      <Table
        columns={columns}
        dataSource={items}
        loading={loading}
        pagination={
          total > 20
            ? {
                current: page,
                total,
                pageSize: 20,
                onChange: (p) => setPage(p),
                size: 'small',
              }
            : false
        }
        rowKey="_id"
        size="small"
      />

      <SelectVariantModal
        open={openAddModal}
        onClose={() => setOpenAddModal(false)}
        onSubmit={handleAddVariants}
        title={`Add Variant Prices to "${groupName}"`}
      />

      <ModifierPriceModal
        open={openModifierModal}
        onClose={() => setOpenModifierModal(false)}
        scope="group"
        ownerId={groupId}
        ownerName={groupName}
        onSaved={fetchItems}
      />
    </div>
  );
};

export default PriceGroupItemTable;

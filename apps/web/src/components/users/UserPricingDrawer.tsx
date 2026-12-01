import React, { useCallback, useEffect, useState } from 'react';
import { Tag, Button, Table, Drawer, Select, Popconfirm, Divider } from '@/components/compat';
import { toast } from 'sonner';
import type { TableProps } from '@/components/compat';
import { Plus, Trash2 } from '@/components/icons';

import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';
import SelectVariantModal from '../pricing/SelectVariantModal';

interface UserPricingDrawerProps {
  userId: string;
  userName: string;
  userEmail: string;
  currentPriceGroupIds?: string[];
  isOpen: boolean;
  onClose: () => void;
  onReloadUser: () => void;
}

const UserPricingDrawer: React.FC<UserPricingDrawerProps> = ({
  userId,
  userName,
  userEmail,
  currentPriceGroupIds,
  isOpen,
  onClose,
  onReloadUser,
}) => {
  const [priceGroups, setPriceGroups] = useState<any[]>([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>(currentPriceGroupIds || []);
  const [overrides, setOverrides] = useState<any[]>([]);
  const [loadingOverrides, setLoadingOverrides] = useState(false);
  const [openAddModal, setOpenAddModal] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedGroupIds(currentPriceGroupIds || []);
      fetchPriceGroups();
      fetchOverrides();
    }
  }, [isOpen, userId]);

  const fetchPriceGroups = async () => {
    try {
      const resp = await RepositoryRemote.pricing.getPriceGroups('?limit=100');
      setPriceGroups(resp?.data?.data || []);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchOverrides = useCallback(async () => {
    setLoadingOverrides(true);
    try {
      const resp = await RepositoryRemote.pricing.getCustomerPrices(`?userId=${userId}&limit=100`);
      setOverrides(resp?.data?.data || []);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoadingOverrides(false);
  }, [userId]);

  const handleGroupChange = async (groupIds: string[]) => {
    setSelectedGroupIds(groupIds);
    try {
      await RepositoryRemote.pricing.assignUserToGroups(userId, { groupIds });
      toast.success(groupIds.length > 0 ? 'Price groups updated' : 'All price groups removed');
      onReloadUser();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleDeleteOverride = async (id: string) => {
    try {
      await RepositoryRemote.pricing.deleteCustomerPrice(id);
      toast.success('Override removed');
      fetchOverrides();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleAddOverrides = async (
    items: Array<{ variantId: string; productId: string; providerId?: string; price: number; shippingFee?: number; extraItemFee?: number }>,
  ) => {
    try {
      const itemsWithUser = items.map((item) => ({ ...item, userId }));
      await RepositoryRemote.pricing.bulkUpsertCustomerPrices({ items: itemsWithUser });
      toast.success(`${items.length} price overrides saved`);
      setOpenAddModal(false);
      fetchOverrides();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const overrideColumns: TableProps<any>['columns'] = [
    {
      title: 'Product',
      key: 'product',
      render: (_, record) => <span className="font-medium">{record.product?.title || record.product?.name || record.productId}</span>,
    },
    {
      title: 'Provider',
      key: 'provider',
      width: 100,
      render: (_, record) => (
        <span className="text-gray-500 text-xs">{record.provider?.name || '—'}</span>
      ),
    },
    {
      title: 'Variant',
      key: 'variant',
      render: (_, record) => (
        <div>
          <span>{record.variant?.title || record.variant?.name || record.variant?.sku || record.variantId}</span>
          {record.variant?.options?.length > 0 && (
            <div className="flex gap-1 mt-1 flex-wrap">
              {(record.variant.options || []).map((opt: string, idx: number) => (
                <Tag key={idx} className="text-xs">{opt}</Tag>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Default',
      key: 'defaultPrice',
      align: 'right',
      width: 80,
      render: (_, record) => (
        <span className="text-gray-400 line-through">${record.variant?.price?.toFixed(2) || '—'}</span>
      ),
    },
    {
      title: 'Price',
      dataIndex: 'price',
      key: 'price',
      align: 'right',
      width: 80,
      render: (price: number) => <span className="font-semibold text-green-600">${price.toFixed(2)}</span>,
    },
    {
      title: 'Note',
      dataIndex: 'note',
      key: 'note',
      ellipsis: true,
      width: 120,
    },
    {
      title: '',
      width: 40,
      align: 'center',
      render: (_, record) => (
        <Popconfirm
          title="Remove this override?"
          onConfirm={() => handleDeleteOverride(record._id)}
          okText="Remove"
          okType="danger"
        >
          <span className="cursor-pointer text-red-400 hover:text-red-600">
            <Trash2 size={14} />
          </span>
        </Popconfirm>
      ),
    },
  ];

  const selectedGroups = priceGroups.filter((g) => selectedGroupIds.includes(g._id));

  return (
    <>
      <Drawer
        title={
          <div>
            <div className="font-semibold">{userName}</div>
            <div className="text-xs text-gray-400 font-normal">{userEmail}</div>
          </div>
        }
        placement="right"
        width={680}
        onClose={onClose}
        open={isOpen}
      >
        {/* Price Group Assignment */}
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-gray-600 mb-2">Price Groups</h3>
          <Select
            mode="multiple"
            placeholder="Assign price groups..."
            allowClear
            showSearch
            optionFilterProp="label"
            value={selectedGroupIds}
            onChange={handleGroupChange}
            options={priceGroups.map((g: any) => ({
              label: `${g.name} (${g.code})`,
              value: g._id,
            }))}
            className="w-full"
          />
          {selectedGroups.length > 0 && (
            <div className="flex gap-1 mt-2 flex-wrap">
              {selectedGroups.map((g) => (
                <Tag key={g._id} color="blue" className="text-xs">
                  {g.name}
                </Tag>
              ))}
            </div>
          )}
          {selectedGroups.length > 1 && (
            <p className="text-xs text-gray-400 mt-1">
              When multiple groups match, the lowest price is used.
            </p>
          )}
        </div>

        <Divider />

        {/* Customer Price Overrides */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-600">
              Customer Price Overrides ({overrides.length})
            </h3>
            <Button
              type="dashed"
              size="small"
              onClick={() => setOpenAddModal(true)}
              className="flex items-center gap-1"
            >
              <Plus size={14} /> Add Override
            </Button>
          </div>

          <Table
            columns={overrideColumns}
            dataSource={overrides}
            loading={loadingOverrides}
            pagination={false}
            rowKey="_id"
            size="small"
          />

          {overrides.length === 0 && !loadingOverrides && (
            <p className="text-center text-gray-400 py-4 text-sm">
              No custom price overrides for this user
            </p>
          )}
        </div>

        <Divider />

        <div className="text-xs text-gray-400">
          <p className="font-medium mb-1">Price Resolution Priority:</p>
          <ol className="list-decimal list-inside space-y-0.5">
            <li>Customer Price Override (per-user, per-variant)</li>
            <li>Price Group Price (lowest price across all assigned groups)</li>
            <li>Default variant price</li>
          </ol>
        </div>
      </Drawer>

      <SelectVariantModal
        open={openAddModal}
        onClose={() => setOpenAddModal(false)}
        onSubmit={handleAddOverrides}
        title={`Add Price Overrides for ${userName}`}
        userId={userId}
      />
    </>
  );
};

export default UserPricingDrawer;

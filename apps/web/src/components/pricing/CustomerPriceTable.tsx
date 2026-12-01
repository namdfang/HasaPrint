import React, { useEffect, useMemo, useState } from 'react';
import { Button, Tag, InputNumber, Popconfirm, Select, Table } from '@/components/compat';
import type { TableProps } from '@/components/compat';
import { toast } from 'sonner';
import { Plus, Trash2, Save, ChevronDown, ChevronUp, SlidersHorizontal } from '@/components/icons';

import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

type PriceEditField = 'price' | 'shippingFee' | 'extraItemFee';

interface EditValues {
  price: number;
  shippingFee?: number;
  extraItemFee?: number;
}

interface VariantSubTableProps {
  variants: VariantOverride[];
  userId: string;
  editedValues: Map<string, EditValues>;
  savingIds: Set<string>;
  handlePriceChange: (overrideId: string, field: PriceEditField, value: number | null, original: VariantOverride) => void;
  handleSave: (override: VariantOverride, userId: string) => void;
  handleDelete: (id: string) => void;
  isEdited: (overrideId: string, original: VariantOverride) => boolean;
  onBulkSave: (overrides: VariantOverride[], userId: string) => Promise<void>;
}

const VariantSubTable: React.FC<VariantSubTableProps> = ({
  variants,
  userId,
  editedValues,
  savingIds,
  handlePriceChange,
  handleSave,
  handleDelete,
  isEdited,
  onBulkSave,
}) => {
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [showBatchEdit, setShowBatchEdit] = useState(false);
  const [batchValues, setBatchValues] = useState<{ price: number | null; shippingFee: number | null; extraItemFee: number | null }>({
    price: null,
    shippingFee: null,
    extraItemFee: null,
  });
  const [bulkSaving, setBulkSaving] = useState(false);
  const [optionNames, setOptionNames] = useState<string[]>([]);
  const [optionFilters, setOptionFilters] = useState<Record<string, string>>({});

  const productId = variants[0]?.productId;

  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    (async () => {
      try {
        const resp = await RepositoryRemote.catalog.productDetail(productId);
        const names: string[] = Array.isArray(resp?.data?.data?.optionNames) ? resp.data.data.optionNames : [];
        if (cancelled) return;
        setOptionNames(names);
        setOptionFilters(names.reduce((acc, n) => ({ ...acc, [n]: 'All' }), {} as Record<string, string>));
      } catch (error) {
        handleAxiosError(error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [productId]);

  const optionValuesByName = useMemo(() => {
    const result: Record<string, string[]> = {};
    optionNames.forEach((name, idx) => {
      const values = new Set<string>();
      variants.forEach((v) => {
        const val = v.variantOptions?.[idx];
        if (val) values.add(val);
      });
      result[name] = Array.from(values);
    });
    return result;
  }, [variants, optionNames]);

  const variantMatchesOptionFilters = (v: VariantOverride): boolean => {
    return optionNames.every((name, idx) => {
      const filterVal = optionFilters[name];
      if (!filterVal || filterVal === 'All') return true;
      return v.variantOptions?.[idx] === filterVal;
    });
  };

  const handleBatchApply = () => {
    const hasValue = batchValues.price !== null || batchValues.shippingFee !== null || batchValues.extraItemFee !== null;
    if (!hasValue) {
      toast.warning('Please enter at least one value to apply');
      return;
    }
    const targetVariants = variants.filter((v) => variantMatchesOptionFilters(v));
    if (targetVariants.length === 0) {
      toast.warning('No variants match the option filters');
      return;
    }
    targetVariants.forEach((v) => {
      if (batchValues.price !== null) handlePriceChange(v._id, 'price', batchValues.price, v);
      if (batchValues.shippingFee !== null) handlePriceChange(v._id, 'shippingFee', batchValues.shippingFee, v);
      if (batchValues.extraItemFee !== null) handlePriceChange(v._id, 'extraItemFee', batchValues.extraItemFee, v);
    });
    const targetIds = targetVariants.map((v) => v._id);
    setSelectedKeys((prev) => Array.from(new Set([...prev, ...targetIds])));
    toast.success(`Applied to ${targetVariants.length} variants`);
  };

  const handleSaveSelected = async () => {
    const toSave = variants.filter((v) => selectedKeys.includes(v._id) && isEdited(v._id, v));
    if (toSave.length === 0) {
      toast.warning('No edited selections to save');
      return;
    }
    setBulkSaving(true);
    try {
      await onBulkSave(toSave, userId);
      setSelectedKeys([]);
    } finally {
      setBulkSaving(false);
    }
  };

  const variantColumns: TableProps<VariantOverride>['columns'] = [
    {
      title: 'Provider',
      key: 'provider',
      width: 120,
      render: (_, record) => <span className="text-gray-500">{record.providerName}</span>,
    },
    {
      title: 'Variant',
      key: 'variant',
      render: (_, record) => (
        <div>
          <span>{record.variantTitle}</span>
          {record.variantOptions.length > 0 && (
            <div className="flex gap-1 mt-1 flex-wrap">
              {record.variantOptions.map((opt, idx) => (
                <Tag key={idx} className="text-xs">{opt}</Tag>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'SKU',
      key: 'sku',
      width: 100,
      render: (_, record) => <span className="text-xs text-gray-400">{record.variantSku || '—'}</span>,
    },
    {
      title: 'Default',
      key: 'defaultPrice',
      align: 'right',
      width: 90,
      render: (_, record) => <span className="text-gray-400">${record.defaultPrice?.toFixed(2)}</span>,
    },
    {
      title: 'Override Price',
      key: 'price',
      width: 120,
      render: (_, record) => {
        const edited = editedValues.get(record._id);
        return (
          <InputNumber
            min={0.01}
            max={10000}
            step={0.01}
            value={edited?.price ?? record.price}
            onChange={(val) => handlePriceChange(record._id, 'price', val, record)}
            prefix="$"
            size="small"
            className="w-full"
          />
        );
      },
    },
    {
      title: 'Shipping',
      key: 'shippingFee',
      width: 120,
      render: (_, record) => {
        const edited = editedValues.get(record._id);
        return (
          <InputNumber
            min={0}
            max={10000}
            step={0.01}
            value={edited?.shippingFee ?? record.shippingFee}
            onChange={(val) => handlePriceChange(record._id, 'shippingFee', val, record)}
            prefix="$"
            size="small"
            placeholder="—"
            className="w-full"
          />
        );
      },
    },
    {
      title: 'Extra Item',
      key: 'extraItemFee',
      width: 120,
      render: (_, record) => {
        const edited = editedValues.get(record._id);
        return (
          <InputNumber
            min={0}
            max={10000}
            step={0.01}
            value={edited?.extraItemFee ?? record.extraItemFee}
            onChange={(val) => handlePriceChange(record._id, 'extraItemFee', val, record)}
            prefix="$"
            size="small"
            placeholder="—"
            className="w-full"
          />
        );
      },
    },
    {
      title: '',
      width: 80,
      align: 'center',
      render: (_, record) => (
        <div className="flex items-center gap-2">
          {isEdited(record._id, record) && (
            <span
              className="cursor-pointer text-blue-500 hover:text-blue-700"
              onClick={() => handleSave(record, userId)}
            >
              {savingIds.has(record._id) ? '...' : <Save size={15} />}
            </span>
          )}
          <Popconfirm
            title="Delete this override?"
            onConfirm={() => handleDelete(record._id)}
            okText="Delete"
            okType="danger"
          >
            <span className="cursor-pointer text-red-400 hover:text-red-600">
              <Trash2 size={15} />
            </span>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="mb-3 flex gap-2 items-center flex-wrap">
        <Button
          size="small"
          onClick={() => setShowBatchEdit(!showBatchEdit)}
          className="flex items-center gap-1"
        >
          Batch Edit {showBatchEdit ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </Button>
        {selectedKeys.length > 0 && (
          <Button
            size="small"
            type="primary"
            loading={bulkSaving}
            onClick={handleSaveSelected}
            icon={<Save size={13} />}
          >
            Save Selected ({selectedKeys.length})
          </Button>
        )}
      </div>

      {showBatchEdit && (
        <div className="flex gap-2 mb-3 flex-wrap items-end p-3 bg-gray-50 rounded-lg">
          {optionNames.map((name) => {
            const values = optionValuesByName[name] || [];
            const options = [
              { label: `All - ${name}`, value: 'All' },
              ...values.map((v) => ({ label: v, value: v })),
            ];
            return (
              <div key={name}>
                <label className="block text-xs text-gray-500 mb-1">{name}</label>
                <Select
                  size="small"
                  className="w-[120px]"
                  value={optionFilters[name] || 'All'}
                  onChange={(val) => setOptionFilters((prev) => ({ ...prev, [name]: val }))}
                  options={options}
                  showSearch
                  optionFilterProp="label"
                />
              </div>
            );
          })}
          <div>
            <label className="block text-xs text-gray-500 mb-1">Price</label>
            <InputNumber
              min={0.01}
              max={10000}
              step={0.01}
              prefix="$"
              size="small"
              placeholder="Price"
              className="w-[110px]"
              value={batchValues.price}
              onChange={(val) => setBatchValues((prev) => ({ ...prev, price: val }))}
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Shipping Fee</label>
            <InputNumber
              min={0}
              max={10000}
              step={0.01}
              prefix="$"
              size="small"
              placeholder="Shipping"
              className="w-[110px]"
              value={batchValues.shippingFee}
              onChange={(val) => setBatchValues((prev) => ({ ...prev, shippingFee: val }))}
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Extra Item Fee</label>
            <InputNumber
              min={0}
              max={10000}
              step={0.01}
              prefix="$"
              size="small"
              placeholder="Extra Item"
              className="w-[110px]"
              value={batchValues.extraItemFee}
              onChange={(val) => setBatchValues((prev) => ({ ...prev, extraItemFee: val }))}
            />
          </div>
          <Button type="primary" ghost size="small" onClick={handleBatchApply}>
            Apply
          </Button>
        </div>
      )}

      <Table
        columns={variantColumns}
        dataSource={variants}
        rowKey="_id"
        size="small"
        pagination={{
          defaultPageSize: 10,
          showSizeChanger: true,
          pageSizeOptions: ['10', '20', '50'],
          showTotal: (total) => `Total ${total} variants`,
          size: 'small',
        }}
        rowSelection={{
          type: 'checkbox',
          selectedRowKeys: selectedKeys,
          onChange: (keys) => setSelectedKeys(keys as string[]),
        }}
      />
    </div>
  );
};

interface CustomerPriceTableProps {
  data: any[];
  loading: boolean;
  reloadData: () => void;
  onAddOverrides: (userId: string, userName: string) => void;
  onEditModifiers: (userId: string, userName: string) => void;
}

interface GroupedUser {
  userId: string;
  userName: string;
  userEmail: string;
  products: GroupedProduct[];
  totalOverrides: number;
}

interface GroupedProduct {
  productId: string;
  productTitle: string;
  variants: VariantOverride[];
}

interface VariantOverride {
  _id: string;
  variantId: string;
  productId: string;
  providerId: string;
  providerName: string;
  variantTitle: string;
  variantSku: string;
  variantOptions: string[];
  defaultPrice: number;
  price: number;
  shippingFee?: number;
  extraItemFee?: number;
}

function groupByUser(data: any[]): GroupedUser[] {
  const userMap = new Map<string, GroupedUser>();

  for (const item of data) {
    const userId = item.userId;
    if (!userMap.has(userId)) {
      userMap.set(userId, {
        userId,
        userName: item.user?.fullName || '—',
        userEmail: item.user?.email || '',
        products: [],
        totalOverrides: 0,
      });
    }

    const userGroup = userMap.get(userId)!;
    userGroup.totalOverrides++;

    let productGroup = userGroup.products.find((p) => p.productId === item.productId);
    if (!productGroup) {
      productGroup = {
        productId: item.productId,
        productTitle: item.product?.title || item.product?.name || item.productId,
        variants: [],
      };
      userGroup.products.push(productGroup);
    }

    productGroup.variants.push({
      _id: item._id,
      variantId: item.variantId,
      productId: item.productId,
      providerId: item.providerId,
      providerName: item.provider?.name || '—',
      variantTitle: item.variant?.title || item.variant?.name || item.variant?.sku || item.variantId,
      variantSku: item.variant?.sku || '',
      variantOptions: item.variant?.options || [],
      defaultPrice: item.variant?.price || 0,
      price: item.price,
      shippingFee: item.shippingFee,
      extraItemFee: item.extraItemFee,
    });
  }

  return Array.from(userMap.values());
}

const CustomerPriceTable: React.FC<CustomerPriceTableProps> = ({ data, loading, reloadData, onAddOverrides, onEditModifiers }) => {
  const groupedUsers = useMemo(() => groupByUser(data), [data]);
  const [editedValues, setEditedValues] = useState<Map<string, { price: number; shippingFee?: number; extraItemFee?: number }>>(new Map());
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());

  const handlePriceChange = (overrideId: string, field: PriceEditField, value: number | null, original: VariantOverride) => {
    setEditedValues((prev) => {
      const next = new Map(prev);
      const current = next.get(overrideId) || {
        price: original.price,
        shippingFee: original.shippingFee,
        extraItemFee: original.extraItemFee,
      };
      next.set(overrideId, { ...current, [field]: value });
      return next;
    });
  };

  const isEdited = (overrideId: string, original: VariantOverride) => {
    const edited = editedValues.get(overrideId);
    if (!edited) return false;
    return (
      edited.price !== original.price ||
      edited.shippingFee !== original.shippingFee ||
      edited.extraItemFee !== original.extraItemFee
    );
  };

  const handleSave = async (override: VariantOverride, userId: string) => {
    const edited = editedValues.get(override._id);
    if (!edited || !edited.price) return;

    setSavingIds((prev) => new Set(prev).add(override._id));
    try {
      await RepositoryRemote.pricing.upsertCustomerPrice({
        userId,
        variantId: override.variantId,
        productId: override.productId,
        providerId: override.providerId,
        price: edited.price,
        shippingFee: edited.shippingFee,
        extraItemFee: edited.extraItemFee,
      });
      toast.success('Price updated');
      setEditedValues((prev) => {
        const next = new Map(prev);
        next.delete(override._id);
        return next;
      });
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
    setSavingIds((prev) => {
      const next = new Set(prev);
      next.delete(override._id);
      return next;
    });
  };

  const handleDelete = async (id: string) => {
    try {
      await RepositoryRemote.pricing.deleteCustomerPrice(id);
      toast.success('Override deleted');
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleDeleteProduct = async (productVariants: VariantOverride[]) => {
    try {
      const ids = productVariants.map((v) => v._id);
      await RepositoryRemote.pricing.bulkDeleteCustomerPrices({ ids });
      toast.success(`${ids.length} overrides deleted`);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleBulkSave = async (overrides: VariantOverride[], userId: string) => {
    try {
      const items = overrides.map((o) => {
        const edited = editedValues.get(o._id);
        return {
          userId,
          variantId: o.variantId,
          productId: o.productId,
          providerId: o.providerId,
          price: edited?.price ?? o.price,
          shippingFee: edited?.shippingFee ?? o.shippingFee,
          extraItemFee: edited?.extraItemFee ?? o.extraItemFee,
        };
      });
      await RepositoryRemote.pricing.bulkUpsertCustomerPrices({ items });
      setEditedValues((prev) => {
        const next = new Map(prev);
        overrides.forEach((o) => next.delete(o._id));
        return next;
      });
      toast.success(`${overrides.length} overrides saved`);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const userColumns: TableProps<GroupedUser>['columns'] = [
    {
      title: 'Customer',
      key: 'user',
      render: (_, record) => (
        <div>
          <div className="font-medium">{record.userName}</div>
          <div className="text-xs text-gray-400">{record.userEmail}</div>
        </div>
      ),
    },
    {
      title: 'Products',
      key: 'products',
      width: 100,
      align: 'center',
      render: (_, record) => <Tag>{record.products.length}</Tag>,
    },
    {
      title: 'Overrides',
      key: 'overrides',
      width: 100,
      align: 'center',
      render: (_, record) => <Tag color="blue">{record.totalOverrides}</Tag>,
    },
    {
      title: '',
      width: 240,
      align: 'right',
      render: (_, record) => (
        <div className="flex items-center justify-end gap-2">
          <Button
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              onEditModifiers(record.userId, record.userName);
            }}
            className="flex items-center gap-1"
          >
            <SlidersHorizontal size={13} /> Modifiers
          </Button>
          <Button
            type="dashed"
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              onAddOverrides(record.userId, record.userName);
            }}
            className="flex items-center gap-1"
          >
            <Plus size={14} /> Add Prices
          </Button>
        </div>
      ),
    },
  ];

  const productColumns: TableProps<GroupedProduct>['columns'] = [
    {
      title: 'Product',
      key: 'product',
      render: (_, record) => <span className="font-medium">{record.productTitle}</span>,
    },
    {
      title: 'Variants',
      key: 'variantCount',
      width: 100,
      align: 'center',
      render: (_, record) => <Tag>{record.variants.length}</Tag>,
    },
    {
      title: '',
      key: 'actions',
      width: 60,
      align: 'center',
      render: (_, record) => (
        <Popconfirm
          title="Delete all overrides for this product?"
          description={`This will remove ${record.variants.length} price override(s).`}
          onConfirm={(e) => {
            e?.stopPropagation();
            handleDeleteProduct(record.variants);
          }}
          onCancel={(e) => e?.stopPropagation()}
          okText="Delete"
          okType="danger"
        >
          <span
            className="cursor-pointer text-red-400 hover:text-red-600 inline-flex"
            onClick={(e) => e.stopPropagation()}
          >
            <Trash2 size={15} />
          </span>
        </Popconfirm>
      ),
    },
  ];

  const renderVariantTable = (variants: VariantOverride[], userId: string) => (
    <VariantSubTable
      variants={variants}
      userId={userId}
      editedValues={editedValues}
      savingIds={savingIds}
      handlePriceChange={handlePriceChange}
      handleSave={handleSave}
      handleDelete={handleDelete}
      isEdited={isEdited}
      onBulkSave={handleBulkSave}
    />
  );

  const renderProductTable = (products: GroupedProduct[], userId: string) => (
    <Table
      columns={productColumns}
      dataSource={products}
      rowKey="productId"
      size="small"
      pagination={false}
      expandable={{
        expandedRowRender: (productRecord) => renderVariantTable(productRecord.variants, userId),
      }}
    />
  );

  return (
    <Table
      columns={userColumns}
      dataSource={groupedUsers}
      loading={loading}
      pagination={false}
      rowKey="userId"
      size="small"
      expandable={{
        expandedRowRender: (userRecord) => renderProductTable(userRecord.products, userRecord.userId),
      }}
    />
  );
};

export default CustomerPriceTable;

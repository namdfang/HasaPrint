import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Modal, Table, Select, InputNumber, Segmented } from '@/components/compat';
import { toast } from 'sonner';
import type { TableProps } from '@/components/compat';
import { ChevronDown, ChevronUp } from '@/components/icons';

import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

type PriceField = 'newPrice' | 'newShippingFee' | 'newExtraItemFee';

interface PriceInputCellProps {
  value?: number;
  variantId: string;
  field: PriceField;
  onChange: (id: string, field: PriceField, val: number | null) => void;
  min?: number;
  placeholder?: string;
}

const PriceInputCell = React.memo<PriceInputCellProps>(({ value, variantId, field, onChange, min = 0, placeholder }) => (
  <InputNumber
    min={min}
    max={10000}
    step={0.01}
    value={value}
    onChange={(val) => onChange(variantId, field, val)}
    prefix="$"
    size="small"
    placeholder={placeholder}
    className="w-full"
  />
));
PriceInputCell.displayName = 'PriceInputCell';

interface SelectVariantModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (items: Array<{
    variantId: string;
    productId: string;
    providerId?: string;
    price: number;
    shippingFee?: number;
    extraItemFee?: number;
  }>) => void;
  title: string;
  userId?: string;
}

interface ProviderInfo {
  providerId: string;
  name: string;
  variants: any[];
}

interface VariantRow {
  _id: string;
  title: string;
  sku: string;
  price: number;
  shippingFee?: number;
  extraItemFee?: number;
  options?: string[];
  productId: string;
  providerId: string;
  newPrice: number;
  newShippingFee?: number;
  newExtraItemFee?: number;
}

const SelectVariantModal: React.FC<SelectVariantModalProps> = ({ open, onClose, onSubmit, title, userId }) => {
  const [products, setProducts] = useState<any[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | undefined>();
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<string | undefined>();
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingVariants, setLoadingVariants] = useState(false);
  const [showBatchEdit, setShowBatchEdit] = useState(false);
  const [batchValues, setBatchValues] = useState<{ price: number | null; shippingFee: number | null; extraItemFee: number | null }>({
    price: null,
    shippingFee: null,
    extraItemFee: null,
  });
  const [optionNames, setOptionNames] = useState<string[]>([]);
  const [optionFilters, setOptionFilters] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      fetchProducts();
      resetState();
    }
  }, [open]);

  const resetState = () => {
    setSelectedProductId(undefined);
    setProviders([]);
    setSelectedProviderId(undefined);
    setVariants([]);
    setSelectedRowKeys([]);
    setShowBatchEdit(false);
    setBatchValues({ price: null, shippingFee: null, extraItemFee: null });
    setOptionNames([]);
    setOptionFilters({});
  };

  const buildInitialOptionFilters = (names: string[]): Record<string, string> =>
    names.reduce((acc, n) => ({ ...acc, [n]: 'All' }), {} as Record<string, string>);

  const fetchProducts = async () => {
    setLoadingProducts(true);
    try {
      const resp = await RepositoryRemote.catalog.getAllProducts('?limit=200');
      setProducts(resp?.data?.data || []);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoadingProducts(false);
  };

  const fetchProductDetail = async (productId: string) => {
    setLoadingVariants(true);
    try {
      const resp = await RepositoryRemote.catalog.productDetail(productId);
      const product = resp?.data?.data;
      const productProviders: ProviderInfo[] = (product?.providers || []).map((p: any) => ({
        providerId: p.providerId,
        name: p.name || 'Unknown Provider',
        variants: p.variants || [],
      }));
      setProviders(productProviders);

      const names: string[] = Array.isArray(product?.optionNames) ? product.optionNames : [];
      setOptionNames(names);
      setOptionFilters(buildInitialOptionFilters(names));

      if (productProviders.length > 0) {
        const firstProvider = productProviders[0];
        setSelectedProviderId(firstProvider.providerId);
        setVariants(mapVariants(firstProvider.variants, productId, firstProvider.providerId));
      }
    } catch (error) {
      handleAxiosError(error);
    }
    setLoadingVariants(false);
  };

  const mapVariants = (rawVariants: any[], productId: string, providerId: string): VariantRow[] => {
    return rawVariants.map((v: any) => ({
      _id: v._id,
      title: v.title || v.name || v.sku,
      sku: v.sku,
      price: v.price,
      shippingFee: v.shippingFee,
      extraItemFee: v.extraItemFee,
      options: v.options,
      productId,
      providerId,
      newPrice: v.price,
      newShippingFee: v.shippingFee,
      newExtraItemFee: v.extraItemFee,
    }));
  };

  const handleProductChange = (productId: string) => {
    setSelectedProductId(productId);
    setSelectedRowKeys([]);
    setProviders([]);
    setSelectedProviderId(undefined);
    setVariants([]);
    setShowBatchEdit(false);
    setBatchValues({ price: null, shippingFee: null, extraItemFee: null });
    if (productId) {
      fetchProductDetail(productId);
    }
  };

  const handleProviderChange = (providerId: string) => {
    setSelectedProviderId(providerId);
    setSelectedRowKeys([]);
    setShowBatchEdit(false);
    setBatchValues({ price: null, shippingFee: null, extraItemFee: null });
    setOptionFilters(buildInitialOptionFilters(optionNames));
    const provider = providers.find((p) => p.providerId === providerId);
    if (provider && selectedProductId) {
      setVariants(mapVariants(provider.variants, selectedProductId, providerId));
    }
  };

  const optionValuesByName = useMemo(() => {
    const result: Record<string, string[]> = {};
    optionNames.forEach((name, idx) => {
      const values = new Set<string>();
      variants.forEach((v) => {
        const val = v.options?.[idx];
        if (val) values.add(val);
      });
      result[name] = Array.from(values);
    });
    return result;
  }, [variants, optionNames]);

  const variantMatchesOptionFilters = (v: VariantRow): boolean => {
    return optionNames.every((name, idx) => {
      const filterVal = optionFilters[name];
      if (!filterVal || filterVal === 'All') return true;
      return v.options?.[idx] === filterVal;
    });
  };

  const handlePriceChange = useCallback((variantId: string, field: PriceField, value: number | null) => {
    setVariants((prev) =>
      prev.map((v) => (v._id === variantId ? { ...v, [field]: value ?? 0 } : v)),
    );
  }, []);

  const handleRowSelectChange = useCallback((keys: React.Key[]) => {
    setSelectedRowKeys(keys as string[]);
  }, []);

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

    const targetIds = new Set(targetVariants.map((v) => v._id));

    setVariants((prev) =>
      prev.map((v) => {
        if (!targetIds.has(v._id)) return v;
        return {
          ...v,
          ...(batchValues.price !== null ? { newPrice: batchValues.price } : {}),
          ...(batchValues.shippingFee !== null ? { newShippingFee: batchValues.shippingFee } : {}),
          ...(batchValues.extraItemFee !== null ? { newExtraItemFee: batchValues.extraItemFee } : {}),
        };
      }),
    );

    setSelectedRowKeys((prev) => Array.from(new Set([...prev, ...targetIds])));

    toast.success(`Applied to ${targetVariants.length} variants`);
  };

  const handleSubmit = () => {
    const selectedVariants = variants.filter((v) => selectedRowKeys.includes(v._id));
    if (selectedVariants.length === 0) {
      toast.warning('Please select at least one variant');
      return;
    }

    const invalidPrices = selectedVariants.filter((v) => !v.newPrice || v.newPrice <= 0);
    if (invalidPrices.length > 0) {
      toast.warning('All selected variants must have a valid price');
      return;
    }

    const items = selectedVariants.map((v) => ({
      variantId: v._id,
      productId: v.productId,
      providerId: v.providerId,
      price: v.newPrice,
      shippingFee: v.newShippingFee,
      extraItemFee: v.newExtraItemFee,
      ...(userId ? { userId } : {}),
    }));

    onSubmit(items);
  };

  const columns = useMemo<TableProps<VariantRow>['columns']>(() => [
    {
      title: 'Variant',
      key: 'variant',
      render: (_, record) => (
        <div>
          <span className="font-medium">{record.title || record.sku}</span>
          {record.options && record.options.length > 0 && (
            <div className="text-xs text-gray-400 mt-0.5">
              {record.options.join(' / ')}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'SKU',
      dataIndex: 'sku',
      key: 'sku',
      width: 100,
      render: (sku: string) => <span className="text-xs text-gray-400">{sku || '—'}</span>,
    },
    {
      title: 'Default',
      key: 'defaultPrice',
      align: 'right',
      width: 90,
      render: (_, record) => <span className="text-gray-400">${record.price?.toFixed(2)}</span>,
    },
    {
      title: 'New Price',
      key: 'newPrice',
      width: 120,
      render: (_, record) => (
        <PriceInputCell
          variantId={record._id}
          field="newPrice"
          value={record.newPrice}
          onChange={handlePriceChange}
          min={0.01}
        />
      ),
    },
    {
      title: 'Shipping',
      key: 'newShippingFee',
      width: 120,
      render: (_, record) => (
        <PriceInputCell
          variantId={record._id}
          field="newShippingFee"
          value={record.newShippingFee}
          onChange={handlePriceChange}
          placeholder="Optional"
        />
      ),
    },
    {
      title: 'Extra Item',
      key: 'newExtraItemFee',
      width: 120,
      render: (_, record) => (
        <PriceInputCell
          variantId={record._id}
          field="newExtraItemFee"
          value={record.newExtraItemFee}
          onChange={handlePriceChange}
          placeholder="Optional"
        />
      ),
    },
  ], [handlePriceChange]);

  const paginationConfig = useMemo(() => ({
    defaultPageSize: 10,
    showSizeChanger: true,
    pageSizeOptions: ['10', '20', '50'],
    showTotal: (total: number) => `Total ${total} variants`,
    size: 'small' as const,
  }), []);

  const rowSelectionConfig = useMemo(() => ({
    type: 'checkbox' as const,
    selectedRowKeys,
    preserveSelectedRowKeys: true,
    onChange: handleRowSelectChange,
  }), [selectedRowKeys, handleRowSelectChange]);

  return (
    <Modal
      title={title}
      open={open}
      onCancel={onClose}
      width={1200}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button
            type="primary"
            onClick={handleSubmit}
            disabled={selectedRowKeys.length === 0}
          >
            Add {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ''} Variants
          </Button>
        </div>
      }
      destroyOnClose
    >
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-600 mb-1">Select Product</label>
        <Select
          placeholder="Search and select a product..."
          showSearch
          optionFilterProp="label"
          value={selectedProductId}
          onChange={handleProductChange}
          loading={loadingProducts}
          options={products.map((p: any) => ({
            label: `${p.title} (${p.sku || p._id})`,
            value: p._id,
          }))}
          className="w-full"
          allowClear
        />
      </div>

      {selectedProductId && providers.length > 0 && (
        <>
          {/* Provider Tabs */}
          {providers.length > 1 && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-600 mb-1">Select Provider</label>
              <Segmented
                value={selectedProviderId}
                onChange={(val) => handleProviderChange(val as string)}
                options={providers.map((p) => ({
                  label: `${p.name} (${p.variants.length})`,
                  value: p.providerId,
                }))}
                className="w-full"
                block
              />
            </div>
          )}

          {providers.length === 1 && (
            <div className="mb-3 text-sm text-gray-500">
              Provider: <span className="font-medium text-gray-700">{providers[0].name}</span>
              <span className="text-gray-400 ml-1">({providers[0].variants.length} variants)</span>
            </div>
          )}

          {/* Batch Edit */}
          <div className="mb-3">
            <Button
              size="small"
              onClick={() => setShowBatchEdit(!showBatchEdit)}
              className="flex items-center gap-1"
            >
              Batch Edit {showBatchEdit ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </Button>

            {showBatchEdit && (
              <div className="flex gap-2 mt-2 flex-wrap items-end p-3 bg-gray-50 rounded-lg">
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
                  Apply to Selected ({selectedRowKeys.length})
                </Button>
              </div>
            )}
          </div>

          {/* Variants Table */}
          <Table
            columns={columns}
            dataSource={variants}
            loading={loadingVariants}
            rowKey="_id"
            size="small"
            pagination={paginationConfig}
            rowSelection={rowSelectionConfig}
          />
        </>
      )}

      {!selectedProductId && (
        <div className="text-center py-10 text-gray-400">
          Select a product to view its variants
        </div>
      )}

      {selectedProductId && providers.length === 0 && !loadingVariants && (
        <div className="text-center py-10 text-gray-400">
          No providers found for this product
        </div>
      )}
    </Modal>
  );
};

export default SelectVariantModal;

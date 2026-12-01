import React, { useEffect, useState } from 'react';
import { Button, Modal, Select, Popconfirm } from '@/components/compat';
import { toast } from 'sonner';
import { RotateCcw, SlidersHorizontal, Trash2 } from '@/components/icons';

import { RepositoryRemote } from '../../services';
import type { ModifierOverridePayload } from '../../services/pricing';
import { handleAxiosError } from '../../utils';
import ModifierPriceEditor, {
  type ModifierEditorValue,
  type ProductModifiers,
} from './ModifierPriceEditor';

interface ModifierPriceModalProps {
  open: boolean;
  onClose: () => void;
  scope: 'customer' | 'group';
  ownerId?: string;
  ownerName: string;
  onSaved?: () => void;
}

const buildEditorValue = (defaults: ProductModifiers, override?: ModifierOverridePayload): ModifierEditorValue => {
  const mergeDelta = (
    list: Array<{ name: string; priceDelta: number }> = [],
    ovr: Array<{ name: string; priceDelta: number }> = [],
  ) => list.map((d) => ({ name: d.name, priceDelta: ovr.find((o) => o.name === d.name)?.priceDelta ?? d.priceDelta }));

  const mergeShipping = (
    list: Array<{ name: string; shippingFee: number; extraItemFee?: number }> = [],
    ovr: Array<{ name: string; shippingFee: number; extraItemFee?: number }> = [],
  ) =>
    list.map((d) => {
      const o = ovr.find((x) => x.name === d.name);
      return {
        name: d.name,
        shippingFee: o?.shippingFee ?? d.shippingFee ?? 0,
        extraItemFee: o?.extraItemFee ?? d.extraItemFee,
      };
    });

  return {
    printSide: mergeDelta(defaults.printSide, override?.printSide),
    printType: mergeDelta(defaults.printType, override?.printType),
    shippingMethod: mergeShipping(defaults.shippingMethod, override?.shippingMethod),
  };
};

const toPayload = (value: ModifierEditorValue): ModifierOverridePayload => {
  const payload: ModifierOverridePayload = {};
  if (value.printSide.length) payload.printSide = value.printSide;
  if (value.printType.length) payload.printType = value.printType;
  if (value.shippingMethod.length) {
    payload.shippingMethod = value.shippingMethod.map((s) => ({
      name: s.name,
      shippingFee: s.shippingFee,
      ...(s.extraItemFee !== undefined ? { extraItemFee: s.extraItemFee } : {}),
    }));
  }
  return payload;
};

const ModifierPriceModal: React.FC<ModifierPriceModalProps> = ({
  open,
  onClose,
  scope,
  ownerId,
  ownerName,
  onSaved,
}) => {
  const [products, setProducts] = useState<any[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | undefined>();
  const [defaults, setDefaults] = useState<ProductModifiers>({});
  const [value, setValue] = useState<ModifierEditorValue>({ printSide: [], printType: [], shippingMethod: [] });
  const [existingId, setExistingId] = useState<string | undefined>();
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [existingList, setExistingList] = useState<any[]>([]);

  useEffect(() => {
    if (open) {
      fetchProducts();
      fetchExistingList();
      resetState();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const resetState = () => {
    setSelectedProductId(undefined);
    setDefaults({});
    setValue({ printSide: [], printType: [], shippingMethod: [] });
    setExistingId(undefined);
  };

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

  const fetchExistingList = async () => {
    if (!ownerId) return;
    try {
      const resp = await RepositoryRemote.pricing.getModifierPrices(`?scope=${scope}&ownerId=${ownerId}&limit=200`);
      setExistingList(resp?.data?.data || []);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleProductChange = async (productId: string) => {
    setSelectedProductId(productId);
    if (!productId || !ownerId) return;
    setLoadingDetail(true);
    try {
      const [detailResp, overrideResp] = await Promise.all([
        RepositoryRemote.catalog.productDetail(productId),
        RepositoryRemote.pricing.getModifierPrices(
          `?scope=${scope}&ownerId=${ownerId}&productId=${productId}&limit=1`,
        ),
      ]);
      const productModifiers: ProductModifiers = detailResp?.data?.data?.modifiers || {};
      const existing = overrideResp?.data?.data?.[0];
      setDefaults(productModifiers);
      setExistingId(existing?._id);
      setValue(buildEditorValue(productModifiers, existing?.modifiers));
    } catch (error) {
      handleAxiosError(error);
    }
    setLoadingDetail(false);
  };

  const handleSave = async () => {
    if (!selectedProductId || !ownerId) {
      toast.warning('Chọn sản phẩm trước');
      return;
    }
    const modifiers = toPayload(value);
    if (!modifiers.printSide && !modifiers.printType && !modifiers.shippingMethod) {
      toast.warning('Sản phẩm này không có modifier để override');
      return;
    }
    setSaving(true);
    try {
      await RepositoryRemote.pricing.upsertModifierPrice({
        scope,
        ownerId,
        productId: selectedProductId,
        modifiers,
      });
      toast.success(`Đã lưu giá modifier cho ${ownerName}`);
      await fetchExistingList();
      await handleProductChange(selectedProductId);
      onSaved?.();
    } catch (error) {
      handleAxiosError(error);
    }
    setSaving(false);
  };

  const handleResetOverride = async () => {
    if (!existingId) return;
    try {
      await RepositoryRemote.pricing.deleteModifierPrice(existingId);
      toast.success('Đã xoá override, trở về giá mặc định của sản phẩm');
      setExistingId(undefined);
      setValue(buildEditorValue(defaults));
      await fetchExistingList();
      onSaved?.();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleDeleteFromList = async (id: string) => {
    try {
      await RepositoryRemote.pricing.deleteModifierPrice(id);
      toast.success('Đã xoá override');
      if (existingId === id) resetState();
      await fetchExistingList();
      onSaved?.();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const summarizeOverride = (modifiers: ModifierOverridePayload): string => {
    const parts: string[] = [];
    if (modifiers.printSide?.length) parts.push(`Print Side (${modifiers.printSide.length})`);
    if (modifiers.printType?.length) parts.push(`Print Type (${modifiers.printType.length})`);
    if (modifiers.shippingMethod?.length) parts.push(`Shipping (${modifiers.shippingMethod.length})`);
    return parts.join(' · ') || '—';
  };

  return (
    <Modal
      title={
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={18} className="text-primary-600" />
          <span>Modifier Prices · {ownerName}</span>
        </div>
      }
      open={open}
      onCancel={onClose}
      width={860}
      footer={
        <div className="flex items-center justify-between gap-2">
          <div>
            {existingId && (
              <Popconfirm
                title="Xoá override modifier của sản phẩm này?"
                description="Sản phẩm sẽ dùng lại giá modifier mặc định."
                onConfirm={handleResetOverride}
                okText="Xoá"
                okType="danger"
              >
                <Button danger className="flex items-center gap-1">
                  <RotateCcw size={14} /> Reset về mặc định
                </Button>
              </Popconfirm>
            )}
          </div>
          <div className="flex gap-2">
            <Button onClick={onClose}>Huỷ</Button>
            <Button type="primary" loading={saving} onClick={handleSave} disabled={!selectedProductId}>
              Lưu
            </Button>
          </div>
        </div>
      }
      destroyOnClose
    >
      {existingList.length > 0 && (
        <div className="mb-4">
          <div className="mb-2 text-sm font-medium text-ink-secondary">
            Sản phẩm đã override ({existingList.length})
          </div>
          <div className="flex flex-col gap-2">
            {existingList.map((item) => (
              <div
                key={item._id}
                className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${
                  selectedProductId === item.productId
                    ? 'border-primary-400 bg-primary-50'
                    : 'border-surface-border bg-surface-raised'
                }`}
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => handleProductChange(item.productId)}
                >
                  <div className="truncate text-sm font-medium text-ink-primary">
                    {item.product?.title || item.product?.name || item.productId}
                  </div>
                  <div className="text-micro text-ink-tertiary">{summarizeOverride(item.modifiers || {})}</div>
                </button>
                <div className="flex items-center gap-2">
                  <Button size="small" onClick={() => handleProductChange(item.productId)}>
                    Sửa
                  </Button>
                  <Popconfirm
                    title="Xoá override này?"
                    onConfirm={() => handleDeleteFromList(item._id)}
                    okText="Xoá"
                    okType="danger"
                  >
                    <span className="cursor-pointer text-red-400 hover:text-red-600">
                      <Trash2 size={15} />
                    </span>
                  </Popconfirm>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mb-4">
        <label className="mb-1 block text-sm font-medium text-ink-secondary">
          {existingList.length > 0 ? 'Thêm / chỉnh sản phẩm khác' : 'Sản phẩm'}
        </label>
        <Select
          placeholder="Tìm và chọn sản phẩm..."
          showSearch
          optionFilterProp="label"
          value={selectedProductId}
          onChange={handleProductChange}
          loading={loadingProducts}
          options={products.map((p: any) => ({
            label: `${p.title} (${p.code || p._id})`,
            value: p._id,
          }))}
          className="w-full"
          allowClear
        />
      </div>

      {!selectedProductId && (
        <div className="py-10 text-center text-ink-tertiary">Chọn sản phẩm để chỉnh giá modifier</div>
      )}

      {selectedProductId && loadingDetail && (
        <div className="py-10 text-center text-ink-tertiary">Đang tải cấu hình modifier...</div>
      )}

      {selectedProductId && !loadingDetail && (
        <ModifierPriceEditor defaults={defaults} value={value} onChange={setValue} />
      )}
    </Modal>
  );
};

export default ModifierPriceModal;

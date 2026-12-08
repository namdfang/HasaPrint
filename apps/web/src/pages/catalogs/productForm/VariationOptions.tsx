import React from 'react';
import type { UseFormReturn } from 'react-hook-form';
import {
  getObjectValues,
  PrintSide,
  PrintType,
  ProductShippingMethod,
  ProductType,
  type ProductModifiers,
} from 'shared';
import { InputNumber, Select } from '@/components/compat';
import { Checkbox } from '@/components/ui/checkbox';
import type { ProductFormValues } from '.';

const PRINT_SIDES = getObjectValues(PrintSide);
const PRINT_TYPES = getObjectValues(PrintType);
const SHIPPING_METHODS = getObjectValues(ProductShippingMethod);
const PRODUCT_TYPE_OPTIONS = getObjectValues(ProductType).map((v) => ({ label: v, value: v }));

const EMPTY_MODIFIERS: ProductModifiers = { printSide: [], printType: [], shippingMethod: [] };

export default function VariationOptions({ form }: { form: UseFormReturn<ProductFormValues> }) {
  const productType = (form.watch('productType') as string) || '';
  const typeCode = form.watch('typeCode') as string | undefined;
  const modifiers = (form.watch('modifiers') as ProductModifiers) || EMPTY_MODIFIERS;

  const setModifiers = (next: ProductModifiers) => form.setValue('modifiers', next);

  // Nhóm delta giá (Print Side / Type Print)
  const renderPriceGroup = (key: 'printSide' | 'printType', values: readonly string[], label: string) => {
    const list = modifiers[key] || [];
    const find = (name: string) => list.find((m) => m.name === name);
    // Hiện cả giá trị chuẩn (enum) + giá trị custom/legacy đang lưu trong data để không bị ẩn/mồ côi.
    const extra = list.map((m) => m.name).filter((n) => !values.includes(n));
    const allValues = [...values, ...extra];

    const toggle = (name: string, checked: boolean) => {
      const next = checked
        ? [...list.filter((m) => m.name !== name), { name, priceDelta: find(name)?.priceDelta ?? 0 }]
        : list.filter((m) => m.name !== name);
      setModifiers({ ...modifiers, [key]: next });
    };

    const setDelta = (name: string, priceDelta: number) => {
      setModifiers({ ...modifiers, [key]: list.map((m) => (m.name === name ? { ...m, priceDelta } : m)) });
    };

    return (
      <div>
        <p className="mb-2 text-[14px] font-semibold text-ink-primary">{label}</p>
        <div className="flex flex-col gap-2">
          {allValues.map((name) => {
            const active = !!find(name);
            const isLegacy = !values.includes(name);

            return (
              <div key={name} className="flex items-center gap-3">
                <label className="flex w-[150px] items-center gap-2 cursor-pointer">
                  <Checkbox checked={active} onCheckedChange={(c) => toggle(name, !!c)} />
                  <span className={`text-[14px] ${isLegacy ? 'text-[#B25000] dark:text-[#FF9F0A]' : ''}`}>
                    {name}
                    {isLegacy && <span className="ml-1 text-[10px] text-[#B25000] dark:text-[#FF9F0A]">(legacy)</span>}
                  </span>
                </label>
                <InputNumber
                  min={0}
                  disabled={!active}
                  placeholder="+$ delta"
                  value={find(name)?.priceDelta ?? 0}
                  onChange={(v) => setDelta(name, Number(v ?? 0))}
                  className="w-[130px]"
                />
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Nhóm Shipping Method (phí ship + extra item)
  const renderShipping = () => {
    const list = modifiers.shippingMethod || [];
    const find = (name: string) => list.find((m) => m.name === name);

    const toggle = (name: string, checked: boolean) => {
      const prev = find(name);
      const next = checked
        ? [
            ...list.filter((m) => m.name !== name),
            { name, shippingFee: prev?.shippingFee ?? 0, extraItemFee: prev?.extraItemFee },
          ]
        : list.filter((m) => m.name !== name);
      setModifiers({ ...modifiers, shippingMethod: next });
    };

    const patch = (name: string, patchData: Partial<{ shippingFee: number; extraItemFee: number }>) => {
      setModifiers({
        ...modifiers,
        shippingMethod: list.map((m) => (m.name === name ? { ...m, ...patchData } : m)),
      });
    };

    return (
      <div>
        <p className="mb-2 text-[14px] font-semibold text-ink-primary">Shipping Method</p>
        <div className="flex flex-col gap-2">
          {SHIPPING_METHODS.map((name) => {
            const active = !!find(name);

            return (
              <div key={name} className="flex items-center gap-3">
                <label className="flex w-[150px] items-center gap-2 cursor-pointer">
                  <Checkbox checked={active} onCheckedChange={(c) => toggle(name, !!c)} />
                  <span className="text-[14px]">{name}</span>
                </label>
                <InputNumber
                  min={0}
                  disabled={!active}
                  placeholder="Shipping fee"
                  value={find(name)?.shippingFee ?? 0}
                  onChange={(v) => patch(name, { shippingFee: Number(v ?? 0) })}
                  className="w-[130px]"
                />
                <InputNumber
                  min={0}
                  disabled={!active}
                  placeholder="Extra item fee"
                  value={find(name)?.extraItemFee ?? 0}
                  onChange={(v) => patch(name, { extraItemFee: Number(v ?? 0) })}
                  className="w-[130px]"
                />
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white rounded-md p-7" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
      <p className="mb-1 text-[20px] font-semibold">Variation options</p>
      <p className="mb-5 text-[13px] text-ink-tertiary">
        Variant chỉ gồm Color × Size. Print Side / Type Print / Shipping Method là tuỳ chọn cộng thêm — không nhân tổ
        hợp.
      </p>

      <div className="mb-6 flex flex-wrap items-end gap-6">
        <div>
          <p className="mb-2 text-[14px] font-semibold text-ink-primary">Product type</p>
          <Select
            placeholder="Select product type"
            options={PRODUCT_TYPE_OPTIONS}
            value={productType || undefined}
            onChange={(v) => form.setValue('productType', v)}
            className="w-[220px]"
            allowClear
          />
        </div>
        {typeCode ? (
          <div className="pb-1">
            <span className="text-[13px] text-ink-tertiary">Type code: </span>
            <span className="font-semibold text-primary-600">{typeCode}</span>
            <span className="ml-2 text-[12px] text-ink-tertiary">
              → SKU: {typeCode}-{'{COLOR}'}-{'{SIZE}'}
            </span>
          </div>
        ) : (
          <p className="pb-1 text-[12px] text-ink-tertiary">
            SKU public sẽ tự sinh khi lưu: {'{TYPE}'}
            {'{số}'}-{'{COLOR}'}-{'{SIZE}'} (vd TEE01-SGREY-2XL). Không chọn Product type thì tự đoán theo category
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {renderPriceGroup('printSide', PRINT_SIDES, 'Print Side')}
        {renderPriceGroup('printType', PRINT_TYPES, 'Type Print')}
        {renderShipping()}
      </div>
    </div>
  );
}

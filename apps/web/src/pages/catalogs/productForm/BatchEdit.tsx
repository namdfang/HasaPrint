import { Input, Select, Button } from '@/components/compat';
import { ChevronDown, ChevronUp } from '@/components/icons';
import React, { useEffect, useState } from 'react';
import type { VariantSettingType } from '.';

export default function BatchEdit({
  variantsSetting,
  handleApplyBatchEdit,
  isBetaStock,
}: {
  variantsSetting: VariantSettingType[];
  handleApplyBatchEdit: (valueSelectedKeys: any, valueChanged: any) => void;
  isBetaStock: boolean;
}) {
  // const [render, setRender] = useState(rerender);
  const [showBatchEdit, setShowBatchEdit] = useState(false);
  const [valueSelected, setValueSelected] = useState({} as { [key: string]: string });
  const [valueChanged, setValueChanged] = useState({
    price: '',
    sku: '',
    providerPrice: '',
    shippingFee: '',
    extraItemFee: '',
    weight: '',
  });

  useEffect(() => {
    setValueSelected((prev) => ({
      ...prev,
      ...variantsSetting.reduce((acc, variant) => {
        return {
          ...acc,
          [variant.variantName.value]: 'All',
        };
      }, {}),
    }));
  }, [JSON.stringify(variantsSetting)]);

  const transferDataOptions = () => {
    if (!variantsSetting || !variantsSetting.length) return [];
    const dataOptions = variantsSetting.map((variant) => {
      return {
        id: variant.variantName?.id,
        name: variant.variantName?.value,
        options: [
          { label: `All - ${variant.variantName?.value || ''}`, value: 'all' },
          ...variant.options.map((option) => {
            return {
              label: option.value,
              value: option.id,
            };
          }),
        ],
      };
    });

    return dataOptions;
  };

  const handleApplyValue = () => {
    const valueSelectedKeys: { [key: string]: string } = {};
    transferDataOptions().forEach((dataOption) => {
      valueSelectedKeys[dataOption.name] = valueSelected[dataOption.name];
    });
    handleApplyBatchEdit(valueSelectedKeys, valueChanged);
  };

  const handleChangeSelect = (name: string, id: string) => {
    const value = name.includes('All -') ? 'All' : name;
    setValueSelected({
      ...valueSelected,
      [id]: value,
    });
  };

  return (
    <div className="mb-4 mt-8">
      <div className="flex justify-between items-center mt-5 mb-4">
        <p className="font-semibold">
          <span className="text-[#ff4d4f]">*</span> Variation List
        </p>
        <Button onClick={() => setShowBatchEdit(!showBatchEdit)} className="flex gap-2 items-center">
          Batch Edit {!showBatchEdit ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </Button>
      </div>
      {showBatchEdit && (
        <div className="flex gap-2 mt-5 flex-wrap">
          {transferDataOptions().map((dataOption) => {
            return (
              <Select
                showSearch
                filterOption={(input, option): boolean =>
                  option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
                }
                defaultActiveFirstOption
                key={dataOption.id}
                style={{ width: 120 }}
                placeholder="Please select"
                options={dataOption.options}
                defaultValue={dataOption.options[0].value}
                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-expect-error
                onChange={(value, option) => handleChangeSelect(option.label, dataOption.name)}
              />
            );
          })}

          <Input
            type="number"
            disabled={isBetaStock}
            placeholder="Price"
            className="w-[120px]"
            onChange={(e) => setValueChanged((prev) => ({ ...prev, price: e.target.value }))}
          />

          <Input
            type="number"
            placeholder="Provider Price"
            className="w-[120px]"
            onChange={(e) => setValueChanged((prev) => ({ ...prev, providerPrice: e.target.value }))}
          />

          {isBetaStock && (
            <Input
              type="number"
              placeholder="Weight"
              className="w-[120px]"
              onChange={(e) => setValueChanged((prev) => ({ ...prev, weight: e.target.value }))}
            />
          )}

          {!isBetaStock && (
            <>
              <Input
                type="number"
                placeholder="Shipping Fee"
                className="w-[120px]"
                onChange={(e) => setValueChanged((prev) => ({ ...prev, shippingFee: e.target.value }))}
              />

              <Input
                type="number"
                placeholder="Extra Item Fee"
                className="w-[120px]"
                onChange={(e) => setValueChanged((prev) => ({ ...prev, extraItemFee: e.target.value }))}
              />
            </>
          )}

          {/* <Input
            type="quantity"
            placeholder="Quantity"
            className="w-[120px]"
            onChange={(e) => setValueChanged((prev) => ({ ...prev, quantity: e.target.value }))}
          /> */}
          <Button type="primary" ghost onClick={handleApplyValue} className="w-[120px]">
            Apply
          </Button>
        </div>
      )}
    </div>
  );
}

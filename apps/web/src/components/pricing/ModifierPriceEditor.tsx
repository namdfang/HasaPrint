import React from 'react';
import { InputNumber } from '@/components/compat';
import { Layers, PenTool, Truck } from '@/components/icons';

export interface ProductModifiers {
  printSide?: Array<{ name: string; priceDelta: number }>;
  printType?: Array<{ name: string; priceDelta: number }>;
  shippingMethod?: Array<{ name: string; shippingFee: number; extraItemFee?: number }>;
}

export interface ModifierEditorValue {
  printSide: Array<{ name: string; priceDelta: number }>;
  printType: Array<{ name: string; priceDelta: number }>;
  shippingMethod: Array<{ name: string; shippingFee: number; extraItemFee?: number }>;
}

interface ModifierPriceEditorProps {
  defaults: ProductModifiers;
  value: ModifierEditorValue;
  onChange: (value: ModifierEditorValue) => void;
}

const findDefault = <T extends { name: string }>(list: T[] | undefined, name: string): T | undefined =>
  list?.find((m) => m.name === name);

const DeltaSection: React.FC<{
  title: string;
  icon: React.ReactNode;
  rows: Array<{ name: string; priceDelta: number }>;
  defaults?: Array<{ name: string; priceDelta: number }>;
  onRowChange: (name: string, priceDelta: number) => void;
}> = ({ title, icon, rows, defaults, onRowChange }) => {
  if (rows.length === 0) return null;
  return (
    <div className="rounded-xl border border-surface-border bg-surface-raised p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink-primary">
        {icon}
        {title}
      </div>
      <div className="space-y-2">
        {rows.map((row) => {
          const def = findDefault(defaults, row.name)?.priceDelta ?? 0;
          return (
            <div key={row.name} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-sm text-ink-primary">{row.name}</div>
                <div className="text-micro text-ink-tertiary">Mặc định +${def.toFixed(2)}</div>
              </div>
              <InputNumber
                min={0}
                max={10000}
                step={0.01}
                prefix="+$"
                size="small"
                className="w-[130px]"
                value={row.priceDelta}
                onChange={(val) => onRowChange(row.name, val ?? 0)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ModifierPriceEditor: React.FC<ModifierPriceEditorProps> = ({ defaults, value, onChange }) => {
  const updateDelta = (type: 'printSide' | 'printType', name: string, priceDelta: number) => {
    onChange({
      ...value,
      [type]: value[type].map((r) => (r.name === name ? { ...r, priceDelta } : r)),
    });
  };

  const updateShipping = (name: string, field: 'shippingFee' | 'extraItemFee', val: number | null) => {
    onChange({
      ...value,
      shippingMethod: value.shippingMethod.map((r) =>
        r.name === name ? { ...r, [field]: field === 'extraItemFee' ? (val ?? undefined) : (val ?? 0) } : r,
      ),
    });
  };

  const hasAny =
    value.printSide.length > 0 || value.printType.length > 0 || value.shippingMethod.length > 0;

  if (!hasAny) {
    return (
      <div className="rounded-xl border border-dashed border-surface-border p-6 text-center text-sm text-ink-tertiary">
        Sản phẩm này chưa cấu hình modifier (Print Side / Print Type / Shipping Method) nào để override.
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <DeltaSection
        title="Print Side"
        icon={<Layers size={16} className="text-primary-600" />}
        rows={value.printSide}
        defaults={defaults.printSide}
        onRowChange={(name, delta) => updateDelta('printSide', name, delta)}
      />
      <DeltaSection
        title="Print Type"
        icon={<PenTool size={16} className="text-primary-600" />}
        rows={value.printType}
        defaults={defaults.printType}
        onRowChange={(name, delta) => updateDelta('printType', name, delta)}
      />
      {value.shippingMethod.length > 0 && (
        <div className="rounded-xl border border-surface-border bg-surface-raised p-4 md:col-span-2">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink-primary">
            <Truck size={16} className="text-sky-600" />
            Shipping Method
          </div>
          <div className="space-y-3">
            {value.shippingMethod.map((row) => {
              const def = findDefault(defaults.shippingMethod, row.name);
              return (
                <div key={row.name} className="flex flex-wrap items-end justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-ink-primary">{row.name}</div>
                    <div className="text-micro text-ink-tertiary">
                      Mặc định ship ${(def?.shippingFee ?? 0).toFixed(2)}
                      {def?.extraItemFee !== undefined ? ` · extra $${def.extraItemFee.toFixed(2)}` : ''}
                    </div>
                  </div>
                  <div className="flex items-end gap-2">
                    <div>
                      <label className="block text-micro text-ink-tertiary mb-1">Shipping fee</label>
                      <InputNumber
                        min={0}
                        max={10000}
                        step={0.01}
                        prefix="$"
                        size="small"
                        className="w-[120px]"
                        value={row.shippingFee}
                        onChange={(val) => updateShipping(row.name, 'shippingFee', val)}
                      />
                    </div>
                    <div>
                      <label className="block text-micro text-ink-tertiary mb-1">Extra item fee</label>
                      <InputNumber
                        min={0}
                        max={10000}
                        step={0.01}
                        prefix="$"
                        size="small"
                        placeholder="—"
                        className="w-[120px]"
                        value={row.extraItemFee}
                        onChange={(val) => updateShipping(row.name, 'extraItemFee', val)}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default ModifierPriceEditor;

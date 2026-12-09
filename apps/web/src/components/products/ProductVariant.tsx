import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from '@/components/icons';
import type { ProductModifiers, ProductVariant } from 'shared';
import CopyButton from '../common/CopyButton';
import { colorToHex } from '@/utils/colorSwatch';

interface ResolvedPriceInfo {
  price: number;
  shippingFee?: number;
  extraItemFee?: number;
  source: string;
}

interface ProductVariantsProps {
  variants: ProductVariant[];
  resolvedPrices?: Map<string, ResolvedPriceInfo>;
  optionNames?: string[];
  modifiers?: ProductModifiers;
}

const money = (n: number) => `$${Number(n).toFixed(2)}`;

const SIZE_ORDER = ['xxs', 'xs', 's', 'm', 'l', 'xl', '2xl', 'xxl', '3xl', 'xxxl', '4xl', '5xl', 'onesize', 'one size'];
const sizeRank = (s?: string) => {
  const i = SIZE_ORDER.indexOf(String(s).trim().toLowerCase());
  return i < 0 ? 999 : i;
};

const ProductVariants: React.FC<ProductVariantsProps> = ({ variants, resolvedPrices, optionNames, modifiers }) => {
  const { t } = useTranslation();
  const names = (optionNames ?? []).map((n) => n.toLowerCase());
  const colorIdx = names.indexOf('color');
  const sizeIdx = names.indexOf('size');

  // Cột giá theo Print Side (delta cấp product). Không có → 1 cột Price.
  const printSides = modifiers?.printSide ?? [];
  const priceCols = printSides.length
    ? printSides.map((p) => ({ label: p.name, delta: p.priceDelta ?? 0 }))
    : [{ label: t('product.variantTable.price'), delta: 0 }];

  const rows = useMemo(
    () =>
      (variants ?? []).map((v) => {
        const base = resolvedPrices?.get((v as any)._id)?.price ?? v.price ?? 0;
        const color = colorIdx >= 0 ? v.options?.[colorIdx] : undefined;
        const size = sizeIdx >= 0 ? v.options?.[sizeIdx] : undefined;
        return { v, base, color, size };
      }),
    [variants, resolvedPrices, colorIdx, sizeIdx],
  );

  const uniqueSizes = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => r.size && set.add(r.size));
    return [...set].sort((a, b) => sizeRank(a) - sizeRank(b) || a.localeCompare(b));
  }, [rows]);

  const uniqueColors = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => r.color && set.add(r.color));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const [sizeSel, setSizeSel] = useState<Set<string>>(new Set());
  const [colorSel, setColorSel] = useState<Set<string>>(new Set());

  const toggle = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, val: string) =>
    setter((prev) => {
      const next = new Set(prev);
      next.has(val) ? next.delete(val) : next.add(val);
      return next;
    });

  const filtered = rows.filter(
    (r) =>
      (sizeSel.size === 0 || (r.size != null && sizeSel.has(r.size))) &&
      (colorSel.size === 0 || (r.color != null && colorSel.has(r.color))),
  );

  const hasFilter = sizeSel.size > 0 || colorSel.size > 0;
  const showSizeFilter = sizeIdx >= 0 && uniqueSizes.length > 1;
  const showColorFilter = colorIdx >= 0 && uniqueColors.length > 1;

  return (
    <div>
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-2xl font-bold tracking-[-0.02em] text-ink-primary">{t('product.variantTable.title')}</h3>
          <p className="mt-1 text-[13px] text-ink-tertiary">{t('product.variantTable.subtitle')}</p>
        </div>
        <span className="rounded-full bg-primary-500/10 px-3 py-1 text-[13px] font-semibold text-primary-700 dark:text-primary-400">
          {hasFilter ? `${filtered.length} / ${t('product.variants', { count: rows.length })}` : t('product.variants', { count: rows.length })}
        </span>
      </div>

      {/* Filters */}
      {(showSizeFilter || showColorFilter) && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl bg-surface-subtle p-4">
          {showSizeFilter && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 w-12 text-[12px] font-bold uppercase tracking-wider text-ink-tertiary">{t('product.size')}</span>
              {uniqueSizes.map((s) => {
                const active = sizeSel.has(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggle(setSizeSel, s)}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-[13px] font-medium transition-colors ${
                      active
                        ? 'border-primary-500 bg-primary-500/10 text-primary-700 dark:text-primary-400'
                        : 'border-surface-border bg-surface-raised text-ink-secondary hover:border-primary-400'
                    }`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          )}
          {showColorFilter && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 w-12 text-[12px] font-bold uppercase tracking-wider text-ink-tertiary">{t('product.color')}</span>
              {uniqueColors.map((c) => {
                const active = colorSel.has(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggle(setColorSel, c)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-medium transition-colors ${
                      active
                        ? 'border-primary-500 bg-primary-500/10 text-primary-700 dark:text-primary-400'
                        : 'border-surface-border bg-surface-raised text-ink-secondary hover:border-primary-400'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 flex-shrink-0 rounded-full ring-1 ring-black/15"
                      style={{ backgroundColor: colorToHex(c) }}
                    />
                    {c}
                  </button>
                );
              })}
            </div>
          )}
          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                setSizeSel(new Set());
                setColorSel(new Set());
              }}
              className="inline-flex w-fit cursor-pointer items-center gap-1 text-[12px] font-semibold text-ink-tertiary transition-colors hover:text-primary-600"
            >
              <X size={13} /> {t('product.variantTable.clearFilters')}
            </button>
          )}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl ring-1 ring-surface-border">
        <table className="w-full min-w-[680px] border-collapse text-left">
          <thead>
            <tr className="bg-surface-subtle text-[12px] font-semibold uppercase tracking-wider text-ink-tertiary">
              <th className="px-5 py-3.5">{t('product.variantTable.sku')}</th>
              {sizeIdx >= 0 && <th className="px-5 py-3.5">{t('product.size')}</th>}
              {colorIdx >= 0 && <th className="px-5 py-3.5">{t('product.color')}</th>}
              {priceCols.map((c) => (
                <th key={c.label} className="px-5 py-3.5 text-right">
                  {c.label}
                </th>
              ))}
              <th className="px-5 py-3.5 text-right">{t('product.variantTable.stock')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {filtered.map(({ v, base, color, size }) => (
              <tr key={(v as any)._id || v.code} className="text-[14px] transition-colors hover:bg-primary-500/[0.03]">
                <td className="px-5 py-3.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-500/30 bg-primary-500/5 px-2.5 py-1 font-mono text-[13px] font-semibold text-ink-primary">
                    {v.sku || '—'}
                    {v.sku && <CopyButton content={v.sku} size={13} />}
                  </span>
                </td>
                {sizeIdx >= 0 && <td className="px-5 py-3.5 font-semibold text-ink-primary">{size || '—'}</td>}
                {colorIdx >= 0 && (
                  <td className="px-5 py-3.5">
                    <span className="inline-flex items-center gap-2 font-semibold text-ink-primary">
                      <span
                        className="h-4 w-4 flex-shrink-0 rounded-full ring-1 ring-black/15"
                        style={{ backgroundColor: colorToHex(color) }}
                      />
                      {color || '—'}
                    </span>
                  </td>
                )}
                {priceCols.map((c) => (
                  <td key={c.label} className="px-5 py-3.5 text-right font-semibold tabular-nums text-ink-primary">
                    {money(base + c.delta)}
                  </td>
                ))}
                <td className="px-5 py-3.5 text-right">
                  <span className="inline-block rounded-full bg-emerald-500/10 px-2.5 py-1 text-[13px] font-semibold tabular-nums text-emerald-600">
                    {v.stockQuantity && v.stockQuantity > 0 ? v.stockQuantity : 9999}
                  </span>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={2 + (sizeIdx >= 0 ? 1 : 0) + (colorIdx >= 0 ? 1 : 0) + priceCols.length}
                  className="px-5 py-10 text-center text-[13px] text-ink-tertiary">
                  {t('product.variantTable.noMatch')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ProductVariants;

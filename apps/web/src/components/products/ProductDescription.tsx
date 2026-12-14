import DOMPurify from 'dompurify';
import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Tabs } from '@/components/compat';
import type { TabsProps } from '@/components/compat';
import type { ProductModifiers, ProductVariant } from 'shared';
import ProductVariants from './ProductVariant';

interface ProductDescriptionProps {
  description: string;
  sizeGuide?: string;
  printGuide?: string;
  importantNotes?: string;
  saleMaterials?: string;
  warehouseInfo?: string;
  variants: ProductVariant[];
  resolvedPrices?: Map<string, { price: number; shippingFee?: number; extraItemFee?: number; source: string }>;
  optionNames?: string[];
  modifiers?: ProductModifiers;
}

// Nội dung HTML (mô tả/size/print guide) — sanitize + style bảng cho gọn, ảnh/link mở tab mới.
export const HtmlBlock: React.FC<{ html: string }> = ({ html }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelectorAll('img').forEach((img) => {
      img.style.cursor = 'zoom-in';
      img.addEventListener('click', () => window.open(img.src, '_blank', 'noopener'));
    });
    // DOMPurify bỏ target — link ngoài (vd file mẫu thiết kế) mở tab mới
    ref.current?.querySelectorAll<HTMLAnchorElement>('a[href^="http"]').forEach((link) => {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    });
  }, [html]);
  return (
    <div
      ref={ref}
      className="max-w-none text-sm leading-relaxed text-ink-secondary [&_h1]:font-bold [&_h2]:font-bold [&_h3]:font-semibold [&_strong]:text-ink-primary [&_a]:text-primary-500 [&_a]:underline dark:[&_a]:text-primary-400 [&_table]:my-2 [&_table]:border-collapse [&_td]:border [&_td]:border-surface-border [&_td]:px-3 [&_td]:py-1.5 [&_th]:border [&_th]:border-surface-border [&_th]:bg-surface-subtle [&_th]:px-3 [&_th]:py-1.5 [&_p]:my-1.5 [&_img]:max-w-full [&_img]:rounded-lg"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }}
    />
  );
};

const ProductDescription: React.FC<ProductDescriptionProps> = ({
  description,
  sizeGuide,
  printGuide,
  importantNotes,
  saleMaterials,
  warehouseInfo,
  variants,
  resolvedPrices,
  optionNames,
  modifiers,
}) => {
  const { t } = useTranslation();
  const items: TabsProps['items'] = [];

  if (description) items.push({ key: 'desc', label: t('product.tabs.description'), children: <HtmlBlock html={description} /> });
  if (sizeGuide) items.push({ key: 'size', label: t('product.tabs.sizeGuide'), children: <HtmlBlock html={sizeGuide} /> });
  if (printGuide) items.push({ key: 'print', label: t('product.tabs.printGuide'), children: <HtmlBlock html={printGuide} /> });
  if (importantNotes)
    items.push({ key: 'notes', label: t('product.tabs.notes'), children: <HtmlBlock html={importantNotes} /> });
  if (saleMaterials)
    items.push({ key: 'materials', label: t('product.tabs.saleMaterials'), children: <HtmlBlock html={saleMaterials} /> });
  if (warehouseInfo)
    items.push({ key: 'warehouse', label: t('product.tabs.warehouse'), children: <HtmlBlock html={warehouseInfo} /> });

  items.push({
    key: 'variants',
    label: t('product.tabs.variants'),
    children: (
      <ProductVariants
        variants={variants}
        resolvedPrices={resolvedPrices}
        optionNames={optionNames}
        modifiers={modifiers}
      />
    ),
  });

  return <Tabs defaultActiveKey={items[0]?.key} items={items} />;
};

export default ProductDescription;

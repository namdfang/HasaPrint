import type { ImageRecord } from 'shared';

import { RepositoryRemote } from '@/services';

// Copy/Paste sản phẩm giữa 2 môi trường (vd local → VPS) qua clipboard dạng JSON.
// Ảnh chép bản ghi (key/bucket/url...) — bên paste tạo lại bản ghi ảnh trỏ cùng file trên bucket chung.
export const PRODUCT_CLIPBOARD_TYPE = 'hasaprint/product';

export interface ProductClipboard {
  type: typeof PRODUCT_CLIPBOARD_TYPE;
  version: 1;
  source: string;
  copiedAt: string;
  product: Record<string, any>;
  images: (ImageRecord & { color: string })[];
}

// Trường không mang sang: id/mã định danh của bản gốc, dữ liệu sinh lại khi tạo mới
const OMIT_PRODUCT_FIELDS = [
  '_id',
  'id',
  'images',
  'imageIds',
  'seller',
  'sellerId',
  'code',
  'typeCode',
  'createdAt',
  'updatedAt',
  'createdById',
  'updatedById',
  'minPrice',
  'maxPrice',
];
const OMIT_VARIANT_FIELDS = [
  '_id',
  'id',
  'sku',
  'productId',
  'createdAt',
  'updatedAt',
  'createdById',
  'updatedById',
  'deletedAt',
];

const writeClipboard = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    if (!ok) throw new Error('Trình duyệt không cho ghi clipboard');
  }
};

export async function copyProductToClipboard(productId: string): Promise<ProductClipboard> {
  const detailResp = await RepositoryRemote.catalog.productDetail(productId);
  const detail = detailResp.data.data as Record<string, any>;
  const detailImages = (detail.images ?? []) as { _id: string; color?: string }[];

  const recordsResp = detailImages.length
    ? await RepositoryRemote.upload.exportImageRecords(detailImages.map((image) => image._id))
    : null;
  const records = (recordsResp?.data?.data ?? []) as (ImageRecord & { _id: string })[];
  const colorById = new Map(detailImages.map((image) => [image._id, image.color ?? '']));

  const product = Object.fromEntries(Object.entries(detail).filter(([key]) => !OMIT_PRODUCT_FIELDS.includes(key)));
  product.providers = ((detail.providers ?? []) as Record<string, any>[]).map((provider) => ({
    providerId: provider.providerId ?? provider._id,
    name: provider.name,
    type: provider.type,
    status: provider.status,
    variants: ((provider.variants ?? []) as Record<string, any>[]).map((variant) =>
      Object.fromEntries(Object.entries(variant).filter(([key]) => !OMIT_VARIANT_FIELDS.includes(key))),
    ),
  }));

  const payload: ProductClipboard = {
    type: PRODUCT_CLIPBOARD_TYPE,
    version: 1,
    source: window.location.origin,
    copiedAt: new Date().toISOString(),
    product,
    images: records.map(({ _id, ...record }) => ({ ...record, color: colorById.get(_id) ?? '' })),
  };

  await writeClipboard(JSON.stringify(payload));

  return payload;
}

export function parseProductClipboard(text: string): ProductClipboard | null {
  try {
    const data = JSON.parse(text.trim());

    return data?.type === PRODUCT_CLIPBOARD_TYPE && data.product && Array.isArray(data.images) ? data : null;
  } catch {
    return null;
  }
}

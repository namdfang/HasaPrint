import { createZodDto } from '@anatine/zod-nestjs';
import { extendApi } from '@anatine/zod-openapi';
import { z } from 'zod';

import { PageQueryZod, PageResZod, ResZod } from '@shared/types';
import { IDZod } from '@shared/constants';

// Kho nguồn (Supplier Catalog): listing đồng bộ từ nhà cung cấp ngoài (hiện là nexus kho Mỹ), gộp thành nhóm
// rồi đẩy lên catalog chính. Chỉ SuperAdmin thấy. API không bao giờ trả tên/mã/địa chỉ gốc của nguồn.

export const SupplierGroupStatus = {
  Draft: 'draft',
  Published: 'published',
  Ignored: 'ignored',
} as const;
export type SupplierGroupStatus = (typeof SupplierGroupStatus)[keyof typeof SupplierGroupStatus];

export const SupplierListingStatus = {
  Active: 'active',
  Removed: 'removed',
} as const;
export type SupplierListingStatus = (typeof SupplierListingStatus)[keyof typeof SupplierListingStatus];

// Giá nguồn (CNY) → USD: ÷ tỷ giá rồi cộng markup cố định
export const SUPPLIER_CNY_PER_USD = 6.7;
export const SUPPLIER_MARKUP_USD = 2.5;

export const SupplierFactoryZod = z.object({
  _id: IDZod,
  code: z.string(), // F1, F2… (mã HasaPrint, không lộ tên gốc)
  state: z.string(), // CA, NY… ('' nếu chưa biết)
  label: z.string(), // "F2 (CA)" — giá trị trục Factory của variant
  shipFrom: z.string(), // "College Point, NY 11356" ('' nếu chưa biết)
  listingCount: z.number().optional(),
});
export type SupplierFactory = z.infer<typeof SupplierFactoryZod>;

export const SupplierListingZod = z.object({
  _id: IDZod,
  factoryId: IDZod,
  factoryLabel: z.string(),
  title: z.string(),
  printSide: z.string().nullable(), // '1 side' | '2 side' | '1 side + sleeves'… null = hàng không chia mặt in
  colors: z.string().array(),
  sizes: z.string().array(),
  priceCny: z.number(),
  priceUsd: z.number(), // đã cộng markup
  rate24h: z.number().nullable(),
  productionDays: z.tuple([z.number(), z.number()]).nullable(),
  status: z.nativeEnum(SupplierListingStatus),
  image: z.string().optional(),
  hasComboPrices: z.boolean(),
  issues: z.string().array(),
});
export type SupplierListing = z.infer<typeof SupplierListingZod>;

// Category gợi ý cho nhóm: có sẵn (categoryId) hoặc chưa có (isNew — tạo dưới parentId khi áp dụng)
export const SupplierCategorySuggestionZod = z.object({
  categoryId: z.string().optional(),
  name: z.string(),
  path: z.string(), // "Home Decor & Living › Wall & Outdoor Decor › Wall Art"
  parentId: z.string().optional(),
  isNew: z.boolean(),
});
export type SupplierCategorySuggestion = z.infer<typeof SupplierCategorySuggestionZod>;

export const SupplierGroupZod = z.object({
  _id: IDZod,
  title: z.string(),
  status: z.nativeEnum(SupplierGroupStatus),
  categoryId: z.string().optional(),
  suggestedCategory: SupplierCategorySuggestionZod.nullable(),
  providerId: z.string().optional(),
  productId: z.string().optional(),
  listingCount: z.number(),
  factoryCount: z.number(),
  minPriceUsd: z.number(),
  maxPriceUsd: z.number(),
  image: z.string().optional(),
  issues: z.string().array(),
  changes: z.string().array(), // thay đổi từ nguồn sau lần đẩy gần nhất
  manual: z.boolean(),
  lastPushedAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional(),
});
export type SupplierGroup = z.infer<typeof SupplierGroupZod>;

// Bản xem trước sản phẩm sẽ đẩy lên catalog (Color × Size × Factory + modifier mặt in)
export const SupplierPreviewVariantZod = z.object({
  sku: z.string(),
  options: z.string().array(),
  price: z.number(),
  providerPrice: z.number(),
  rate24h: z.number().nullable(),
  estimated: z.boolean(), // true = chưa có giá từng tổ hợp, đang dùng giá thấp nhất của listing
});
export type SupplierPreviewVariant = z.infer<typeof SupplierPreviewVariantZod>;

export const SupplierPreviewZod = z.object({
  optionNames: z.string().array(),
  variants: SupplierPreviewVariantZod.array(),
  printSides: z.object({ name: z.string(), priceDelta: z.number() }).array(),
  shippingMethods: z.object({ name: z.string(), shippingFee: z.number() }).array(),
  factories: z
    .object({ label: z.string(), shipFrom: z.string(), rate24h: z.number().nullable(), productionDays: z.string(), sides: z.string().array() })
    .array(),
  description: z.string(),
  sizeGuide: z.string(),
  printGuide: z.string(),
  images: z.object({ url: z.string(), color: z.string() }).array(),
  warnings: z.string().array(),
});
export type SupplierPreview = z.infer<typeof SupplierPreviewZod>;

export const SupplierGroupDetailZod = SupplierGroupZod.extend({
  listings: SupplierListingZod.array(),
  preview: SupplierPreviewZod,
});
export type SupplierGroupDetail = z.infer<typeof SupplierGroupDetailZod>;

export const SupplierSyncStatusZod = z.object({
  running: z.boolean(),
  step: z.string(),
  done: z.number(),
  total: z.number(),
  startedAt: z.string().optional(),
  finishedAt: z.string().optional(),
  error: z.string().optional(),
  stats: z.record(z.number()).optional(),
});
export type SupplierSyncStatus = z.infer<typeof SupplierSyncStatusZod>;

//
export const GetSupplierGroupsZod = PageQueryZod.extend({
  status: z.nativeEnum(SupplierGroupStatus).optional(),
  hasChanges: z.enum(['true', 'false']).optional(),
});
export type GetSupplierGroups = z.infer<typeof GetSupplierGroupsZod>;
export class GetSupplierGroupsDto extends createZodDto(extendApi(GetSupplierGroupsZod)) {}
export const GetSupplierGroupsResZod = PageResZod.extend({ data: SupplierGroupZod.array() });
export class GetSupplierGroupsResDto extends createZodDto(extendApi(GetSupplierGroupsResZod)) {}

export const GetSupplierGroupResZod = ResZod.extend({ data: SupplierGroupDetailZod });
export class GetSupplierGroupResDto extends createZodDto(extendApi(GetSupplierGroupResZod)) {}

export const UpdateSupplierGroupZod = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  categoryId: IDZod.optional(),
  providerId: IDZod.optional(),
  status: z.enum([SupplierGroupStatus.Draft, SupplierGroupStatus.Ignored]).optional(),
});
export type UpdateSupplierGroup = z.infer<typeof UpdateSupplierGroupZod>;
export class UpdateSupplierGroupDto extends createZodDto(extendApi(UpdateSupplierGroupZod)) {}

export const MergeSupplierGroupsZod = z.object({
  groupIds: IDZod.array().min(2),
});
export type MergeSupplierGroups = z.infer<typeof MergeSupplierGroupsZod>;
export class MergeSupplierGroupsDto extends createZodDto(extendApi(MergeSupplierGroupsZod)) {}

export const SplitSupplierGroupZod = z.object({
  listingIds: IDZod.array().min(1),
});
export type SplitSupplierGroup = z.infer<typeof SplitSupplierGroupZod>;
export class SplitSupplierGroupDto extends createZodDto(extendApi(SplitSupplierGroupZod)) {}

// Áp category gợi ý: groupIds rỗng = mọi nhóm chưa đẩy, chưa có category; overwrite = thay cả category đã chọn
export const ApplySupplierCategoriesZod = z.object({
  groupIds: IDZod.array().optional(),
  overwrite: z.boolean().optional(),
});
export type ApplySupplierCategories = z.infer<typeof ApplySupplierCategoriesZod>;
export class ApplySupplierCategoriesDto extends createZodDto(extendApi(ApplySupplierCategoriesZod)) {}
export const ApplySupplierCategoriesResZod = ResZod.extend({
  data: z.object({ updated: z.number(), skipped: z.number(), createdCategories: z.string().array() }),
});
export class ApplySupplierCategoriesResDto extends createZodDto(extendApi(ApplySupplierCategoriesResZod)) {}

export const PushSupplierGroupZod = z.object({
  categoryId: IDZod,
  providerId: IDZod,
});
export type PushSupplierGroup = z.infer<typeof PushSupplierGroupZod>;
export class PushSupplierGroupDto extends createZodDto(extendApi(PushSupplierGroupZod)) {}

// Đẩy nhiều nhóm một lần (chạy nền, lần lượt): nhóm chưa có category dùng category gợi ý (tạo nếu chưa có)
export const PushManySupplierGroupsZod = z.object({
  groupIds: IDZod.array().min(1).max(300),
  providerId: IDZod,
});
export type PushManySupplierGroups = z.infer<typeof PushManySupplierGroupsZod>;
export class PushManySupplierGroupsDto extends createZodDto(extendApi(PushManySupplierGroupsZod)) {}

export const SupplierPushResultZod = z.object({
  groupId: z.string(),
  title: z.string(),
  ok: z.boolean(),
  created: z.boolean().optional(),
  productId: z.string().optional(),
  message: z.string().optional(),
});
export type SupplierPushResult = z.infer<typeof SupplierPushResultZod>;

export const SupplierPushStatusZod = z.object({
  running: z.boolean(),
  done: z.number(),
  total: z.number(),
  startedAt: z.string().optional(),
  finishedAt: z.string().optional(),
  results: SupplierPushResultZod.array(),
});
export type SupplierPushStatus = z.infer<typeof SupplierPushStatusZod>;
export const SupplierPushStatusResZod = ResZod.extend({ data: SupplierPushStatusZod });
export class SupplierPushStatusResDto extends createZodDto(extendApi(SupplierPushStatusResZod)) {}

export const SupplierGroupResZod = ResZod.extend({ data: SupplierGroupZod });
export class SupplierGroupResDto extends createZodDto(extendApi(SupplierGroupResZod)) {}

export const PushSupplierGroupResZod = ResZod.extend({
  data: z.object({ productId: z.string(), created: z.boolean(), variantCount: z.number(), warnings: z.string().array() }),
});
export class PushSupplierGroupResDto extends createZodDto(extendApi(PushSupplierGroupResZod)) {}

export const SupplierSyncStatusResZod = ResZod.extend({ data: SupplierSyncStatusZod });
export class SupplierSyncStatusResDto extends createZodDto(extendApi(SupplierSyncStatusResZod)) {}

export const GetSupplierFactoriesResZod = ResZod.extend({ data: SupplierFactoryZod.array() });
export class GetSupplierFactoriesResDto extends createZodDto(extendApi(GetSupplierFactoriesResZod)) {}

export const EmptySupplierBodyZod = z.object({});
export class EmptySupplierBodyDto extends createZodDto(extendApi(EmptySupplierBodyZod)) {}

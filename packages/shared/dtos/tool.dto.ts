import { createZodDto } from '@anatine/zod-nestjs';
import { extendApi } from '@anatine/zod-openapi';
import { z } from 'zod';

import { IDZod } from '@shared/constants';
import { ToolType } from '@shared/enums';
import { ResZod } from '@shared/types';

import { ResImageZod } from './upload.dto';

// Cấu hình hiển thị tool: mỗi tool -> danh sách userId được thấy. Mặc định không ai thấy; SuperAdmin luôn thấy tất cả.
export const ToolVisibilityZod = z.record(z.nativeEnum(ToolType), z.array(IDZod));
export type ToolVisibility = z.infer<typeof ToolVisibilityZod>;

export class UpdateToolVisibilityDto extends createZodDto(extendApi(z.object({ visibility: ToolVisibilityZod }))) {}
export class GetToolVisibilityResDto extends createZodDto(
  extendApi(ResZod.extend({ data: z.object({ visibility: ToolVisibilityZod }) })),
) {}
export class GetMyToolsResDto extends createZodDto(
  extendApi(ResZod.extend({ data: z.object({ tools: z.array(z.nativeEnum(ToolType)) }) })),
) {}

export const ToolPriceCheckZod = z.object({
  externalIds: z.array(z.string().trim().min(1).max(200)).min(1).max(2000),
  // Admin/SuperAdmin có thể tra hộ seller khác; user thường chỉ tra đơn của chính mình
  userId: IDZod.optional(),
});
export type ToolPriceCheck = z.infer<typeof ToolPriceCheckZod>;
export class ToolPriceCheckDto extends createZodDto(extendApi(ToolPriceCheckZod)) {}

// PE -> HS: map productId PrintEra -> productId HasaPrint (không có entry = dùng cùng id 2 hệ)
export const PeToHsMapItemZod = z.object({
  peProductId: z.string().trim().min(1),
  hsProductId: z.string().trim().min(1),
});
export type PeToHsMapItem = z.infer<typeof PeToHsMapItemZod>;

export class UpdatePeToHsMapDto extends createZodDto(extendApi(z.object({ items: z.array(PeToHsMapItemZod).max(100) }))) {}
export class GetPeToHsMapResDto extends createZodDto(
  extendApi(ResZod.extend({ data: z.object({ items: z.array(PeToHsMapItemZod) }) })),
) {}

export const ToolPeToHsZod = z.object({
  variantIds: z.array(z.string().trim().min(1).max(50)).min(1).max(2000),
});
export type ToolPeToHs = z.infer<typeof ToolPeToHsZod>;
export class ToolPeToHsDto extends createZodDto(extendApi(ToolPeToHsZod)) {}

export const ToolPeToHsResultZod = z.object({
  variantId: z.string(),
  found: z.boolean(),
  peProductTitle: z.string().nullable(),
  color: z.string().nullable(),
  size: z.string().nullable(),
  hsProductId: z.string().nullable(),
  hsSku: z.string().nullable(),
  error: z.string().nullable(),
});
export type ToolPeToHsResult = z.infer<typeof ToolPeToHsResultZod>;
export class ToolPeToHsResDto extends createZodDto(extendApi(ResZod.extend({ data: z.array(ToolPeToHsResultZod) }))) {}

// Cotik -> HS: FE parse file Cotik ra (type, color, size) từng dòng; BE nhận diện product
// theo type (dùng chung map PE->HS để redirect nếu có) rồi tra SKU HS theo color + size.
export const ToolCotikToHsItemZod = z.object({
  type: z.string().trim().max(100),
  color: z.string().trim().max(100),
  size: z.string().trim().max(20),
});
export type ToolCotikToHsItem = z.infer<typeof ToolCotikToHsItemZod>;

export const ToolCotikToHsZod = z.object({
  items: z.array(ToolCotikToHsItemZod).min(1).max(2000),
});
export type ToolCotikToHs = z.infer<typeof ToolCotikToHsZod>;
export class ToolCotikToHsDto extends createZodDto(extendApi(ToolCotikToHsZod)) {}

export const ToolCotikToHsResultZod = z.object({
  type: z.string(),
  color: z.string(),
  size: z.string(),
  found: z.boolean(),
  hsProductId: z.string().nullable(),
  hsProductTitle: z.string().nullable(),
  hsSku: z.string().nullable(),
  error: z.string().nullable(),
});
export type ToolCotikToHsResult = z.infer<typeof ToolCotikToHsResultZod>;
export class ToolCotikToHsResDto extends createZodDto(
  extendApi(ResZod.extend({ data: z.array(ToolCotikToHsResultZod) })),
) {}

// PV -> HS: import đơn export từ 1 instance PrintVerse khác (chỉ chứa Product Code = providerSku/Factory SKU).
// BE tra ngược providerSku đã lưu trên ProductVariant của instance hiện tại ra sku public.
export const ToolPvToHsItemZod = z.object({
  providerSku: z.string().trim().min(1).max(100),
});
export type ToolPvToHsItem = z.infer<typeof ToolPvToHsItemZod>;

export const ToolPvToHsZod = z.object({
  items: z.array(ToolPvToHsItemZod).min(1).max(2000),
});
export type ToolPvToHs = z.infer<typeof ToolPvToHsZod>;
export class ToolPvToHsDto extends createZodDto(extendApi(ToolPvToHsZod)) {}

export const ToolPvToHsResultZod = z.object({
  providerSku: z.string(),
  found: z.boolean(),
  productTitle: z.string().nullable(),
  sku: z.string().nullable(),
  error: z.string().nullable(),
});
export type ToolPvToHsResult = z.infer<typeof ToolPvToHsResultZod>;
export class ToolPvToHsResDto extends createZodDto(extendApi(ResZod.extend({ data: z.array(ToolPvToHsResultZod) }))) {}

// Hapix Clone: fetch data sản phẩm từ hapixprint.com theo link/route name để clone sang HasaPrint
export const ToolHapixProductZod = z.object({
  url: z.string().trim().min(1).max(500),
});
export type ToolHapixProduct = z.infer<typeof ToolHapixProductZod>;
export class ToolHapixProductDto extends createZodDto(extendApi(ToolHapixProductZod)) {}

export const ToolHapixSkuZod = z.object({
  color: z.string(),
  size: z.string(),
  price: z.number(),
  variantCode: z.string(),
});
export type ToolHapixSku = z.infer<typeof ToolHapixSkuZod>;

export const ToolHapixProductResultZod = z.object({
  routeName: z.string(),
  title: z.string(),
  spu: z.string(),
  description: z.string(),
  precautions: z.string(),
  printGuide: z.string(),
  importantNotes: z.string(),
  material: z.string(),
  productionTime: z.string(),
  images: z.array(z.string()),
  skus: z.array(ToolHapixSkuZod),
});
export type ToolHapixProductResult = z.infer<typeof ToolHapixProductResultZod>;
export class ToolHapixProductResDto extends createZodDto(
  extendApi(ResZod.extend({ data: ToolHapixProductResultZod })),
) {}

export const ToolHapixImportImagesZod = z.object({
  urls: z.array(z.string().trim().url().max(500)).min(1).max(20),
});
export type ToolHapixImportImages = z.infer<typeof ToolHapixImportImagesZod>;
export class ToolHapixImportImagesDto extends createZodDto(extendApi(ToolHapixImportImagesZod)) {}

export const ToolHapixImportImageResultZod = z.object({
  url: z.string(),
  image: ResImageZod.nullable(),
  error: z.string().nullable(),
});
export type ToolHapixImportImageResult = z.infer<typeof ToolHapixImportImageResultZod>;
export class ToolHapixImportImagesResDto extends createZodDto(
  extendApi(ResZod.extend({ data: z.array(ToolHapixImportImageResultZod) })),
) {}

// Nexus Clone: fetch data sản phẩm nguồn Nexus theo link/id để clone sang HasaPrint (giá CNY quy ra USD)
export const ToolNexusProductZod = z.object({
  url: z.string().trim().min(1).max(500),
});
export type ToolNexusProduct = z.infer<typeof ToolNexusProductZod>;
export class ToolNexusProductDto extends createZodDto(extendApi(ToolNexusProductZod)) {}

export const ToolNexusSkuZod = z.object({
  color: z.string(),
  size: z.string(),
  priceCny: z.number(),
  price: z.number(),
  forSale: z.boolean(),
});
export type ToolNexusSku = z.infer<typeof ToolNexusSkuZod>;

export const ToolNexusCategoryZod = z.object({
  name: z.string(),
  enName: z.string(),
});
export type ToolNexusCategory = z.infer<typeof ToolNexusCategoryZod>;

export const ToolNexusShippingZod = z.object({
  // Phí Ship By Seller (USD) = tuyến rẻ nhất đi US không phải tuyến dùng label của seller; null = nexus không có tuyến nào
  sellerFee: z.number().nullable(),
  sellerRoute: z.string().nullable(),
  shippingTime: z.tuple([z.number(), z.number()]).nullable(),
});
export type ToolNexusShipping = z.infer<typeof ToolNexusShippingZod>;

export const ToolNexusProductResultZod = z.object({
  id: z.string(),
  sourceUrl: z.string().optional(),
  code: z.string(),
  title: z.string(),
  titleCn: z.string(),
  description: z.string(),
  material: z.string(),
  technology: z.string(),
  productionTime: z.string(),
  produceCountry: z.string(),
  sizeGuide: z.string(),
  saleMaterials: z.string(),
  warehouseInfo: z.string(),
  detailImages: z.string(),
  categoryPath: z.array(ToolNexusCategoryZod),
  images: z.array(z.object({ url: z.string(), color: z.string() })),
  skus: z.array(ToolNexusSkuZod),
  shipping: ToolNexusShippingZod,
  cnyPerUsd: z.number(),
});
export type ToolNexusProductResult = z.infer<typeof ToolNexusProductResultZod>;
export class ToolNexusProductResDto extends createZodDto(extendApi(ResZod.extend({ data: ToolNexusProductResultZod }))) {}

export class ToolNexusImportImagesDto extends createZodDto(extendApi(ToolHapixImportImagesZod)) {}
export class ToolNexusImportImagesResDto extends createZodDto(
  extendApi(ResZod.extend({ data: z.array(ToolHapixImportImageResultZod) })),
) {}

export const ToolPriceCheckResultZod = z.object({
  externalId: z.string(),
  found: z.boolean(),
  total: z.number().nullable(),
});
export type ToolPriceCheckResult = z.infer<typeof ToolPriceCheckResultZod>;
export class ToolPriceCheckResDto extends createZodDto(
  extendApi(ResZod.extend({ data: z.array(ToolPriceCheckResultZod) })),
) {}

// Tài khoản orbit (hệ thống fulfillment ngoài) đang active — SuperAdmin switch trong Tools > Settings.
// accounts = danh sách key khai báo trong env API (ORBIT_USERNAME/PASSWORD = 'main' + ORBIT_ACCOUNTS).
export const OrbitAccountConfigZod = z.object({
  accounts: z.array(z.string()),
  active: z.string(),
});
export type OrbitAccountConfig = z.infer<typeof OrbitAccountConfigZod>;
export class GetOrbitAccountResDto extends createZodDto(extendApi(ResZod.extend({ data: OrbitAccountConfigZod }))) {}

export const UpdateOrbitAccountZod = z.object({ active: z.string().trim().min(1).max(50) });
export class UpdateOrbitAccountDto extends createZodDto(extendApi(UpdateOrbitAccountZod)) {}

// Dựng ảnh chuẩn (Catalog Studio) ở trang Edit Product — chỉ SuperAdmin. Ảnh nguồn: link CDN của ảnh sản phẩm hoặc data URL.
export const STUDIO_REMBG_MODELS = ['isnet-general-use', 'u2net', 'birefnet-general', 'silueta'] as const;
const StudioSourceZod = z
  .string()
  .max(14_000_000)
  .refine((s) => /^https?:\/\//.test(s) || /^data:image\/(png|jpe?g|webp);base64,/.test(s), 'Ảnh nguồn không hợp lệ');

export const StudioBadgeZod = z.object({
  icon: z.string().regex(/^[A-Za-z0-9]{1,40}$/),
  line1: z.string().trim().min(1).max(30),
  line2: z.string().trim().max(30).default(''),
});
export const StudioSettingsZod = z.object({
  madeIn: z.string().trim().min(2).max(4).default('US'),
  badges: z.array(StudioBadgeZod).length(3),
  layout: z
    .object({
      scale: z.number().min(0.5).max(1.3).default(1),
      offsetX: z.number().min(-300).max(300).default(0),
      offsetY: z.number().min(-300).max(300).default(0),
    })
    .default({}),
  rembgModel: z.enum(STUDIO_REMBG_MODELS).default('isnet-general-use'),
  // false: ghép nguyên ảnh gốc (không rembg, không bóng đổ, không trả ảnh nền trơn)
  removeBackground: z.boolean().default(true),
});
export type StudioSettings = z.infer<typeof StudioSettingsZod>;

export const StudioMetaZod = z.object({
  icons: z.array(z.string()),
  models: z.array(z.string()),
  rembg: z.boolean(),
  claude: z.boolean(),
});
export type StudioMeta = z.infer<typeof StudioMetaZod>;
export class GetStudioMetaResDto extends createZodDto(extendApi(ResZod.extend({ data: StudioMetaZod }))) {}

export const StudioRenderZod = z.object({ source: StudioSourceZod, settings: StudioSettingsZod });
export type StudioRender = z.infer<typeof StudioRenderZod>;
export class StudioRenderDto extends createZodDto(extendApi(StudioRenderZod)) {}
export const StudioRenderResultZod = z.object({ thumbnail: z.string(), clean: z.string().nullable() });
export type StudioRenderResult = z.infer<typeof StudioRenderResultZod>;
export class StudioRenderResDto extends createZodDto(extendApi(ResZod.extend({ data: StudioRenderResultZod }))) {}

export const StudioAiZod = z.object({
  source: StudioSourceZod,
  settings: StudioSettingsZod,
  prompt: z.string().trim().min(1).max(2000),
  title: z.string().max(500).optional(),
  description: z.string().max(10_000).optional(), // FE gửi chữ thuần (bỏ HTML), cắt 4000 ký tự
});
export type StudioAi = z.infer<typeof StudioAiZod>;
export class StudioAiDto extends createZodDto(extendApi(StudioAiZod)) {}
export const StudioAiResultZod = z.object({ settings: StudioSettingsZod, message: z.string() });
export type StudioAiResult = z.infer<typeof StudioAiResultZod>;
export class StudioAiResDto extends createZodDto(extendApi(ResZod.extend({ data: StudioAiResultZod }))) {}

// Ảnh đã dựng (data URL JPEG/PNG trả từ render) → upload R2 thành ProductImage.
export const StudioPushZod = z.object({
  images: z
    .array(z.string().max(6_000_000).regex(/^data:image\/(png|jpeg);base64,/))
    .min(1)
    .max(4),
});
export type StudioPush = z.infer<typeof StudioPushZod>;
export class StudioPushDto extends createZodDto(extendApi(StudioPushZod)) {}
export class StudioPushResDto extends createZodDto(extendApi(ResZod.extend({ data: z.array(ResImageZod) }))) {}

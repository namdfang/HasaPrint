import { createZodDto } from '@anatine/zod-nestjs';
import { extendApi } from '@anatine/zod-openapi';
import { z } from 'zod';

import { IDZod, ResZod } from '..';

// Đẩy đơn sang nhà máy Nexus (Open API) — chỉ SuperAdmin. Mỗi đơn HasaPrint có tối đa
// 1 bản ghi nexusOrders (khóa orderId); third_order_id bên Nexus = External ID của đơn (không có thì order.code).

export const NexusPushStatus = {
  Pushing: 'Pushing',
  Pushed: 'Pushed',
  Failed: 'Failed',
  Canceled: 'Canceled',
} as const;
export type NexusPushStatus = (typeof NexusPushStatus)[keyof typeof NexusPushStatus];

export const NexusLabelStatus = {
  None: 'None',
  Uploading: 'Uploading',
  Uploaded: 'Uploaded',
  Failed: 'Failed',
} as const;
export type NexusLabelStatus = (typeof NexusLabelStatus)[keyof typeof NexusLabelStatus];

export const NexusOrderItemZod = z.object({
  lineItemId: z.string(),
  sku: z.string(),
  basicProductId: z.number(),
  colorId: z.number(),
  sizeId: z.number(),
  quantity: z.number(),
  productId: z.number().optional(), // sản phẩm Nexus dựng từ design (quickCreate)
  views: z.number().array(), // 1 = mặt trước, 2 = mặt sau
});
export type NexusOrderItem = z.infer<typeof NexusOrderItemZod>;

export const NexusOrderZod = z.object({
  _id: IDZod,
  orderId: z.string(),
  orderCode: z.string(),
  thirdOrderId: z.string().optional(), // mã đơn gửi Nexus: External ID (không có thì mã HasaPrint), đẩy lại sau khi hủy thêm hậu tố -2, -3...
  pushStatus: z.nativeEnum(NexusPushStatus),
  nexusOrderId: z.number().optional(),
  nexusStatus: z.number().optional(),
  nexusStatusText: z.string().optional(),
  isPaid: z.boolean(),
  totalAmount: z.number().optional(),
  labelStatus: z.nativeEnum(NexusLabelStatus),
  trackingNumber: z.string().optional(),
  items: NexusOrderItemZod.array(),
  error: z.string().optional(),
  pushedAt: z.string().optional(),
  paidAt: z.string().optional(),
  syncedAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type NexusOrder = z.infer<typeof NexusOrderZod>;

export const NexusOrderIdsZod = z.object({
  orderIds: IDZod.array().min(1).max(200),
});
export class NexusOrderIdsDto extends createZodDto(extendApi(NexusOrderIdsZod)) {}

export const GetNexusOrdersZod = z.object({
  orderIds: z.string().min(1), // danh sách id đơn, phân tách bằng dấu phẩy
});
export class GetNexusOrdersDto extends createZodDto(extendApi(GetNexusOrdersZod)) {}

export const GetNexusOrdersResZod = ResZod.extend({
  data: NexusOrderZod.array(),
});
export class GetNexusOrdersResDto extends createZodDto(extendApi(GetNexusOrdersResZod)) {}

export const NexusSkippedOrderZod = z.object({
  orderId: z.string(),
  code: z.string(),
  reason: z.string(),
});

export const PushNexusOrdersResZod = ResZod.extend({
  data: z.object({
    queued: z.number(),
    skipped: NexusSkippedOrderZod.array(),
  }),
});
export class PushNexusOrdersResDto extends createZodDto(extendApi(PushNexusOrdersResZod)) {}

export const PayNexusOrdersResZod = ResZod.extend({
  data: z.object({
    paid: z.number(),
    totalAmount: z.number(),
    balance: z.number().optional(),
    skipped: NexusSkippedOrderZod.array(),
  }),
});
export class PayNexusOrdersResDto extends createZodDto(extendApi(PayNexusOrdersResZod)) {}

export const CancelNexusOrdersResZod = ResZod.extend({
  data: z.object({
    canceled: z.number(),
    skipped: NexusSkippedOrderZod.array(),
  }),
});
export class CancelNexusOrdersResDto extends createZodDto(extendApi(CancelNexusOrdersResZod)) {}

// Import đơn bằng cách dán dòng (Tab) — mỗi dòng: Order ID, mã phôi Nexus, số lượng, size, màu, link design mặt trước,
// link mặt sau hoặc SKU người bán (`xxx-<mã item Nexus>`), mockup, tracking, link label, [địa chỉ tuỳ chọn].
// Đơn tạo trong tài khoản người dán; chưa đẩy Nexus (đẩy bằng menu Nexus ở bảng Orders).
export const NexusImportZod = z.object({
  text: z.string().min(1).max(2_000_000),
});
export class NexusImportDto extends createZodDto(extendApi(NexusImportZod)) {}

// Lỗi / cảnh báo theo mã — web dịch qua i18n `orders.nexusImport.issue.<code>`.
export const NexusImportIssueZod = z.object({
  code: z.string(),
  params: z.record(z.union([z.string(), z.number()])).optional(),
});
export type NexusImportIssue = z.infer<typeof NexusImportIssueZod>;

export const NexusImportRowZod = z.object({
  line: z.number(), // số dòng trong đoạn dán (bắt đầu từ 1)
  externalId: z.string(),
  nexusCode: z.string(),
  quantity: z.number(),
  size: z.string(),
  color: z.string(),
  frontUrl: z.string().optional(),
  backUrl: z.string().optional(),
  reference: z.string().optional(), // SKU người bán ở cột 7 (khi không phải link)
  mockupUrl: z.string().optional(),
  trackingNumber: z.string().optional(),
  labelUrl: z.string().optional(),
  address: z.object({
    firstName: z.string(),
    lastName: z.string().optional(),
    addressLine1: z.string(),
    addressLine2: z.string().optional(),
    city: z.string(),
    region: z.string(),
    zip: z.string(),
    phone: z.string().optional(),
  }),
  addressPlaceholder: z.boolean(),
  // Kết quả tra phôi
  basicProductId: z.number().optional(),
  productName: z.string().optional(),
  designPixels: z.string().optional(), // kích thước design khuyên dùng của phôi, vd 3114x2364
  nexusSize: z.string().optional(),
  nexusColor: z.string().optional(),
  itemCode: z.string().optional(),
  sku: z.string().optional(), // SKU HasaPrint (skuMap của Supplier Catalog)
  errors: NexusImportIssueZod.array(),
  warnings: NexusImportIssueZod.array(),
  // Sau khi import
  imported: z.boolean().optional(),
  orderCode: z.string().optional(),
  result: z.string().optional(),
});
export type NexusImportRow = z.infer<typeof NexusImportRowZod>;

export const NexusImportResZod = ResZod.extend({
  data: z.object({
    rows: NexusImportRowZod.array(),
    imported: z.number(), // số đơn tạo thành công (0 khi chỉ kiểm tra)
  }),
});
export class NexusImportResDto extends createZodDto(extendApi(NexusImportResZod)) {}

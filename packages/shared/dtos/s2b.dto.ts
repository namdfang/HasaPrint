import { createZodDto } from '@anatine/zod-nestjs';
import { extendApi } from '@anatine/zod-openapi';
import { z } from 'zod';

import { IDZod, ResZod } from '..';

// Đẩy đơn sang nhà máy S2B (Open API s2bdiy.com) — chỉ Admin/SuperAdmin. Mỗi đơn HasaPrint có tối đa
// 1 bản ghi s2bOrders (khóa orderId); third_order_id bên S2B = mã đơn HasaPrint (order.code).

export const S2bPushStatus = {
  Pushing: 'Pushing',
  Pushed: 'Pushed',
  Failed: 'Failed',
  Canceled: 'Canceled',
} as const;
export type S2bPushStatus = (typeof S2bPushStatus)[keyof typeof S2bPushStatus];

export const S2bLabelStatus = {
  None: 'None',
  Uploading: 'Uploading',
  Uploaded: 'Uploaded',
  Failed: 'Failed',
} as const;
export type S2bLabelStatus = (typeof S2bLabelStatus)[keyof typeof S2bLabelStatus];

export const S2bOrderItemZod = z.object({
  lineItemId: z.string(),
  sku: z.string(),
  basicProductId: z.number(),
  colorId: z.number(),
  sizeId: z.number(),
  quantity: z.number(),
  productId: z.number().optional(), // sản phẩm S2B dựng từ design (quickCreate)
  views: z.number().array(), // 1 = mặt trước, 2 = mặt sau
});
export type S2bOrderItem = z.infer<typeof S2bOrderItemZod>;

export const S2bOrderZod = z.object({
  _id: IDZod,
  orderId: z.string(),
  orderCode: z.string(),
  thirdOrderId: z.string().optional(), // mã đơn gửi S2B: mã HasaPrint, đẩy lại sau khi hủy thêm hậu tố -2, -3...
  pushStatus: z.nativeEnum(S2bPushStatus),
  s2bOrderId: z.number().optional(),
  s2bStatus: z.number().optional(),
  s2bStatusText: z.string().optional(),
  isPaid: z.boolean(),
  totalAmount: z.number().optional(),
  labelStatus: z.nativeEnum(S2bLabelStatus),
  trackingNumber: z.string().optional(),
  items: S2bOrderItemZod.array(),
  error: z.string().optional(),
  pushedAt: z.string().optional(),
  paidAt: z.string().optional(),
  syncedAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type S2bOrder = z.infer<typeof S2bOrderZod>;

export const S2bOrderIdsZod = z.object({
  orderIds: IDZod.array().min(1).max(200),
});
export class S2bOrderIdsDto extends createZodDto(extendApi(S2bOrderIdsZod)) {}

export const GetS2bOrdersZod = z.object({
  orderIds: z.string().min(1), // danh sách id đơn, phân tách bằng dấu phẩy
});
export class GetS2bOrdersDto extends createZodDto(extendApi(GetS2bOrdersZod)) {}

export const GetS2bOrdersResZod = ResZod.extend({
  data: S2bOrderZod.array(),
});
export class GetS2bOrdersResDto extends createZodDto(extendApi(GetS2bOrdersResZod)) {}

export const S2bSkippedOrderZod = z.object({
  orderId: z.string(),
  code: z.string(),
  reason: z.string(),
});

export const PushS2bOrdersResZod = ResZod.extend({
  data: z.object({
    queued: z.number(),
    skipped: S2bSkippedOrderZod.array(),
  }),
});
export class PushS2bOrdersResDto extends createZodDto(extendApi(PushS2bOrdersResZod)) {}

export const PayS2bOrdersResZod = ResZod.extend({
  data: z.object({
    paid: z.number(),
    totalAmount: z.number(),
    balance: z.number().optional(),
    skipped: S2bSkippedOrderZod.array(),
  }),
});
export class PayS2bOrdersResDto extends createZodDto(extendApi(PayS2bOrdersResZod)) {}

export const CancelS2bOrdersResZod = ResZod.extend({
  data: z.object({
    canceled: z.number(),
    skipped: S2bSkippedOrderZod.array(),
  }),
});
export class CancelS2bOrdersResDto extends createZodDto(extendApi(CancelS2bOrdersResZod)) {}

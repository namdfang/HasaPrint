import { createZodDto } from '@anatine/zod-nestjs';
import { extendApi } from '@anatine/zod-openapi';
import { z } from 'zod';

import { BaseEntityZod, PageQueryZod, PageResZod, ResZod } from '@shared/types';
import { OrderReviewStatus } from '@shared/constants';
import {
  BooleanZod,
  BulkImportUpdateOrderType,
  CODE_LENGTH,
  CodeZod,
  DESCRIPTION_MAX_LENGTH,
  DownloadStatus,
  EXTERNAL_ID_MAX_LENGTH,
  ExternalIDZod,
  getObjectValues,
  ID_LENGTH,
  IDZod,
  LabelService,
  Marketplace,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  NameZod,
  NOTE_MAX_LENGTH,
  NOTE_MIN_LENGTH,
  normalizeProductShippingMethod,
  optionalStringTransform,
  OptionalURLZod,
  OrderStatisticChartGroupBy,
  OrderStatisticChartType,
  OrderStatus,
  OrderType,
  PrintArea,
  PRIORITY_MAX,
  PRIORITY_MIN,
  ProductionLine,
  ProductShippingMethod,
  ProviderCode,
  QUANTITY_MAX,
  ShippingMethod,
  ShippingStatus,
  ShippingType,
  ThirdShippingService,
  TrackingNumberZod,
  TrackingStatus,
  TransactionZod,
  URLZod,
} from '..';
import { CreateLineItemZod } from './order-item.dto';

export const ShippingAddressZod = z.object({
  firstName: NameZod,
  lastName: z.string().min(0).optional(),
  email: z.string().min(0).optional(),
  phone: z.string().min(0).max(NAME_MAX_LENGTH).trim().optional(),
  addressLine1: z.string().min(0).max(DESCRIPTION_MAX_LENGTH).trim(),
  addressLine2: z.string().min(0).max(DESCRIPTION_MAX_LENGTH).trim().optional(),
  city: NameZod,
  zip: z.string().max(NAME_MAX_LENGTH).trim(),
  region: NameZod,
  country: NameZod,
});
export type ShippingAddress = z.infer<typeof ShippingAddressZod>;

export const OrderTrackingZod = z.object({
  trackingNumber: TrackingNumberZod,
  // carrierName: z.string().default('USPS'),
  carrierCode: z.string().default('USPS'),
  trackingUrl: z.string().trim().optional(),
  shippingLabelUrl: URLZod.optional(),
});
export type OrderTracking = z.infer<typeof OrderTrackingZod>;

export const OrderLogZod = z.object({
  status: z.nativeEnum(OrderStatus),
  date: z.date(),
  message: z.string().min(NOTE_MIN_LENGTH).max(NOTE_MAX_LENGTH).trim().optional(),
  statusChanged: z.boolean().default(true),
  updatedById: IDZod,
  hidden: z.boolean().optional(),
  actionType: z.string().optional(),
});
export type OrderLog = z.infer<typeof OrderLogZod>;

// Tổng hợp trạng thái đẩy design/mockup lên hệ thống ngoài của 1 đơn — đếm theo FILE duy nhất
// (mọi mặt design + mockup đầu mỗi item, dedupe ảnh trùng), trạng thái theo tài khoản orbit active.
export const PushSummaryZod = z.object({
  total: z.number(),
  pushed: z.number(),
  uploading: z.number(),
  failed: z.number(),
});
export type PushSummary = z.infer<typeof PushSummaryZod>;

export const OrderZod = BaseEntityZod.extend({
  externalId: ExternalIDZod,
  code: z.string(),
  shippingAddress: ShippingAddressZod.optional(),
  shippingMethod: z.enum(getObjectValues(ShippingMethod)).default(ShippingMethod.Standard),
  providerOrderId: z.string().optional(),
  providerOrderStatus: z.string().optional(),
  providerId: IDZod,
  providerOrderFetchedAt: z.date().optional(),
  type: z.enum(getObjectValues(OrderType)),
  userId: IDZod,
  status: z.nativeEnum(OrderStatus).default(OrderStatus.Pending),
  reviewStatus: z.nativeEnum(OrderReviewStatus).optional(),
  reviewedAt: z.coerce.date().optional(),
  priority: z.number().min(PRIORITY_MIN).max(PRIORITY_MAX),
  shippingStatus: z.nativeEnum(ShippingStatus).default(ShippingStatus.None),
  tracking: OrderTrackingZod.optional(),
  cancelCode: z.string().length(4).optional(),
  lineItemIds: z.array(IDZod),
  quantity: z.number(),
  logs: z.array(OrderLogZod),
  isPaid: z.boolean().default(false),
  storeId: IDZod,
  subTotal: z.number(),
  total: z.number(),
  providerTotal: z.number().optional(),
  // baseCost: giá gốc nhà máy (orbit realTotalAmount / import China) — BE chỉ trả cho Admin/SuperAdmin.
  baseCost: z.number().optional(),
  providerBaseCost: z.number().optional(),
  labelFee: z.number().optional(),
  shippingFee: z.number().optional(),
  extraItemFee: z.number().optional(),
  shippingType: z.nativeEnum(ShippingType).default(ShippingType.Label),
  labelService: z.enum(getObjectValues(LabelService)).default(LabelService.Tiktok),
  productionLine: z.enum(getObjectValues(ProductionLine)).default(ProductionLine.Standard),
  thirdShippingService: z.enum(getObjectValues(ThirdShippingService)).default(ThirdShippingService.None),
  labelFileId: IDZod.nullable(),
  downloadStatus: z.nativeEnum(DownloadStatus),
  downloadErrors: z.string().nullable(),
  sellerNote: z.string().min(NOTE_MIN_LENGTH).max(NOTE_MAX_LENGTH).optional(),
  systemNote: z.string().min(NOTE_MIN_LENGTH).max(NOTE_MAX_LENGTH).optional(),
  cancelNote: z.string().min(NOTE_MIN_LENGTH).max(NOTE_MAX_LENGTH).optional(),
  refundPercentage: z.number().optional(),
  refundAmount: z.number().optional(),
  welcomeDiscount: z.number().optional(),
  refundNote: z.string().min(NOTE_MIN_LENGTH).max(NOTE_MAX_LENGTH).optional(),
  personalization: z.string().min(NOTE_MIN_LENGTH).max(NOTE_MAX_LENGTH).optional(),
  //
  shipOutDate: z.coerce.date().optional(),
  shipmentReceivedDate: z.coerce.date().optional(),
  manifestDate: z.coerce.date().optional(),
  usArrivalDate: z.coerce.date().optional(),
  carrierReceiveDate: z.coerce.date().optional(),
  deliveredDate: z.coerce.date().optional(),
  // externalLink: z.string().min(NAME_MIN_LENGTH).max(DESCRIPTION_MAX_LENGTH).trim().optional(),
  archived: z.boolean().optional(),
  trackingStatus: z.nativeEnum(TrackingStatus).optional(),
  referrerId: z.string().optional(),
  referrerEmail: z.string().email().trim().optional(),
  isCombined: z.boolean().optional(),

  marketplace: z.enum(getObjectValues(Marketplace)).optional(),
  marketplaceOrderIds: z.array(ExternalIDZod).optional(),
  erpUserId: IDZod.optional(),
  erpUser: z.string().optional(),
  erpDepartment: z.string().optional(),

  // Partner API tagging — set when order created via /api/v1/partner/orders
  apiKeyId: z.string().optional(),
  partnerEnv: z.enum(['test', 'live']).optional(),
  partnerExternalRef: z.string().optional(),

  // Tổng hợp trạng thái đẩy hệ thống ngoài (orbit) tính LIVE từ record từng file trên tài khoản active —
  // dedupe theo ảnh (trùng design giữa các item tính 1 file). notPushed = total - pushed - uploading - failed.
  pushSummary: PushSummaryZod.optional(),
});
export type Order = z.infer<typeof OrderZod>;

// ===== Soát đơn (proofing) =====
// 1 ảnh (design hoặc mockup) trong màn soát, kèm dung lượng + kích thước resolve từ BE.
export const ReviewImageZod = z.object({
  _id: IDZod.optional(),
  label: z.string(), // 'Front' | 'Back' | 'Left' | 'Right' | 'Collar' | 'Mockup'
  url: z.string().optional(),
  previewUrl: z.string().optional(),
  thumbUrl: z.string().optional(),
  originalUrl: z.string().optional(), // ảnh gốc full-res để HIỂN THỊ (Drive CDN /original), servable trong <img>
  openUrl: z.string().optional(), // link ảnh gốc để mở tab mới (Drive /view), không phải link download
  fileSize: z.number().nullable().optional(), // bytes; null nếu không lấy được
  width: z.number().optional(),
  height: z.number().optional(),
  dpi: z.number().optional(),
  isGoogleDrive: z.boolean().optional(),
  isPrintReady: z.boolean().optional(), // true = ảnh đã resize chuẩn in (ảnh mới); false/undefined = ảnh gốc khách
  sourceImageId: IDZod.optional(), // ảnh gốc mà ảnh print-ready này được resize từ đó
  // Bản in print-ready đã Thay thế của design này — file lưu LOCAL trên server (PRINT_READY_DIR), không lên CDN.
  // Ảnh hiển thị vẫn là ảnh gốc khách; người soát thấy cờ "Đã có bản in" + trạng thái đã đẩy hệ thống ngoài hay chưa.
  // width/height... optional vì object này cũng dùng cho "trạng thái đẩy cross-đơn": link gốc đã/đang được đẩy
  // từ ĐƠN KHÁC (trùng design) -> đơn này chưa resize vẫn hiện banner Đang đẩy/Đã đẩy (không có bản in local).
  printReady: z
    .object({
      _id: IDZod,
      width: z.number().optional(),
      height: z.number().optional(),
      dpi: z.number().optional(),
      fileSize: z.number().optional(),
      fileName: z.string().optional(),
      remoteName: z.string(), // tên chuẩn đẩy hệ thống ngoài: CHỈ chữ+số viết liền, không đuôi — <barcode chữ+số>FRONT/BACK/LEFT/RIGHT/COLLAR (mockup: MU)
      pushed: z.boolean(), // đã đẩy lên hệ thống ngoài chưa (dựa remoteUrl/remotePushedAt)
      pushing: z.boolean().optional(), // file này ĐANG đẩy (record orbitUploads đang Uploading) -> banner "Đang đẩy"
      pushFailed: z.boolean().optional(), // lần đẩy gần nhất của file này LỖI (record Failed) -> banner đỏ nhạt
      remoteUrl: z.string().optional(), // imageUrl từ response orbit sau khi đẩy Success
      remoteThumbnailUrl: z.string().optional(), // thumbnailPath từ response orbit — FE dùng hiển thị nhanh
    })
    .optional(),
});
export type ReviewImage = z.infer<typeof ReviewImageZod>;

// Mặt in của design cần resize (map sang <side>ArtworkId của line item).
export const ReviewDesignSideZod = z.enum(['Front', 'Back', 'Left', 'Right', 'Collar']);
export type ReviewDesignSide = z.infer<typeof ReviewDesignSideZod>;

// Side mở rộng cho resize/replace: design các mặt HOẶC mockup (mockup addressing bằng mockupIndex trong body).
export const ReviewMediaSideZod = z.enum(['Front', 'Back', 'Left', 'Right', 'Collar', 'Mockup']);
export type ReviewMediaSide = z.infer<typeof ReviewMediaSideZod>;

export const ReviewLineItemViewZod = z.object({
  _id: IDZod,
  index: z.number().optional(),
  quantity: z.number(),
  productTitle: z.string().optional(),
  variantLabel: z.string().optional(),
  variantSku: z.string().optional(),
  printSide: z.string().optional(),
  printType: z.string().optional(),
  reviewStatus: z.nativeEnum(OrderReviewStatus).optional(),
  reviewNote: z.string().optional(),
  mockups: ReviewImageZod.array(),
  designs: ReviewImageZod.array(),
});
export type ReviewLineItemView = z.infer<typeof ReviewLineItemViewZod>;

export const OrderReviewViewZod = z.object({
  _id: IDZod,
  code: z.string(),
  externalId: z.string().optional(),
  status: z.nativeEnum(OrderStatus),
  reviewStatus: z.nativeEnum(OrderReviewStatus).optional(),
  sellerNote: z.string().optional(),
  personalization: z.string().optional(),
  designPushStatus: z.string().optional(), // đẩy design lên hệ thống ngoài: 'Uploading' | 'Done' | 'Error'
  designPushError: z.string().optional(),
  designPushProgress: z.string().optional(),
  pushSummary: PushSummaryZod.optional(), // tổng hợp live theo file trên tài khoản orbit active
  lineItems: ReviewLineItemViewZod.array(),
});
export type OrderReviewView = z.infer<typeof OrderReviewViewZod>;

export const GetOrderReviewResZod = ResZod.extend({ data: OrderReviewViewZod });
export class GetOrderReviewResDto extends createZodDto(extendApi(GetOrderReviewResZod)) {}

// Body soát 1 item. note tùy chọn (lý do cho ManualFix/WaitingDesign).
export const ReviewLineItemZod = z.object({
  reviewStatus: z.nativeEnum(OrderReviewStatus),
  note: z.string().optional(),
});
export class ReviewLineItemDto extends createZodDto(extendApi(ReviewLineItemZod)) {}

export const ReviewLineItemResZod = ResZod.extend({
  data: z.object({
    orderReviewStatus: z.nativeEnum(OrderReviewStatus),
    isFullyApproved: z.boolean(),
    finalized: z.boolean(), // true nếu đã tự chuyển sang InProduction
    finalizeError: z.string().optional(),
    designPushQueued: z.boolean().optional(), // full Đi đơn -> đã kích hoạt đẩy design lên hệ thống ngoài (chạy nền)
  }),
});
export class ReviewLineItemResDto extends createZodDto(extendApi(ReviewLineItemResZod)) {}

// Chi tiết đẩy design/mockup của 1 đơn lên hệ thống ngoài (orbit) — kèm RAW response gốc để admin đối chiếu.
export const DesignPushFileZod = z.object({
  name: z.string(), // tên trên orbit (điền khi lên đơn)
  kind: z.string(), // 'design' | 'mockup'
  status: z.string(), // 'Uploading' | 'Success' | 'Failed' | 'NotPushed'
  usedPrintReady: z.boolean().optional(), // true = up từ bản in print-ready; false = file gốc khách/mockup
  remoteUrl: z.string().optional(),
  thumbnailUrl: z.string().optional(),
  errorMessage: z.string().optional(),
  rawResponse: z.string().optional(), // JSON string response gốc từ orbit (cắt 20KB)
  attempts: z.number().optional(),
  durationSeconds: z.number().optional(), // tổng thời gian đẩy file ở lượt gần nhất (gồm tải nguồn + retry)
  pushedAt: z.union([z.string(), z.date()]).optional(),
});
export type DesignPushFile = z.infer<typeof DesignPushFileZod>;

export const GetDesignPushesResZod = ResZod.extend({
  data: z.object({
    account: z.string().optional(), // tài khoản orbit ACTIVE — mọi trạng thái trong response tính theo tài khoản này
    designPushStatus: z.string().optional(),
    designPushError: z.string().optional(),
    designPushProgress: z.string().optional(), // vd "2/6 xong — đang up ABC123FRONT"
    files: DesignPushFileZod.array(),
  }),
});
export class GetDesignPushesResDto extends createZodDto(extendApi(GetDesignPushesResZod)) {}

// Chạy lại đẩy design (khi Error hoặc kẹt Uploading do API restart giữa chừng).
// force=true: bỏ qua dedupe — đẩy lại KỂ CẢ file đã Success (upload + saveUpload lại từ đầu).
export const RetryDesignPushZod = z.object({ force: z.boolean().optional() });
export class RetryDesignPushDto extends createZodDto(extendApi(RetryDesignPushZod)) {}
export const RetryDesignPushResZod = ResZod.extend({ data: z.object({ queued: z.boolean() }) });
export class RetryDesignPushResDto extends createZodDto(extendApi(RetryDesignPushResZod)) {}

// Đẩy lại 1 FILE lẻ theo tên (row trong dialog chi tiết) thay vì cả đơn. force: như trên.
export const RetryDesignPushFileZod = z.object({ name: z.string().min(1).max(200), force: z.boolean().optional() });
export class RetryDesignPushFileDto extends createZodDto(extendApi(RetryDesignPushFileZod)) {}

// Hủy đẩy 1 file đang Uploading: abort job đang chạy + xóa record Uploading -> quay về "đã có bản in".
export const CancelDesignPushResZod = ResZod.extend({ data: z.object({ cancelled: z.boolean() }) });
export class CancelDesignPushResDto extends createZodDto(extendApi(CancelDesignPushResZod)) {}

// Body resize: stretch=true -> căng sát viền (trim); stretch=false -> resize thường (không trim).
// Design: khổ ≤37.99cm × ≤57cm @300 DPI. Mockup (side=Mockup + mockupIndex, mặc định 0): ≤20cm × ≤20cm @200 DPI.
export const ResizeDesignZod = z.object({
  stretch: z.boolean(),
  mockupIndex: z.number().int().min(0).max(50).optional(),
});
export class ResizeDesignDto extends createZodDto(extendApi(ResizeDesignZod)) {}

// Candidate resize: CHƯA upload CDN — file in nằm ở temp trên server (TTL ~1h), preview trả thẳng base64.
export const ResizeCandidateZod = z.object({
  tempId: z.string(), // id file temp trên server, dùng để commit khi Thay thế
  previewDataUri: z.string(), // data:image/webp;base64,... (preview 640px, hiển thị ngay không cần CDN)
  width: z.number(), // px của file in thật
  height: z.number(),
  dpi: z.number(),
  fileSize: z.number(), // bytes của PNG in thật
  fileName: z.string(),
});
export type ResizeCandidate = z.infer<typeof ResizeCandidateZod>;

// Resize design chuẩn in. Trả ảnh cũ + candidate để so sánh trước khi thay (chưa có gì trên CDN).
export const ResizeDesignResZod = ResZod.extend({
  data: z.object({
    old: ReviewImageZod, // design gốc khách
    candidate: ResizeCandidateZod, // ảnh sau resize (temp trên server, Thay thế -> chuyển sang lưu trữ lâu dài local)
    trimmed: z.boolean(), // đã cắt viền thừa
    heightCapped: z.boolean(), // height kịch khổ trước -> width KHÔNG kéo hết cỡ (fit giữ tỉ lệ, không cắt hình)
    upscaled: z.boolean(), // ảnh gốc nhỏ hơn khổ -> phóng to, chất lượng in có thể giảm
  }),
});
export class ResizeDesignResDto extends createZodDto(extendApi(ResizeDesignResZod)) {}

// Body thay thế design: commit candidate temp -> move sang lưu trữ local lâu dài + tạo ImageEntity (storage local)
// + gắn vào lineItem.printReadyImageIds.<side>. Artwork gốc GIỮ NGUYÊN (preview cũ vẫn hiển thị).
export const ReplaceDesignZod = z.object({
  tempId: z.string().min(6).max(64).regex(/^[\w-]+$/),
  mockupIndex: z.number().int().min(0).max(50).optional(), // dùng khi side=Mockup
  // true = sau khi thay thế tự đẩy luôn file này lên hệ thống ngoài (upload + saveUpload, chạy nền, force ghi đè)
  // -> lúc "đi đơn" file đã Success sẽ được bỏ qua nhờ dedupe.
  push: z.boolean().optional(),
});
export class ReplaceDesignDto extends createZodDto(extendApi(ReplaceDesignZod)) {}

// Trả về design (ảnh gốc khách) kèm printReady mới gắn.
export const ReplaceDesignResZod = ResZod.extend({ data: ReviewImageZod });
export class ReplaceDesignResDto extends createZodDto(extendApi(ReplaceDesignResZod)) {}

// Đổi "base" đặt tên hệ thống ngoài của 1 item (mặc định tự tính từ barcode) — cascades mọi mặt design + mockup
// đã có bản in CÙNG đổi theo base mới. mode='random' -> server tự sinh chuỗi mới (giữ hậu tố FRONT/BACK/.../MU);
// mode='manual' -> value là base tự nhập (server tự lọc chỉ giữ chữ+số).
export const UpdateRemoteNameBaseZod = z
  .object({
    mode: z.enum(['random', 'manual']),
    value: z.string().trim().min(1).max(40).optional(),
  })
  .refine((data) => data.mode === 'random' || !!data.value, {
    message: 'value is required when mode is "manual"',
    path: ['value'],
  });
export class UpdateRemoteNameBaseDto extends createZodDto(extendApi(UpdateRemoteNameBaseZod)) {}
export type UpdateRemoteNameBase = z.infer<typeof UpdateRemoteNameBaseZod>;

// Trả base mới + toàn bộ mockups/designs của item (đã update remoteName) để FE thay thẳng vào state, khỏi gọi
// lại getOrderReview.
export const UpdateRemoteNameBaseResZod = ResZod.extend({
  data: z.object({
    remoteNameBase: z.string(),
    mockups: ReviewImageZod.array(),
    designs: ReviewImageZod.array(),
  }),
});
export class UpdateRemoteNameBaseResDto extends createZodDto(extendApi(UpdateRemoteNameBaseResZod)) {}

// Sửa design/mockup GỐC của 1 line item bằng URL mới (drive/CDN) — chỉ khi đơn CHƯA vào InProduction.
// Chỉ field nào gửi mới bị thay; thay xong bản resize (printReady) của mặt đó bị gỡ vì đã lỗi thời.
export const UpdateLineItemArtworksZod = z.object({
  lineItemId: IDZod,
  frontArtworkUrl: z.string().url().optional(),
  backArtworkUrl: z.string().url().optional(),
  leftArtworkUrl: z.string().url().optional(),
  rightArtworkUrl: z.string().url().optional(),
  collarArtworkUrl: z.string().url().optional(),
  mockupUrl1: z.string().url().optional(),
  mockupUrl2: z.string().url().optional(),
});
export class UpdateLineItemArtworksDto extends createZodDto(extendApi(UpdateLineItemArtworksZod)) {}
export const UpdateLineItemArtworksResZod = ResZod.extend({
  data: z.object({ updated: z.array(z.string()) }),
});
export class UpdateLineItemArtworksResDto extends createZodDto(extendApi(UpdateLineItemArtworksResZod)) {}

//
export const GetOrdersZod = PageQueryZod.extend({
  status: OrderZod.shape.status.optional(),
  reviewStatus: z.nativeEnum(OrderReviewStatus).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  singleItem: z.string().optional(),
  storeId: z.string().optional(),
  externalId: z.string().optional(),
  productCode: z.string().optional(),
  productId: IDZod.optional(),
  variantCode: CodeZod.optional(),
  providerId: IDZod.optional(),
  departmentId: IDZod.optional(),
  trackingNumber: TrackingNumberZod.optional(),
  trackingNumberIn: z.string().optional(),
  email: z.string().optional(),
  shippingType: OrderZod.shape.shippingType.optional(),
  archived: z.string().optional(),
  providerOrderId: z.string().optional(),
  trackingStatus: z.enum(getObjectValues(TrackingStatus)).optional(),
  isReferrerOrder: z.coerce.boolean().optional(),
  externalIds: z.string().optional(),
  country: z.string().optional(),
  shippingMethod: z.string().optional(),
  scan: z.coerce.boolean().optional(),
  cacheKey: z.string().optional(),
  referrerId: IDZod.optional(),
  referrerEmail: z.string().email().trim().optional(),
  isExport: z.coerce.boolean().optional(),
  // Quick-filter "Thiếu basecost" từ tab Tài chính — đơn ở trạng thái đáng lẽ đã có basecost nhưng vẫn null.
  missingBaseCost: z.coerce.boolean().optional(),
  // Quick-filter "Chưa đầy đủ design (7 ngày)" — đơn 7 ngày gần nhất có file design/mockup chưa đẩy xong hết hoặc có file lỗi.
  designIncomplete7d: z.coerce.boolean().optional(),
});
export class GetOrdersDto extends createZodDto(extendApi(GetOrdersZod)) {}
export const GetOrdersResZod = PageResZod.extend({
  data: OrderZod.partial().array(),
});
export class GetOrdersResDto extends createZodDto(extendApi(GetOrdersResZod)) {}

//
export const CreateOrderZod = z.object({
  externalId: OrderZod.shape.externalId,
  sellerNote: OrderZod.shape.sellerNote.optional(),
  shippingAddress: ShippingAddressZod.optional(),
  lineItems: z.array(CreateLineItemZod),
  storeId: OrderZod.shape.storeId.optional(),
  // type: z.nativeEnum(OrderType),
  labelFileId: OrderZod.shape.labelFileId,
  shippingMethod: OrderZod.shape.shippingMethod,
  shippingType: OrderZod.shape.shippingType,
  labelService: OrderZod.shape.labelService,
  productionLine: OrderZod.shape.productionLine,
  // externalLink: OrderZod.shape.externalLink,
  personalization: OrderZod.shape.personalization,

  // for manual shipping
  firstName: ShippingAddressZod.shape.firstName.optional(),
  lastName: ShippingAddressZod.shape.lastName.optional(),
  phone: ShippingAddressZod.shape.phone.optional(),
  email: ShippingAddressZod.shape.email.optional(),
  addressLine1: ShippingAddressZod.shape.addressLine1.optional(),
  addressLine2: ShippingAddressZod.shape.addressLine2.optional(),
  city: ShippingAddressZod.shape.city.optional(),
  zip: ShippingAddressZod.shape.zip.optional(),
  region: ShippingAddressZod.shape.region.optional(),
  country: ShippingAddressZod.shape.country.optional(),
  isCombined: z.boolean().optional(),
  marketplace: z.enum(getObjectValues(Marketplace)).optional(),
  marketplaceOrderIds: z.array(ExternalIDZod).optional(),
  erpUserId: IDZod.optional(),
  erpUser: z.string().optional(),
  erpDepartment: z.string().optional(),
  erpShopCode: z.string().optional(),
});
export class CreateOrderDto extends createZodDto(extendApi(CreateOrderZod)) {}
export const CreateOrderResZod = ResZod.extend({
  data: OrderZod,
});
export class CreateOrderResDto extends createZodDto(extendApi(CreateOrderResZod)) {}

//
export const UpdateOrderZod = z.object({
  status: OrderZod.shape.status.optional(),
});
export class UpdateOrderDto extends createZodDto(extendApi(UpdateOrderZod)) {}
export const UpdateOrderResZod = ResZod.extend({
  data: z.boolean(),
});
export class UpdateOrderResDto extends createZodDto(extendApi(UpdateOrderResZod)) {}

//
export const GetStatisticsZod = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});
export const GetOrderStatisticsZod = GetStatisticsZod.extend({
  archived: BooleanZod.optional(),
  status: OrderZod.shape.status.optional(),
  shippingType: z.string().optional(),
  trackingStatus: z.enum(getObjectValues(TrackingStatus)).optional(),
  search: z.string().trim().optional(),
  externalId: z.string().optional(),
  productId: IDZod.optional(),
  trackingNumber: TrackingNumberZod.optional(),
  storeId: z.string().optional(),
  email: z.string().email().optional(),
  providerId: z.string().optional(),
  departmentId: z.string().optional(),
  providerOrderId: z.string().optional(),
  lastFetchedAt: z.coerce.date().optional(),
  isReferrerOrder: z.coerce.boolean().optional(),
  externalIds: z.string().optional(),
  country: z.string().optional(),
  shippingMethod: z.string().optional(),
  cacheKey: z.string().optional(),
  referrerId: z.string().optional(),
  referrerEmail: z.string().email().trim().optional(),
  // true → trả thêm `daily`: số đơn + tiền theo từng ngày (UTC, theo createdAt) trong khoảng from/to
  daily: BooleanZod.optional(),
});

export class GetStatisticsDto extends createZodDto(extendApi(GetStatisticsZod)) {}

export class GetOrderStatisticsDto extends createZodDto(extendApi(GetOrderStatisticsZod)) {}
export const OrderDailyStatZod = z.object({
  date: z.string(),
  orders: z.number(),
  amount: z.number(),
});
export type OrderDailyStat = z.infer<typeof OrderDailyStatZod>;
export type OrderStatistics = Record<string, number | OrderDailyStat[]>;
export const GetOrderStatisticsResZod = ResZod;
export class GetOrderStatisticsResDto extends createZodDto(extendApi(GetOrderStatisticsResZod)) {}

// ---- Product statistics (admin) : thống kê theo sản phẩm + theo user trong khoảng/filter đang chọn ----
// Base cost là order-level (order.baseCost) → KHÔNG chia về từng sản phẩm; chỉ có ở user + summary.
export const ProductStatItemZod = z.object({
  productCode: z.string(),
  productTitle: z.string(),
  quantity: z.number(),
  lineCount: z.number().optional(),
  orderCount: z.number().optional(),
  mockupThumb: z.string().optional(),
  totalCost: z.number(),
});
export type ProductStatItem = z.infer<typeof ProductStatItemZod>;

export const ProductStatUserZod = z.object({
  userId: z.string().nullable(),
  userName: z.string().optional(),
  userEmail: z.string().optional(),
  orderCount: z.number(),
  productTypeCount: z.number(),
  quantity: z.number(),
  totalCost: z.number(),
  baseCost: z.number(),
  hasBaseCost: z.boolean(),
  products: z.array(ProductStatItemZod),
});
export type ProductStatUser = z.infer<typeof ProductStatUserZod>;

export const ProductStatStatusZod = z.object({
  status: z.string(),
  orderCount: z.number(),
  quantity: z.number(),
  totalCost: z.number(),
});
export type ProductStatStatus = z.infer<typeof ProductStatStatusZod>;

// ---- Tab "Tài chính" : doanh thu - hoàn - cancel - vốn -> lãi/lỗ ròng, trong cùng filter đang chọn ----
export const FinancialMissingBaseCostStatusZod = z.object({
  status: z.string(),
  orderCount: z.number(),
});
export type FinancialMissingBaseCostStatus = z.infer<typeof FinancialMissingBaseCostStatusZod>;

export const FinancialCostByProviderZod = z.object({
  providerId: z.string().nullable(),
  providerName: z.string(),
  totalCost: z.number(),
  orderCount: z.number(),
});
export type FinancialCostByProvider = z.infer<typeof FinancialCostByProviderZod>;

export const FinancialStatsZod = z.object({
  // Tổng số line item (SKU) khớp filter — KHÁC totalQuantity (tổng số lượng sản phẩm).
  totalItem: z.number(),
  revenue: z.number(),
  refundAmount: z.number(),
  // Tổng tiền đơn Canceled — chỉ hiển thị tham khảo, KHÔNG trừ vào netProfit (xem order.service.ts).
  cancelAmount: z.number(),
  cost: z.number(),
  netProfit: z.number(),
  marginPercent: z.number(),
  costRatioPercent: z.number(),
  missingBaseCostCount: z.number(),
  missingBaseCostByStatus: z.array(FinancialMissingBaseCostStatusZod),
  costByProvider: z.array(FinancialCostByProviderZod),
});
export type FinancialStats = z.infer<typeof FinancialStatsZod>;

export const ProductStatisticsZod = z.object({
  summary: z.object({
    orderCount: z.number(),
    productTypeCount: z.number(),
    userCount: z.number(),
    totalQuantity: z.number(),
    totalCost: z.number(),
    totalBaseCost: z.number(),
    hasBaseCost: z.boolean(),
  }),
  byStatus: z.array(ProductStatStatusZod),
  byProduct: z.array(ProductStatItemZod),
  byUser: z.array(ProductStatUserZod),
  financial: FinancialStatsZod,
});
export type ProductStatistics = z.infer<typeof ProductStatisticsZod>;

export const GetProductStatisticsResZod = ResZod.extend({ data: ProductStatisticsZod });
export class GetProductStatisticsResDto extends createZodDto(extendApi(GetProductStatisticsResZod)) {}

// Trigger thủ công đồng bộ baseCost từ orbit funds (Admin/SuperAdmin) — cùng logic cron ORBIT-BASE-COST-SYNC.
export const SyncOrbitBaseCostResZod = ResZod.extend({
  data: z.object({ scanned: z.number(), updated: z.number() }),
});
export class SyncOrbitBaseCostResDto extends createZodDto(extendApi(SyncOrbitBaseCostResZod)) {}

//
export const UpdateNoteZod = z.object({
  note: OrderZod.shape.sellerNote,
});
export class UpdateNoteDto extends createZodDto(extendApi(UpdateNoteZod)) {}

export const UpdateOrderTrackingZod = z.object({
  trackingNumber: OrderTrackingZod.shape.trackingNumber,
  shippingLabelUrl: URLZod.optional(),
  carrierCode: OrderTrackingZod.shape.carrierCode.optional(),
});
export class UpdateOrderTrackingDto extends createZodDto(extendApi(UpdateOrderTrackingZod)) {}
export type UpdateOrderTrackingValues = z.infer<typeof UpdateOrderTrackingZod>;

//
export const CalculateOrdersPaymentZod = z.object({
  orderIds: z.array(IDZod),
});
export const CalculateOrderPaymentResultZod = z.object({
  orderId: IDZod,
  total: z.number().optional(),
  storeName: z.string().optional(),
  message: z.string().optional(),
});
export type CalculateOrderPaymentResult = z.infer<typeof CalculateOrderPaymentResultZod>;
export class CalculateOrdersPaymentDto extends createZodDto(extendApi(CalculateOrdersPaymentZod)) {}
export const CalculateOrdersPaymentResZod = ResZod.extend({
  data: z.object({
    totalAmount: z.number(),
    orders: z.array(CalculateOrderPaymentResultZod),
  }),
});
export class CalculateOrdersPaymentResDto extends createZodDto(extendApi(CalculateOrdersPaymentResZod)) {}

//
export const PayOrdersZod = z.object({
  orderIds: z.array(IDZod),
});
export class PayOrdersDto extends createZodDto(extendApi(PayOrdersZod)) {}
export const PayOrdersResZod = ResZod.extend({
  data: z.object({
    totalAmount: z.number(),
    orders: z.array(CalculateOrderPaymentResultZod),
    transaction: TransactionZod,
  }),
});
export class PayOrdersResDto extends createZodDto(extendApi(PayOrdersResZod)) {}

//
export const UpdateArtworkErrorZod = z.object({
  orderId: IDZod,
  lineItemId: IDZod,
  error: z.string().min(NOTE_MIN_LENGTH).max(NOTE_MAX_LENGTH).trim(),
});
export class UpdateArtworkErrorDto extends createZodDto(UpdateArtworkErrorZod) {}

//
/**
 * Suy "in 2 mặt" từ Print Side (đã gộp Print area vào Print Side — seller chỉ nhập Print Side).
 * 2 mặt khi Print Side là loại nhiều mặt: "2 Side"/"3 Side"... hoặc "both".
 * Vẫn tôn trọng Print area nếu file cũ còn gửi tường minh.
 */
export const isTwoSidePrint = (printArea?: string, printSide?: string): boolean => {
  if (printArea === PrintArea.TwoSide) return true;
  const s = (printSide ?? '').toLowerCase();
  return /\b[2-9]\s*side/.test(s) || s.includes('both');
};

/**
 * Suy số mặt in tối đa cho phép từ Print Side ("no print" → 0, "1 side" → 1, "2 side" → 2, "3 side" → 3,
 * "both" (legacy) → 2). Trả `undefined` khi Print Side trống hoặc không parse được (không chặn — tránh
 * false positive với format lạ chưa lường tới).
 */
export const countPrintSides = (printSide?: string): number | undefined => {
  const s = (printSide ?? '').trim().toLowerCase();
  if (!s) return undefined;
  if (s.includes('no print')) return 0;
  const match = s.match(/(\d+)\s*side/);
  if (match) return Number(match[1]);
  if (s.includes('both')) return 2;
  return undefined;
};

export const ExcelImportOrderZod = z
  .object({
    externalId: OrderZod.shape.externalId,
    storeName: z.string().trim().optional().transform(optionalStringTransform),
    labelService: OrderZod.shape.labelService,
    shippingMethod: z
      .enum([ShippingMethod.Standard, ShippingMethod.Expedited, '1', '3', '6']) // 6
      .default(ShippingMethod.Standard)
      .optional(),
    productionLine: OrderZod.shape.productionLine,
    quantity: z.coerce.number().min(1).max(QUANTITY_MAX),
    printArea: z.string().trim().toLowerCase().default(PrintArea.OneSide).optional(),
    variantId: z.string().trim().min(CODE_LENGTH).max(ID_LENGTH).optional(),
    // SKU public để match variant (Color × Size). Trục tách khỏi variant nhập bằng cột riêng.
    sku: z.string().trim().optional().transform(optionalStringTransform),
    printSide: z.string().trim().optional().transform(optionalStringTransform),
    printType: z.string().trim().optional().transform(optionalStringTransform),
    fulfillShipping: z.string().trim().optional().transform(optionalStringTransform),
    frontArtworkUrl: OptionalURLZod, // z.string().trim().min(0).max(DESCRIPTION_MAX_LENGTH).optional(),
    backArtworkUrl: OptionalURLZod,
    leftArtworkUrl: OptionalURLZod,
    rightArtworkUrl: OptionalURLZod,
    collarArtworkUrl: OptionalURLZod,
    mockupUrl1: OptionalURLZod,
    mockupUrl2: OptionalURLZod,
    // personalization: OrderZod.shape.personalization.optional().transform(optionalStringTransform),

    productName: z.string().trim().optional().transform(optionalStringTransform),
    variantLabel: z.string().trim().optional().transform(optionalStringTransform),
    variantOption1: z.string().trim().optional().transform(optionalStringTransform),
    variantOption2: z.string().trim().optional().transform(optionalStringTransform),
    variantOption3: z.string().trim().optional().transform(optionalStringTransform),
    variantOption4: z.string().trim().optional().transform(optionalStringTransform),
    variantOption5: z.string().trim().optional().transform(optionalStringTransform),

    // provider
    providerName: z.string().trim().optional().transform(optionalStringTransform),
    providerCode: z.string().trim().optional().transform(optionalStringTransform),
    // for label shipping
    shippingLabelUrl: OptionalURLZod,
    trackingNumber: TrackingNumberZod.optional(),

    // for manual shipping
    firstName: ShippingAddressZod.shape.firstName.optional(),
    lastName: ShippingAddressZod.shape.lastName.optional(),
    phone: ShippingAddressZod.shape.phone.optional().transform(optionalStringTransform),
    email: ShippingAddressZod.shape.email.optional().transform(optionalStringTransform),
    addressLine1: ShippingAddressZod.shape.addressLine1.optional(),
    addressLine2: ShippingAddressZod.shape.addressLine2.optional().transform(optionalStringTransform),
    city: ShippingAddressZod.shape.city.optional(),
    zip: ShippingAddressZod.shape.zip.optional(),
    region: ShippingAddressZod.shape.region.optional(),
    country: ShippingAddressZod.shape.country.optional(),

    sellerNote: z.string().trim().min(NOTE_MIN_LENGTH).max(NOTE_MAX_LENGTH).optional(),
    color: z.string().trim().min(0).max(NOTE_MAX_LENGTH).optional(),
    size: z.string().trim().min(0).max(NOTE_MAX_LENGTH).optional(),

    // for provider
    providerOptionalSku: z.string().trim().optional().transform(optionalStringTransform),

    // after formatted
    index: z.number().optional(),
    productCode: z.string().trim().optional(),
    result: z.string().optional(),
    shippingType: z.enum(getObjectValues(ShippingType)).optional(),
    marketplace: z.enum(getObjectValues(Marketplace)).optional(),
    marketplaceOrderIds: z.string().optional(),

    // user email
    // userEmail: z.string().email().optional(),
  })
  .superRefine((data, ctx) => {
    const isLabelShipping = data.shippingLabelUrl || data.trackingNumber;
    const isNormalShipping = !isLabelShipping;
    // Print area đã gộp vào Print Side → suy số mặt từ Print Side (không còn cột Print area riêng)
    const isTwoSide = isTwoSidePrint(data.printArea, data.printSide);

    // Cần SKU public (import mới) hoặc Variant ID (import cũ) để xác định variant
    if (!data.sku && !data.variantId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'SKU or Variant ID is required.',
        path: ['sku'],
      });
    }

    if (data.frontArtworkUrl) {
      try {
        new URL(data.frontArtworkUrl);
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Front artwork URL is not valid.',
          path: ['frontArtworkUrl'],
        });
      }
    }

    if (data.backArtworkUrl) {
      try {
        new URL(data.backArtworkUrl);
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Back artwork URL is not valid.',
          path: ['backArtworkUrl'],
        });
      }
    }

    if (data.mockupUrl1) {
      try {
        new URL(data.mockupUrl1);
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Mockup URL 1 is not valid.',
          path: ['mockupUrl1'],
        });
      }
    }

    if (data.mockupUrl2) {
      try {
        new URL(data.mockupUrl2);
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Mockup URL 2 is not valid.',
          path: ['mockupUrl2'],
        });
      }
    }

    if (data.externalId.includes('+')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'External ID cannot contain "+" symbol.',
        path: ['externalId'],
      });
    }

    if (!data.frontArtworkUrl && !data.backArtworkUrl) {
      ctx.addIssue({
        code: 'custom',
        message: 'Either Front or Back artwork url is required',
      });
    }

    if (data.trackingNumber && data.trackingNumber.includes('+')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Tracking Number cannot contain "+" symbol.',
        path: ['trackingNumber'],
      });
    }

    if (data.providerName === ProviderCode.FLASHSHIP) {
      if (isTwoSide) {
        if (!data.mockupUrl1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Mockup URL 1 is required when print area is 2 side for this provider.',
            path: ['mockupUrl1'],
          });
        }

        if (!data.mockupUrl2) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Mockup URL 2 is required when print area is 2 side for this provider.',
            path: ['mockupUrl2'],
          });
        }
      } else {
        if (!data.mockupUrl1 && !data.mockupUrl2) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Mockup URL is required for this provider.',
            path: ['mockupUrl1'],
          });
        }
      }
    }

    if (data.providerName === ProviderCode.ONOS) {
      if (!data.mockupUrl1 && !data.mockupUrl2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Mockup URL is required for this provider.',
          path: ['mockupUrl1'],
        });
      }
      if (data.mockupUrl1 && data.mockupUrl2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'This provider does not support 2 mockups.',
          path: ['mockupUrl2'],
        });
      }
    }

    // Left/Right artwork cho phép với mọi product & provider (đã bỏ chặn theo provider).

    if (data.collarArtworkUrl && data.productCode !== 'BJ1JJ1002') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'This product does not support collar artwork.',
        path: ['collarArtworkUrl'],
      });
    }

    if (isTwoSide) {
      if (!data.frontArtworkUrl) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Front artwork URL is required when print area is 2 side.',
          path: ['frontArtworkUrl'],
        });
      }
      if (!data.backArtworkUrl) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Back artwork URL is required when print area is 2 side.',
          path: ['backArtworkUrl'],
        });
      }
    }

    // Số design (slot có artwork) không được vượt số mặt in cho phép theo Print Side — ví dụ điền
    // Front + Back nhưng Print Side = "1 side" là sai, phải báo lỗi (ngược lại 1 design với "2 side" vẫn OK).
    const designCount = [
      data.frontArtworkUrl,
      data.backArtworkUrl,
      data.leftArtworkUrl,
      data.rightArtworkUrl,
      data.collarArtworkUrl,
    ].filter(Boolean).length;
    const maxPrintSides = countPrintSides(data.printSide);
    if (maxPrintSides !== undefined && designCount > maxPrintSides) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Print Side "${data.printSide}" only allows ${maxPrintSides} design(s), but ${designCount} artwork URL(s) were provided.`,
        path: ['printSide'],
      });
    }

    if (isLabelShipping && !data.trackingNumber) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Tracking number is required when a shipping label URL is provided.',
        path: ['trackingNumber'],
      });
    }

    if (isLabelShipping && !data.shippingLabelUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Shipping label URL is required when a tracking number is provided.',
        path: ['shippingLabelUrl'],
      });
    }

    // Có label → chỉ được Customer Label; không có label → chỉ được Factory Label. Để trống thì hệ thống tự điền.
    if (data.fulfillShipping) {
      const fulfillment = normalizeProductShippingMethod(data.fulfillShipping);

      if (!fulfillment) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Fulfillment "${data.fulfillShipping}" is not valid. Use Customer Label or Factory Label.`,
          path: ['fulfillShipping'],
        });
      } else if (isLabelShipping && fulfillment !== ProductShippingMethod.CustomerLabel) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Orders with a shipping label must use Customer Label.',
          path: ['fulfillShipping'],
        });
      } else if (isNormalShipping && fulfillment !== ProductShippingMethod.FactoryLabel) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Orders without a shipping label must use Factory Label.',
          path: ['fulfillShipping'],
        });
      }
    }

    // if (!data.storeName) {
    //   ctx.addIssue({
    //     code: z.ZodIssueCode.custom,
    //     message: 'Store name is required for normal shipping.',
    //     path: ['storeName'],
    //   });
    // }

    if (!data.frontArtworkUrl && !data.backArtworkUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Design cannot be empty.',
        path: ['frontArtworkUrl', 'backArtworkUrl'],
      });
    }

    if (!data.trackingNumber && data.shippingLabelUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'This field is required',
        path: ['trackingNumber'],
      });
    }

    if (isNormalShipping) {
      if (!data.firstName) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'First name is required for normal shipping.',
          path: ['firstName'],
        });
      }
      if (!data.addressLine1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Address line 1 is required for normal shipping.',
          path: ['addressLine1'],
        });
      }
      if (!data.city) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'City is required for normal shipping.',
          path: ['city'],
        });
      }
      if (!data.zip) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Zip code is required for normal shipping.',
          path: ['zip'],
        });
      }
      if (!data.region) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Region is required for normal shipping.',
          path: ['region'],
        });
      }
      if (!data.country) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Country is required for normal shipping.',
          path: ['country'],
        });
      }
    }

    // if (
    //   // ![
    //   //   'PKD1',
    //   //   'PKD2',
    //   //   'PKD3',
    //   //   'PKD4',
    //   //   'PKD5',
    //   //   'PKD6',
    //   //   'PKD7',
    //   //   'PKD8',
    //   //   'PKD9',
    //   //   'PKD10',
    //   //   'PKD11',
    //   //   'PKD12',
    //   //   'PKD13',
    //   // ].includes(data.sellerNote)
    //   !data.sellerNote.includes('PKD')
    // ) {
    //   ctx.addIssue({
    //     code: z.ZodIssueCode.custom,
    //     message: 'Invalid seller note - must has PKD.',
    //     path: ['sellerNote'],
    //   });
    // }
  })
  .transform((data) => {
    // const marketplaceOrderIds = formatMarketplaceOrderIds(data as ExcelImportOrder) as string;
    return {
      ...data,
      // marketplaceOrderIds,
      // sellerNote: data.sellerNote?.split('-')[0]?.trim(),
      shippingType: data.shippingLabelUrl ? ShippingType.Label : ShippingType.Normal,
      mockupUrls: data.mockupUrl1 ? [data.mockupUrl1] : [],
      shippingMethod: data.shippingMethod ? data.shippingMethod : ShippingMethod.Standard,
      // Print area suy từ Print Side (đã gộp) — lưu vào đơn để downstream dùng
      printArea: isTwoSidePrint(data.printArea, data.printSide) ? PrintArea.TwoSide : PrintArea.OneSide,
    };
  });
export type ExcelImportOrder = z.infer<typeof ExcelImportOrderZod>;
export class ExcelImportOrderDto extends createZodDto(ExcelImportOrderZod) {}

export const ExcelImportOrderTrackingZod = z
  .object({
    orderId: ExternalIDZod,
    trackingNumber: TrackingNumberZod.optional(),
    shippingLabelUrl: URLZod,
    result: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.trackingNumber || data.trackingNumber === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Tracking number is required.',
        path: ['trackingNumber'],
      });
    }
    if (!data.shippingLabelUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Shipping Label URL is required.',
        path: ['shippingLabelUrl'],
      });
    }
    if (!data.orderId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Order ID is required.',
        path: ['orderId'],
      });
    }
  });
export type ExcelImportOrderTracking = z.infer<typeof ExcelImportOrderTrackingZod>;
export class ExcelImportOrderTrackingDto extends createZodDto(extendApi(ExcelImportOrderTrackingZod)) {}

export const ExcelImportOrderFeeZod = z
  .object({
    orderId: ExternalIDZod,
    shippingLabelUrl: URLZod,
    result: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.shippingLabelUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Shipping Label URL is required.',
      });
    }
    if (!data.orderId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Order ID is required.',
      });
    }
  });
export type ExcelImportOrderFee = z.infer<typeof ExcelImportOrderFeeZod>;
export class ExcelImportOrderFeeDto extends createZodDto(extendApi(ExcelImportOrderFeeZod)) {}

export const ExcelImportBulkShipOutOrderZod = z
  .object({
    orderId: ExternalIDZod.optional(),
    trackingNumber: TrackingNumberZod.optional(),
    type: z.enum(getObjectValues(BulkImportUpdateOrderType)),
    date: z
      .string()
      .trim()
      .superRefine((val, ctx) => {
        const parts = val.split('/');
        if (parts.length !== 3) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Invalid date format. Must be DD/MM/YYYY',
          });
        }

        const date = new Date(`${parts[2]}/${parts[1]}/${parts[0]}`);

        if (isNaN(date.getTime())) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Invalid date format. Must be DD/MM/YYYY',
          });
        }
      })
      .transform((val) => {
        const parts = val.split('/');

        return new Date(`${parts[2]}/${parts[1]}/${parts[0]}`);
      }),
    boxSku: z.coerce.string().optional(),
    result: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.orderId && !data.trackingNumber) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Either Order ID or Tracking Number is required.',
        path: ['trackingNumber'],
      });
    }

    if (data.type === BulkImportUpdateOrderType.Manifest && !data.boxSku) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Box SKU is required for Manifest',
        path: ['boxSku'],
      });
    }
  })
  .transform((data) => {
    return {
      ...data,
      trackingNumber: data.trackingNumber?.startsWith('4') ? data.trackingNumber.slice(8) : data.trackingNumber,
    };
  });
export type ExcelImportOrderShipOuts = z.infer<typeof ExcelImportBulkShipOutOrderZod>;
export class ExcelImportOrderShipOutsDto extends createZodDto(extendApi(ExcelImportBulkShipOutOrderZod)) {}

//
export const ImportOrdersZod = z.object({
  fileContent: z.string().max(5000000),
  // Chỉ SuperAdmin được set — "nhập hộ": toàn bộ đơn trong file sẽ thuộc về targetUserId
  // (thay vì user đang gọi API) và lấy orderDate làm createdAt, coi như user đó tự lên đơn vào ngày đó.
  targetUserId: IDZod.optional(),
  orderDate: z.coerce.date().optional(),
});
export class ImportOrdersDto extends createZodDto(extendApi(ImportOrdersZod)) {}

// Kết quả import theo từng Order ID: web hiển thị đơn lỗi (đỏ) trước, đơn thành công (xanh) sau.
export const ImportOrderResultZod = z.object({
  externalId: z.string(),
  success: z.boolean(),
  orderCode: z.string().optional(),
  errors: z.array(z.string()),
});
export type ImportOrderResult = z.infer<typeof ImportOrderResultZod>;

export const ImportOrdersResZod = ResZod.extend({ data: z.array(ImportOrderResultZod) });
export class ImportOrdersResDto extends createZodDto(extendApi(ImportOrdersResZod)) {}

export const ImportOrderTrackingsZod = z.object({
  fileContent: z.string().max(5000000),
});
export class ImportOrderTrackingsDto extends createZodDto(extendApi(ImportOrderTrackingsZod)) {}

//
export const SendToProviderZod = z.object({
  orderIds: z.array(IDZod),
});
export class SendToProviderDto extends createZodDto(extendApi(SendToProviderZod)) {}

export const ManualSendToProviderZod = z.object({
  orderId: IDZod,
  providerOrderId: ExternalIDZod,
  // providerCode: z.enum(getObjectValues(ProviderCode)),
  // providerId: IDZod,
});
export class ManualSendToProviderDto extends createZodDto(extendApi(ManualSendToProviderZod)) {}

export const IdMessageZod = z.object({
  id: IDZod,
  message: z.string().optional(),
  code: z.number().optional(),
});
export class IdMessageDto extends createZodDto(extendApi(IdMessageZod)) {}
export const CancelOrdersZod = z.object({
  refund: z.boolean().default(false),
  orderIds: z.array(IDZod),
  note: z.string().optional(),
  refundPercentage: z.coerce.number().min(5).max(100).optional(),
  refundAmount: z.coerce.number().optional(),
});
export class CancelOrdersDto extends createZodDto(extendApi(CancelOrdersZod)) {}

export const getStatisticDashboardZod = z.object({
  type: z.enum(getObjectValues(OrderStatisticChartType)),
  departmentId: z.string().optional(),
});
export class GetStatisticDashboardDto extends createZodDto(extendApi(getStatisticDashboardZod)) {}

export const UpdateLineItemsZod = z.object({
  mockupIds: z.array(z.string()),
  lineItemId: IDZod,
  variantId: IDZod,
  frontArtworkId: z.string().optional(),
  backArtworkId: z.string().optional(),
  leftArtworkId: z.string().optional(),
  rightArtworkId: z.string().optional(),
  collarArtworkId: z.string().optional(),
  quantity: z.number().min(1).max(QUANTITY_MAX),
});

export type UpdateLineItems = z.infer<typeof UpdateLineItemsZod>;

export const MatchOrderZod = z.object({
  orderId: IDZod,
  lineItems: z.array(UpdateLineItemsZod),
});
export class MatchOrderDto extends createZodDto(extendApi(MatchOrderZod)) {}
export const DuplicateOrderZod = MatchOrderZod.extend({
  externalId: z
    .string()
    .min(NAME_MIN_LENGTH)
    .max(EXTERNAL_ID_MAX_LENGTH)
    .refine((value) => /^\S+$/.test(value), "External ID can't have space"),
});
export class DuplicateOrderDto extends createZodDto(extendApi(DuplicateOrderZod)) {}
export const StatisticZod = z.object({
  name: z.string(),
  orders: z.number(),
});
export class StatisticDto extends createZodDto(extendApi(StatisticZod)) {}

export const ArchivedOrdersZod = z.object({
  orderIds: z.array(z.string()),
  archived: z.boolean(),
});
export class ArchivedOrdersDto extends createZodDto(extendApi(ArchivedOrdersZod)) {}

export const DeleteOrdersZod = z.object({
  orderIds: z.array(z.string()),
});
export class DeleteOrdersDto extends createZodDto(extendApi(DeleteOrdersZod)) {}

export const GetTopSellingProductsZod = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  storeId: z.string().optional(),
});

export class GetTopSellingProductsDto extends createZodDto(extendApi(GetTopSellingProductsZod)) {}

export const GetTopSellingProductsResZod = ResZod.extend({
  data: z.array(
    z.object({
      productId: z.string(),
      productName: z.string(),
      categoryName: z.string(),
      productImage: z.string().nullable().optional(),
      totalItems: z.number(),
      totalQuantity: z.number(),
      totalRevenue: z.number(),
    }),
  ),
});

export class GetTopSellingProductsResDto extends createZodDto(extendApi(GetTopSellingProductsResZod)) {}

export class GetOrderCountByProviderDto extends createZodDto(extendApi(GetTopSellingProductsZod)) {}

export const GetOrderCountByProviderResZod = ResZod.extend({
  data: z.array(
    z.object({
      productId: z.string(),
      itemCount: z.number(),
      providerName: z.array(z.string()),
      totalQuantity: z.number(),
      totalCost: z.number(),
    }),
  ),
});

export class GetOrderCountByProviderResDto extends createZodDto(extendApi(GetOrderCountByProviderResZod)) {}

export const GetTotalPaidOrdersByDayZod = GetTopSellingProductsZod.extend({
  type: z.enum(getObjectValues(OrderStatisticChartType)),
  groupBy: z.enum(getObjectValues(OrderStatisticChartGroupBy)),
});
export class GetTotalPaidOrdersByDayDto extends createZodDto(extendApi(GetTotalPaidOrdersByDayZod)) {}

export const GetTotalPaidOrdersByDayResZod = ResZod.extend({
  data: z.array(
    z.object({
      productId: z.string(),
      orderCount: z.number(),
      providerName: z.array(z.string()),
    }),
  ),
});

export class GetTotalPaidOrdersByDayResDto extends createZodDto(extendApi(GetTotalPaidOrdersByDayResZod)) {}

export const UpdateShippingAddressZod = z.object({
  orderId: IDZod,
  shippingAddress: ShippingAddressZod,
});

export class UpdateShippingAddressDto extends createZodDto(extendApi(UpdateShippingAddressZod)) {}

export const TrackingsZod = z.object({
  trackings: z.array(z.string()),
});
export class TrackingsDto extends createZodDto(extendApi(TrackingsZod)) {}

export const GetSummaryZod = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});
export class GetSummaryDto extends createZodDto(extendApi(GetSummaryZod)) {}

export const ImportOrderBaseCostZod = z.object({
  fileContent: z.string().max(5000000),
});
export class ImportOrderBaseCostDto extends createZodDto(extendApi(ImportOrderBaseCostZod)) {}

export const ExcelImportOrderBaseCostZod = z.object({
  orderId: ExternalIDZod,
  baseCost: z.number(),
  // providerBaseCost: z.number(),

  //
  result: z.string().optional(),
});
export type ExcelImportOrderBaseCost = z.infer<typeof ExcelImportOrderBaseCostZod>;
export class ExcelImportOrderBaseCostDto extends createZodDto(extendApi(ExcelImportOrderBaseCostZod)) {}

export const GetStatsChartRangeZod = z.object({
  status: z.enum(getObjectValues(OrderStatus)).default(OrderStatus.Processing),
  from: z.coerce.date().transform((date) => {
    const d = date || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    d.setHours(0, 0, 0, 0);
    return d;
  }),
  to: z.coerce.date().transform((date) => {
    const d = date || new Date();
    d.setHours(23, 59, 59, 999);
    return d;
  }),
  departmentId: z.string().optional(),
  providerId: z.string().optional(),
});
export class GetStatsChartRangeDto extends createZodDto(extendApi(GetStatsChartRangeZod)) {}

export const GetTotalOrderBeforeDateZod = z.object({
  date: z.coerce.date().transform((date) => {
    const d = date || new Date();
    d.setHours(23, 59, 59, 999);
    return d;
  }),
  departmentId: z.string().optional(),
  providerId: z.string().optional(),
});
export class GetTotalOrderBeforeDateDto extends createZodDto(extendApi(GetTotalOrderBeforeDateZod)) {}

export const DownloadLabelsZod = z.object({
  orderIds: z.array(IDZod).min(1),
});
export class DownloadLabelsDto extends createZodDto(extendApi(DownloadLabelsZod)) {}

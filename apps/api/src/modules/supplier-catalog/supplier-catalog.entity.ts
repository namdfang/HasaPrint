import { Prop, raw, SchemaFactory } from '@nestjs/mongoose';
import { DatabaseEntity, DatabaseEntityAbstract } from 'core';
import { type HydratedDocument } from 'mongoose';
import { SupplierGroupStatus, SupplierListingStatus } from 'shared';

// Kho nguồn: dữ liệu gốc của nhà cung cấp — CHỈ dùng nội bộ (SuperAdmin), không trả ra API seller.
// Các field *Raw / sourceName giữ nguyên văn nguồn (có thể là tiếng Trung) để gộp nhóm; không bao giờ đẩy lên catalog.

@DatabaseEntity({ collection: 'supplierFactories' })
export class SupplierFactoryEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, type: String })
  source: string;

  // Tên xưởng gốc đã chuẩn hoá (khoá nội bộ)
  @Prop({ required: true, type: String })
  sourceKey: string;

  @Prop({ required: true, type: String, unique: true })
  code: string; // F1, F2…

  @Prop({ type: String, default: '' })
  state: string; // CA, NY…

  // Nơi gửi hàng hiển thị cho khách: số nhà + thành phố + ZIP; không lưu điện thoại / tên xưởng
  @Prop({ type: String, default: '' })
  street: string;

  @Prop({ type: String, default: '' })
  city: string;

  @Prop({ type: String, default: '' })
  zip: string;
}

export const SupplierFactorySchema = SchemaFactory.createForClass(SupplierFactoryEntity);
SupplierFactorySchema.index({ source: 1, sourceKey: 1 }, { unique: true });
export type SupplierFactoryDocument = HydratedDocument<SupplierFactoryEntity>;

export interface SupplierNamedValue {
  id: number;
  name: string; // tiếng Anh đã làm sạch
}

export interface SupplierComboItem {
  colorId: number;
  sizeId: number;
  itemCode?: string; // factory SKU theo từng tổ hợp
  weight?: number; // gram
}

export interface SupplierComboPrice {
  colorId: number;
  sizeId: number;
  priceCny: number;
}

// File mẫu thiết kế HasaPrint tự dựng (PNG trong suốt đúng kích thước in), tải lên CDN khi đẩy
export interface SupplierDesignTemplate {
  view: string;
  widthPx: number;
  heightPx: number;
  dpi: number;
  // PNG nền trong suốt có viền khổ in / vùng an toàn / đường tâm / nhãn — seller canh hình rồi xoá lớp hướng dẫn
  guideUrl: string;
  url?: string; // bản cũ: canvas trống (không còn dùng)
}

export interface SupplierPrintSpec {
  view: string; // Front / Back / Area C…
  widthPx: [number, number]; // min-max theo size
  heightPx: [number, number];
  dpi: number;
}

@DatabaseEntity({ collection: 'supplierListings' })
export class SupplierListingEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, type: String })
  source: string;

  @Prop({ required: true, type: Number })
  sourceId: number;

  // '' = tên listing không ghi xưởng → điền lúc đọc chi tiết (theo người liên hệ của kho)
  @Prop({ type: String, default: '', index: true })
  factoryId: string;

  @Prop({ type: String, index: true })
  groupId?: string;

  @Prop({ required: true, type: String })
  sourceName: string; // tên gốc (nội bộ)

  @Prop({ required: true, type: String, index: true })
  groupKey: string; // tên gốc đã bỏ xưởng / size / màu / mặt in

  @Prop({ type: String, default: null })
  printSide: string | null;

  @Prop({ type: String })
  nameSize?: string; // size đọc từ tên (vd "40oz") — dùng khi listing chỉ có size "One Size"

  @Prop({ type: String, default: '' })
  title: string; // tiếng Anh

  @Prop({ type: String, default: '' })
  description: string; // HTML tiếng Anh đã làm sạch

  @Prop({ type: String, default: '' })
  material: string;

  @Prop({ type: String, default: '' })
  technology: string;

  @Prop({ type: [String], default: [] })
  categoryPath: string[]; // tên category nguồn (tiếng Anh)

  @Prop({ type: raw([{ _id: false, id: Number, name: String }]), default: [] })
  colors: SupplierNamedValue[];

  @Prop({ type: raw([{ _id: false, id: Number, name: String }]), default: [] })
  sizes: SupplierNamedValue[];

  // { [colorId]: sizeId[] } — tổ hợp đang bán
  @Prop({ type: Object, default: {} })
  saleable: Record<string, number[]>;

  @Prop({ type: raw([{ _id: false, colorId: Number, sizeId: Number, itemCode: String, weight: Number }]), default: [] })
  items: SupplierComboItem[];

  @Prop({ required: true, type: Number })
  priceCny: number; // giá thấp nhất

  @Prop({ type: raw([{ _id: false, colorId: Number, sizeId: Number, priceCny: Number }]), default: [] })
  comboPrices: SupplierComboPrice[];

  @Prop({ type: Date })
  comboPricesAt?: Date;

  @Prop({ type: Number, default: null })
  rate24h: number | null;

  @Prop({ type: Number, default: null })
  rate48h: number | null;

  @Prop({ type: [Number], default: undefined })
  productionDays?: [number, number];

  @Prop({ type: raw([{ _id: false, url: String, colorId: Number }]), default: [] })
  images: Array<{ url: string; colorId?: number }>;

  @Prop({ type: String, default: '' })
  sizeGuide: string;

  @Prop({
    type: raw([{ _id: false, view: String, widthPx: [Number], heightPx: [Number], dpi: Number }]),
    default: [],
  })
  printSpecs: SupplierPrintSpec[];

  @Prop({ type: Number, default: null })
  shipBySellerCny: number | null; // tuyến rẻ nhất xưởng tự mua label; null = chỉ ship bằng label khách

  @Prop({ type: [Number], default: undefined })
  shippingDays?: [number, number];

  @Prop({ type: [String], default: [] })
  issues: string[];

  @Prop({ required: true, type: String, default: SupplierListingStatus.Active })
  status: SupplierListingStatus;

  @Prop({ type: String })
  listHash?: string;

  @Prop({ type: Date })
  lastSeenAt?: Date;

  @Prop({ type: Date })
  detailAt?: Date;
}

export const SupplierListingSchema = SchemaFactory.createForClass(SupplierListingEntity);
SupplierListingSchema.index({ source: 1, sourceId: 1 }, { unique: true });
export type SupplierListingDocument = HydratedDocument<SupplierListingEntity>;

// Map 1 lựa chọn của seller → listing/tổ hợp nguồn cần đặt hàng
export interface SupplierSkuMapEntry {
  sku: string; // SKU public HasaPrint
  printSide: string | null;
  listingId: string;
  sourceId: number;
  colorId: number;
  sizeId: number;
  itemCode?: string;
  priceCny: number;
}

@DatabaseEntity({ collection: 'supplierGroups' })
export class SupplierGroupEntity extends DatabaseEntityAbstract {
  @Prop({ required: true, type: String, index: true })
  groupKey: string;

  @Prop({ required: true, type: String })
  title: string;

  @Prop({ type: Boolean, default: false })
  titleEdited: boolean;

  @Prop({ required: true, type: String, default: SupplierGroupStatus.Draft, index: true })
  status: SupplierGroupStatus;

  // true = đã gộp/tách tay → đồng bộ không tự đổi thành phần nhóm
  @Prop({ type: Boolean, default: false })
  manual: boolean;

  @Prop({ type: String })
  categoryId?: string;

  @Prop({ type: String })
  providerId?: string;

  @Prop({ type: String, index: true })
  productId?: string;

  @Prop({ type: [String], default: [] })
  changes: string[];

  @Prop({
    type: raw([
      {
        _id: false,
        sku: String,
        printSide: String,
        listingId: String,
        sourceId: Number,
        colorId: Number,
        sizeId: Number,
        itemCode: String,
        priceCny: Number,
      },
    ]),
    default: [],
  })
  skuMap: SupplierSkuMapEntry[];

  // Giá nguồn lúc đẩy gần nhất: { "<listingId>:<colorId>:<sizeId>": priceCny }
  @Prop({ type: Object, default: {} })
  pushedPrices: Record<string, number>;

  // Mọi listing của nhóm lúc đẩy gần nhất (kể cả listing không lên biến thể, vd in mặt sau) — để nhận biết listing mới
  @Prop({ type: [String], default: [] })
  pushedListingIds: string[];

  @Prop({
    type: raw([{ _id: false, view: String, widthPx: Number, heightPx: Number, dpi: Number, url: String, guideUrl: String }]),
    default: [],
  })
  designTemplates: SupplierDesignTemplate[];

  @Prop({ type: Date })
  lastPushedAt?: Date;
}

export const SupplierGroupSchema = SchemaFactory.createForClass(SupplierGroupEntity);
export type SupplierGroupDocument = HydratedDocument<SupplierGroupEntity>;

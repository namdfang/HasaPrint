// Trục in / vận chuyển tách khỏi variant (variant chỉ còn Color × Size).
// Bộ chuẩn chung; mỗi product bật/tắt + set price delta qua Product.modifiers.

// Print Side theo SỐ MẶT in (không phân biệt trước/sau). Front/Back cũ = 1 mặt.
export const PrintSide = {
  NoPrint: 'no print',
  OneSide: '1 side',
  TwoSide: '2 side',
  ThreeSide: '3 side',
} as const;
export type PrintSide = (typeof PrintSide)[keyof typeof PrintSide];

export const PrintType = {
  DTG: 'DTG',
  DTF: 'DTF',
  Embroidery: 'Embroidery',
} as const;
export type PrintType = (typeof PrintType)[keyof typeof PrintType];

export const ProductShippingMethod = {
  ShipByLabel: 'Ship By Label',
  ShipBySeller: 'Ship By Seller',
} as const;
export type ProductShippingMethod = (typeof ProductShippingMethod)[keyof typeof ProductShippingMethod];

// Loại sản phẩm — dùng để sinh typeCode (WS01, TS01...) cho SKU public.
export const ProductType = {
  Washed: 'Washed',
  TShirt: 'T-Shirt',
  Hoodie: 'Hoodie',
  Sweatshirt: 'Sweatshirt',
  LongSleeve: 'Long Sleeve',
  TankTop: 'Tank Top',
  DenimJacket: 'Denim Jacket',
} as const;
export type ProductType = (typeof ProductType)[keyof typeof ProductType];

// Viết tắt loại sản phẩm dùng trong typeCode / SKU public.
export const PRODUCT_TYPE_ABBR: Record<ProductType, string> = {
  [ProductType.Washed]: 'WS',
  [ProductType.TShirt]: 'TS',
  [ProductType.Hoodie]: 'HD',
  [ProductType.Sweatshirt]: 'SW',
  [ProductType.LongSleeve]: 'LS',
  [ProductType.TankTop]: 'TT',
  [ProductType.DenimJacket]: 'DJ',
};

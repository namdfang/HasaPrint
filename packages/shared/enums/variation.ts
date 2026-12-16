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

// Customer Label = seller gửi label của khách (đơn có label); Factory Label = xưởng tự mua label (đơn không có label).
export const ProductShippingMethod = {
  CustomerLabel: 'Customer Label',
  FactoryLabel: 'Factory Label',
} as const;
export type ProductShippingMethod = (typeof ProductShippingMethod)[keyof typeof ProductShippingMethod];

// Tên cũ vẫn nhận ở import / API và tự đổi sang tên mới.
const PRODUCT_SHIPPING_METHOD_ALIASES: Record<string, ProductShippingMethod> = {
  'customer label': ProductShippingMethod.CustomerLabel,
  'ship by label': ProductShippingMethod.CustomerLabel,
  'factory label': ProductShippingMethod.FactoryLabel,
  'ship by seller': ProductShippingMethod.FactoryLabel,
};

export const normalizeProductShippingMethod = (value?: string | null): ProductShippingMethod | undefined =>
  PRODUCT_SHIPPING_METHOD_ALIASES[(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase()];

export const shippingMethodForLabel = (hasLabel: boolean): ProductShippingMethod =>
  hasLabel ? ProductShippingMethod.CustomerLabel : ProductShippingMethod.FactoryLabel;

// Loại sản phẩm — dùng để sinh typeCode (TEE01, HOODIE02...) cho SKU public.
export const ProductType = {
  Washed: 'Washed',
  TShirt: 'T-Shirt',
  Hoodie: 'Hoodie',
  Sweatshirt: 'Sweatshirt',
  LongSleeve: 'Long Sleeve',
  TankTop: 'Tank Top',
  DenimJacket: 'Denim Jacket',
  Jersey: 'Jersey',
  Underwear: 'Underwear',
  Cap: 'Cap',
  Tumbler: 'Tumbler',
  Glass: 'Glass',
  Mug: 'Mug',
  Blanket: 'Blanket',
  Tapestry: 'Tapestry',
  Flag: 'Flag',
  LicensePlate: 'License Plate',
  Accessory: 'Accessory',
  Pants: 'Pants',
  Dress: 'Dress',
  Sign: 'Sign',
  WallArt: 'Wall Art',
  Pillow: 'Pillow',
  Rug: 'Rug',
  Towel: 'Towel',
  TableCloth: 'Table Cloth',
  Bag: 'Bag',
  Puzzle: 'Puzzle',
  Ornament: 'Ornament',
  PhoneCase: 'Phone Case',
  Socks: 'Socks',
  Shoes: 'Shoes',
  Other: 'Other',
} as const;
export type ProductType = (typeof ProductType)[keyof typeof ProductType];

// Từ chỉ loại (tiếng Anh, đọc là hiểu) đứng đầu SKU public: TEE01-BLACK-S.
export const PRODUCT_TYPE_ABBR: Record<ProductType, string> = {
  [ProductType.Washed]: 'WASHED',
  [ProductType.TShirt]: 'TEE',
  [ProductType.Hoodie]: 'HOODIE',
  [ProductType.Sweatshirt]: 'SWEAT',
  [ProductType.LongSleeve]: 'LONGTEE',
  [ProductType.TankTop]: 'TANK',
  [ProductType.DenimJacket]: 'JACKET',
  [ProductType.Jersey]: 'JERSEY',
  [ProductType.Underwear]: 'UNDIE',
  [ProductType.Cap]: 'CAP',
  [ProductType.Tumbler]: 'TUMBLER',
  [ProductType.Glass]: 'GLASS',
  [ProductType.Mug]: 'MUG',
  [ProductType.Blanket]: 'BLANKET',
  [ProductType.Tapestry]: 'TAPESTRY',
  [ProductType.Flag]: 'FLAG',
  [ProductType.LicensePlate]: 'PLATE',
  [ProductType.Accessory]: 'ACC',
  [ProductType.Pants]: 'PANTS',
  [ProductType.Dress]: 'DRESS',
  [ProductType.Sign]: 'SIGN',
  [ProductType.WallArt]: 'ART',
  [ProductType.Pillow]: 'PILLOW',
  [ProductType.Rug]: 'RUG',
  [ProductType.Towel]: 'TOWEL',
  [ProductType.TableCloth]: 'TABLE',
  [ProductType.Bag]: 'BAG',
  [ProductType.Puzzle]: 'PUZZLE',
  [ProductType.Ornament]: 'ORN',
  [ProductType.PhoneCase]: 'CASE',
  [ProductType.Socks]: 'SOCKS',
  [ProductType.Shoes]: 'SHOES',
  [ProductType.Other]: 'ITEM',
};

// Đoán loại sản phẩm từ tên category (ưu tiên) rồi tới title — dùng khi form không chọn Product type
// và trong scripts/regen-public-sku.js. Thứ tự rule quan trọng (vd "Washed denim baseball cap" phải ra Cap).
const PRODUCT_TYPE_RULES: Array<[RegExp, ProductType]> = [
  [/puzzle/i, ProductType.Puzzle],
  [/phone case|iphone/i, ProductType.PhoneCase],
  [/pillow|cushion/i, ProductType.Pillow],
  [/tumbler|bottle|car cup|cup\b/i, ProductType.Tumbler],
  [/glass/i, ProductType.Glass],
  [/\bmug/i, ProductType.Mug],
  [/blanket/i, ProductType.Blanket],
  [/tapestry/i, ProductType.Tapestry],
  [/\bflag/i, ProductType.Flag],
  [/license plate/i, ProductType.LicensePlate],
  [/\bcaps?\b|\bhats?\b/i, ProductType.Cap],
  [/jersey/i, ProductType.Jersey],
  [/pant(y|ies)|underwear|brief/i, ProductType.Underwear],
  [/hoodie|hooded/i, ProductType.Hoodie],
  [/long sleeve/i, ProductType.LongSleeve],
  [/sweat/i, ProductType.Sweatshirt],
  [/tank/i, ProductType.TankTop],
  [/jacket|denim/i, ProductType.DenimJacket],
  [/t-?shirt|\btee\b/i, ProductType.TShirt],
  [/accessor|card|plank/i, ProductType.Accessory],
  [/tin (sign|painting)|metal sign|\bsign\b|plaque/i, ProductType.Sign],
  [/canvas|poster|painting|frame|wall art|backdrop/i, ProductType.WallArt],
  [/\brugs?\b|\bmats?\b|carpet/i, ProductType.Rug],
  [/towel|bath/i, ProductType.Towel],
  [/table ?cloth|table runner/i, ProductType.TableCloth],
  [/\bbags?\b|tote|backpack|pouch/i, ProductType.Bag],
  [/ornament/i, ProductType.Ornament],
  [/socks?\b/i, ProductType.Socks],
  [/shoes?\b|sneaker|slipper|sandal/i, ProductType.Shoes],
  [/dress|skirt/i, ProductType.Dress],
  [/pants|shorts|leggings|trousers|jogger/i, ProductType.Pants],
];

export function guessProductType(...texts: Array<string | undefined>): ProductType | undefined {
  for (const text of texts) {
    if (!text) continue;
    const hit = PRODUCT_TYPE_RULES.find(([re]) => re.test(text));
    if (hit) return hit[1];
  }
  return undefined;
}

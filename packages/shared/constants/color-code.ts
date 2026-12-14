// SKU public (khách thấy): {TYPECODE}-{COLOR}-{SIZE}, vd TEE01-SGREY-2XL, TUMBLER01-WHITE-20OZ.
// TYPECODE = từ chỉ loại + số (TEE01, HOODIE02 — xem PRODUCT_TYPE_ABBR). Không lộ factory SKU.

// Mã màu cố định cho các màu cần viết khác quy tắc tự động ở toColorCode.
export const COLOR_CODE: Record<string, string> = {
  'all color': 'ALL',
  'all colors': 'ALL',
  gray: 'GREY',
  'navy blue': 'NAVY',
  epresso: 'ESPRESSO',
  orchild: 'ORCHID',
  'grey no sleep': 'GREYNS',
  'black no sleep': 'BLACKNS',
  'military green': 'MILGREEN',
  'mint green': 'MINT',
};

const SINGLE_WORD_MAX = 10;
const JOINED_MAX = 8;

// Quy tắc: 1 từ → giữ nguyên (tối đa 10 ký tự): BLACK, MAROON, APRICOT.
// Nhiều từ, ghép lại ≤ 8 ký tự → ghép nguyên: ROSERED, NAVYBLUE, ASHGREY.
// Dài hơn → chữ cái đầu các từ trước + từ cuối: Sport Grey → SGREY, Light Blue → LBLUE, Forest Green → FGREEN.
export function toColorCode(color: string): string {
  const words = color
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  const key = words.join(' ');

  if (COLOR_CODE[key]) return COLOR_CODE[key];
  if (words.length === 0) return 'NA';
  if (words.length === 1) return words[0].slice(0, SINGLE_WORD_MAX).toUpperCase();

  const joined = words.join('');
  if (joined.length <= JOINED_MAX) return joined.toUpperCase();

  const last = words[words.length - 1];
  const initials = words
    .slice(0, -1)
    .map((w) => w[0])
    .join('');
  return (initials + last).slice(0, SINGLE_WORD_MAX).toUpperCase();
}

// XXL → 2XL, "40*30 IN" → 40X30IN, "20 oz" → 20OZ, "One Size" → ONESIZE.
export function toSizeCode(size: string): string {
  let code = size
    .trim()
    .toUpperCase()
    .replace(/[*×]/g, 'X')
    .replace(/[^A-Z0-9]/g, '');

  const multiX = /^(X{2,5})L$/.exec(code);
  if (multiX) code = `${multiX[1].length}XL`;

  return code || 'NA';
}

// Trục Factory (sản phẩm nhiều xưởng, vd "F2 (CA)") → hậu tố mã xưởng: TEE05-BLACK-S-F2.
export const FACTORY_OPTION_NAME = 'Factory';

export function toFactoryCode(factory: string): string {
  return (
    factory
      .trim()
      .split(/[\s(·]/)[0]
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '') || 'NA'
  );
}

export function buildPublicSku(typeCode: string, color: string, size: string, factory?: string): string {
  const base = `${typeCode.trim().toUpperCase()}-${toColorCode(color)}-${toSizeCode(size)}`;
  return factory ? `${base}-${toFactoryCode(factory)}` : base;
}

// Mã màu viết tắt dùng cho SKU public (HS-{TYPECODE}-{COLORCODE}-{SIZE}).
// Màu không có trong bảng → fallback: 3 ký tự chữ/số đầu, viết hoa.

export const COLOR_CODE: Record<string, string> = {
  black: 'BLK',
  white: 'WHT',
  grey: 'GRY',
  gray: 'GRY',
  'navy blue': 'NVY',
  navy: 'NVY',
  apricot: 'APR',
  blue: 'BLU',
  green: 'GRN',
  'rose red': 'RSD',
  orange: 'ORG',
  khaki: 'KHK',
  coffee: 'COF',
  'light blue': 'LBL',
  'light pink': 'LPK',
  maroon: 'MRN',
  sand: 'SND',
  natural: 'NAT',
  chocolate: 'CHO',
  gold: 'GLD',
  purple: 'PPL',
  brown: 'BRN',
  pink: 'PNK',
  'aqua green': 'AQG',
};

export function toColorCode(color: string): string {
  const key = color.trim().toLowerCase();
  if (COLOR_CODE[key]) return COLOR_CODE[key];
  return color
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 3);
}

// SKU public mới: HS-{TYPECODE}-{COLORCODE}-{SIZE}. Ẩn hoàn toàn factory SKU.
export function buildPublicSku(typeCode: string, color: string, size: string): string {
  const type = typeCode.trim().toUpperCase();
  const colorCode = toColorCode(color);
  const sizeCode = size.trim().toUpperCase().replace(/\s+/g, '');
  return `HS-${type}-${colorCode}-${sizeCode}`;
}

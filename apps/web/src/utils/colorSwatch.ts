/** Map tên màu (variant option) → hex để render swatch tròn ở trang chi tiết. */
const COLOR_HEX: Record<string, string> = {
  black: '#111111',
  'vintage black': '#2f3033',
  'washed black': '#33352f',
  charcoal: '#3a3d40',
  'charcoal grey': '#4a4e52',
  'charcoal gray': '#4a4e52',
  white: '#ffffff',
  'off white': '#f4f4ef',
  ivory: '#fffff0',
  cream: '#fdf6e3',
  natural: '#efe7d6',
  grey: '#9ca3af',
  gray: '#9ca3af',
  'light gray': '#d4d4d4',
  'light grey': '#d4d4d4',
  'dark gray': '#4b5563',
  'dark grey': '#4b5563',
  'sport grey': '#b0b0b0',
  'heather grey': '#b7b7b7',
  silver: '#c0c0c0',
  navy: '#1f2a44',
  'navy blue': '#1f2a44',
  blue: '#2563eb',
  'royal blue': '#1d4ed8',
  'light blue': '#7dd3fc',
  'sky blue': '#38bdf8',
  'vintage blue': '#6b8cae',
  'denim blue': '#5b7a9d',
  red: '#dc2626',
  'rose red': '#e11d48',
  maroon: '#7f1d1d',
  burgundy: '#5b1a2b',
  pink: '#f472b6',
  'light pink': '#fbcfe8',
  'hot pink': '#ec4899',
  green: '#16a34a',
  'oliver green': '#3f5a36',
  'olive green': '#556b2f',
  olive: '#6b7f3a',
  'forest green': '#14532d',
  'dark green': '#14532d',
  'military green': '#4b5320',
  'army green': '#4b5320',
  mint: '#a7f3d0',
  teal: '#0d9488',
  'aqua green': '#2dd4bf',
  turquoise: '#40e0d0',
  cyan: '#06b6d4',
  orange: '#f97316',
  yellow: '#facc15',
  gold: '#d4af37',
  purple: '#8b5cf6',
  'light purple': '#c4b5fd',
  violet: '#7c3aed',
  brown: '#7c4a1e',
  peru: '#cd853f',
  coffee: '#4b3621',
  chocolate: '#3f2a1d',
  khaki: '#c3b091',
  sand: '#e3d5b8',
  tan: '#d2b48c',
  beige: '#e8ddc3',
  apricot: '#fbceb1',
};

export function colorToHex(name?: string): string {
  if (!name) return '#cbd5e1';
  const key = name.trim().toLowerCase();
  if (COLOR_HEX[key]) return COLOR_HEX[key];
  const compact = key.replace(/\s+/g, '');
  if (COLOR_HEX[compact]) return COLOR_HEX[compact];
  // Nhiều tên 1 từ là CSS color hợp lệ (peru, tomato, salmon, tan...). Bỏ khoảng trắng để browser tự parse.
  if (/^[a-z]+$/.test(compact)) return compact;
  return '#cbd5e1';
}

/** Màu sáng → cần tick tối; màu tối → tick trắng. */
export function isLightColor(hex: string): boolean {
  const h = hex.replace(/^#/, '');
  if (h.length !== 6) return false;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return false;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.7;
}

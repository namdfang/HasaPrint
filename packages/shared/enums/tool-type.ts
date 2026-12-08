// Các tool trong tab Tools. Thêm tool mới: thêm key ở đây + đăng ký label/component ở FE (pages/tools).
export enum ToolType {
  PriceCheck = 'price-check',
  PeToHs = 'pe-to-hs',
  CotikToHs = 'cotik-to-hs',
  PvToHs = 'pv-to-hs',
  HapixClone = 'hapix-clone',
  CatalogStudio = 'catalog-studio',
}

export const TOOL_TYPES = Object.values(ToolType);

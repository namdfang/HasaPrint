// Các tool trong tab Tools. Thêm tool mới: thêm key ở đây + đăng ký label/component ở FE (pages/tools).
export enum ToolType {
  PriceCheck = 'price-check',
  PeToHs = 'pe-to-hs',
  CotikToHs = 'cotik-to-hs',
  PvToHs = 'pv-to-hs',
  HapixClone = 'hapix-clone',
  NexusClone = 'nexus-clone',
  CatalogStudio = 'catalog-studio',
  SupplierCatalog = 'supplier-catalog',
}

export const TOOL_TYPES = Object.values(ToolType);

// Tool chỉ SuperAdmin dùng được — không cấp cho user khác qua `tool_visibility`
export const SUPER_ADMIN_ONLY_TOOLS: ToolType[] = [ToolType.NexusClone, ToolType.SupplierCatalog];

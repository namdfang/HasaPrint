import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import axios from 'axios';
import type { IFile } from 'core';
import { ImageType, myNanoid, TOOL_TYPES, ToolType } from 'shared';
import type {
  PeToHsMapItem,
  RiinAccountConfig,
  ToolCotikToHs,
  ToolCotikToHsResult,
  ToolHapixImportImageResult,
  ToolHapixImportImages,
  ToolHapixProduct,
  ToolHapixProductResult,
  ToolPeToHs,
  ToolPeToHsResult,
  ToolPriceCheck,
  ToolPriceCheckResult,
  ToolPvToHs,
  ToolPvToHsResult,
  ToolVisibility,
} from 'shared';
import sharp from 'sharp';

import { isAdminRole, isSuperAdmin } from '@/utils';

import { OrderRepository } from '../order/order.repository';
import { ProductRepository } from '../product/product.repository';
import { ProductVariantRepository } from '../product-variant/product-variant.repository';
import { RedisCacheService } from '../redis-cache/redis-cache.service';
import { RiinService } from '../riin/riin.service';
import { SystemConfigService } from '../system-config/system-config.service';
import { UploadService } from '../upload/upload.service';
import type { UserDocument } from '../user/user.entity';

// Cấu hình hiển thị tool: { [toolKey]: userId[] }. Mặc định không ai thấy; SuperAdmin luôn thấy tất cả.
export const TOOL_VISIBILITY_KEY = 'tool_visibility';

// Map PE productId -> HS productId cho tool PE->HS (system-config). Không có entry = dùng cùng id.
export const PE_TO_HS_MAP_KEY = 'pe_to_hs_product_map';

// Bộ productId PrintEra mặc định (theo documents/Plans/cotik-converters.md); map cấu hình có thể thêm/override
const DEFAULT_PE_PRODUCT_IDS = [
  'FLEKEY647Y69S6SH', // Wash T-shirt
  'TFME707ICFSQBW41', // Washed Hoodie
  'B4QD7KLWAFZJ2YMI', // Wash Tanktop
  'KPA92RSV2O26E0WE', // Hoodie
  'QTRFR8MLPV4ZQTIX', // Sweatshirt
  'V66MY1HG73WB7UD1', // T-shirt
];

// Map PE -> HS mặc định khi config `pe_to_hs_product_map` không có entry: product HS cùng id
// với PE ("Made In US" cũ) đã hidden -> trỏ sang product HS hiện hành. Config override vẫn thắng.
const DEFAULT_PE_TO_HS_MAP: Partial<Record<string, string>> = {
  QTRFR8MLPV4ZQTIX: 'NCCD2PQSOIV9LTE8', // Sweatshirt -> Unisex Crew Neck Sweatshirt
  TFME707ICFSQBW41: 'KOK2RKVPXKIBC43W', // Washed Hoodie -> 400g Washed Distressed Hooded Sweatshirt
};

const resolveHsProductId = (hsIdByPeId: Map<string, string>, peProductId: string): string =>
  hsIdByPeId.get(peProductId) ?? DEFAULT_PE_TO_HS_MAP[peProductId] ?? peProductId;

// Cotik -> HS: nhận diện loại sản phẩm từ text `type` trong cột skus của Cotik
// (theo documents/Plans/cotik-converters.md §1.7). Washed check trước; sweatshirt trước shirt
// (vì "sweatshirt" chứa substring "shirt"). Map PE->HS (system-config) áp lên id kết quả.
// sweatshirt/washedHoodie/card trỏ thẳng product HS hiện hành (bộ "Made In US" cũ đã hidden).
const COTIK_PRODUCT_ID = {
  washedHoodie: 'KOK2RKVPXKIBC43W', // 400g Washed Distressed Hooded Sweatshirt
  washedTanktop: 'B4QD7KLWAFZJ2YMI',
  washedShirt: 'FLEKEY647Y69S6SH',
  hoodie: 'KPA92RSV2O26E0WE',
  sweatshirt: 'NCCD2PQSOIV9LTE8', // Unisex Crew Neck Sweatshirt
  shirt: 'V66MY1HG73WB7UD1',
  card: 'AMK2TC0AVBPRQX43', // Skin card | Made in Us — variant All Color × Small Chip/Big Chip
};

const normalizeCotikType = (type: string) => type.toLowerCase().replace(/[^a-z]/g, '');

const cotikProductIdForType = (type: string): string => {
  const normalized = normalizeCotikType(type);

  if (normalized.includes('card')) return COTIK_PRODUCT_ID.card;

  if (normalized.includes('wash')) {
    if (normalized.includes('hoodie')) return COTIK_PRODUCT_ID.washedHoodie;
    if (normalized.includes('tanktop')) return COTIK_PRODUCT_ID.washedTanktop;
    if (normalized.includes('sweatshirt')) return ''; // Washed Sweatshirt chưa hỗ trợ
    if (normalized.includes('shirt')) return COTIK_PRODUCT_ID.washedShirt;
    return '';
  }
  if (normalized.includes('hoodie')) return COTIK_PRODUCT_ID.hoodie;
  if (normalized.includes('sweatshirt')) return COTIK_PRODUCT_ID.sweatshirt;
  if (normalized.includes('shirt')) return COTIK_PRODUCT_ID.shirt;
  return '';
};

// Hapix: API public của SPA — trả JSON khi có header `server: true`, thiếu thì trả HTML. Không cần cookie.
const HAPIX_BASE = 'https://www.hapixprint.com';
const HAPIX_PRODUCT_CACHE_TTL = 3600;

const PE_API_BASE = 'https://api.printera.space/api/v1/products/detail';
// Cloudflare trước api.printera.space chặn UA mặc định của axios — cần UA browser
const PE_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const PE_PRODUCT_CACHE_TTL = 3600;

interface PeProductSlim {
  title: string;
  optionNames: string[];
  variants: { code: string; options: string[] }[];
}

const optionIndex = (names: string[], keyword: string, fallback: number) => {
  const index = names.findIndex((name) => name?.toLowerCase().includes(keyword));
  return index >= 0 ? index : fallback;
};

const normalizeOption = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();

// Quy xxl->2xl, xxxl->3xl để khớp size 2 hệ
const normalizeSize = (value: string) => {
  const size = normalizeOption(value);
  const match = size.match(/^(x{2,})l$/);
  return match ? `${match[1].length}xl` : size;
};

// Màu PE/Cotik đổi tên trên product HS mới — thử alias khi tra trực tiếp không thấy (scoped theo product HS)
const HS_COLOR_ALIAS: Partial<Record<string, Record<string, string>>> = {
  NCCD2PQSOIV9LTE8: { apricot: 'san' },
  KOK2RKVPXKIBC43W: { pink: 'pink red', green: 'army green' },
};

const lookupHsSku = (
  skuByKey: Map<string, string>,
  hsProductId: string,
  color: string,
  size: string,
): string | undefined => {
  const normColor = normalizeOption(color);
  const normSize = normalizeSize(size);
  const direct = skuByKey.get(`${normColor}|${normSize}`);

  if (direct) {
    return direct;
  }

  const alias = HS_COLOR_ALIAS[hsProductId]?.[normColor];

  return alias ? skuByKey.get(`${alias}|${normSize}`) : undefined;
};

@Injectable()
export class ToolService {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly productRepository: ProductRepository,
    private readonly productVariantRepository: ProductVariantRepository,
    private readonly redisCacheService: RedisCacheService,
    private readonly systemConfigService: SystemConfigService,
    private readonly uploadService: UploadService,
    private readonly riinService: RiinService,
  ) {}

  // Tài khoản riin active + danh sách tài khoản khai báo trong env — cho mục switch ở Tools > Settings.
  async getRiinAccount(): Promise<RiinAccountConfig> {
    return {
      accounts: this.riinService.accountKeys(),
      active: await this.riinService.resolveActiveAccountKey(),
    };
  }

  async setRiinAccount(active: string): Promise<RiinAccountConfig> {
    await this.riinService.setActiveAccountKey(active);

    return await this.getRiinAccount();
  }

  async getVisibility(): Promise<ToolVisibility> {
    return (await this.systemConfigService.get<ToolVisibility>(TOOL_VISIBILITY_KEY, {})) ?? {};
  }

  async setVisibility(visibility: ToolVisibility): Promise<ToolVisibility> {
    const sanitized: ToolVisibility = {};

    for (const tool of TOOL_TYPES) {
      const userIds = visibility[tool];

      if (userIds?.length) {
        sanitized[tool] = [...new Set(userIds.map(String))];
      }
    }

    await this.systemConfigService.set(
      TOOL_VISIBILITY_KEY,
      sanitized,
      'Tool visibility: tool -> userIds allowed; SuperAdmin always sees all',
    );

    return sanitized;
  }

  async getMyTools(user: UserDocument): Promise<ToolType[]> {
    if (isSuperAdmin(user)) {
      return [...TOOL_TYPES];
    }

    const visibility = await this.getVisibility();
    const userId = String(user._id);

    return TOOL_TYPES.filter((tool) => visibility[tool]?.map(String).includes(userId));
  }

  private async assertCanUseTool(user: UserDocument, tool: ToolType): Promise<void> {
    const tools = await this.getMyTools(user);

    if (!tools.includes(tool)) {
      throw new ForbiddenException('You do not have access to this tool');
    }
  }

  async priceCheck(user: UserDocument, dto: ToolPriceCheck): Promise<ToolPriceCheckResult[]> {
    await this.assertCanUseTool(user, ToolType.PriceCheck);

    let targetUserId = String(user._id);

    if (dto.userId && dto.userId !== targetUserId) {
      if (!isAdminRole(user)) {
        throw new ForbiddenException('Only admins can check orders of other sellers');
      }

      targetUserId = dto.userId;
    }

    const externalIds = [...new Set(dto.externalIds.map((id) => id.trim()).filter(Boolean))];
    const orders = await this.orderRepository.findAll<{ externalId: string; total?: number }>(
      { userId: targetUserId, externalId: { $in: externalIds } },
      { select: ['externalId', 'total'] },
    );
    const totalByExternalId = new Map(orders.map((order) => [order.externalId, order.total ?? 0]));

    return dto.externalIds.map((raw) => {
      const externalId = raw.trim();
      const found = totalByExternalId.has(externalId);

      return { externalId, found, total: found ? (totalByExternalId.get(externalId) as number) : null };
    });
  }

  async getPeToHsMap(): Promise<PeToHsMapItem[]> {
    return (await this.systemConfigService.get<PeToHsMapItem[]>(PE_TO_HS_MAP_KEY, [])) ?? [];
  }

  async setPeToHsMap(items: PeToHsMapItem[]): Promise<PeToHsMapItem[]> {
    const seen = new Set<string>();
    const sanitized: PeToHsMapItem[] = [];

    for (const item of items) {
      const peProductId = item.peProductId.trim();
      const hsProductId = item.hsProductId.trim();

      if (!peProductId || !hsProductId || seen.has(peProductId)) continue;

      seen.add(peProductId);
      sanitized.push({ peProductId, hsProductId });
    }

    await this.systemConfigService.set(PE_TO_HS_MAP_KEY, sanitized, 'PE -> HS product map for pe-to-hs tool');

    return sanitized;
  }

  private async fetchPeProduct(peProductId: string): Promise<PeProductSlim | null> {
    const cacheKey = `pe_product:${peProductId}`;
    const cached = await this.redisCacheService.getKey(cacheKey);

    if (cached) {
      try {
        return JSON.parse(cached) as PeProductSlim;
      } catch {
        // cache hỏng -> fetch lại
      }
    }

    try {
      const resp = await axios.get(`${PE_API_BASE}/${peProductId}`, {
        timeout: 20_000,
        headers: { 'User-Agent': PE_USER_AGENT },
      });
      const data = resp.data?.data;

      if (!data) return null;

      const variants = ((data.providers ?? []) as { variants?: { code?: string; options?: string[] }[] }[])
        .flatMap((provider) => provider.variants ?? [])
        .filter((variant) => variant.code)
        .map((variant) => ({ code: String(variant.code), options: variant.options ?? [] }));
      const slim: PeProductSlim = {
        title: data.title ?? peProductId,
        optionNames: data.optionNames ?? [],
        variants,
      };

      await this.redisCacheService.setKey(cacheKey, JSON.stringify(slim), PE_PRODUCT_CACHE_TTL);

      return slim;
    } catch {
      return null;
    }
  }

  async peToHs(user: UserDocument, dto: ToolPeToHs): Promise<ToolPeToHsResult[]> {
    await this.assertCanUseTool(user, ToolType.PeToHs);

    const mapItems = await this.getPeToHsMap();
    const hsIdByPeId = new Map(mapItems.map((item) => [item.peProductId, item.hsProductId]));
    const peProductIds = [...new Set([...DEFAULT_PE_PRODUCT_IDS, ...mapItems.map((item) => item.peProductId)])];

    const peProducts = await Promise.all(
      peProductIds.map(async (id) => ({ id, product: await this.fetchPeProduct(id) })),
    );

    // code PE -> thông tin decode (color/size lấy theo optionNames của product PE)
    const decodedByCode = new Map<string, { peProductId: string; title: string; color: string; size: string }>();

    for (const { id, product } of peProducts) {
      if (!product) continue;

      const colorIdx = optionIndex(product.optionNames, 'color', 0);
      const sizeIdx = optionIndex(product.optionNames, 'size', 1);

      for (const variant of product.variants) {
        decodedByCode.set(variant.code, {
          peProductId: id,
          title: product.title,
          color: variant.options[colorIdx] ?? '',
          size: variant.options[sizeIdx] ?? '',
        });
      }
    }

    const codes = [...new Set(dto.variantIds.map((id) => id.trim()).filter(Boolean))];
    const neededHsIds = [
      ...new Set(
        codes
          .map((code) => decodedByCode.get(code))
          .filter(Boolean)
          .map((decoded) => resolveHsProductId(hsIdByPeId, decoded!.peProductId)),
      ),
    ];

    const { hsSkuIndex } = await this.loadHsSkuIndex(neededHsIds);

    const emptyResult = { peProductTitle: null, color: null, size: null, hsProductId: null, hsSku: null };

    return dto.variantIds.map((raw) => {
      const variantId = raw.trim();
      const decoded = decodedByCode.get(variantId);

      if (!decoded) {
        return { variantId, found: false, ...emptyResult, error: 'Variant ID not found on PrintEra' };
      }

      const hsProductId = resolveHsProductId(hsIdByPeId, decoded.peProductId);
      const skuByKey = hsSkuIndex.get(hsProductId);
      const base = {
        variantId,
        peProductTitle: decoded.title,
        color: decoded.color,
        size: decoded.size,
        hsProductId,
      };

      if (!skuByKey) {
        return { ...base, found: false, hsSku: null, error: 'HS product not found — check PE→HS map' };
      }

      const hsSku = lookupHsSku(skuByKey, hsProductId, decoded.color, decoded.size);

      if (!hsSku) {
        return { ...base, found: false, hsSku: null, error: 'No HS variant matches color + size' };
      }

      return { ...base, found: true, hsSku, error: null };
    });
  }

  // Load product + variant HS cho danh sách productId, build index tra SKU theo "color|size" chuẩn hoá
  private async loadHsSkuIndex(hsProductIds: string[]): Promise<{
    hsSkuIndex: Map<string, Map<string, string>>;
    hsTitleByProductId: Map<string, string>;
  }> {
    const hsProducts = await this.productRepository.findAll<{ _id: string; title?: string; optionNames?: string[] }>(
      { _id: { $in: hsProductIds } },
      { select: ['_id', 'title', 'optionNames'] },
    );
    const hsVariants = await this.productVariantRepository.findAll<{
      productId: string;
      sku?: string;
      options?: string[];
    }>({ productId: { $in: hsProductIds } }, { select: ['productId', 'sku', 'options'] });

    // productId HS -> ("color|size" chuẩn hoá -> sku)
    const hsSkuIndex = new Map<string, Map<string, string>>();
    const hsTitleByProductId = new Map<string, string>();

    for (const product of hsProducts) {
      hsSkuIndex.set(String(product._id), new Map());
      hsTitleByProductId.set(String(product._id), product.title ?? String(product._id));
    }

    for (const variant of hsVariants) {
      const product = hsProducts.find((p) => String(p._id) === String(variant.productId));
      const colorIdx = optionIndex(product?.optionNames ?? [], 'color', 0);
      const sizeIdx = optionIndex(product?.optionNames ?? [], 'size', 1);
      const options = variant.options ?? [];
      const key = `${normalizeOption(options[colorIdx] ?? '')}|${normalizeSize(options[sizeIdx] ?? '')}`;

      if (variant.sku) {
        hsSkuIndex.get(String(variant.productId))?.set(key, variant.sku);
      }
    }

    return { hsSkuIndex, hsTitleByProductId };
  }

  async cotikToHs(user: UserDocument, dto: ToolCotikToHs): Promise<ToolCotikToHsResult[]> {
    await this.assertCanUseTool(user, ToolType.CotikToHs);

    const mapItems = await this.getPeToHsMap();
    const hsIdByPeId = new Map(mapItems.map((item) => [item.peProductId, item.hsProductId]));

    const neededHsIds = [
      ...new Set(
        dto.items
          .map((item) => cotikProductIdForType(item.type))
          .filter(Boolean)
          .map((baseId) => resolveHsProductId(hsIdByPeId, baseId)),
      ),
    ];
    const { hsSkuIndex, hsTitleByProductId } = await this.loadHsSkuIndex(neededHsIds);

    return dto.items.map((item) => {
      const base = { type: item.type, color: item.color, size: item.size };
      const baseProductId = cotikProductIdForType(item.type);

      if (!baseProductId) {
        return {
          ...base,
          found: false,
          hsProductId: null,
          hsProductTitle: null,
          hsSku: null,
          error: 'Unknown product type',
        };
      }

      const hsProductId = resolveHsProductId(hsIdByPeId, baseProductId);
      const skuByKey = hsSkuIndex.get(hsProductId);
      const withProduct = {
        ...base,
        hsProductId,
        hsProductTitle: hsTitleByProductId.get(hsProductId) ?? null,
      };

      if (!skuByKey) {
        return { ...withProduct, found: false, hsSku: null, error: 'HS product not found — check PE→HS map' };
      }

      const hsSku = lookupHsSku(skuByKey, hsProductId, item.color, item.size);

      if (!hsSku) {
        return { ...withProduct, found: false, hsSku: null, error: 'No HS variant matches color + size' };
      }

      return { ...withProduct, found: true, hsSku, error: null };
    });
  }

  // PV -> HS: tra ngược providerSku (Factory SKU, nhập tay ở form variant, KHÔNG unique ở DB) ra sku public
  // của instance hiện tại. So khớp KHÔNG phân biệt hoa/thường + chuẩn hoá khoảng trắng (Factory SKU nhập tay
  // dễ lệch case/space giữa 2 hệ) — Mongo $in exact-match sẽ miss các trường hợp này. 0 match hoặc >1 match
  // (trùng providerSku sau chuẩn hoá) đều coi là lỗi, để user tự điền SKU tay.
  async pvToHs(user: UserDocument, dto: ToolPvToHs): Promise<ToolPvToHsResult[]> {
    await this.assertCanUseTool(user, ToolType.PvToHs);

    const normalizeProviderSku = (value: string) => value.trim().toUpperCase().replace(/\s+/g, ' ');

    const codes = [...new Set(dto.items.map((item) => item.providerSku.trim()).filter(Boolean))];
    const normalizedCodes = new Set(codes.map(normalizeProviderSku));

    const variants = await this.productVariantRepository.findAll<{
      productId: string;
      sku?: string;
      providerSku?: string;
    }>({ providerSku: { $exists: true, $nin: [null, ''] } }, { select: ['productId', 'sku', 'providerSku'] });

    const variantsByProviderSku = new Map<string, typeof variants>();
    for (const variant of variants) {
      if (!variant.providerSku) continue;
      const key = normalizeProviderSku(variant.providerSku);
      if (!normalizedCodes.has(key)) continue; // bỏ qua variant không liên quan, giảm bộ nhớ

      const list = variantsByProviderSku.get(key) ?? [];
      list.push(variant);
      variantsByProviderSku.set(key, list);
    }

    const productIds = [...new Set(variants.map((variant) => String(variant.productId)))];
    const products = await this.productRepository.findAll<{ _id: string; title?: string }>(
      { _id: { $in: productIds } },
      { select: ['_id', 'title'] },
    );
    const titleByProductId = new Map(products.map((product) => [String(product._id), product.title ?? String(product._id)]));

    return dto.items.map((item) => {
      const providerSku = item.providerSku.trim();
      const matches = variantsByProviderSku.get(normalizeProviderSku(providerSku)) ?? [];

      if (matches.length === 0) {
        return { providerSku, found: false, productTitle: null, sku: null, error: 'Factory SKU not found' };
      }
      if (matches.length > 1) {
        return {
          providerSku,
          found: false,
          productTitle: null,
          sku: null,
          error: `Factory SKU matches ${matches.length} variants — fix manually`,
        };
      }

      const [variant] = matches;

      if (!variant.sku) {
        return { providerSku, found: false, productTitle: null, sku: null, error: 'Variant has no public SKU' };
      }

      return {
        providerSku,
        found: true,
        productTitle: titleByProductId.get(String(variant.productId)) ?? null,
        sku: variant.sku,
        error: null,
      };
    });
  }

  // Link sản phẩm hapix (…/profile/product/<route-name>) hoặc route name trần -> route name
  private hapixRouteName(url: string): string {
    const withoutQuery = url.split(/[?#]/)[0];
    const segments = withoutQuery.split('/').filter(Boolean);

    return segments.at(-1) ?? '';
  }

  private hapixAbsoluteUrl(path: string): string {
    return path.startsWith('http') ? path : `${HAPIX_BASE}${path}`;
  }

  async hapixProduct(user: UserDocument, dto: ToolHapixProduct): Promise<ToolHapixProductResult> {
    await this.assertCanUseTool(user, ToolType.HapixClone);

    const routeName = this.hapixRouteName(dto.url);

    if (!routeName) {
      throw new BadRequestException('Link sản phẩm Hapix không hợp lệ');
    }

    const cacheKey = `hapix_product:${routeName}`;
    const cached = await this.redisCacheService.getKey(cacheKey);

    if (cached) {
      try {
        return JSON.parse(cached) as ToolHapixProductResult;
      } catch {
        // cache hỏng -> fetch lại
      }
    }

    let data: Record<string, any> | undefined;

    try {
      const resp = await axios.get(`${HAPIX_BASE}/api/goods/readByRouteName`, {
        params: { route_name: routeName },
        timeout: 20_000,
        headers: { 'User-Agent': PE_USER_AGENT, accept: 'application/json, text/plain, */*', server: 'true' },
      });
      data = resp.data?.code === 1 ? resp.data?.data : undefined;
    } catch {
      throw new BadRequestException('Không gọi được API Hapix — thử lại sau');
    }

    if (!data) {
      throw new BadRequestException(`Không tìm thấy sản phẩm Hapix với route "${routeName}"`);
    }

    const albumImages: string[] = Array.isArray(data.images)
      ? data.images.map((image: { original?: string }) => image.original ?? '').filter(Boolean)
      : [data.main_image, ...(data.album ?? [])].filter(Boolean);
    const skus = ((data.skus ?? []) as Array<Record<string, any>>)
      .filter((sku) => sku.is_enabled !== 0)
      .map((sku) => ({
        color: String(sku.spec_values?.color ?? sku.color ?? ''),
        size: String(sku.spec_values?.size ?? sku.spec ?? ''),
        price: Number(sku.price) || 0,
        variantCode: String(sku.variant_code ?? ''),
      }));

    const result: ToolHapixProductResult = {
      routeName,
      title: String(data.name ?? routeName),
      spu: String(data.spu ?? ''),
      description: String(data.description ?? ''),
      precautions: String(data.precautions ?? ''),
      printGuide: String(data.print_guide ?? ''),
      importantNotes: String(data.important_notes ?? ''),
      material: String(data.material ?? ''),
      productionTime: String(data.production_time ?? data.production_cycle ?? ''),
      images: [...new Set(albumImages.map((path) => this.hapixAbsoluteUrl(path)))],
      skus,
    };

    await this.redisCacheService.setKey(cacheKey, JSON.stringify(result), HAPIX_PRODUCT_CACHE_TTL);

    return result;
  }

  // Kéo ảnh hapix về, chuẩn hoá đạt ràng buộc ProductImage (vuông, 1000-3000px, có DPI) rồi upload CDN như ảnh thường
  async hapixImportImages(user: UserDocument, dto: ToolHapixImportImages): Promise<ToolHapixImportImageResult[]> {
    await this.assertCanUseTool(user, ToolType.HapixClone);

    return await Promise.all(
      dto.urls.map(async (url): Promise<ToolHapixImportImageResult> => {
        if (!url.startsWith(`${HAPIX_BASE}/`)) {
          return { url, image: null, error: 'Chỉ hỗ trợ ảnh từ hapixprint.com' };
        }

        try {
          const resp = await axios.get(url, {
            responseType: 'arraybuffer',
            timeout: 30_000,
            maxContentLength: 50 * 1024 * 1024,
            headers: { 'User-Agent': PE_USER_AGENT },
          });
          const source = Buffer.from(resp.data as ArrayBuffer);
          const metadata = await sharp(source).metadata();

          if (!metadata.width || !metadata.height) {
            return { url, image: null, error: 'Không đọc được kích thước ảnh' };
          }

          // Pad vuông nền trắng + clamp cạnh vào [1000, 3000] để pass validation ProductImage
          const side = Math.min(3000, Math.max(1000, Math.max(metadata.width, metadata.height)));
          const buffer = await sharp(source)
            .flatten({ background: '#ffffff' })
            .resize({ width: side, height: side, fit: 'contain', background: '#ffffff' })
            .withMetadata({ density: 72 })
            .jpeg({ quality: 92 })
            .toBuffer();

          const file: IFile = {
            encoding: '7bit',
            buffer,
            fieldname: 'file',
            mimetype: 'image/jpeg',
            originalname: `hapix-${myNanoid(10)}.jpg`,
            size: buffer.byteLength,
          };
          const image = await this.uploadService.uploadImage(ImageType.ProductImage, file, user);

          return { url, image, error: null };
        } catch (error) {
          return { url, image: null, error: (error as Error).message || 'Import ảnh thất bại' };
        }
      }),
    );
  }
}

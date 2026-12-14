import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Spin, Select } from '@/components/compat';
import { Clock3, CalendarClock, Check, ChevronLeft, Eye, Layers, MapPin, Truck } from '@/components/icons';

import { RoleType, type ProductFactoryInfo, type ProductModifiers, type Product } from 'shared';

import { PATHS } from '@/constants/paths';
import { getPathByIndex } from '@/utils';
import CopyButton from '@/components/common/CopyButton';
import ProductDescription from '@/components/products/ProductDescription';
import ProductMedia from '@/components/products/ProductMedia';
import { handleGetVariant, handleOptionVariantNames } from '@/utils/product';
import SelectVariantsItem from './productVariants/SelectVariantsItem';
import SelectModifierItem, { type ModifierOption } from './productVariants/SelectModifierItem';
import { RepositoryRemote } from '@/services';
import { useAuthStore } from '@/store/authStore';

interface ResolvedPriceInfo {
  price: number;
  shippingFee?: number;
  extraItemFee?: number;
  source: string;
}

// Merge override modifier (theo user) lên modifier mặc định của product — thay theo name.
// Chỉ THAY name đã có trong base; name lạ trong override (data cũ) bị bỏ qua, không thêm mới.
const mergeModifiers = (base?: ProductModifiers, override?: ProductModifiers): ProductModifiers | undefined => {
  if (!base) return base;
  if (!override) return base;
  const mergeByName = <T extends { name: string }>(list?: T[], ovr?: T[]): T[] => {
    if (!ovr?.length) return list || [];
    const map = new Map<string, T>((list || []).map((m) => [m.name, m]));
    ovr.forEach((o) => {
      if (map.has(o.name)) map.set(o.name, o);
    });
    return Array.from(map.values());
  };
  return {
    printSide: mergeByName(base.printSide, override.printSide),
    printType: mergeByName(base.printType, override.printType),
    shippingMethod: mergeByName(base.shippingMethod, override.shippingMethod),
  };
};

const ProductDetail: React.FC = () => {
  const productId = getPathByIndex(3);
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { profile } = useAuthStore();
  const [productItem, setProductItem] = useState<Product>();
  const [loading, setLoading] = useState(false);
  const [providerSelected, setProviderSelected] = useState<any>({});
  const [selectedOptions, setSelectedOptions] = useState<any>([]);
  const [resolvedPrices, setResolvedPrices] = useState<Map<string, ResolvedPriceInfo>>(new Map());
  const [modifierOverride, setModifierOverride] = useState<ProductModifiers | undefined>();
  // Admin/Manager: xem trước giá theo 1 customer cụ thể
  const isPricingAdmin = (profile?.role?.name === RoleType.Admin || profile?.role?.name === RoleType.SuperAdmin) || profile?.role?.name === RoleType.Manager;
  const [previewUsers, setPreviewUsers] = useState<any[]>([]);
  const [previewUserId, setPreviewUserId] = useState<string | undefined>();
  // Trục tách khỏi variant (Print Side / Type Print / Shipping Method) — chọn độc lập
  const [selectedPrintSide, setSelectedPrintSide] = useState<string>('');
  const [selectedPrintType, setSelectedPrintType] = useState<string>('');
  const [selectedShipping, setSelectedShipping] = useState<string>('');

  useEffect(() => {
    if (productItem) {
      setProviderSelected(productItem.providers[0] || {});
      setSelectedOptions(productItem.providers[0].variants[0].options);
      // Mặc định chọn option RẺ NHẤT của mỗi modifier (sort tăng dần theo phí)
      const mods = mergeModifiers(productItem.modifiers, modifierOverride);
      const cheapest = <T extends Record<string, any>>(arr: T[] | undefined, key: string): string =>
        arr && arr.length ? [...arr].sort((a, b) => (a[key] ?? 0) - (b[key] ?? 0))[0]?.name ?? '' : '';
      setSelectedPrintSide(cheapest(mods?.printSide, 'priceDelta'));
      setSelectedPrintType(cheapest(mods?.printType, 'priceDelta'));
      setSelectedShipping(cheapest(mods?.shippingMethod, 'shippingFee'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productItem]);

  // Admin/Manager: nạp danh sách user để preview giá
  useEffect(() => {
    if (!isPricingAdmin) return;
    (async () => {
      try {
        const resp = await RepositoryRemote.users.getUsers('?limit=200');
        setPreviewUsers(resp?.data?.data || []);
      } catch {
        // ignore
      }
    })();
  }, [isPricingAdmin]);

  useEffect(() => {
    if (providerSelected?.variants?.length > 0) {
      setSelectedOptions(providerSelected.variants[0].options);
    }
  }, [providerSelected]);

  useEffect(() => {
    // Khách chưa đăng nhập cũng resolve — BE trả giá theo price group cấu hình cho guest (không set = giá base)
    if (productItem) {
      const allVariantIds = productItem.providers.flatMap((p: any) =>
        (p.variants || []).map((v: any) => v._id),
      );
      if (allVariantIds.length > 0) {
        fetchResolvedPrices(allVariantIds, previewUserId);
      }
      fetchResolvedModifiers(productItem._id, previewUserId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productItem, profile, previewUserId]);

  const handleGetProductDetail = async (id: string) => {
    if (id) {
      setLoading(true);
      try {
        const resp = await RepositoryRemote.catalog.productDetail(id);
        setProductItem(resp.data.data);
      } catch (error) {
        console.log(error);
      }
      setLoading(false);
    }
  };

  const fetchResolvedPrices = async (variantIds: string[], userId?: string) => {
    try {
      const resp = await RepositoryRemote.pricing.resolvePrices({ variantIds, ...(userId ? { userId } : {}) });
      const prices = resp?.data?.data || [];
      const priceMap = new Map<string, ResolvedPriceInfo>();
      prices.forEach((p: any) => priceMap.set(p.variantId, p));
      setResolvedPrices(priceMap);
    } catch {
      // Silently fail — show default prices
    }
  };

  const fetchResolvedModifiers = async (id: string, userId?: string) => {
    try {
      const resp = await RepositoryRemote.pricing.resolveModifiers({ productIds: [id], ...(userId ? { userId } : {}) });
      setModifierOverride(resp?.data?.data?.[id]);
    } catch {
      setModifierOverride(undefined);
    }
  };

  useEffect(() => {
    handleGetProductDetail(productId);
  }, [productId]);

  const transferDataVariants = () => {
    const { optionNames } = productItem;
    const { variants } = providerSelected;
    const dataSelectVariants = handleOptionVariantNames(optionNames || [], variants || []);
    return dataSelectVariants || [];
  };

  const getSelectedVariant = () => {
    if (!providerSelected.variants || !providerSelected.variants.length) return null;
    return handleGetVariant(providerSelected.variants, selectedOptions);
  };

  const variant = productItem ? getSelectedVariant() : null;

  // Trục Factory: xưởng không có biến thể với Color/Size đang chọn → làm mờ; xưởng đang chọn hết hàng → chuyển sang
  // xưởng đầu tiên còn (thứ tự xưởng = thứ tự ưu tiên, CA trước)
  const factoryAxis = (productItem?.optionNames || []).findIndex((n: string) => n.toLowerCase() === 'factory');
  const availableFactories: string[] =
    factoryAxis >= 0
      ? [
          ...new Set<string>(
            (providerSelected?.variants || [])
              .filter((v: any) =>
                (v.options || []).every((value: string, i: number) => i === factoryAxis || value === selectedOptions[i]),
              )
              .map((v: any) => v.options[factoryAxis]),
          ),
        ]
      : [];
  const allFactories: string[] =
    factoryAxis >= 0
      ? [...new Set<string>((providerSelected?.variants || []).map((v: any) => v.options?.[factoryAxis]).filter(Boolean))]
      : [];
  const unavailableFactories = allFactories.filter((value) => !availableFactories.includes(value));

  useEffect(() => {
    if (factoryAxis < 0 || !availableFactories.length) return;
    if (availableFactories.includes(selectedOptions[factoryAxis])) return;
    const firstAvailable = allFactories.find((value) => availableFactories.includes(value));
    if (!firstAvailable) return;
    setSelectedOptions((prev: string[]) => {
      const next = [...prev];
      next[factoryAxis] = firstAvailable;
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factoryAxis, availableFactories.join('|'), selectedOptions[factoryAxis]]);
  const resolved = variant ? resolvedPrices.get(variant._id) : undefined;

  // Màu đang chọn (theo optionNames) → đồng bộ với ProductMedia
  const colorIndex = (productItem?.optionNames || []).findIndex((n: string) => n.toLowerCase() === 'color');
  const selectedColor = colorIndex >= 0 ? selectedOptions[colorIndex] : undefined;

  // Map màu (lowercase) → ảnh áo đã gán → swatch bên phải hiển thị đúng áo màu đó.
  const colorImageMap: Record<string, string> = {};
  (productItem?.images || []).forEach((img: any) => {
    if (img.color) {
      const key = String(img.color).toLowerCase();
      if (!colorImageMap[key]) colorImageMap[key] = img.thumbUrl || img.previewUrl || img.url;
    }
  });

  // Bấm ảnh (có gắn màu) → chọn màu tương ứng ở selector bên phải.
  const handleSelectColorFromImage = (color: string) => {
    if (colorIndex < 0) return;
    const values: string[] = (providerSelected?.variants || [])
      .map((v: any) => v.options?.[colorIndex])
      .filter(Boolean);
    const canonical = values.find((c) => c.toLowerCase() === color.toLowerCase()) || color;
    setSelectedOptions((prev: any) => {
      if (prev[colorIndex] === canonical) return prev;
      const next = [...prev];
      next[colorIndex] = canonical;
      return next;
    });
  };

  // Giá cuối = base (resolve theo user) + delta Print Side + delta Type Print; ship theo Shipping Method
  // Modifier hiệu lực = mặc định product overlay override theo user (nếu có)
  const modifiers: ProductModifiers | undefined = mergeModifiers(productItem?.modifiers, modifierOverride);
  const printSideMod = modifiers?.printSide?.find((m) => m.name === selectedPrintSide);
  const printTypeMod = modifiers?.printType?.find((m) => m.name === selectedPrintType);
  const shippingMod = modifiers?.shippingMethod?.find((m) => m.name === selectedShipping);
  const modifierDelta = (printSideMod?.priceDelta ?? 0) + (printTypeMod?.priceDelta ?? 0);
  const basePrice = resolved?.price ?? variant?.price ?? 0;
  const displayPrice = Number((basePrice + modifierDelta).toFixed(2));
  // Giá "gốc" (không custom) = base mặc định + delta modifier mặc định (chưa override)
  const defaultMods: ProductModifiers | undefined = productItem?.modifiers;
  const defPrintSide = defaultMods?.printSide?.find((m) => m.name === selectedPrintSide);
  const defPrintType = defaultMods?.printType?.find((m) => m.name === selectedPrintType);
  const defShipping = defaultMods?.shippingMethod?.find((m) => m.name === selectedShipping);
  const originalModifierDelta = (defPrintSide?.priceDelta ?? 0) + (defPrintType?.priceDelta ?? 0);
  const originalPrice = Number(((variant?.price ?? 0) + originalModifierDelta).toFixed(2));
  const hasModifierOverride = !!modifierOverride &&
    (!!modifierOverride.printSide?.length || !!modifierOverride.printType?.length || !!modifierOverride.shippingMethod?.length);
  const isCustomPrice = (resolved && resolved.source !== 'default') || hasModifierOverride;

  // Sort tăng dần theo phí → option miễn phí đứng đầu, phí cao về sau.
  const printSideOptions: ModifierOption[] = [...(modifiers?.printSide || [])]
    .sort((a, b) => (a.priceDelta ?? 0) - (b.priceDelta ?? 0))
    .map((m) => ({ value: m.name, hint: m.priceDelta ? `+$${m.priceDelta}` : undefined }));
  const printTypeOptions: ModifierOption[] = [...(modifiers?.printType || [])]
    .sort((a, b) => (a.priceDelta ?? 0) - (b.priceDelta ?? 0))
    .map((m) => ({ value: m.name, hint: m.priceDelta ? `+$${m.priceDelta}` : undefined }));
  const shippingOptions: ModifierOption[] = [...(modifiers?.shippingMethod || [])]
    .sort((a, b) => (a.shippingFee ?? 0) - (b.shippingFee ?? 0))
    .map((m) => ({ value: m.name, hint: m.shippingFee ? `$${m.shippingFee}` : t('product.free') }));

  // Giá tổng = base + print deltas + phí ship (khách không phải tự cộng)
  const shippingFee = shippingMod?.shippingFee ?? 0;
  const originalShippingFee = defShipping?.shippingFee ?? 0;
  const grandTotal = Number((displayPrice + shippingFee).toFixed(2));
  const grandOriginal = Number((originalPrice + originalShippingFee).toFixed(2));

  const variantCount = providerSelected?.variants?.length ?? 0;
  const rangeMin = Number((((productItem?.minPrice ?? basePrice) + modifierDelta) + shippingFee).toFixed(2));
  const rangeMax = Number((((productItem?.maxPrice ?? basePrice) + modifierDelta) + shippingFee).toFixed(2));

  // Giá trị cố định mặc định cho mọi sản phẩm.
  const skuValue = variant?.sku || variant?.code || productItem?.code;
  // Trục Factory (sản phẩm nhiều xưởng): xưởng đang chọn in đậm; chưa chọn → hiện tất cả
  const factoryIndex = (productItem?.optionNames || []).findIndex((n: string) => n.toLowerCase() === 'factory');
  const selectedFactory = factoryIndex >= 0 ? selectedOptions[factoryIndex] : undefined;
  const factoryRows: ProductFactoryInfo[] = productItem?.factoryInfo ?? [];
  // Ô "Ships from": chỉ thành phố, bang của xưởng đang chọn ("…, City of Industry, CA 91748" → "City of Industry, CA")
  const selectedShipFrom = factoryRows
    .find((factory) => factory.name === selectedFactory)
    ?.shipFrom?.split(', ')
    .slice(-2)
    .join(', ')
    .replace(/\s+\d{5}$/, '');

  const infoTiles = [
    { icon: Clock3, label: t('product.production'), value: t('product.productionValue') },
    { icon: CalendarClock, label: t('product.shippingTime'), value: t('product.shippingValue') },
    { icon: MapPin, label: t('product.shipsFrom'), value: selectedShipFrom || 'US' },
  ];

  const optionSummary = [...(selectedOptions || []), selectedPrintSide, selectedPrintType].filter(Boolean).join(' / ');
  const categoryName = productItem?.category?.name;
  const eyebrow = [categoryName, productItem?.code].filter(Boolean).join(' · ');

  const breakdownRows: { label: string; value: string }[] = [
    { label: t('product.basePrice'), value: `$${basePrice}` },
    ...(printSideMod
      ? [{ label: t('product.rowPrintSide', { name: selectedPrintSide }), value: printSideMod.priceDelta ? `+$${printSideMod.priceDelta}` : t('product.included') }]
      : []),
    ...(printTypeMod
      ? [{ label: t('product.rowTypePrint', { name: selectedPrintType }), value: printTypeMod.priceDelta ? `+$${printTypeMod.priceDelta}` : t('product.included') }]
      : []),
    ...(shippingMod ? [{ label: t('product.rowShipping', { name: selectedShipping }), value: shippingFee > 0 ? `+$${shippingFee}` : t('product.free') }] : []),
  ];

  return (
    <Spin spinning={loading}>
      <div className="mx-auto max-w-[1200px] pb-8">
        {productItem && (
          <div className="flex flex-col gap-8">
            {/* Breadcrumb + công cụ admin */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <nav className="flex min-w-0 items-center gap-1.5 text-[13px]">
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 border-0 bg-transparent p-0 font-semibold text-primary-600 hover:underline dark:text-primary-400"
                >
                  <ChevronLeft size={15} />
                  {t('product.catalog')}
                </button>
                {categoryName && (
                  <>
                    <span className="text-ink-tertiary/60">/</span>
                    <Link
                      to={`${PATHS.CATALOG}?category=${productItem.categoryId}`}
                      className="shrink-0 text-ink-secondary hover:text-primary-600"
                    >
                      {categoryName}
                    </Link>
                  </>
                )}
                <span className="text-ink-tertiary/60">/</span>
                <span className="truncate font-medium text-ink-primary">{productItem.title}</span>
              </nav>
              <div className="flex items-center gap-3">
                {isPricingAdmin && (
                  <div className="flex items-center gap-1.5">
                    <Eye size={15} className="text-ink-tertiary" />
                    <Select
                      placeholder={t('product.previewPricePlaceholder')}
                      showSearch
                      allowClear
                      optionFilterProp="label"
                      value={previewUserId}
                      onChange={(val) => setPreviewUserId(val)}
                      options={previewUsers.map((u: any) => ({
                        label: `${u.fullName} (${u.email})`,
                        value: u._id,
                      }))}
                      size="small"
                      className="min-w-[240px]"
                    />
                  </div>
                )}
                <p className="text-[13px] text-ink-tertiary">
                  <span className="text-ink-secondary">{t('product.variants', { count: variantCount })}</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,47%)_minmax(0,1fr)] lg:gap-12">
              {/* Trái: ảnh (dính khi cuộn) */}
              <div>
                <div className="lg:sticky lg:top-20">
                  <p className="sr-only">{t('product.preview')}</p>
                  <ProductMedia
                    media={productItem?.images}
                    alt={productItem?.title}
                    selectedColor={selectedColor}
                    onSelectColor={handleSelectColorFromImage}
                  />
                </div>
              </div>

              {/* Phải: tiêu đề, giá, lựa chọn, SKU, bảng phí */}
              <div className="flex min-w-0 flex-col">
                {eyebrow && (
                  <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-primary-600 dark:text-primary-400">
                    {eyebrow}
                  </p>
                )}
                <h1 className="mt-2 text-[32px] font-bold leading-[1.05] tracking-[-0.03em] text-ink-primary lg:text-[48px]">
                  {productItem?.title}
                </h1>

                {variant && (
                  <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-[18px] bg-surface-raised px-5 py-4 ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
                    <span className="text-[14px] text-ink-secondary">{t('product.selectedPrice')}</span>
                    <span className="text-[34px] font-bold leading-none tracking-tight text-ink-primary tabular-nums">
                      ${grandTotal}
                    </span>
                    {isCustomPrice && grandOriginal !== grandTotal && (
                      <span className="text-[15px] text-ink-tertiary line-through tabular-nums">${grandOriginal}</span>
                    )}
                    <span className="ml-auto rounded-full bg-surface-subtle px-2.5 py-0.5 text-[12px] font-medium text-ink-secondary tabular-nums">
                      {rangeMin === rangeMax
                        ? t('product.range', { min: `$${rangeMin}` })
                        : t('product.rangeBetween', { min: `$${rangeMin}`, max: `$${rangeMax}` })}
                    </span>
                  </div>
                )}

                {/* Lựa chọn (Color × Size + modifier) */}
                <div className="mt-7 flex flex-col gap-6">
                  {transferDataVariants().map((item, index) => (
                    <SelectVariantsItem
                      item={item}
                      key={item.key}
                      index={index}
                      selectedValue={selectedOptions[index]}
                      setSelectedOptions={setSelectedOptions}
                      colorImageMap={colorImageMap}
                      disabledValues={index === factoryAxis ? unavailableFactories : undefined}
                      disabledHint={t('product.factoryUnavailable')}
                    />
                  ))}
                  <SelectModifierItem
                    name={t('product.printSide')}
                    options={printSideOptions}
                    selectedValue={selectedPrintSide}
                    onSelect={setSelectedPrintSide}
                  />
                  <SelectModifierItem
                    name={t('product.typePrint')}
                    options={printTypeOptions}
                    selectedValue={selectedPrintType}
                    onSelect={setSelectedPrintType}
                  />
                  <SelectModifierItem
                    name={t('product.shippingMethod')}
                    options={shippingOptions}
                    selectedValue={selectedShipping}
                    onSelect={setSelectedShipping}
                  />
                </div>

                {/* Xưởng: tỷ lệ giao trong 24h + thời gian sản xuất (sản phẩm có trục Factory) */}
                {factoryRows.length > 0 && (
                  <div className="mt-6 rounded-[16px] bg-surface-subtle px-4 py-3">
                    <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-tertiary">
                      {t('product.factoryPerformance')}
                    </p>
                    <div className="mt-2 flex flex-col gap-1.5">
                      {factoryRows.map((factory) => (
                        <div
                          key={factory.name}
                          className={`flex items-start justify-between gap-3 text-[13px] ${
                            factory.name === selectedFactory ? 'font-semibold text-ink-primary' : 'text-ink-secondary'
                          }`}
                        >
                          <span className="min-w-0">
                            {factory.name}
                            {factory.shipFrom && (
                              <span className="block text-[12px] font-normal text-ink-tertiary">
                                {t('product.factoryShipsFrom', { place: factory.shipFrom })}
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 text-right tabular-nums">
                            {factory.rate24h == null
                              ? t('product.rate24hUnknown')
                              : t('product.rate24h', { rate: Math.round(factory.rate24h * 100) })}
                            {factory.productionDays
                              ? ` · ${t('product.productionDays', { days: factory.productionDays })}`
                              : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {variant && (
                  <>
                    {/* SKU đang chọn */}
                    {skuValue && (
                      <div className="mt-7 flex items-center gap-3 rounded-[16px] bg-surface-raised px-4 py-3 ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
                        <Layers size={18} className="shrink-0 text-ink-tertiary" />
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-tertiary">{t('product.selectedSku')}</p>
                          <p className="flex items-center gap-1.5 font-mono text-[14px] font-semibold text-ink-primary">
                            <span className="truncate">{skuValue}</span>
                            <CopyButton content={skuValue} />
                          </p>
                          {optionSummary && <p className="truncate text-[12px] text-ink-secondary">{optionSummary}</p>}
                        </div>
                        <Check size={18} className="shrink-0 text-primary-600 dark:text-primary-400" />
                      </div>
                    )}

                    {/* Bảng phí cho lựa chọn hiện tại */}
                    <div className="mt-4 overflow-hidden rounded-[18px] bg-surface-raised ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
                      <div className="flex items-center gap-3 border-b border-surface-border px-4 py-3.5">
                        <Truck size={18} className="shrink-0 text-primary-600 dark:text-primary-400" />
                        <div>
                          <p className="text-[14px] font-semibold text-ink-primary">{t('product.breakdownTitle')}</p>
                          <p className="text-[12px] text-ink-tertiary">{t('product.breakdownSubtitle')}</p>
                        </div>
                      </div>
                      <dl className="divide-y divide-surface-border">
                        {breakdownRows.map((row) => (
                          <div key={row.label} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
                            <dt className="truncate text-ink-secondary">{row.label}</dt>
                            <dd className="shrink-0 font-semibold text-ink-primary tabular-nums">{row.value}</dd>
                          </div>
                        ))}
                        <div className="flex items-center justify-between gap-3 bg-surface-subtle/60 px-4 py-3 text-[14px]">
                          <dt className="font-semibold text-ink-primary">{t('product.totalPerItem')}</dt>
                          <dd className="font-bold text-ink-primary tabular-nums">${grandTotal}</dd>
                        </div>
                      </dl>
                    </div>
                  </>
                )}

                {/* Cam kết vận hành */}
                <div className="mt-6 grid grid-cols-3 gap-3">
                  {infoTiles.map((tile) => (
                    <div key={tile.label} className="flex flex-col items-center gap-1 text-center">
                      <tile.icon size={20} className="text-primary-600 dark:text-primary-400" />
                      <span className="text-[12px] text-ink-tertiary">{tile.label}</span>
                      <span className="text-[14px] font-semibold text-ink-primary">{tile.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Mô tả & bảng variant */}
            <div className="rounded-[22px] bg-surface-raised p-6 ring-1 ring-black/[0.06] dark:ring-white/[0.08] lg:p-10">
              <ProductDescription
                description={productItem.description}
                sizeGuide={productItem.sizeGuide}
                printGuide={productItem.printGuide}
                importantNotes={productItem.importantNotes}
                saleMaterials={productItem.saleMaterials}
                warehouseInfo={productItem.warehouseInfo}
                variants={providerSelected.variants}
                resolvedPrices={resolvedPrices}
                optionNames={productItem.optionNames}
                modifiers={modifiers}
              />
            </div>
          </div>
        )}
      </div>
    </Spin>
  );
};

export default ProductDetail;

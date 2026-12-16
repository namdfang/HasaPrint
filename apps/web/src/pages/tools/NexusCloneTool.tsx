import React from 'react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import {
  CATEGORY_MAX_DEPTH,
  ProductShippingMethod,
  type Category,
  type Provider,
  type ResImage,
  type ToolNexusProductResult,
} from 'shared';

import { Check, CloudDownload, ExternalLink, Plus, Search } from '@/components/icons';

import { Button, Checkbox, InputNumber, Select } from '@/components/compat';
import { Input } from '@/components/ui/input';

import { PATHS } from '@/constants/paths';

import { RepositoryRemote } from '@/services';

import { HtmlBlock } from '@/components/products/ProductDescription';

import { handleAxiosError } from '@/utils';
import { buildCategoryOptions, type CategoryOption } from '@/utils/category';

import { buildProductPrefill, parseDayRange } from './productPrefill';

type SectionKey = 'description' | 'detailImages' | 'sizeGuide' | 'saleMaterials' | 'warehouseInfo';

const SECTIONS: { key: SectionKey; label: string; target: string }[] = [
  { key: 'description', label: 'Mô tả sản phẩm', target: 'Description' },
  { key: 'detailImages', label: 'Ảnh chi tiết (商品细节图)', target: 'cuối Description' },
  { key: 'sizeGuide', label: 'Size', target: 'Size Guide' },
  { key: 'saleMaterials', label: 'Material for sale (上架材料)', target: 'Material for Sale' },
  { key: 'warehouseInfo', label: 'Shipping warehouse information (发货仓库信息)', target: 'Shipping Warehouse' },
];

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'single',
  'double',
  'side',
  'sided',
  'print',
  'printing',
  'front',
  'back',
  'shape',
  'style',
  'size',
  'gsm',
  'new',
  'custom',
  'item',
  'items',
  'product',
  'products',
]);

const singular = (word: string) => {
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (/(sh|ch|x|ss)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);

  return word;
};

const tokenize = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word))
    .map(singular);

const isLatin = (text: string) => !!text && /^[\x20-\x7E]+$/.test(text);

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const titleCase = (text: string) => text.replace(/\b([a-z])/g, (char) => char.toUpperCase());

// Code category: 8 ký tự in hoa (CodeZod) — 4 chữ đầu của tên + phần ngẫu nhiên
const generateCategoryCode = (name: string) => {
  const head = name
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 4);
  const random = Math.random()
    .toString(36)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  return `${head}${random}`.padEnd(8, 'X').slice(0, 8);
};

interface CategorySuggestion {
  option: CategoryOption;
  score: number;
}

// So khớp từ khoá: tên sản phẩm (trọng số 3) + category nexus (2) với tên category HS; trùng ở category cha (1)
const suggestCategories = (data: ToolNexusProductResult, options: CategoryOption[]): CategorySuggestion[] => {
  const titleTokens = new Set(tokenize(data.title));
  const nexusTokens = new Set(data.categoryPath.flatMap((category) => tokenize(category.enName)));

  return options
    .map((option) => {
      const segments = option.label.split(' › ');
      const own = tokenize(segments[segments.length - 1]);
      const ancestors = segments.slice(0, -1).flatMap(tokenize);
      const score =
        own.reduce((sum, word) => sum + (titleTokens.has(word) ? 3 : 0) + (nexusTokens.has(word) ? 2 : 0), 0) +
        ancestors.reduce((sum, word) => sum + (titleTokens.has(word) || nexusTokens.has(word) ? 1 : 0), 0);

      return { option, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || b.option.depth - a.option.depth)
    .slice(0, 5);
};

// Gợi ý category mới khi HS chưa có: tên category lá của nexus (nếu có tên tiếng Anh) hoặc tên sản phẩm bỏ phần
// trong ngoặc; cha = category HS khớp nhất với các category cha bên nexus
const suggestNewCategory = (data: ToolNexusProductResult, options: CategoryOption[]) => {
  const leaf = data.categoryPath[data.categoryPath.length - 1];
  const name = leaf && isLatin(leaf.enName) ? leaf.enName : data.title.replace(/[（(].*?[）)]/g, '').trim();
  const ancestorTokens = new Set(data.categoryPath.slice(0, -1).flatMap((category) => tokenize(category.enName)));
  const parent = options
    .filter((option) => option.depth < CATEGORY_MAX_DEPTH)
    .map((option) => {
      const segments = option.label.split(' › ');
      const score = tokenize(segments[segments.length - 1]).filter((word) => ancestorTokens.has(word)).length;

      return { option, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)[0];

  return { name: titleCase(name), parentId: parent?.option.value ?? '' };
};

export default function NexusCloneTool() {
  const navigate = useNavigate();
  const [url, setUrl] = React.useState('');
  const [data, setData] = React.useState<ToolNexusProductResult | null>(null);
  const [selectedImages, setSelectedImages] = React.useState<Set<string>>(new Set());
  const [sections, setSections] = React.useState<Record<SectionKey, boolean>>({
    description: true,
    detailImages: true,
    sizeGuide: true,
    saleMaterials: true,
    warehouseInfo: true,
  });
  const [labelFee, setLabelFee] = React.useState<number | null>(0);
  const [sellerFee, setSellerFee] = React.useState<number | null>(null);
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [providers, setProviders] = React.useState<Provider[]>([]);
  const [categoryId, setCategoryId] = React.useState('');
  const [providerId, setProviderId] = React.useState('');
  const [newCategoryName, setNewCategoryName] = React.useState('');
  const [newCategoryParentId, setNewCategoryParentId] = React.useState('');
  const [createdCategoryId, setCreatedCategoryId] = React.useState('');
  const [creatingCategory, setCreatingCategory] = React.useState(false);
  const [fetching, setFetching] = React.useState(false);
  const [importing, setImporting] = React.useState(false);

  React.useEffect(() => {
    (async () => {
      try {
        const [categoryResp, providerResp] = await Promise.all([
          RepositoryRemote.catalog.getAllCategories(),
          RepositoryRemote.providers.getProviders('?limit=50'),
        ]);
        setCategories(categoryResp?.data?.data ?? []);
        setProviders(providerResp?.data?.data ?? []);
      } catch (error) {
        handleAxiosError(error);
      }
    })();
  }, []);

  const categoryOptions = React.useMemo(() => buildCategoryOptions(categories), [categories]);
  const categoryLabel = (id: string) => categoryOptions.find((option) => option.value === id)?.label ?? '';
  const suggestions = React.useMemo(
    () => (data ? suggestCategories(data, categoryOptions) : []),
    [data, categoryOptions],
  );

  const handleFetch = async () => {
    if (!url.trim()) {
      toast.error('Dán link sản phẩm nguồn vào trước');

      return;
    }
    try {
      setFetching(true);
      const resp = await RepositoryRemote.tool.nexusProduct(url.trim());
      const product: ToolNexusProductResult = resp?.data?.data;
      const options = buildCategoryOptions(categories);
      const top = suggestCategories(product, options)[0];
      const newCategory = suggestNewCategory(product, options);

      setData(product);
      setSelectedImages(new Set(product.images.map((image) => image.url)));
      setSections({
        description: !!product.description,
        detailImages: !!product.detailImages,
        sizeGuide: !!product.sizeGuide,
        saleMaterials: !!product.saleMaterials,
        warehouseInfo: !!product.warehouseInfo,
      });
      setLabelFee(0);
      setSellerFee(product.shipping.sellerFee);
      setCategoryId(top?.option.value ?? '');
      setNewCategoryName(newCategory.name);
      setNewCategoryParentId(newCategory.parentId);
      setCreatedCategoryId('');
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setFetching(false);
    }
  };

  const toggleImage = (imageUrl: string) => {
    setSelectedImages((prev) => {
      const next = new Set(prev);
      if (next.has(imageUrl)) next.delete(imageUrl);
      else next.add(imageUrl);

      return next;
    });
  };

  const handleCreateCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) {
      toast.error('Nhập tên category mới');

      return;
    }
    try {
      setCreatingCategory(true);
      const resp = await RepositoryRemote.catalog.createCategories({
        name,
        code: generateCategoryCode(name),
        ...(newCategoryParentId ? { parentId: newCategoryParentId } : {}),
      });
      const created: Category = resp?.data?.data;
      setCategories((prev) => [...prev, created]);
      setCreatedCategoryId(created._id);
      toast.success(`Đã tạo category "${created.name}" — bấm Chọn để áp vào sản phẩm`);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleClone = async () => {
    if (!data) return;
    const picked = data.images.filter((image) => selectedImages.has(image.url));
    if (picked.length < 2) {
      toast.error('Chọn ít nhất 2 ảnh (product HS yêu cầu tối thiểu 2 ảnh)');

      return;
    }
    const provider = providers.find((p) => p._id === providerId);
    if (!categoryId || !provider) {
      toast.error('Chọn Category và Provider trước khi clone');

      return;
    }

    try {
      setImporting(true);
      const resp = await RepositoryRemote.tool.nexusImportImages(picked.map((image) => image.url));
      const results: { url: string; image: ResImage | null; error: string | null }[] = resp?.data?.data ?? [];
      const colorByUrl = new Map(picked.map((image) => [image.url, image.color]));
      const okImages = results
        .filter((r) => r.image)
        .map((r) => ({ ...(r.image as ResImage), color: colorByUrl.get(r.url) ?? '' }));
      const failed = results.filter((r) => r.error);

      if (failed.length) {
        toast.warning(`${failed.length} ảnh import lỗi: ${failed[0].error}`);
      }
      if (okImages.length < 2) {
        toast.error('Import được dưới 2 ảnh — không đủ để tạo product');

        return;
      }

      const skuByKey = new Map(data.skus.map((sku) => [`${sku.color}|${sku.size}`, sku]));
      const meta = [
        data.material ? `<p><strong>Material:</strong> ${escapeHtml(data.material)}</p>` : '',
        data.technology ? `<p><strong>Printing:</strong> ${escapeHtml(data.technology)}</p>` : '',
      ].join('');
      const description = [
        sections.description ? data.description + meta : '',
        sections.detailImages ? data.detailImages : '',
      ]
        .filter(Boolean)
        .join('<p><br></p>');

      const prefill = buildProductPrefill({
        title: data.title,
        description,
        sizeGuide: sections.sizeGuide ? data.sizeGuide : '',
        saleMaterials: sections.saleMaterials ? data.saleMaterials : '',
        warehouseInfo: sections.warehouseInfo ? data.warehouseInfo : '',
        productionTime: parseDayRange(data.productionTime),
        shippingTime: data.shipping.shippingTime,
        images: okImages,
        categoryId,
        provider,
        colors: [...new Set(data.skus.map((sku) => sku.color).filter(Boolean))],
        sizes: [...new Set(data.skus.map((sku) => sku.size).filter(Boolean))],
        variantData: (color, size) => {
          const sku = skuByKey.get(`${color}|${size}`);

          return sku ? { price: sku.price, providerPrice: sku.price } : undefined;
        },
        modifiers: {
          printSide: [],
          printType: [],
          shippingMethod: [
            { name: ProductShippingMethod.CustomerLabel, shippingFee: labelFee ?? 0 },
            ...(sellerFee !== null ? [{ name: ProductShippingMethod.FactoryLabel, shippingFee: sellerFee }] : []),
          ],
        },
        shippingFee: sellerFee ?? labelFee,
      });

      navigate(PATHS.PRODUCT_CREATE, { state: { prefill } });
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setImporting(false);
    }
  };

  const renderCategoryButton = (id: string) =>
    categoryId === id ? (
      <Button size="small" type="primary" icon={<Check size={14} />}>
        Đã chọn
      </Button>
    ) : (
      <Button size="small" onClick={() => setCategoryId(id)}>
        Chọn
      </Button>
    );

  return (
    <div className="flex flex-col gap-4 pt-4">
      <p className="text-sm text-ink-secondary">
        Dán link sản phẩm nguồn (dạng <i>…/productDesignDetail/6404</i>) hoặc id → tool lấy
        tên, mô tả, ảnh theo màu, bảng Color × Size kèm giá (CNY quy ra USD theo tỷ giá {data?.cnyPerUsd ?? 6.7}), size,
        material for sale, kho gửi hàng và phí ship. Chọn Category + Provider rồi bấm Clone — ảnh được tải về CDN
        HasaPrint và mở form <b>Create Product</b> đã điền sẵn để bạn xem lại và tạo.
      </p>

      <div className="flex items-center gap-2">
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="…/productDesignDetail/..."
          className="max-w-[560px]"
          onKeyDown={(e) => e.key === 'Enter' && handleFetch()}
        />
        <Button type="primary" icon={<Search size={16} />} loading={fetching} onClick={handleFetch}>
          Fetch
        </Button>
      </div>

      {data && (
        <>
          <div className="rounded-lg border border-border p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <p className="text-[15px] font-bold text-ink-primary">{data.title}</p>
              {data.sourceUrl && (
                <a
                  href={data.sourceUrl}
                  aria-label="Mở trang sản phẩm nguồn"
                  target="_blank"
                  rel="noreferrer"
                  className="text-ink-tertiary hover:text-ink-primary"
                >
                  <ExternalLink size={14} />
                </a>
              )}
            </div>
            <p className="text-xs text-ink-secondary">
              {data.titleCn} · Code: {data.code || '—'} · Sản xuất: {data.produceCountry || '—'} · Material:{' '}
              {data.material || '—'} · In: {data.technology || '—'} · Production: {data.productionTime || '—'} ·{' '}
              {data.skus.length} SKU
            </p>

            <div>
              <p className="text-[13px] font-semibold text-ink-primary mb-1.5">
                Ảnh ({selectedImages.size}/{data.images.length} chọn — click để bỏ/chọn, cần tối thiểu 2)
              </p>
              <div className="flex flex-wrap gap-2">
                {data.images.map((image) => (
                  <button
                    key={image.url}
                    type="button"
                    onClick={() => toggleImage(image.url)}
                    className={`relative h-[96px] w-[96px] overflow-hidden rounded-lg border-2 p-0 cursor-pointer bg-surface-muted ${
                      selectedImages.has(image.url) ? 'border-primary-500' : 'border-border opacity-40'
                    }`}
                  >
                    <img
                      src={`${image.url}?x-oss-process=image/resize,w_200`}
                      alt=""
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    {image.color && (
                      <span className="absolute bottom-0 left-0 right-0 bg-black/55 px-1 text-[10px] text-white truncate">
                        {image.color}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[260px] overflow-auto rounded-lg border border-border">
              <table className="w-full text-[12.5px]">
                <thead className="sticky top-0 bg-surface-secondary">
                  <tr className="text-left text-ink-secondary">
                    <th className="px-3 py-1.5">Color</th>
                    <th className="px-3 py-1.5">Size</th>
                    <th className="px-3 py-1.5">Giá nexus (¥)</th>
                    <th className="px-3 py-1.5">Giá HS ($)</th>
                    <th className="px-3 py-1.5">Trạng thái nexus</th>
                  </tr>
                </thead>
                <tbody>
                  {data.skus.map((sku, index) => (
                    <tr key={index} className="border-t border-border">
                      <td className="px-3 py-1">{sku.color}</td>
                      <td className="px-3 py-1">{sku.size}</td>
                      <td className="px-3 py-1">¥{sku.priceCny}</td>
                      <td className="px-3 py-1 font-semibold">${sku.price}</td>
                      <td className="px-3 py-1">{sku.forSale ? 'Đang bán' : 'Ngừng bán'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-lg border border-border p-4 flex flex-col gap-2">
            <p className="text-[13px] font-semibold text-ink-primary">Shipping Method (USD)</p>
            <div className="flex flex-wrap items-center gap-4 text-[13px]">
              <label className="flex items-center gap-2">
                {ProductShippingMethod.CustomerLabel}
                <InputNumber min={0} step={0.01} value={labelFee} onChange={(v) => setLabelFee(v as number | null)} />
              </label>
              <label className="flex items-center gap-2">
                {ProductShippingMethod.FactoryLabel}
                <InputNumber
                  min={0}
                  step={0.01}
                  value={sellerFee}
                  placeholder="Nhập phí"
                  onChange={(v) => setSellerFee(v as number | null)}
                />
              </label>
            </div>
            <p className="text-xs text-ink-secondary">
              {data.shipping.sellerRoute
                ? `Factory Label lấy tuyến rẻ nhất đi US của nexus: ${data.shipping.sellerRoute}.`
                : 'Nexus không có tuyến tự gửi đi US cho sản phẩm này (chỉ có tuyến dùng label của seller) — nhập phí Factory Label tay, để trống thì không bật Factory Label.'}{' '}
              Thời gian ship: {data.shipping.shippingTime ? `${data.shipping.shippingTime.join('-')} ngày` : '—'}.
            </p>
          </div>

          <div className="rounded-lg border border-border p-4 flex flex-col gap-3">
            <p className="text-[13px] font-semibold text-ink-primary">
              Nội dung đưa vào sản phẩm — bỏ tích phần không muốn lấy (sửa tiếp được ở form)
            </p>
            {SECTIONS.map(({ key, label, target }) => {
              const html = data[key];

              return (
                <div key={key} className="flex flex-col gap-1.5">
                  <Checkbox
                    checked={sections[key]}
                    disabled={!html}
                    onChange={(e) => setSections((prev) => ({ ...prev, [key]: e.target.checked }))}
                  >
                    <span className="text-[13px] font-medium">
                      {label} <span className="text-ink-tertiary">→ {target}</span>
                    </span>
                  </Checkbox>
                  {html ? (
                    <div
                      className={`max-h-[180px] overflow-auto rounded-md bg-surface-muted px-3 py-2 ${
                        sections[key] ? '' : 'opacity-40'
                      }`}
                    >
                      <HtmlBlock html={html} />
                    </div>
                  ) : (
                    <p className="pl-6 text-xs text-ink-tertiary">Nexus không có dữ liệu.</p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-lg border border-border p-4 flex flex-col gap-3">
            <p className="text-[13px] font-semibold text-ink-primary">
              Category{' '}
              <span className="font-normal text-ink-tertiary">
                (nexus: {data.categoryPath.map((c) => (isLatin(c.enName) ? c.enName : c.name)).join(' › ') || '—'})
              </span>
            </p>

            {suggestions.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <p className="text-xs text-ink-secondary">Gợi ý theo từ khoá:</p>
                {suggestions.map(({ option }) => (
                  <div key={option.value} className="flex items-center justify-between gap-3 text-[13px]">
                    <span>{option.label}</span>
                    {renderCategoryButton(option.value)}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-ink-secondary">Không có category HS nào khớp từ khoá — tạo mới bên dưới.</p>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
              <span className="text-xs text-ink-secondary">Category mới:</span>
              <Input
                value={newCategoryName}
                onChange={(e) => {
                  setNewCategoryName(e.target.value);
                  setCreatedCategoryId('');
                }}
                placeholder="Tên category"
                className="w-[240px]"
                disabled={!!createdCategoryId}
              />
              <Select
                allowClear
                showSearch
                placeholder="Category cha (tuỳ chọn)"
                className="w-[300px]"
                value={newCategoryParentId || undefined}
                onChange={(v: string) => setNewCategoryParentId(v ?? '')}
                disabled={!!createdCategoryId}
                filterOption={(input: string, option?: { label?: unknown }) =>
                  String(option?.label ?? '')
                    .toLowerCase()
                    .includes(input.toLowerCase())
                }
                options={categoryOptions
                  .filter((option) => option.depth < CATEGORY_MAX_DEPTH)
                  .map(({ label, value }) => ({ label, value }))}
              />
              {createdCategoryId ? (
                renderCategoryButton(createdCategoryId)
              ) : (
                <Button icon={<Plus size={14} />} loading={creatingCategory} onClick={handleCreateCategory}>
                  Tạo
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
              <span className="text-xs text-ink-secondary">Hoặc chọn tay:</span>
              <Select
                showSearch
                placeholder="Category HS"
                className="w-[360px]"
                value={categoryId || undefined}
                onChange={(v: string) => setCategoryId(v)}
                filterOption={(input: string, option?: { label?: unknown }) =>
                  String(option?.label ?? '')
                    .toLowerCase()
                    .includes(input.toLowerCase())
                }
                options={categoryOptions.map(({ label, value }) => ({ label, value }))}
              />
            </div>
            <p className="text-xs text-ink-secondary">
              Đang áp: <b className="text-ink-primary">{categoryId ? categoryLabel(categoryId) : 'chưa chọn'}</b>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              placeholder="Provider HS"
              className="w-[220px]"
              value={providerId || undefined}
              onChange={(v: string) => setProviderId(v)}
              options={providers.map((p) => ({ label: p.name, value: p._id }))}
            />
            <Button
              type="primary"
              icon={<CloudDownload size={16} />}
              loading={importing}
              disabled={!categoryId || !providerId || selectedImages.size < 2}
              onClick={handleClone}
            >
              {importing ? 'Đang tải ảnh về CDN...' : 'Clone → mở form Create Product'}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

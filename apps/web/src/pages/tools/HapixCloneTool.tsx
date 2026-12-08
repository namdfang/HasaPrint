import React from 'react';
import { CloudDownload, ExternalLink, Search } from '@/components/icons';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { type Provider, type ResImage } from 'shared';

import { Button, Select } from '@/components/compat';
import { Input } from '@/components/ui/input';

import { PATHS } from '@/constants/paths';

import { RepositoryRemote } from '@/services';

import { handleAxiosError } from '@/utils';
import type { Category } from 'shared';
import { buildCategoryOptions } from '@/utils/category';

import { buildProductPrefill } from './productPrefill';

interface HapixSku {
  color: string;
  size: string;
  price: number;
  variantCode: string;
}

interface HapixProduct {
  routeName: string;
  title: string;
  spu: string;
  description: string;
  precautions: string;
  printGuide: string;
  importantNotes: string;
  material: string;
  productionTime: string;
  images: string[];
  skus: HapixSku[];
}

// "1-2 days" -> [1, 2]; "3 days" -> [3, 3]; không parse được -> null
const parseProductionTime = (value: string): [number, number] | null => {
  const range = value.match(/(\d+)\s*-\s*(\d+)/);
  if (range) return [Number(range[1]), Number(range[2])];
  const single = value.match(/(\d+)/);
  return single ? [Number(single[1]), Number(single[1])] : null;
};

const buildPrefill = (data: HapixProduct, images: ResImage[], categoryId: string, provider: Provider) => {
  const skuByKey = new Map(data.skus.map((sku) => [`${sku.color}|${sku.size}`, sku]));

  return buildProductPrefill({
    title: data.title,
    description: [data.description, data.precautions].filter(Boolean).join('<p><br/></p>'),
    printGuide: data.printGuide,
    importantNotes: data.importantNotes,
    productionTime: parseProductionTime(data.productionTime),
    images,
    categoryId,
    provider,
    colors: [...new Set(data.skus.map((sku) => sku.color).filter(Boolean))],
    sizes: [...new Set(data.skus.map((sku) => sku.size).filter(Boolean))],
    variantData: (color, size) => {
      const sku = skuByKey.get(`${color}|${size}`);
      return sku ? { price: sku.price, providerSku: sku.variantCode } : undefined;
    },
  });
};

export default function HapixCloneTool() {
  const navigate = useNavigate();
  const [url, setUrl] = React.useState('');
  const [data, setData] = React.useState<HapixProduct | null>(null);
  const [selectedImages, setSelectedImages] = React.useState<Set<string>>(new Set());
  const [categories, setCategories] = React.useState<{ _id: string; name: string }[]>([]);
  const [providers, setProviders] = React.useState<Provider[]>([]);
  const [categoryId, setCategoryId] = React.useState<string>('');
  const [providerId, setProviderId] = React.useState<string>('');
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

  const handleFetch = async () => {
    if (!url.trim()) {
      toast.error('Dán link sản phẩm hapixprint.com vào trước');
      return;
    }
    try {
      setFetching(true);
      const resp = await RepositoryRemote.tool.hapixProduct(url.trim());
      const product: HapixProduct = resp?.data?.data;
      setData(product);
      setSelectedImages(new Set(product.images));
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

  const handleClone = async () => {
    if (!data) return;
    const urls = data.images.filter((imageUrl) => selectedImages.has(imageUrl));
    if (urls.length < 2) {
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
      const resp = await RepositoryRemote.tool.hapixImportImages(urls);
      const results: { url: string; image: ResImage | null; error: string | null }[] = resp?.data?.data ?? [];
      const okImages = results.map((r) => r.image).filter(Boolean) as ResImage[];
      const failed = results.filter((r) => r.error);

      if (failed.length) {
        toast.warning(`${failed.length} ảnh import lỗi: ${failed[0].error}`);
      }
      if (okImages.length < 2) {
        toast.error('Import được dưới 2 ảnh — không đủ để tạo product');
        return;
      }

      navigate(PATHS.PRODUCT_CREATE, { state: { prefill: buildPrefill(data, okImages, categoryId, provider) } });
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 pt-4">
      <p className="text-sm text-ink-secondary">
        Dán link sản phẩm <b>hapixprint.com</b> (vd <i>…/profile/product/washed-denim-baseball-cap</i>) → tool fetch
        title, mô tả, print guide, ảnh và bảng SKU (Color × Size, giá giữ nguyên hapix, mã variant hapix lưu vào
        Factory SKU). Chọn Category + Provider rồi bấm Clone — ảnh được tải về CDN HasaPrint và mở form{' '}
        <b>Create Product</b> với data điền sẵn để bạn review và tạo.
      </p>

      <div className="flex items-center gap-2">
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.hapixprint.com/profile/product/..."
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
              <a
                href={url.trim()}
                target="_blank"
                rel="noreferrer"
                className="text-ink-tertiary hover:text-ink-primary"
              >
                <ExternalLink size={14} />
              </a>
            </div>
            <p className="text-xs text-ink-secondary">
              SPU: {data.spu || '—'} · Material: {data.material || '—'} · Production: {data.productionTime || '—'} ·{' '}
              {data.skus.length} SKU · Print guide: {data.printGuide ? 'có' : 'không'} · Important notes:{' '}
              {data.importantNotes ? 'có' : 'không'}
            </p>

            <div>
              <p className="text-[13px] font-semibold text-ink-primary mb-1.5">
                Ảnh ({selectedImages.size}/{data.images.length} chọn — click để bỏ/chọn, cần tối thiểu 2)
              </p>
              <div className="flex flex-wrap gap-2">
                {data.images.map((imageUrl) => (
                  <button
                    key={imageUrl}
                    type="button"
                    onClick={() => toggleImage(imageUrl)}
                    className={`relative h-[96px] w-[96px] overflow-hidden rounded-lg border-2 p-0 cursor-pointer bg-surface-muted ${
                      selectedImages.has(imageUrl) ? 'border-primary-500' : 'border-border opacity-40'
                    }`}
                  >
                    <img src={imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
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
                    <th className="px-3 py-1.5">Giá (hapix)</th>
                    <th className="px-3 py-1.5">Variant code (→ Factory SKU)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.skus.map((sku, index) => (
                    <tr key={index} className="border-t border-border">
                      <td className="px-3 py-1">{sku.color}</td>
                      <td className="px-3 py-1">{sku.size}</td>
                      <td className="px-3 py-1">${sku.price}</td>
                      <td className="px-3 py-1 font-mono">{sku.variantCode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              showSearch
              placeholder="Category HS"
              className="w-[300px]"
              value={categoryId || undefined}
              onChange={(v: string) => setCategoryId(v)}
              filterOption={(input: string, option: { label?: unknown }) =>
                String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              options={buildCategoryOptions(categories as Category[]).map(({ label, value }) => ({ label, value }))}
            />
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

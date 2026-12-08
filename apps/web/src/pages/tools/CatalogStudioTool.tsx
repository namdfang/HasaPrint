import React from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { ImageType, type Category, type Provider, type ResImage } from 'shared';

import { CloudUpload, FolderOpen } from '@/components/icons';

import { Button, Select } from '@/components/compat';

import { PATHS } from '@/constants/paths';

import { RepositoryRemote } from '@/services';

import { cn, handleAxiosError } from '@/utils';
import { buildCategoryOptions } from '@/utils/category';

import { buildProductPrefill } from './productPrefill';

// product.json do apps/api/scripts/catalog-studio/build.js ghi ra (định dạng: catalog-studio/README.md)
const RangeZod = z.tuple([z.number(), z.number()]);
const StudioProductZod = z.object({
  slug: z.string(),
  title: z.string().min(1),
  category: z.string().min(1),
  description: z.string().min(1),
  sizeGuide: z.string().optional(),
  printGuide: z.string().optional(),
  importantNotes: z.string().optional(),
  productionTime: RangeZod,
  shippingTime: RangeZod.optional(),
  colors: z.array(z.string()).min(1),
  sizes: z.array(z.string()).min(1),
  price: z.number(),
  priceBySize: z.record(z.number()).optional(),
  badges: z.array(z.object({ icon: z.string(), line1: z.string(), line2: z.string().optional() })),
  notes: z.string().optional(),
  images: z.array(z.string()).min(2),
});
type StudioProduct = z.infer<typeof StudioProductZod>;

interface StudioEntry {
  folder: string;
  product: StudioProduct | null;
  error: string | null;
  files: Map<string, File>;
}

const folderOf = (file: File) => {
  const parts = (file.webkitRelativePath || file.name).split('/');
  return parts.slice(0, -1).join('/');
};

async function readEntries(fileList: FileList): Promise<StudioEntry[]> {
  const byFolder = new Map<string, Map<string, File>>();
  for (const file of Array.from(fileList)) {
    const folder = folderOf(file);
    if (!byFolder.has(folder)) byFolder.set(folder, new Map());
    byFolder.get(folder)!.set(file.name, file);
  }

  const entries: StudioEntry[] = [];
  for (const [folder, files] of byFolder) {
    const json = files.get('product.json');
    if (!json) continue;
    try {
      const parsed = StudioProductZod.safeParse(JSON.parse(await json.text()));
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        entries.push({ folder, files, product: null, error: `product.json: ${issue.path.join('.')} — ${issue.message}` });
        continue;
      }
      const missing = parsed.data.images.filter((name) => !files.has(name));
      entries.push({
        folder,
        files,
        product: parsed.data,
        error: missing.length ? `Thiếu file ảnh: ${missing.join(', ')}` : null,
      });
    } catch {
      entries.push({ folder, files, product: null, error: 'product.json không phải JSON hợp lệ' });
    }
  }
  return entries.sort((a, b) => a.folder.localeCompare(b.folder));
}

function ImagePreview({ file }: { file: File }) {
  const [src, setSrc] = React.useState('');
  React.useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return src ? <img src={src} alt={file.name} className="h-[220px] w-[220px] rounded-xl border border-border object-cover" /> : null;
}

export default function CatalogStudioTool() {
  const navigate = useNavigate();
  const folderInput = React.useRef<HTMLInputElement>(null);
  const [entries, setEntries] = React.useState<StudioEntry[]>([]);
  const [selected, setSelected] = React.useState<string>('');
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [providers, setProviders] = React.useState<Provider[]>([]);
  const [categoryId, setCategoryId] = React.useState('');
  const [providerId, setProviderId] = React.useState('');
  const [importing, setImporting] = React.useState(false);

  React.useEffect(() => {
    folderInput.current?.setAttribute('webkitdirectory', '');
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

  const entry = entries.find((e) => e.folder === selected) ?? null;
  const product = entry?.product ?? null;

  // Tự chọn category trùng tên (không phân biệt hoa thường) khi đổi sản phẩm
  React.useEffect(() => {
    if (!product) return;
    const match = categories.find((c) => c.name.trim().toLowerCase() === product.category.trim().toLowerCase());
    setCategoryId(match?._id ?? '');
  }, [product, categories]);

  const handleFolder = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    const found = await readEntries(files);
    e.target.value = '';
    if (!found.length) {
      toast.error('Không thấy product.json — chọn thư mục catalog-studio/out hoặc out/<tên sản phẩm>');
      return;
    }
    setEntries(found);
    setSelected((found.find((x) => x.product && !x.error) ?? found[0]).folder);
  };

  const handleImport = async () => {
    if (!entry || !product) return;
    const provider = providers.find((p) => p._id === providerId);
    if (!categoryId || !provider) {
      toast.error('Chọn Category và Provider trước');
      return;
    }

    try {
      setImporting(true);
      const images: ResImage[] = [];
      for (const name of product.images) {
        const formData = new FormData();
        formData.append('file', entry.files.get(name)!);
        formData.append('type', ImageType.ProductImage);
        const resp = await RepositoryRemote.upload.uploadImage('', formData);
        images.push(resp.data.data);
      }

      const prefill = buildProductPrefill({
        title: product.title,
        description: product.description,
        sizeGuide: product.sizeGuide,
        printGuide: product.printGuide,
        importantNotes: product.importantNotes,
        productionTime: product.productionTime,
        shippingTime: product.shippingTime ?? null,
        images,
        categoryId,
        provider,
        colors: product.colors,
        sizes: product.sizes,
        variantData: (_color, size) => ({ price: product.priceBySize?.[size] ?? product.price }),
      });
      navigate(PATHS.PRODUCT_CREATE, { state: { prefill } });
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 pt-4">
      <p className="text-sm text-ink-secondary">
        Nhập sản phẩm dựng bằng skill <b>/them-san-pham</b> (Claude Code ở local). Chọn thư mục{' '}
        <code>catalog-studio/out</code> (nhiều sản phẩm) hoặc <code>out/&lt;tên sản phẩm&gt;</code> → xem lại → chọn Category +
        Provider → tool upload ảnh lên CDN rồi mở form <b>Create Product</b> điền sẵn tên, mô tả, guide, thời gian, Color ×
        Size và giá. Kiểm tra lại phí ship, giá provider rồi bấm tạo. Production làm y hệt với cùng thư mục.
      </p>

      <div>
        <input ref={folderInput} type="file" multiple hidden onChange={handleFolder} />
        <Button type="primary" icon={<FolderOpen size={16} />} onClick={() => folderInput.current?.click()}>
          Chọn thư mục
        </Button>
      </div>

      {entries.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {entries.map((e) => (
            <button
              key={e.folder}
              type="button"
              onClick={() => setSelected(e.folder)}
              className={cn(
                'rounded-full border px-3 py-1 text-[13px] transition-colors',
                e.folder === selected ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300' : 'border-border text-ink-secondary hover:bg-surface-subtle',
                e.error && 'text-[#D70015]',
              )}
            >
              {e.product?.title ?? e.folder.split('/').pop()}
            </button>
          ))}
        </div>
      )}

      {entry?.error && <p className="text-sm text-[#D70015]">{entry.error}</p>}

      {entry && product && (
        <div className="flex flex-col gap-4 rounded-lg border border-border p-4">
          <div className="flex flex-wrap gap-3">
            {product.images.map((name) => entry.files.get(name) && <ImagePreview key={name} file={entry.files.get(name)!} />)}
          </div>

          <div className="flex flex-col gap-1">
            <p className="text-[16px] font-bold text-ink-primary">{product.title}</p>
            <p className="text-xs text-ink-secondary">
              Category: {product.category} · Production: {product.productionTime.join('–')} days
              {product.shippingTime && ` · Shipping: ${product.shippingTime.join('–')} days`} · Giá: ${product.price}
              {product.priceBySize &&
                ` (${Object.entries(product.priceBySize)
                  .map(([size, price]) => `${size}: $${price}`)
                  .join(', ')})`}
            </p>
            <p className="text-xs text-ink-secondary">
              {product.colors.length} màu: {product.colors.join(', ')} · {product.sizes.length} size: {product.sizes.join(', ')} →{' '}
              {product.colors.length * product.sizes.length} variant
            </p>
            {product.notes && <p className="mt-1 rounded-md bg-[#FF9F0A]/10 px-3 py-2 text-xs text-[#B25000] dark:text-[#FFB340]">{product.notes}</p>}
          </div>

          <div className="max-h-[220px] overflow-auto rounded-md bg-surface-subtle px-4 py-3 text-[13px] text-ink-primary [&_h3]:mb-1 [&_h3]:mt-3 [&_h3]:font-semibold [&_li]:my-0.5 [&_ul]:list-disc [&_ul]:pl-5" dangerouslySetInnerHTML={{ __html: product.description }} />

          <div className="flex flex-wrap items-center gap-2">
            <Select
              showSearch
              placeholder={`Category HS (gợi ý: ${product.category})`}
              className="w-[300px]"
              value={categoryId || undefined}
              onChange={(v: string) => setCategoryId(v)}
              filterOption={(input: string, option?: { label?: unknown }) => String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())}
              options={buildCategoryOptions(categories).map(({ label, value }) => ({ label, value }))}
            />
            <Select
              placeholder="Provider HS"
              className="w-[220px]"
              value={providerId || undefined}
              onChange={(v: string) => setProviderId(v)}
              options={providers.map((p) => ({ label: p.name, value: p._id }))}
            />
            <Button type="primary" icon={<CloudUpload size={16} />} loading={importing} disabled={!categoryId || !providerId || !!entry.error} onClick={handleImport}>
              {importing ? 'Đang upload ảnh...' : 'Upload ảnh → mở form Create Product'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

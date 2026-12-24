import { closestCenter, DndContext, PointerSensor, useSensor } from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { AxiosResponse } from 'axios';
import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import { RoleType, type ResImage } from 'shared';
import { Modal, Select } from '@/components/compat';
import { Eye, Flame, Sparkles, Trash2 } from '@/components/icons';
import { cn } from '@/utils';
import DragAndDropFile from '../../../components/upload/DragAndDropFile';
import 'react-quill/dist/quill.snow.css';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';
import type { ProductFormValues } from '.';
import { buildCategoryOptions } from '@/utils/category';
import { useAuthStore } from '@/store/authStore';
import StudioImageModal from './StudioImageModal';

function BasicInformation({ form }: { form: UseFormReturn<ProductFormValues> }) {
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState('');
  const [previewTitle, setPreviewTitle] = useState('');
  const [studioOpen, setStudioOpen] = useState(false);
  const isSuperAdmin = useAuthStore((state) => state.profile?.role?.name === RoleType.SuperAdmin);

  // useWatch (KHÔNG dùng form.watch): component này bị memo — form.watch chỉ re-render component cha
  // nên ảnh từ reset (edit) / setValue (upload) không cập nhật. useWatch subscribe đúng component con.
  const dataImages = useWatch({ control: form.control, name: 'imagesData' }) as any[];

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const resp = await RepositoryRemote.catalog.getAllCategories();
        if (!cancelled) setCategories(resp?.data.data);
      } catch (error) {
        handleAxiosError(error);
      }
      if (!cancelled) setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const categoryOptions = useMemo(
    () => buildCategoryOptions(categories || []).map(({ label, value }) => ({ label, value })),
    [categories],
  );

  // Danh sách màu (từ trục Color của variant) → gán cho từng ảnh để lọc mockup theo màu ở trang chi tiết
  const providersWatch = useWatch({ control: form.control, name: 'providers' }) as any[];
  const colorOptions = useMemo(() => {
    const setting = providersWatch?.[0]?.variantsSetting?.find(
      (s: any) => (s?.variantName?.value || '').toLowerCase() === 'color',
    );
    const vals = (setting?.options || []).map((o: any) => o?.value).filter(Boolean) as string[];

    return Array.from(new Set(vals)).map((c) => ({ label: c, value: c }));
  }, [providersWatch]);

  // Định danh ổn định cho mỗi ảnh (ưu tiên _id của ảnh có sẵn, fallback cho ảnh vừa upload)
  const imgKey = (file: any): string => file?._id || file?.uid || file?.thumbUrl || file?.url || '';

  const sensor = useSensor(PointerSensor, {
    activationConstraint: { distance: 8 },
  });

  const onDragEnd = useCallback(
    ({ active, over }: any) => {
      if (!over || active.id === over.id) return;
      const prev = form.getValues('imagesData') || [];
      const oldIndex = prev.findIndex((i: any) => imgKey(i) === active.id);
      const newIndex = prev.findIndex((i: any) => imgKey(i) === over.id);
      if (oldIndex < 0 || newIndex < 0) return;
      form.setValue('imagesData', arrayMove(prev, oldIndex, newIndex), {
        shouldValidate: true,
        shouldDirty: true,
      });
    },
    [form],
  );

  const handleRemove = useCallback(
    (file: any) => {
      const prev = form.getValues('imagesData') || [];
      form.setValue(
        'imagesData',
        prev.filter((i: any) => imgKey(i) !== imgKey(file)),
        { shouldValidate: true, shouldDirty: true },
      );
    },
    [form],
  );

  const handleSetColor = useCallback(
    (file: any, color: string) => {
      const prev = form.getValues('imagesData') || [];
      form.setValue(
        'imagesData',
        prev.map((i: any) => (imgKey(i) === imgKey(file) ? { ...i, color } : i)),
        { shouldDirty: true },
      );
    },
    [form],
  );

  // eslint-disable-next-line react/no-unstable-nested-components
  function SortableImageTile({ file }: { file: any }) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
      id: imgKey(file),
    });
    const style = { transform: CSS.Transform.toString(transform), transition };
    const src = file?.thumbUrl || file?.previewUrl || file?.url;

    return (
      <div ref={setNodeRef} style={style} className="flex w-[102px] shrink-0 flex-col gap-1">
        <div
          className={cn(
            'group relative h-[102px] w-[102px] overflow-hidden rounded-lg border border-surface-border bg-surface-muted',
            isDragging && 'z-10 opacity-80 ring-2 ring-primary-400',
          )}
        >
          <img
            src={src}
            alt={file?.name || file?.fileName || 'image'}
            className="h-full w-full cursor-move object-cover"
            draggable={false}
            {...attributes}
            {...listeners}
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
            <button
              type="button"
              aria-label="Preview image"
              className="pointer-events-auto rounded p-1 text-white/90 hover:text-white"
              onClick={() => handlePreview(file)}
            >
              <Eye size={16} />
            </button>
            <button
              type="button"
              aria-label="Remove image"
              className="pointer-events-auto rounded p-1 text-white/90 hover:text-white"
              onClick={() => handleRemove(file)}
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
        {/* Gán màu cho ảnh (rỗng = dùng chung mọi màu) */}
        {colorOptions.length > 0 && (
          <Select
            size="small"
            className="w-[102px]"
            placeholder="Color"
            value={file?.color || ''}
            onChange={(v: any) => handleSetColor(file, v)}
            options={[{ label: 'All colors', value: '' }, ...colorOptions]}
          />
        )}
      </div>
    );
  }

  const handleFinishUploadImages = useCallback(
    (response: AxiosResponse[]) => {
      const prevImagesData = form.getValues('imagesData');
      const newImagesData = response
        .map((item) => item.data.data)
        .map((item: any) => ({
          ...item,
          _id: item._id,
          name: item.fileName,
          status: 'done',
          url: item.thumbUrl,
        }));

      form.setValue('imagesData', prevImagesData ? [...prevImagesData, ...newImagesData] : newImagesData);
    },
    [form],
  );

  // Ảnh từ "Dựng ảnh chuẩn" (đã lên R2): ảnh khung thương hiệu có thể đưa lên đầu làm ảnh chính
  const handleStudioAdd = useCallback(
    (uploaded: ResImage[], asMain: boolean) => {
      const prev = form.getValues('imagesData') || [];
      const added = uploaded.map((item) => ({ ...item, name: item.fileName, status: 'done', url: item.thumbUrl }));
      const next = asMain ? [added[0], ...prev, ...added.slice(1)] : [...prev, ...added];
      form.setValue('imagesData', next, { shouldValidate: true, shouldDirty: true });
    },
    [form],
  );

  const handlePreview = useCallback(async (file: any) => {
    setPreviewImage(file.previewUrl);
    setPreviewOpen(true);
    setPreviewTitle(file.fileName);
  }, []);

  return (
    <div className="bg-white rounded-md p-7" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
      <p className="text-[20px] font-semibold mb-5">Basic Information</p>
      <FormField
        control={form.control}
        name="imagesData"
        render={() => (
          <FormItem className="mb-0">
            <div className="flex items-center justify-between gap-2">
              <FormLabel className="font-semibold">Images</FormLabel>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => setStudioOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-100 dark:bg-primary-500/15 dark:text-primary-200"
                >
                  <Sparkles size={14} /> Dựng ảnh chuẩn
                </button>
              )}
            </div>
            <FormControl>
              <DragAndDropFile uploadType="ProductImage" onFinish={handleFinishUploadImages} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {dataImages && dataImages.length ? (
        <>
          <p className="mt-3 text-xs text-ink-tertiary">Kéo thả để sắp xếp — ảnh đầu tiên là ảnh chính.</p>
          <DndContext sensors={[sensor]} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={dataImages.map((i: any) => imgKey(i))} strategy={rectSortingStrategy}>
              <div className="mt-2 flex flex-wrap gap-2">
                {dataImages.map((file: any) => (
                  <SortableImageTile key={imgKey(file)} file={file} />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </>
      ) : null}
      <FormField
        control={form.control}
        name="title"
        render={({ field }) => (
          <FormItem className="mt-5">
            <FormLabel className="font-semibold">Product name</FormLabel>
            <FormControl>
              <Input placeholder="Enter product name" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="categoryId"
        render={({ field }) => (
          <FormItem className="mt-5">
            <FormLabel className="font-semibold">Category</FormLabel>
            <FormControl>
              <Select
                showSearch
                filterOption={(input, option): boolean =>
                  option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
                }
                placeholder="Select category"
                loading={loading}
                allowClear
                options={categoryOptions}
                value={field.value}
                onChange={field.onChange}
                className="w-full"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="sku"
        render={({ field }) => (
          <FormItem className="mt-5">
            <FormLabel className="font-semibold">SKU</FormLabel>
            <FormControl>
              <Input placeholder="Enter SKU" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="code"
        render={({ field }) => (
          <FormItem className="mt-5">
            <FormLabel className="font-semibold">Code</FormLabel>
            <FormControl>
              <Input placeholder="Enter barcode" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="isBestseller"
        render={({ field }) => (
          <FormItem className="mt-5 flex items-center justify-between gap-4 rounded-[12px] border border-surface-border px-4 py-3">
            <div>
              <FormLabel className="inline-flex items-center gap-1.5 font-semibold">
                <Flame size={16} weight="fill" className="text-[#FF6B00]" /> Bestseller
              </FormLabel>
              <p className="mt-0.5 text-[12px] text-ink-tertiary">
                Shows the bestseller badge on the product card and lists it under the Bestseller filter in Catalog
              </p>
            </div>
            <FormControl>
              <Switch checked={!!field.value} onCheckedChange={field.onChange} />
            </FormControl>
          </FormItem>
        )}
      />
      {isSuperAdmin && studioOpen && (
        <StudioImageModal
          open={studioOpen}
          onClose={() => setStudioOpen(false)}
          images={dataImages || []}
          title={form.getValues('title')}
          description={form.getValues('description')}
          productionTime={[form.getValues('productionTimeStart'), form.getValues('productionTimeEnd')]}
          onAdd={handleStudioAdd}
        />
      )}
      <Modal open={previewOpen} title={previewTitle} footer={null} onCancel={() => setPreviewOpen(false)}>
        <img alt={previewTitle} style={{ width: '100%' }} src={previewImage} />
      </Modal>
    </div>
  );
}

export default memo(BasicInformation);

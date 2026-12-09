import { toast } from 'sonner';
/* eslint-disable consistent-return */
import { InputNumber } from '@/components/compat';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import ReactQuill from 'react-quill';
import { ImageType } from 'shared';
import type { AxiosError } from 'axios';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { RepositoryRemote } from '../../../services';
import type { ProductFormValues } from '.';

const isImageUrl = (url: string): boolean => {
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.tiff', '.svg'];
  const domainAccess = ['i.ibb'];
  const lastDotIndex = url.lastIndexOf('.');

  if (lastDotIndex === -1) return false;

  if (!domainAccess.some((domain) => url.includes(domain))) return false;

  const extension = url.slice(lastDotIndex).toLowerCase();

  return imageExtensions.includes(extension);
};

const uploadToCloudinary = async (file: File): Promise<string | undefined> => {
  const formData: any = new FormData();
  formData.append('type', ImageType.ProductDescImage);
  formData.append('file', file);
  try {
    const res = await RepositoryRemote.upload.uploadImage('', formData);

    return res.data.data.previewUrl;
  } catch (error) {
    console.error('Error uploading image:', error);
    toast.error(`Error uploading image: ${(error as AxiosError<{ message?: string }>).response?.data?.message}`);
  }
};

const QUILL_FORMATS = [
  'header',
  'font',
  'size',
  'bold',
  'italic',
  'underline',
  'strike',
  'blockquote',
  'list',
  'bullet',
  'indent',
  'link',
  'image',
  'video',
  'code-block',
];

// Editor HTML cho các field tuỳ chọn (sizeGuide / printGuide / importantNotes / saleMaterials / warehouseInfo) — mỗi editor có ref +
// image handler riêng (upload ProductDescImage như editor Description)
function RichTextField({
  name,
  label,
}: {
  name: 'sizeGuide' | 'printGuide' | 'importantNotes' | 'saleMaterials' | 'warehouseInfo';
  label: string;
}) {
  const form = useFormContext<ProductFormValues>();
  const quillRef = useRef<ReactQuill>(null);

  const imageHandler = useCallback(() => {
    const input = document.createElement('input');
    input.setAttribute('type', 'file');
    input.setAttribute('accept', 'image/*');
    input.click();

    input.onchange = async () => {
      if (input !== null && input.files !== null) {
        const file = input.files[0];
        const url = await uploadToCloudinary(file);
        const quill = quillRef.current?.getEditor();

        if (quill && url) {
          const range = quill.getSelection();
          if (range) {
            quill.insertEmbed(range.index, 'image', url);
          }
        }
      }
    };
  }, []);

  const modules = useMemo(
    () => ({
      toolbar: {
        container: [
          [{ header: '1' }, { header: '2' }],
          ['bold', 'italic', 'underline', 'strike'],
          [{ list: 'ordered' }, { list: 'bullet' }],
          ['link', 'image'],
          ['clean'],
        ],
        handlers: { image: imageHandler },
      },
      clipboard: { matchVisual: false },
    }),
    [imageHandler],
  );

  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="mt-5">
          <FormLabel className="font-semibold">{label}</FormLabel>
          <FormControl>
            <ReactQuill
              ref={quillRef}
              className="text-normal"
              theme="snow"
              placeholder="Start writing..."
              modules={modules}
              formats={QUILL_FORMATS}
              value={(field.value as string) || ''}
              onChange={field.onChange}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function ProductDetail() {
  const form = useFormContext<ProductFormValues>();
  const [valueDescription, setValueDescription] = useState('');
  const reactQuillRef = useRef<ReactQuill>(null);

  const imageHandler = useCallback(() => {
    const input = document.createElement('input');
    input.setAttribute('type', 'file');
    input.setAttribute('accept', 'image/*');
    input.click();

    input.onchange = async () => {
      if (input !== null && input.files !== null) {
        const file = input.files[0];
        const url = await uploadToCloudinary(file);
        const quill = reactQuillRef.current?.getEditor();

        if (quill) {
          const range = quill.getSelection();
          if (range) {
            quill.insertEmbed(range.index, 'image', url);
          }
        }
      }
    };
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const run = () => {
      const quill = reactQuillRef.current?.getEditor();
      if (!quill) return;
      const images = document.querySelectorAll('.ql-editor img');
      const links = document.querySelectorAll('.ql-editor a');

      links.forEach((link) => {
        const url = link.getAttribute('href');
        if (url && isImageUrl(url)) {
          const image = document.createElement('img');
          image.src = url;
          link.parentNode?.replaceChild(image, link);
        }
      });

      images.forEach((image) => {
        const el = image as HTMLImageElement;
        el.style.cursor = 'zoom-in';
        el.onclick = () => {
          window.open(el.src, '_blank', 'noopener');
        };
      });
    };
    timer = setTimeout(run, 200);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [valueDescription]);

  const quillModules = useMemo(
    () => ({
      toolbar: {
        container: [
          [{ header: '1' }, { header: '2' }, { font: [] }],
          [{ size: [] }],
          ['bold', 'italic', 'underline', 'strike', 'blockquote'],
          [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }],
          ['link', 'image', 'video'],
          ['code-block'],
          ['clean'],
        ],
        handlers: { image: imageHandler },
      },
      clipboard: { matchVisual: false },
    }),
    [imageHandler],
  );

  const quillFormats = useMemo(
    () => [
      'header',
      'font',
      'size',
      'bold',
      'italic',
      'underline',
      'strike',
      'blockquote',
      'list',
      'bullet',
      'indent',
      'link',
      'image',
      'video',
      'code-block',
    ],
    [],
  );

  return (
    <div className="glass-strong rounded-2xl p-6 md:p-7">
      <p className="text-[18px] font-semibold mb-5 text-stone-800 dark:text-stone-100">Basic Detail</p>
      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem className="flex-1">
            <FormLabel className="font-semibold">Description</FormLabel>
            <FormControl>
              <ReactQuill
                ref={reactQuillRef}
                className="text-normal"
                theme="snow"
                placeholder="Start writing..."
                modules={quillModules}
                formats={quillFormats}
                value={field.value || ''}
                onChange={(value) => {
                  field.onChange(value);
                  setValueDescription(value);
                }}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      {/* 3 field HTML tuỳ chọn — hiển thị thành tab riêng ở trang product detail (ProductDescription) */}
      <RichTextField name="sizeGuide" label="Size Guide (optional)" />
      <RichTextField name="printGuide" label="Print Guide (optional)" />
      <RichTextField name="importantNotes" label="Important Notes (optional)" />
      <RichTextField name="saleMaterials" label="Material for Sale (optional)" />
      <RichTextField name="warehouseInfo" label="Shipping Warehouse (optional)" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 mt-5">
        <FormField
          control={form.control}
          name="productionTimeStart"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="font-semibold">Production start time</FormLabel>
              <FormControl>
                <InputNumber
                  placeholder="Enter product start time"
                  max={1000}
                  min={1}
                  className="w-full"
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="productionTimeEnd"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="font-semibold">Production end time</FormLabel>
              <FormControl>
                <InputNumber
                  placeholder="Enter product end time"
                  max={1000}
                  min={1}
                  className="w-full"
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="shippingTimeStart"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="font-semibold">Shipping start time</FormLabel>
              <FormControl>
                <InputNumber
                  placeholder="Enter shipping start time"
                  max={1000}
                  min={1}
                  className="w-full"
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="shippingTimeEnd"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="font-semibold">Shipping end time</FormLabel>
              <FormControl>
                <InputNumber
                  placeholder="Enter shipping end time"
                  max={1000}
                  min={1}
                  className="w-full"
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="shippingFee"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="font-semibold">Shipping fee</FormLabel>
              <FormControl>
                <InputNumber
                  placeholder="Enter shipping fee"
                  max={1000}
                  min={1}
                  className="w-full"
                  addonAfter="$"
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="extraItemFee"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="font-semibold">Extra item fee</FormLabel>
              <FormControl>
                <InputNumber
                  placeholder="Enter extra item fee"
                  max={1000}
                  min={0.5}
                  className="w-full"
                  addonAfter="$"
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </div>
  );
}

export default memo(ProductDetail);

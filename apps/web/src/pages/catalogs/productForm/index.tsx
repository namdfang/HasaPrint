import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Modal, Spin } from '@/components/compat';
import { ClipboardCopy, ClipboardPaste } from '@/components/icons';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Form } from '@/components/ui/form';
import {
  type CreateProductDto,
  type Product,
  type ProductProvider,
  type Category,
  type ImportImageRecordResult,
  type ProductVariant,
  type Provider,
  type ResImage,
  type UpdateProductDto,
} from 'shared';
import { v4 as uuidv4 } from 'uuid';
import BreadCrumb from '../../../components/common/BreadCrumb';
import { PATHS } from '../../../constants/paths';
import type { BreadCrumbItem } from '../../../types';
import { getPathByIndex, handleAxiosError } from '../../../utils';
import BasicInformation from './BasicInformation';
import ProductDetail from './ProductDetail';
import Providers from './Providers';
import VariationOptions from './VariationOptions';
import { RepositoryRemote } from '../../../services';
import { copyProductToClipboard, parseProductClipboard } from '../../../utils/productClipboard';

export type VariantSettingType = {
  variantName: { id: string; value: string };
  options: { id: string; value: string }[];
  isDone: boolean;
};

const checkEmptyVariants = (variants: VariantSettingType[]) => {
  if (variants.length === 0) return true;

  if (variants.length === 1) {
    const item = variants[0];
    if (item.variantName.value === '' || item.options.every((option) => option.value === '')) {
      return true;
    }
  }

  return false;
};

const checkEmptyDataTable = (dataTable: ProductVariant[]) => {
  if (dataTable.length === 0) return true;

  const isExistEmpty = dataTable.some((item) => {
    if (item.price >= 0) return false;

    return true;
  });

  return isExistEmpty;
};

const requiredNumber = (message: string) =>
  z
    .number({ required_error: message, invalid_type_error: message })
    .nullable()
    .refine((value) => value !== null, message);

const variantSettingSchema = z.object({
  variantName: z.object({
    id: z.string(),
    value: z.string().min(1, 'Please enter variant name'),
  }),
  options: z.array(
    z.object({
      id: z.string(),
      value: z.string().min(1, 'Please enter option'),
    }),
  ),
  isDone: z.boolean(),
});

const productFormSchema = z.object({
  imagesData: z.array(z.any(), { required_error: 'Please upload images' }).min(1, 'Please upload images'),
  title: z.string({ required_error: 'Please enter product name' }).min(1, 'Please enter product name'),
  categoryId: z.string({ required_error: 'Please select category' }).min(1, 'Please select category'),
  sku: z.any().optional(),
  code: z.any().optional(),
  description: z.string({ required_error: 'Please enter description' }).min(1, 'Please enter description'),
  price: z.any().optional(),
  quantity: z.any().optional(),
  weight: z.any().optional(),
  productionTimeStart: requiredNumber('Please enter product start time'),
  productionTimeEnd: requiredNumber('Please enter product end time'),
  shippingTimeStart: requiredNumber('Please enter shipping start time'),
  shippingTimeEnd: requiredNumber('Please enter shipping end time'),
  shippingFee: requiredNumber('Please enter shipping fee'),
  extraItemFee: requiredNumber('Please enter extra item fee'),
  variantsSetting: z.array(variantSettingSchema).superRefine((variants, ctx) => {
    variants.forEach((variant, index) => {
      if (
        variant.variantName.value &&
        variants.some(
          (other, otherIndex) => otherIndex !== index && other.variantName.value === variant.variantName.value,
        )
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'This variant name is already used',
          path: [index, 'variantName', 'value'],
        });
      }
      variant.options.forEach((option, optionIndex) => {
        if (
          option.value &&
          variant.options.some((other, otherIndex) => otherIndex !== optionIndex && other.value === option.value)
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'This option is already used for this variant',
            path: [index, 'options', optionIndex, 'value'],
          });
        }
      });
    });
  }),
  providers: z.array(z.any()).superRefine((providerItems, ctx) => {
    providerItems.forEach((provider, index) => {
      if (checkEmptyVariants(provider?.variantsSetting || []) || checkEmptyDataTable(provider?.dataTable || [])) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Please complete all fields!',
          path: [index],
        });
      }
    });
  }),
  seller: z.any().optional(),
  sellerId: z.any().optional(),
  // Field HTML tuỳ chọn (editor ở ProductDetail) — có thể điền sẵn từ tool Hapix/Nexus Clone, Catalog Studio
  sizeGuide: z.any().optional(),
  printGuide: z.any().optional(),
  importantNotes: z.any().optional(),
  saleMaterials: z.any().optional(),
  warehouseInfo: z.any().optional(),
  productType: z.any().optional(),
  typeCode: z.any().optional(),
  modifiers: z.any().optional(),
  isBestseller: z.boolean().optional(),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;

export default function ProductForm() {
  const productId = getPathByIndex(4);
  const navigate = useNavigate();
  const location = useLocation();
  const dataTableRef = useRef(null);
  const originalData = useRef<Product>(null);

  const defaultValues = useMemo(
    () => ({
      imagesData: [],
      title: '',
      sku: '',
      code: '',
      description: '',
      sizeGuide: '',
      printGuide: '',
      importantNotes: '',
      saleMaterials: '',
      warehouseInfo: '',
      // Variant chỉ gồm 2 trục cố định: Color × Size
      variantsSetting: [
        {
          variantName: { id: `VA_${uuidv4().substring(0, 8)}`, value: 'Color' },
          options: [{ id: `OP_${uuidv4().substring(0, 8)}`, value: '' }],
          isDone: false,
        },
        {
          variantName: { id: `VA_${uuidv4().substring(0, 8)}`, value: 'Size' },
          options: [{ id: `OP_${uuidv4().substring(0, 8)}`, value: '' }],
          isDone: false,
        },
      ],
      productType: '',
      typeCode: '',
      modifiers: { printSide: [], printType: [], shippingMethod: [] },
      providers: [],
      isBestseller: false,
    }),
    [],
  );

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues,
  });

  const [loading, setLoading] = useState(false);
  const [providers, setProviders] = useState<Provider[]>([]);
  const handleGetProviders = async () => {
    try {
      const resp = await RepositoryRemote.providers.getProviders('?limit=50');
      setProviders(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    handleGetProviders();
  }, []);

  const transformData = (data: ProductVariant[], optionsName: string[]) => {
    const uniqueOptions: { [key: string]: string[] } = {};

    data.forEach((item) => {
      optionsName.forEach((option, index) => {
        if (!uniqueOptions[option]) uniqueOptions[option] = [];

        if (!uniqueOptions[option].includes(item.options[index])) {
          uniqueOptions[option].push(item.options[index]);
        }
      });
    });

    const result = Object.entries(uniqueOptions).map(([key, value]) => ({
      variantName: {
        id: `VA_${uuidv4().substring(0, 8)}`,
        value: key,
      },
      options: (value as string[]).map((val) => ({
        id: `OP_${uuidv4().substring(0, 8)}`,
        value: val,
      })),
      isDone: true,
    }));

    return result;
  };

  const transformDataProviders = (providers: Provider[], optionNames: string[]) => {
    return providers.map((provider) => {
      return {
        _id: provider.providerId,
        name: provider.name,
        status: provider.status,
        providerId: provider.providerId,
        dataTable: provider.variants,
        variantsSetting: transformData(provider.variants, optionNames),
        type: provider.type,
      };
    });
  };

  const handleGetProductDetail = async () => {
    if (productId) {
      setLoading(true);
      try {
        const resp = await RepositoryRemote.catalog.productDetail(productId);
        const response = resp.data.data;
        const {
          title,
          images,
          sku,
          code,
          description,
          categoryId,
          price,
          productionTimeStart,
          productionTimeEnd,
          shippingTimeStart,
          shippingTimeEnd,
          shippingFee,
          weight,
          extraItemFee,
          optionNames,
          providers,
          seller,
          productType,
          typeCode,
          modifiers,
          sizeGuide,
          printGuide,
          importantNotes,
          saleMaterials,
          warehouseInfo,
          isBestseller,
        } = response;
        originalData.current = response;
        form.reset({
          ...form.getValues(),
          imagesData: images,
          title,
          sku,
          code,
          description,
          sizeGuide,
          printGuide,
          importantNotes,
          saleMaterials,
          warehouseInfo,
          categoryId,
          price,
          productionTimeStart,
          productionTimeEnd,
          shippingTimeStart,
          shippingTimeEnd,
          shippingFee,
          weight,
          extraItemFee,
          productType: productType || '',
          typeCode: typeCode || '',
          modifiers: modifiers || { printSide: [], printType: [], shippingMethod: [] },
          isBestseller: !!isBestseller,
          variantsSetting: transformData(providers[0].variants, optionNames),
          providers: transformDataProviders(providers, optionNames),
          seller: {
            _id: seller?._id || '',
            name: seller?.fullName || '',
            email: seller?.email || '',
          },
        });
        dataTableRef.current = providers[0].variants;
      } catch (error) {
        handleAxiosError(error);
      }
      setLoading(false);
    }
  };

  useEffect(() => {
    handleGetProductDetail();
  }, []);

  // Create mode với data điền sẵn từ tool Hapix/Nexus Clone, Catalog Studio (navigate state.prefill) — shape giống reset ở edit mode
  useEffect(() => {
    const prefill = (location.state as { prefill?: Record<string, unknown> } | null)?.prefill;
    if (!productId && prefill) {
      form.reset({ ...defaultValues, ...prefill });
    }
  }, []);

  // Copy sản phẩm (edit mode) → clipboard JSON; Paste ở trang Create của môi trường khác (vd local → VPS)
  const [copying, setCopying] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const handleCopyProduct = async () => {
    if (!productId) return;
    setCopying(true);
    try {
      const payload = await copyProductToClipboard(productId);
      toast.success(`Đã copy sản phẩm (${payload.images.length} ảnh) — mở Create Product ở môi trường khác rồi bấm Paste`);
    } catch (error) {
      handleAxiosError(error);
    }
    setCopying(false);
  };

  const applyPaste = async (text: string): Promise<boolean> => {
    const payload = parseProductClipboard(text);
    if (!payload) {
      toast.error('Không thấy dữ liệu sản phẩm đã copy — bấm "Copy sản phẩm" ở trang Edit trước');
      return false;
    }

    setLoading(true);
    try {
      const { product } = payload;
      const [categoryResp, imageResp] = await Promise.all([
        RepositoryRemote.catalog.getAllCategories(),
        payload.images.length
          ? RepositoryRemote.upload.importImageRecords(payload.images.map(({ color: _color, ...record }) => record))
          : null,
      ]);

      const results: ImportImageRecordResult[] = imageResp?.data?.data ?? [];
      const imagesData = results
        .map((result, index) => (result.image ? { ...result.image, color: payload.images[index].color } : null))
        .filter(Boolean);
      const failedImages = results.filter((result) => result.error);

      const categories: Category[] = categoryResp?.data?.data ?? [];
      const sourceCategory = product.category as { _id?: string; name?: string } | undefined;
      const category =
        categories.find((item) => item._id === sourceCategory?._id) ??
        categories.find((item) => item.name.trim().toLowerCase() === sourceCategory?.name?.trim().toLowerCase());

      const sourceProviders = (product.providers ?? []) as { providerId: string; name?: string; status?: string; variants: ProductVariant[] }[];
      const matchedProviders = sourceProviders
        .map((source) => {
          const found =
            providers.find((item) => item._id === source.providerId) ??
            providers.find((item) => item.name.trim().toLowerCase() === source.name?.trim().toLowerCase());
          return found
            ? { ...source, providerId: found._id, name: found.name, type: (found as { type?: string }).type, status: source.status ?? found.status }
            : null;
        })
        .filter(Boolean) as unknown as Provider[];

      if (!matchedProviders.length) {
        toast.error(`Không tìm thấy provider "${sourceProviders.map((item) => item.name).join(', ')}" ở môi trường này`);
        return false;
      }

      const optionNames: string[] = product.optionNames ?? [];
      form.reset({
        ...defaultValues,
        imagesData,
        title: product.title ?? '',
        description: product.description ?? '',
        sizeGuide: product.sizeGuide ?? '',
        printGuide: product.printGuide ?? '',
        importantNotes: product.importantNotes ?? '',
        saleMaterials: product.saleMaterials ?? '',
        warehouseInfo: product.warehouseInfo ?? '',
        categoryId: category?._id ?? '',
        productionTimeStart: product.productionTimeStart,
        productionTimeEnd: product.productionTimeEnd,
        shippingTimeStart: product.shippingTimeStart,
        shippingTimeEnd: product.shippingTimeEnd,
        shippingFee: product.shippingFee,
        extraItemFee: product.extraItemFee ?? 0,
        productType: product.productType || '',
        modifiers: product.modifiers || defaultValues.modifiers,
        variantsSetting: transformData((matchedProviders[0] as unknown as { variants: ProductVariant[] }).variants, optionNames),
        providers: transformDataProviders(matchedProviders, optionNames),
      });

      const reused = results.filter((result) => result.mode === 'reused' || result.mode === 'linked').length;
      const uploaded = results.filter((result) => result.mode === 'uploaded').length;
      toast.success(`Đã paste "${product.title}" — ảnh: ${reused} dùng file sẵn có, ${uploaded} upload lại`);
      if (failedImages.length) toast.warning(`${failedImages.length} ảnh lỗi: ${failedImages[0].error}`);
      if (!category) toast.warning(`Chưa có category "${sourceCategory?.name ?? ''}" ở môi trường này — chọn tay`);
      if (matchedProviders.length < sourceProviders.length) toast.warning('Một số provider không có ở môi trường này nên bị bỏ');
      return true;
    } catch (error) {
      handleAxiosError(error);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handlePasteProduct = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (parseProductClipboard(text)) {
        await applyPaste(text);
        return;
      }
    } catch {
      // trình duyệt chặn đọc clipboard → dán tay
    }
    setPasteText('');
    setPasteOpen(true);
  };

  const breadCrumbItems: BreadCrumbItem[] = [
    {
      path: PATHS.PRODUCT_MANAGER,
      title: 'All products',
    },
    {
      path: productId ? PATHS.PRODUCT_EDIT : PATHS.PRODUCT_CREATE,
      title: productId ? 'Edit product' : 'Create product',
    },
  ];

  const onSubmitForm = useCallback((values: any) => {
    const checkIsUpdate = (newDataVariant: ProductVariant) => {
      if (!productId) return false;

      const originalProvider = originalData?.current?.providers.find(
        (provider: ProductProvider) => provider.providerId === newDataVariant.providerId,
      );
      if (!originalProvider) return false;

      const originalVariant = originalProvider.variants.find(
        (variant: ProductVariant) => variant._id === newDataVariant.id,
      );
      if (!originalVariant) return false;
      if (
        originalVariant.price !== newDataVariant.price ||
        originalVariant.providerSku !== newDataVariant.providerSku ||
        originalVariant.options.some((option: string[], index: number) => option !== newDataVariant.options[index]) ||
        originalVariant.stockQuantity !== newDataVariant.stockQuantity ||
        originalVariant.providerPrice !== newDataVariant.providerPrice ||
        originalVariant.shippingFee !== newDataVariant.shippingFee ||
        originalVariant.extraItemFee !== newDataVariant.extraItemFee ||
        originalVariant.weight !== newDataVariant?.weight
      ) {
        return true;
      }

      return false;
    };

    const handleEditProduct = async (productId: string, submitData: UpdateProductDto) => {
      setLoading(true);
      try {
        await RepositoryRemote.catalog.editProduct(productId, submitData);
        navigate(PATHS.PRODUCT_MANAGER);
        toast.success(productId ? 'Edit product successfully' : 'Create product successfully');
      } catch (error) {
        handleAxiosError(error);
      }
      setLoading(false);
    };

    const handleCreateProduct = async (submitData: CreateProductDto) => {
      setLoading(true);
      try {
        await RepositoryRemote.catalog.createProduct(submitData);
        navigate(PATHS.PRODUCT_MANAGER);
        toast.success('Create product successfully');
      } catch (error) {
        handleAxiosError(error);
      }
      setLoading(false);
    };

    const transferDataProviders = (providers: Provider[]) => {
      return providers.map((provider) => ({
        providerId: provider._id,
        optionNames: provider.variantsSetting.map((item: VariantSettingType) => item.variantName.value),
        variants: provider.dataTable.map((item: ProductVariant) => {
          const data = {
            price: Number(item.price),
            providerPrice: Number(item.providerPrice),
            shippingFee: Number(item.shippingFee),
            weight: Number(item?.weight || 0),
            quantity: Number(item.quantity),
            stockQuantity: Number(item.stockQuantity),
            extraItemFee: Number(item.extraItemFee),
            // Factory SKU → backend lưu vào providerSku (ẩn) + tự sinh SKU public
            providerSku: item.providerSku ? String(item.providerSku) : undefined,
            id: item._id || undefined,
            options: item.options,
            providerId: provider._id,
          };
          if (productId) {
            return { ...data, isUpdated: !!checkIsUpdate(data) };
          }

          return data;
        }),
      }));
    };

    const submitData = {
      title: values.title,
      sku: values.sku || undefined,
      code: values.code || undefined,
      description: values.description,
      sizeGuide: values.sizeGuide || undefined,
      printGuide: values.printGuide || undefined,
      importantNotes: values.importantNotes || undefined,
      saleMaterials: values.saleMaterials || undefined,
      warehouseInfo: values.warehouseInfo || undefined,
      categoryId: values.categoryId,
      price: values.price || '',
      quantity: values.quantity || '',
      imageIds: values.imagesData.map((image: ResImage) => image._id),
      // Gắn màu cho từng ảnh → backend lưu vào image.color (lọc mockup theo màu ở trang chi tiết)
      imageColors: values.imagesData.map((image: ResImage & { color?: string }) => ({
        imageId: image._id,
        color: image.color || '',
      })),
      productionTimeStart: Number(values.productionTimeStart),
      productionTimeEnd: Number(values.productionTimeEnd),
      shippingTimeStart: Number(values.shippingTimeStart),
      shippingTimeEnd: Number(values.shippingTimeEnd),
      shippingFee: Number(values.shippingFee),
      weight: Number(values?.weight || 0),
      extraItemFee: Number(values.extraItemFee),
      country: 'Vietnam',
      providers: transferDataProviders(form.getValues('providers')),
      sellerId: form.getValues('sellerId'),
      productType: values.productType || undefined,
      modifiers: form.getValues('modifiers') || undefined,
      isBestseller: !!values.isBestseller,
      optionNames: form
        .getValues('providers')[0]
        .variantsSetting.map((item: VariantSettingType) => item.variantName.value),
    };

    console.log('submitData: ', submitData);

    if (productId) {
      handleEditProduct(productId, submitData);
    } else {
      handleCreateProduct(submitData);
    }
  }, [form, productId, navigate]);

  return (
    <div className="min-h-[calc(100vh-100px)] w-full bg-transparent p-5 px-10">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="mx-auto">
        <div className="flex items-center justify-between gap-3 my-4">
          <p className="font-semibold text-[28px]">{productId ? 'Edit product' : 'Create product'}</p>
          {productId ? (
            <Button icon={<ClipboardCopy size={16} />} loading={copying} onClick={handleCopyProduct}>
              Copy sản phẩm
            </Button>
          ) : (
            <Button icon={<ClipboardPaste size={16} />} onClick={handlePasteProduct}>
              Paste sản phẩm
            </Button>
          )}
        </div>
        <Modal
          open={pasteOpen}
          title="Paste sản phẩm"
          okText="Paste"
          onCancel={() => setPasteOpen(false)}
          onOk={async () => {
            if (await applyPaste(pasteText)) setPasteOpen(false);
          }}
        >
          <p className="mb-2 text-sm text-ink-secondary">
            Trình duyệt không cho đọc clipboard tự động — nhấn Ctrl+V vào ô dưới (dữ liệu từ nút "Copy sản phẩm").
          </p>
          <Textarea rows={6} value={pasteText} onChange={(e) => setPasteText(e.target.value)} autoFocus />
        </Modal>

        <Spin spinning={loading}>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmitForm)} className="flex flex-col gap-5 mb-10">
              <BasicInformation form={form} />
              <ProductDetail />
              <VariationOptions form={form} />
              {form.watch('variantsSetting') ? <Providers form={form} providerList={providers} /> : null}

              {/* <SalesInformation form={form} dataTableRef={dataTableRef} /> */}
              <div
                className="h-[60px] bg-white fixed bottom-0 flex justify-end items-center gap-3 px-5 w-full left-0 right-0"
                style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}
              >
                <Button type="primary" ghost onClick={() => navigate(PATHS.PRODUCT_MANAGER)}>
                  Cancel
                </Button>
                <Button type="primary" htmlType="submit">
                  {productId ? 'Save' : 'Create'}
                </Button>
              </div>
            </form>
          </Form>
        </Spin>
      </div>
    </div>
  );
}

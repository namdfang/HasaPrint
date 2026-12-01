import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Spin } from '@/components/compat';
import { toast } from 'sonner';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { FileType, ProductionLine, type LineItem, type Product } from 'shared';
import BreadCrumb from '../../../../components/common/BreadCrumb';
import { PATHS } from '../../../../constants/paths';
import type { BreadCrumbItem } from '../../../../types';
import { Form } from '@/components/ui/form';
import PlatformInfo from './PlatformInfo';
import ProductsInfo from './ProductsInfo';
import { RepositoryRemote } from '../../../../services';
import { handleAxiosError } from '../../../../utils';

const labelOrderSchema = z.object({
  externalId: z.string().min(1, 'Please enter external ID'),
  externalLink: z.any().refine((file) => !!file, 'Please upload shipping labels'),
  productionLine: z.string().min(1, 'Please upload shipping labels'),
  validateProduct: z.any().optional(),
});

export type LabelOrderValues = z.infer<typeof labelOrderSchema>;

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.ALL_ORDER,
    title: 'All orders',
  },
  {
    path: PATHS.CREATE_LABEL_ORDER,
    title: 'Order label',
  },
];
const addProductRow = {
  id: `${new Date().getTime()}`,
  isDefault: true,
};
export default function CreateLabelOrder() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState<Product[]>([addProductRow]);
  const [labelFileId, setLabelFileId] = useState('');
  const [loadingUploadLabel, setLoadingUploadLabel] = useState(false);

  const form = useForm<LabelOrderValues>({
    resolver: zodResolver(labelOrderSchema),
    defaultValues: {
      externalId: '',
      externalLink: undefined,
      productionLine: ProductionLine.Standard,
    },
  });

  const filterLineItems = (lineItems: LineItem[]) => {
    let resultLineItems = lineItems.filter((item: Product) => !item.isDefault);
    resultLineItems = resultLineItems.map((product: Product) => {
      return {
        productId: product._id,
      };
    });

    return resultLineItems;
  };

  const handleUploadLabelPdf = async (file: Blob | null) => {
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', FileType.LabelFile);
    const onSuccess = () => {
      toast.success('Upload label successfully');
    };
    const onFail = (error: string) => {
      toast.error(error);
    };

    try {
      setLoadingUploadLabel(true);
      const { data } = await RepositoryRemote.upload.uploadFile(formData);

      setLabelFileId(data.data._id);

      onSuccess();
    } catch (error) {
      onFail('Upload label failed');
    }
    setLoadingUploadLabel(false);
  };

  const handleCreateLabelOrder = async (value: LabelOrderValues) => {
    form.clearErrors('validateProduct');
    const realProducts = products.filter((item) => !item.isDefault);
    if (!realProducts.length) {
      form.setError('validateProduct', { message: 'Please add at least one product' });

      return;
    }
    if (realProducts.some((item: any) => !item.front?._id && !item.back?._id)) {
      form.setError('validateProduct', { message: 'Please select at least one design' });

      return;
    }
    if (!labelFileId) {
      toast.error('Please upload label file first');

      return;
    }
    const data = {
      externalId: value.externalId,
      lineItems: filterLineItems(products),
      type: 'Manual',
      labelFileId,
      productionLine: value.productionLine,
    };

    setLoading(true);
    try {
      await RepositoryRemote.order.createOrder(data);
      toast.success('Create order successfully');
      navigate(PATHS.ALL_ORDER);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const onChangeProduct = ({ id, key, value }: { id: string; key: string; value: Product }) => {
    console.log(value);

    let newProducts = [...products];
    if (key === 'add') {
      const variants = new Set();
      for (const provider of value.providers) {
        for (const variant of provider.variants) {
          variants.add(variant);
        }
      }
      newProducts.splice(newProducts.length - 1, 0, {
        ...value,
        id: `${new Date().getTime()}`,
        variants: [...variants],
      });
    } else if (key === 'update')
      newProducts = products.map((item) => {
        if (item.id === id) return { ...item, ...value };

        return item;
      });
    else {
      newProducts = products.map((item) => {
        if (item.id === id) return { ...item, [key]: value };

        return item;
      });
    }
    setProducts(newProducts);
  };

  const onDeleteProduct = (id: string) => {
    const newProducts = products.filter((item) => item.id !== id);
    setProducts(newProducts);
  };

  return (
    <div className="min-h-[calc(100vh-100px)] w-full bg-transparent p-5 px-10">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <p className="font-semibold text-[28px] my-4">Create platform&apos;s label order</p>
      <Spin spinning={loading}>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleCreateLabelOrder)}>
            <PlatformInfo uploadFile={handleUploadLabelPdf} loadingLabel={loadingUploadLabel} />

            <ProductsInfo products={products} onChangeProduct={onChangeProduct} onDeleteProduct={onDeleteProduct} />

            <div
              className="h-[60px] bg-white fixed bottom-0 flex justify-end items-center gap-5 px-14 w-full left-0 right-0"
              style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}
            >
              <Button type="primary" ghost onClick={() => navigate(PATHS.ALL_ORDER)}>
                Cancel
              </Button>
              <Button type="primary" htmlType="submit">
                Create
              </Button>
            </div>
          </form>
        </Form>
      </Spin>
    </div>
  );
}

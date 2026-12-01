import React, { useEffect, useState } from 'react';
import { Spin, Input, Select } from '@/components/compat';

import {
  convertDataColorSelect,
  extractOptions,
  handleAxiosError,
  handleGetVariantProvider,
  handleOptionVariantNames,
} from '../../utils';
import { RepositoryRemote } from '../../services';
// import SelectProductModal from './selectProductModal';
// import { Product } from 'shared';

interface ProductSystemProps {
  dataOrder: any;
  orderProductMatch: any;
  setOrderProductMatch: (data: any) => void;
  dataTable: any;
  setDataTable: any;
  setPrices: (data: any) => void;
}

const ProductSystem: React.FC<ProductSystemProps> = ({
  dataOrder,
  orderProductMatch,
  setOrderProductMatch,
  dataTable,
  setDataTable,
  setPrices,
}) => {
  const [product, setProduct] = useState<any>({});
  const [variants, setVariants] = useState<any>([]);
  const [dataSelectVariants, setDataSelectVariants] = useState<any>([]);
  const [loading, setLoading] = useState(false);

  const fetchProductDetail = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.catalog.productDetail(dataOrder?.productId);
      const providers = resp?.data?.data.providers;
      const newVariants = new Set();
      for (const provider of providers) {
        for (const variant of provider.variants) {
          newVariants.add(variant);
        }
      }

      setVariants([...newVariants]);
      setProduct({
        ...resp.data.data,
        providerId: dataOrder?.provider?._id,
        ...dataOrder?.variantLabel
          .split('/')
          .reduce((acc: any, value: string, index: number) => ({ ...acc, [`option${index + 1}`]: value.trim() }), {}),
      });
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (Object.keys(product).length > 0 && product._id === dataOrder?.productId) return;
    fetchProductDetail();
  }, [dataOrder]);

  useEffect(() => {
    const { optionNames, providerId } = product ?? {};
    setDataSelectVariants(
      handleOptionVariantNames(
        optionNames || [],
        variants.filter((variant: any) => variant.providerId === providerId) || [],
      ),
    );
  }, [variants, product]);

  useEffect(() => {
    if (Object.keys(product).length > 0) {
      const options = Object.values(extractOptions(product));
      const variantLabel = options.join(' / ');
      // const newDataTable = [...dataTable.filter((i: any) => i.lineItemId !== dataOrder.lineItemId)];
      const newDataTable = dataTable.map((item: any) => {
        if (item.lineItemId === dataOrder.lineItemId) {
          return {
            ...dataOrder,
            variantLabel,
            providerId: product.providerId,
          };
        }

        return item;
      });

      setDataTable(newDataTable);
    }
  }, [product]);

  const handleChangeOrderProductMatch = async (quantity?: number) => {
    const orderMatch = orderProductMatch.find((order: any) => order.orderId === dataOrder.orderId);
    const options = Object.values(extractOptions(product));
    const variant = handleGetVariantProvider(variants || [], options, product.providerId);

    let resolvedPrice = variant?.price;

    if (variant?._id) {
      try {
        const resp = await RepositoryRemote.pricing.resolvePrices({
          variantIds: [variant._id],
          userId: dataOrder?.userId,
        });
        resolvedPrice = resp?.data?.data?.[0]?.price ?? resolvedPrice;
      } catch (error) {
        handleAxiosError(error);
      }
    }

    setPrices((prev: any) => [
      ...prev.filter((price: any) => price.id !== dataOrder.lineItemId),
      { id: dataOrder.lineItemId, price: resolvedPrice },
    ]);

    setOrderProductMatch([
      ...orderProductMatch.filter((order: any) => order.orderId !== dataOrder.orderId),
      {
        orderId: dataOrder.orderId,
        lineItems: [
          ...(orderMatch ? orderMatch.lineItems.filter((item: any) => item.lineItemId !== dataOrder?.lineItemId) : []),
          {
            mockupIds: dataOrder?.mockupIds || [],
            lineItemId: dataOrder?.lineItemId,
            frontArtworkId: dataOrder?.frontArtworkId,
            backArtworkId: dataOrder?.backArtworkId,
            variantId: variant?._id,
            quantity: quantity || dataOrder?.quantity,
          },
        ],
      },
    ]);
  };

  useEffect(() => {
    if (Object.keys(product).length > 0 && variants.length > 0) {
      handleChangeOrderProductMatch();
    }
  }, [product, variants]);

  const handleChangeQuantity = (e: any) => {
    const quantity = Number(e.target.value);
    handleChangeOrderProductMatch(quantity);
  };

  return (
    <Spin spinning={loading}>
      <div className="max-w-[270px] mx-auto flex flex-col gap-4">
        <p className="text-[#475467]">{product?.providers?.length} Providers</p>
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          defaultValue={product?.providerId}
          onChange={(value) => setProduct({ ...product, providerId: value })}
          className="w-full"
          value={product?.providerId}
          options={product?.providers?.map((provider: any) => ({
            value: provider.providerId,
            label: provider.name,
          }))}
        />
        {product.providerId && dataSelectVariants && dataSelectVariants.length
          ? dataSelectVariants.map((item: any, index: any) => {
              return (
                <div className="flex gap-1 flex-col" key={index}>
                  <p className="text-[#475467]">
                    {item.values.length} {item.name}
                  </p>
                  <Select
                    showSearch
                    filterOption={(input, option): boolean =>
                      option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
                    }
                    defaultValue={product[item.key]}
                    onChange={(value) => setProduct({ ...product, [item.key]: value })}
                    className="flex-1"
                    value={product[item.key]}
                    options={
                      item.name.toLocaleLowerCase() === 'color'
                        ? convertDataColorSelect(item.values)
                        : item.values.map((value: any) => ({ value, label: value }))
                    }
                  />
                </div>
              );
            })
          : null}
        <Input
          type="number"
          addonBefore="Quantity"
          defaultValue={dataOrder.quantity}
          min={1}
          max={100}
          onChange={(e) => handleChangeQuantity(e)}
        />
      </div>
    </Spin>
  );
};

export default ProductSystem;

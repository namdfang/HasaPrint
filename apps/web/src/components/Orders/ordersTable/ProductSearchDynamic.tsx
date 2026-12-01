/* eslint-disable react/no-unstable-nested-components */
import React from 'react';
import { Select } from '@/components/compat';
import { ImagePeek } from '@/components/ui/ImagePeek';
import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useDebounce } from '@/hooks/useDebounce';
import { handleAxiosError } from '@/utils';
import { RepositoryRemote } from '@/services';

interface ProductSearchDynamicPros {
  idOrderDetail: string;
}


const ProductSearchDynamic = ({ idOrderDetail }: ProductSearchDynamicPros) => {
  const [product, setProduct] = useState<any>([]);
  const [productSearch, setProductSearch] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  let productOptions: any = [];

  const fetchProducts = async (query: string) => {
    try {
      const resp = await RepositoryRemote.product.getAllProducts(query);
      setProduct(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleSearch = (value: string) => {
    setProductSearch(value);
  };

  useEffect(() => {
    fetchProducts(`?page=1&limit=10&isHidden=false${productSearch ? `&search=${productSearch}` : ''}`);
  }, []);

  const debounceProductSearch = useDebounce(productSearch, 500);
  useEffect(() => {
    if (!idOrderDetail) {
      fetchProducts(`?page=1&limit=10&isHidden=false${productSearch ? `&search=${productSearch}` : ''}`);
    }
  }, [debounceProductSearch]);

  if (product) {
    const options = product.map((item: any) => {
      return {
        label: item.title,
        value: item._id,
        previewUrl: item.images?.[0]?.previewUrl,
      };
    });
    productOptions = [...options];
  }

  const updateSearchParams = (key: string, value: string) => {
    if (!value || value === '') {
      searchParams.delete(key);
      setSearchParams({ ...Object.fromEntries(searchParams) });
    } else {
      setSearchParams({ ...Object.fromEntries(searchParams), [key]: value });
    }
  };

  const handleChangeProductId = (productId: string) => {
    updateSearchParams('productId', productId);
  };

  return (
    <Select
      allowClear
      showSearch
      autoClearSearchValue
      filterOption={false}
      placeholder="Product"
      onSearch={handleSearch}
      onChange={handleChangeProductId}
      className="w-[300px] rounded-full"
      options={productOptions}
      optionRender={(item) => {
        return (
          <div className="flex items-center">
            <div className="flex flex-col">
              <p className="font-semibold">
                {item.value && (
                  <ImagePeek
                    src={productOptions.find((e) => e.value === item.value)?.previewUrl || ''}
                    size={30}
                  />
                )}
                <span className="ml-2">{item.label}</span>
              </p>
            </div>
          </div>
        );
      }}
    />
  );
};

export default ProductSearchDynamic;

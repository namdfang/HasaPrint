/* eslint-disable react/no-unstable-nested-components */
import React from 'react';
import { Select } from '@/components/compat';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDebounce } from '@/hooks/useDebounce';
import { handleAxiosError } from '@/utils';
import { RepositoryRemote } from '@/services';

interface StoreSearchDynamicPros {
  idOrderDetail: string;
}

const StoreSearchDynamic = ({ idOrderDetail }: StoreSearchDynamicPros) => {
  const [stores, setStores] = useState<any>([]);
  const [storeSearch, setStoreSearch] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  let storeOptions = [];
  const storeId = searchParams.get('storeId') || '';

  const fetchStores = async (query: string) => {
    try {
      const resp = await RepositoryRemote.stores.getAllStores(query);
      setStores(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleSearch = (value: string) => {
    setStoreSearch(value);
  };

  useEffect(() => {
    fetchStores(`?page=1&limit=10${storeSearch ? `&search=${storeSearch}` : ''}`);
  }, []);

  const debounceStoreSearch = useDebounce(storeSearch, 500);
  useEffect(() => {
    if (!idOrderDetail) {
      fetchStores(`?page=1&limit=10${storeSearch ? `&search=${storeSearch}` : ''}`);
    }
  }, [debounceStoreSearch]);

  if (stores) {
    storeOptions = stores.map((item: any) => {
      return {
        label: item.name,
        value: item.code,
      };
    });
  }

  const updateSearchParams = (key: string, value: string) => {
    if (!value || value === '') {
      searchParams.delete(key);
      setSearchParams({ ...Object.fromEntries(searchParams) });
    } else {
      setSearchParams({ ...Object.fromEntries(searchParams), [key]: value });
    }
  };

  const handleChangeStoreId = (storeId: string) => {
    updateSearchParams('storeId', storeId);
  };

  return (
    <Select
      allowClear
      showSearch
      autoClearSearchValue
      filterOption={false}
      placeholder="Store"
      onSearch={handleSearch}
      onChange={handleChangeStoreId}
      className="w-[250px]"
      options={storeOptions}
      defaultValue={storeId || null}
      optionRender={(item) => {
        return (
          <div className="flex items-center">
            <div className="flex flex-col">
              <p className="font-semibold">{item.label}</p>
            </div>
          </div>
        );
      }}
    />
  );
};

export default StoreSearchDynamic;

import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DatePicker, Input, Select } from '@/components/compat';
import type { SearchProps } from '@/components/compat';
import dayjs from 'dayjs';
import type { Category, Provider } from 'shared';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';
import { buildCategoryOptions } from '@/utils/category';

interface ProductManagerFilterFormProps {
  total: number;
  page: string;
  searchKey: (data: any) => void;
  className?: string;
}

const ProductManagerFilterForm = ({ total, page, searchKey, className }: ProductManagerFilterFormProps) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const search = searchParams.get('search') || '';
  const categoryId = searchParams.get('categoryId') || '';
  const isHidden = searchParams.get('isHidden') || '';
  const providerId = searchParams.get('providerId') || '';
  const [filterData, setFilterData] = useState<any>({});
  const [categories, setCategories] = useState<Category[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);

  const handleGetAllCategories = async () => {
    try {
      const resp = await RepositoryRemote.catalog.getAllCategories();
      setCategories(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };
  const handleGetAllProviders = async () => {
    try {
      const resp = await RepositoryRemote.providers.getProviders('?page=1&limit=100');
      setProviders(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };
  const fetchData = async () => {
    handleGetAllCategories();
    handleGetAllProviders();
  };

  useEffect(() => {
    fetchData();
  }, []);

  const rangePresets: any = [
    { label: 'Today', value: [dayjs().add(0, 'd'), dayjs()] },
    { label: 'Yesterday', value: [dayjs().add(-1, 'd'), dayjs().add(-1, 'd')] },
    { label: '7 days', value: [dayjs().add(-7, 'd'), dayjs()] },
    { label: '14 days', value: [dayjs().add(-14, 'd'), dayjs()] },
    { label: '30 days', value: [dayjs().add(-30, 'd'), dayjs()] },
  ];

  const onSearch: SearchProps['onSearch'] = (value) => {
    if (!value) {
      searchParams.delete('search');
      setSearchParams({
        ...Object.fromEntries(searchParams),
      });
      setFilterData((prev: any) => {
        const newFilterData = { ...prev };
        delete newFilterData.search;

        return newFilterData;
      });
    } else {
      setSearchParams({
        ...Object.fromEntries(searchParams),
        search: value || '',
      });
      setFilterData((prev: any) => ({ ...prev, search: value }));
    }
  };

  const onRangeChange = (_: any, dateStrings: string[]) => {
    if (!dateStrings[0] && !dateStrings[1]) {
      searchParams.delete('from');
      searchParams.delete('to');
      setSearchParams({
        ...Object.fromEntries(searchParams),
      });
      setFilterData((prev: any) => {
        const newFilterData = { ...prev };
        delete newFilterData.from;
        delete newFilterData.to;

        return newFilterData;
      });
    } else {
      setSearchParams({
        ...Object.fromEntries(searchParams),
        from: dateStrings[0] || '',
        to: dateStrings[1] || '',
      });
      setFilterData((prev: any) => ({ ...prev, from: dateStrings[0], to: dateStrings[1] }));
    }
  };

  const handleChange = (type: string, value: string) => {
    if (value === '') {
      searchParams.delete(type);
      setSearchParams({
        ...Object.fromEntries(searchParams),
      });
      setFilterData((prev: any) => {
        const newFilterData = { ...prev };
        delete newFilterData[type];

        return newFilterData;
      });
    } else {
      setSearchParams({
        ...Object.fromEntries(searchParams),
        [type]: value,
      });
      setFilterData((prev: any) => ({ ...prev, [type]: value }));
    }
  };

  useEffect(() => {
    searchKey(filterData);
  }, [filterData]);

  return (
    <div className={`flex gap-3 items-center mt-6${className ? ` ${className}` : ''}`}>
      <Input.Search defaultValue={search} placeholder="Search" onSearch={onSearch} className="w-[300px]" />
      <Select
        showSearch
        filterOption={(input, option): boolean =>
          option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
        }
        placeholder="Provider"
        onChange={(value) => handleChange('providerId', value)}
        className="w-[400px]"
        options={[
          { label: 'Providers', value: '' },
          ...providers.map((item: any) => ({ label: item.name, value: item._id })),
        ]}
        defaultValue={providerId}
      />
      <Select
        showSearch
        filterOption={(input, option): boolean =>
          option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
        }
        placeholder="Categories"
        onChange={(value) => handleChange('categoryId', value)}
        className="w-[400px]"
        options={[
          { label: 'All Categories', value: '' },
          ...buildCategoryOptions(categories || []).map(({ label, value }) => ({ label, value })),
        ]}
        defaultValue={categoryId}
      />
      <Select
        showSearch
        filterOption={(input, option): boolean =>
          option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
        }
        placeholder="Hidden"
        onChange={(value) => handleChange('isHidden', value)}
        className="w-[400px]"
        options={[
          { label: 'All', value: '' },
          { label: 'Hidden', value: 'true' },
          { label: 'Visible', value: 'false' },
        ]}
        defaultValue={isHidden}
      />
      <DatePicker.RangePicker
        popupClassName="text-[12px]"
        presets={[...rangePresets]}
        format="YYYY-MM-DD"
        onChange={onRangeChange}
        value={[from ? dayjs(from) : undefined, to ? dayjs(to) : undefined] as any}
      />
      <p>
        Total:{' '}
        <span className="font-semibold text-primary">
          {total} {page}
        </span>
      </p>
    </div>
  );
};

export default ProductManagerFilterForm;

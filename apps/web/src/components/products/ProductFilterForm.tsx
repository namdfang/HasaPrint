import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Input, Select } from '@/components/compat';
import type { SearchProps } from '@/components/compat';
import { RoleType } from 'shared';
import { handleAxiosError } from '../../utils';
import { RepositoryRemote } from '../../services';
import { useAuthStore } from '../../store/authStore';

interface FilterFormProps {
  total: number;
  page: string;
  searchKey: (data: any) => void;
  className?: string;
}

const FilterForm = ({ total, page, searchKey, className }: FilterFormProps) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filterData, setFilterData] = useState<any>({});
  const [providers, setProviders] = useState([]);
  const { profile } = useAuthStore();

  const search = searchParams.get('search') || '';
  const isHidden = searchParams.get('isHidden') || 'false';
  const providerId = searchParams.get('providerId') || '';

  const fetchGetAllProviders = async () => {
    const query = '?page=1&limit=100';
    try {
      const resp = await RepositoryRemote.providers.getProviders(query);
      setProviders(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    fetchGetAllProviders();
  }, []);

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

  useEffect(() => {
    searchKey(filterData);
  }, [filterData]);

  return (
    <div className={`flex gap-3 items-center mt-6${className ? ` ${className}` : ''}`}>
      <Input.Search defaultValue={search} placeholder="Search" onSearch={onSearch} className="w-[300px]" />
      {profile && [RoleType.Admin, RoleType.SuperAdmin, RoleType.ProductManager].includes(profile?.role.name) && (
        <Select
          showSearch
          filterOption={(input, option): boolean =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          placeholder="Hidden"
          onChange={(value) => handleChange('isHidden', value)}
          className="w-[200px]"
          options={[
            { label: 'All', value: 'all' },
            { label: 'Hidden', value: 'true' },
            { label: 'Visible', value: 'false' },
          ]}
          defaultValue={isHidden}
        />
      )}
      <Select
        showSearch
        filterOption={(input, option): boolean =>
          option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
        }
        placeholder="Hidden"
        onChange={(value) => handleChange('providerId', value)}
        className="w-[200px]"
        options={[
          { label: 'All', value: '' },
          ...providers.map((provider: any) => ({ label: provider.name, value: provider._id })),
        ]}
        defaultValue={providerId}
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

export default FilterForm;

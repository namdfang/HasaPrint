import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DatePicker, Input, Select } from '@/components/compat';
import dayjs from 'dayjs';
import type { User } from 'shared';
import { RoleType } from 'shared';
import { useAuthStore } from '../../store/authStore';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

interface ArtworkFilterFormProps {
  total: number;
  page: string;
  searchKey: (data: any) => void;
  className?: string;
}

const ArtworkFilterForm = ({ total, page, searchKey, className }: ArtworkFilterFormProps) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { profile } = useAuthStore();
  const [users, setUsers] = useState<User[]>([]);
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const search = searchParams.get('search') || '';
  const email = searchParams.get('email') || '';

  const [filterData, setFilterData] = useState<any>({});

  const rangePresets: any = [
    { label: 'Today', value: [dayjs().add(0, 'd'), dayjs()] },
    { label: 'Yesterday', value: [dayjs().add(-1, 'd'), dayjs().add(-1, 'd')] },
    { label: '7 days', value: [dayjs().add(-7, 'd'), dayjs()] },
    { label: '14 days', value: [dayjs().add(-14, 'd'), dayjs()] },
    { label: '30 days', value: [dayjs().add(-30, 'd'), dayjs()] },
  ];

  const onSearch = (key: string, value: string) => {
    if (!value) {
      searchParams.delete(key);
      setSearchParams({
        ...Object.fromEntries(searchParams),
      });
      setFilterData((prev: any) => {
        const newFilterData = { ...prev };
        delete newFilterData[key];

        return newFilterData;
      });
    } else {
      setSearchParams({
        ...Object.fromEntries(searchParams),
        [key]: value || '',
      });
      setFilterData((prev: any) => ({ ...prev, [key]: value }));
    }
  };

  const handleSearch = (value: string) => {
    onSearch('search', value);
  };

  const handleChangeEmail = (value: string) => {
    onSearch('email', value);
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

  useEffect(() => {
    searchKey(filterData);
  }, [filterData]);

  const handleGetUsers = async (query: string) => {
    try {
      const resp = await RepositoryRemote.users.getUsers(query);
      setUsers(resp.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    handleGetUsers('');
  }, []);

  return (
    <div className={`flex gap-3 items-center mt-6${className ? ` ${className}` : ''}`}>
      <Input.Search defaultValue={search} placeholder="Search" onSearch={handleSearch} className="w-[300px]" />
      {profile?.role?.name === RoleType.SellerManager && (
        <Select
          showSearch
          options={[
            {
              label: 'User',
              value: '',
            },
            ...users.map((item) => ({
              label: `${item.fullName} (${item.email})`,
              value: item.email,
            })),
          ]}
          filterOption={(input, option) => (option ? option?.label.toLowerCase().includes(input.toLowerCase()) : true)}
          placeholder="User"
          defaultValue={email}
          onChange={handleChangeEmail}
          className="w-[400px]"
        />
      )}

      {(profile?.role?.name === RoleType.Admin || profile?.role?.name === RoleType.SuperAdmin) && (
        <Input.Search defaultValue={email} placeholder="Email" onSearch={handleChangeEmail} className="w-[300px]" />
      )}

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

export default ArtworkFilterForm;

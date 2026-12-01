import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DatePicker, Input } from '@/components/compat';
import dayjs from 'dayjs';
import { useDebounce } from '../../hooks/useDebounce';

interface ActionFilterFormProps {
  total: number;
  page: string;
  searchKey: (data: any) => void;
  className?: string;
}

const ActionFilterForm = ({ total, page, searchKey, className }: ActionFilterFormProps) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const email = searchParams.get('email') || '';
  const sessionId = searchParams.get('sessionId') || '';
  const ip = searchParams.get('ip') || '';

  const [filterData, setFilterData] = useState<any>({
    from,
    to,
    email,
    sessionId,
    ip,
  });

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

  const handleSearchEmail = (value: string) => {
    onSearch('email', value);
  };

  const handleSearchSessionId = (value: string) => {
    onSearch('sessionId', value);
  };

  const handleSearchIp = (value: string) => {
    onSearch('ip', value);
  };

  useEffect(() => {
    searchKey(filterData);
  }, [filterData]);

  return (
    <div className={`flex gap-3 items-center mt-6${className ? ` ${className}` : ''}`}>
      <Input.Search
        defaultValue={email}
        placeholder="Search by email"
        onSearch={handleSearchEmail}
        onChange={(e) => onSearch('email', e.target.value)}
        className="w-[200px]"
      />
      <Input.Search
        defaultValue={sessionId}
        placeholder="Search by sessionId"
        onSearch={handleSearchSessionId}
        onChange={(e) => onSearch('sessionId', e.target.value)}
        className="w-[200px]"
      />
      <Input.Search
        defaultValue={ip}
        placeholder="Search by ip"
        onSearch={handleSearchIp}
        onChange={(e) => onSearch('ip', e.target.value)}
        className="w-[200px]"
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

export default ActionFilterForm;

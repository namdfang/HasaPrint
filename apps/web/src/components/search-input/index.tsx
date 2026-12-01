import { Space } from '@/components/compat';
import { Search } from '@/components/compat';
import React, { useEffect } from 'react';
import { useDebounce } from '../../hooks/useDebounce';

type SearchInputProps = {
  keyword: string;
  onChange: (value: string) => void;
  onSearch: (value: string) => void;
};
export default function SearchInput({ keyword, onChange, onSearch }: SearchInputProps) {
  const keywordSearch = useDebounce(keyword, 500);

  useEffect(() => {
    onSearch(keyword);
  }, [keywordSearch]);

  return (
    <div>
      <Space direction="vertical" style={{ width: 300 }} size="large">
        <Search placeholder="Tìm kiếm..." onChange={(e) => onChange((e.target as HTMLInputElement).value)} />
      </Space>
    </div>
  );
}

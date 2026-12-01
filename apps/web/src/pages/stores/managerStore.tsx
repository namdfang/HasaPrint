import React, { useEffect, useState } from 'react';
import { Button, Input } from '@/components/compat';
import type { TablePaginationConfig } from '@/components/compat';
import { Link } from '@/components/icons';
import { useSearchParams } from 'react-router-dom';
import { PAGE_SIZE_DEFAULT, toQueryString } from 'shared';
import { Search } from '@/components/icons';
import type { BreadCrumbItem } from '@/types';
import BreadCrumb from '../../components/common/BreadCrumb';
import { PATHS } from '../../constants/paths';
import ConnectStoreModal from '../../components/stores/ConnectStoreModal';
import StoresTable from '../../components/stores/StoresTable';
import { getTablePagination, handleAxiosError } from '../../utils';
import { useDebounce } from '../../hooks/useDebounce';
import { RepositoryRemote } from '../../services';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.STORE_MANAGER,
    title: 'Store Manager',
  },
];

export default function Stores() {
  const [storeList, setStoreList] = useState<any>([]);
  const [storeTotal, setStoreTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const pageNumber = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;
  const search = searchParams.get('search') || '';

  const debounceSearchValue = useDebounce(search, 500);

  const fetchStores = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.stores.getAllStores(getQuery());
      setStoreList(resp?.data.data);
      setStoreTotal(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const getQuery = () => {
    const params = {
      page: pageNumber.toString(),
      limit: pageSize.toString(),
      search,
    };
    const query = toQueryString({ ...params });

    return query;
  };

  useEffect(() => {
    fetchStores();
  }, [pageNumber, pageSize, debounceSearchValue]);

  const handleReloadData = () => fetchStores();

  const [isOpenConnectStoreModal, setIsOpenConnectStoreModal] = useState(false);

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  return (
    <div className="p-5 px-10">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="flex justify-between items-end mt-4">
        <div>
          <h3 className="text-[25px]">Store Manager</h3>
        </div>
        <div className="flex gap-2">
          <Button type="primary" onClick={() => setIsOpenConnectStoreModal(true)}>
            <div className="flex items-center gap-1">
              <Link size={18} href="##" />
              Connect
            </div>
          </Button>
        </div>
      </div>

      <div className="flex gap-3 items-center mt-6">
        <Input
          defaultValue={search || ''}
          value={search}
          onChange={(e) => {
            setSearchParams({ ...searchParams, search: e.target.value });
          }}
          placeholder="Name"
          className="w-fit"
          prefix={<Search size={16} />}
        />
      </div>

      <div className="mt-5">
        <StoresTable
          data={storeList}
          loading={loading}
          reloadData={handleReloadData}
          pagination={getTablePagination(pageNumber, pageSize, storeTotal)}
          onChangeTable={handleTableChange}
        />
      </div>
      {isOpenConnectStoreModal && (
        <ConnectStoreModal
          isOpen={[isOpenConnectStoreModal, setIsOpenConnectStoreModal]}
          onClose={() => setIsOpenConnectStoreModal(false)}
          reloadData={handleReloadData}
        />
      )}
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Button, Input } from '@/components/compat';
import { toast } from 'sonner';
import type { TablePaginationConfig } from '@/components/compat';
import { Plus } from '@/components/icons';

import { PAGE_SIZE_DEFAULT, toQueryString, type Provider } from 'shared';
import { useSearchParams } from 'react-router-dom';
import { Search } from '@/components/icons';
import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';

import BreadCrumb from '../../components/common/BreadCrumb';
import SectionTitle from '../../components/common/SectionTitle';
import ProvidersTable from '../../components/providers/ProvidersTable';
import ProviderFormModal from '../../components/providers/ProviderFormModal';
import { getTablePagination, handleAxiosError } from '../../utils';
import { useDebounce } from '../../hooks/useDebounce';
import { RepositoryRemote } from '../../services';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.PROVIDER_MANAGER,
    title: 'Provider Manager',
  },
];

const Providers = () => {
  const [providerList, setProviderList] = useState<any>([]);
  const [openCreateModal, setOpenCreateModal] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [providerTotal, setProviderTotal] = useState<number>(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const [active, setActive] = useState<boolean>(false);

  const pageNumber = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;
  const search = searchParams.get('search') || '';

  const debounceSearch = useDebounce(search, 500);

  const fetchProviders = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.providers.getProviders(getQuery());
      setProviderList(resp?.data.data);
      setProviderTotal(resp?.data.total);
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

  const handleReloadData = () => fetchProviders();

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  const onFinish = async (values: Provider) => {
    console.log('Success:', values);
    const dataSubmit = {
      ...values,
      status: active ? '1' : '0',
      otherPermissionIds: [],
    };
    try {
      await RepositoryRemote.providers.createProvider(dataSubmit);
      setOpenCreateModal(false);
      toast.success('Create provider success !');
      handleReloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    fetchProviders();
  }, [pageNumber, pageSize, debounceSearch]);

  return (
    <div className="">
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="Provider Manager" className="text-2xl" />
        <div className="flex flex-wrap gap-3">
          <Button type="primary" onClick={() => setOpenCreateModal(true)} className="flex items-center gap-2">
            <Plus size={17} /> Create provider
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
        <ProvidersTable
          data={providerList}
          loading={loading}
          reloadData={handleReloadData}
          pagination={getTablePagination(pageNumber, pageSize, providerTotal)}
          onChangeTable={handleTableChange}
        />
      </div>

      <ProviderFormModal
        modalTitle="Create new provider"
        isOpenModal={[openCreateModal, setOpenCreateModal]}
        onFinish={onFinish}
        activeRole={[active, setActive]}
      />
    </div>
  );
};

export default Providers;

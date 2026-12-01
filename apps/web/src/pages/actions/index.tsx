import React, { useEffect, useState } from 'react';
import type { TablePaginationConfig } from '@/components/compat';
import { Pagination } from '@/components/compat';

import type { Action } from 'shared';
import { PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS } from 'shared';
import { useSearchParams } from 'react-router-dom';
import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';

import BreadCrumb from '../../components/common/BreadCrumb';
import SectionTitle from '../../components/common/SectionTitle';
import ActionsTable from '../../components/actions/ActionTable';
import ActionFilterForm from '../../components/actions/ActionFilterForm';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.ACTIONS,
    title: 'Manager actions',
  },
];

const ActionManager = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [actions, setActions] = useState<Action[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);

  const [params, setParams] = useState<Record<string, string>>({});

  const currentPage = searchParams.get('page') || '1';
  const pageSize = searchParams.get('limit') || PAGE_SIZE_DEFAULT.toString();

  const fetchAPI = async (query: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.actions.getAllActions(query);
      setActions(resp?.data.data);
      setTotal(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const getQuery = () => {
    const query = Object.entries(params)
      .filter(([key, value]) => value.length > 0)
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value as string)}`)
      .join('&');

    return `?page=${currentPage}&limit=${pageSize}${query ? `&${query}` : ''}`;
  };

  const handleReloadData = () => fetchAPI(getQuery());

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  useEffect(() => {
    handleReloadData();
  }, [params, searchParams]);

  return (
    <div className="">
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="Action Manager" className="text-2xl" />
      </div>

      <ActionFilterForm total={total} page="actions" searchKey={setParams} />

      <div className="mt-5">
        <ActionsTable data={actions} loading={loading} reload={handleReloadData} />
      </div>

      <div className="mt-4 w-fit ml-auto">
        <Pagination
          defaultCurrent={parseInt(currentPage)}
          total={total}
          pageSize={parseInt(pageSize)}
          onChange={(page, pageSize) => handleTableChange({ current: page, pageSize })}
          showSizeChanger
          pageSizeOptions={PAGE_SIZE_OPTIONS}
        />
      </div>
    </div>
  );
};

export default ActionManager;

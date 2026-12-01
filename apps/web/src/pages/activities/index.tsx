import React, { useEffect, useState } from 'react';
import type { TableProps } from '@/components/compat';
import { useLocation, useSearchParams } from 'react-router-dom';
import { PAGE_SIZE_DEFAULT } from 'shared';
import type { BreadCrumbItem } from '@/types';
import BreadCrumb from '../../components/common/BreadCrumb';
import { PATHS } from '../../constants/paths';
import { getTablePagination, handleAxiosError } from '../../utils';
import ActivitiesTable from '../../components/activities/ActivitiesTable';
import ActivitiesFilterForm from '../../components/activities/ActivitiesFilterForm';
import { useDebounce } from '../../hooks/useDebounce';
import { useAuthStore } from '../../store/authStore';
import { RepositoryRemote } from '../../services';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.ACTIVITIES,
    title: 'Activities',
  },
];

interface DataType {
  key: React.Key;
  name: string;
  parent: string;
  updatedAt: string;
}

export default function Activities() {
  const location = useLocation();
  const [activities, setActivities] = useState<any>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchParams, setSearchParams] = useSearchParams();
  const { profile } = useAuthStore();

  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;
  const pageNumber = parseInt(searchParams.get('page') || '1');
  const action = searchParams.get('action');

  const debounceAction = useDebounce(action, 1000);

  useEffect(() => {
    if (!location.search) setSearchParams({ page: '1', limit: '20' });
  }, []);

  const fetchActivities = async (query: string) => {
    const queryRequest = query || '';
    setLoading(true);
    try {
      const resp = await RepositoryRemote.users.getUserActions(profile?._id, queryRequest);
      setActivities(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchActivities(searchQuery);
  }, [searchQuery, debounceAction]);

  useEffect(() => {
    handleSearch({});
  }, [pageNumber, pageSize]);

  useEffect(() => {
    handleSearch({ action: action || '' });
  }, [debounceAction]);

  const handleSearch = (data: any) => {
    const query = { page: pageNumber, limit: pageSize, action: action || '', ...data };
    const queryString = new URLSearchParams(query).toString();
    setSearchQuery(`?${queryString}`);
  };

  const onChangeTable: TableProps<DataType>['onChange'] = (pagination) => {
    if (pagination?.pageSize) {
      setSearchParams({ ...Object.fromEntries(searchParams), limit: String(pagination?.pageSize) });
    }
    if (pagination?.current) {
      setSearchParams({ ...Object.fromEntries(searchParams), page: String(pagination?.current) });
    }
  };

  return (
    <div className="p-5 px-10">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <h3 className="text-[25px] mt-4">Activities</h3>

      <ActivitiesFilterForm total={activities?.total} page="activities" searchKey={handleSearch} />

      <div className="mt-5">
        <ActivitiesTable
          data={activities?.data}
          loading={loading}
          pagination={getTablePagination(pageNumber, pageSize, activities?.total)}
          onChangeTable={onChangeTable}
        />
      </div>
    </div>
  );
}

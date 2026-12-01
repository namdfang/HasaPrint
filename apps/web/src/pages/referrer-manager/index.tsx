import React, { useEffect, useState } from 'react';
import { Input, type TablePaginationConfig } from '@/components/compat';

import { PAGE_SIZE_DEFAULT, RoleType, type User } from 'shared';
import { useSearchParams } from 'react-router-dom';
import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';

import BreadCrumb from '../../components/common/BreadCrumb';
import SectionTitle from '../../components/common/SectionTitle';
import FilterForm from '../../components/common/FilterForm';
import { getTablePagination, handleAxiosError } from '../../utils';
import { RepositoryRemote } from '../../services';
import ReferrerUsersTable from './ReferrerUsersTable';
import { useAuthStore } from '@/store/authStore';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.REFERRER,
    title: 'Referrer Manager',
  },
];

const ReferrerManager = () => {
  const { profile } = useAuthStore();
  const [usersList, setUsersList] = useState<User[]>([]);
  const [loading, setLoadingUser] = useState<boolean>(false);
  const [totalUsers, setTotalUsers] = useState(0);

  const [searchParams, setSearchParams] = useSearchParams();

  const pageNumber = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;
  const search = searchParams.get('search') || '';
  const refUserId = searchParams.get('refUserId') || '';
  const refUserEmail = searchParams.get('refUserEmail') || '';

  const fetchUsers = async () => {
    setLoadingUser(true);
    try {
      const resp = await RepositoryRemote.users.getReferrerUsers({
        page: pageNumber,
        limit: pageSize,
        search,
        refUserId,
        refUserEmail,
      });
      setUsersList(resp.data.data);
      setTotalUsers(resp.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoadingUser(false);
  };

  const handleReloadData = () => fetchUsers();

  useEffect(() => {
    handleReloadData();
  }, [pageSize, pageNumber, search, refUserEmail]);

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  const onRefSearch = (value: string) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      refUserEmail: value,
      page: '1',
    });
  };

  return (
    <div className="px-10 py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="Referrer Manager" className="text-2xl" />
      </div>

      <FilterForm total={totalUsers} page="users" searchKey={() => {}} />

      {(profile.role?.name === RoleType.Admin || profile.role?.name === RoleType.SuperAdmin) && (
        <Input.Search
          defaultValue={search}
          placeholder="Search by referrer's email"
          onSearch={onRefSearch}
          className="w-[300px] mt-2"
        />
      )}

      <div className="mt-5">
        <ReferrerUsersTable
          onChangeTable={handleTableChange}
          data={usersList}
          loading={loading}
          reloadData={handleReloadData}
          pagination={getTablePagination(pageNumber, pageSize, totalUsers)}
        />
      </div>
    </div>
  );
};

export default ReferrerManager;

import React, { useEffect, useState } from 'react';
import { Button, Pagination } from '@/components/compat';
import type { TablePaginationConfig } from '@/components/compat';
import { Plus } from '@/components/icons';

import { toQueryString, type User } from 'shared';
import { useLocation, useSearchParams } from 'react-router-dom';
import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';

import BreadCrumb from '../../components/common/BreadCrumb';
import SectionTitle from '../../components/common/SectionTitle';
import FilterForm from '../../components/common/FilterForm';
import EmployeeTable from '../../components/employee/EmployeeTable';
import EmployeeFormModal from '../../components/employee/EmployeeFormModal';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.USERS,
    title: 'User Manager',
  },
];

const ManagerEmployee = () => {
  const [usersList, setUsersList] = useState<any>({});
  const [openCreateModal, setOpenCreateModal] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const currentPage = searchParams.get('page') || '1';
  const pageSize = searchParams.get('limit') || '24';

  const fetchAPI = async (userQuery: string) => {
    const userQueryRequest = userQuery || '';

    setLoading(true);
    try {
      const resp = await RepositoryRemote.users.getUsers(userQueryRequest);
      setUsersList(resp.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  const handleReloadData = () => fetchAPI('');

  const onFinish = (values: User) => {
    console.log('Success:', values);
  };

  const getQuery = () => {
    const params = {
      ...Object.fromEntries(searchParams),
      page: currentPage,
      limit: pageSize,
    };

    return toQueryString({ ...params });
  };

  useEffect(() => {
    fetchAPI(getQuery());
  }, [location.search]);

  return (
    <div className="px-10 py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="User Manager" className="text-2xl" />
        <div className="flex flex-wrap gap-3">
          <Button type="primary" onClick={() => setOpenCreateModal(true)} className="flex items-center gap-2">
            <Plus size={17} /> Create user
          </Button>
        </div>
      </div>

      <FilterForm total={usersList?.total} page="users" searchKey={() => {}} />

      <div className="mt-5">
        <EmployeeTable data={usersList?.data} loading={loading} reloadData={handleReloadData} />
        <div className="text-right mt-[30px]">
          <Pagination
            current={parseInt(currentPage)}
            total={usersList?.total}
            pageSize={parseInt(pageSize)}
            onChange={(page, pageSize) => handleTableChange({ current: page, pageSize })}
            showSizeChanger
          />
        </div>
      </div>

      <EmployeeFormModal
        modalTitle="Create new user"
        isOpenModal={[openCreateModal, setOpenCreateModal]}
        onFinish={onFinish}
      />
    </div>
  );
};

export default ManagerEmployee;

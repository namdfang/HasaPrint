import React, { useEffect, useState } from 'react';
import { Button } from '@/components/compat';
import { toast } from 'sonner';
import type { TablePaginationConfig } from '@/components/compat';
import { Download, Plus } from '@/components/icons';

import { type CreateUser, PAGE_SIZE_DEFAULT, type User, toQueryString } from 'shared';
import { useSearchParams } from 'react-router-dom';
import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';

import BreadCrumb from '../../components/common/BreadCrumb';
import SectionTitle from '../../components/common/SectionTitle';
import FilterForm from '../../components/common/FilterForm';
import UsersTable from '../../components/users/UsersTable';
import UserFormModal from '../../components/users/UserFormModal';
import { useAuthStore } from '../../store/authStore';
import { getTablePagination, handleAxiosError } from '../../utils';
import { RepositoryRemote } from '../../services';
import { CONFIG } from '@/constants';
import { callBlobApi } from '@/apis';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.USERS,
    title: 'User Manager',
  },
];

const ManagerUser = () => {
  const [usersList, setUsersList] = useState<User[]>([]);
  const [openCreateModal, setOpenCreateModal] = useState(false);
  const [loading, setLoadingUser] = useState<boolean>(false);
  const { setLoading } = useAuthStore();
  const [totalUsers, setTotalUsers] = useState(0);
  const [active, setActive] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();

  const pageNumber = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;
  const search = searchParams.get('search') || '';
  const userId = searchParams.get('userId') || '';

  const fetchUsers = async (userQuery: string) => {
    const userQueryRequest = userQuery || '';
    setLoadingUser(true);
    try {
      const resp = await RepositoryRemote.users.getUsers(userQueryRequest);
      setUsersList(resp.data.data);
      setTotalUsers(resp.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoadingUser(false);
  };

  const getQuery = () => {
    const params = {
      page: pageNumber,
      limit: pageSize,
      search,
    };

    return toQueryString({ ...params });
  };

  const handleReloadData = () => fetchUsers(getQuery());

  const onFinish = async (values: CreateUser) => {
    setLoading(true);
    try {
      await RepositoryRemote.auth.createUser(values);
      toast.success('Create user success.');
      setOpenCreateModal(false);
      handleReloadData();
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!userId) {
      handleReloadData();
    }
  }, [pageSize, pageNumber, search]);

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  return (
    <div className="">
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between my-4 md:my-5 gap-3">
        <SectionTitle title="User Manager" className="text-xl md:text-2xl" />
        <div className="flex flex-wrap gap-2 sm:gap-3">
          <Button
            type="primary"
            onClick={() => setOpenCreateModal(true)}
            className="flex items-center gap-2 flex-1 sm:flex-none justify-center"
          >
            <Plus size={17} /> Create user
          </Button>
          <Button
            type="primary"
            onClick={() =>
              callBlobApi('users/export', `${CONFIG.API_URL}/${CONFIG.API_VERSION}/users/export`, 'users.xlsx')
            }
            className="flex items-center gap-2 flex-1 sm:flex-none justify-center"
          >
            <Download size={17} /> Export
          </Button>
        </div>
      </div>

      <FilterForm total={totalUsers} page="users" searchKey={() => { }} />

      <div className="mt-5">
        <UsersTable
          onChangeTable={handleTableChange}
          data={usersList}
          loading={loading}
          reloadData={handleReloadData}
          pagination={getTablePagination(pageNumber, pageSize, totalUsers)}
        />
      </div>

      <UserFormModal
        modalTitle="Create new user"
        isOpenModal={[openCreateModal, setOpenCreateModal]}
        onFinish={onFinish}
        activeUser={[active, setActive]}
      />
    </div>
  );
};

export default ManagerUser;

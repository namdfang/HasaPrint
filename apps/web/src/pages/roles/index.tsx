import React, { useEffect, useState } from 'react';
import { Button, Pagination } from '@/components/compat';
import { toast } from 'sonner';
import type { TablePaginationConfig } from '@/components/compat';
import { Plus } from '@/components/icons';

import { PAGE_SIZE_DEFAULT, type User } from 'shared';
import { useSearchParams } from 'react-router-dom';
import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';

import BreadCrumb from '../../components/common/BreadCrumb';
import SectionTitle from '../../components/common/SectionTitle';
import FilterForm from '../../components/common/FilterForm';
import RoleTable from '../../components/roles/RoleTable';
import RoleFormModal from '../../components/roles/RoleFormModal';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.ROLES,
    title: 'Manager Roles',
  },
];

const ManagerUser = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [rolesList, setRolesList] = useState<any>([]);
  const [rolesTotal, setRolesTotal] = useState<any>([]);
  const [openCreateModal, setOpenCreateModal] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [active, setActive] = useState(false);

  const currentPage = searchParams.get('page') || '1';
  const pageSize = searchParams.get('limit') || PAGE_SIZE_DEFAULT.toString();

  const search = searchParams.get('search') || '';

  const fetchRoles = async (roleQuery: string) => {
    try {
      const resp = await RepositoryRemote.roles.getRoles(roleQuery);
      setRolesList(resp?.data.data);
      setRolesTotal(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleReloadData = () =>
    fetchRoles(`?page=${currentPage}&limit=${pageSize}${search ? `&search=${search}` : ''}`);

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  const onFinish = async (values: User) => {
    const dataSubmit = {
      ...values,
      status: active ? '1' : '0',
      otherPermissionIds: [],
    };
    setLoading(true);
    try {
      await RepositoryRemote.roles.createRole(dataSubmit);
      toast.success('Create role success !');
      setOpenCreateModal(false);
      handleReloadData();
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRoles(`?page=${currentPage}&limit=${pageSize}${search ? `&search=${search}` : ''}`);
  }, [search, currentPage, pageSize]);

  return (
    <div className="">
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="Role Manager" className="text-2xl" />
        <div className="flex flex-wrap gap-3">
          <Button type="primary" onClick={() => setOpenCreateModal(true)} className="flex items-center gap-2">
            <Plus size={17} /> Create role
          </Button>
        </div>
      </div>

      <FilterForm total={rolesTotal} page="roles" searchKey={() => {}} />

      <div className="mt-5">
        <RoleTable data={rolesList} loading={loading} reloadData={handleReloadData} />
      </div>

      <div className="mt-4 w-fit ml-auto">
        <Pagination
          current={parseInt(currentPage)}
          total={rolesTotal}
          pageSize={parseInt(pageSize)}
          onChange={(page, pageSize) => handleTableChange({ current: page, pageSize })}
          showSizeChanger
        />
      </div>

      <RoleFormModal
        modalTitle="Create new role"
        isOpenModal={[openCreateModal, setOpenCreateModal]}
        onFinish={onFinish}
        activeRole={[active, setActive]}
      />
    </div>
  );
};

export default ManagerUser;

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
import CustomRoleTable from '../../components/custom-roles/CustomRoleTable';
import CustomRoleFormModal from '../../components/custom-roles/CustomRoleFormModal';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.CUSTOM_ROLES,
    title: 'Manager Custom Role',
  },
];

const ManagerUser = () => {
  const [customRoleList, setCustomRoleList] = useState<any>([]);
  const [customRoleTotal, setCustomRoleTotal] = useState<any>([]);
  const [openCreateModal, setOpenCreateModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [permissions, setPermissions] = useState([]);

  const search = searchParams.get('search') || '';
  const currentPage = searchParams.get('page') || '1';
  const pageSize = searchParams.get('limit') || PAGE_SIZE_DEFAULT.toString();

  const fetchCustomRole = async (roleQuery: string) => {
    try {
      const resp = await RepositoryRemote.customRoles.getCustomRoles(roleQuery);
      setCustomRoleList(resp?.data.data);
      setCustomRoleTotal(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleReloadData = () =>
    fetchCustomRole(`?page=${currentPage}&limit=${pageSize}${search ? `&search=${search}` : ''}`);

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  const parsePermission = (permissionIds: string[]) => {
    return permissionIds.filter((key) => !key.toString().includes('-'));
  };

  const onFinish = async (values: User) => {
    const dataSubmit = {
      ...values,
      status: active ? '1' : '0',
      otherPermissionIds: [],
      permissionIds: parsePermission(permissions),
    };
    console.log("dataSubmit:", dataSubmit);
    setLoading(true);
    try {
      await RepositoryRemote.customRoles.createCustomRole(dataSubmit);
      toast.success('Create role success !');
      setOpenCreateModal(false);
      handleReloadData();
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchCustomRole(`?page=${currentPage}&limit=${pageSize}${search ? `&search=${search}` : ''}`);
  }, [search, currentPage, pageSize]);

  return (
    <div className="px-10 py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="Custom Role Manager" className="text-2xl" />
        <div className="flex flex-wrap gap-3">
          <Button type="primary" onClick={() => setOpenCreateModal(true)} className="flex items-center gap-2">
            <Plus size={17} /> Create role
          </Button>
        </div>
      </div>

      <FilterForm total={customRoleTotal} page="customRole" searchKey={() => {}} />

      <div className="mt-5">
        <CustomRoleTable data={customRoleList} reloadData={handleReloadData} loading={loading} />
      </div>

      <div className="mt-4 w-fit ml-auto">
        <Pagination
          current={parseInt(currentPage)}
          total={customRoleTotal}
          pageSize={parseInt(pageSize)}
          onChange={(page, pageSize) => handleTableChange({ current: page, pageSize })}
          showSizeChanger
        />
      </div>

      <CustomRoleFormModal
        modalTitle="Create new role"
        isOpenModal={[openCreateModal, setOpenCreateModal]}
        onFinish={onFinish}
        activeRole={[active, setActive]}
        permissionsRole={[permissions, setPermissions]}
      />
    </div>
  );
};

export default ManagerUser;

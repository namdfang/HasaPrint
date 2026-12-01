import React, { useEffect, useState } from 'react';
import { Button, Pagination } from '@/components/compat';
import type { TablePaginationConfig } from '@/components/compat';
import { Plus } from '@/components/icons';

import { PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS, type User } from 'shared';
import { useSearchParams } from 'react-router-dom';
import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';

import BreadCrumb from '../../components/common/BreadCrumb';
import SectionTitle from '../../components/common/SectionTitle';
import FilterForm from '../../components/common/FilterForm';
import DepartmentTable from '../../components/departments/DepartmentTable';
import DepartmentFormModal from '../../components/departments/DepartmentFormModal';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.DEPARTMENTS,
    title: 'Manager Departments',
  },
];

const ManagerDepartment = () => {
  const [departmentsList, setDepartmentsList] = useState<any>([]);
  const [departmentsTotal, setDepartmentsTotal] = useState<any>([]);
  const [openCreateModal, setOpenCreateModal] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('search') || '';
  const currentPage = searchParams.get('page') || '1';
  const pageSize = searchParams.get('limit') || PAGE_SIZE_DEFAULT.toString();

  const fetchDepartment = async (query: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.departments.getDepartments(query);
      setDepartmentsList(resp?.data.data);
      setDepartmentsTotal(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleReloadData = () =>
    fetchDepartment(`?page=${currentPage}&limit=${pageSize}${search ? `&search=${search}` : ''}`);

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  const onFinish = async (values: User) => {
    setLoading(true);
    const dataSubmit = {
      ...values,
      status: active ? '1' : '0',
      otherPermissionIds: [],
    };
    try {
      await RepositoryRemote.departments.createDepartment(dataSubmit);
      setOpenCreateModal(false);
      handleReloadData();
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchDepartment(`?page=${currentPage}&limit=${pageSize}${search ? `&search=${search}` : ''}`);
  }, [search, currentPage, pageSize]);

  return (
    <div className="px-10 py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="Department Manager" className="text-2xl" />
        <div className="flex flex-wrap gap-3">
          <Button type="primary" onClick={() => setOpenCreateModal(true)} className="flex items-center gap-2">
            <Plus size={17} /> Create department
          </Button>
        </div>
      </div>

      <FilterForm total={departmentsTotal} page="departments" searchKey={() => {}} />

      <div className="mt-5">
        <DepartmentTable data={departmentsList} loading={loading} reloadData={handleReloadData} />
      </div>

      <div className="mt-4 w-fit ml-auto">
        <Pagination
          current={parseInt(currentPage)}
          total={departmentsTotal}
          pageSize={parseInt(pageSize)}
          onChange={(page, pageSize) => handleTableChange({ current: page, pageSize })}
          showSizeChanger
          pageSizeOptions={PAGE_SIZE_OPTIONS}
        />
      </div>

      <DepartmentFormModal
        modalTitle="Create new department"
        isOpenModal={[openCreateModal, setOpenCreateModal]}
        onFinish={onFinish}
        activeDepartment={[active, setActive]}
      />
    </div>
  );
};

export default ManagerDepartment;

import React, { useEffect, useState } from 'react';
import { Button, Pagination } from '@/components/compat';
import type { TablePaginationConfig } from '@/components/compat';
import { Plus } from '@/components/icons';

import { PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS } from 'shared';
import { useSearchParams } from 'react-router-dom';
import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';

import BreadCrumb from '../../components/common/BreadCrumb';
import SectionTitle from '../../components/common/SectionTitle';
import FilterForm from '../../components/common/FilterForm';
import MailTemplateTable from '../../components/mailTemplate/MailTemplateTable';
import MailTemplateFormModal from '../../components/mailTemplate/MailTemplateFormModal';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.MAIL_TEMPLATE,
    title: 'Manager Mail Templates',
  },
];

const ManagerUser = () => {
  const [mailTemplatesList, setMailTemplatesList] = useState<any>([]);
  const [mailTemplatesTotal, setMailTemplatesTotal] = useState<any>([]);
  const [openCreateModal, setOpenCreateModal] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('search') || '';
  const currentPage = searchParams.get('page') || '1';
  const pageSize = searchParams.get('limit') || PAGE_SIZE_DEFAULT.toString();

  const fetchMailTemplate = async (query: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.mailTemplates.getMailTemplates(query);
      setMailTemplatesList(resp?.data.data);
      setMailTemplatesTotal(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleReloadData = () =>
    fetchMailTemplate(`?page=${currentPage}&limit=${pageSize}${search ? `&search=${search}` : ''}`);

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current ?? 1),
      limit: String(pagination.pageSize ?? 24),
    });
  };

  useEffect(() => {
    fetchMailTemplate(`?page=${currentPage}&limit=${pageSize}${search ? `&search=${search}` : ''}`);
  }, [search, currentPage, pageSize]);

  return (
    <div className="px-10 py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="Manager Mail Templates" className="text-2xl" />
        <div className="flex flex-wrap gap-3">
          <Button type="primary" onClick={() => setOpenCreateModal(true)} className="flex items-center gap-2">
            <Plus size={17} /> Create Template
          </Button>
        </div>
      </div>

      <FilterForm total={mailTemplatesTotal} page="Template" searchKey={() => {}} />

      <div className="mt-5">
        <MailTemplateTable data={mailTemplatesList} loading={loading} reloadData={handleReloadData} />
      </div>

      <div className="mt-4 w-fit ml-auto">
        <Pagination
          current={parseInt(currentPage)}
          total={mailTemplatesTotal}
          pageSize={parseInt(pageSize)}
          onChange={(page, pageSize) => handleTableChange({ current: page, pageSize })}
          showSizeChanger
          pageSizeOptions={PAGE_SIZE_OPTIONS}
        />
      </div>

      <MailTemplateFormModal
        modalTitle="Create new template"
        isOpenModal={[openCreateModal, setOpenCreateModal]}
        reloadData={handleReloadData}
      />
    </div>
  );
};

export default ManagerUser;

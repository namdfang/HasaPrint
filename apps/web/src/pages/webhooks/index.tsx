import React, { useEffect, useState } from 'react';
import { Button, Pagination } from '@/components/compat';
import { toast } from 'sonner';
import type { PaginationProps } from '@/components/compat';
import { Plus } from '@/components/icons';

import { PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS, type User } from 'shared';
import { useSearchParams } from 'react-router-dom';
import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';

import BreadCrumb from '../../components/common/BreadCrumb';
import SectionTitle from '../../components/common/SectionTitle';
import FilterForm from '../../components/common/FilterForm';
import WebhookTable from '../../components/webhooks/WebhookTable';
import WebhookFormModal from '../../components/webhooks/WebhookFormModal';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.WEBHOOKS,
    title: 'Manager Webhooks',
  },
];

const ManagerUser = () => {
  const [webhooksList, setWebhooksList] = useState<any>([]);
  const [webhooksTotal, setWebhooksTotal] = useState<any>([]);
  const [openCreateModal, setOpenCreateModal] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE_DEFAULT);
  const [active, setActive] = useState(false);
  const [searchParams] = useSearchParams();

  const search = searchParams.get('search') || '';

  const fetchWebhook = async (query: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.webhooks.getWebhooks(query);
      setWebhooksList(resp?.data.data);
      setWebhooksTotal(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleReloadData = () =>
    fetchWebhook(`?page=${currentPage}&limit=${pageSize}${search ? `&search=${search}` : ''}`);

  const onChangePagination: PaginationProps['onChange'] = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  const onShowSizeChange: PaginationProps['onShowSizeChange'] = (current, pageSize) => {
    setPageSize(pageSize);
  };

  const onFinish = async (values: User) => {
    const dataSubmit = {
      ...values,
      status: active ? '1' : '0',
    };

    try {
      await RepositoryRemote.webhooks.createWebhook(dataSubmit);
      toast.success('Create webhook success !');
      setOpenCreateModal(false);
      handleReloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    fetchWebhook(`?page=${currentPage}&limit=${pageSize}${search ? `&search=${search}` : ''}`);
  }, [search, currentPage, pageSize]);

  return (
    <div className="px-10 py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="Webhook Manager" className="text-2xl" />
        <div className="flex flex-wrap gap-3">
          <Button type="primary" onClick={() => setOpenCreateModal(true)} className="flex items-center gap-2">
            <Plus size={17} /> Create webhook
          </Button>
        </div>
      </div>

      <FilterForm total={webhooksTotal} page="webhooks" searchKey={() => {}} />

      <div className="mt-5">
        <WebhookTable data={webhooksList} loading={loading} reloadData={handleReloadData} />
      </div>

      <div className="mt-4 w-fit ml-auto">
        <Pagination
          current={currentPage}
          total={webhooksTotal}
          pageSize={pageSize}
          onShowSizeChange={onShowSizeChange}
          onChange={onChangePagination}
          showSizeChanger
          pageSizeOptions={PAGE_SIZE_OPTIONS}
        />
      </div>

      <WebhookFormModal
        modalTitle="Create new webhook"
        isOpenModal={[openCreateModal, setOpenCreateModal]}
        onFinish={onFinish}
        activeWebhook={[active, setActive]}
      />
    </div>
  );
};

export default ManagerUser;

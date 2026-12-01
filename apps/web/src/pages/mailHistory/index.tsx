import React, { useEffect, useState } from 'react';
import { Button, Pagination } from '@/components/compat';
import type { TablePaginationConfig } from '@/components/compat';

import { useSearchParams } from 'react-router-dom';
import { PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS } from 'shared';
import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';

import BreadCrumb from '../../components/common/BreadCrumb';
import SectionTitle from '../../components/common/SectionTitle';
import FilterForm from '../../components/common/FilterForm';
import MailHistoryTable from '../../components/mailHistory/MailHistoryTable';
import { SendMultipleMailsModal } from '../../components/mailHistory/MailHistoryForm';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.MAIL_HISTORY,
    title: 'Mail History',
  },
];

const ManagerUser = () => {
  const [mailHistoryList, setMailHistoryList] = useState<any>([]);
  const [mailHistoryTotal, setMailHistoryTotal] = useState<any>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [isOpenImportModal, setIsOpenImportModal] = useState<boolean>(false);

  const search = searchParams.get('search') || '';
  const currentPage = searchParams.get('page') || '1';
  const pageSize = searchParams.get('limit') || PAGE_SIZE_DEFAULT.toString();

  const fetchMailHistory = async (query: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.mailHistory.getMailHistory(query);
      setMailHistoryList(resp?.data.data);
      setMailHistoryTotal(resp?.data.total);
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

  useEffect(() => {
    fetchMailHistory(`?page=${currentPage}&limit=${pageSize}${search ? `&search=${search}` : ''}`);
  }, [search, currentPage, pageSize]);

  return (
    <div className="px-10 py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="Mail History" className="text-2xl" />
        <Button type="primary" onClick={() => setIsOpenImportModal(true)}>
          Send Multiple Mails
        </Button>
      </div>

      <FilterForm total={mailHistoryTotal} page="Mail" searchKey={() => {}} />

      <div className="mt-5">
        <MailHistoryTable data={mailHistoryList} loading={loading} />
      </div>

      <div className="mt-4 w-fit ml-auto">
        <Pagination
          current={parseInt(currentPage)}
          total={mailHistoryTotal}
          pageSize={parseInt(pageSize)}
          onChange={(page, pageSize) => handleTableChange({ current: page, pageSize })}
          showSizeChanger
          pageSizeOptions={PAGE_SIZE_OPTIONS}
        />
      </div>

      <SendMultipleMailsModal
        isOpenModal={[isOpenImportModal, setIsOpenImportModal]}
        reload={() => fetchMailHistory(`?page=${currentPage}&limit=${pageSize}${search ? `&search=${search}` : ''}`)}
      />
    </div>
  );
};

export default ManagerUser;

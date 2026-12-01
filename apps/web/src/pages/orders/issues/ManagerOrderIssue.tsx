import React, { useEffect, useState } from 'react';
import { Button } from '@/components/compat';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus } from '@/components/icons';

import { PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS } from 'shared';
import type { BreadCrumbItem } from '../../../types';
import { PATHS } from '../../../constants/paths';

import BreadCrumb from '../../../components/common/BreadCrumb';
import SectionTitle from '../../../components/common/SectionTitle';
import ManagerOrderIssuesTabs from '../../../components/Orders/issues/ManagerOrderIssuesTabs';
import OrderFilterForm from '../../../components/Orders/issues/OrderFilterForm';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

const ManagerOrderIssues = () => {
  const location = useLocation();
  const navigation = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [statistic, setStatistic] = useState<Record<string, number>>({});

  const pageNumber = searchParams.get('page') || '1';
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;

  const breadCrumbItems: BreadCrumbItem[] = [
    {
      path: PATHS.ALL_ORDER,
      title: 'Orders',
    },
    {
      path: PATHS.ORDER_ISSUES,
      title: location.pathname !== PATHS.ORDER_ISSUES_MANAGER ? 'Issues' : 'Issues Manager',
    },
  ];

  const fetchStatistic = async (query: string) => {
    try {
      const resp = await RepositoryRemote.issue.getStatistic(query);
      setStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    fetchStatistic('');
  }, []);

  const handleGetSearchKey = (data: any) => {
    const query = { page: pageNumber, limit: pageSize, ...data };
    const result = new URLSearchParams(query).toString();
    setSearchParams(result);
  };

  const handleTableChange = (pagination: { current: number; pageSize: number }) => {
    setSearchParams({
      ...Object.fromEntries(searchParams),
      page: String(pagination.current),
      limit: String(pagination.pageSize),
    });
  };

  const getTableParams = () => {
    return {
      page: Number(pageNumber),
      pageSize: Number(pageSize),
      total: statistic.total,
      pageSizeOptions: PAGE_SIZE_OPTIONS,
      showSizeChanger: true,
    };
  };

  return (
    <div className="px-10 py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle
          title={location.pathname !== PATHS.ORDER_ISSUES_MANAGER ? 'Issues' : 'Issues Manager'}
          className="text-2xl"
        />
        <div className="flex flex-wrap gap-3">
          <Button
            type="primary"
            onClick={() => navigation('/orders/order-issues/create')}
            className="flex items-center gap-2"
          >
            <Plus size={17} /> Create issues
          </Button>
        </div>
      </div>
      <OrderFilterForm total={statistic.total || 0} page="Order issues" searchKey={handleGetSearchKey} />
      <br />
      <ManagerOrderIssuesTabs params={getTableParams()} handleTableChange={handleTableChange} />
    </div>
  );
};

export default ManagerOrderIssues;

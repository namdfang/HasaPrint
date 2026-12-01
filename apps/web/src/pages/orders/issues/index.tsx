import React, { useEffect, useState } from 'react';
import { Button } from '@/components/compat';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus } from '@/components/icons';

import { PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS } from 'shared';
import type { BreadCrumbItem } from '../../../types';
import { PATHS } from '../../../constants/paths';

import BreadCrumb from '../../../components/common/BreadCrumb';
import SectionTitle from '../../../components/common/SectionTitle';
import OrderIssuesTabs from '../../../components/Orders/issues/OrderIssuesTabs';
import OrderFilterForm from '../../../components/Orders/issues/OrderFilterForm';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

const OrderIssues = () => {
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
    <div className="px-3 py-3 md:px-10 md:py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between my-4 md:my-5 gap-3">
        <SectionTitle
          title={location.pathname !== PATHS.ORDER_ISSUES_MANAGER ? 'Issues' : 'Issues Manager'}
          className="text-xl md:text-2xl"
        />
        <div className="flex flex-wrap gap-3">
          <Button
            type="primary"
            onClick={() => navigation('/orders/order-issues/create')}
            className="flex items-center gap-2 w-full sm:w-auto justify-center"
          >
            <Plus size={17} /> Create issues
          </Button>
        </div>
      </div>
      <OrderFilterForm total={statistic.total || 0} page="Order issues" searchKey={handleGetSearchKey} />
      <br />
      <OrderIssuesTabs params={getTableParams()} handleTableChange={handleTableChange} />
    </div>
  );
};

export default OrderIssues;

import React, { useEffect, useState } from 'react';
import { Button, List, Pagination, Skeleton } from '@/components/compat';
import { toast } from 'sonner';
import type { TablePaginationConfig } from '@/components/compat';

import type { CreateNotificationDto, CreateNotificationSystem, Notification } from 'shared';
import { NotificationType, PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS, toQueryString } from 'shared';
import { Plus } from '@/components/icons';
import { useSearchParams } from 'react-router-dom';
import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';

import BreadCrumb from '../../components/common/BreadCrumb';
import SectionTitle from '../../components/common/SectionTitle';
import NotificationFormModal from '../../components/notifications/NotificationFormModal';
import { handleAxiosError } from '../../utils';
import { RepositoryRemote } from '../../services';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.NOTIFICATIONS,
    title: 'Notifications',
  },
];

const Notifications = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [openCreateModal, setOpenCreateModal] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [total, setTotal] = useState<number>(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const currentPage = searchParams.get('page') || '1';
  const pageSize = searchParams.get('limit') || PAGE_SIZE_DEFAULT.toString();

  const fetchNotifications = async (query: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.notifications.getAllNotifications(query);
      setNotifications(resp?.data.data || []);
      setTotal(resp?.data.total || 0);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleReloadData = () => {
    fetchNotifications(`?page=${currentPage}&limit=${pageSize}${`&type=${NotificationType.System}`}`);
  };

  const onFinish = async (values: CreateNotificationSystem) => {
    setLoading(true);
    try {
      await RepositoryRemote.notifications.createNotification(values as CreateNotificationDto);
      toast.success('Create notification success!');
      setOpenCreateModal(false);
      handleReloadData();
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

  const getQuery = () => {
    const params = {
      page: currentPage,
      limit: pageSize,
      type: NotificationType.System,
    };

    return toQueryString({ ...params });
  };

  useEffect(() => {
    fetchNotifications(getQuery());
  }, [currentPage, pageSize]);

  return (
    <div className="">
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="Notifications" className="text-2xl" />

        <div className="flex flex-wrap gap-3">
          <Button type="primary" onClick={() => setOpenCreateModal(true)} className="flex items-center gap-2">
            <Plus size={17} /> Create notification
          </Button>
        </div>
      </div>

      <div className="mt-5">
        <List
          className="demo-loadmore-list"
          loading={loading}
          itemLayout="horizontal"
          dataSource={notifications}
          renderItem={(item) => (
            <List.Item>
              <Skeleton avatar title={false} loading={item.loading} active>
                <List.Item.Meta
                  title={
                    <div className="flex items-center">
                      <strong style={{ marginRight: '3px' }}>{item.title as string}</strong>
                      {!item.seen && <span className="bg-red-500 w-2 h-2 rounded-full mr-2" />}
                    </div>
                  }
                  description={item.description as string}
                />
                {item?.createdAt ? new Date(item.createdAt).toLocaleString() : ''}
              </Skeleton>
            </List.Item>
          )}
        />
      </div>

      <div className="mt-4 w-fit ml-auto">
        <Pagination
          current={parseInt(currentPage)}
          total={total}
          pageSize={parseInt(pageSize)}
          onChange={(page, pageSize) => handleTableChange({ current: page, pageSize })}
          showSizeChanger
          pageSizeOptions={PAGE_SIZE_OPTIONS}
        />
      </div>
      <NotificationFormModal
        modalTitle="Send new notification"
        isOpenModal={[openCreateModal, setOpenCreateModal]}
        onFinish={onFinish}
      />
    </div>
  );
};

export default Notifications;

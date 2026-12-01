import React, { useEffect, useState } from 'react';
import { Pagination, Spin } from '@/components/compat';
import type { PaginationProps } from '@/components/compat';

import type { Notification } from 'shared';
import { NotificationType, PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS } from 'shared';
import { Eye, EyeOff } from '@/components/icons';

import { useNotificationsStore } from '../../store/notificationStore';
import { cn, handleAxiosError, renderNotificationType } from '../../utils';
import { RepositoryRemote } from '../../services';

const Notifications = () => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE_DEFAULT);
  const { unseen } = useNotificationsStore();
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [notificationList, setNotificationList] = useState<Notification[]>([]);
  const [type, setType] = useState<string>('');

  const fetchNotifications = async (query: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.notifications.getAllNotifications(query);
      setNotificationList(resp?.data.data || []);
      setTotal(resp?.data.total || 0);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const onChangePagination: PaginationProps['onChange'] = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  const onShowSizeChange: PaginationProps['onShowSizeChange'] = (current, pageSize) => {
    setPageSize(pageSize);
  };

  const handleSeenNotification = async (id: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.notifications.seen(id);
      const notificationUpdate = resp?.data.data;
      const newNotifications = notificationList.map((notification: Notification) => {
        if (notification._id === notificationUpdate._id) {
          return notification;
        }

        return notification;
      });

      setNotificationList(newNotifications);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleSeenAllNotification = async () => {
    setLoading(true);
    try {
      await RepositoryRemote.notifications.seenAllNotifications();
      fetchNotifications(`?page=${currentPage}&limit=${pageSize}${type ? `&type=${type}` : ''}`);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchNotifications(`?page=${currentPage}&limit=${pageSize}${type ? `&type=${type}` : ''}`);
  }, [currentPage, pageSize, type]);

  // R11 — danh sách thông báo kiểu apple.com: tiêu đề lớn, segmented lọc loại, các mục trong 1 tile, chấm xanh = chưa đọc.
  const tabs = [{ key: '', label: 'All' }, ...Object.values(NotificationType).map((v) => ({ key: v as string, label: v as string }))];

  return (
    <div className="pb-10">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[32px] font-bold leading-[1.1] tracking-[-0.025em] text-ink-primary sm:text-[40px]">Notifications</h1>
          <p className="mt-2 text-[17px] text-ink-secondary">
            <span className="font-semibold tabular-nums text-ink-primary">{total}</span> total ·{' '}
            <span className="font-semibold tabular-nums text-ink-primary">{unseen}</span> unread
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleSeenAllNotification()}
          className="w-fit cursor-pointer border-0 bg-transparent p-0 text-[14px] font-medium text-primary-600 hover:underline dark:text-primary-400"
        >
          Mark all as read
        </button>
      </div>

      <div className="mt-8 inline-flex max-w-full overflow-x-auto rounded-full bg-black/[0.05] p-[3px] scrollbar-none dark:bg-white/[0.08]">
        {tabs.map((tab) => (
          <button
            key={tab.key || 'all'}
            type="button"
            onClick={() => setType(tab.key)}
            className={cn(
              'shrink-0 cursor-pointer rounded-full border-0 px-4 py-1.5 text-[13px] font-medium transition-all',
              type === tab.key
                ? 'bg-surface-raised text-ink-primary shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-white/[0.16]'
                : 'bg-transparent text-ink-secondary hover:text-ink-primary',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Spin spinning={loading}>
        <ul className="mt-4 min-h-[120px] overflow-hidden rounded-[22px] bg-surface-raised p-0 shadow-card">
          {notificationList.length === 0 && !loading && (
            <li className="list-none px-6 py-16 text-center text-[15px] text-ink-tertiary">You’re all caught up.</li>
          )}
          {notificationList.map((item: Notification) => (
            <li
              key={item._id as string}
              className="flex list-none items-start gap-3 border-b border-black/[0.06] px-5 py-4 last:border-b-0 dark:border-white/[0.08] md:px-6"
            >
              <span
                className={cn('mt-[7px] h-2 w-2 shrink-0 rounded-full', item.seen ? 'bg-transparent' : 'bg-primary-600')}
                aria-label={item.seen ? undefined : 'Unread'}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className={cn('text-[15px] text-ink-primary', item.seen ? 'font-medium' : 'font-semibold')}>
                    {item.title as string}
                  </p>
                  {renderNotificationType(item.type as string)}
                </div>
                {item.description && <p className="mt-0.5 text-[14px] leading-snug text-ink-secondary">{item.description as string}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {item?.timesAgo && <span className="text-[13px] text-ink-tertiary">{item.timesAgo}</span>}
                {item.seen ? (
                  <EyeOff size={16} className="text-ink-tertiary" />
                ) : (
                  <button
                    type="button"
                    aria-label="Mark as read"
                    onClick={() => handleSeenNotification(item._id as string)}
                    className="inline-flex cursor-pointer items-center rounded-full border-0 bg-transparent p-1 text-primary-600 hover:bg-black/[0.05] dark:text-primary-400"
                  >
                    <Eye size={16} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Spin>

      <div className="ml-auto mt-4 w-fit">
        <Pagination
          current={currentPage}
          total={total}
          pageSize={pageSize}
          onShowSizeChange={onShowSizeChange}
          onChange={onChangePagination}
          showSizeChanger
          pageSizeOptions={PAGE_SIZE_OPTIONS}
        />
      </div>
    </div>
  );
};

export default Notifications;

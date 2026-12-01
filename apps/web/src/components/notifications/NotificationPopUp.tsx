import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Scrollbars from 'react-custom-scrollbars';

import { PATHS } from '../../constants/paths';
import Skeleton from './Skeleton';
import SkeletonPopup from './SkeletonPopup';
import { useNotificationsStore } from '../../store/notificationStore';
import { handleAxiosError } from '@/utils';
import { Notification } from 'shared';
import { RepositoryRemote } from '@/services';

export default function NotificationPopUp({ isPopup = false }) {
  const { setUnseen } = useNotificationsStore();
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const handleSeenAllNotification = async () => {
    setLoading(true);
    try {
      await RepositoryRemote.notifications.seenAllNotifications();
      fetchNotifications(`?page=1&limit=10`);
      setUnseen(0);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const fetchNotifications = async (query: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.notifications.getAllNotifications(query);
      setNotifications(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchNotifications(`?page=1&limit=10`);
  }, []);

  const renderContent = () => {
    if (loading && isPopup && notifications?.length === 0)
      return (
        <div className="bg-white pt-5">
          <SkeletonPopup />
        </div>
      );

    if (loading && notifications?.length === 0)
      return (
        <div className="bg-white pt-5">
          <Skeleton />
        </div>
      );

    if (notifications && !notifications.length) return <p className="text-center pt-5">There are no announcements</p>;

    return (
      <div>
        {notifications.map((item: Notification, index) => {
          const { description, title, seen, _id } = item;
          if (index > 10 && isPopup) return null;

          return (
            <div
              key={_id as string}
              className={`p-4 xs:py-2 hover:bg-[#f5f6f7] transition duration-300 ${
                seen && 'bg-[#FAFAFA]'
              } ${isPopup && 'px-2 py-1'}`}
            >
              <div className={`flex justify-between items-center ${isPopup ? 'mb-0' : 'mb-2'}`}>
                <p className="font-medium text-[#cf7d57] text-[18px] xs:text-[14px] flex gap-2 items-center ">
                  <p className={isPopup ? 'text-[16px]' : 'text-[18px]'}>{title as string}</p>
                  {!seen && <p className="w-[4px] h-[4px] bg-[#CF5763] rounded-full" />}
                </p>
              </div>
              <p
                className={`xs:text-[14px] ${
                  isPopup ? 'mb-1 text-[14px] line-clamp-1 max-w-[400px]' : 'text-[16px] mb-2'
                }`}
              >
                {description as string}
              </p>
              <p className={`text-[#383838] italic xs:text-[12px] ${isPopup ? 'text-[12px]' : 'text-[14px]'}`}>
                {item?.timesAgo && <div className="text-[#667085]">{item?.timesAgo}</div>}
              </p>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div
      className={`bg-white py-5 mb-5 xs:mb-0 rounded-lg min-w-[400px] xs:min-w-full min-h-[400px] xs:min-h-[calc(100vh-100px)] relative ${
        isPopup && 'py-0 mb-0'
      }`}
    >
      <div className="flex justify-between items-center pb-2">
        <p className={`pl-4 text-[20px] ${isPopup && 'pl-1'}`}>Notifications</p>
        <p
          className={`text-end pr-4 ${isPopup && 'pr-1'} ${
            10 ? 'cursor-pointer text-[#383838] hover:text-[#CF5763]' : 'text-[#ccc]'
          }`}
          onClick={() => handleSeenAllNotification()}
        >
          Mark all as read
        </p>
      </div>
      {isPopup ? (
        <Scrollbars style={{ height: '400px' }} autoHide autoHideTimeout={1000} autoHideDuration={200}>
          {renderContent()}
        </Scrollbars>
      ) : (
        renderContent()
      )}

      <div className={`absolute left-[50%] translate-x-[-50%] ${isPopup ? 'bottom-[-16px]' : 'bottom-5'}`}>
        {isPopup && (
          <Link to={PATHS.NOTIFICATIONS}>
            <p className="text-center text-[#383838] hover:text-[#CF5763] cursor-pointer">See all</p>
          </Link>
        )}
      </div>
    </div>
  );
}

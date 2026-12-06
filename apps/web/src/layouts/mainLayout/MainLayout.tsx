import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import React, { useEffect, useState } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { CommandPalette } from '@/components/shell/CommandPalette';
import { TopNav } from '@/components/shell/TopNav';
import FeedbackFloatingButton from '@/components/feedback/FeedbackFloatingButton';
import LogoMark from '../../assets/images/hasaprint-icon.svg';
import { useNotificationsStore } from '../../store/notificationStore';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';
import { useAuthStore } from '@/store/authStore';
import { useToolStore } from '@/store/toolStore';

export function showNotification(title: string, body: string, iconUrl: string) {
  const notification = new Notification(title, {
    body,
    requireInteraction: true,
    icon: iconUrl,
  });

  notification.onerror = () => {
    console.error('Failed to display notification');
  };
}

function MainLayout() {
  const location = useLocation();
  const outlet = useOutlet();
  const reduceMotion = useReducedMotion();
  const { unseen, setUnseen } = useNotificationsStore();
  const [exist, setExist] = useState<number>(unseen);
  const { profile, setProfile } = useAuthStore();

  const fetchNotifications = async () => {
    try {
      const resp = await RepositoryRemote.notifications.unseen();
      setExist(resp?.data?.data?.unseen || 0);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchProfile = async () => {
    try {
      const resp = await RepositoryRemote.auth.getMe();
      setProfile(resp.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    // Khách chưa đăng nhập (xem catalog/about-us public): không poll notifications, không fetch profile
    if (!profile) {
      return undefined;
    }

    const intervalId = setInterval(() => {
      fetchNotifications();
    }, 60000);

    if (profile?.email) {
      fetchProfile();
    }

    useToolStore.getState().fetchMyTools();

    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (exist !== unseen) {
      setUnseen(exist);
      if (exist > 0) {
        Notification.requestPermission().then((permission) => {
          if (permission === 'granted') {
            showNotification('HasaPrint', `You have ${exist} notifications`, LogoMark);
          }
        });
      }
    }
  }, [exist]);

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      <TopNav />
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 md:px-8 pt-6 pb-10 md:pt-10 md:pb-16">
        <AnimatePresence mode="wait" initial={false}>
          {/* Chuyển trang kiểu Apple: mờ dần ngắn, nhích nhẹ lên */}
          <motion.div
            key={location.pathname}
            className="relative"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.3, ease: [0.28, 0.11, 0.32, 1] }}
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
      </main>
      {profile && <CommandPalette />}
      {profile && <FeedbackFloatingButton />}
    </div>
  );
}
export default MainLayout;

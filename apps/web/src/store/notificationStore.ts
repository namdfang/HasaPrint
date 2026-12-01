import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type NotificationStore = {
  unseen: number;
  setUnseen: (data: number) => void;
};

export const useNotificationsStore = create<NotificationStore>()(
  persist(
    (set) => ({
      unseen: 0,
      setUnseen: (data: number) => set({ unseen: data }),
    }),
    {
      name: 'notifications',
    },
  ),
);

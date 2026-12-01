import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from 'shared';

// Phiên SuperAdmin gốc được giữ lại khi mạo danh — thoát mạo danh là khôi phục, không cần login lại
interface ImpersonatorSnapshot {
  token: string;
  tokenExpiredAt: number;
  fullName?: string;
}

interface AuthStore {
  token: string | null;
  tokenExpiredAt: number;
  profile: User | null;
  loading: boolean;
  impersonator: ImpersonatorSnapshot | null;
  setToken: (data: string) => void;
  getToken: (isPublic?: boolean) => string | null;
  isAuthenticated: () => boolean;
  setTokenExpiredAt: (data: number) => void;
  clearToken: () => void;
  setProfile: (data: User) => void;
  setLoading: (data: boolean) => void;
  setImpersonator: (data: ImpersonatorSnapshot | null) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      token: null,
      tokenExpiredAt: 0,
      profile: null,
      loading: false,
      impersonator: null,
      setToken: (data) => set({ token: data }),
      getToken: (isPublic = false) => {
        if (get().tokenExpiredAt > Date.now()) {
          return get().token;
        }

        if (!isPublic) {
          // get().clearToken();
        }

        return null;
      },
      isAuthenticated: () => {
        return get().getToken() !== null;
      },
      setTokenExpiredAt: (data) => set({ tokenExpiredAt: data }),
      clearToken: () => {
        set({ token: null, tokenExpiredAt: 0 });
        set({ profile: null, impersonator: null });

        window.location.href = '/login';
      },
      setImpersonator: (data) => set({ impersonator: data }),
      setProfile: (data) => set({ profile: data }),
      setLoading: (data) => set({ loading: data }),
    }),
    {
      name: 'auth-store', // Name of the key in localStorage
    },
  ),
);

import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import type { User } from 'shared';

import { PATHS } from '@/constants/paths';
import { useAuthStore } from '@/store/authStore';
import { RepositoryRemote } from '@/services';
import { handleAxiosError } from '@/utils';

interface LoginInfo {
  accessToken: string;
  user: User;
}

/** Lưu token + profile sau login (mật khẩu, Google, xác thực email) rồi vào app. */
export function useCompleteLogin() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { setProfile, setToken, setTokenExpiredAt } = useAuthStore();

  const completeLogin = useCallback(
    (loginInfo?: LoginInfo, message = t('auth.welcome')) => {
      if (!loginInfo?.accessToken) return;
      setToken(loginInfo.accessToken);
      setTokenExpiredAt(Date.now() + 24 * 60 * 60 * 1000);
      setProfile(loginInfo.user);
      navigate(PATHS.HOME);
      toast.success(message);
    },
    [navigate, setProfile, setToken, setTokenExpiredAt, t],
  );

  const loginWithGoogle = useCallback(
    async (credential: string, refCode?: string) => {
      try {
        const resp = await RepositoryRemote.auth.googleLogin({ credential, ...(refCode && { refCode }) });
        completeLogin(resp?.data);
      } catch (error) {
        handleAxiosError(error);
      }
    },
    [completeLogin],
  );

  return { completeLogin, loginWithGoogle };
}

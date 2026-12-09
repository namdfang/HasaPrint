import React, { useEffect, useRef } from 'react';

import { useLanguageStore } from '@/store/languageStore';

import { GOOGLE_CLIENT_ID, loadScript } from './authUi';

interface GoogleIdApi {
  initialize: (config: { client_id: string; callback: (res: { credential: string }) => void; ux_mode?: string }) => void;
  renderButton: (el: HTMLElement, options: Record<string, unknown>) => void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

interface GoogleSignInButtonProps {
  text?: 'signin_with' | 'signup_with' | 'continue_with';
  disabled?: boolean;
  onCredential: (credential: string) => void;
}

/** Nút "Sign in with Google" chính chủ (Google Identity Services). Không có VITE_GOOGLE_CLIENT_ID -> không hiện. */
const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({ text = 'continue_with', disabled, onCredential }) => {
  const ref = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  callbackRef.current = onCredential;
  const language = useLanguageStore((state) => state.language);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;

    loadScript('https://accounts.google.com/gsi/client?hl=en')
      .then(() => {
        if (cancelled || !ref.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (res) => callbackRef.current(res.credential),
        });
        window.google.accounts.id.renderButton(ref.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text,
          logo_alignment: 'center',
          locale: language,
          width: Math.min(ref.current.offsetWidth || 360, 400),
        });
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [text, language]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div className={disabled ? 'pointer-events-none opacity-60' : undefined}>
      <div ref={ref} className="flex min-h-[44px] w-full justify-center" />
    </div>
  );
};

export default GoogleSignInButton;

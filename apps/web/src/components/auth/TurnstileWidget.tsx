import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

import { loadScript, TURNSTILE_SITE_KEY } from './authUi';

interface TurnstileApi {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

interface TurnstileWidgetProps {
  onToken: (token: string) => void;
}

export interface TurnstileWidgetHandle {
  reset: () => void;
}

/** Cloudflare Turnstile chống bot. Không có VITE_TURNSTILE_SITE_KEY -> không hiện (API cũng bỏ qua khi thiếu secret). */
const TurnstileWidget = forwardRef<TurnstileWidgetHandle, TurnstileWidgetProps>(({ onToken }, handle) => {
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string>();
  const callbackRef = useRef(onToken);
  callbackRef.current = onToken;

  useImperativeHandle(handle, () => ({
    reset: () => {
      callbackRef.current('');
      if (widgetId.current) window.turnstile?.reset(widgetId.current);
    },
  }));

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let cancelled = false;

    loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit')
      .then(() => {
        if (cancelled || !ref.current || !window.turnstile) return;
        widgetId.current = window.turnstile.render(ref.current, {
          sitekey: TURNSTILE_SITE_KEY,
          size: 'flexible',
          callback: (token: string) => callbackRef.current(token),
          'expired-callback': () => callbackRef.current(''),
          'error-callback': () => callbackRef.current(''),
        });
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
    };
  }, []);

  if (!TURNSTILE_SITE_KEY) return null;

  return <div ref={ref} className="min-h-[65px] w-full" />;
});

TurnstileWidget.displayName = 'TurnstileWidget';

export default TurnstileWidget;

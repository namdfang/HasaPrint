import { motion } from 'framer-motion';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { WELCOME_DISCOUNT_AMOUNT, WELCOME_DISCOUNT_ORDERS } from 'shared';

import { ArrowRight, Check, Eye, EyeOff, type LucideIcon } from '@/components/icons';

import { Input } from '@/components/ui/input';

import { PATHS } from '@/constants/paths';

import { LanguageSwitcher } from '@/components/shell/LanguageSwitcher';

import Logo from '@/assets/images/hasaprint-logo.svg';
import LogoDark from '@/assets/images/hasaprint-logo-dark.svg';
import LogoMark from '@/assets/images/hasaprint-mark.svg';

import { cn } from '@/utils';

type AuthMode = 'login' | 'register';

interface AuthSplitLayoutProps {
  mode: AuthMode;
  title: string;
  subtitle: React.ReactNode;
  /** Đổi key để chạy lại hiệu ứng hiện form (vd chuyển sang bước nhập mã). */
  stepKey?: string;
  children: React.ReactNode;
}

/** Khung trang đăng nhập / đăng ký: trái là form, phải (≥ lg) là tấm nền gradient thương hiệu. */
export function AuthSplitLayout({ mode, title, subtitle, stepKey, children }: AuthSplitLayoutProps) {
  const { t } = useTranslation();
  const isLogin = mode === 'login';
  const swap = isLogin
    ? { to: PATHS.REGISTER, title: t('auth.swapToRegisterTitle'), desc: t('auth.swapToRegisterDesc') }
    : { to: PATHS.LOGIN, title: t('auth.swapToLoginTitle'), desc: t('auth.swapToLoginDesc') };
  const highlights = [
    { value: t('auth.hlProductionValue'), label: t('auth.hlProduction') },
    { value: t('auth.hlShippingValue'), label: t('auth.hlShipping') },
    { value: '$0', label: t('auth.hlMinimums') },
  ];
  const points = [
    t('auth.pointSync'),
    t('auth.pointPrinted'),
    t('auth.pointDiscount', { amount: WELCOME_DISCOUNT_AMOUNT, orders: WELCOME_DISCOUNT_ORDERS }),
  ];

  return (
    <div className="flex min-h-screen bg-surface-raised">
      {/* ── Form ── */}
      <div className="flex min-h-screen w-full flex-col px-5 py-6 sm:px-10 lg:w-[54%] lg:px-16">
        <div className="flex items-center justify-between">
          <Link to={PATHS.CATALOG} aria-label="HasaPrint">
            <img src={Logo} alt="HasaPrint" className="h-10 w-auto select-none dark:hidden" />
            <img src={LogoDark} alt="HasaPrint" className="hidden h-10 w-auto select-none dark:block" />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to={PATHS.CATALOG}
              className="text-[14px] font-medium text-ink-secondary transition-colors hover:text-primary-600"
            >
              {t('auth.browseProducts')}
            </Link>
            <LanguageSwitcher />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <motion.div
            key={stepKey}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.28, 0.11, 0.32, 1] }}
            className="w-full max-w-[420px]"
          >
            <h1 className="text-[30px] font-bold leading-tight tracking-[-0.025em] text-ink-primary md:text-[34px]">
              {title}
            </h1>
            <p className="mt-2 text-[15.5px] leading-relaxed text-ink-secondary">{subtitle}</p>
            <div className="mt-8">{children}</div>

            <Link
              to={swap.to}
              className="group mt-8 flex items-center justify-between rounded-2xl bg-primary-50 px-4 py-3.5 transition-colors hover:bg-primary-100 lg:hidden"
            >
              <span>
                <span className="block text-[14px] font-semibold text-ink-primary">{swap.title}</span>
                <span className="block text-[13px] text-ink-secondary">{swap.desc}</span>
              </span>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-brand text-white">
                <ArrowRight size={16} />
              </span>
            </Link>
          </motion.div>
        </div>

        <p className="text-center text-[12px] text-ink-tertiary lg:text-left">
          {t('auth.rights', { year: new Date().getFullYear() })}
        </p>
      </div>

      {/* ── Tấm nền thương hiệu ── */}
      <aside className="relative hidden flex-1 overflow-hidden bg-gradient-brand-deep text-white lg:flex lg:flex-col lg:justify-center lg:px-14 xl:px-20">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -right-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-sky-300/25 blur-3xl" />
          <div className="absolute -bottom-40 -left-24 h-[26rem] w-[26rem] rounded-full bg-[#7B5CFF]/30 blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.14)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_75%)]" />
          <img
            src={LogoMark}
            alt=""
            className="absolute -bottom-16 -right-16 h-80 w-80 select-none opacity-[0.08] brightness-0 invert"
          />
        </div>

        <div className="relative max-w-[520px]">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[12.5px] font-semibold backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-300" />
            {t('auth.panelBadge')}
          </span>
          <h2 className="mt-5 text-[38px] font-bold leading-[1.08] tracking-[-0.03em] xl:text-[44px]">
            {t('auth.panelTitle1')}
            <br />
            {t('auth.panelTitle2')}
          </h2>
          <p className="mt-4 text-[16px] leading-relaxed text-white/80">
            {t('auth.panelDesc')}
          </p>

          {isLogin ? (
            <div className="mt-9 flex gap-10">
              {highlights.map((h) => (
                <div key={h.label}>
                  <p className="text-[26px] font-bold tracking-[-0.02em]">{h.value}</p>
                  <p className="mt-0.5 text-[13px] text-white/70">{h.label}</p>
                </div>
              ))}
            </div>
          ) : (
            <ul className="mt-8 space-y-3.5">
              {points.map((pt) => (
                <li key={pt} className="flex items-center gap-3 text-[15px]">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/20">
                    <Check size={13} weight="bold" />
                  </span>
                  {pt}
                </li>
              ))}
            </ul>
          )}

          <Link
            to={swap.to}
            className="group mt-10 flex items-center justify-between gap-4 rounded-2xl bg-white/10 px-5 py-4 ring-1 ring-white/25 backdrop-blur transition-colors hover:bg-white/15"
          >
            <span>
              <span className="block text-[15px] font-semibold">{swap.title}</span>
              <span className="block text-[13.5px] text-white/75">{swap.desc}</span>
            </span>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-primary-600 transition-transform group-hover:translate-x-0.5">
              <ArrowRight size={17} />
            </span>
          </Link>
        </div>
      </aside>
    </div>
  );
}

interface AuthInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon: LucideIcon;
}

/** Ô nhập có icon bên trái; type="password" tự có nút hiện/ẩn. */
export const AuthInput = React.forwardRef<HTMLInputElement, AuthInputProps>(
  ({ icon: Icon, type, className, ...props }, ref) => {
    const [show, setShow] = useState(false);
    const { t } = useTranslation();
    const isPassword = type === 'password';

    return (
      <div className="relative">
        <Icon size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-tertiary" />
        <Input
          ref={ref}
          type={isPassword && show ? 'text' : type}
          className={cn('h-12 rounded-xl pl-10 text-[15px] md:text-[15px]', isPassword && 'pr-11', className)}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? t('auth.hidePassword') : t('auth.showPassword')}
            className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-ink-tertiary transition-colors hover:text-ink-primary"
          >
            {show ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        )}
      </div>
    );
  },
);
AuthInput.displayName = 'AuthInput';

export const authLabel = 'text-[14px] font-semibold text-ink-primary';

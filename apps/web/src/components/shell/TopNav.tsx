// Khung điều hướng (R5 apple.com → R16 bố cục header catalog POD tham khảo, upgrate/hasaprint-redesign-plan.md):
// - AnnouncementBar: dải tối mỏng trên cùng (≥ md, cuộn đi theo trang).
// - GlobalNav: thanh kính mờ cao 64px, logo lớn trái, menu + chip số dư + nút CTA tối bên phải (không có ô tìm kiếm; Ctrl/⌘K vẫn mở CommandPalette).
// - LocalNav: thanh con dính bên dưới, chỉ hiện khi khu vực đang mở có menu con (vd nhóm Admin Tools).
// - MobileMenu: lớp phủ toàn màn hình, chữ lớn.
// Logic (đăng xuất, số dư, thông báo, impersonate, theme, Ctrl+K, menu theo quyền) giữ nguyên như bản cũ.
import { AnimatePresence, motion, useReducedMotion, type MotionProps } from 'framer-motion';
import { Avatar, Badge } from '@/components/compat';
import {
  ArrowUpRight,
  ChevronDown,
  Coins,
  KeyRound,
  LogIn,
  LogOut,
  Menu as MenuIcon,
  Plus,
  User,
  X,
} from '@/components/icons';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { canUseApi } from 'shared';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { PATHS } from '../../constants/paths';
import { isSellerBlockedPath, permissionMap } from '../../constants/role';
import { useAuthStore } from '@/store/authStore';
import { useNotificationsStore } from '@/store/notificationStore';
import { RepositoryRemote } from '@/services';
import { useIsMobile } from '@/hooks/useMediaQuery';
import Logo from '../../assets/images/hasaprint-logo.svg';
import LogoDark from '../../assets/images/hasaprint-logo-dark.svg';
import LogoMark from '../../assets/images/hasaprint-mark.svg';
import LogoMarkDark from '../../assets/images/hasaprint-mark-dark.svg';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn, handleAxiosError } from '@/utils';
import { validatePermission } from '@/utils/permission';
import { ImpersonatePopover, ImpersonationBanner } from './ImpersonatePopover';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useNavGroups, type NavSection } from './menuConfig';

/** Hành động dùng chung của thanh điều hướng (chuyển nguyên văn từ TopNav cũ). */
function useTopNavActions() {
  const navigate = useNavigate();
  const handleLogout = async () => {
    try {
      await RepositoryRemote.auth.logout();
      useAuthStore.getState().clearToken();
      navigate('/login');
    } catch (error) {
      handleAxiosError(error);
    }
  };
  return { handleLogout };
}

const iconBtn =
  'h-9 w-9 flex items-center justify-center rounded-full text-ink-primary/80 hover:text-ink-primary hover:bg-black/[0.05] dark:hover:bg-white/[0.08] bg-transparent border-0 cursor-pointer transition-colors';

function isSectionActive(section: NavSection, pathname: string) {
  // trang con (vd /topup/new) vẫn sáng mục cha
  const under = (path?: string) => !!path && path !== '/' && (path === pathname || pathname.startsWith(`${path}/`));
  return under(section.path) || !!section.children?.some((c) => c.path === pathname);
}

function NavItem({ section }: { section: NavSection }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isActive = isSectionActive(section, location.pathname);

  const base = cn(
    'relative flex items-center gap-1 h-16 px-3 text-[14px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors cursor-pointer bg-transparent border-0',
    isActive ? 'text-ink-primary font-semibold' : 'text-ink-primary/70 hover:text-ink-primary',
  );
  const underline = (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-x-3 bottom-[14px] h-[2px] origin-left rounded-full bg-primary-600 transition-transform duration-300 ease-out dark:bg-primary-400',
        isActive ? 'scale-x-100' : 'scale-x-0 group-hover/nav:scale-x-100 group-hover/nav:bg-black/20 dark:group-hover/nav:bg-white/25',
      )}
    />
  );
  const badgeCount = section.badge?.();

  if (section.children && section.children.length > 0) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className={cn(base, 'group group/nav outline-none')}>
            {section.label}
            {underline}
            <ChevronDown size={12} className="opacity-60 transition-transform group-data-[state=open]:rotate-180" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={4} className="min-w-[220px] rounded-2xl p-1.5">
          {section.children.map((c) => (
            <DropdownMenuItem
              key={c.path}
              onClick={() => navigate(c.path)}
              className={cn(
                'gap-2.5 cursor-pointer rounded-lg py-2 text-[13px]',
                c.path === location.pathname && 'font-semibold text-ink-primary',
              )}
            >
              {c.icon && <c.icon size={16} className="text-ink-tertiary shrink-0" />}
              <span>{c.label}</span>
              {!!c.badge?.() && <Badge count={c.badge()} size="small" className="ml-auto" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <NavLink to={section.path!} className={cn(base, 'group/nav')}>
      {section.label}
      {underline}
      {!!badgeCount && <Badge count={badgeCount} size="small" offset={[2, -2]} />}
    </NavLink>
  );
}

/** Thanh điều hướng con: tên khu vực + link con. Chỉ hiện với khu vực có menu con (không thêm link mới). */
function LocalNav({ sections }: { sections: NavSection[] }) {
  const location = useLocation();
  const section = sections.find((s) => s.children?.length && isSectionActive(s, location.pathname));
  if (!section) return null;
  return (
    <div className="sticky top-16 z-[29] glass-strong border-b border-black/[0.08] dark:border-white/[0.1]">
      <div className="mx-auto flex h-[52px] max-w-[1440px] items-center gap-6 px-4 md:px-8">
        <span className="shrink-0 text-[21px] font-semibold tracking-[-0.02em] text-ink-primary">{section.label}</span>
        <nav className="ml-auto flex min-w-0 items-center gap-5 overflow-x-auto scrollbar-none">
          {section.children!.map((c) => (
            <NavLink
              key={c.path}
              to={c.path}
              className={({ isActive }) =>
                cn(
                  'whitespace-nowrap text-[12px] transition-colors',
                  isActive ? 'font-semibold text-ink-primary' : 'text-ink-secondary hover:text-ink-primary',
                )
              }
            >
              {c.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}

function MobileMenu({ open, onClose, groups }: { open: boolean; onClose: () => void; groups: ReturnType<typeof useNavGroups> }) {
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  let i = 0;
  const item = (): MotionProps => {
    i += 1;
    return reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: -8 },
          animate: { opacity: 1, y: 0 },
          transition: { delay: 0.04 * i, duration: 0.3, ease: [0.28, 0.11, 0.32, 1] as [number, number, number, number] },
        };
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="mobile-menu"
          className="fixed inset-x-0 bottom-0 top-16 z-[60] overflow-y-auto bg-surface-base/95 px-8 pb-12 pt-6 backdrop-blur-xl"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
        >
          <nav className="flex flex-col gap-8">
            {groups.map((group) => (
              <div key={group.key} className="flex flex-col gap-1">
                <motion.p {...item()} className="mb-1 text-[12px] font-medium text-ink-tertiary">
                  {group.label}
                </motion.p>
                {group.sections.map((s) =>
                  s.children && s.children.length > 0 ? (
                    <div key={s.key} className="flex flex-col gap-1">
                      <motion.span {...item()} className="text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink-primary">
                        {s.label}
                      </motion.span>
                      {s.children.map((c) => (
                        <motion.div key={c.path} {...item()}>
                          <NavLink
                            to={c.path}
                            onClick={onClose}
                            className={({ isActive }) =>
                              cn('flex items-center gap-2 py-1 text-[17px]', isActive ? 'font-semibold text-ink-primary' : 'text-ink-secondary')
                            }
                          >
                            {c.label}
                            {!!c.badge?.() && <Badge count={c.badge()} size="small" />}
                          </NavLink>
                        </motion.div>
                      ))}
                    </div>
                  ) : (
                    <motion.div key={s.key} {...item()}>
                      <NavLink
                        to={s.path!}
                        onClick={onClose}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-2 text-[28px] font-semibold leading-tight tracking-[-0.02em]',
                            isActive ? 'text-primary-600 dark:text-primary-400' : 'text-ink-primary',
                          )
                        }
                      >
                        {s.label}
                        {!!s.badge?.() && <Badge count={s.badge()} size="small" />}
                      </NavLink>
                    </motion.div>
                  ),
                )}
              </div>
            ))}
          </nav>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function TopNav() {
  const location = useLocation();
  const isMobile = useIsMobile();
  const { profile } = useAuthStore();
  const { unseen } = useNotificationsStore();
  const { handleLogout } = useTopNavActions();
  const { t } = useTranslation();

  const [mobileOpen, setMobileOpen] = useState(false);

  const groups = useNavGroups(profile, unseen);
  const sections = groups.flatMap((g) => g.sections);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const balance = profile?.balance ?? 0;
  const isDebt = balance < 0;

  // Nút CTA tối (nằm trái chip số dư): Create order (→ trang Import order) nếu được phép, không thì Catalog; chưa đăng nhập → Login (đang ở trang Login → Sign up)
  const canImport =
    !!profile &&
    validatePermission(permissionMap[PATHS.IMPORT_ORDER] ?? []) &&
    !isSellerBlockedPath(profile, PATHS.IMPORT_ORDER);
  const guestCta =
    location.pathname === PATHS.LOGIN ? { to: PATHS.REGISTER, label: t('topNav.signUp') } : { to: PATHS.LOGIN, label: t('topNav.login') };
  const cta = !profile
    ? guestCta
    : canImport
      ? { to: PATHS.IMPORT_ORDER, label: t('topNav.createOrder') }
      : { to: PATHS.CATALOG, label: t('nav.catalog') };

  return (
    <>
      <div className="hidden bg-[#1d1d1f] md:block">
        <p className="mx-auto max-w-[1440px] truncate px-8 py-2 text-center text-[12.5px] font-medium tracking-[-0.005em] text-white/80">
          {t('topNav.announcement')}
        </p>
      </div>
      <header className="sticky top-0 z-topBar glass-strong border-b border-black/[0.08] dark:border-white/[0.1]">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 md:px-8">
          <Link to={profile ? '/' : PATHS.CATALOG} className="flex shrink-0 items-center" aria-label="HasaPrint">
            <img src={isMobile ? LogoMark : Logo} alt="HasaPrint" className={cn('w-auto select-none dark:hidden', isMobile ? 'h-9' : 'h-10')} />
            <img src={isMobile ? LogoMarkDark : LogoDark} alt="HasaPrint" className={cn('hidden w-auto select-none dark:block', isMobile ? 'h-9' : 'h-10')} />
          </Link>

          {!isMobile && (
            <nav className="ml-auto flex min-w-0 items-center justify-end overflow-x-auto scrollbar-none">
              {sections.map((s) => (
                <NavItem key={s.key} section={s} />
              ))}
            </nav>
          )}

          <div className={cn('flex shrink-0 items-center gap-1', isMobile && 'ml-auto')}>
            {(!profile || !isMobile) && (
              <Link
                to={cta.to}
                className="group mr-1.5 flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1d1d1f] px-5 text-[14px] font-semibold text-white transition-all duration-300 hover:bg-primary-600 hover:shadow-pop dark:bg-white dark:text-[#1d1d1f] dark:hover:bg-primary-400"
              >
                {!profile && <LogIn size={15} />}
                {cta.label}
                <ArrowUpRight size={14} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            )}

            {profile && (
              <Link
                to={PATHS.TOPUPS}
                title={isDebt ? t('topNav.owedTitle', { amount: `$${Math.abs(balance).toFixed(2)}` }) : t('topNav.topUp')}
                className={cn(
                  'group mx-1 flex h-10 items-center gap-2 rounded-full border py-1 pl-1 pr-1 transition-all duration-300 hover:shadow-card',
                  isDebt
                    ? 'border-[#FF3B30]/25 bg-[#FF3B30]/[0.06] hover:border-[#FF3B30]/40'
                    : 'border-black/[0.08] bg-surface-raised hover:border-primary-300 dark:border-white/[0.12]',
                )}
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]',
                    isDebt ? 'bg-gradient-to-br from-[#FF6961] to-[#D70015]' : 'bg-gradient-to-br from-[#5AB0FF] to-[#0060D0]',
                  )}
                >
                  <Coins size={16} weight="fill" />
                </span>
                <span className="flex flex-col leading-none">
                  <span className={cn('hidden text-[10.5px] font-medium sm:block', isDebt ? 'text-[#D70015]/80 dark:text-[#FF6961]/80' : 'text-ink-tertiary')}>
                    {isDebt ? t('topNav.owed') : t('topNav.balance')}
                  </span>
                  <span
                    className={cn(
                      'text-[13.5px] font-semibold tabular-nums sm:mt-1',
                      isDebt ? 'text-[#D70015] dark:text-[#FF6961]' : 'text-ink-primary',
                    )}
                  >
                    {isDebt ? `-$${Math.abs(balance).toFixed(2)}` : `$${balance.toFixed(2)}`}
                  </span>
                </span>
                <span
                  className={cn(
                    'ml-0.5 hidden h-7 w-7 items-center justify-center rounded-full transition-colors sm:flex',
                    isDebt
                      ? 'bg-[#FF3B30]/10 text-[#D70015] group-hover:bg-[#FF3B30] group-hover:text-white dark:text-[#FF6961]'
                      : 'bg-primary-50 text-primary-600 group-hover:bg-primary-600 group-hover:text-white dark:bg-primary-400/15 dark:text-primary-400',
                  )}
                >
                  <Plus size={14} weight="bold" />
                </span>
              </Link>
            )}

            <LanguageSwitcher />

            <ImpersonatePopover />

            {profile && (
              <>
                {canUseApi(profile) && (
                  <Link
                    to={PATHS.ACCOUNT_API_KEYS}
                    title={t('topNav.apiKeys')}
                    aria-label={t('topNav.apiKeys')}
                    className={cn(
                      iconBtn,
                      location.pathname === PATHS.ACCOUNT_API_KEYS && 'bg-black/[0.05] dark:bg-white/[0.08]',
                    )}
                  >
                    <KeyRound size={18} />
                  </Link>
                )}
                <Link
                  to={PATHS.ACCOUNT}
                  title={profile.fullName || profile.email}
                  aria-label={t('topNav.account')}
                  className={cn(
                    'ml-1 flex h-10 min-w-0 items-center gap-2 rounded-full p-1 transition-colors hover:bg-black/[0.05] lg:pr-3.5 dark:hover:bg-white/[0.08]',
                    location.pathname === PATHS.ACCOUNT && 'bg-black/[0.05] dark:bg-white/[0.08]',
                  )}
                >
                  {profile.avatar?.url || profile.googleAvatarUrl ? (
                    <Avatar src={profile.avatar?.url || profile.googleAvatarUrl} size={32} className="shrink-0" />
                  ) : (
                    <Avatar size={32} className="flex shrink-0 items-center justify-center bg-primary-50 text-primary-600 dark:bg-primary-500/20 dark:text-primary-300" icon={<User size={15} />} />
                  )}
                  <span className="hidden max-w-[8.5rem] truncate text-[14px] font-medium text-ink-primary lg:block xl:max-w-[11rem]">
                    {profile.fullName || profile.email}
                  </span>
                </Link>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button
                      type="button"
                      className={cn(iconBtn, 'hover:text-[#D70015] dark:hover:text-[#FF6961]')}
                      aria-label={t('topNav.signOut')}
                      title={t('topNav.signOut')}
                    >
                      <LogOut size={18} />
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="max-w-[400px]">
                    <AlertDialogHeader>
                      <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-full bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF6961]">
                        <LogOut size={20} />
                      </span>
                      <AlertDialogTitle>{t('topNav.signOutTitle')}</AlertDialogTitle>
                      <AlertDialogDescription>{t('topNav.signOutDescription')}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel className="rounded-full">{t('common.cancel')}</AlertDialogCancel>
                      <AlertDialogAction onClick={handleLogout} className="rounded-full !bg-none bg-[#FF3B30] text-white shadow-none hover:bg-[#D70015]">
                        {t('topNav.signOut')}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}

            {isMobile && (
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className={iconBtn}
                aria-label={mobileOpen ? t('topNav.closeMenu') : t('topNav.openMenu')}
                aria-expanded={mobileOpen}
              >
                {mobileOpen ? <X size={18} /> : <MenuIcon size={18} />}
              </button>
            )}
          </div>
        </div>
      </header>

      <LocalNav sections={sections} />
      <ImpersonationBanner />
      <MobileMenu open={mobileOpen} onClose={() => setMobileOpen(false)} groups={groups} />
    </>
  );
}

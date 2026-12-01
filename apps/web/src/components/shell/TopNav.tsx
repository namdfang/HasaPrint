// Khung điều hướng (R5 apple.com → R16 bố cục header catalog POD tham khảo, upgrate/hasaprint-redesign-plan.md):
// - AnnouncementBar: dải tối mỏng trên cùng (≥ md, cuộn đi theo trang).
// - GlobalNav: thanh kính mờ cao 64px, logo lớn trái, menu + ô tìm kiếm viên thuốc + nút CTA tối bên phải.
// - LocalNav: thanh con dính bên dưới, chỉ hiện khi khu vực đang mở có menu con (vd nhóm Admin Tools).
// - MobileMenu: lớp phủ toàn màn hình, chữ lớn.
// Logic (đăng xuất, số dư, thông báo, impersonate, theme, Ctrl+K, menu theo quyền) giữ nguyên như bản cũ.
import { AnimatePresence, motion, useReducedMotion, type MotionProps } from 'framer-motion';
import { Avatar, Badge, Drawer, Popover } from '@/components/compat';
import {
  ArrowUpRight,
  Bell,
  ChevronDown,
  LogIn,
  LogOut,
  Menu as MenuIcon,
  Moon,
  Search,
  Sun,
  TrendingDown,
  User,
  Wallet,
  X,
} from '@/components/icons';
import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { PATHS } from '../../constants/paths';
import { isSellerBlockedPath, permissionMap } from '../../constants/role';
import { useAuthStore } from '@/store/authStore';
import { useCommandStore } from '@/store/commandStore';
import { useNotificationsStore } from '@/store/notificationStore';
import { useThemeStore } from '@/store/themeStore';
import { RepositoryRemote } from '@/services';
import { useIsMobile } from '@/hooks/useMediaQuery';
import NotificationPopUp from '../notifications/NotificationPopUp';
import Logo from '../../assets/images/hasaprint-logo.svg';
import LogoDark from '../../assets/images/hasaprint-logo-dark.svg';
import LogoMark from '../../assets/images/hasaprint-mark.svg';
import LogoMarkDark from '../../assets/images/hasaprint-mark-dark.svg';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn, handleAxiosError } from '@/utils';
import { validatePermission } from '@/utils/permission';
import { ImpersonatePopover, ImpersonationBanner } from './ImpersonatePopover';
import { useNavGroups, type NavSection } from './menuConfig';

function useIsMac() {
  const [isMac, setIsMac] = useState(false);
  useEffect(() => {
    setIsMac(/Mac|iPhone|iPod|iPad/i.test(navigator.platform));
  }, []);
  return isMac;
}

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

const ANNOUNCEMENT = 'Print on demand · Made & shipped in the USA · No inventory, no minimums';

const iconBtn =
  'h-9 w-9 flex items-center justify-center rounded-full text-ink-primary/80 hover:text-ink-primary hover:bg-black/[0.05] dark:hover:bg-white/[0.08] bg-transparent border-0 cursor-pointer transition-colors';

function isSectionActive(section: NavSection, pathname: string) {
  return section.path === pathname || !!section.children?.some((c) => c.path === pathname);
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
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useIsMobile();
  const isMac = useIsMac();
  const { profile } = useAuthStore();
  const { unseen } = useNotificationsStore();
  const { mode, toggleMode } = useThemeStore();
  const setCommandOpen = useCommandStore((s) => s.setOpen);
  const { handleLogout } = useTopNavActions();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const groups = useNavGroups(profile, unseen);
  const sections = groups.flatMap((g) => g.sections);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const balance = profile?.balance ?? 0;
  const isDebt = balance < 0;

  // Nút CTA tối: Import orders nếu được phép, không thì Catalog; chưa đăng nhập → Login
  const canImport =
    !!profile &&
    validatePermission(permissionMap[PATHS.IMPORT_ORDER] ?? []) &&
    !isSellerBlockedPath(profile.role?.name, PATHS.IMPORT_ORDER);
  const cta = !profile
    ? { to: PATHS.LOGIN, label: 'Login' }
    : canImport
      ? { to: PATHS.IMPORT_ORDER, label: 'Import orders' }
      : { to: PATHS.CATALOG, label: 'Catalog' };
  const showCta = !(cta.to === PATHS.LOGIN && location.pathname === PATHS.LOGIN);

  return (
    <>
      <div className="hidden bg-[#1d1d1f] md:block">
        <p className="mx-auto max-w-[1440px] truncate px-8 py-2 text-center text-[12.5px] font-medium tracking-[-0.005em] text-white/80">
          {ANNOUNCEMENT}
        </p>
      </div>
      <header className="sticky top-0 z-topBar glass-strong border-b border-black/[0.08] dark:border-white/[0.1]">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 md:px-8">
          <Link to={profile ? '/' : PATHS.CATALOG} className="flex shrink-0 items-center" aria-label="HasaPrint">
            <img src={isMobile ? LogoMark : Logo} alt="HasaPrint" className={cn('w-auto select-none dark:hidden', isMobile ? 'h-7' : 'h-[28px]')} />
            <img src={isMobile ? LogoMarkDark : LogoDark} alt="HasaPrint" className={cn('hidden w-auto select-none dark:block', isMobile ? 'h-7' : 'h-[28px]')} />
          </Link>

          {!isMobile && (
            <nav className="ml-auto flex min-w-0 items-center justify-end overflow-x-auto scrollbar-none">
              {sections.map((s) => (
                <NavItem key={s.key} section={s} />
              ))}
            </nav>
          )}

          <div className={cn('flex shrink-0 items-center gap-1', isMobile && 'ml-auto')}>
            {profile && (
              <>
                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  className="mx-1 hidden h-10 w-[200px] cursor-pointer items-center gap-2 rounded-full border border-black/[0.08] bg-surface-raised px-4 text-left text-[13.5px] text-ink-tertiary transition-all duration-300 hover:border-primary-300 hover:shadow-card dark:border-white/[0.12] xl:flex"
                  aria-label="Search"
                >
                  <Search size={16} className="shrink-0" />
                  <span className="flex-1 truncate">Search</span>
                  <kbd className="rounded-md bg-black/[0.05] px-1.5 py-0.5 font-sans text-[11px] text-ink-tertiary dark:bg-white/[0.1]">
                    {isMac ? '⌘K' : 'Ctrl K'}
                  </kbd>
                </button>
                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  className={cn(iconBtn, 'xl:hidden')}
                  aria-label="Search"
                  title={isMac ? 'Search (⌘K)' : 'Search (Ctrl K)'}
                >
                  <Search size={18} />
                </button>
              </>
            )}

            {profile && (
              <Link
                to={PATHS.TOPUPS}
                title={isDebt ? `Đang nợ $${Math.abs(balance).toFixed(2)}` : 'Top up'}
                className={cn(
                  'mx-1 flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold tabular-nums transition-colors',
                  isDebt
                    ? 'bg-[#FF3B30]/10 text-[#D70015] hover:bg-[#FF3B30]/15 dark:text-[#FF6961]'
                    : 'bg-black/[0.05] text-ink-primary hover:bg-black/[0.08] dark:bg-white/[0.1] dark:hover:bg-white/[0.15]',
                )}
              >
                {isDebt ? <TrendingDown size={14} /> : <Wallet size={14} className="text-primary-600 dark:text-primary-400" />}
                {isDebt ? `-$${Math.abs(balance).toFixed(2)}` : `$${balance.toFixed(2)}`}
              </Link>
            )}

            <ImpersonatePopover />

            {!profile ? null : isMobile ? (
              <>
                <button type="button" onClick={() => setNotifOpen(true)} className={iconBtn} aria-label="Notifications">
                  <Badge count={unseen} size="small" offset={[4, -4]}>
                    <Bell size={17} />
                  </Badge>
                </button>
                <Drawer
                  title="Notifications"
                  placement="right"
                  width="min(92vw, 380px)"
                  open={notifOpen}
                  onClose={() => setNotifOpen(false)}
                >
                  <NotificationPopUp isPopup />
                </Drawer>
              </>
            ) : (
              <Popover content={<NotificationPopUp isPopup />} trigger="click" placement="bottomRight" overlayClassName="hasaprint-popover">
                <button type="button" className={iconBtn} aria-label="Notifications">
                  <Badge count={unseen} size="small" offset={[4, -4]}>
                    <Bell size={17} />
                  </Badge>
                </button>
              </Popover>
            )}

            <button type="button" onClick={toggleMode} className={iconBtn} aria-label="Toggle theme">
              {mode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            {showCta && (!profile || !isMobile) && (
              <Link
                to={cta.to}
                className="group ml-1.5 flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1d1d1f] px-5 text-[14px] font-semibold text-white transition-all duration-300 hover:bg-primary-600 hover:shadow-pop dark:bg-white dark:text-[#1d1d1f] dark:hover:bg-primary-400"
              >
                {!profile && <LogIn size={15} />}
                {cta.label}
                <ArrowUpRight size={14} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            )}

            {profile && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="ml-1 rounded-full border-0 bg-transparent p-0 outline-none cursor-pointer" aria-label="Account menu">
                    {profile?.avatar?.url ? (
                      <Avatar src={profile.avatar.url} size={34} />
                    ) : (
                      <Avatar size={34} className="flex items-center justify-center bg-primary-50 text-primary-600 dark:bg-primary-500/20 dark:text-primary-300" icon={<User size={15} />} />
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={8} className="min-w-[240px] rounded-2xl p-1.5">
                  <DropdownMenuLabel className="px-2.5 py-2 font-normal">
                    <p className="truncate text-[14px] font-semibold text-ink-primary">{profile?.fullName}</p>
                    <p className="truncate text-[12px] text-ink-tertiary">
                      {profile?.role?.name}
                      {profile?.email ? ` · ${profile.email}` : ''}
                    </p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="cursor-pointer gap-2.5 rounded-lg py-2 text-[13px]" onClick={() => navigate('/account')}>
                    <User size={16} className="text-ink-tertiary" />
                    Account
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer gap-2.5 rounded-lg py-2 text-[13px] text-[#D70015] focus:text-[#D70015] dark:text-[#FF6961] dark:focus:text-[#FF6961]"
                    onClick={handleLogout}
                  >
                    <LogOut size={16} />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {isMobile && (
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className={iconBtn}
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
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

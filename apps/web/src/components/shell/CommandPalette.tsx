import { Command } from 'cmdk';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  Clock,
  LogOut,
  Moon,
  Package,
  Search,
  Settings,
  Sun,
} from '@/components/icons';
import React, { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { useCommandStore } from '@/store/commandStore';
import { RepositoryRemote } from '@/services';
import { useNotificationsStore } from '@/store/notificationStore';
import { useThemeStore } from '@/store/themeStore';
import { useNavGroups, flattenNav } from './menuConfig';

const RECENT_KEY = 'hasaprint.command.recent';
const MAX_RECENT = 4;

function getRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
  } catch {
    return [];
  }
}

function pushRecent(path: string) {
  const list = getRecent().filter((p) => p !== path);
  list.unshift(path);
  localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT)));
}

export function CommandPalette() {
  const { open, setOpen } = useCommandStore();
  const navigate = useNavigate();
  const { profile } = useAuthStore();
  const { unseen } = useNotificationsStore();
  const { mode, toggleMode } = useThemeStore();
  const [value, setValue] = React.useState('');

  const groups = useNavGroups(profile, unseen);
  const flat = useMemo(() => flattenNav(groups), [groups]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        useCommandStore.getState().toggle();
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  useEffect(() => {
    if (!open) setValue('');
  }, [open]);

  const runNav = (path: string) => {
    pushRecent(path);
    navigate(path);
    setOpen(false);
  };

  const recentPaths = getRecent();
  const recentItems = recentPaths
    .map((p) => flat.find((f) => f.path === p))
    .filter(Boolean) as typeof flat;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-palette flex items-start justify-center p-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <div
            className="absolute inset-0 bg-black/20 dark:bg-black/50 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />

          <motion.div
            className="relative w-full max-w-[640px]"
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
          >
            <Command
              label="Command Palette"
              className="rounded-[22px] overflow-hidden bg-white/80 dark:bg-[#1C1C1E]/80 backdrop-blur-2xl backdrop-saturate-[1.8] border border-black/[0.06] dark:border-white/10 shadow-modal"
              loop
            >
              <div className="flex items-center gap-3 px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08]">
                <Search size={22} className="text-ink-tertiary shrink-0" />
                <Command.Input
                  value={value}
                  onValueChange={setValue}
                  placeholder="Search pages, orders, actions..."
                  className="flex-1 bg-transparent outline-none border-none shadow-none focus:outline-none focus:ring-0 text-[20px] tracking-[-0.01em] text-ink-primary placeholder:text-ink-tertiary"
                  autoFocus
                />
                <kbd className="hidden sm:inline-flex h-5 items-center gap-0.5 px-1.5 rounded-md bg-black/[0.05] dark:bg-white/[0.1] text-[10px] text-ink-tertiary font-medium">
                  ESC
                </kbd>
              </div>

              <Command.List className="max-h-[60vh] overflow-y-auto p-2">
                <Command.Empty className="py-12 text-center text-sm text-ink-tertiary">
                  No results for &quot;{value}&quot;
                </Command.Empty>

                {recentItems.length > 0 && !value && (
                  <Command.Group heading="Recent" className="cmdk-group">
                    {recentItems.map((item) => (
                      <CommandItem
                        key={`recent-${item.key}`}
                        icon={<Clock size={16} />}
                        label={item.label}
                        onSelect={() => runNav(item.path)}
                      />
                    ))}
                  </Command.Group>
                )}

                {groups.map((group) => (
                  <Command.Group
                    key={group.key}
                    heading={group.label}
                    className="cmdk-group"
                  >
                    {group.sections.map((section) => {
                      if (section.children && section.children.length > 0) {
                        return section.children.map((child) => {
                          const Icon = child.icon || section.icon;
                          return (
                            <CommandItem
                              key={child.key}
                              icon={<Icon size={16} />}
                              label={child.label}
                              hint={section.label}
                              onSelect={() => runNav(child.path)}
                            />
                          );
                        });
                      }
                      const Icon = section.icon;
                      return (
                        <CommandItem
                          key={section.key}
                          icon={<Icon size={16} />}
                          label={section.label}
                          onSelect={() => section.path && runNav(section.path)}
                        />
                      );
                    })}
                  </Command.Group>
                ))}

                <Command.Group heading="Actions" className="cmdk-group">
                  <CommandItem
                    icon={mode === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                    label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                    onSelect={() => {
                      toggleMode();
                      setOpen(false);
                    }}
                  />
                  <CommandItem
                    icon={<Bell size={16} />}
                    label="Go to Notifications"
                    hint={unseen > 0 ? `${unseen} unread` : undefined}
                    onSelect={() => runNav('/notifications')}
                  />
                  <CommandItem
                    icon={<Settings size={16} />}
                    label="Account Settings"
                    onSelect={() => runNav('/account')}
                  />
                  <CommandItem
                    icon={<LogOut size={16} />}
                    label="Sign out"
                    onSelect={async () => {
                      setOpen(false);
                      try {
                        await RepositoryRemote.auth.logout();
                      } finally {
                        useAuthStore.getState().clearToken();
                        navigate('/login');
                      }
                    }}
                  />
                </Command.Group>
              </Command.List>

              <div className="flex items-center justify-between px-4 py-2.5 border-t border-black/[0.06] dark:border-white/[0.08] bg-transparent text-[11px] text-ink-tertiary">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    <Package size={12} className="text-primary-500" />
                    <span className="font-medium text-ink-secondary">HasaPrint</span>
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Hint keys={['↑', '↓']} label="Navigate" />
                  <Hint keys={['↵']} label="Open" />
                  <Hint keys={['esc']} label="Close" />
                </div>
              </div>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function CommandItem({
  icon,
  label,
  hint,
  onSelect,
}: {
  icon: React.ReactNode;
  label: string;
  hint?: string;
  onSelect: () => void;
}) {
  return (
    <Command.Item
      onSelect={onSelect}
      className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm cursor-pointer aria-selected:bg-primary-50 dark:aria-selected:bg-primary-500/10 aria-selected:text-primary-700 dark:aria-selected:text-primary-300 text-ink-secondary transition-colors"
    >
      <span className="text-ink-tertiary shrink-0">{icon}</span>
      <span className="flex-1 truncate">{label}</span>
      {hint && <span className="text-xs text-ink-tertiary">{hint}</span>}
      <ArrowRight size={14} className="opacity-0 aria-selected:opacity-100 shrink-0" />
    </Command.Item>
  );
}

function Hint({ keys, label }: { keys: string[]; label: string }) {
  return (
    <span className="flex items-center gap-1">
      {keys.map((k) => (
        <kbd
          key={k}
          className="inline-flex h-4 min-w-[16px] items-center justify-center px-1 rounded border border-surface-border bg-surface-raised text-[10px] font-mono text-ink-secondary"
        >
          {k}
        </kbd>
      ))}
      <span>{label}</span>
    </span>
  );
}

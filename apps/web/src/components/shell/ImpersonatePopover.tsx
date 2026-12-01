import React from 'react';
import { LogOut, Search, ShieldAlert, UserRoundCog } from '@/components/icons';
import { RoleType } from 'shared';

import { Popover, Spin } from '@/components/compat';
import { Input } from '@/components/ui/input';

import { RepositoryRemote } from '@/services';

import { useAuthStore } from '@/store/authStore';

import { useDebounce } from '@/hooks/useDebounce';
import { handleAxiosError } from '@/utils';

interface UserRow {
  _id: string;
  fullName?: string;
  email?: string;
  role?: { name?: string };
}

// Nút + popover mạo danh (chỉ SuperAdmin, ẩn khi đang trong phiên mạo danh).
// Xác nhận → BE cấp token thật của user đích → swap token, giữ lại phiên SuperAdmin để thoát.
export function ImpersonatePopover() {
  const profile = useAuthStore((state) => state.profile);
  const impersonator = useAuthStore((state) => state.impersonator);
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [users, setUsers] = React.useState<UserRow[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [pendingUser, setPendingUser] = React.useState<UserRow | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const debouncedSearch = useDebounce(search, 400);

  const isSuperAdmin = profile?.role?.name === RoleType.SuperAdmin;

  React.useEffect(() => {
    if (!open || !debouncedSearch.trim()) {
      setUsers([]);
      return;
    }
    (async () => {
      try {
        setLoading(true);
        const resp = await RepositoryRemote.users.getUsers(
          `?page=1&limit=20&order=desc&search=${encodeURIComponent(debouncedSearch.trim())}`,
        );
        setUsers((resp?.data?.data ?? []).filter((u: UserRow) => u._id !== profile?._id));
      } catch (error) {
        handleAxiosError(error);
      } finally {
        setLoading(false);
      }
    })();
  }, [debouncedSearch, open]);

  if (!isSuperAdmin || impersonator) return null;

  const handleImpersonate = async (target: UserRow) => {
    try {
      setSubmitting(true);
      const resp = await RepositoryRemote.auth.impersonate(target._id);
      const data = resp?.data;
      if (!data?.accessToken) return;

      const state = useAuthStore.getState();
      state.setImpersonator({
        token: state.token!,
        tokenExpiredAt: state.tokenExpiredAt,
        fullName: state.profile?.fullName,
      });
      state.setToken(data.accessToken);
      state.setTokenExpiredAt(Date.now() + 24 * 60 * 60 * 1000);
      state.setProfile(data.user);
      // Reload toàn bộ app để mọi store/data nạp lại theo user mới
      window.location.href = '/';
    } catch (error) {
      handleAxiosError(error);
      setSubmitting(false);
    }
  };

  const content = (
    <div className="w-[340px]">
      <p className="text-[15px] font-semibold text-ink-primary">Mạo danh tài khoản</p>
      <p className="mt-0.5 mb-3 text-[12.5px] text-ink-tertiary truncate">
        Đang truy cập: {profile?.fullName} — {profile?.email}
      </p>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-tertiary" />
        <Input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPendingUser(null);
          }}
          placeholder="Tìm theo tên hoặc email..."
          className="pl-9"
        />
      </div>

      <Spin spinning={loading}>
        <div className="mt-2 max-h-[300px] overflow-y-auto">
          {!debouncedSearch.trim() ? (
            <p className="py-6 text-center text-[13px] text-ink-tertiary">Gõ tên hoặc email để tìm tài khoản.</p>
          ) : users.length === 0 && !loading ? (
            <p className="py-6 text-center text-[13px] text-ink-tertiary">Không tìm thấy tài khoản nào.</p>
          ) : (
            users.map((u) => (
              <div key={u._id} className="border-b border-black/[0.06] dark:border-white/[0.08] last:border-0">
                <button
                  type="button"
                  onClick={() => setPendingUser(pendingUser?._id === u._id ? null : u)}
                  className="w-full flex items-center justify-between gap-2 px-2 py-2 rounded-lg text-left bg-transparent border-0 cursor-pointer hover:bg-surface-subtle transition-colors"
                >
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-ink-primary truncate">
                      {u.fullName || u.email}
                    </span>
                    <span className="block text-[12px] text-ink-tertiary truncate">{u.email}</span>
                  </span>
                  {u.role?.name && (
                    <span className="shrink-0 rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-ink-secondary">
                      {u.role.name}
                    </span>
                  )}
                </button>
                {pendingUser?._id === u._id && (
                  <div className="flex items-center justify-between gap-2 px-2 pb-2">
                    <span className="text-[12px] text-ink-secondary">
                      Vào tài khoản <b>{u.fullName || u.email}</b>?
                    </span>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleImpersonate(u)}
                      className="shrink-0 rounded-full bg-primary-600 hover:bg-primary-500 px-3 py-1 text-[12px] font-semibold text-white border-0 cursor-pointer disabled:opacity-60"
                    >
                      {submitting ? 'Đang vào...' : 'Xác nhận'}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Spin>
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      placement="bottomRight"
      overlayClassName="hasaprint-popover"
      open={open}
      onOpenChange={(v: boolean) => {
        setOpen(v);
        if (!v) setPendingUser(null);
      }}
    >
      <button
        type="button"
        className="h-8 w-8 flex items-center justify-center rounded-full text-ink-primary/80 hover:text-ink-primary hover:bg-black/[0.05] dark:hover:bg-white/[0.08] bg-transparent border-0 cursor-pointer transition-colors"
        aria-label="Impersonate user"
        title="Mạo danh tài khoản"
      >
        <UserRoundCog size={18} />
      </button>
    </Popover>
  );
}

// Banner vàng khi đang mạo danh — bấm Thoát để khôi phục phiên SuperAdmin gốc (không cần login lại)
export function ImpersonationBanner() {
  const impersonator = useAuthStore((state) => state.impersonator);
  const profile = useAuthStore((state) => state.profile);

  if (!impersonator) return null;

  const handleExit = () => {
    const state = useAuthStore.getState();
    const snapshot = state.impersonator;
    if (!snapshot) return;

    if (snapshot.tokenExpiredAt <= Date.now()) {
      // Phiên SuperAdmin gốc đã hết hạn → về login
      state.clearToken();
      return;
    }

    state.setImpersonator(null);
    state.setToken(snapshot.token);
    state.setTokenExpiredAt(snapshot.tokenExpiredAt);
    window.location.href = '/';
  };

  return (
    <div className="sticky top-16 z-[29] flex items-center justify-center gap-2.5 bg-[#FF9F0A] px-4 py-1.5 text-[13px] font-semibold text-[#1D1D1F]">
      <ShieldAlert size={15} className="shrink-0" />
      <span className="truncate">
        Đang mạo danh: {profile?.fullName} ({profile?.email})
      </span>
      <button
        type="button"
        onClick={handleExit}
        className="shrink-0 flex items-center gap-1 rounded-full bg-[#1D1D1F] px-3 py-1 text-[12px] font-semibold text-white border-0 cursor-pointer hover:opacity-90"
      >
        <LogOut size={13} />
        Thoát{impersonator.fullName ? ` về ${impersonator.fullName}` : ''}
      </button>
    </div>
  );
}

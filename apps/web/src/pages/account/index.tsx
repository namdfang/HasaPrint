import React, { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';

import {
  Camera,
  ExternalLink,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Send,
  User as UserIcon,
} from '@/components/icons';

import { Button, DatePicker, Radio } from '@/components/compat';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

import { canUseApi, ImageType, RoleType } from 'shared';

import { PATHS } from '@/constants/paths';

import { useAuthStore } from '@/store/authStore';

import { RepositoryRemote } from '@/services';

import ChangePasswordModal from '@/components/users/ChangePasswordModal';

import { cn, handleAxiosError } from '@/utils';

const accountSchema = z.object({
  fullName: z.string().optional(),
  email: z.string().optional(),
  birthday: z.any().optional(),
  gender: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  teleBotToken: z.string().optional(),
  teleChannelId: z.string().optional(),
});

type AccountValues = z.infer<typeof accountSchema>;

const TELEGRAM_SECTION_ENABLED = false;

interface UploadedAvatar {
  _id?: string;
  url: string;
}

interface SectionProps {
  title: string;
  description: string;
  className?: string;
  children: React.ReactNode;
}

function Section({ title, description, className, children }: SectionProps) {
  return (
    <section className={cn('rounded-[22px] bg-surface-raised p-6 shadow-card md:p-7', className)}>
      <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-primary">{title}</h2>
      <p className="mt-1 text-[13.5px] text-ink-tertiary">{description}</p>
      <div className="mt-5 flex flex-col gap-4">{children}</div>
    </section>
  );
}

function IconInput({ icon, className, ...props }: React.ComponentProps<typeof Input> & { icon: React.ReactNode }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-tertiary">{icon}</span>
      <Input className={cn('h-11 rounded-xl pl-10', className)} {...props} />
    </div>
  );
}

const Account: React.FC = () => {
  const { loading, profile, setLoading, setProfile } = useAuthStore();
  const [avatar, setAvatar] = useState<UploadedAvatar | undefined>(profile?.avatar);
  const [uploading, setUploading] = useState(false);
  const [avatarDirty, setAvatarDirty] = useState(false);
  const [openChangePassword, setOpenChangePassword] = useState(profile?.forcePassChange || false);
  const fileRef = useRef<HTMLInputElement>(null);

  const form = useForm<AccountValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: profile ?? {},
  });

  useEffect(() => {
    if (profile) form.reset(profile);
  }, [profile]);

  // Tạm ẩn khối Telegram (07/12/2026) — bật lại bằng TELEGRAM_SECTION_ENABLED
  const canEditTelegram =
    TELEGRAM_SECTION_ENABLED &&
    !!profile?.role &&
    [RoleType.Admin, RoleType.SuperAdmin, RoleType.SellerManager].includes(profile.role.name);
  const avatarUrl = avatar?.url || profile?.googleAvatarUrl;
  const displayName = profile?.fullName || profile?.email || '';

  const onFinish = async (values: AccountValues) => {
    setLoading(true);
    try {
      await RepositoryRemote.auth.updateUser({
        ...values,
        birthday: values.birthday ? values.birthday.format('YYYY-MM-DD') : undefined,
        avatarId: avatar?._id,
      });
      const resp = await RepositoryRemote.auth.getMe();
      setProfile(resp.data.data);
      setAvatarDirty(false);
      toast.success('Profile updated');
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', ImageType.Avatar);

    setUploading(true);
    try {
      const resp = await RepositoryRemote.upload.uploadImage('', formData);
      setAvatar(resp.data.data);
      setAvatarDirty(true);
      toast.success('Photo uploaded — press Save changes to apply');
    } catch (error) {
      handleAxiosError(error);
    }
    setUploading(false);
  };

  if (!profile) return null;

  return (
    <div className="pb-10">
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-brand-deep px-6 py-8 text-white shadow-card md:px-10 md:py-10">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-white/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 h-56 w-56 rounded-full bg-[#5E5CE6]/40 blur-3xl" />

        <div className="relative flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-7">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="group relative h-24 w-24 shrink-0 cursor-pointer overflow-hidden rounded-full border-0 bg-white/20 p-0 ring-4 ring-white/30 md:h-28 md:w-28"
            aria-label="Change profile photo"
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-[36px] font-semibold">
                {displayName.charAt(0).toUpperCase() || <UserIcon size={36} />}
              </span>
            )}
            <span
              className={cn(
                'absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/45 text-[12px] font-medium opacity-0 transition-opacity group-hover:opacity-100',
                uploading && 'opacity-100',
              )}
            >
              {uploading ? <Loader2 size={22} className="animate-spin" /> : <Camera size={22} />}
              {uploading ? 'Uploading' : 'Change'}
            </span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />

          <div className="min-w-0 max-w-full">
            <p className="text-[13px] font-medium uppercase tracking-[0.08em] text-white/70">Your account</p>
            <h1 className="mt-1 break-words text-[28px] font-bold leading-[1.15] tracking-[-0.02em] md:text-[34px]">{displayName}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
              {profile.email && <span className="max-w-full truncate rounded-full bg-white/15 px-3 py-1">{profile.email}</span>}
              {profile.role?.name && <span className="rounded-full bg-white/15 px-3 py-1">{profile.role.name}</span>}
              {profile.userCode && <span className="rounded-full bg-white/15 px-3 py-1 font-mono">{profile.userCode}</span>}
            </div>
          </div>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onFinish)} autoComplete="off" className="mt-6 grid gap-5 lg:grid-cols-2">
          <Section title="Personal info" description="How you appear across HasaPrint.">
            <FormField
              control={form.control}
              name="fullName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full name</FormLabel>
                  <FormControl>
                    <IconInput icon={<UserIcon size={16} />} {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="birthday"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Birthday</FormLabel>
                    <FormControl>
                      <DatePicker className="h-11 w-full rounded-xl" value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="gender"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Gender</FormLabel>
                    <FormControl>
                      <Radio.Group value={field.value} onChange={(e) => field.onChange(e.target.value)} className="flex h-11 items-center gap-4">
                        <Radio value="Female">Female</Radio>
                        <Radio value="Male">Male</Radio>
                      </Radio.Group>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </Section>

          <Section title="Contact" description="Used for order updates and support.">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <IconInput icon={<Mail size={16} />} disabled {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone number</FormLabel>
                  <FormControl>
                    <IconInput icon={<Phone size={16} />} {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address</FormLabel>
                  <FormControl>
                    <IconInput icon={<MapPin size={16} />} {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </Section>

          <Section title="Security" description="Keep your account protected." className={cn(!canEditTelegram && 'lg:col-span-2')}>
            <div className="flex flex-col gap-4 rounded-2xl bg-surface-subtle p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-600 dark:bg-primary-400/15 dark:text-primary-400">
                  <KeyRound size={18} />
                </span>
                <div>
                  <p className="text-[14.5px] font-medium text-ink-primary">Password</p>
                  <p className="text-[13px] tracking-[0.2em] text-ink-tertiary">••••••••••</p>
                </div>
              </div>
              <Button onClick={() => setOpenChangePassword(true)} className="sm:!w-auto">
                Change password
              </Button>
            </div>
          </Section>

          {canEditTelegram && (
            <Section title="Telegram" description="Where system notifications are delivered.">
              <FormField
                control={form.control}
                name="teleBotToken"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bot token</FormLabel>
                    <FormControl>
                      <IconInput icon={<Send size={16} />} {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="teleChannelId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Channel ID</FormLabel>
                    <FormControl>
                      <IconInput icon={<Send size={16} />} {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Section>
          )}

          <div className="sticky bottom-4 z-10 flex justify-end pr-16 lg:col-span-2">
            <div className="flex items-center gap-3 rounded-full bg-surface-raised/90 p-1.5 pl-5 shadow-pop backdrop-blur">
              <span className="hidden text-[13px] text-ink-tertiary sm:inline">
                {form.formState.isDirty || avatarDirty ? 'You have unsaved changes' : 'All changes saved'}
              </span>
              <Button type="primary" htmlType="submit" loading={loading} className="!rounded-full !px-6">
                Save changes
              </Button>
            </div>
          </div>
        </form>
      </Form>

      {canUseApi(profile) && (
        <Section
          title="API"
          description="Connect your store or system to HasaPrint with the Partner API."
          className="mt-5"
        >
          <div className="flex flex-wrap gap-3">
            <Link
              to={PATHS.ACCOUNT_API_KEYS}
              className="inline-flex items-center gap-2 rounded-full bg-primary-600 px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-primary-700"
            >
              <KeyRound size={16} />
              Manage API keys
            </Link>
            <Link
              to={PATHS.DEVELOPERS}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-surface-subtle px-5 py-2.5 text-[14px] font-medium text-ink-primary transition-colors hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
            >
              <ExternalLink size={16} />
              API documentation
            </Link>
          </div>
        </Section>
      )}

      {openChangePassword && (
        <ChangePasswordModal isOpenModal={[openChangePassword, setOpenChangePassword]} modalTitle="Change Password" />
      )}
    </div>
  );
};

export default Account;

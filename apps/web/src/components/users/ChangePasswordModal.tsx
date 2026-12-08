import React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { AlertTriangle, Check, KeyRound, Lock, ShieldCheck } from '@/components/icons';

import { Button } from '@/components/compat';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';

import { PASSWORD_MIN_LENGTH } from 'shared';

import { useAuthStore } from '@/store/authStore';

import { RepositoryRemote } from '@/services';

import { AuthInput, authLabel } from '@/components/auth/AuthSplitLayout';

import { cn, handleAxiosError } from '@/utils';

const changePasswordSchema = z
  .object({
    oldPassword: z.string().min(1, 'Please enter your current password'),
    newPassword: z.string().min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`),
    newConfirmPassword: z.string().min(1, 'Please enter your new password again'),
  })
  .refine((v) => v.newPassword === v.newConfirmPassword, {
    message: 'Passwords do not match',
    path: ['newConfirmPassword'],
  });

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

interface ChangePasswordModalProps {
  modalTitle: string;
  isOpenModal: [boolean, (open: boolean) => void];
}

/** 0–4: độ dài tối thiểu, chữ hoa + thường, số, ký tự đặc biệt. */
function passwordScore(value: string): number {
  if (value.length < PASSWORD_MIN_LENGTH) return value ? 1 : 0;
  return 1 + Number(/[a-z]/.test(value) && /[A-Z]/.test(value)) + Number(/\d/.test(value)) + Number(/[^A-Za-z0-9]/.test(value));
}

const STRENGTH = [
  { label: '', color: '' },
  { label: 'Weak', color: 'bg-[#FF3B30]' },
  { label: 'Fair', color: 'bg-[#FF9F0A]' },
  { label: 'Good', color: 'bg-[#0071E3]' },
  { label: 'Strong', color: 'bg-[#34C759]' },
];

function Rule({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className={cn('flex items-center gap-2 text-[13px] transition-colors', ok ? 'text-[#248A3D] dark:text-[#30D158]' : 'text-ink-tertiary')}>
      <span
        className={cn(
          'flex h-4 w-4 items-center justify-center rounded-full transition-colors',
          ok ? 'bg-[#34C759] text-white' : 'border border-black/15 dark:border-white/20',
        )}
      >
        {ok && <Check size={10} weight="bold" />}
      </span>
      {children}
    </li>
  );
}

const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ modalTitle, isOpenModal }) => {
  const [openModal, setOpenModal] = isOpenModal;
  const { profile, setProfile } = useAuthStore();

  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { oldPassword: '', newPassword: '', newConfirmPassword: '' },
  });

  const newPassword = form.watch('newPassword');
  const confirmPassword = form.watch('newConfirmPassword');
  const score = passwordScore(newPassword);

  const onFinish = async (values: ChangePasswordValues) => {
    try {
      await RepositoryRemote.users.changePassword(values);
      toast.success('Password updated');
      if (profile) setProfile({ ...profile, forcePassChange: false });
      setOpenModal(false);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <Dialog open={openModal} onOpenChange={setOpenModal}>
      <DialogContent className="max-w-[460px] gap-0 overflow-hidden p-0 [&>button:last-child]:bg-white/20 [&>button:last-child]:text-white">
        <div className="relative overflow-hidden bg-gradient-brand-deep px-7 pb-7 pt-8 text-white">
          <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-white/15 blur-2xl" />
          <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-white/30">
            <KeyRound size={22} />
          </span>
          <DialogTitle className="relative mt-4 text-[22px] font-bold tracking-[-0.02em]">{modalTitle}</DialogTitle>
          <DialogDescription className="relative mt-1 text-[14px] text-white/80">
            Choose a strong password you don&apos;t use anywhere else.
          </DialogDescription>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFinish)} autoComplete="off" className="flex flex-col gap-4 px-7 pb-7 pt-6">
            {profile?.forcePassChange && (
              <div className="flex items-start gap-2.5 rounded-xl bg-[#FF9F0A]/10 px-3.5 py-3 text-[13px] text-[#B25000] dark:text-[#FFB340]">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                Your password was reset by an administrator. Please set a new one to continue.
              </div>
            )}

            <FormField
              control={form.control}
              name="oldPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={authLabel}>Current password</FormLabel>
                  <FormControl>
                    <AuthInput icon={Lock} type="password" autoComplete="current-password" placeholder="Enter current password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="newPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={authLabel}>New password</FormLabel>
                  <FormControl>
                    <AuthInput icon={KeyRound} type="password" autoComplete="new-password" placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`} {...field} />
                  </FormControl>
                  <div className="flex items-center gap-3 pt-1">
                    <div className="grid flex-1 grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((i) => (
                        <span
                          key={i}
                          className={cn('h-1.5 rounded-full transition-colors', i <= score ? STRENGTH[score].color : 'bg-black/[0.07] dark:bg-white/[0.1]')}
                        />
                      ))}
                    </div>
                    <span className="w-12 text-right text-[12px] font-medium text-ink-tertiary">{STRENGTH[score].label}</span>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="newConfirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={authLabel}>Confirm new password</FormLabel>
                  <FormControl>
                    <AuthInput icon={ShieldCheck} type="password" autoComplete="new-password" placeholder="Re-enter new password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <ul className="flex flex-col gap-1.5 rounded-xl bg-surface-subtle px-4 py-3">
              <Rule ok={newPassword.length >= PASSWORD_MIN_LENGTH}>At least {PASSWORD_MIN_LENGTH} characters</Rule>
              <Rule ok={/[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword)}>Upper &amp; lowercase letters (recommended)</Rule>
              <Rule ok={/\d/.test(newPassword) || /[^A-Za-z0-9]/.test(newPassword)}>A number or symbol (recommended)</Rule>
              <Rule ok={!!confirmPassword && confirmPassword === newPassword}>Passwords match</Rule>
            </ul>

            <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button onClick={() => setOpenModal(false)} className="!h-11 !rounded-full !px-5">
                Cancel
              </Button>
              <Button type="primary" htmlType="submit" loading={form.formState.isSubmitting} className="!h-11 !rounded-full !px-6">
                Update password
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default ChangePasswordModal;

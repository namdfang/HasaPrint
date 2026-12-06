import { zodResolver } from '@hookform/resolvers/zod';
import React, { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { PASSWORD_MIN_LENGTH, WELCOME_DISCOUNT_AMOUNT, WELCOME_DISCOUNT_ORDERS } from 'shared';
import { z } from 'zod';

import { ArrowLeft, ArrowRight, Gift, Lock, Mail, User, type LucideIcon } from '@/components/icons';

import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

import { PATHS } from '@/constants/paths';

import { RepositoryRemote } from '@/services';

import { AuthInput, AuthSplitLayout, authLabel } from '@/components/auth/AuthSplitLayout';
import { GOOGLE_CLIENT_ID } from '@/components/auth/authUi';
import GoogleSignInButton from '@/components/auth/GoogleSignInButton';
import TurnstileWidget, { type TurnstileWidgetHandle } from '@/components/auth/TurnstileWidget';
import { useCompleteLogin } from '@/hooks/useCompleteLogin';

import { cn, handleAxiosError } from '@/utils';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Please enter your name'),
    email: z.string().min(1, 'Please enter email!').email('Invalid email address'),
    password: z.string().min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`),
    passwordConfirm: z.string().min(1, 'Please confirm your password'),
    refCode: z.string().trim().optional(),
  })
  .refine((v) => v.password === v.passwordConfirm, { message: 'Passwords do not match', path: ['passwordConfirm'] });

type RegisterValues = z.infer<typeof registerSchema>;

const RESEND_SECONDS = 60;

type FloatFieldName = keyof RegisterValues;

function Register() {
  const [searchParams] = useSearchParams();
  const refFromLink = searchParams.get('ref') || '';
  const verifyFromLogin = searchParams.get('verify') || '';

  const [loading, setLoading] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState(verifyFromLogin);
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState('');
  const turnstileRef = useRef<TurnstileWidgetHandle>(null);
  const { completeLogin, loginWithGoogle } = useCompleteLogin();

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '', passwordConfirm: '', refCode: refFromLink },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);

    return () => clearTimeout(t);
  }, [cooldown]);

  const onSubmit = async (value: RegisterValues) => {
    try {
      setLoading(true);
      const resp = await RepositoryRemote.auth.register({
        ...value,
        refCode: value.refCode || undefined,
        turnstileToken: turnstileToken || undefined,
      });
      setVerifyEmail(resp?.data?.data?.email || value.email);
      setCode('');
      setCooldown(RESEND_SECONDS);
      toast.success('We sent a 6-digit code to your email');
    } catch (error) {
      handleAxiosError(error);
      turnstileRef.current?.reset();
    } finally {
      setLoading(false);
    }
  };

  const onVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return;
    try {
      setLoading(true);
      const resp = await RepositoryRemote.auth.verifyEmail({ email: verifyEmail, code });
      completeLogin(resp?.data);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  };

  const onResend = async () => {
    try {
      setLoading(true);
      await RepositoryRemote.auth.resendVerifyCode({ email: verifyEmail });
      setCooldown(RESEND_SECONDS);
      toast.success('If this email is waiting for verification, a new code is on its way');
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  };

  const onGoogle = async (credential: string) => {
    setLoading(true);
    await loginWithGoogle(credential, form.getValues('refCode') || undefined);
    setLoading(false);
  };


  const renderField = (
    name: FloatFieldName,
    label: string,
    icon: LucideIcon,
    placeholder: string,
    type = 'text',
    autoComplete?: string,
  ) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="space-y-2">
          <FormLabel className={authLabel}>{label}</FormLabel>
          <FormControl>
            <AuthInput
              icon={icon}
              type={type}
              placeholder={placeholder}
              autoComplete={autoComplete}
              {...field}
              value={field.value ?? ''}
            />
          </FormControl>
          <FormMessage className="text-[13px]" />
        </FormItem>
      )}
    />
  );

  return (
    <AuthSplitLayout
      mode="register"
      stepKey={verifyEmail ? 'verify' : 'form'}
      title={verifyEmail ? 'Check your email' : 'Create your seller account'}
      subtitle={
        verifyEmail ? (
          <>
            Enter the 6-digit code we sent to <span className="font-medium text-ink-primary">{verifyEmail}</span>
          </>
        ) : (
          'Just an email and password, or one click with Google. Free, no card required.'
        )
      }
    >
      {verifyEmail ? (
        <form onSubmit={onVerify} className="flex flex-col gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-primary-300">
            <Mail size={22} />
          </span>
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            placeholder="000000"
            aria-label="Verification code"
            className="h-16 rounded-xl text-center text-[28px] md:text-[28px] font-semibold tracking-[0.5em] tabular-nums placeholder:text-ink-tertiary/40"
          />
          <Button type="submit" size="lg" disabled={loading || code.length !== 6} className="w-full text-[16px] font-medium">
            {loading ? 'Verifying…' : 'Verify and continue'}
            {!loading && <ArrowRight size={18} />}
          </Button>
          <div className="flex items-center justify-between text-[14px]">
            <button
              type="button"
              onClick={() => setVerifyEmail('')}
              className="inline-flex items-center gap-1 text-ink-secondary hover:text-ink-primary"
            >
              <ArrowLeft size={14} /> Use another email
            </button>
            <button
              type="button"
              onClick={onResend}
              disabled={loading || cooldown > 0}
              className={cn(
                'font-medium text-primary-600 hover:underline dark:text-primary-400',
                (loading || cooldown > 0) && 'pointer-events-none text-ink-tertiary dark:text-ink-tertiary',
              )}
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="mb-6 flex items-center gap-3 rounded-2xl bg-primary-50 px-4 py-3 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300">
            <Gift size={20} className="shrink-0" />
            <p className="text-[14px] leading-snug">
              <span className="font-semibold">Welcome offer:</span> ${WELCOME_DISCOUNT_AMOUNT} off each of your first{' '}
              {WELCOME_DISCOUNT_ORDERS} orders.
            </p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
              {renderField('fullName', 'Full name', User, 'Your name', 'text', 'name')}
              {renderField('email', 'Email', Mail, 'you@email.com', 'email', 'email')}
              {renderField('password', 'Password', Lock, `At least ${PASSWORD_MIN_LENGTH} characters`, 'password', 'new-password')}
              {renderField('passwordConfirm', 'Confirm password', Lock, 'Type the same password again', 'password', 'new-password')}
              {renderField('refCode', 'Referral code (optional)', Gift, 'e.g. HS1234', 'text', 'off')}

              <TurnstileWidget ref={turnstileRef} onToken={setTurnstileToken} />

              <Button type="submit" size="lg" disabled={loading} className="mt-1 w-full text-[16px] font-medium">
                {loading ? 'Creating account…' : 'Create account'}
                {!loading && <ArrowRight size={18} />}
              </Button>
            </form>
          </Form>

          {GOOGLE_CLIENT_ID && (
            <>
              <div className="my-6 flex items-center gap-3 text-[13px] text-ink-tertiary">
                <span className="h-px flex-1 bg-surface-border" />
                or
                <span className="h-px flex-1 bg-surface-border" />
              </div>
              <GoogleSignInButton text="signup_with" disabled={loading} onCredential={onGoogle} />
            </>
          )}

          <p className="mt-6 hidden text-center text-[14.5px] text-ink-secondary lg:block">
            Already have an account?{' '}
            <Link to={PATHS.LOGIN} className="font-semibold text-primary-600 hover:underline dark:text-primary-400">
              Sign in
            </Link>
          </p>
        </>
      )}
    </AuthSplitLayout>
  );
}

export default Register;

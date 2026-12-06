import { zodResolver } from '@hookform/resolvers/zod';
import axios from 'axios';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { ArrowRight, Lock, Mail } from '@/components/icons';

import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';

import { PATHS } from '@/constants/paths';

import { RepositoryRemote } from '@/services';

import { AuthInput, AuthSplitLayout, authLabel } from '@/components/auth/AuthSplitLayout';
import { EMAIL_NOT_VERIFIED, GOOGLE_CLIENT_ID } from '@/components/auth/authUi';
import GoogleSignInButton from '@/components/auth/GoogleSignInButton';
import { useCompleteLogin } from '@/hooks/useCompleteLogin';

import { handleAxiosError } from '@/utils';

const loginSchema = z.object({
  email: z.string().min(1, 'Please enter email!').email('Invalid email address'),
  password: z.string().min(1, 'Please enter password!'),
});

type LoginValues = z.infer<typeof loginSchema>;

function Login() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const { completeLogin, loginWithGoogle } = useCompleteLogin();

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (value: LoginValues) => {
    try {
      setLoading(true);
      const resp = await RepositoryRemote.auth.login({ ...value, recaptchaToken: '' });
      completeLogin(resp?.data, 'Success');
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.data?.message === EMAIL_NOT_VERIFIED) {
        navigate(`${PATHS.REGISTER}?verify=${encodeURIComponent(value.email)}`);
      } else {
        handleAxiosError(error);
      }
    } finally {
      setLoading(false);
    }
  };

  const onGoogle = async (credential: string) => {
    setLoading(true);
    await loginWithGoogle(credential);
    setLoading(false);
  };

  return (
    <AuthSplitLayout
      mode="login"
      title="Sign in to HasaPrint"
      subtitle="Manage your orders, stores and fulfillment — all in one place."
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormLabel className={authLabel}>Email</FormLabel>
                <FormControl>
                  <AuthInput icon={Mail} type="email" placeholder="you@email.com" autoComplete="username" {...field} />
                </FormControl>
                <FormMessage className="text-[13px]" />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem className="space-y-2">
                <FormLabel className={authLabel}>Password</FormLabel>
                <FormControl>
                  <AuthInput
                    icon={Lock}
                    type="password"
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    {...field}
                  />
                </FormControl>
                <FormMessage className="text-[13px]" />
              </FormItem>
            )}
          />

          <Button type="submit" size="lg" disabled={loading} className="mt-1 w-full text-[16px] font-medium">
            {loading ? 'Signing in…' : 'Sign in'}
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
          <GoogleSignInButton text="signin_with" disabled={loading} onCredential={onGoogle} />
        </>
      )}

      <p className="mt-6 hidden text-center text-[14.5px] text-ink-secondary lg:block">
        No account yet?{' '}
        <Link to={PATHS.REGISTER} className="font-semibold text-primary-600 hover:underline dark:text-primary-400">
          Become a seller
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
export default Login;

import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { ArrowRight } from '@/components/icons';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import LogoMark from '../../assets/images/hasaprint-mark.svg';
import LogoMarkDark from '../../assets/images/hasaprint-mark-dark.svg';
import { PATHS } from '../../constants/paths';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { RepositoryRemote } from '../../services';
import { useAuthStore } from '../../store/authStore';
import { cn, handleAxiosError } from '../../utils';
import { TopNav } from '@/components/shell/TopNav';

const loginSchema = z.object({
  email: z.string().min(1, 'Please enter email!').email('Invalid email address'),
  password: z.string().min(1, 'Please enter password!'),
});

type LoginValues = z.infer<typeof loginSchema>;

// Ô nhập nhãn nổi kiểu Apple: nhãn nằm trong ô, thu nhỏ lên trên khi focus hoặc đã có chữ.
const floatInput = 'peer h-14 rounded-xl px-4 pt-6 pb-1 text-[17px] placeholder:text-transparent';
const floatLabel = cn(
  'pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[17px] font-normal text-ink-tertiary transition-all duration-200',
  'peer-focus:top-[15px] peer-focus:text-[12px]',
  'peer-[:not(:placeholder-shown)]:top-[15px] peer-[:not(:placeholder-shown)]:text-[12px]',
);

function Login() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const { setProfile, setToken, setTokenExpiredAt } = useAuthStore();

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (value: LoginValues) => {
    try {
      setLoading(true);

      const resp = await RepositoryRemote.auth.login({ ...value, recaptchaToken: '' });
      const loginInfo = resp?.data;
      const expirationTime = new Date(new Date().getTime() + 24 * 60 * 60 * 1000).getTime();

      if (loginInfo) {
        setToken(loginInfo.accessToken);
        setTokenExpiredAt(expirationTime);
        setProfile(loginInfo.user);

        navigate(PATHS.HOME);
        toast.success('Success');
      }
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-base">
      <TopNav />

      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12 md:py-20">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.28, 0.11, 0.32, 1] }}
          className="w-full max-w-[440px]"
        >
          <div className="mb-8 text-center">
            <img src={LogoMark} alt="" className="mx-auto h-14 w-auto select-none dark:hidden" />
            <img src={LogoMarkDark} alt="" className="mx-auto hidden h-14 w-auto select-none dark:block" />
            <h1 className="mt-6 text-[32px] font-bold leading-tight tracking-[-0.025em] text-ink-primary md:text-[40px]">
              Sign in to HasaPrint
            </h1>
            <p className="mt-2 text-[17px] text-ink-secondary">Print-on-demand fulfillment for sellers.</p>
          </div>

          <div className="rounded-[28px] bg-surface-raised p-6 shadow-card md:p-10">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-3">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <div className="relative">
                        <FormControl>
                          <Input placeholder="Email" autoComplete="username" className={floatInput} {...field} />
                        </FormControl>
                        <FormLabel className={floatLabel}>Email</FormLabel>
                      </div>
                      <FormMessage className="px-1 text-[13px]" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <div className="relative">
                        <FormControl>
                          <Input
                            type="password"
                            placeholder="Password"
                            autoComplete="current-password"
                            className={floatInput}
                            {...field}
                          />
                        </FormControl>
                        <FormLabel className={floatLabel}>Password</FormLabel>
                      </div>
                      <FormMessage className="px-1 text-[13px]" />
                    </FormItem>
                  )}
                />

                <Button type="submit" size="lg" disabled={loading} className="mt-3 w-full text-[17px]">
                  {loading ? 'Signing in…' : 'Sign in'}
                  {!loading && <ArrowRight size={18} />}
                </Button>
              </form>
            </Form>
          </div>

          <p className="mt-8 text-center text-[12px] text-ink-tertiary">
            © {new Date().getFullYear()} HasaPrint. All rights reserved.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
export default Login;

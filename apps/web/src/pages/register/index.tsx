import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { Lock, Mail, User, UserPlus } from '@/components/icons';
import React from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import Logo from '../../assets/images/hasaprint-logo.svg';
import LogoDark from '../../assets/images/hasaprint-logo-dark.svg';
import { PATHS } from '../../constants/paths';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { RepositoryRemote } from '../../services';
import { useAuthStore } from '../../store/authStore';
import { handleAxiosError } from '../../utils';

const registerSchema = z
  .object({
    email: z.string().min(1, 'Please enter email!').email('Invalid email address'),
    fullName: z.string().min(1, 'Please enter full name!'),
    password: z.string().min(1, 'Please enter password!'),
    passwordConfirm: z.string().min(1, 'Please enter password again!'),
    refCode: z.string().optional(),
  })
  .refine((v) => v.password === v.passwordConfirm, {
    message: 'Passwords do not match',
    path: ['passwordConfirm'],
  });

type RegisterValues = z.infer<typeof registerSchema>;

const inputIcon = 'absolute left-3 top-1/2 -translate-y-1/2 text-ink-tertiary';

function Register() {
  const navigate = useNavigate();
  const { loading, setLoading } = useAuthStore();
  const [searchParam, setSearchParam] = useSearchParams();
  const refCode = searchParam.get('ref') || '';

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', fullName: '', password: '', passwordConfirm: '', refCode },
  });

  const onSubmit = async (value: RegisterValues) => {
    const submitData = {
      ...value,
      recaptchaToken: '',
      refCode: value.refCode || refCode,
    };

    setLoading(true);
    try {
      await RepositoryRemote.auth.register(submitData);
      navigate(PATHS.LOGIN);
      toast.success('Register successfully');
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen relative overflow-hidden flex flex-col items-center justify-center px-4 py-12">
      <div className="absolute inset-0 bg-gradient-mesh pointer-events-none" />
      <div className="absolute -top-32 -left-32 w-[480px] h-[480px] rounded-full bg-primary-200/25 dark:bg-primary-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-32 w-[520px] h-[520px] rounded-full bg-sky-200/20 dark:bg-sky-500/10 blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-[460px]"
      >
        <div className="text-center mb-8">
          <img src={Logo} alt="HasaPrint" className="h-12 md:h-14 w-auto mx-auto select-none dark:hidden" />
          <img src={LogoDark} alt="HasaPrint" className="h-12 md:h-14 w-auto mx-auto select-none hidden dark:block" />
          <p className="text-ink-tertiary text-sm tracking-wide uppercase mt-4">
            Premium print &amp; fulfillment studio
          </p>
        </div>

        <div className="glass-strong glass-sheen relative rounded-3xl border border-surface-border shadow-modal p-8 md:p-10">
          <div className="mb-7">
            <h2 className="text-[28px] font-bold tracking-[-0.02em] text-ink-primary">Create your account</h2>
            <p className="text-ink-secondary mt-1.5">A few details and you&apos;re ready to sell</p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-ink-secondary font-semibold">Email</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Mail size={16} className={inputIcon} />
                        <Input placeholder="you@company.com" className="pl-9 h-11" {...field} />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="fullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-ink-secondary font-semibold">Full Name</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <User size={16} className={inputIcon} />
                        <Input placeholder="Your full name" className="pl-9 h-11" {...field} />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-ink-secondary font-semibold">Password</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Lock size={16} className={inputIcon} />
                        <Input
                          type="password"
                          placeholder="Create a password"
                          className="pl-9 h-11"
                          autoComplete="new-password"
                          {...field}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="passwordConfirm"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-ink-secondary font-semibold">Confirm Password</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Lock size={16} className={inputIcon} />
                        <Input
                          type="password"
                          placeholder="Repeat your password"
                          className="pl-9 h-11"
                          autoComplete="new-password"
                          {...field}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="refCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-ink-secondary font-semibold">Referrer Code</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <UserPlus size={16} className={inputIcon} />
                        <Input
                          placeholder="Referrer code (optional)"
                          className="pl-9 h-11"
                          {...field}
                          onChange={(e) => {
                            field.onChange(e);
                            setSearchParam(e.target.value ? { ref: e.target.value } : {});
                          }}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" size="lg" disabled={loading} className="h-11 font-bold mt-1">
                {loading ? 'Creating account…' : 'Create account'}
              </Button>
            </form>
          </Form>
        </div>

        <p className="mt-8 text-center text-ink-secondary">
          Already have an account?{' '}
          <Link to="/login" className="text-primary-600 hover:text-primary-700 font-semibold">
            Sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
export default Register;

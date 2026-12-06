import React, { useEffect, useState } from 'react';
import { Button } from '@/components/compat';
import { toast } from 'sonner';
import { ChevronLeft, Gift, TriangleAlert, Wallet, ReceiptText } from '@/components/icons';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { Separator } from '@/components/ui/separator';
import { Surface } from '@/components/ui/Surface';
import { cn } from '@/utils';

import { handleAxiosError, maskEmail } from '../../../utils';
import type { BreadCrumbItem } from '../../../types';
import { PATHS } from '../../../constants/paths';
import { useAuthStore } from '../../../store/authStore';

import MakePaymentTable from '../../../components/Orders/MakePaymentTable';
import { RepositoryRemote } from '../../../services';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.ALL_ORDER,
    title: 'Orders',
  },
  {
    path: PATHS.MAKE_PAYMENT,
    title: 'Make payment',
  },
];

const moneyFmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtMoney = (n?: number) => `$${moneyFmt.format(Number(n) || 0)}`;

const MakePayment = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { orders } = location.state || {};
  const [ordersNotPayment, setOrdersNotPayment] = useState<any>({});
  const [calculateOrders, setCalculateOrders] = useState<any>({});
  const [totalAmount, setTotalAmount] = useState<number>(0);
  const [subtotal, setSubtotal] = useState<number>(0);
  const [welcomeDiscount, setWelcomeDiscount] = useState<number>(0);
  const [welcomeDiscountOrders, setWelcomeDiscountOrders] = useState<number>(0);
  const [welcomeRemaining, setWelcomeRemaining] = useState<number>(0);
  const [enablePayNowButton, setEnablePayNowButton] = useState<boolean>(false);
  const [loading, setLoadingOrder] = useState<boolean>(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState<boolean>(false);
  const [isPaying, setIsPaying] = useState<boolean>(false);
  const { profile, setProfile, setLoading } = useAuthStore();

  const balance = Number(profile?.balance) || 0;
  const balanceAfter = balance - totalAmount;
  const orderCount = calculateOrders?.length || 0;
  const hasFailedOrders = ordersNotPayment?.length > 0;

  const fetchProfile = async () => {
    try {
      const resp = await RepositoryRemote.auth.getMe();
      setProfile(resp.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handlePayNow = async () => {
    if (isPaying) return;
    setIsPaying(true);

    const payOrderIds = {
      orderIds: calculateOrders?.map((item: any) => item.orderId),
    };

    setLoading(true);
    try {
      await RepositoryRemote.order.payOrders(payOrderIds);
      toast.success(`Payment success — ${fmtMoney(totalAmount)} paid`);
      fetchProfile();
      navigate('/orders/list');
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
    setIsPaying(false);
    setIsConfirmOpen(false);
  };

  const getProfileInfo = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.auth.getMe();
      setProfile(resp?.data?.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!orders) {
      navigate(PATHS.ALL_ORDER, { replace: true });

      return;
    }

    const onSuccess = (res: any) => {
      if (res) {
        setTotalAmount(res.totalAmount);
        setSubtotal(res.subtotal ?? res.totalAmount);
        setWelcomeDiscount(res.welcomeDiscount || 0);
        setWelcomeDiscountOrders(res.welcomeDiscountOrders || 0);
        setWelcomeRemaining(res.welcomeDiscountRemaining || 0);
        const orderErr = res.orders.filter((item: any) => item.message);
        const orderPayment = res.orders.filter((item: any) => !item.message);
        if (orderErr.length) setOrdersNotPayment(orderErr);
        if (orderPayment.length) setCalculateOrders(orderPayment);
        setEnablePayNowButton(true);
      }
    };

    const handleCalculatePaymentOrders = async () => {
      setLoadingOrder(true);
      try {
        const resp = await RepositoryRemote.order.calculatePaymentOrders(orders);
        onSuccess(resp?.data?.data);
      } catch (error) {
        handleAxiosError(error);
      }
      setLoadingOrder(false);
    };

    handleCalculatePaymentOrders();
    getProfileInfo();
  }, [orders]);

  return (
    <div>
      <Link
        to={breadCrumbItems[0].path}
        className="inline-flex items-center gap-0.5 text-[14px] text-primary-600 hover:underline dark:text-primary-400"
      >
        <ChevronLeft size={16} />
        {breadCrumbItems[0].title}
      </Link>
      <h1 className="mb-8 mt-3 text-[32px] font-bold leading-[1.1] tracking-[-0.025em] text-ink-primary sm:text-[40px]">
        {breadCrumbItems[1].title}
      </h1>

      <div className="flex flex-wrap items-start gap-4">
        {hasFailedOrders && (
          <Surface variant="raised" padding="lg" className="w-full md:flex-1">
            <h3 className="text-base font-semibold text-ink-primary">Orders not ready for payment</h3>
            <div className="my-4 flex gap-3 rounded-[14px] bg-[#FF9F0A]/12 p-4 text-[#8A4B00] dark:text-[#FFB340]">
              <TriangleAlert size={17} className="mt-0.5 shrink-0" />
              <p className="text-sm font-medium leading-relaxed">
                The following orders can not be processed due to some reasons, please resolve them and re-try.
              </p>
            </div>
            <MakePaymentTable data={ordersNotPayment} loading={loading} />
          </Surface>
        )}

        <div className={cn('w-full space-y-4', hasFailedOrders ? 'md:w-[360px]' : 'md:max-w-[420px]')}>
          <Surface variant="raised" padding="lg">
            <h3 className="text-base font-semibold text-ink-primary">Payment information</h3>
            <div className="mt-4 flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-primary-300">
                <Wallet size={18} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink-secondary">{maskEmail(profile?.email)}</p>
                <p className="text-lg font-bold tabular-nums text-ink-primary">{fmtMoney(profile?.balance)}</p>
              </div>
            </div>
          </Surface>

          <Surface variant="raised" padding="none" className="overflow-hidden">
            <div className="border-b border-black/[0.06] px-6 py-5 dark:border-white/[0.08]">
              <div className="flex items-center gap-2">
                <ReceiptText size={16} className="text-primary-600 dark:text-primary-300" />
                <h3 className="text-base font-semibold text-ink-primary">Payment summary</h3>
              </div>
            </div>
            <div className="space-y-3 px-6 py-5 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-ink-secondary">Orders</span>
                <span className="font-semibold tabular-nums text-ink-primary">{orderCount}</span>
              </div>
              {welcomeDiscount > 0 && (
                <>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-ink-secondary">Subtotal</span>
                    <span className="font-semibold tabular-nums text-ink-primary">{fmtMoney(subtotal)}</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-[#248A3D] dark:text-[#30D158]">
                      <Gift size={14} />
                      Welcome offer ({welcomeDiscountOrders} {welcomeDiscountOrders === 1 ? 'order' : 'orders'})
                    </span>
                    <span className="font-semibold tabular-nums text-[#248A3D] dark:text-[#30D158]">
                      −{fmtMoney(welcomeDiscount)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-ink-secondary">Current balance</span>
                <span className="font-semibold tabular-nums text-ink-primary">{fmtMoney(profile?.balance)}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-ink-secondary">Balance after payment</span>
                <span
                  className={cn(
                    'font-semibold tabular-nums',
                    balanceAfter < 0 ? 'text-destructive' : 'text-ink-primary',
                  )}
                >
                  {fmtMoney(balanceAfter)}
                </span>
              </div>
              <Separator className="!my-4" />
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-ink-secondary">Total</span>
                <span className="text-[34px] font-bold leading-none tracking-[-0.02em] tabular-nums text-ink-primary">
                  {fmtMoney(totalAmount)}
                </span>
              </div>
            </div>
            <div className="px-6 pb-6">
              {welcomeDiscount > 0 && (
                <p className="mb-3 text-[12.5px] text-ink-tertiary">
                  {welcomeRemaining > 0
                    ? `${welcomeRemaining} discounted ${welcomeRemaining === 1 ? 'order' : 'orders'} left after this payment.`
                    : 'This payment uses your last welcome discount.'}
                </p>
              )}
              <Button
                type="primary"
                className="w-full"
                onClick={() => setIsConfirmOpen(true)}
                disabled={!enablePayNowButton || isPaying}
              >
                Pay now
              </Button>
            </div>
          </Surface>
        </div>
      </div>

      <AlertDialog open={isConfirmOpen} onOpenChange={(open) => !isPaying && setIsConfirmOpen(open)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm payment</AlertDialogTitle>
            <AlertDialogDescription>
              You are about to pay {orderCount} {orderCount === 1 ? 'order' : 'orders'}. This amount will be deducted
              from your wallet balance.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2.5 rounded-xl border border-surface-border bg-surface-subtle p-4 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-ink-secondary">Orders</span>
              <span className="font-semibold tabular-nums text-ink-primary">{orderCount}</span>
            </div>
            {welcomeDiscount > 0 && (
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-ink-secondary">Welcome offer</span>
                <span className="font-semibold tabular-nums text-[#248A3D] dark:text-[#30D158]">
                  −{fmtMoney(welcomeDiscount)}
                </span>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-ink-secondary">Total amount</span>
              <span className="font-semibold tabular-nums text-ink-primary">{fmtMoney(totalAmount)}</span>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-ink-secondary">Balance</span>
              <span className="font-semibold tabular-nums text-ink-primary">
                {fmtMoney(balance)}
                <span className="mx-1.5 font-normal text-ink-tertiary">→</span>
                <span className={cn(balanceAfter < 0 && 'text-destructive')}>{fmtMoney(balanceAfter)}</span>
              </span>
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPaying}>Cancel</AlertDialogCancel>
            <Button type="primary" onClick={() => handlePayNow()} disabled={isPaying} loading={isPaying}>
              {isPaying ? 'Processing...' : 'Pay now'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default MakePayment;

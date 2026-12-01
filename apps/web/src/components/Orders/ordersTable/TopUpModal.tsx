import { Button, Modal, Radio, Input } from '@/components/compat';
import { zodResolver } from '@hookform/resolvers/zod';
import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import type { RadioChangeEvent } from '@/components/compat';
import { ArrowLeft, BadgeDollarSign, HandCoins, Banknote, Hash, AtSign, BadgeCheck, MoveRight } from '@/components/icons';

import { Link } from 'react-router-dom';

import type { TopupType } from 'shared';
import { MIN_TOPUP_AMOUNT } from 'shared';

import axios from 'axios';
import PingPongIcon from '../../../assets/icons/PingPongIcon';
import CopyButton from '../../common/CopyButton';
import { RepositoryRemote } from '../../../services';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';
import { Input as ShadcnInput } from '@/components/ui/input';
import { handleAxiosError } from '../../../utils';

const PINGPONG_EMAIL = 'lethihanh26470@gmail.com';

interface TopUpModalProps {
  isOpen: any;
  isOpenStep: any;
  balance?: number;
  reloadTopUpList?: any;
}

type CheckItemProp = {
  key: string;
  label: any;
};

const moneyFmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const topUpSchema = z
  .object({
    check: z.union([z.string(), z.number()]),
    type: z.number(),
    transactionId: z.string().optional(),
    amount: z.coerce
      .number({ invalid_type_error: 'Please input your total!' })
      .min(MIN_TOPUP_AMOUNT, `Minimum amount is $${MIN_TOPUP_AMOUNT}!`)
      .max(99999.99, 'Maximum amount 99,999.99!'),
    sellerNote: z.string().optional(),
    image: z.string().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.check !== 'AutoBankTransfer' && !values.transactionId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['transactionId'],
        message: 'Please input your transaction ID!',
      });
    }
  });

type FieldType = z.infer<typeof topUpSchema>;

const checkItem: CheckItemProp[] = [
  {
    key: 'Pingpong',
    label: <PingPongIcon />,
  },
  // {
  //   key: 'USDT',
  //   label: 'USDT',
  // },
  // {
  //   key: 'AutoBankTransfer',
  //   label: 'Auto Bank Transfer',
  // },
];

function SectionLabel({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-50 text-primary-600 ring-1 ring-primary-100 dark:bg-primary-500/10 dark:text-primary-300 dark:ring-primary-900/40">
        {icon}
      </span>
      <span className="text-[15px] font-semibold text-ink-primary">{children}</span>
    </div>
  );
}

const QUICK_AMOUNTS = [50, 100, 200, 500, 1000];

const TopUpModal = ({ isOpen, balance, isOpenStep, reloadTopUpList }: TopUpModalProps) => {
  const [isModalTopUp, setIsModalTopUp] = isOpen;
  const [isModalTopUpStep, setIsModalTopUpStep] = isOpenStep;
  const [valueCheck, setValueCheck] = useState<string>('Pingpong');
  const [dataTopupRequest, setDataTopUpRequest] = useState<any>({});
  const [exchangesRate, setExchangesRate] = useState<any>();
  const [amount, setAmount] = useState<any>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isRedirecting, setIsRedirecting] = useState<boolean>(false);

  const form = useForm<FieldType>({
    resolver: zodResolver(topUpSchema),
    defaultValues: { check: 'Pingpong', type: 1, transactionId: '', sellerNote: '', image: '' },
  });

  const handleGetExchangesRate = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const resp = await axios.get(`https://www.vietcombank.com.vn/api/exchangerates?date=${today}`);
      setExchangesRate(resp?.data?.Data[0].sell);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    handleGetExchangesRate();
  }, []);

  const applyQuickAmount = (value: number) => {
    form.setValue('amount', value, { shouldValidate: true });
    setAmount(String(value));
  };

  const numericAmount = Number(amount) || 0;

  const onFinishForm = async (values: FieldType) => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      if (valueCheck === 'AutoBankTransfer') {
        try {
          setIsRedirecting(true);
          const response = await RepositoryRemote.transactions.createPaymentLink(Number(values.amount));
          window.open(response.data.data.checkoutUrl, '_blank');

          return;
        } catch (error) {
          handleAxiosError(error);
        } finally {
          setIsRedirecting(false);
        }
      }

      const dataSubmit = {
        sellerNote: '',
        externalId: values.transactionId,
        amount: Number(values.amount),
        topupType: valueCheck as TopupType,
      };

      const resp = await RepositoryRemote.transactions.topupRequest(dataSubmit);
      setIsModalTopUpStep(true);
      setIsModalTopUp(false);
      setDataTopUpRequest(resp.data.data);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTopUp = () => {
    setIsModalTopUpStep(false);
    reloadTopUpList(true);
  };

  return (
    <>
      <Modal title="Top up wallet" open={isModalTopUp} onCancel={() => setIsModalTopUp(false)} width={880} footer={false}>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onFinishForm)} autoComplete="off" className="mt-4">
            <div className="grid gap-5 md:grid-cols-[330px_1fr]">
              {/* LEFT — brand summary rail */}
              <aside className="relative overflow-hidden rounded-[22px] bg-surface-subtle p-5 text-ink-primary">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_100%_0%,rgba(41,151,255,0.14),transparent_55%)]" />
                <div className="relative">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-600 text-white">
                      <BadgeDollarSign size={20} />
                    </span>
                    <div className="leading-tight">
                      <p className="text-[17px] font-semibold">Nạp ví HasaPrint</p>
                      <p className="text-[13px] text-ink-secondary">Upfront wallet deposit</p>
                    </div>
                  </div>

                  <div className="mt-6 space-y-3">
                    {balance !== undefined && (
                      <div>
                        <p className="text-[13px] text-ink-secondary">Số dư hiện tại</p>
                        <p className="text-lg font-bold tabular-nums">${moneyFmt.format(balance)}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-[13px] text-ink-secondary">Nạp thêm</p>
                      <p className="text-[32px] font-bold leading-tight tracking-[-0.02em] tabular-nums text-primary-600 dark:text-primary-400">+${moneyFmt.format(numericAmount)}</p>
                    </div>
                    {balance !== undefined && (
                      <div className="rounded-[14px] bg-surface-raised p-3 shadow-card">
                        <p className="text-[13px] text-ink-secondary">Số dư sau khi nạp</p>
                        <p className="text-2xl font-bold tracking-[-0.02em] tabular-nums">
                          ${moneyFmt.format(balance + numericAmount)}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-6">
                    <div className="flex items-center gap-1.5 text-ink-secondary">
                      <AtSign size={13} />
                      <p className="text-[13px] font-medium">Chuyển Pingpong tới</p>
                    </div>
                    <div className="mt-2 rounded-[14px] bg-surface-raised px-3 py-2.5 text-ink-primary shadow-card">
                      <div className="flex items-center justify-between gap-2">
                        <span className="scale-90 origin-left">
                          <PingPongIcon />
                        </span>
                        <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-[12px] font-medium text-primary-600 dark:bg-primary-500/15 dark:text-primary-400">
                          <CopyButton content={PINGPONG_EMAIL} size={14} /> Copy
                        </span>
                      </div>
                      <p className="mt-1.5 select-all break-all font-mono text-sm font-bold leading-tight text-ink-primary">
                        {PINGPONG_EMAIL}
                      </p>
                    </div>
                    <p className="mt-2 text-[12px] leading-snug text-ink-secondary">
                      Chuyển tới email này, rồi dán <span className="font-semibold text-ink-primary">Transaction ID</span> vào form.
                    </p>
                  </div>
                </div>
              </aside>

              {/* RIGHT — form */}
              <div className="space-y-6">
                {/* Amount */}
                <div>
                  <SectionLabel icon={<HandCoins size={15} />}>Số tiền nạp</SectionLabel>
                  <FormField
                    control={form.control}
                    name="amount"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-primary-600 dark:text-primary-300">
                              $
                            </span>
                            <ShadcnInput
                              type="number"
                              step="0.01"
                              inputMode="decimal"
                              placeholder="0.00"
                              className="h-14 rounded-xl pl-10 text-3xl font-bold tabular-nums text-ink-primary placeholder:text-ink-tertiary/50"
                              value={field.value ?? ''}
                              onChange={(e) => {
                                field.onChange(e);
                                setAmount(e.target.value);
                              }}
                              onBlur={field.onBlur}
                            />
                          </div>
                        </FormControl>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {QUICK_AMOUNTS.map((v) => {
                            const active = numericAmount === v;
                            return (
                              <button
                                key={v}
                                type="button"
                                onClick={() => applyQuickAmount(v)}
                                className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-colors ${active
                                    ? 'bg-primary-500 text-white ring-primary-500'
                                    : 'bg-surface-subtle text-ink-secondary ring-surface-border hover:text-primary-600'
                                  }`}
                              >
                                ${v}
                              </button>
                            );
                          })}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {valueCheck === 'AutoBankTransfer' && (
                    <div className="mt-4 space-y-2">
                      <label className="text-sm font-medium text-ink-secondary">Total Your Wallet Deposit (VND)</label>
                      <Input
                        type="text"
                        prefix="VND"
                        placeholder="00000.00"
                        value={new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
                          amount * exchangesRate,
                        )}
                        disabled
                        readOnly
                      />
                    </div>
                  )}
                </div>

                {/* Method */}
                <div>
                  <SectionLabel icon={<Banknote size={15} />}>Phương thức</SectionLabel>
                  <FormField
                    control={form.control}
                    name="check"
                    render={({ field }) => (
                      <FormItem className="mb-4">
                        <FormControl>
                          <Radio.Group
                            onChange={(e: RadioChangeEvent) => {
                              field.onChange(e.target.value);
                              setValueCheck(e.target.value);
                            }}
                            value={field.value}
                            className="flex flex-wrap gap-3"
                          >
                            {checkItem.map((item: CheckItemProp) => (
                              <Radio.Button
                                key={item.key}
                                value={item.key}
                                className="flex h-[52px] flex-1 flex-row items-center justify-center rounded-xl leading-[1] before:opacity-0 first:rounded-l-xl last:rounded-r-xl"
                              >
                                {item.label}
                              </Radio.Button>
                            ))}
                          </Radio.Group>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />


                  {/* {valueCheck === 'LianLian' && (
                <div className="mb-4 flex flex-wrap gap-3 rounded-xl border border-primary-200 bg-primary-50/60 p-4 text-primary-700 dark:border-primary-900/40 dark:bg-primary-500/10 dark:text-primary-200">
                  <CircleAlert size={17} className="mt-[3px] shrink-0" />
                  <div className="flex-1 text-sm leading-relaxed">
                    <h3 className="font-semibold">For LianLian top up</h3>
                    <p>- Transfer to email lehuycam1@gmail.com</p>
                    <p>- Provide the transaction id shown on your screen right after the action is completed</p>
                  </div>
                </div>
              )}
              {valueCheck === 'AutoBankTransfer' && (
                <div className="mb-4 flex flex-wrap gap-3 rounded-xl border border-primary-200 bg-primary-50/60 p-4 text-primary-700 dark:border-primary-900/40 dark:bg-primary-500/10 dark:text-primary-200">
                  <div className="flex-1 text-sm leading-relaxed">
                    <div className="flex items-center gap-2">
                      <CircleAlert size={17} />
                      <h3 className="font-semibold">For Bank Transfer</h3>
                    </div>
                    <p>- Enter the amount you want to top up and click Next</p>
                    <p>- System will redirect you to payment page</p>
                    <p>- Scan QR code with your banking app and wait for transaction to complete</p>
                    <p>- After successful payment, you will be automatically redirected back</p>

                    <div className="mt-3 rounded-md border border-destructive/30 bg-destructive/10 p-3 font-medium text-destructive">
                      <div className="flex items-center gap-2">
                        <CircleAlert size={20} />
                        <span>
                          <strong>Important:</strong> Do not leave the payment page while transaction is in progress.
                          The page will automatically redirect back to HasaPrint when the transaction is completed.
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )} */}

                </div>

                {/* Transaction ID */}
                {valueCheck !== 'AutoBankTransfer' && (
                  <div>
                    <SectionLabel icon={<Hash size={15} />}>
                      Transaction ID <span className="text-destructive">*</span>
                    </SectionLabel>
                    <FormField
                      control={form.control}
                      name="transactionId"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <ShadcnInput
                              placeholder="Nhập Transaction ID sau khi chuyển khoản"
                              {...field}
                              value={field.value ?? ''}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                <Button
                  type="primary"
                  htmlType="submit"
                  className="h-11 w-full rounded-full"
                  disabled={isSubmitting}
                  loading={isRedirecting}
                >
                  <span className="flex items-center justify-center gap-1.5">
                    {isRedirecting ? 'Redirecting to payment...' : isSubmitting ? 'Processing...' : 'Continue'}
                    {!isRedirecting && !isSubmitting && <MoveRight size={16} />}
                  </span>
                </Button>
              </div>
            </div>
          </form>
        </Form>
      </Modal>

      <Modal
        title={
          <button
            type="button"
            className="flex items-center gap-1.5 text-sm text-ink-secondary transition-colors hover:text-primary-600"
            onClick={() => {
              setIsModalTopUp(true);
              setIsModalTopUpStep(false);
            }}
          >
            <ArrowLeft size={16} /> Quay lại
          </button>
        }
        open={isModalTopUpStep}
        onOk={() => setIsModalTopUpStep(false)}
        onCancel={() => setIsModalTopUpStep(false)}
        width={480}
        footer={false}
      >
        <div className="mt-2 flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
            <BadgeCheck size={30} />
          </span>
          <p className="mt-3 text-[19px] font-semibold text-ink-primary">Đã tạo yêu cầu nạp tiền</p>
          <p className="text-xs text-ink-tertiary">Vui lòng xác nhận để hoàn tất yêu cầu.</p>
        </div>

        <div className="my-5 overflow-hidden rounded-[22px] bg-surface-subtle text-ink-primary">
          <div className="px-6 py-6 text-center">
            <p className="text-[13px] text-ink-secondary">Số tiền nạp</p>
            <p className="mt-1 text-[40px] font-bold tracking-[-0.025em] tabular-nums">
              ${moneyFmt.format(Number(dataTopupRequest?.amount) || 0)}
            </p>
          </div>
          <div className="flex flex-col gap-2.5 border-t border-black/[0.06] px-6 py-4 text-sm dark:border-white/[0.08]">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="flex-1 text-ink-secondary">Transaction ID</span>
              <span className="font-medium tabular-nums">{dataTopupRequest?._id}</span>
            </div>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="flex-1 text-ink-secondary">Payment Method</span>
              <span className="font-medium">{dataTopupRequest?.topupType}</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-ink-secondary">
          By using Upfront Deposits you agree to HasaPrint's{' '}
          <Link to="/" className="font-medium text-primary-600 hover:text-primary-500 dark:text-primary-300">
            Terms of Service
          </Link>
        </p>
        <Button type="primary" className="mt-4 h-11 w-full rounded-full" onClick={() => handleTopUp()}>
          Xác nhận nạp tiền
        </Button>
      </Modal>
    </>
  );
};

export { TopUpModal };

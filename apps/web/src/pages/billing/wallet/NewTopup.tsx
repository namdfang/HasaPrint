// Trang New Top-up (R19 — upgrate/hasaprint-redesign-plan.md): form gửi yêu cầu nạp ví, BẮT BUỘC có ảnh
// chứng từ (upload ImageType.TopupImage → imageId), xem trước số dư sau duyệt, tài khoản nhận tiền.
import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Check,
  Copy,
  DollarSign,
  Hash,
  ImagePlus,
  Loader2,
  Send,
  MessageSquare,
  X,
} from '@/components/icons';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ImageType, MIN_TOPUP_AMOUNT, TopupType } from 'shared';
import { PATHS } from '@/constants/paths';

import { useAuthStore } from '../../../store/authStore';
import { RepositoryRemote } from '../../../services';
import PingPongIcon from '../../../assets/icons/PingPongIcon';
import { cn, handleAxiosError } from '../../../utils';

/* ------------------------------------------------------------------ */
/* Tài khoản nhận tiền (dùng chung với trang Top-up)                   */
/* ------------------------------------------------------------------ */

export const TOPUP_ACCOUNTS: { type: TopupType; name: string; account: string; logo: React.ReactNode }[] = [
  {
    type: TopupType.Pingpong,
    name: 'PingPong',
    account: 'lethihanh26470@gmail.com',
    logo: (
      <span className="block w-[64px] [&_svg]:h-auto [&_svg]:w-full">
        <PingPongIcon />
      </span>
    ),
  },
];

export function PaymentAccountCard({ name, account, logo }: { name: string; account: string; logo: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(account);
      setCopied(true);
      toast.success(`${name} account copied`);
      setTimeout(() => setCopied(false), 1600);
    } catch (error) {
      handleAxiosError(error);
    }
  };
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-black/[0.06] bg-surface-raised p-3.5 transition-colors hover:border-primary-200">
      <span className="flex h-11 w-[84px] shrink-0 items-center justify-center rounded-xl bg-[#00A4FF]/[0.07]">{logo}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] text-ink-tertiary">{name}</p>
        <p className="truncate text-[14px] font-semibold text-ink-primary">{account}</p>
      </div>
      <button
        type="button"
        onClick={copy}
        className={cn(
          'flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-colors',
          copied ? 'bg-[#34C759]/10 text-[#248A3D]' : 'bg-primary-50 text-primary-600 hover:bg-primary-100',
        )}
      >
        {copied ? <Check size={13} /> : <Copy size={13} />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Form                                                                */
/* ------------------------------------------------------------------ */

const MAX_PROOF_MB = 10;
const PROOF_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const schema = z.object({
  amount: z.coerce
    .number({ invalid_type_error: 'Please enter an amount' })
    .min(MIN_TOPUP_AMOUNT, `Minimum amount is $${MIN_TOPUP_AMOUNT}`)
    .max(99999.99, 'Maximum amount is $99,999.99'),
  transactionId: z.string().trim().min(1, 'Please enter the transaction ID').max(100),
  sellerNote: z.string().max(500).optional(),
});
type FormValues = z.infer<typeof schema>;

const money = (n: number) =>
  `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function FieldLabel({ icon, children, required }: { icon: React.ReactNode; children: React.ReactNode; required?: boolean }) {
  return (
    <p className="mb-2 flex items-center gap-1.5 text-[13.5px] font-medium text-ink-primary">
      <span className="text-ink-tertiary">{icon}</span>
      {children}
      {required && <span className="text-[#FF3B30]">*</span>}
    </p>
  );
}

const card = 'rounded-[20px] border border-black/[0.06] bg-surface-raised shadow-card';

export default function NewTopup() {
  const navigate = useNavigate();
  const { profile } = useAuthStore();
  const balance = profile?.balance ?? 0;
  const fileRef = useRef<HTMLInputElement>(null);

  const [method, setMethod] = useState<TopupType>(TOPUP_ACCOUNTS[0].type);
  const [proof, setProof] = useState<{ file: File; preview: string } | null>(null);
  const [proofError, setProofError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { transactionId: '', sellerNote: '' },
  });
  const amount = Number(form.watch('amount')) || 0;

  const pickFile = (file?: File) => {
    if (!file) return;
    if (!PROOF_TYPES.includes(file.type)) {
      setProofError('Only JPG, PNG or WEBP images are accepted');
      return;
    }
    if (file.size > MAX_PROOF_MB * 1024 * 1024) {
      setProofError(`Image must be ${MAX_PROOF_MB}MB or smaller`);
      return;
    }
    if (proof) URL.revokeObjectURL(proof.preview);
    setProof({ file, preview: URL.createObjectURL(file) });
    setProofError('');
  };

  const clearProof = () => {
    if (proof) URL.revokeObjectURL(proof.preview);
    setProof(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const onSubmit = async (values: FormValues) => {
    if (!proof) {
      setProofError('Please upload a screenshot of your payment');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('file', proof.file);
      fd.append('type', ImageType.TopupImage);
      const uploaded = await RepositoryRemote.upload.uploadImage('', fd);
      const imageId = uploaded?.data?.data?._id as string;

      await RepositoryRemote.transactions.topupRequest({
        amount: Number(values.amount),
        externalId: values.transactionId,
        sellerNote: values.sellerNote || '',
        topupType: method,
        imageId,
      });
      toast.success('Top-up request submitted. We will review it shortly.');
      navigate(PATHS.TOPUPS);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const onInvalid = () => {
    if (!proof) setProofError('Please upload a screenshot of your payment');
  };

  return (
    <div className="mx-auto w-full max-w-6xl pb-12">
      <button
        type="button"
        onClick={() => navigate(PATHS.TOPUPS)}
        className="mb-3 flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-ink-secondary transition-colors hover:text-primary-600"
      >
        <ArrowLeft size={15} /> Top-up requests
      </button>
      <h1 className="text-[32px] font-bold leading-[1.1] tracking-[-0.025em] text-ink-primary sm:text-[40px]">New top-up</h1>
      <p className="mt-2 text-[17px] text-ink-secondary">Send the payment first, then tell us about it here.</p>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} autoComplete="off" className="mt-8 space-y-4">
          <div className={cn(card, 'overflow-hidden')}>
            <div className="flex items-center gap-2.5 bg-gradient-to-r from-[#0071E3] to-[#2997FF] px-6 py-3.5 text-white">
              <Send size={17} />
              <p className="text-[15px] font-semibold">Submit top-up request</p>
            </div>

            <div className="grid gap-8 p-6 lg:grid-cols-2">
              {/* ---------- Payment details ---------- */}
              <div className="space-y-5">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-ink-tertiary">Payment details</p>

                <div>
                  <FieldLabel icon={<Hash size={14} />} required>
                    Paid with
                  </FieldLabel>
                  <div className="flex flex-wrap gap-2">
                    {TOPUP_ACCOUNTS.map((a) => (
                      <button
                        key={a.type}
                        type="button"
                        onClick={() => setMethod(a.type)}
                        className={cn(
                          'flex h-12 cursor-pointer items-center gap-2 rounded-xl border px-4 transition-all',
                          method === a.type
                            ? 'border-primary-500 bg-primary-50/60 ring-2 ring-primary-500/20'
                            : 'border-black/[0.08] hover:border-primary-300',
                        )}
                      >
                        {a.logo}
                        {method === a.type && <Check size={15} className="text-primary-600" />}
                      </button>
                    ))}
                  </div>
                </div>

                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FieldLabel icon={<DollarSign size={14} />} required>
                        Amount
                      </FieldLabel>
                      <FormControl>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[18px] font-semibold text-primary-600">$</span>
                          <Input
                            type="number"
                            step="0.01"
                            inputMode="decimal"
                            placeholder="0.00"
                            className="h-12 rounded-xl pl-9 text-[18px] font-semibold tabular-nums"
                            value={field.value ?? ''}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                          />
                        </div>
                      </FormControl>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {[50, 100, 200, 500, 1000].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => form.setValue('amount', v, { shouldValidate: true })}
                            className={cn(
                              'cursor-pointer rounded-full px-3 py-1 text-[12px] font-semibold transition-colors',
                              amount === v ? 'bg-primary-600 text-white' : 'bg-black/[0.04] text-ink-secondary hover:text-primary-600',
                            )}
                          >
                            ${v}
                          </button>
                        ))}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="transactionId"
                  render={({ field }) => (
                    <FormItem>
                      <FieldLabel icon={<Hash size={14} />} required>
                        Transaction ID
                      </FieldLabel>
                      <FormControl>
                        <Input placeholder="PingPong transaction ID" className="h-11 rounded-xl font-mono" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div>
                  <FieldLabel icon={<CalendarClock size={14} />}>Top-up date</FieldLabel>
                  <div className="flex h-11 items-center rounded-xl bg-black/[0.035] px-3.5 text-[14px] text-ink-secondary">
                    {dayjs().format('MMMM D, YYYY')}
                  </div>
                  <p className="mt-1.5 text-[12px] text-ink-tertiary">Recorded automatically by the system.</p>
                </div>

                <FormField
                  control={form.control}
                  name="sellerNote"
                  render={({ field }) => (
                    <FormItem>
                      <FieldLabel icon={<MessageSquare size={14} />}>Note</FieldLabel>
                      <FormControl>
                        <Textarea rows={3} placeholder="e.g. Paid from shop account abc@email.com" className="rounded-xl" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* ---------- Payment proof ---------- */}
              <div className="space-y-5">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-ink-tertiary">Payment proof</p>

                <div>
                  <FieldLabel icon={<ImagePlus size={14} />} required>
                    Proof image
                  </FieldLabel>
                  <input
                    ref={fileRef}
                    type="file"
                    accept={PROOF_TYPES.join(',')}
                    className="hidden"
                    onChange={(e) => pickFile(e.target.files?.[0])}
                  />
                  {proof ? (
                    <div className="group relative overflow-hidden rounded-2xl border border-black/[0.08] bg-black/[0.02]">
                      <img src={proof.preview} alt="Payment proof" className="max-h-[280px] w-full object-contain" />
                      <div className="flex items-center gap-2 border-t border-black/[0.06] bg-surface-raised px-3.5 py-2.5 text-[12.5px]">
                        <Check size={14} className="text-[#248A3D]" />
                        <span className="min-w-0 flex-1 truncate text-ink-secondary">{proof.file.name}</span>
                        <button type="button" onClick={() => fileRef.current?.click()} className="cursor-pointer font-medium text-primary-600 hover:underline">
                          Replace
                        </button>
                        <button type="button" onClick={clearProof} className="cursor-pointer text-ink-tertiary hover:text-[#FF3B30]" aria-label="Remove image">
                          <X size={15} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                      }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOver(false);
                        pickFile(e.dataTransfer.files?.[0]);
                      }}
                      className={cn(
                        'flex h-[180px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed transition-colors',
                        dragOver
                          ? 'border-primary-500 bg-primary-50'
                          : proofError
                            ? 'border-[#FF3B30]/50 bg-[#FF3B30]/[0.03]'
                            : 'border-black/[0.12] hover:border-primary-400 hover:bg-primary-50/40',
                      )}
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-50 text-primary-600">
                        <ImagePlus size={20} />
                      </span>
                      <span className="text-[14px] font-medium text-ink-primary">Drop your payment screenshot here</span>
                      <span className="text-[12px] text-ink-tertiary">or click to browse · JPG, PNG, WEBP · max {MAX_PROOF_MB}MB</span>
                    </button>
                  )}
                  {proofError && <p className="mt-1.5 text-[12.5px] font-medium text-[#D70015]">{proofError}</p>}
                </div>

                <div className="rounded-2xl bg-gradient-to-br from-primary-50 to-[#F0F7FF] p-4 ring-1 ring-primary-100">
                  <p className="text-[13px] font-semibold text-ink-primary">Balance preview</p>
                  <dl className="mt-3 space-y-2 text-[13.5px]">
                    <div className="flex justify-between">
                      <dt className="text-ink-secondary">Current balance</dt>
                      <dd className={cn('font-semibold tabular-nums', balance < 0 ? 'text-[#D70015]' : 'text-ink-primary')}>{money(balance)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-ink-secondary">Top-up amount</dt>
                      <dd className="font-semibold tabular-nums text-[#248A3D]">+{money(amount)}</dd>
                    </div>
                    <div className="flex justify-between border-t border-primary-200/60 pt-2">
                      <dt className="font-medium text-ink-primary">After approval</dt>
                      <dd className="text-[17px] font-bold tabular-nums text-primary-700">{money(balance + amount)}</dd>
                    </div>
                  </dl>
                </div>

                <div className="space-y-2">
                  <p className="text-[12.5px] text-ink-tertiary">Send your payment to</p>
                  {TOPUP_ACCOUNTS.map((a) => (
                    <PaymentAccountCard key={a.type} name={a.name} account={a.account} logo={a.logo} />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-[20px] border border-[#FF9F0A]/30 bg-[#FF9F0A]/[0.06] p-5">
            <p className="flex items-center gap-2 text-[14px] font-semibold text-[#B25000]">
              <AlertTriangle size={16} /> Before you submit
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-6 text-[13px] text-[#8A4B00]">
              <li>Make sure the payment has already been sent.</li>
              <li>Upload a clear screenshot showing the amount and the transaction ID.</li>
              <li>Requests are usually reviewed within 2 hours.</li>
              <li>Your balance updates automatically once approved.</li>
            </ul>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate(PATHS.TOPUPS)}
              className="flex h-11 cursor-pointer items-center gap-2 rounded-full border border-black/[0.1] bg-surface-raised px-5 text-[14px] font-medium text-ink-primary transition-colors hover:border-black/[0.2]"
            >
              <X size={15} /> Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex h-11 cursor-pointer items-center gap-2 rounded-full bg-primary-600 px-6 text-[14px] font-semibold text-white shadow-[0_6px_20px_-6px_rgba(0,113,227,0.6)] transition-all hover:bg-primary-500 disabled:opacity-60"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              {submitting ? 'Submitting…' : 'Submit request'}
            </button>
          </div>
        </form>
      </Form>
    </div>
  );
}

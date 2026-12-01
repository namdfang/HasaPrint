import { zodResolver } from '@hookform/resolvers/zod';
import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Modal } from '@/components/compat';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';

import { type CreateCreditTopup } from 'shared';

const creditTopupSchema = z.object({
  amount: z.string().min(1, 'Please input your amount'),
  systemNote: z.string().min(1, 'Please input your amount'),
  externalId: z.string().min(1, 'Transaction ID'),
});

type CreditTopupValues = z.infer<typeof creditTopupSchema>;

interface CreditTopupModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: CreateCreditTopup) => void;
}

const CreditTopupModal: React.FC<CreditTopupModalProps> = ({ modalTitle, isOpenModal, dataDefault, onFinish }) => {
  const [openModal, setOpenModal] = isOpenModal;

  const form = useForm<CreditTopupValues>({
    resolver: zodResolver(creditTopupSchema),
    defaultValues: { amount: '', systemNote: '', externalId: '' },
  });

  useEffect(() => {
    if (dataDefault) {
      form.reset({
        amount: dataDefault.amount?.toString() ?? '',
        systemNote: dataDefault.systemNote ?? '',
        externalId: dataDefault.externalId ?? '',
      });
    }
  }, [dataDefault]);

  return (
    <Modal
      title={modalTitle}
      open={openModal}
      footer={false}
      onCancel={() => {
        setOpenModal(false);
        form.reset();
      }}
    >
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit((values) => onFinish(values as unknown as CreateCreditTopup))}
          autoComplete="off"
          className="flex flex-col gap-4"
        >
          <FormField
            control={form.control}
            name="amount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Amount</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="systemNote"
            render={({ field }) => (
              <FormItem>
                <FormLabel>System note</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="externalId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>TRX ID</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="primary" htmlType="submit" className="w-full">
            Save
          </Button>
        </form>
      </Form>
    </Modal>
  );
};

export { CreditTopupModal };

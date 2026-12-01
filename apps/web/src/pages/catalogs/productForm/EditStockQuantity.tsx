import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Modal } from '@/components/compat';

import React from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

const editStockQuantitySchema = z.object({
  stockQuantity: z.string().min(1, 'Please input stock quantity'),
  note: z.string().min(1, 'Please note'),
});

type EditStockQuantityValues = z.infer<typeof editStockQuantitySchema>;

export default function EditStockQuantity({
  openModal,
  setOpenModal,
  variantId,
  stockQuantity,
  onUpdateStockQuantity,
}: {
  openModal: boolean;
  setOpenModal: (openModal: boolean) => void;
  variantId: string;
  stockQuantity: number;
  onUpdateStockQuantity: (variantId: string, stockQuantity: number, note: string) => void;
}) {
  const form = useForm<EditStockQuantityValues>({
    resolver: zodResolver(editStockQuantitySchema),
    defaultValues: { stockQuantity: String(stockQuantity ?? ''), note: '' },
  });

  const onFinish = (values: EditStockQuantityValues) => {
    onUpdateStockQuantity(variantId, Number(values.stockQuantity), values.note);
  };

  return (
    <Modal
      title="Edit Stock Quantity"
      open={openModal}
      footer={false}
      onCancel={() => {
        setOpenModal(false);
      }}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onFinish)} autoComplete="off" className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="stockQuantity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Stock Quantity</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="note"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Note</FormLabel>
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
}

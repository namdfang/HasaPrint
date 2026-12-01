import React, { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Modal, Input as AntInput } from '@/components/compat';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';

const priceGroupSchema = z.object({
  name: z.string().min(1, 'Please input group name'),
  code: z.string().min(1, 'Please input group code'),
  description: z.string().optional(),
});

type PriceGroupValues = z.infer<typeof priceGroupSchema>;

interface PriceGroupFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: { name: string; code: string; description?: string }) => void;
  title: string;
  initialValues?: { name?: string; code?: string; description?: string };
}

const PriceGroupFormModal: React.FC<PriceGroupFormModalProps> = ({
  open,
  onClose,
  onSubmit,
  title,
  initialValues,
}) => {
  const form = useForm<PriceGroupValues>({
    resolver: zodResolver(priceGroupSchema),
    defaultValues: { name: '', code: '', description: '' },
  });

  useEffect(() => {
    if (open) {
      if (initialValues) {
        form.reset({
          name: initialValues.name ?? '',
          code: initialValues.code ?? '',
          description: initialValues.description ?? '',
        });
      } else {
        form.reset({ name: '', code: '', description: '' });
      }
    }
  }, [open, initialValues]);

  const handleFinish = (values: PriceGroupValues) => {
    onSubmit({ ...values, code: values.code?.toUpperCase() });
  };

  return (
    <Modal title={title} open={open} footer={false} onCancel={onClose} destroyOnClose>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleFinish)} className="mt-4 flex flex-col gap-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input placeholder="e.g. VIP Customers" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="code"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Code</FormLabel>
                <FormControl>
                  <Input
                    placeholder="e.g. VIP"
                    style={{ textTransform: 'uppercase' }}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <AntInput.TextArea
                    rows={3}
                    placeholder="Optional description..."
                    value={field.value}
                    onChange={field.onChange}
                  />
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

export default PriceGroupFormModal;

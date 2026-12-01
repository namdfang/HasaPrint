import React, { useEffect, useMemo } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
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

type StoreFormValues = {
  code?: string;
  name: string;
  description: string;
};

interface StoreFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: any) => void;
}

const StoreFormModal: React.FC<StoreFormModalProps> = ({ modalTitle, isOpenModal, dataDefault, onFinish }) => {
  const [openModal, setOpenModal] = isOpenModal;

  const storeSchema = useMemo(
    () =>
      z.object({
        code: dataDefault
          ? z.string().optional()
          : z.string().min(1, 'Please input your provider code'),
        name: z.string().min(1, 'Please input your store name'),
        description: z.string().min(1, 'Please input your provider description'),
      }),
    [dataDefault],
  );

  const form = useForm<StoreFormValues>({
    resolver: zodResolver(storeSchema),
    defaultValues: { code: '', name: '', description: '' },
  });

  useEffect(() => {
    if (dataDefault) {
      form.reset({
        code: dataDefault.code ?? '',
        name: dataDefault.name ?? '',
        description: dataDefault.description ?? '',
      });
    }
  }, [dataDefault]);

  const handleFinish = (values: StoreFormValues) => {
    if (dataDefault) {
      const { code, ...rest } = values;
      onFinish(rest);
    } else {
      onFinish(values);
    }
  };

  return (
    <Modal
      title={modalTitle}
      open={openModal}
      footer={false}
      onCancel={() => {
        setOpenModal(false);
      }}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleFinish)} className="flex flex-col gap-4">
          {!dataDefault && (
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Code</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input {...field} />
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

export default StoreFormModal;

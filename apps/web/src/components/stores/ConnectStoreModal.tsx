import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Modal, Switch } from '@/components/compat';
import { toast } from 'sonner';
import { ChevronLeft } from '@/components/icons';
import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { CONFIG } from '../../constants';
import { RepositoryRemote } from '../../services';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { handleAxiosError } from '../../utils';

const styleSelect = {
  backgroundColor: CONFIG.PRIMARY_BACKGROUND_COLOR,
  border: `2px solid ${CONFIG.PRIMARY_COLOR}`,
};

const connectStoreSchema = z.object({
  type: z.string().min(1),
  name: z.string().min(1, 'Please input store name'),
  code: z.string().min(1, 'Please input store code'),
  description: z.string().min(1, 'Please input description'),
  status: z.boolean().optional(),
});

type ConnectStoreValues = z.infer<typeof connectStoreSchema>;

export default function ConnectStoreModal({
  isOpen,
  reloadData,
  onClose,
}: {
  isOpen: any;
  reloadData: any;
  onClose: () => void;
}) {
  const [selectedStore, setSelectedStore] = useState('');
  const [step, setStep] = useState(1);
  const [open, setOpen] = isOpen;

  const form = useForm<ConnectStoreValues>({
    resolver: zodResolver(connectStoreSchema),
    defaultValues: { type: '', name: '', code: '', description: '', status: true },
  });

  const storesType = [
    {
      name: 'Manual',
      key: 'Manual',
    },
    {
      name: 'API',
      key: 'API',
    },
    {
      name: 'Tiktok',
      key: 'Tiktok',
    },
  ];

  const onFinish = async (values: ConnectStoreValues) => {
    const dataSubmit = {
      ...values,
      otherPermissionIds: [],
    };

    try {
      await RepositoryRemote.stores.createStore(dataSubmit);
      toast.success('Update store success !');
      setOpen(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    form.setValue('type', selectedStore);
  }, [selectedStore]);

  const onClickConnect = () => {
    setStep(2);
  };

  if (step === 2) {
    return (
      <Modal open={open} footer={null} onCancel={onClose} width={500} centered>
        <div
          className="flex cursor-pointer items-center text-gray-600 font-semibold text-[16px]"
          onClick={() => setStep(1)}
        >
          <ChevronLeft size={18} />
          Back
        </div>
        <p className="text-[24px] font-semibold my-4">Connect new store</p>
        <div className="flex-1 text-center font-semibold px-10 py-2 border-solid border-[1px] rounded-md w-fit border-primary mb-2">
          {storesType.find((store) => store.key === selectedStore)?.name}
        </div>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onFinish)}
            className="mt-8 font-semibold flex flex-col gap-4"
          >
            <input type="hidden" {...form.register('type')} />

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Please input store name" {...field} />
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
                    <Input placeholder="Please input code" {...field} />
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
                    <Input placeholder="Please input decription" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem className="mt-2">
                  <FormLabel>Status</FormLabel>
                  <FormControl>
                    <div>
                      <Switch checked={field.value} onChange={field.onChange} />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button
              type="primary"
              htmlType="submit"
              className="w-full mt-5"
              disabled={!selectedStore}
            >
              Connect store
            </Button>
          </form>
        </Form>
      </Modal>
    );
  }

  return (
    <Modal open={isOpen} footer={null} onCancel={onClose} width={500} centered>
      <p className="text-[24px] font-semibold">Connect new store</p>
      <div className="flex gap-2 my-5">
        {storesType.map((store) => (
          <div
            key={store.key}
            onClick={() => setSelectedStore(store.key)}
            className={`cursor-pointer hover:bg-orange-100 transition duration-300 flex-1 text-center font-semibold p-5 border-solid border-gray-200 border-[1px] rounded-md `}
            style={selectedStore === store.key ? styleSelect : {}}
          >
            {store.name}
          </div>
        ))}
      </div>
      <Button type="primary" className="w-full" onClick={onClickConnect} disabled={!selectedStore}>
        Connect
      </Button>
    </Modal>
  );
}

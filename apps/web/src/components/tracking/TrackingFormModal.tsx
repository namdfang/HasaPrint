import React, { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import type { FieldPath } from 'react-hook-form';
import { z } from 'zod';
import { Button, Modal, DatePicker, Select } from '@/components/compat';
import { type Provider, CreateTrackingZod, type CreateTrackingValues } from 'shared';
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
import { handleAxiosError } from '../../utils';

interface TrackingFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: CreateTrackingValues) => void;
}

const trackingFormSchema = z.object({
  trackingNumber: z.string().min(1, 'Please input your tracking number'),
  orderId: z.string().min(1, 'Please input orderId'),
  startDate: z.any().refine((value) => !!value, 'Please select a start date'),
  providerId: z
    .string({ required_error: 'Please select provider' })
    .min(1, 'Please select provider'),
  weight: z.string().optional(),
  price: z.string().optional(),
});

type TrackingFormValues = z.infer<typeof trackingFormSchema>;

const TrackingFormModal: React.FC<TrackingFormModalProps> = ({ modalTitle, isOpenModal, dataDefault, onFinish }) => {
  const form = useForm<TrackingFormValues>({
    resolver: zodResolver(trackingFormSchema),
    defaultValues: {
      trackingNumber: '',
      orderId: '',
      startDate: undefined,
      providerId: undefined,
      weight: '',
      price: '',
    },
  });
  const [openModal, setOpenModal] = isOpenModal;
  const [providers, setProviders] = React.useState<Provider[]>([]);
  const [loading, setLoading] = React.useState<boolean>(false);

  const handleGetProviders = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.providers.getProviders('');
      setProviders(resp.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    handleGetProviders();
  }, []);

  useEffect(() => {
    if (dataDefault) {
      form.reset({ ...form.getValues(), ...dataDefault });
    }
  }, [dataDefault, form]);

  const handleFinish = async (values: TrackingFormValues) => {
    const validateResult = CreateTrackingZod.safeParse(values);

    if (!validateResult.success) {
      validateResult.error.errors.forEach((err) => {
        form.setError(String(err.path[0]) as FieldPath<TrackingFormValues>, { message: err.message });
      });

      return;
    }

    onFinish(values as unknown as CreateTrackingValues);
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
        <form onSubmit={form.handleSubmit(handleFinish)} autoComplete="off" className="flex flex-col gap-5">
          <FormField
            control={form.control}
            name="trackingNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tracking Number</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="orderId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Order ID</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Start Date</FormLabel>
                <FormControl>
                  <DatePicker
                    format="YYYY-MM-DD"
                    className="w-full"
                    value={field.value}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="providerId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Provider</FormLabel>
                <FormControl>
                  <Select
                    showSearch
                    filterOption={(input, option): boolean =>
                      option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
                    }
                    placeholder="Select provider"
                    loading={loading}
                    allowClear
                    options={providers?.map((i: any) => ({ label: i.name, value: i._id }))}
                    value={field.value}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="weight"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Weight</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="price"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Price</FormLabel>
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

export default TrackingFormModal;

import { zodResolver } from '@hookform/resolvers/zod';
import React, { useEffect } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { Button, Modal, Select } from '@/components/compat';

import { UpdateOrderTrackingZod } from 'shared';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import gofoLogo from '@/assets/images/carriers/gofo.jpg';
import uspsLogo from '@/assets/images/carriers/usps.jpg';

const CARRIER_OPTIONS = [
  { value: 'USPS', label: <img src={uspsLogo} alt="USPS" className="h-3.5 w-auto" /> },
  { value: 'GOFO', label: <img src={gofoLogo} alt="GOFO" className="h-3.5 w-auto" /> },
];

const updateTrackingSchema = UpdateOrderTrackingZod.extend({
  shippingLabelUrl: UpdateOrderTrackingZod.shape.shippingLabelUrl.or(z.literal('')),
});

type UpdateTrackingValues = z.input<typeof updateTrackingSchema>;

interface UpdateTrackingFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: any) => void;
}

const UpdateTrackingFormModal: React.FC<UpdateTrackingFormModalProps> = ({
  modalTitle,
  isOpenModal,
  dataDefault,
  onFinish,
}) => {
  const form = useForm<UpdateTrackingValues>({
    resolver: zodResolver(updateTrackingSchema) as Resolver<UpdateTrackingValues>,
    defaultValues: { trackingNumber: '', shippingLabelUrl: '', carrierCode: 'USPS' },
  });
  const [openModal, setOpenModal] = isOpenModal;

  useEffect(() => {
    if (dataDefault) {
      form.reset({
        trackingNumber: dataDefault.trackingNumber ?? '',
        shippingLabelUrl: dataDefault.shippingLabelUrl ?? '',
        carrierCode: dataDefault.carrierCode ?? 'USPS',
      });
    }
  }, [dataDefault]);

  const handleFinish = (values: UpdateTrackingValues) => {
    onFinish({ ...values, shippingLabelUrl: values.shippingLabelUrl || undefined });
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
        <form
          onSubmit={form.handleSubmit(handleFinish)}
          autoComplete="off"
          className="flex flex-col gap-4"
        >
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
            name="carrierCode"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Carrier</FormLabel>
                <FormControl>
                  <Select
                    options={CARRIER_OPTIONS}
                    value={field.value || 'USPS'}
                    onChange={field.onChange}
                    className="w-full"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="shippingLabelUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Shipping Label Url</FormLabel>
                <FormControl>
                  <Input {...field} value={field.value ?? ''} />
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

export default UpdateTrackingFormModal;

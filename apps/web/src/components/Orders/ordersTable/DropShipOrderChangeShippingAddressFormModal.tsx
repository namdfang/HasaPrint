import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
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
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

type ShippingAddressValues = {
  firstName: string;
  lastName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  zip: string;
  region: string;
  country: string;
};

const emptyValues: ShippingAddressValues = {
  firstName: '',
  lastName: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  zip: '',
  region: '',
  country: '',
};

const addressFields: { name: keyof ShippingAddressValues; label: string }[] = [
  { name: 'firstName', label: 'First Name' },
  { name: 'lastName', label: 'Last Name' },
  { name: 'addressLine1', label: 'Address Line 1' },
  { name: 'addressLine2', label: 'Address Line 2' },
  { name: 'city', label: 'City' },
  { name: 'zip', label: 'Zip' },
  { name: 'region', label: 'Region' },
  { name: 'country', label: 'Country' },
];

interface DropShipOrderChangeShippingAddressFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  reload: () => void;
}

const DropShipOrderChangeShippingAddressFormModal: React.FC<DropShipOrderChangeShippingAddressFormModalProps> = ({
  modalTitle,
  isOpenModal,
  dataDefault,
  reload,
}) => {
  const form = useForm<ShippingAddressValues>({ defaultValues: emptyValues });
  const [openModal, setOpenModal] = isOpenModal;

  const onFinish = async (values: ShippingAddressValues) => {
    const dataSubmit = {
      orderId: dataDefault?._id,
      shippingAddress: values,
    };

    try {
      await RepositoryRemote.dropShipOrder.updateShippingAddress(dataSubmit);
      reload();
      setOpenModal(false);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    if (dataDefault) {
      const shippingAddress = dataDefault.shippingAddress || {};
      form.reset({
        ...emptyValues,
        ...Object.fromEntries(
          addressFields.map(({ name }) => [name, shippingAddress[name] ?? '']),
        ),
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
      }}
    >
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onFinish)}
          autoComplete="off"
          className="flex flex-col gap-4"
        >
          {addressFields.map(({ name, label }) => (
            <FormField
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{label}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}

          <Button type="primary" htmlType="submit" className="w-full">
            Save
          </Button>
        </form>
      </Form>
    </Modal>
  );
};

export { DropShipOrderChangeShippingAddressFormModal };

import React, { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Modal, Select, Switch } from '@/components/compat';

import { Status } from 'shared';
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

type ProviderFormValues = {
  name: string;
  code?: string;
  address: string;
  country: string;
  description: string;
  type: string;
};

interface ProviderFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: any) => void;
  activeRole?: any;
}

const ProviderFormModal: React.FC<ProviderFormModalProps> = ({
  modalTitle,
  isOpenModal,
  dataDefault,
  onFinish,
  activeRole,
}) => {
  const [openModal, setOpenModal] = isOpenModal;
  const [active, setActive] = activeRole;
  const [countries, setCountries] = useState({});

  const providerSchema = useMemo(
    () =>
      z.object({
        name: z.string().min(1, 'Please input name'),
        code: dataDefault ? z.string().optional() : z.string().min(1, 'Please input code'),
        address: z.string().min(1, 'Please input address'),
        country: z.string().min(1, 'Please input country'),
        description: z.string().min(1, 'Please input description'),
        type: z.string().min(1, 'Please input type'),
      }),
    [dataDefault],
  );

  const form = useForm<ProviderFormValues>({
    resolver: zodResolver(providerSchema),
    defaultValues: { name: '', code: '', address: '', country: '', description: '', type: '' },
  });

  const fetchCountries = async () => {
    try {
      const resp = await RepositoryRemote.providers.getCountries();
      setCountries(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    fetchCountries();
  }, []);

  useEffect(() => {
    if (dataDefault) {
      form.reset({
        name: dataDefault.name ?? '',
        code: dataDefault.code ?? '',
        address: dataDefault.address ?? '',
        country: dataDefault.country ?? '',
        description: dataDefault.description ?? '',
        type: dataDefault.type ?? '',
      });
    }
    setActive(dataDefault?.status === Status.Active);
  }, [dataDefault]);

  const handleFinish = (values: ProviderFormValues) => {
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
            name="address"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Address</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="country"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Country</FormLabel>
                <FormControl>
                  <Select
                    showSearch
                    filterOption={(input, option): boolean =>
                      option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
                    }
                    placeholder="Provider"
                    className="w-[400px]"
                    options={Object.entries(countries).map(([key, value]) => ({ value, label: key }))}
                    value={field.value || undefined}
                    onChange={field.onChange}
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
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Type</FormLabel>
                <FormControl>
                  <Select
                    showSearch
                    filterOption={(input, option): boolean =>
                      option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
                    }
                    placeholder="Type"
                    className="w-[400px]"
                    options={[
                      {
                        value: 'Factory',
                        label: 'Factory',
                      },
                      {
                        value: 'Stock',
                        label: 'Stock',
                      },
                    ]}
                    value={field.value || undefined}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div>
            <p className="mb-4">Active ?</p>
            <Switch
              defaultChecked={dataDefault?.status === Status.Active}
              checked={active}
              onChange={(e) => {
                setActive(e);
              }}
              style={{ marginBottom: '20px' }}
            />
          </div>

          <Button type="primary" htmlType="submit" className="w-full">
            Save
          </Button>
        </form>
      </Form>
    </Modal>
  );
};

export default ProviderFormModal;

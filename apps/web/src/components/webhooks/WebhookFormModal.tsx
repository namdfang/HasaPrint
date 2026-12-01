import React, { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Modal, Select, Switch } from '@/components/compat';

import { Status, WebhookTopic } from 'shared';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';

const webhookSchema = z.object({
  name: z.string().min(1, 'Please input your webhook name'),
  url: z.string().min(1, 'Please input your webhook url'),
  topic: z.string().min(1, 'Please input your webhook topic'),
});

type WebhookValues = z.infer<typeof webhookSchema>;

interface WebhookFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: any) => void;
  activeWebhook?: any;
}

const WebhookFormModal: React.FC<WebhookFormModalProps> = ({
  modalTitle,
  isOpenModal,
  dataDefault,
  onFinish,
  activeWebhook,
}) => {
  const [openModal, setOpenModal] = isOpenModal;
  const [active, setActive] = activeWebhook;

  const form = useForm<WebhookValues>({
    resolver: zodResolver(webhookSchema),
    defaultValues: { name: '', url: '', topic: '' },
  });

  useEffect(() => {
    if (dataDefault) {
      form.reset({
        name: dataDefault.name ?? '',
        url: dataDefault.url ?? '',
        topic: dataDefault.topic ?? '',
      });
      setActive(dataDefault.status === Status.Active);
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
        <form onSubmit={form.handleSubmit(onFinish)} className="flex flex-col gap-4">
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
            name="url"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Delivery URL</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="topic"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Topic</FormLabel>
                <FormControl>
                  <Select
                    showSearch
                    className="w-full"
                    filterOption={(input, option): boolean =>
                      option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
                    }
                    options={Object.entries(WebhookTopic)?.map(([key, value]) => ({
                      value,
                      label: key,
                    }))}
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

export default WebhookFormModal;

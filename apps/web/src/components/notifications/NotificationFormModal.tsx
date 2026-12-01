import React, { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Modal } from '@/components/compat';
import { TextArea } from '@/components/compat';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';

const notificationSchema = z.object({
  title: z.string().min(1, 'Please input your title'),
  content: z.string().min(1, 'Please input your content'),
});

type NotificationValues = z.infer<typeof notificationSchema>;

interface NotificationFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: any) => void;
}

const NotificationFormModal: React.FC<NotificationFormModalProps> = ({
  modalTitle,
  isOpenModal,
  dataDefault,
  onFinish,
}) => {
  const [openModal, setOpenModal] = isOpenModal;

  const form = useForm<NotificationValues>({
    resolver: zodResolver(notificationSchema),
    defaultValues: { title: '', content: '' },
  });

  useEffect(() => {
    if (dataDefault) {
      form.reset({
        title: dataDefault.title ?? '',
        content: dataDefault.content ?? '',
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
        <form onSubmit={form.handleSubmit(onFinish)} className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Title</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="content"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Content</FormLabel>
                <FormControl>
                  <TextArea rows={8} value={field.value} onChange={field.onChange} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="primary" htmlType="submit" className="w-full">
            Send
          </Button>
        </form>
      </Form>
    </Modal>
  );
};

export default NotificationFormModal;

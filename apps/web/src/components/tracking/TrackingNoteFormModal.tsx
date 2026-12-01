import React, { useEffect } from 'react';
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

interface TrackingNoteFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: any) => void;
}

const trackingNoteSchema = z.object({
  note: z.string().min(1, 'Please note tracking'),
});

type TrackingNoteValues = z.infer<typeof trackingNoteSchema>;

const TrackingNoteFormModal: React.FC<TrackingNoteFormModalProps> = ({
  modalTitle,
  isOpenModal,
  dataDefault,
  onFinish,
}) => {
  console.log('\u001B[36m 🚀 INFO: 🔥 dataDefault 👇\n \u001B[0m', dataDefault);

  const form = useForm<TrackingNoteValues>({
    resolver: zodResolver(trackingNoteSchema),
    defaultValues: { note: '' },
  });
  const [openModal, setOpenModal] = isOpenModal;

  useEffect(() => {
    if (dataDefault) {
      form.reset({ ...form.getValues(), ...dataDefault });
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
        <form onSubmit={form.handleSubmit(onFinish)} autoComplete="off" className="flex flex-col gap-5">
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
};

export default TrackingNoteFormModal;

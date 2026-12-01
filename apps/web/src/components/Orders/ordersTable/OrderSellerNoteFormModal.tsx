import { zodResolver } from '@hookform/resolvers/zod';
import React, { useEffect } from 'react';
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

const noteSchema = z.object({
  note: z.string().min(1, 'Please note order'),
});

type NoteValues = z.infer<typeof noteSchema>;

interface OrderSellerNoteFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: any) => void;
}

const OrderSellerNoteFormModal: React.FC<OrderSellerNoteFormModalProps> = ({
  modalTitle,
  isOpenModal,
  dataDefault,
  onFinish,
}) => {
  const form = useForm<NoteValues>({
    resolver: zodResolver(noteSchema),
    defaultValues: { note: '' },
  });
  const [openModal, setOpenModal] = isOpenModal;

  useEffect(() => {
    if (dataDefault) {
      form.reset({ note: dataDefault.note ?? '' });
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
        <form onSubmit={form.handleSubmit(onFinish)} autoComplete="off">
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

          <Button type="primary" htmlType="submit" className="w-full mt-4">
            Save
          </Button>
        </form>
      </Form>
    </Modal>
  );
};

export default OrderSellerNoteFormModal;

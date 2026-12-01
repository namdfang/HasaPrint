import React, { useEffect } from 'react';
import { Input, Button, Modal } from '@/components/compat';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';

import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';

const { TextArea } = Input;

interface BulkOrderIdModalProps {
  modalTitle: string;
  isOpenModal: any;
  onFinish: (values: any) => void;
  fieldName?: string;
  paramKey?: string;
  placeholder?: string;
}

const BulkOrderIdModal: React.FC<BulkOrderIdModalProps> = ({
  modalTitle,
  isOpenModal,
  onFinish,
  fieldName = 'externalIds',
  paramKey = 'externalIds',
  placeholder = 'Maximum is 100 orders, each line is an external order ID',
}) => {
  const [searchParams] = useSearchParams();
  const form = useForm<Record<string, string>>({
    defaultValues: { [fieldName]: '' },
  });
  const [openModal, setOpenModal] = isOpenModal;

  useEffect(() => {
    const values = searchParams.getAll(paramKey) || '';

    if (values) {
      form.reset({ [fieldName]: values.join('\n') });
    }
  }, []);

  return (
    <Modal
      title={modalTitle}
      open={openModal}
      footer={false}
      width={520}
      onCancel={() => {
        setOpenModal(false);
      }}
      destroyOnClose
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onFinish)} autoComplete="off">
          <FormField
            control={form.control}
            name={fieldName}
            render={({ field }) => (
              <FormItem className="!mb-5">
                <FormControl>
                  <TextArea
                    rows={10}
                    placeholder={placeholder}
                    className="!resize-none !font-mono !text-[12.5px]"
                    value={field.value ?? ''}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="primary" htmlType="submit" size="large" className="w-full">
            Submit
          </Button>
        </form>
      </Form>
    </Modal>
  );
};

export default BulkOrderIdModal;

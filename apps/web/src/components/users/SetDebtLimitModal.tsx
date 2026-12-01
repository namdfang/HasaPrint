import { zodResolver } from '@hookform/resolvers/zod';
import React, { useEffect, useState } from 'react';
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

import { type CreateCreditTopup } from 'shared';

const setDebtLimitSchema = z.object({
  debtLimit: z.number({
    required_error: 'Please input your debt limit',
    invalid_type_error: 'Please input your debt limit',
  }),
});

type SetDebtLimitValues = z.infer<typeof setDebtLimitSchema>;

interface SetDebtLimitModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: CreateCreditTopup) => void;
}

const SetDebtLimitModal: React.FC<SetDebtLimitModalProps> = ({ modalTitle, isOpenModal, dataDefault, onFinish }) => {
  const [openModal, setOpenModal] = isOpenModal;

  const form = useForm<SetDebtLimitValues>({
    resolver: zodResolver(setDebtLimitSchema),
    defaultValues: { debtLimit: undefined },
  });

  const [inputValue, setInputValue] = useState(dataDefault?.debtLimit?.toString() || '-');

  useEffect(() => {
    if (dataDefault) form.reset({ debtLimit: dataDefault.debtLimit });
  }, [dataDefault]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value;
    if (value === '' || value === '-') {
      setInputValue('-');
    } else {
      // Remove any non-digit characters except the leading minus sign
      value = value.replace(/[^\d-]/g, '');
      // Ensure there's only one leading minus sign
      value = '-' + value.replace(/-/g, '');
      setInputValue(value);
    }
  };

  return (
    <Modal
      title={modalTitle}
      open={openModal}
      footer={false}
      onCancel={() => {
        setOpenModal(false);
        form.reset();
      }}
    >
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit((values) => onFinish(values as unknown as CreateCreditTopup))}
          autoComplete="off"
          className="flex flex-col gap-4"
        >
          <FormField
            control={form.control}
            name="debtLimit"
            render={() => (
              <FormItem>
                <FormLabel>Debt Limit</FormLabel>
                <FormControl>
                  <Input
                    type="text"
                    value={inputValue}
                    onChange={handleInputChange}
                    onBlur={() => {
                      const numericValue = parseFloat(inputValue);
                      if (!isNaN(numericValue) && numericValue < 0 && numericValue >= -5000) {
                        form.setValue('debtLimit', numericValue);
                      } else {
                        setInputValue('-');
                        form.setValue('debtLimit', undefined as unknown as number);
                      }
                    }}
                  />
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

export { SetDebtLimitModal };

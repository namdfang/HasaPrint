import { zodResolver } from '@hookform/resolvers/zod';
import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Modal, Switch } from '@/components/compat';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';

import { Status } from 'shared';

const departmentSchema = z.object({
  name: z.string().min(1, 'Please input your department name'),
  description: z.string().optional(),
});

type DepartmentFormValues = z.infer<typeof departmentSchema>;

interface DepartmentFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: any) => void;
  activeDepartment?: any;
}

const DepartmentFormModal: React.FC<DepartmentFormModalProps> = ({
  modalTitle,
  isOpenModal,
  dataDefault,
  onFinish,
  activeDepartment,
}) => {
  const [openModal, setOpenModal] = isOpenModal;
  const [active, setActive] = activeDepartment;

  const form = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentSchema),
    defaultValues: { name: '', description: '' },
  });

  useEffect(() => {
    if (dataDefault) {
      form.reset({
        name: dataDefault.name ?? '',
        description: dataDefault.description ?? '',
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
        <form onSubmit={form.handleSubmit(onFinish)} autoComplete="off" className="flex flex-col gap-4">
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

export default DepartmentFormModal;

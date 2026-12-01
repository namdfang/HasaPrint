import { zodResolver } from '@hookform/resolvers/zod';
import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Modal, Select, Switch } from '@/components/compat';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';

import type { Role } from 'shared';
import { Status } from 'shared';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

const employeeSchema = z.object({
  fullName: z.string().min(1, 'Please input your username'),
  email: z.string().min(1, 'Please input your email'),
  phone: z
    .string()
    .min(1, 'Please input your phone number')
    .min(9, 'Phone must contain at least 9 character(s)')
    .max(15, 'Phone must contain at most 15 character(s)'),
  gender: z.string().optional(),
  address: z.string().min(1, 'Please input your address'),
  department: z
    .string()
    .min(1, 'Please input your department')
    .refine((value) => value.startsWith('PKD'), 'Department must start with PKD'),
  roleId: z.string().optional(),
  status: z.any().optional(),
});

type EmployeeFormValues = z.infer<typeof employeeSchema>;

const emptyValues: EmployeeFormValues = {
  fullName: '',
  email: '',
  phone: '',
  gender: undefined,
  address: '',
  department: '',
  roleId: undefined,
  status: undefined,
};

interface EmployeeFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: any) => void;
}

const EmployeeFormModal: React.FC<EmployeeFormModalProps> = ({ modalTitle, isOpenModal, dataDefault, onFinish }) => {
  const [openModal, setOpenModal] = isOpenModal;
  const [roles, setRoles] = useState<Role[]>();
  const [status, setStatus] = useState(dataDefault?.status);

  const form = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeSchema),
    defaultValues: emptyValues,
  });

  const fetchRoles = async (roleQuery: string) => {
    try {
      const resp = await RepositoryRemote.roles.getRoles(roleQuery);
      setRoles(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    fetchRoles('?page=1&limit=100&order=desc&status=1');
  }, []);

  useEffect(() => {
    if (dataDefault) {
      form.reset({
        ...emptyValues,
        fullName: dataDefault.fullName ?? '',
        email: dataDefault.email ?? '',
        phone: dataDefault.phone ?? '',
        gender: dataDefault.gender,
        address: dataDefault.address ?? '',
        department: dataDefault.department ?? '',
        roleId: dataDefault.roleId,
        status: dataDefault.status,
      });
    }
  }, [dataDefault]);

  const selectFilterOption = (input: string, option: any): boolean =>
    option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false;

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
            name="fullName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full Name</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input type="email" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="gender"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Gender</FormLabel>
                <Select
                  showSearch
                  filterOption={selectFilterOption}
                  options={[
                    { value: 'Male', label: 'Male' },
                    { value: 'Female', label: 'Female' },
                  ]}
                  value={field.value}
                  onChange={field.onChange}
                  className="w-full"
                />
                <FormMessage />
              </FormItem>
            )}
          />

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
            name="department"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Department</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="roleId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Role</FormLabel>
                <Select
                  showSearch
                  filterOption={selectFilterOption}
                  options={roles?.map((role: any) => ({
                    value: role._id,
                    label: role.name,
                  }))}
                  value={field.value}
                  onChange={field.onChange}
                  className="w-full"
                />
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem className="mt-2">
                <FormLabel>Status</FormLabel>
                <div>
                  <Switch
                    checked={status === Status.Active}
                    onChange={(checked) => {
                      setStatus(status === Status.Active ? '0' : '1');
                      field.onChange(checked);
                    }}
                  />
                </div>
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

export default EmployeeFormModal;

import { zodResolver } from '@hookform/resolvers/zod';
import React from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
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

import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';
import { useAuthStore } from '@/store/authStore';

const changePasswordSchema = z
  .object({
    oldPassword: z.string().min(1, 'Please input your old password'),
    newPassword: z.string().min(1, 'Please input your new password'),
    newConfirmPassword: z.string().min(1, 'Please input your new password again'),
  })
  .refine((v) => v.newPassword === v.newConfirmPassword, {
    message: 'Confirm password not match',
    path: ['newConfirmPassword'],
  });

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

interface ChangePasswordModalProps {
  modalTitle: string;
  isOpenModal: any;
}

const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ modalTitle, isOpenModal }) => {
  const [openModal, setOpenModal] = isOpenModal;
  const { profile, setProfile } = useAuthStore();

  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      oldPassword: '',
      newPassword: '',
      newConfirmPassword: '',
    },
  });

  const onFinish = async (values: ChangePasswordValues) => {
    try {
      await RepositoryRemote.users.changePassword(values);
      toast.success('Change password success !');
      setProfile({ ...profile, forcePassChange: false });
      setOpenModal(false);
    } catch (error) {
      handleAxiosError(error);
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
        <form onSubmit={form.handleSubmit(onFinish)} autoComplete="off" className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="oldPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Old Password</FormLabel>
                <FormControl>
                  <Input type="password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="newPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New Password</FormLabel>
                <FormControl>
                  <Input type="password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="newConfirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New Confirm Password</FormLabel>
                <FormControl>
                  <Input type="password" {...field} />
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

export default ChangePasswordModal;

import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Modal, Alert, Checkbox, Radio } from '@/components/compat';
import { toast } from 'sonner';
import { ALL_API_SCOPES, ApiKeyEnv, ApiScope } from 'shared';

import { RepositoryRemote } from '@/services';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { handleAxiosError } from '@/utils';

interface CreateKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (publicKey: string, secretKey: string, env: ApiKeyEnv) => void;
}

const SCOPE_LABELS: Record<ApiScope, string> = {
  [ApiScope.ProductsRead]: 'Đọc product variants',
  [ApiScope.OrdersRead]: 'Đọc đơn hàng',
  [ApiScope.OrdersWrite]: 'Tạo / cập nhật đơn',
  [ApiScope.OrdersCancel]: 'Hủy đơn',
};

const createKeySchema = z.object({
  name: z.string().min(1, 'Nhập tên cho key'),
  env: z.nativeEnum(ApiKeyEnv),
  scopes: z.array(z.nativeEnum(ApiScope)).min(1, 'Chọn ít nhất 1 quyền'),
});

type CreateKeyValues = z.infer<typeof createKeySchema>;

const CreateKeyModal: React.FC<CreateKeyModalProps> = ({ isOpen, onClose, onCreated }) => {
  const form = useForm<CreateKeyValues>({
    resolver: zodResolver(createKeySchema),
    defaultValues: {
      name: '',
      env: ApiKeyEnv.Test,
      scopes: [ApiScope.ProductsRead, ApiScope.OrdersRead],
    },
  });
  const [submitting, setSubmitting] = useState(false);

  const handleFinish = async (values: CreateKeyValues) => {
    setSubmitting(true);
    try {
      const resp = await RepositoryRemote.apiKey.createKey({
        name: values.name,
        env: values.env,
        scopes: values.scopes,
      });

      const { publicKey, secretKey } = resp.data.data;

      toast.success('Đã tạo API key');
      form.reset();
      onCreated(publicKey, secretKey, values.env);
    } catch (error) {
      handleAxiosError(error);
    }
    setSubmitting(false);
  };

  return (
    <Modal
      title="Tạo API key mới"
      open={isOpen}
      onCancel={onClose}
      onOk={form.handleSubmit(handleFinish)}
      confirmLoading={submitting}
      okText="Tạo key"
      width={520}
      destroyOnClose
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleFinish)} className="flex flex-col gap-5">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tên</FormLabel>
                <FormControl>
                  <Input placeholder="Vd: My ERP integration" maxLength={100} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="env"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Môi trường</FormLabel>
                <FormControl>
                  <Radio.Group value={field.value} onChange={(e) => field.onChange(e.target.value)}>
                    <Radio value={ApiKeyEnv.Test}>
                      <span className="font-semibold">Test</span>{' '}
                      <span className="text-gray-500 text-xs">(sandbox — không charge wallet, không gửi đơn thật)</span>
                    </Radio>
                    <br />
                    <Radio value={ApiKeyEnv.Live}>
                      <span className="font-semibold text-green-600">Live</span>{' '}
                      <span className="text-gray-500 text-xs">(production — đơn thật, charge wallet)</span>
                    </Radio>
                  </Radio.Group>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="scopes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Quyền</FormLabel>
                <FormControl>
                  <Checkbox.Group
                    className="flex flex-col gap-2"
                    value={field.value}
                    onChange={field.onChange}
                  >
                    {ALL_API_SCOPES.map((scope) => (
                      <Checkbox key={scope} value={scope}>
                        <span className="text-sm">{SCOPE_LABELS[scope]}</span>{' '}
                        <code className="text-xs text-gray-400">{scope}</code>
                      </Checkbox>
                    ))}
                  </Checkbox.Group>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Alert
            type="warning"
            showIcon
            message="Secret key chỉ hiển thị 1 lần"
            description="Sau khi tạo xong, copy secret ngay vào nơi an toàn. Nếu mất sẽ phải tạo key mới."
          />
        </form>
      </Form>
    </Modal>
  );
};

export default CreateKeyModal;

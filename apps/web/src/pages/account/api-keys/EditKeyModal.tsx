import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Tag, Modal, Checkbox } from '@/components/compat';
import { toast } from 'sonner';
import { ALL_API_SCOPES, type ApiKey, ApiKeyEnv, ApiScope } from 'shared';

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

interface EditKeyModalProps {
  apiKey: ApiKey | null;
  onClose: () => void;
  onUpdated: () => void;
}

const SCOPE_LABELS: Record<ApiScope, string> = {
  [ApiScope.ProductsRead]: 'Đọc product variants',
  [ApiScope.OrdersRead]: 'Đọc đơn hàng',
  [ApiScope.OrdersWrite]: 'Tạo / cập nhật đơn',
  [ApiScope.OrdersCancel]: 'Hủy đơn',
};

const ENV_COLORS: Record<ApiKeyEnv, string> = {
  [ApiKeyEnv.Test]: 'orange',
  [ApiKeyEnv.Live]: 'green',
};

const editKeySchema = z.object({
  name: z.string().min(1, 'Nhập tên cho key'),
  scopes: z.array(z.nativeEnum(ApiScope)).min(1, 'Chọn ít nhất 1 quyền'),
});

type EditKeyValues = z.infer<typeof editKeySchema>;

const EditKeyModal: React.FC<EditKeyModalProps> = ({ apiKey, onClose, onUpdated }) => {
  const form = useForm<EditKeyValues>({
    resolver: zodResolver(editKeySchema),
    defaultValues: { name: '', scopes: [] },
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (apiKey) {
      form.reset({
        name: apiKey.name,
        scopes: apiKey.scopes,
      });
    }
  }, [apiKey, form]);

  const handleFinish = async (values: EditKeyValues) => {
    if (!apiKey?._id) return;
    setSubmitting(true);
    try {
      await RepositoryRemote.apiKey.updateKey(apiKey._id, {
        name: values.name,
        scopes: values.scopes,
      });
      toast.success('Đã cập nhật API key');
      onUpdated();
      onClose();
    } catch (error) {
      handleAxiosError(error);
    }
    setSubmitting(false);
  };

  return (
    <Modal
      title="Chỉnh sửa API key"
      open={!!apiKey}
      onCancel={onClose}
      onOk={form.handleSubmit(handleFinish)}
      confirmLoading={submitting}
      okText="Lưu thay đổi"
      width={520}
      destroyOnClose
    >
      {apiKey && (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleFinish)} className="flex flex-col gap-5">
            <div className="flex items-center gap-2">
              <Tag color={ENV_COLORS[apiKey.env]} className="m-0 uppercase">
                {apiKey.env}
              </Tag>
              <code className="text-xs bg-gray-100 px-2 py-0.5 rounded">{apiKey.publicKey}</code>
            </div>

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
          </form>
        </Form>
      )}
    </Modal>
  );
};

export default EditKeyModal;

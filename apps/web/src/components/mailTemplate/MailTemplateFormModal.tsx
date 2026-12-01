import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Modal, Input, Select } from '@/components/compat';
import { toast } from 'sonner';

import { type CreateMailTemplateDto, type UpdateMailTemplateDto, MailType } from 'shared';
import 'react-quill/dist/quill.snow.css';
import { RepositoryRemote } from '../../services';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { handleAxiosError } from '../../utils';

const mailTemplateSchema = z.object({
  name: z.string().min(1, 'Please enter name'),
  body: z.string().min(1, 'Please enter body'),
});

type MailTemplateValues = z.infer<typeof mailTemplateSchema>;

interface MailTemplateFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  reloadData: () => void;
}

const MailTemplateFormModal: React.FC<MailTemplateFormModalProps> = ({
  modalTitle,
  isOpenModal,
  dataDefault,
  reloadData,
}) => {
  const [openModal, setOpenModal] = isOpenModal;
  const [template, setTemplate] = useState<any>(
    dataDefault || {
      name: '',
      body: '',
      variables: [],
    },
  );

  const form = useForm<MailTemplateValues>({
    resolver: zodResolver(mailTemplateSchema),
    defaultValues: { name: dataDefault?.name ?? '', body: dataDefault?.body ?? '' },
  });

  const extractVariables = (text: string): string[] => {
    const regex = /{{([^{}]+)}}/g;
    const matches = text.match(regex) || [];

    return [...new Set(matches.map((match) => match.replace(/{{|}}/g, '')))];
  };

  useEffect(() => {
    if (dataDefault) {
      setTemplate(dataDefault);
      form.reset({ name: dataDefault.name ?? '', body: dataDefault.body ?? '' });
    }
  }, [dataDefault]);

  const handleCreateMailTemplate = async (data: CreateMailTemplateDto) => {
    try {
      await RepositoryRemote.mailTemplates.createMailTemplate(data);
      toast.success('Create Mail Template success !');
      setOpenModal(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleUpdateMailTemplate = async (data: UpdateMailTemplateDto) => {
    try {
      await RepositoryRemote.mailTemplates.updateMailTemplate(dataDefault?._id, data);
      toast.success('Update Mail Template success !');
      setOpenModal(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const onFinish = () => {
    const dataSubmit = {
      ...template,
      otherPermissionIds: [],
    };

    if (!dataDefault) {
      handleCreateMailTemplate(dataSubmit);
    } else {
      handleUpdateMailTemplate(dataSubmit);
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
        <form onSubmit={form.handleSubmit(onFinish)} className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="font-semibold">Name</FormLabel>
                <FormControl>
                  <Select
                    className="w-full"
                    value={field.value || undefined}
                    options={Object.entries(MailType).map(([key, value]) => ({ key, value }))}
                    onChange={(e) => {
                      field.onChange(e);
                      setTemplate({ ...template, name: e });
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="body"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="font-semibold">Body</FormLabel>
                <FormControl>
                  <Input.TextArea
                    rows={6}
                    value={field.value}
                    onChange={(e) => {
                      const newBody = e.target.value;
                      const extractedVariables = extractVariables(newBody);
                      field.onChange(newBody);
                      setTemplate({
                        ...template,
                        body: newBody,
                        variables: extractedVariables,
                      });
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div>
            <p className="font-semibold mb-2">Variables</p>
            {template?.variables?.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {template.variables.map((variable: string, index: number) => (
                  <div key={index} className="px-2 py-1 bg-blue-100 rounded text-blue-800">
                    {`${variable}`}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-gray-500">
                No variables detected. Use {'{{variableName}}'} syntax in the body to define variables.
              </div>
            )}
          </div>

          <Button type="primary" htmlType="submit" className="w-full">
            Save
          </Button>
        </form>
      </Form>
    </Modal>
  );
};

export default MailTemplateFormModal;

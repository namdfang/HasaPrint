import React, { useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Modal, Table, Select, DatePicker, TimePicker } from '@/components/compat';
import { toast } from 'sonner';
import type { Dayjs } from 'dayjs';
import { MailType, REVERSE_MAIL_IMPORT_HEADERS } from 'shared';
import { Upload } from '@/components/icons';
import { csvParse } from 'd3-dsv';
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

const sendMailSchema = z.object({
  type: z.nativeEnum(MailType),
  scheduleDate: z.custom<Dayjs>((v) => !!v, { message: 'Please select a date' }),
  scheduleTime: z.custom<Dayjs>((v) => !!v, { message: 'Please select a time' }),
});

type SendMailValues = z.infer<typeof sendMailSchema>;

interface SendMultipleMailsModalProps {
  modalTitle?: string;
  isOpenModal: [boolean, React.Dispatch<React.SetStateAction<boolean>>];
  reload: () => void;
}

const SendMultipleMailsModal: React.FC<SendMultipleMailsModalProps> = ({
  modalTitle = 'Send Multiple Mails',
  isOpenModal,
  reload,
}) => {
  const [openModal, setOpenModal] = isOpenModal;
  const [mailData, setMailData] = useState<any[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fullBodyContent, setFullBodyContent] = useState<string | null>(null);

  const form = useForm<SendMailValues>({
    resolver: zodResolver(sendMailSchema),
    defaultValues: {
      type: MailType.Custom,
      scheduleDate: undefined,
      scheduleTime: undefined,
    },
  });

  const columns = [
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      width: '25%',
      ellipsis: true,
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      width: '20%',
      ellipsis: true,
    },
    {
      title: 'Subject',
      dataIndex: 'subject',
      key: 'subject',
      width: '15%',
      ellipsis: true,
    },
    {
      title: 'Body',
      dataIndex: 'body',
      key: 'body',
      width: '40%',
      render: (text: string) => (
        <div className="flex items-center">
          <span className="mr-2 truncate max-w-[300px]">
            {text.length > 100 ? `${text.substring(0, 100)}...` : text}
          </span>
          <Button
            type="text"
            size="small"
            className="flex items-center justify-center bg-gray-100 hover:bg-gray-200 rounded-md px-2 py-1 ml-auto"
            onClick={() => setFullBodyContent(text)}
          >
            View
          </Button>
        </div>
      ),
    },
  ];

  const onFinish = async (values: SendMailValues) => {
    if (mailData.length === 0) {
      setFileError('Lưu ý: File tải lên yêu cầu định dạng .csv');

      return;
    }

    try {
      // Send each mail item individually
      await Promise.all(
        mailData.map(async (mail) => {
          await RepositoryRemote.mailHistory.scheduleMail({
            type: values.type,
            scheduleTime: values.scheduleTime.format('HH:mm'),
            scheduleDate: values.scheduleDate.format('YYYY-MM-DD') as never,
            variables: mail,
          });
        }),
      );

      toast.success('Emails scheduled successfully');
      reload();
      handleCloseModal();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.csv')) {
      setFileError('Lưu ý: File tải lên yêu cầu định dạng .csv');

      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const csv = e.target?.result as string;
        const parsedData = csvParse(csv);

        // Convert data using header mappings
        const processedData = parsedData
          .map((row) => {
            const mappedRow: Record<string, string> = {
              email: '',
              name: '',
              subject: '',
              body: '',
            };

            // Map column values based on the header mappings
            Object.entries(row).forEach(([header, value]) => {
              const mappedKey = REVERSE_MAIL_IMPORT_HEADERS[header as keyof typeof REVERSE_MAIL_IMPORT_HEADERS];
              if (mappedKey) {
                mappedRow[mappedKey] = value || '';
              }
            });

            return mappedRow;
          })
          .filter((item) => item.email && item.name && item.subject && item.body);

        if (processedData.length === 0) {
          setFileError('File does not contain valid mail data');

          return;
        }

        setMailData(processedData);
        setFileError(null);
      } catch (error) {
        console.error('Error parsing CSV:', error);
        setFileError('Error parsing CSV file');
      }
    };

    reader.readAsText(file);
  };

  const handleDownloadTemplate = () => {
    // Redirect to Google Sheets template
    const templateUrl =
      'https://docs.google.com/spreadsheets/d/1Hm5bTx7vngk4uFgwjc4uJGK8DFslUP1RfDXHUALdo2I/edit?gid=0#gid=0';
    window.open(templateUrl, '_blank');
  };

  const clearMailData = () => {
    setMailData([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setFileError(null);
  };

  const handleCloseModal = () => {
    clearMailData();
    form.reset();
    setOpenModal(false);
  };

  return (
    <Modal
      title={modalTitle}
      open={openModal}
      footer={null}
      onCancel={handleCloseModal}
      width="85%"
      style={{
        top: 50,
        maxWidth: 1400,
      }}
      bodyStyle={{
        maxHeight: 'calc(100vh - 200px)',
        overflowY: 'auto',
        padding: '16px 24px',
      }}
    >
      {fullBodyContent && (
        <Modal
          title="Email Body"
          open={Boolean(fullBodyContent)}
          onCancel={() => setFullBodyContent(null)}
          footer={[
            <Button key="close" onClick={() => setFullBodyContent(null)}>
              Close
            </Button>,
          ]}
          width={800}
          centered
        >
          <div className="whitespace-pre-wrap max-h-[60vh] overflow-y-auto p-4">{fullBodyContent}</div>
        </Modal>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onFinish)}>
          <div className="grid grid-cols-3 gap-4 mb-6">
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <FormControl>
                    <Select className="w-full" value={field.value} onChange={field.onChange}>
                      {Object.values(MailType).map((type) => (
                        <Select.Option key={type} value={type}>
                          {type}
                        </Select.Option>
                      ))}
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="scheduleDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Schedule Date</FormLabel>
                  <FormControl>
                    <DatePicker
                      className="w-full"
                      format="MM/DD/YYYY"
                      value={(field.value ?? null) as never}
                      onChange={field.onChange}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="scheduleTime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Schedule Time</FormLabel>
                  <FormControl>
                    <TimePicker
                      format="hh:mm A"
                      className="w-full"
                      use12Hours
                      value={(field.value ?? null) as never}
                      onChange={field.onChange}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {mailData.length > 0 ? (
            <div className="mb-4" style={{ maxHeight: '50vh' }}>
              <Table
                dataSource={mailData}
                columns={columns}
                pagination={false}
                rowKey={(record, index) => `${record.email}-${index}`}
                size="small"
                scroll={{ y: 400, x: '100%' }}
                className="email-data-table"
              />
            </div>
          ) : (
            <div
              className="border-2 border-dashed border-gray-300 p-8 text-center rounded-md mb-4 cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
            >
              <p className="mb-2">
                <Upload size={24} className="mx-auto mb-2" />
              </p>
              <p className="text-lg font-medium">Click or drag file to this area to upload</p>
              <p className="text-sm text-gray-500">Support for single CSV file upload</p>
              <input
                type="file"
                ref={fileInputRef}
                accept=".csv"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
            </div>
          )}

          {fileError && <div className="text-red-500 mb-4">{fileError}</div>}
          {!fileError && !mailData.length && (
            <div className="text-red-500 mb-4">Lưu ý: File tải lên yêu cầu định dạng .csv</div>
          )}

          <div className="flex justify-end space-x-2 mt-6">
            <Button onClick={handleDownloadTemplate}>Template</Button>
            {mailData.length > 0 && <Button onClick={clearMailData}>Clear</Button>}
            <Button type="primary" htmlType="submit" disabled={mailData.length === 0}>
              Submit
            </Button>
          </div>
        </form>
      </Form>
    </Modal>
  );
};

export { SendMultipleMailsModal };

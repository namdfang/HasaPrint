import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Input } from '@/components/compat';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

const orderGenerateSchema = z.object({
  externalId: z.string().optional(),
});

type FieldType = z.infer<typeof orderGenerateSchema>;

interface OrderGenerateProps {
  issueArray: any;
  setIssueArray: any;
}

const OrderGenerate: React.FC<OrderGenerateProps> = ({ issueArray, setIssueArray }) => {
  const [externalIds, setExternalIds] = useState<string[]>([]);

  const form = useForm<FieldType>({
    resolver: zodResolver(orderGenerateSchema),
    defaultValues: { externalId: '' },
  });

  const fetchGenerateIssues = async () => {
    try {
      const resp = await RepositoryRemote.issue.generateIssues({ externalIds });
      const issues = resp.data.data;

      if (!issues.length) return;
      const newIssues = issues.map((item: any) => ({
        externalId: item.externalId,
        orderId: item._id,
      }));
      const newIssueArray = [
        ...issueArray,
        ...newIssues.filter(
          (issue: { orderId: string; externalId: string }) =>
            !issueArray.some(
              (existingIssue: { orderId: string; externalId: string }) =>
                existingIssue.orderId === issue.orderId && existingIssue.externalId === issue.externalId,
            ),
        ),
      ];
      setIssueArray(newIssueArray);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const onFinish = (values: FieldType) => {
    const ids = values.externalId
      ?.replaceAll('\n', ',')
      .split(',')
      .filter((item) => item.length)
      .map((item) => item.trim());
    setExternalIds(ids || []);
  };

  useEffect(() => {
    fetchGenerateIssues();
  }, [externalIds]);

  const onFinishFailed = (errorInfo: unknown) => {
    console.log('Failed:', errorInfo);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onFinish, onFinishFailed)} autoComplete="off">
        <FormField
          control={form.control}
          name="externalId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>List of order ID:</FormLabel>
              <FormControl>
                <Input.TextArea rows={5} required {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="text-right">
          <Button type="primary" htmlType="submit">
            Generate
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default OrderGenerate;

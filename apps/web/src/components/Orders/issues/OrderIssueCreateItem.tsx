import React, { useEffect, useState } from 'react';
import { Input as AntdInput, Select } from '@/components/compat';
import type { UseFormReturn } from 'react-hook-form';
import { IssueSolution, IssueType, type Issue } from 'shared';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useDebounce } from '../../../hooks/useDebounce';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

interface OrderIssueFormProps {
  issueNumber: number;
  issue: Issue;
  handleIssueChange: (index: number, field: string, value: any) => void;
  form: UseFormReturn<Record<string, any>>;
}

const issuePriorityOptions = [
  { label: 'Low', value: 1 },
  { label: 'Medium', value: 2 },
  { label: 'High', value: 3 },
];

const issueSolutionOptions = [
  { label: 'Refund', value: IssueSolution.Refund },
  { label: 'Replace', value: IssueSolution.Reject },
];

const issueTypeOptions = [
  { label: 'Image quality (color/appearance)', value: IssueType.ImageQuality },
  { label: 'Item damaged', value: IssueType.ItemDamaged },
  { label: 'Item missing', value: IssueType.ItemMissing },
  { label: 'Item not as expected', value: IssueType.ItemNotExpected },
  { label: 'No update from carrier', value: IssueType.NoUpdateFromCarrier },
  { label: 'Order Late production', value: IssueType.OrderLateProduction },
  { label: 'Shipping problem', value: IssueType.ShippingProblem },
  { label: 'Wrong item size/type received', value: IssueType.WrongItemSize },
  { label: 'Wrong print delivered', value: IssueType.WrongPrint },
  { label: 'Shipping to wrong address', value: IssueType.ShippingToWrongAddress },
  { label: 'Size not as expected', value: IssueType.SizeNotExpected },
  { label: 'Print missing (front/back)', value: IssueType.PrintMissing },
  { label: 'Request unlock order', value: IssueType.RequestUnlockOrder },
  { label: 'Another reason', value: IssueType.AnotherReason },
  { label: 'Cancel by buyer', value: IssueType.CancelByBuyer },
  { label: 'Relabel FBA', value: IssueType.RelabelFBA },
];
const OrderIssueCreateItem = ({ issueNumber, issue, handleIssueChange, form }: OrderIssueFormProps) => {
  const debounceOrderExternalId = useDebounce(issue?.externalId, 300);
  const [warning, setWarning] = useState(false);

  const handleCheckOrderExternalId = async () => {
    const code = debounceOrderExternalId;
    try {
      const resp = await RepositoryRemote.issue.checkOrderCode(code);
      handleIssueChange(issueNumber, 'orderId', resp.data.data.orderId);
      setWarning(false);
    } catch (error) {
      handleAxiosError(error);
      setWarning(true);
      handleIssueChange(issueNumber, 'orderId', '');
    }
  };

  useEffect(() => {
    if (debounceOrderExternalId) {
      handleCheckOrderExternalId();
    }
  }, [debounceOrderExternalId]);

  useEffect(() => {
    form.setValue(`${issueNumber}`, {
      externalId: issue.externalId,
      orderId: issue.orderId,
      type: issue.type,
      solution: issue.solution,
      priority: issue.priority,
      description: issue.description,
      effectedItem: issue.effectedItem,
    });
    console.log('issue', issue);
  }, [issue]);

  return (
    <div>
      <div className="flex flex-wrap gap-5">
        <FormField
          control={form.control}
          name={`${issueNumber}.externalId`}
          render={({ field }) => (
            <FormItem className="flex-1">
              <FormLabel>Order ID</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  value={field.value ?? ''}
                  onChange={(e) => {
                    field.onChange(e);
                    handleIssueChange(issueNumber, 'externalId', e.target.value);
                  }}
                  required
                />
              </FormControl>
              {warning && <div style={{ color: 'red', marginTop: '3px' }}>Warning: Order is invalid</div>}
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`${issueNumber}.type`}
          render={({ field }) => (
            <FormItem className="flex-1">
              <FormLabel>Type</FormLabel>
              <FormControl>
                <Select
                  showSearch
                  filterOption={(input, option): boolean =>
                    option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
                  }
                  options={issueTypeOptions}
                  value={field.value}
                  onChange={(value) => {
                    field.onChange(value);
                    handleIssueChange(issueNumber, 'type', value);
                  }}
                  className="w-[400px]"
                  aria-required
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <FormField
        control={form.control}
        name={`${issueNumber}.description`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>Issue description</FormLabel>
            <FormControl>
              <AntdInput.TextArea
                rows={5}
                value={field.value ?? ''}
                onChange={(e) => {
                  field.onChange(e);
                  handleIssueChange(issueNumber, 'description', e.target.value);
                }}
                required
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
};

export default OrderIssueCreateItem;

import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/compat';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Plus } from '@/components/icons';

import type { CreateIssuesDto, Issue } from 'shared';
import type { BreadCrumbItem } from '../../../types';
import { PATHS } from '../../../constants/paths';

import BreadCrumb from '../../../components/common/BreadCrumb';
import SectionTitle from '../../../components/common/SectionTitle';
import { Form } from '@/components/ui/form';
import OrderGenerate from '../../../components/Orders/issues/OrderGenerate';
import OrderIssueCreateItem from '../../../components/Orders/issues/OrderIssueCreateItem';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

const createIssueSchema = z.record(z.any());

export type CreateIssueFormValues = Record<string, any>;

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.ALL_ORDER,
    title: 'Orders',
  },
  {
    path: PATHS.ORDER_ISSUES,
    title: 'Issues',
  },
  {
    path: PATHS.ORDER_ISSUES_CREATE,
    title: 'Create issue',
  },
];

const OrderIssuesCreate = () => {
  const navigate = useNavigate();
  const [issueArray, setIssueArray] = useState<Issue[]>([]);
  const form = useForm<CreateIssueFormValues>({
    resolver: zodResolver(createIssueSchema),
    defaultValues: {},
  });

  const handleCreateIssue = async () => {
    try {
      await RepositoryRemote.issue.createIssue(issueArray as CreateIssuesDto);
      toast.success('Create issue success!');
    } catch (error) {
      handleAxiosError(error);
    }
    navigate('/orders/order-issues');
  };

  useEffect(() => {
    console.log('issueArray', issueArray);
  }, [issueArray]);

  const onFinishFailed = (errorInfo: unknown) => {
    console.log('Failed:', errorInfo);
  };

  const handleIssueChange = (index: number, field: string, value: any) => {
    const updatedIssues = [...issueArray];

    updatedIssues[index] = {
      ...updatedIssues[index],
      [field]: value,
    };

    setIssueArray(updatedIssues);
  };

  return (
    <div className="px-10 py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="flex flex-wrap items-center justify-between my-5">
        <SectionTitle title="Create Issues" className="text-2xl" />
      </div>

      <div className="border border-solid border-[#d9d9d9] p-5 rounded-xl mb-10">
        <h3 className="text-xl mb-1">List of orders:</h3>
        <p className="opacity-70">Enter up to 50 orders, each separated by a comma(,) space, or put in a new line.</p>
        <br />
        <OrderGenerate issueArray={issueArray} setIssueArray={setIssueArray} />
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleCreateIssue, onFinishFailed)} autoComplete="off">
          {issueArray.length > 0 &&
            issueArray.map((item, index) => (
              <div key={index} className="border border-solid border-[#d9d9d9] p-5 rounded-xl">
                <div className="flex flex-wrap items-center justify-between">
                  <h3 className="text-xl mb-1">Issue {index + 1}</h3>
                  <Button
                    className="font-bold border-0 p-0 text-[#f04438] shadow-none"
                    onClick={() => {
                      const newIssueArray = structuredClone(issueArray.filter((_, i) => i !== index));
                      setIssueArray(newIssueArray);
                    }}
                  >
                    Remove
                  </Button>
                </div>
                <OrderIssueCreateItem
                  issueNumber={index}
                  issue={item}
                  handleIssueChange={handleIssueChange}
                  form={form}
                />
              </div>
            ))}
          <div className="flex flex-wrap items-center justify-between" style={{ marginTop: '20px' }}>
            <Button
              className="flex flex-wrap items-center gap-2"
              onClick={() => setIssueArray([...issueArray, { externalId: '', orderId: '' }])}
            >
              <Plus size={17} />
              Add issue
            </Button>

            <div className="flex flex-wrap gap-2">
              <Button onClick={() => navigate('/orders/order-issues')}>Cancel</Button>
              <Button type="primary" htmlType="submit">
                Create issue
              </Button>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
};

export default OrderIssuesCreate;

import React, { useEffect, useState } from 'react';
import { Modal, Table, Dropdown, Input, Tabs } from '@/components/compat';
import { toast } from 'sonner';
import type { MenuProps, TableProps } from '@/components/compat';

import type { Issue, Order, UpdateIssueDto } from 'shared';
import { IssueStatus, PAGE_SIZE_DEFAULT } from 'shared';
import { EllipsisVertical } from '@/components/icons';
import { useSearchParams } from 'react-router-dom';
import {
  formatDate,
  handleAxiosError,
  renderPriority,
  renderStatusIssueOrder,
  renderStatusOrder,
} from '../../../utils';
import CopyButton from '../../common/CopyButton';
import { RepositoryRemote } from '../../../services';

interface OrderIssuesTabsProps {
  params: any;
  handleTableChange: any;
}

const ManagerOrderIssuesTabs: React.FC<OrderIssuesTabsProps> = ({ params, handleTableChange }) => {
  const [activeIssueStatus, setActiveIssueStatus] = useState('');
  const [statistic, setStatistic] = useState<Record<string, number>>({});
  const [issues, setIssues] = useState<{ data: Issue[]; total: number }>({ data: [], total: 0 });
  const [loading, setLoading] = useState(false);
  const [recordAction, setRecordAction] = useState<any>({});
  const [actionKey, setActionKey] = useState<string>('');
  const [systemNote, setSystemNote] = useState<string>('');
  const [openModal, setOpenModal] = useState<boolean>(false);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [searchParams, setSearchParams] = useSearchParams();
  const searchKey = searchParams.get('search') || '';
  const page = searchParams.get('page') || '1';
  const pageSize = parseInt(searchParams.get('limit') as string) || PAGE_SIZE_DEFAULT;

  const fetchIssues = async (query: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.issue.getAllIssues(query);
      setIssues(resp.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const fetchStatistic = async (query: string) => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.issue.getStatistic(query);
      setStatistic(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchStatistic('');
  }, []);

  useEffect(() => {
    console.log('statistic', statistic);
  }, [statistic]);

  // const rowSelection = {
  //   selectedRowKeys: issueSelected.map((item: any) => item._id),
  //   onChange: (_: any, selectedRows: any[]) => {
  //     const selectedRowsPackageId: any[] = [];

  //     selectedRows.forEach((item: Issue) => {
  //       selectedRowsPackageId.push({
  //         _id: item._id,
  //         code: item.code,
  //         oderId: item.orderId,
  //       });
  //     });

  //     const uniqueArray = UniqueItemFullAttribute(selectedRowsPackageId);
  //     setIssueSelected(uniqueArray);
  //   },
  // };

  useEffect(() => {
    const queryString =
      // eslint-disable-next-line no-useless-concat
      `?page=${page}&limit=${pageSize}` +
      `${activeIssueStatus.length ? `&status=${activeIssueStatus}` : ''}` +
      `${searchKey ? `&code=${searchKey}` : ''}`;
    fetchIssues(queryString);
  }, [activeIssueStatus, searchKey, page, pageSize]);

  const columns: TableProps<Issue & { order: Order }>['columns'] = [
    {
      title: 'Issue Code',
      dataIndex: 'code',
      key: 'code',
      render: (text: any, issue: any) => (
        <div className="flex gap-2 items-center">
          <CopyButton content={issue.code} size={14} />
          <div className="font-semibold cursor-pointer hover:text-primary transition-all duration-300">
            #{issue.code}
          </div>
        </div>
      ),
    },
    {
      title: 'Store',
      dataIndex: 'order.store',
      key: 'store',
      render: (value, issue) => (issue?.order?.store ? issue.order.store.name : 'No Store'),
    },
    {
      title: 'Order ID',
      dataIndex: 'order.externalId',
      key: 'order.externalId',
      render: (text: any, issue: any) => (
        <div className="flex gap-2 items-center">
          <CopyButton content={issue.orderCode} size={14} />
          <div className="font-semibold cursor-pointer hover:text-primary transition-all duration-300">
            #{issue.externalId}
          </div>
        </div>
      ),
    },
    {
      title: 'Order status',
      dataIndex: 'order.status',
      key: 'order.status',
      render: (value, issue) => renderStatusOrder(issue?.order?.status),
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
    },

    {
      title: 'Issue status',
      dataIndex: 'status',
      key: 'status',
      render: (value, issue) => renderStatusIssueOrder(issue.status as IssueStatus),
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      width: '300px',
    },
    {
      title: 'Note',
      dataIndex: 'supportNote',
      key: 'supportNote',
    },
    {
      title: 'Created date',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => {
        return formatDate(date);
      },
    },
    {
      title: 'Last Update',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      render: (date: string) => {
        return formatDate(date);
      },
    },
    {
      title: '',
      dataIndex: '',
      align: 'center',
      render: (_: any, record: any) => (
        <Dropdown menu={{ items }} trigger={['click']} placement="bottom" onOpenChange={() => setRecordAction(record)}>
          <button type="button" aria-label="Row actions" className="inline-flex items-center justify-center rounded-md p-1.5 text-ink-secondary hover:bg-accent hover:text-ink-primary focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <EllipsisVertical size={16} />
            </button>
        </Dropdown>
      ),
    },
  ];

  const items: MenuProps['items'] = [
    {
      key: '1',
      label: (
        // eslint-disable-next-line jsx-a11y/anchor-is-valid
        <a target="_blank" rel="noopener noreferrer" onClick={() => handleDropdownAction(IssueStatus.Rejected)}>
          Reject
        </a>
      ),
    },
    {
      key: '2',
      label: (
        // eslint-disable-next-line jsx-a11y/anchor-is-valid
        <a target="_blank" rel="noopener noreferrer" onClick={() => handleDropdownAction(IssueStatus.Approved)}>
          Approve
        </a>
      ),
    },
  ];

  const issueStatusTabs = [
    {
      label: `All Issue (${statistic?.total || 0})`,
      key: '',
    },
    {
      label: `Opening (${statistic.opening || 0})`,
      key: IssueStatus.Opening,
    },
    {
      label: `Approved (${statistic.approved || 0})`,
      key: IssueStatus.Approved,
    },
    {
      label: `On-hold (${statistic.onHold || 0})`,
      key: IssueStatus.OnHold,
    },
    {
      label: `Completed (${statistic.completed || 0})`,
      key: IssueStatus.Completed,
    },
    {
      label: `Rejected (${statistic.rejected || 0})`,
      key: IssueStatus.Rejected,
    },
    {
      label: `Cancelled (${statistic.cancelled || 0})`,
      key: IssueStatus.Cancelled,
    },
  ].map((tab) => ({
    ...tab,
    children: (
      <Table
        // rowSelection={{
        //   type: 'checkbox',
        //   ...rowSelection,
        // }}
        rowKey={(record) => record._id}
        columns={columns}
        dataSource={(Array.isArray(issues?.data) ? issues.data : []) as (Issue & { order: Order })[]}
        loading={loading}
        pagination={params}
        onChange={handleTableChange}
      />
    ),
    onclick: () => setActiveIssueStatus(tab.key),
  }));

  const handleDropdownAction = (key: string) => {
    setActionKey(key);
    if (recordAction.status === IssueStatus.Approved) {
      toast.info(`This transaction has been completed, cannot be ${key.toLocaleLowerCase()}`);
    } else {
      setOpenModal(true);
    }
  };

  const handleUpdateIssue = async () => {
    if (systemNote) {
      const dataSubmit: UpdateIssueDto = {
        supportNote: systemNote,
        status: actionKey as IssueStatus,
      };
      setLoading(true);
      try {
        await RepositoryRemote.issue.updateIssue(recordAction._id, dataSubmit);
        toast.success('Update issue success !');
        setOpenModal(false);
        setSystemNote('');
        setActiveIssueStatus('');
        fetchIssues('');
      } catch (error) {
        handleAxiosError(error);
      }
      setLoading(false);
    } else {
      toast.error('Please enter system note.');
    }
  };

  return (
    <div>
      <Tabs defaultActiveKey={activeIssueStatus} items={issueStatusTabs} onChange={setActiveIssueStatus} />
      <Modal
        title={`${actionKey} issue request #${recordAction?.code}`}
        open={openModal}
        onOk={handleUpdateIssue}
        onCancel={() => setOpenModal(false)}
      >
        <br />
        <Input
          name="systemNote"
          value={systemNote}
          placeholder="System Note"
          onChange={(e) => setSystemNote(e.target.value)}
        />
      </Modal>
      {/* {issueSelected.length > 0 && (
        <div className="flex flex-wrap items-center gap-5 justify-between px-5 py-2.5 rounded-xl fixed bottom-4 z-10 bg-surface-raised/95 backdrop-blur border border-primary-500/30 shadow-pop left-2 right-2 md:left-0 md:right-0 md:max-w-[900px] md:mx-auto">
          <div className="flex items-center gap-5">
            <span>{issueSelected.length} Item(s) selected</span>
            <Button onClick={() => setIssueSelected([])}>Deselect all</Button>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Button>Edit Order</Button>
            <Button type="primary">Make payment</Button>
            <Dropdown menu={{ items }} placement="bottom">
              <Button className="flex items-center gap-1">
                More actions <ChevronDown size={18} />
              </Button>
            </Dropdown>
          </div>
        </div>
      )} */}
    </div>
  );
};

export default ManagerOrderIssuesTabs;

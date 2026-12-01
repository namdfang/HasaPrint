import React, { useState } from 'react';
import { Tag, Modal, Table, Dropdown, Input } from '@/components/compat';
import { toast } from 'sonner';
import type { MenuProps } from '@/components/compat';
import type { ColumnType } from '@/components/compat';
import { MoreHorizontal, ArrowDownLeft } from '@/components/icons';
import { RoleType } from 'shared';
import type { Transaction } from 'shared';
import { useLocation } from 'react-router-dom';
import { formatDate, getTablePagination, UniqueItemFullAttribute } from '../../../utils';
import { TOPUP_STATUS } from '../../../constants/status';
import { PATHS } from '../../../constants/paths';
import type { ExportItemProps } from '.';

interface TopUpListProps {
  total: number;
  data: any;
  loading: boolean;
  tableChange: any;
  pageNumber: number;
  pageSize: number;
  userRole: string;
  processTopUp: (data: { [key: string]: string }) => void;
  rejectTopUp: (data: { [key: string]: string }) => void;
  selectExportTopups?: any;
}

interface SelectedItemProps {
  _id: string;
}

export default function TopUpList({
  total,
  data,
  loading,
  tableChange,
  pageNumber,
  pageSize,
  userRole,
  processTopUp,
  rejectTopUp,
  selectExportTopups,
}: TopUpListProps) {
  const location = useLocation();
  const [recordAction, setRecordAction] = useState<any>({});
  const [actionKey, setActionKey] = useState<string>('');
  const [systemNote, setSystemNote] = useState<string>('');
  const [openModal, setOpenModal] = useState<boolean>(false);
  const [exportTopups, setExportTopups] = selectExportTopups || [];
  const handleDropdownAction = (key: string) => {
    setActionKey(key);
    if (recordAction.status === 'Completed') {
      toast.info(`This transaction has been completed, cannot be ${key.toLocaleLowerCase()}`);
    } else {
      setOpenModal(true);
    }
  };

  const handleOk = () => {
    if (systemNote) {
      const dataSubmit = {
        transactionId: recordAction._id,
        systemNote,
      };
      if (actionKey === 'Process') processTopUp(dataSubmit);
      if (actionKey === 'Reject') rejectTopUp(dataSubmit);
      setOpenModal(false);
      setSystemNote('');
    } else {
      toast.error('Please enter system note.');
    }
  };

  const items: MenuProps['items'] = [
    {
      label: (
        <span onClick={() => handleDropdownAction('Process')} className="cursor-pointer">
          Process
        </span>
      ),
      key: '0',
    },
    {
      label: (
        <span onClick={() => handleDropdownAction('Reject')} className="cursor-pointer text-red-500">
          Reject
        </span>
      ),
      key: '1',
    },
  ];

  const chip = 'inline-flex items-center rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary ring-1 ring-surface-border';

  const columns = [
    {
      title: 'Deposit',
      dataIndex: 'externalId',
      key: 'transaction',
      width: '240px',
      fixed: 'left',
      render: (_: any, record: any) => (
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
            <ArrowDownLeft size={17} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-ink-primary">
              {record.externalId || record.code || '—'}
            </p>
            {record.topupType && <span className={`${chip} mt-1`}>{record.topupType}</span>}
          </div>
        </div>
      ),
    },
    {
      title: 'Amount',
      dataIndex: 'amount',
      key: 'amount',
      width: '120px',
      render: (_: any, record: any) => (
        <p className="text-[15px] font-semibold tabular-nums text-[#248A3D] dark:text-[#30D158]">+${record.amount}</p>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: '120px',
      render: (text: string) => {
        const statusItem = TOPUP_STATUS.find((item) => item.label === text);
        const color = statusItem ? statusItem.color : 'default';

        return <Tag color={color}>{text}</Tag>;
      },
    },
    {
      title: 'User & time',
      dataIndex: 'user',
      key: 'user',
      width: '200px',
      render: (_: any, record: any) => (
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-ink-primary">{record.user?.fullName}</p>
          <p className="mt-0.5 text-[11px] text-ink-tertiary">
            {formatDate(record.createdAt, 'YYYY/MM/DD hh:mm A')}
          </p>
        </div>
      ),
    },
    {
      title: '',
      dataIndex: 'actions',
      key: 'actions',
      width: '70px',
      fixed: 'right',
      render: (_: any, record: any) => (
        <Dropdown menu={{ items }} trigger={['click']} placement="bottom" onOpenChange={() => setRecordAction(record)}>
          <span className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-tertiary transition-colors hover:bg-surface-subtle hover:text-ink-primary">
            <MoreHorizontal size={17} />
          </span>
        </Dropdown>
      ),
    },
  ];

  if (
    ![RoleType.Admin, RoleType.SuperAdmin, RoleType.Accountant].includes(userRole as RoleType) ||
    location.pathname !== PATHS.TOPUP_MANAGER
  )
    columns.pop();

  const [transactionSelected, setTransactionSelected] = useState<SelectedItemProps[]>([]);
  const rowSelection = {
    selectedRowKeys: transactionSelected.map((item: SelectedItemProps) => item._id),
    onChange: (_: any, selectedRows: any[]) => {
      const selectedRowsPackageId: SelectedItemProps[] = [];
      const exportRows: ExportItemProps[] = [];

      selectedRows.forEach((transaction: Transaction) => {
        selectedRowsPackageId.push({
          _id: transaction._id,
        });

        exportRows.push({
          code: transaction.code || '',
          sellerNote: transaction.sellerNote || '',
          systemNote: transaction.systemNote || '',
          externalId: transaction.externalId || '',
          amount: transaction.amount || '',
          balanceBefore: transaction.balanceBefore || '',
          balanceAfter: transaction.balanceAfter || '',
          imageId: transaction.imageId || '',
          referenceIds: transaction.referenceIds?.map((id: string) => id.toString()).join(';') || '',
          storeCode: transaction.storeCode || '',
          status: transaction.status || '',
          method: transaction.method || '',
          type: transaction.type || '',
          topupType: transaction.topupType || '',
          currency: transaction.currency || '',
          userId: transaction.userId || '',
          processById: transaction.processById || '',
        });
      });

      const uniqueArray = UniqueItemFullAttribute(selectedRowsPackageId);
      setTransactionSelected(uniqueArray);
      setExportTopups(exportRows);
    },
  };

  return (
    <div>
      <Table
        columns={columns as ColumnType<any>[]}
        rowSelection={{
          type: 'checkbox',
          ...rowSelection,
        }}
        rowKey={(record) => record._id}
        dataSource={data}
        loading={loading}
        onChange={tableChange}
        pagination={getTablePagination(pageNumber, pageSize, total)}
        scroll={{ x: 1000 }}
      />
      <Modal
        title={`${actionKey} topup request ${recordAction?.externalId || recordAction?.code || ''}`}
        open={openModal}
        onOk={handleOk}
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
    </div>
  );
}

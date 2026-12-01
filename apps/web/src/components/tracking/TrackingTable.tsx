import type { MenuProps } from '@/components/compat';
import { Button, Tooltip, Table, Dropdown } from '@/components/compat';
import { toast } from 'sonner';
import type { ColumnType } from '@/components/compat';
import { EllipsisVertical, MessageCircleWarning } from '@/components/icons';
import React, { useEffect, useState } from 'react';
import type { Tracking } from 'shared';
import { RoleType } from 'shared';
import moment from 'moment';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw } from '@/components/icons';
import { UniqueItemFullAttribute, formatDate, handleAxiosError } from '../../utils/index';
import { renderStatusTracking } from '../../utils/orders';
import CopyButton from '../common/CopyButton';
import { useAuthStore } from '../../store/authStore';
import TrackingFormModal from './TrackingFormModal';
import TrackingDetailDrawer from './TrackingDetailDrawer';
import TrackingNoteFormModal from './TrackingNoteFormModal';
import { RepositoryRemote } from '../../services';
import type { ExportItemTrackingProps } from '../../pages/trackings';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface SelectedItemProps {
  _id: string;
  trackingNumber: string;
  orderId: string;
  status: string;
}

export default function TrackingTable({
  params,
  trackings,
  loading,
  handleTableChange,
  reload,
  selectExportTrackings,
}: {
  params: any;
  trackings: Tracking[];
  loading: boolean;
  handleTableChange: (data: any) => void;
  reload: () => void;
  selectExportTrackings: any;
}) {
  const [recordAction, setRecordAction] = useState<any>({});
  const [trackingSelected, setTrackingSelected] = useState<SelectedItemProps[]>([]);
  const [dataFormDefault, setDataFormDefault] = useState<any>({});
  const [openEditModal, setOpenEditModal] = useState<boolean>(false);
  const [openEditNoteModal, setOpenEditNoteModal] = useState<boolean>(false);
  const [openDeleteConfirm, setOpenDeleteConfirm] = useState(false);
  const [dataNoteFormDefault, setDataNoteFormDefault] = useState<any>({});
  const [trackingDataTable, setTrackingDataTable] = useState(trackings);
  const { profile } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const idTrackingDetail = searchParams.get('idTrackingDetail');
  const [exportTrackings, setExportTrackings] = selectExportTrackings;
  // const location = useLocation();
  const [showDetailTracking, setShowDetailTracking] = useState({
    show: !!idTrackingDetail,
    trackingId: idTrackingDetail || '',
    previousSearch: new URLSearchParams(),
    trackingNumber: '',
  });

  const onCloseDrawer = () => {
    const params = showDetailTracking.previousSearch;
    const hasValues = params.toString() !== '';
    if (hasValues) {
      setSearchParams({ ...Object.fromEntries(showDetailTracking.previousSearch || '') });
    } else setSearchParams({ page: '1', limit: '20' });
    setShowDetailTracking({ show: false, trackingId: '', previousSearch: new URLSearchParams(), trackingNumber: '' });
    searchParams.delete('idTrackingDetail');
  };

  useEffect(() => {
    setTrackingDataTable(trackings);
  }, [trackings]);

  const rowSelection = {
    selectedRowKeys: trackingSelected.map((item: SelectedItemProps) => item._id),
    onChange: (_: any, selectedRows: any[]) => {
      const selectedRowsPackageId: SelectedItemProps[] = [];
      const exportRows: ExportItemTrackingProps[] = [];

      selectedRows.forEach((tracking: Tracking) => {
        selectedRowsPackageId.push({
          _id: tracking._id as string,
          trackingNumber: (tracking.trackingNumber as string) ?? '',
          orderId: tracking.orderId ?? '',
          status: tracking.status as string,
        });

        exportRows.push({
          trackingNumber: tracking.trackingNumber,
          orderId: tracking.orderId,
          status: tracking.status,
          detail: tracking.detail,
          lastFetchedAt: tracking.lastFetchedAt,
          carrier: tracking.carrier,
          userId: tracking.userId,
          providerId: tracking.providerId,
          weight: tracking.weight,
          note: tracking.note,
          price: tracking.price,
        });
      });

      const uniqueArray = UniqueItemFullAttribute(selectedRowsPackageId);
      setTrackingSelected(uniqueArray);
      setExportTrackings(exportRows);
    },
  };

  const handleDeleteTracking = async (id: string) => {
    try {
      await RepositoryRemote.trackings.deleteTracking(id);
      toast.success('Delete successfully');
      reload();
    } catch (error) {
      toast.error(handleAxiosError(error));
    }
  };

  const handleDropdownAction = (key: string, record?: any) => {
    if (key === 'edit') {
      const dataDefaultValue = {
        trackingNumber: recordAction?.trackingNumber,
        orderId: recordAction?.orderId,
        startDate: moment(recordAction?.startDate),
        providerId: recordAction?.provider?._id,
        weight: recordAction?.weight,
        price: recordAction?.price,
      };

      setOpenEditModal(true);
      setDataFormDefault(dataDefaultValue);
    } else if (key === 'delete') {
      setOpenDeleteConfirm(true);
    } else if (key === 'note') {
      const dataDefaultValue = {
        note: record?.note,
      };
      setOpenEditNoteModal(true);
      setDataNoteFormDefault(dataDefaultValue);
    }
  };

  useEffect(() => {
    if (recordAction === 'note') {
      handleDropdownAction('note');
    }
  }, [recordAction]);

  const columns = [
    {
      title: 'Tracking Number',
      dataIndex: 'trackingNumber',
      key: 'trackingNumber',
      align: 'left',
      fixed: 'left',
      width: 240,
      render: (text: any, record: { _id: string; trackingNumber: string; note: string }) => {
        return (
          <div className="">
            <div className="flex gap-2 items-center">
              <CopyButton content={record.trackingNumber} size={14} />
              <div
                className="font-semibold cursor-pointer hover:text-primary transition-all duration-300"
                onClick={() => {
                  setShowDetailTracking({
                    show: true,
                    trackingId: record._id,
                    previousSearch: searchParams,
                    trackingNumber: record.trackingNumber,
                  });
                  setSearchParams({ idTrackingDetail: record._id });
                }}
              >
                {record.trackingNumber}
              </div>
            </div>
            <MessageCircleWarning
              onClick={() => {
                setRecordAction(record);
                handleDropdownAction('note', record);
              }}
              size={16}
              className="cursor-pointer text-ink-tertiary font-normal rounded-sm mr-1"
            />
            {record.note && (
              <Tooltip title={record.note} className="text-primary">
                {record.note.slice(0, 16)}
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: 'Order ID',
      dataIndex: 'orderId',
      key: 'orderId',
      align: 'left',
      width: 240,
      render: (orderId: string) => {
        return (
          <div>
            <p className="text-left font-semibold">
              <CopyButton content={orderId || ''} size={14} /> {orderId}
            </p>
          </div>
        );
      },
    },
    {
      title: 'Shipping Label URL',
      dataIndex: 'shippingLabelUrl',
      editable: true,
      width: '230px',
      render: (_: any, record: any) => {
        return (
          <div>
            <div>
              <div className="flex justify-between gap-2 items-center">
                <Tooltip title={record.shippingLabelUrl || ''}>
                  <a
                    href={record.shippingLabelUrl || ''}
                    target="_blank"
                    rel="noreferrer"
                    className="line-clamp-1 w-fit"
                  >
                    {record.shippingLabelUrl || ''}
                  </a>
                </Tooltip>
                <div className="shrink-0 flex justify-center items-center">
                  <CopyButton content={record.shippingLabelUrl || ''} size={16} />
                </div>
              </div>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (_: any, record: any) => (
        <div className="inline-flex">
          {renderStatusTracking(record.status)}
          {[RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics].includes(profile?.role.name) && (
            <RefreshCw
              size={16}
              onClick={() => handleRefresh(record._id)}
              className="cursor-pointer text-ink-tertiary hover:text-primary-500 transition-transform transform hover:scale-110 active:scale-95"
            />
          )}
        </div>
      ),
    },
    {
      title: 'LastFetchedAt',
      dataIndex: 'lastFetchedAt',
      key: 'lastFetchedAt',
      width: 240,
      render: (date: string) => {
        return date ? formatDate(date) : '';
      },
    },
    {
      title: 'Detail',
      dataIndex: 'detail',
      key: 'detail',
      width: 300,
    },
    {
      title: 'Provider',
      dataIndex: 'provider',
      key: 'provider',
      width: 120,
      render: (provider: { name: string }) => provider?.name || 'N/A',
    },
    {
      title: 'Department',
      dataIndex: 'department',
      key: 'department',
      width: 120,
      render: (_: any, record: any) => record?.department?.name || 'N/A',
    },
    {
      title: 'User',
      dataIndex: 'user',
      key: 'user',
      width: 120,
      render: (user: { name: string }) => user?.name || 'N/A',
    },
    {
      title: 'Weight',
      dataIndex: 'weight',
      key: 'weight',
      width: 120,
    },
    {
      title: 'Price',
      dataIndex: 'price',
      key: 'price',
      width: 120,
    },
    {
      title: 'Start Date',
      dataIndex: 'startDate',
      key: 'startDate',
      width: 110,
      render: (date: string) => {
        return formatDate(date);
      },
    },
    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 110,
      render: (date: string) => {
        return formatDate(date);
      },
    },
    {
      title: 'Updated',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 110,
      render: (date: string) => {
        return formatDate(date);
      },
    },
    {
      title: '',
      dataIndex: '',
      width: 50,
      fixed: 'right',
      render: (_: any, record: any) =>
        trackingSelected.length === 0 &&
        [RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics].includes(profile?.role.name as RoleType) && (
          <Dropdown
            menu={{ items: (profile?.role.name === RoleType.Admin || profile?.role.name === RoleType.SuperAdmin) ? items : [] }}
            trigger={['click']}
            placement="bottom"
            onOpenChange={() => setRecordAction(record)}
          >
            <span className="cursor-pointer">
              <EllipsisVertical size={17} />
            </span>
          </Dropdown>
        ),
    },
  ];

  const handleRefresh = async (id: string) => {
    const res = await RepositoryRemote.trackings.refreshSingleTracking(id);
    const updatedTracking = res.data.data;
    const newTableData = trackingDataTable.map((item) => (item._id === updatedTracking._id ? updatedTracking : item));
    setTrackingDataTable(newTableData);
    toast.success('Refresh single tracking succeed!');
  };

  const items: MenuProps['items'] = [
    {
      key: '0',
      label: (
        <p onClick={() => handleDropdownAction('edit')} className="cursor-pointer">
          Edit
        </p>
      ),
    },
    {
      key: '2',
      label: (
        <p onClick={() => handleDropdownAction('delete')} className="cursor-pointer text-red-500">
          Delete
        </p>
      ),
    },
  ];

  const onFinish = async (values: any) => {
    const dataSubmit = {
      ...values,
      startDate: values.startDate ? values.startDate.format('YYYY-MM-DD') : undefined,
    };

    try {
      await RepositoryRemote.trackings.updateTracking(recordAction._id, dataSubmit);
      toast.success('Update tracking success!');
      setOpenEditModal(false);
      reload();
    } catch (error) {
      toast.error(handleAxiosError(error));
    }
  };

  const onFinishNote = async (values: any) => {
    const dataSubmit = {
      ...values,
    };

    try {
      await RepositoryRemote.trackings.updateNoteTracking(recordAction._id, dataSubmit);
      toast.success('Update tracking note success!');
      setOpenEditNoteModal(false);
      reload();
    } catch (error) {
      toast.error(handleAxiosError(error));
    }
  };


  return (
    <div>
      
      <Table
        rowSelection={{
          type: 'checkbox',
          ...rowSelection,
        }}
        rowKey={(record) => record._id}
        scroll={{ x: 1500 }}
        columns={columns as ColumnType<any>[]}
        dataSource={trackingDataTable}
        className="font-normal"
        loading={loading}
        bordered
        pagination={params}
        onChange={handleTableChange}
      />
      {showDetailTracking.show && (
        <TrackingDetailDrawer
          trackingNumber={showDetailTracking.trackingNumber}
          trackingId={showDetailTracking.trackingId}
          onCloseDrawer={onCloseDrawer}
          isOpen={showDetailTracking.show}
        />
      )}
      {trackingSelected.length > 0 &&
        [RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics].includes(profile?.data?.role.name as RoleType) && (
          <div className="flex flex-wrap items-center gap-5 justify-between px-5 py-2.5 rounded-xl fixed bottom-4 z-10 bg-surface-raised/95 backdrop-blur border border-primary-500/30 shadow-pop left-2 right-2 md:left-0 md:right-0 md:max-w-[900px] md:mx-auto">
            <div className="flex items-center gap-5">
              <span>{trackingSelected.length} Item(s) selected</span>
              <Button onClick={() => setTrackingSelected([])}>Deselect all</Button>
            </div>
          </div>
        )}
      <TrackingFormModal
        modalTitle="Update tracking"
        isOpenModal={[openEditModal, setOpenEditModal]}
        dataDefault={dataFormDefault}
        onFinish={onFinish}
      />
      <TrackingNoteFormModal
        modalTitle="Update tracking note"
        isOpenModal={[openEditNoteModal, setOpenEditNoteModal]}
        dataDefault={dataNoteFormDefault}
        onFinish={onFinishNote}
      />

      <AlertDialog open={openDeleteConfirm} onOpenChange={setOpenDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete tracking{recordAction?.trackingNumber ? ` ${recordAction.trackingNumber}` : ''}?
            </AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => handleDeleteTracking(recordAction._id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

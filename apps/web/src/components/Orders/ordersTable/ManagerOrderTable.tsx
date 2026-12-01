import type { MenuProps, ColumnType, TablePaginationConfig } from '@/components/compat';
import { Button, Tag, Modal, Dropdown, Input, Switch, Table } from '@/components/compat';
import { toast } from 'sonner';
import { ChevronDown, EllipsisVertical } from '@/components/icons';
import React, { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { type IdMessageDto, RoleType, type LineItem, type Order, OrderStatus } from 'shared';
import OrderDetailDrawer from '../../../pages/orders/allOrders/OrderDetailDrawer';
import { UniqueItemFullAttribute, formatDate, handleAxiosError } from '../../../utils/index';
import { renderStatusCancelOrder, renderStatusOrder, renderStatusTracking } from '../../../utils/orders';
import CopyButton from '../../common/CopyButton';
import { TopUpModal } from './TopUpModal';
import type { ExportItemProps } from '../../../pages/orders/allOrders';
import { useAuthStore } from '../../../store/authStore';
import { RepositoryRemote } from '../../../services';
import OrderSellerNoteFormModal from './OrderSellerNoteFormModal';
import OrderSystemNoteFormModal from './OrderSystemNoteFormModal';
import { order } from '@/services/order';
import { OrderChangeShippingAddressFormModal } from './OrderChangeShippingAddressFormModal';
import {
  DateCell,
  LogisticsCell,
  MoneyCell,
  OrderIdentityCell,
  PaidCell,
  ProductSummaryCell,
  ThumbStack,
  formatMoney,
} from './cells';

interface SelectedItemProps {
  _id: string;
  total: number;
  isPaid: boolean;
}

interface SelectedCancelItemProps {
  _id: string;
  code: string;
  status: string;
}
export default function OrderTable({
  params,
  orders,
  loading,
  selectExportOrders,
  handleTableChange,
  reload,
}: {
  params: any;
  orders: Order[];
  loading: boolean;
  selectExportOrders: any;
  handleTableChange: (pagination: TablePaginationConfig, filters: any, sorter: any) => void;
  reload: () => void;
}) {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [exportOrders, setExportOrders] = selectExportOrders;
  const idOrderDetail = searchParams.get('idOrderDetail');
  const [refund, setRefund] = useState(false);
  const [orderSelected, setOrderSelected] = useState<SelectedItemProps[]>([]);
  const [cancelOrderSelected, setCancelOrderSelected] = useState<SelectedCancelItemProps[]>([]);
  const [recordAction, setRecordAction] = useState<any>({});
  const [isModalBalanceOpen, setIsModalBalanceOpen] = useState<boolean>(false);
  const [isModalCancelOrderOpen, setIsModalCancelOrderOpen] = useState<boolean>(false);
  const [isModalSendProviderResultOpen, setIsModalSendProviderResultOpen] = useState<boolean>(false);
  const [isModalArchivedOrderOpen, setIsModalArchivedOrderOpen] = useState<boolean>(false);
  const [isModalDeleteOrderOpen, setIsModalDeleteOrderOpen] = useState<boolean>(false);
  const [isModalTopUp, setIsModalTopUp] = useState<boolean>(false);
  const [isModalTopUpStep, setIsModalTopUpStep] = useState<boolean>(false);
  const [isOpenModalChangeShippingAddress, setIsOpenModalChangeShippingAddress] = useState<boolean>(false);
  const [orderChangeShippingAddress, setOrderChangeShippingAddress] = useState<any>({});
  const [orderDataTable, setOrderDataTable] = useState(orders);
  const { profile } = useAuthStore();
  const [showDetailOrder, setShowDetailOrder] = useState({
    show: !!idOrderDetail,
    orderId: idOrderDetail || '',
    previousSearch: new URLSearchParams(),
    orderCode: '',
  });
  const [sendProviderResults, setSendProviderResults] = useState<IdMessageDto[]>([]);

  const [openEditSellerNoteModal, setOpenEditSellerNoteModal] = useState<boolean>(false);
  const [dataSellerNoteFormDefault, setDataSellerNoteFormDefault] = useState<any>({});
  const [openEditSystemNoteModal, setOpenEditSystemNoteModal] = useState<boolean>(false);
  const [dataSystemNoteFormDefault, setDataSystemNoteFormDefault] = useState<any>({});

  const [refundPercentage, setRefundPercentage] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundNote, setRefundNote] = useState('');

  useEffect(() => {
    setOrderDataTable(orders);
  }, [orders]);

  const rowSelection = {
    selectedRowKeys: orderSelected.map((item: SelectedItemProps) => item._id),
    onChange: (_: any, selectedRows: any[]) => {
      const selectedRowsPackageId: SelectedItemProps[] = [];
      const exportRows: ExportItemProps[] = [];
      const cancelRows: SelectedCancelItemProps[] = [];

      selectedRows.forEach((order: Order) => {
        const quantity = order.lineItems.length
          ? order.lineItems.reduce((acc: any, item: any) => acc + item.quantity, 0)
          : 0;

        selectedRowsPackageId.push({
          _id: order._id,
          total: order.total,
          isPaid: order.isPaid,
        });

        cancelRows.push({
          _id: order._id,
          code: order.code,
          status: order.status,
        });

        order.lineItems.forEach((lineItem: any) => {
          const options = lineItem.variantLabel.split(' / ');

          exportRows.push({
            externalId: order.externalId || '',
            orderCode: order.code || '',
            store: order.store?.name || '',
            labelService: order.labelService || '',
            shippingMethod: order.shippingMethod || '',
            shippingType: order.shippingType || '',
            status: order.status || '',
            idPaid: order.isPaid ? 'Paid' : 'Unpaid',
            firstName: order.shippingAddress?.firstName || '',
            lastName: order.shippingAddress?.lastName || '',
            email: order.shippingAddress?.email || '',
            phone: order.shippingAddress?.phone || '',
            country: order.shippingAddress?.country || '',
            region: order.shippingAddress?.region || '',
            addressLine1: order.shippingAddress?.addressLine1 || '',
            addressLine2: order.shippingAddress?.addressLine2 || '',
            city: order.shippingAddress?.city || '',
            zip: order.shippingAddress?.zip || '',
            provider: order.provider.name || '',
            productName: lineItem.productTitle || '',
            variantId: lineItem.variantId || '',
            variantLabel: lineItem.variantLabel || '',
            printArea: options[2] || '',
            quantity,
            frontArtworkUrl: lineItem.frontArtworkUrl || '',
            backArtworkUrl: lineItem.backArtworkUrl || '',
            mockupUrl1: (lineItem.mockups && lineItem.mockups[0]?.url) || '',
            shippingLabelUrl: order.labelFile?.url || '',
            trackingNumber: order.tracking?.trackingNumber || '',
            sellerNote: order.sellerNote || '',
            orderTotal: order.total || '',
            // kế toán không cần tính tiền cho các đơn đã refunded
            itemTotal:
              order.status === OrderStatus.Refunded &&
              (profile?.role.name === RoleType.Accountant || (profile?.role.name === RoleType.Admin || profile?.role.name === RoleType.SuperAdmin))
                ? 0
                : lineItem.total || '',
            barCodeUrl: order.barCodeUrl || '',
            qrCodeUrl: order.qrCodeUrl || '',
            createdAt: order.createdAt || '',
            updatedAt: order.updatedAt || '',
            sellerEmail: order.user?.email || '',
            department: order.user?.department || '',
            providerOptionalSku: lineItem.providerOptionalSku || '',
          });
        });
      });

      const uniqueArray = UniqueItemFullAttribute(selectedRowsPackageId);
      setOrderSelected(uniqueArray);
      setCancelOrderSelected(cancelRows);
      setExportOrders(exportRows);
    },
  };

  const onCloseDrawer = () => {
    const params = showDetailOrder.previousSearch;
    const hasValues = params.toString() !== '';
    if (hasValues) {
      setSearchParams({ ...Object.fromEntries(showDetailOrder.previousSearch || '') });
    } else setSearchParams({ page: '1', limit: '20' });
    setShowDetailOrder({ show: false, orderId: '', previousSearch: new URLSearchParams(), orderCode: '' });
    searchParams.delete('idOrderDetail');
  };

  const handleInsufficientBalance = () => {
    setIsModalBalanceOpen(false);
    setIsModalTopUp(true);
  };

  const columnsConfirm = [
    {
      title: 'Code',
      dataIndex: 'code',
      key: 'code',
      align: 'left',
      width: 200,
      render: (text: string) => <p className="text-left">{text}</p>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      align: 'center',
      width: 200,
      render: (status: string) => renderStatusCancelOrder(status),
    },
  ];

  const columnsSendProviderResults = [
    {
      title: 'Order ID',
      dataIndex: 'id',
      key: 'id',
      align: 'left',
      width: 200,
      render: (text: string) => (
        <div>
          <p className="text-left font-semibold">
            <CopyButton content={text} size={14} /> {text}
          </p>
        </div>
      ),
    },
    {
      title: 'Message',
      dataIndex: 'message',
      key: 'message',
      align: 'center',
      width: 200,
      render: (_, record: IdMessageDto) =>
        record.code === 200 ? <Tag color="green">{record.message}</Tag> : <Tag color="red">{record.message}</Tag>,
    },
  ];

  const columns = [
    {
      title: 'Order ID',
      dataIndex: 'code',
      key: 'code',
      align: 'left',
      width: 220,
      render: (
        text: any,
        record: { _id: string; code: string; externalId: string; sellerNote: string; systemNote: string },
      ) => {
        const openDetail = () => {
          setShowDetailOrder({
            show: true,
            orderId: record._id,
            previousSearch: searchParams,
            orderCode: record.code,
          });
          setSearchParams({ idOrderDetail: record._id });
        };

        return (
          <OrderIdentityCell
            externalId={record.externalId}
            code={record.code}
            onOpen={openDetail}
            sellerNote={record.sellerNote}
            systemNote={record.systemNote}
            showSellerNote={[RoleType.Admin, RoleType.SuperAdmin, RoleType.SellerManager, RoleType.Seller].includes(profile?.role?.name)}
            showSystemNote={[RoleType.Admin, RoleType.SuperAdmin].includes(profile?.role?.name)}
            onEditSellerNote={() => {
              setRecordAction(record);
              handleAction('seller-note', record);
            }}
            onEditSystemNote={() => {
              setRecordAction(record);
              handleAction('system-note', record);
            }}
          />
        );
      },
    },
    {
      title: 'Artworks',
      dataIndex: 'artworks',
      key: 'artworks',
      align: 'left',
      width: 160,
      render: (_: any, order: Order) => {
        const artworks: any[] = [];

        order.lineItems.forEach((item: any) => {
          if (item.frontArtwork)
            artworks.push({
              thumbUrl: item.frontArtwork.thumbUrl,
              previewUrl: item.frontArtwork.previewUrl,
            });
          if (item.backArtwork)
            artworks.push({
              thumbUrl: item.backArtwork.thumbUrl,
              previewUrl: item.backArtwork.previewUrl,
            });
          if (item.leftArtwork)
            artworks.push({
              thumbUrl: item.leftArtwork.thumbUrl,
              previewUrl: item.leftArtwork.previewUrl,
            });
          if (item.rightArtwork)
            artworks.push({
              thumbUrl: item.rightArtwork.thumbUrl,
              previewUrl: item.rightArtwork.previewUrl,
            });
        });

        return <ThumbStack max={2} items={artworks} />;
      },
    },
    {
      title: 'Mockups',
      dataIndex: 'mockups',
      key: 'mockups',
      align: 'left',
      width: 160,
      render: (_: any, record: Order) => {
        const mockups: any[] = [];

        record.lineItems.forEach((item: any) => {
          if (item.mockups.length) {
            item.mockups.forEach((mockup: any) => {
              mockups.push({
                thumbUrl: mockup.thumbUrl,
                previewUrl: mockup.previewUrl,
              });
            });
          }
        });

        return <ThumbStack max={2} items={mockups} />;
      },
    },
    {
      title: 'Products',
      dataIndex: 'products',
      key: 'products',
      align: 'left',
      width: 250,
      render: (_: unknown, order: Order) => {
        const products: any[] = [];
        order.lineItems.forEach((item: any) => {
          if (item.product) {
            products.push({
              productTitle: item.productTitle,
              thumbUrl: item.product?.images?.[0]?.thumbUrl,
              previewUrl: item.product?.images?.[0]?.previewUrl,
              variantLabel: item.variantLabel,
            });
          }
        });

        const first = products[0];

        return (
          <ProductSummaryCell
            title={first?.productTitle}
            thumbUrl={first?.thumbUrl}
            previewUrl={first?.previewUrl}
            variantLabel={first?.variantLabel}
            providerName={order.provider.name || ''}
            extraCount={Math.max(products.length - 1, 0)}
            meta={order.providerOrderId ? [{ value: order.providerOrderId, copy: order.providerOrderId }] : []}
          />
        );
      },
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: string, record: Order) => renderStatusOrder(status, undefined, record),
    },
    {
      title: 'Paid',
      dataIndex: 'isPaid',
      key: 'isPaid',
      width: 70,
      render: (isPaid: boolean) => <PaidCell isPaid={isPaid} />,
    },
    {
      title: 'Tracking',
      dataIndex: 'tracking',
      key: 'tracking',
      width: 130,
      render: (tracking: { trackingNumber?: string } | undefined, record: Order) => (
        <LogisticsCell
          recipient={`${record?.shippingAddress?.firstName || ''} ${record?.shippingAddress?.lastName || ''}`}
          shippingType={record.shippingType}
          statusNode={renderStatusTracking(record.trackingStatus)}
          trackingNumber={tracking?.trackingNumber}
        />
      ),
    },
    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 140,
      render: (date: string, order: Order) => (
        <DateCell date={formatDate(date)} byName={order.user?.email} byEmail={order.user?.department?.name} />
      ),
    },
    {
      title: 'Updated',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 110,
      sorter: true,
      sortDirections: ['descend'],
      render: (date: string) => {
        return formatDate(date);
      },
    },
    {
      title: 'Total',
      dataIndex: 'total',
      key: 'total',
      align: 'right',
      fixed: 'right',
      width: 90,
      render: (text: any, order: Order) => {
        const totalQuantity =
          order.lineItems.length && order.lineItems.reduce((acc: any, item: LineItem) => acc + item.quantity, 0);

        return (
          <div className="flex flex-col items-end gap-0.5">
            <MoneyCell total={order.total} items={order.lineItems.length} quantity={totalQuantity || 0} />
            {(profile?.role.name === RoleType.Admin || profile?.role.name === RoleType.SuperAdmin) && (
              <span className="text-[11px] tabular-nums text-ink-tertiary">Cost: {formatMoney(order.baseCost)}</span>
            )}
          </div>
        );
      },
    },
    {
      title: '',
      dataIndex: '',
      width: 50,
      render: (_: any, record: any) =>
        orderSelected.length === 0 && (
          <Dropdown
            menu={{ items: (profile?.role.name === RoleType.Admin || profile?.role.name === RoleType.SuperAdmin) ? items : [] }}
            trigger={['click']}
            placement="bottom"
            onOpenChange={() => setRecordAction(record)}
          >
            <button type="button" aria-label="Row actions" className="inline-flex items-center justify-center rounded-md p-1.5 text-ink-secondary hover:bg-accent hover:text-ink-primary focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <EllipsisVertical size={16} />
              </button>
          </Dropdown>
        ),
    },
  ];

  const sendToProvider = async (record: any) => {
    const dataSubmit = {
      orderIds: orderSelected.length > 0 ? orderSelected.map((item: SelectedItemProps) => item._id) : [record._id],
    };

    if (record) {
      try {
        const resp = await RepositoryRemote.order.sendToProvider(dataSubmit);
        toast.success('Send to provider success !');
        setSendProviderResults(resp?.data?.data as IdMessageDto[]);
        setIsModalSendProviderResultOpen(true);
      } catch (error) {
        handleAxiosError(error);
        toast.error('Send to provider fail !');
      }
    }
  };

  const bulkSendToStockProvider = async (record: any) => {
    const dataSubmit = {
      orderIds: orderSelected.length > 0 ? orderSelected.map((item: SelectedItemProps) => item._id) : [record._id],
    };

    if (record) {
      try {
        const resp = await RepositoryRemote.order.bulkSendToStockProvider(dataSubmit);
        toast.success('Send to stock provider success!');
        setSendProviderResults(resp?.data?.data as IdMessageDto[]);
        setIsModalSendProviderResultOpen(true);
      } catch (error) {
        handleAxiosError(error);
        toast.error('Send to provider fail !');
      }
    }
  };

  const cancelOrdersSelected = async (record: any) => {
    const dataSubmit = {
      orderIds:
        cancelOrderSelected.length > 0
          ? cancelOrderSelected.map((item: SelectedCancelItemProps) => item._id)
          : [record._id],
      refund,
      refundPercentage: refundPercentage ? Number(refundPercentage) : undefined,
      refundAmount: Number(refundAmount),
      note: refundNote,
    };

    if (record) {
      try {
        await RepositoryRemote.order.adminCancelOrders(dataSubmit);
        toast.success('Cancel orders success !');
        setIsModalCancelOrderOpen(false);
        setRefund(false);
        reload();
      } catch (error) {
        handleAxiosError(error);
        setIsModalCancelOrderOpen(false);
        setRefund(false);
      }
    }
  };

  const archiveOrdersSelected = async () => {
    const dataSubmit = {
      orderIds: orderSelected.map((item: SelectedItemProps) => item._id),
      archived: true,
    };
    try {
      await RepositoryRemote.order.archivedOrders(dataSubmit);
      toast.success('Archive orders success !');
      setIsModalArchivedOrderOpen(false);
      reload();
    } catch (error) {
      handleAxiosError(error);
      setIsModalArchivedOrderOpen(false);
    }
  };

  const handleAction = (key: string, record?: any) => {
    if (key === 'seller-note') {
      const dataDefaultValue = {
        note: record?.sellerNote,
      };
      console.log('🚀 ~ handleDropdownAction ~ dataDefaultValue.recordAction:', recordAction);

      setOpenEditSellerNoteModal(true);
      setDataSellerNoteFormDefault(dataDefaultValue);
    } else if (key === 'system-note') {
      const dataDefaultValue = {
        note: record?.systemNote,
      };
      console.log('🚀 ~ handleDropdownAction ~ dataDefaultValue.recordAction:', recordAction);

      setOpenEditSystemNoteModal(true);
      setDataSystemNoteFormDefault(dataDefaultValue);
    }
  };

  const onFinishSellerNote = async (values: any) => {
    console.log('Success:', values);
    const dataSubmit = {
      ...values,
    };

    try {
      await RepositoryRemote.order.updateSellerNote(recordAction._id, dataSubmit);
      toast.success('Update tracking success !');
      setOpenEditSellerNoteModal(false);
      reload();
    } catch (error) {
      toast.error(handleAxiosError(error));
    }
  };

  const onFinishSystemNote = async (values: any) => {
    console.log('Success:', values);
    const dataSubmit = {
      ...values,
    };

    try {
      await RepositoryRemote.order.updateSystemNote(recordAction._id, dataSubmit);
      toast.success('Update tracking success !');
      setOpenEditSystemNoteModal(false);
      reload();
    } catch (error) {
      toast.error(handleAxiosError(error));
    }
  };

  const deleteOrdersSelected = async () => {
    const dataSubmit = {
      orderIds: orderSelected.map((item: SelectedItemProps) => item._id),
    };
    try {
      await RepositoryRemote.order.deleteOrders(dataSubmit);
      toast.success('Archive orders success !');
      setIsModalDeleteOrderOpen(false);
      reload();
    } catch (error) {
      handleAxiosError(error);
      setIsModalDeleteOrderOpen(false);
    }
  };

  const handleChangeShippingAddress = async (order: Order) => {
    setIsOpenModalChangeShippingAddress(true);
    setOrderChangeShippingAddress(order);
  };

  const items: MenuProps['items'] = [
    {
      key: '1',
      label: <span onClick={() => sendToProvider(recordAction)}>Send to provider</span>,
    },
    {
      key: '2',
      label: <span onClick={() => handleChangeShippingAddress(recordAction)}>Edit Shipping Address</span>,
    },
    {
      key: '3',
      label: (
        <span
          onClick={() => {
            setIsModalArchivedOrderOpen(true);
          }}
          className="text-red-600"
        >
          Archived order
        </span>
      ),
    },
    {
      key: '4',
      label: (
        <span
          onClick={() => {
            setIsModalDeleteOrderOpen(true);
          }}
          className="text-red-600"
        >
          Delete order
        </span>
      ),
    },
    {
      key: '5',
      label: <span onClick={() => bulkSendToStockProvider(recordAction)}>Bulk send to stock provider</span>,
    },
  ];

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
        dataSource={orderDataTable}
        className="font-normal"
        loading={loading}
        bordered
        pagination={params}
        onChange={(pagination, filters, sorter) => {
          handleTableChange(pagination, filters, sorter);
        }}
      />

      {showDetailOrder.show && (
        <OrderDetailDrawer
          orderCode={showDetailOrder.orderCode}
          orderId={showDetailOrder.orderId}
          onCloseDrawer={onCloseDrawer}
          isOpen={showDetailOrder.show}
        />
      )}

      {orderSelected.length > 0 && (
        <div className="flex flex-wrap items-center gap-5 justify-between px-5 py-2.5 rounded-xl fixed bottom-4 z-10 bg-surface-raised/95 backdrop-blur border border-primary-500/30 shadow-pop left-2 right-2 md:left-0 md:right-0 md:max-w-[900px] md:mx-auto">
          <div className="flex items-center gap-5">
            <span>{orderSelected.length} Item(s) selected</span>
            <Button onClick={() => setOrderSelected([])}>Deselect all</Button>
          </div>
          {((profile?.role.name === RoleType.Admin || profile?.role.name === RoleType.SuperAdmin) || profile?.role.name === RoleType.Manager) && (
            <div className="flex flex-wrap items-center gap-5">
              <Button
                onClick={() => {
                  setIsModalCancelOrderOpen(true);
                  setRefund(false);
                }}
              >
                Cancel Orders
              </Button>
              <Button
                onClick={() => {
                  sendToProvider(recordAction);
                }}
              >
                Send to provider
              </Button>
              <Dropdown menu={{ items }} placement="bottom">
                <Button className="flex items-center gap-1">
                  More actions <ChevronDown size={18} />
                </Button>
              </Dropdown>
            </div>
          )}
        </div>
      )}

      <Modal
        title="Archived Orders"
        open={isModalArchivedOrderOpen}
        onOk={archiveOrdersSelected}
        onCancel={() => setIsModalArchivedOrderOpen(false)}
      >
        <p className="mb-4">Are you sure you want to archived these orders?</p>
      </Modal>

      <Modal
        title="Delete Orders"
        open={isModalDeleteOrderOpen}
        onOk={deleteOrdersSelected}
        onCancel={() => setIsModalDeleteOrderOpen(false)}
      >
        <p className="mb-4">Are you sure you want to delete these orders?</p>
      </Modal>

      <Modal
        title="Insufficient Balance"
        open={isModalBalanceOpen}
        onOk={handleInsufficientBalance}
        onCancel={() => setIsModalBalanceOpen(false)}
      >
        <p className="mb-4">
          The balance in your Wallet is insufficient to cover payment for selected orders. To proceed, please topping
          up your account.
        </p>
        <div className="mb-6 border border-solid border-[rgb(234,236,240)] rounded-md pt-[20px] px-[12px] pb-[12px]">
          <p>Your Wallet’s Balance</p>
          {profile && <strong className="text-[20px]">${profile?.balance.toFixed(2)}</strong>}
        </div>
        <p className="mb-10 flex flex-wrap items-center justify-between">
          <span>Total amount:</span>
          <span>${orderSelected.reduce((acc, item) => acc + item.total, 0)}</span>
        </p>
      </Modal>

      <Modal
        title="Cancel Orders"
        open={isModalCancelOrderOpen}
        onOk={cancelOrdersSelected}
        onCancel={() => setIsModalCancelOrderOpen(false)}
      >
        <p className="mb-4">Are you sure you want to cancel these orders?</p>
        <Table
          scroll={{ x: 400 }}
          columns={columnsConfirm as ColumnType<any>[]}
          dataSource={cancelOrderSelected}
          className="font-normal"
          loading={loading}
          pagination={false}
          bordered
        />

        <Input
          placeholder="Refund percentage"
          value={refundPercentage}
          min={5}
          max={100}
          onChange={(e) => setRefundPercentage(e.target.value)}
        />

        <div className="mt-4 mb-2">
          <label className="block text-sm font-medium text-ink-secondary mb-1">Refund Amount ($)</label>
          <Input
            disabled={!!refundPercentage}
            placeholder="Refund amount"
            type="text"
            value={refundAmount}
            onChange={(e) => setRefundAmount(e.target.value)}
          />
        </div>

        <Input placeholder="Refund note" value={refundNote} onChange={(e) => setRefundNote(e.target.value)} />

        <p className="mb-4">Refund ?</p>
        <Switch
          checked={refund}
          onChange={(e) => {
            setRefund(e);
          }}
        />
      </Modal>

      <Modal
        title="Send To Providers Results"
        open={isModalSendProviderResultOpen}
        onCancel={() => {
          setIsModalSendProviderResultOpen(false);
          reload();
        }}
        onOk={() => {
          setIsModalSendProviderResultOpen(false);
          reload();
        }}
        width={800}
      >
        <Table
          scroll={{ x: 600 }}
          columns={columnsSendProviderResults as ColumnType<any>[]}
          dataSource={sendProviderResults}
          className="font-normal"
          loading={loading}
          // pagination={

          // }
          bordered
        />
      </Modal>

      <TopUpModal
        isOpen={[isModalTopUp, setIsModalTopUp]}
        isOpenStep={[isModalTopUpStep, setIsModalTopUpStep]}
        balance={profile?.balance}
      />

      <OrderSellerNoteFormModal
        modalTitle="Update seller note"
        isOpenModal={[openEditSellerNoteModal, setOpenEditSellerNoteModal]}
        dataDefault={dataSellerNoteFormDefault}
        onFinish={onFinishSellerNote}
      />

      <OrderSystemNoteFormModal
        modalTitle="Update system note"
        isOpenModal={[openEditSystemNoteModal, setOpenEditSystemNoteModal]}
        dataDefault={dataSystemNoteFormDefault}
        onFinish={onFinishSystemNote}
      />

      {isOpenModalChangeShippingAddress && (
        <OrderChangeShippingAddressFormModal
          modalTitle="Change Shipping Address"
          isOpenModal={[isOpenModalChangeShippingAddress, setIsOpenModalChangeShippingAddress]}
          dataDefault={orderChangeShippingAddress}
          reload={reload}
        />
      )}
    </div>
  );
}

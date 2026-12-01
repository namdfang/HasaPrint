import { toast } from 'sonner';
import { Button, Tag, Tooltip, Modal, Dropdown, Input, Switch, Table } from '@/components/compat';
/* eslint-disable @typescript-eslint/no-unused-vars */
import type { MenuProps, ColumnType, TablePaginationConfig } from '@/components/compat';
import { EllipsisVertical, MessageCircleWarning } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { DropShipLineItem, DropShipOrder, LineItem, Order } from 'shared';
import { DROPSHIP_ORDER_TYPE, OrderStatus, RoleType } from 'shared';
import { RefreshCw } from 'lucide-react';
import { AxiosError } from 'axios';
import Big from 'big.js';
import { CONFIG } from '@/constants';
import { UniqueItemFullAttribute, formatDate, handleAxiosError } from '@/utils/index';
import { renderStatusCancelOrder, renderStatusOrder, renderStatusTracking } from '@/utils/orders';
import CopyButton from '../../common/CopyButton';
import { TopUpModal } from './TopUpModal';
import { useAuthStore } from '@/store/authStore';
import UpdateTrackingFormModal from './UpdateTrackingFormModal';
import { RepositoryRemote } from '@/services';
import OrderSellerNoteFormModal from './OrderSellerNoteFormModal';
import OrderSystemNoteFormModal from './OrderSystemNoteFormModal';
import { OrderChangeShippingAddressFormModal } from './OrderChangeShippingAddressFormModal';
import type { ExportableDropShipOrder } from '@/pages/orders/dropshipOrders';
import { PATHS } from '@/constants/paths';
import OrderDetailDrawer from '@/pages/orders/dropshipOrders/OrderDetailDrawer';
import { DropShipOrderChangeShippingAddressFormModal } from './DropShipOrderChangeShippingAddressFormModal';
import { StatusPill } from '@/components/ui/StatusPill';
import { DateCell, LogisticsCell, PaidCell, ProductSummaryCell, formatMoney } from './cells';

interface SelectedItemProps {
  _id: string;
  total: number;
  isPaid: boolean;
}

interface SelectedCancelItemProps {
  _id: string;
  orderId: string;
  status: string;
}

export default function DropShipOrderTable({
  pagination,
  orders,
  loading,
  selectExportOrders,
  handleTableChange,
  reload,
}: {
  pagination: TablePaginationConfig;
  orders: Order[];
  loading: boolean;
  selectExportOrders: any;
  handleTableChange: (pagination: TablePaginationConfig, filters: any, sorter: any) => void;
  reload: () => void;
}) {
  const isProd = import.meta.env.VITE_PROD;
  const navigate = useNavigate();
  const location = useLocation();
  const [dataFormDefault, setDataFormDefault] = useState<any>({});
  const [searchParams, setSearchParams] = useSearchParams();
  const [exportOrders, setExportOrders] = selectExportOrders;
  const [openUpdateModal, setOpenUpdateModal] = useState(false);
  const idOrderDetail = searchParams.get('idOrderDetail');
  const [orderSelected, setOrderSelected] = useState<SelectedItemProps[]>([]);
  const [isModalBalanceOpen, setIsModalBalanceOpen] = useState(false);
  const [isModalTopUp, setIsModalTopUp] = useState(false);
  const [isModalTopUpStep, setIsModalTopUpStep] = useState(false);
  const [refund, setRefund] = useState(false);
  const [isModalCancelOrderOpen, setIsModalCancelOrderOpen] = useState(false);
  const [isModalArchivedOrderOpen, setIsModalArchivedOrderOpen] = useState(false);
  const [cancelOrderSelected, setCancelOrderSelected] = useState<SelectedCancelItemProps[]>([]);
  // const [refundPercentage, setRefundPercentage] = useState(0);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundNote, setRefundNote] = useState('');

  const [recordAction, setRecordAction] = useState<any>({});
  const [orderDataTable, setOrderDataTable] = useState(orders);
  const [isOpenModalChangeShippingAddress, setIsOpenModalChangeShippingAddress] = useState<boolean>(false);
  const [orderChangeShippingAddress, setOrderChangeShippingAddress] = useState<any>({});

  useEffect(() => {
    setOrderDataTable(orders);
  }, [orders]);

  const profile = useMemo(() => {
    return useAuthStore.getState().profile;
  }, []);
  const [showDetailOrder, setShowDetailOrder] = useState({
    show: !!idOrderDetail,
    orderId: idOrderDetail || '',
    previousSearch: new URLSearchParams(),
  });
  const [openEditSellerNoteModal, setOpenEditSellerNoteModal] = useState<boolean>(false);
  const [dataSellerNoteFormDefault, setDataSellerNoteFormDefault] = useState<any>({});
  const [openEditSystemNoteModal, setOpenEditSystemNoteModal] = useState<boolean>(false);
  const [dataSystemNoteFormDefault, setDataSystemNoteFormDefault] = useState<any>({});

  const rowSelection = {
    selectedRowKeys: orderSelected.map((item: SelectedItemProps) => item._id),
    onChange: (_: any, selectedRows: any[]) => {
      const selectedRowsPackageId: SelectedItemProps[] = [];
      const exportRows: ExportableDropShipOrder[] = [];
      const cancelRows: SelectedCancelItemProps[] = [];

      selectedRows.forEach((order: DropShipOrder) => {
        selectedRowsPackageId.push({
          _id: order._id,
          total: order.total,
          isPaid: order.isPaid,
        });

        cancelRows.push({
          _id: order._id,
          orderId: order.orderId,
          status: order.status,
        });

        order.lineItems.forEach((item: DropShipLineItem) => {
          exportRows.push({
            orderId: order.orderId || '',
            variantId: item.variant || '',
            title: item.title || '',
            externalLink: item.externalLink || '',
            quantity: item.quantity || '',
            productPrice: item.productPrice || '',
            imageLink: item.imageLink || '',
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
            shippingLabelUrl: order.labelFile?.url || '',
            trackingNumber: order.tracking?.trackingNumber || '',
            sellerNote: order.sellerNote || '',
            createdAt: order.createdAt || '',
            updatedAt: order.updatedAt || '',
            weight: item.weight || '',
            dimensions: item.dimensions || '',
            shipFee: item.shipFee || '',
            localTracking: item.localTracking || '',
            sku: item.sku || '',
            color: item.color || '',
            size: item.size || '',
            orderTotal: order.total || '',
            refundAmount: order.refundAmount || '',
            baseCost: [RoleType.Accountant, RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics].includes(profile?.role.name)
              ? item.baseCost || 0
              : 0,
            labelFee: order.labelFee || '',
            scanFee: order.scanFee || '',
            ...((!isProd ||
              [RoleType.Admin, RoleType.SuperAdmin, RoleType.Accountant, RoleType.Logistics].includes(profile?.role?.name)) && {
              fulfillmentFee: order.fulfillmentFee || 0,
            }),
            createdDate: order.createdDate || '',
            department: order.user?.department?.name || '',
            cnyPrice: item.cnyPrice || '',
            type: order.type === DROPSHIP_ORDER_TYPE.SYSTEM ? 'Direct' : 'External',
            ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics, RoleType.Accountant].includes(profile?.role.name)
              ? {
                  shipOutDate: order.shipOutDate || '',
                  shipmentReceivedDate: order.shipmentReceivedDate || '',
                  fulfillDate: order.fulfillDate || '',
                  inTransitDate: order.inTransitDate || '',
                  deliveredDate: order.deliveredDate || '',
                  manifestDate: order.manifestDate || '',
                  usArrivalDate: order.usArrivalDate || '',
                  carrierReceiveDate: order.carrierReceiveDate || '',
                }
              : {
                  shipOutDate: '',
                  shipmentReceivedDate: '',
                  fulfillDate: '',
                  inTransitDate: '',
                  deliveredDate: '',
                  manifestDate: '',
                  usArrivalDate: '',
                  carrierReceiveDate: '',
                }),
            erpUser: undefined,
            erpShopCode: undefined,
            erpDepartment: undefined,
            sellerEmail: undefined,
            cancelDate: undefined,
            refundDate: undefined,
            processingDate: undefined,
            purchaseAccount: item.purchaseAccount || '',
            purchaseOrderId: item.purchaseOrderIds?.join(';') || '',
          });
        });
      });

      const uniqueArray = UniqueItemFullAttribute(selectedRowsPackageId);
      setOrderSelected(uniqueArray);
      setCancelOrderSelected(cancelRows);
      setExportOrders(exportRows);
    },
  };

  const cancelOrdersSelected = async (record: DropShipOrder) => {
    const dataSubmit = {
      orderIds:
        cancelOrderSelected.length > 0
          ? cancelOrderSelected.map((item: SelectedCancelItemProps) => item._id)
          : [record._id],
      refund,
      // refundPercentage,
      refundAmount: Number(refundAmount),
      refundNote,
    };
    if (record) {
      try {
        if (!refund) {
          await RepositoryRemote.dropShipOrder.cancelDropShipOrders(dataSubmit);
        } else {
          await RepositoryRemote.dropShipOrder.adminCancelDropShipOrders(dataSubmit);
        }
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

  const onCloseDrawer = () => {
    const params = showDetailOrder.previousSearch;
    const hasValues = params.toString() !== '';
    if (hasValues) {
      setSearchParams({ ...Object.fromEntries(showDetailOrder.previousSearch || '') });
    } else setSearchParams({ page: '1', limit: '20' });
    setShowDetailOrder({ show: false, orderId: '', previousSearch: new URLSearchParams() });
    searchParams.delete('idOrderDetail');
  };

  const handleMakePayment = () => {
    const dataPayOrder = {
      orderIds: orderSelected.map((item: SelectedItemProps) => item._id),
    };

    navigate(PATHS.MAKE_PAYMENT_DROP_SHIP, { state: { orders: dataPayOrder } });

    // if (profile?.balance !== 0) {
    //   navigate('/orders/make-payment', { state: { orders: dataPayOrder } });
    // } else {
    //   setIsModalBalanceOpen(true);
    // }
  };

  const handleRefresh = async (id: string) => {
    try {
      const resp = await RepositoryRemote.order.refreshSingleOrderTracking(id);

      const updatedOrder = resp.data.data;
      const newTableData = orderDataTable.map((item) =>
        item._id === updatedOrder._id
          ? {
              ...item,
              ...updatedOrder,
            }
          : item,
      );
      setOrderDataTable(newTableData);
      toast.success('Refresh single order succeed!');
    } catch (error) {
      if (error instanceof AxiosError) {
        toast.error(error.response?.data.message);
      }
    }
  };

  const handleInsufficientBalance = () => {
    setIsModalBalanceOpen(false);
    setIsModalTopUp(true);
  };

  const columnsConfirm = [
    {
      title: 'Order ID',
      dataIndex: 'orderId',
      key: 'orderId',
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
      render: (status: string) => renderStatusCancelOrder(status, profile?.role?.name),
    },
  ];

  const handleChangeShippingAddress = async (order: Order) => {
    setIsOpenModalChangeShippingAddress(true);
    setOrderChangeShippingAddress(order);
  };

  const columns = [
    {
      title: 'Order ID',
      dataIndex: 'orderId',
      key: 'orderId',
      align: 'left',
      width: 180,
      render: (text: any, record: { _id: string; orderId: string; sellerNote: string }) => {
        const openDetail = () => {
          setShowDetailOrder({
            show: true,
            orderId: record._id,
            previousSearch: searchParams,
          });
          setSearchParams({ idOrderDetail: record._id });
        };

        return (
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={openDetail}
                className="truncate text-sm font-semibold text-ink-primary transition-colors hover:text-primary-600 text-left"
              >
                #{record.orderId}
              </button>
              <CopyButton content={record.orderId} size={12} />
            </div>
            {[RoleType.Admin, RoleType.SuperAdmin, RoleType.SellerManager, RoleType.Seller].includes(profile?.role?.name) && (
              <Tooltip title={record.sellerNote || 'Add seller note'}>
                <button
                  type="button"
                  aria-label="Edit seller note"
                  onClick={() => {
                    setRecordAction(record);
                    handleDropdownAction('seller-note', record);
                  }}
                  className="flex max-w-full items-center gap-1 text-[11px] text-ink-tertiary hover:text-primary-600"
                >
                  <MessageCircleWarning size={12} className="shrink-0" />
                  {record.sellerNote ? <span className="truncate italic">{record.sellerNote}</span> : null}
                </button>
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: 'Products',
      dataIndex: 'lineItems',
      editable: true,
      width: 300,
      render: (_: any, record: any) => {
        return (
          <div className="flex flex-col">
            {record.lineItems.map((item: any, idx: number) => (
              <div
                key={idx}
                className="flex items-start gap-2 py-2 border-b last:border-b-0 border-surface-border/60"
              >
                <div className="min-w-0 flex-1">
                  <ProductSummaryCell
                    title={item.title}
                    thumbUrl={item.imageLink}
                    variantLabel={[item.variant ? `#${item.variant}` : '', [item.color, item.size].filter(Boolean).join(', ')]
                      .filter(Boolean)
                      .join(' · ')}
                    meta={[
                      ...(item.externalLink
                        ? [
                            {
                              value: (
                                <a
                                  href={item.externalLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="truncate text-ink-tertiary hover:text-primary-600"
                                >
                                  {item.externalLink}
                                </a>
                              ),
                            },
                          ]
                        : []),
                      ...(item.sku ? [{ label: 'SKU', value: item.sku }] : []),
                      ...(item.localTracking ? [{ label: 'Local', value: item.localTracking }] : []),
                      ...(item.barcode ? [{ label: 'Barcode', value: item.barcode }] : []),
                    ]}
                  />
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-1.5">
                  <span className="text-sm font-semibold tabular-nums whitespace-nowrap">x{item.quantity}</span>
                  <CopyButton content={item.variant} size={12} />
                </div>
              </div>
            ))}
          </div>
        );
      },
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string, record: Order) => renderStatusOrder(status, undefined, record),
    },
    {
      title: 'Scan Tracking',
      dataIndex: 'scanTracking',
      key: 'scanTracking',
      width: 120,
      render: (scanTracking: boolean) => (
        <StatusPill variant={scanTracking ? 'success' : 'error'} size="sm">
          {scanTracking ? 'Yes' : 'No'}
        </StatusPill>
      ),
    },
    {
      title: 'Paid',
      dataIndex: 'isPaid',
      key: 'isPaid',
      width: 100,
      render: (isPaid: boolean) => <PaidCell isPaid={isPaid} />,
    },

    {
      title: 'Tracking',
      dataIndex: 'tracking',
      key: 'tracking',
      width: 200,
      render: (tracking: { trackingNumber?: string } | undefined, record: Order) => (
        <LogisticsCell
          recipient={`${record?.shippingAddress?.firstName || ''} ${record?.shippingAddress?.lastName || ''}`}
          statusNode={renderStatusTracking(record.trackingStatus)}
          trackingNumber={tracking?.trackingNumber}
          onRefresh={
            [RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics].includes(profile?.role.name)
              ? () => handleRefresh(record._id)
              : undefined
          }
        />
      ),
    },

    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (date: string, order: Order) => {
        const showUser = [RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Support, RoleType.SellerManager].includes(
          profile?.role.name,
        );

        return (
          <div className="flex min-w-0 flex-col gap-0.5">
            <DateCell
              date={formatDate(date)}
              byName={showUser ? order.user?.fullName : undefined}
              byEmail={showUser ? order.user?.email : undefined}
            />
            {showUser && order.user?.department?.name ? (
              <span className="truncate text-[11px] font-medium text-copper-600 dark:text-copper-300">
                {order.user?.department?.name}
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      title: 'Updated',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 140,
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
      width: 180,
      render: (text: any, order: Order) => {
        const totalQuantity = order.lineItems?.length
          ? order.lineItems.reduce((acc: number, item: any) => acc + (item.quantity || 0), 0)
          : 0;

        const totalProductPrice = order.lineItems?.length
          ? order.lineItems.reduce((acc: number, item: any) => {
              // Ensure both price and quantity are valid numbers
              const price = typeof item.productPrice === 'number' ? item.productPrice : 0;
              const qty = typeof item.quantity === 'number' ? item.quantity : 0;
              try {
                return new Big(acc).plus(new Big(price).mul(qty)).toNumber();
              } catch (err) {
                console.warn('Invalid product price calculation:', err);

                return acc;
              }
            }, 0)
          : 0;

        const totalShipFee = order.lineItems?.length
          ? order.lineItems.reduce((acc: number, item: any) => {
              // Ensure shipFee is a valid number
              const shipFee = typeof item.shipFee === 'number' ? item.shipFee : 0;
              try {
                return new Big(acc).plus(new Big(shipFee).mul(item.quantity)).toNumber();
              } catch (err) {
                console.warn('Invalid ship fee calculation:', err);

                return acc;
              }
            }, 0)
          : 0;

        return (
          <div className="flex flex-col items-end gap-0.5 text-[11px] tabular-nums text-ink-tertiary">
            <span>Items: {order.lineItems?.length || 0}</span>
            <span>Qty: {totalQuantity}</span>
            <span>Product Prices: {formatMoney(totalProductPrice)}</span>
            <span>Ship Fee: {formatMoney(totalShipFee)}</span>
            <span>Label Fee: {formatMoney(order.labelFee || 0)}</span>
            <span>Scan Fee: {formatMoney(order.scanFee || 0)}</span>
            <span>Fulfillment Fee: {formatMoney(order.fulfillmentFee || 0)}</span>
            {order.adjustmentFee ? <span>Adjustment Fee: {formatMoney(order.adjustmentFee)}</span> : null}
            <span className="text-sm font-semibold text-ink-primary">Total: {formatMoney(order.total || 0)}</span>
          </div>
        );
      },
    },
    {
      title: '',
      dataIndex: '',
      width: 60,
      render: (_: any, record: any) =>
        orderSelected.length === 0 && (
          <Dropdown
            menu={{
              items:
                (profile?.role.name === RoleType.Admin || profile?.role.name === RoleType.SuperAdmin) ||
                profile?.role.name === RoleType.Manager ||
                profile?.role.name === RoleType.Logistics
                  ? items
                  : [],
            }}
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

  const onFinish = async (values: any) => {
    try {
      const res = await RepositoryRemote.dropShipOrder.updateDropShipOrderTracking(recordAction._id, values);
      if (res) {
        toast.success('Update tracking success !');
        setOpenUpdateModal(false);
        reload();
      }
    } catch (error) {
      toast.error(handleAxiosError(error));
    }
  };

  const handleDropdownAction = (key: string, record?: any) => {
    if (key === 'updateTracking') {
      const dataDefaultValue = {
        trackingNumber: recordAction?.tracking?.trackingNumber,
        shippingLabelUrl: recordAction?.tracking?.shippingLabelUrl,
      };

      setOpenUpdateModal(true);
      setDataFormDefault(dataDefaultValue);
    } else if (key === 'seller-note') {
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

  const handleUpdateToInProduction = async () => {
    const dataSubmit = {
      ids: orderSelected.map((item: SelectedItemProps) => item._id),
    };
    try {
      const resp = await RepositoryRemote.order.updateToInProduction(dataSubmit);
      const ids: string[] = resp.data.data;
      if (ids.length > 0) {
        ids.forEach((id) => {
          toast.error(`Update to In Production failed: ${id}`);
        });
      }
      reload();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleUpdateToShipOut = async () => {
    const dataSubmit = {
      ids: orderSelected.map((item: SelectedItemProps) => item._id),
    };
    try {
      const resp = await RepositoryRemote.order.updateToShipOut(dataSubmit);
      const ids: string[] = resp.data.data;
      if (ids.length > 0) {
        ids.forEach((id) => {
          toast.error(`Update to "Ship Out" failed: ${id}`);
        });
      }
      reload();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const items: MenuProps['items'] = [
    ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Provider, RoleType.Logistics].includes(profile?.role?.name)
      ? [
          // {
          //   key: '1',
          //   label: (
          //     <span onClick={() => handleUpdateToInProduction()}>
          //       Update to <Tag color="green">In Production</Tag>
          //     </span>
          //   ),
          // },
          // {
          //   key: '2',
          //   label: (
          //     <span onClick={() => handleUpdateToShipOut()}>
          //       Update to <Tag color="green">Shipout</Tag>
          //     </span>
          //   ),
          // },
          {
            key: '3',
            label: <span onClick={() => handleChangeShippingAddress(recordAction)}>Edit Shipping Address</span>,
          },
        ]
      : []),
    {
      key: '3',
      label: (
        <a target="_blank" rel="noopener noreferrer" href="##">
          Approve order
        </a>
      ),
    },
    ...([RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager, RoleType.Logistics].includes(profile?.role.name)
      ? [
          {
            key: '4',
            label: (
              <p onClick={() => handleDropdownAction('updateTracking')} className="cursor-pointer">
                Update Tracking
              </p>
            ),
          },
        ]
      : []),
    {
      key: '5',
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
  ];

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
        pagination={pagination}
        onChange={(pagination, filters, sorter) => {
          handleTableChange(pagination, filters, sorter);
        }}
      />

      {showDetailOrder.show && (
        <OrderDetailDrawer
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
          {/* {[RoleType.Accountant, RoleType.Provider, RoleType.Logistics].includes(profile?.role?.name) && (
            <div className="flex flex-wrap items-center gap-5">
              <Button onClick={handleUpdateToShipOut}>
                {' '}
                Update to <Tag color="green">Shipout</Tag>
              </Button>
            </div>
          )} */}
          {[RoleType.Admin, RoleType.SuperAdmin, RoleType.Seller, RoleType.SellerManager, RoleType.Logistics].includes(
            profile?.role?.name,
          ) && (
            <div className="flex flex-wrap items-center gap-5">
              <Button
                onClick={() => {
                  setIsModalCancelOrderOpen(true);
                  setRefund(false);
                }}
              >
                Cancel orders
              </Button>
              <Button type="primary" ghost onClick={() => handleMakePayment()}>
                Make payment
              </Button>
            </div>
          )}
        </div>
      )}

      {isModalCancelOrderOpen ? (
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

          {/* <Input
            placeholder="Refund percentage"
            value={refundPercentage}
            min={5}
            max={100}
            onChange={(e) => setRefundPercentage(Number(e.target.value))}
          /> */}

          <div className="mt-4 mb-2">
            <label className="block text-sm font-medium text-ink-secondary mb-1">Refund Amount ($)</label>
            <Input
              placeholder="Refund amount"
              type="text"
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
            />
          </div>

          {/* <Input
            disabled
            placeholder="Refund amount"
            value={refundAmount}
            onChange={(e) => setRefundAmount(Number(e.target.value))}
          /> */}

          <Input placeholder="Refund note" value={refundNote} onChange={(e) => setRefundNote(e.target.value)} />

          {[RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics].includes(profile.role.name) && (
            <>
              <p className="mb-4">Refund ?</p>
              <Switch
                checked={refund}
                onChange={(e) => {
                  setRefund(e);
                }}
              />
            </>
          )}
        </Modal>
      ) : null}

      {isModalBalanceOpen ? (
        <Modal
          title="Insufficient Balance"
          open={isModalBalanceOpen}
          onOk={handleInsufficientBalance}
          onCancel={() => setIsModalBalanceOpen(false)}
        >
          <p className="mb-4">
            The balance in your Wallet is insufficient to cover payment for selected orders. To proceed, please
            topping up your account.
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
      ) : null}

      {isModalTopUp ? (
        <TopUpModal
          isOpen={[isModalTopUp, setIsModalTopUp]}
          isOpenStep={[isModalTopUpStep, setIsModalTopUpStep]}
          balance={profile?.balance}
        />
      ) : null}

      {openUpdateModal ? (
        <UpdateTrackingFormModal
          modalTitle="Update tracking"
          isOpenModal={[openUpdateModal, setOpenUpdateModal]}
          dataDefault={dataFormDefault}
          onFinish={onFinish}
        />
      ) : null}

      {openEditSellerNoteModal ? (
        <OrderSellerNoteFormModal
          modalTitle="Update seller note"
          isOpenModal={[openEditSellerNoteModal, setOpenEditSellerNoteModal]}
          dataDefault={dataSellerNoteFormDefault}
          onFinish={onFinishSellerNote}
        />
      ) : null}

      <UpdateTrackingFormModal
        modalTitle="Update tracking"
        isOpenModal={[openUpdateModal, setOpenUpdateModal]}
        dataDefault={dataFormDefault}
        onFinish={onFinish}
      />

      <OrderSellerNoteFormModal
        modalTitle="Update seller note"
        isOpenModal={[openEditSellerNoteModal, setOpenEditSellerNoteModal]}
        dataDefault={dataSellerNoteFormDefault}
        onFinish={onFinishSellerNote}
      />

      {openEditSystemNoteModal ? (
        <OrderSystemNoteFormModal
          modalTitle="Update system note"
          isOpenModal={[openEditSystemNoteModal, setOpenEditSystemNoteModal]}
          dataDefault={dataSystemNoteFormDefault}
          onFinish={onFinishSystemNote}
        />
      ) : null}

      {isOpenModalChangeShippingAddress && (
        <DropShipOrderChangeShippingAddressFormModal
          modalTitle="Change Shipping Address"
          isOpenModal={[isOpenModalChangeShippingAddress, setIsOpenModalChangeShippingAddress]}
          dataDefault={orderChangeShippingAddress}
          reload={reload}
        />
      )}
    </div>
  );
}

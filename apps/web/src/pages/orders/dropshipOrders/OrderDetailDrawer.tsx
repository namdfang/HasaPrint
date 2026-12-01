import { Divider, Drawer, Timeline, Spin, Tag } from '@/components/compat';
import { ImagePeek } from '@/components/ui/ImagePeek';
import moment from 'moment';
import React, { useEffect, useRef, useState } from 'react';
import type { DropShipOrder, DropShipLineItem } from 'shared';
import { RoleType, DROPSHIP_ORDER_TYPE } from 'shared';
import { Pencil } from 'lucide-react';
import Barcode from 'react-barcode';
import { formatDate } from '../../../utils/date';
import { renderStatusOrder } from '../../../utils/orders';
import { RepositoryRemote } from '../../../services';
import { downloadUrl, handleAxiosError } from '../../../utils';
import { CONFIG } from '@/constants';
import { ChangeDropShipItemFormModal } from '@/components/Orders/ordersTable/ChangeDropShipItemFormModal';
import { useAuthStore } from '@/store/authStore';

export default function OrderDetailDrawer({
  orderId,
  onCloseDrawer,
  isOpen,
}: {
  orderId: string;
  onCloseDrawer: () => void;
  isOpen: boolean;
}) {
  const [orderById, setOrderById] = useState<DropShipOrder>({} as DropShipOrder);
  const [itemSelected, setItemSelected] = useState<DropShipLineItem>({} as DropShipLineItem);
  const [enableEditItem, setEnableEditItem] = useState(false);
  const [loading, setLoading] = useState(false);
  const { profile } = useAuthStore();

  const printRef = useRef();

  useEffect(() => {
    fetchDataOrder();
  }, []);

  const fetchDataOrder = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.dropShipOrder.getDetailDropShipOrder(orderId);
      setOrderById(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const convertHistory = (logs: { date: string; status: string; message?: string }[]) => {
    if (!logs || logs.length === 0) return [];

    return logs.map((log, index) => {
      return {
        children: log.message ? (
          <p key={index}>
            <p>{formatDate(log.date, 'DD-MM-YYYY HH:mm')}</p>
            <p>{log.message}</p>
          </p>
        ) : (
          <p key={index}>
            <p>{formatDate(log.date, 'DD-MM-YYYY HH:mm')}</p>
            <p>{log.status}</p>
          </p>
        ),
      };
    });
  };

  const {
    createdAt,
    updatedAt,
    total,
    logs,
    status,
    sellerNote,
    isPaid,
    lineItems,
    shippingAddress,
    labelFile,
    labelFee,
    adjustmentFee,
    type,
  } = orderById;
  const { firstName, lastName, addressLine1, addressLine2, city, zip, region, country } = shippingAddress || {};

  return (
    <Drawer
      title={
        <div>
          <p>
            <span className="text-[20px]">#{orderId}</span> - {`${status}`}
          </p>

          <p className="font-normal text-[14px]">
            Created: <span className="italic">{moment(createdAt).format('YYYY/MM/DD hh:mm A')}</span> - Last updated:{' '}
            <span className="italic">{moment(updatedAt).format('YYYY/MM/DD hh:mm A')}</span>
          </p>
        </div>
      }
      placement="right"
      closable={isOpen}
      onClose={onCloseDrawer}
      open={isOpen}
      closeIcon={false}
      width="50vw"
      className="order-detail-drawer"
    >
      <div className="min-h-[calc(100vh-150px)] w-full bg-transparent p-2 rounded-md">
        <Spin spinning={loading}>
          <div className="flex gap-5 flex-col">
            <div className="flex-1">
              <div className="bg-white rounded-md p-7" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
                <div className="flex flex-col gap-4">
                  {lineItems &&
                    lineItems.length &&
                    lineItems.map((item: DropShipLineItem) => {
                      return (
                        <div className="flex flex-col sm:flex-row gap-4 p-4 hover:bg-gray-50 rounded-lg transition-colors">
                          <div className="flex-shrink-0">
                            <ImagePeek
                              src={item.imageLink || CONFIG.DEFAULT_IMAGE}
                              alt={item.title || 'Product image'}
                              size={86}
                              className="rounded-lg shadow-sm hover:shadow-md transition-shadow"
                              imgClassName="object-contain"
                              previewSrc={item.imageLink}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-col h-full justify-between space-y-1">
                              <div className="flex justify-between items-start">
                                <h3 className="text-base font-bold text-gray-900 line-clamp-2 sm:line-clamp-1">
                                  {item.variant ? `#${item.variant}` : ''}
                                </h3>
                                {[
                                  RoleType.Admin,
                                  RoleType.SuperAdmin,
                                  RoleType.Logistics,
                                  RoleType.Fulfillment,
                                  RoleType.Seller,
                                  RoleType.SellerManager,
                                ].includes(profile?.role.name) && (
                                  <Pencil
                                    size={16}
                                    onClick={() => {
                                      setItemSelected(item);
                                      setEnableEditItem(true);
                                    }}
                                  />
                                )}
                              </div>
                              <h3 className="text-base font-medium text-gray-900 line-clamp-2 sm:line-clamp-1">
                                {item.title || 'Untitled Product'}
                              </h3>
                              <a
                                href={item.imageLink}
                                target="_blank"
                                rel="noreferrer"
                                className="block text-xs text-gray-500 hover:text-blue-500 line-clamp-1"
                              >
                                {item.imageLink.length > 80 ? `${item.imageLink.substring(0, 80)}...` : item.imageLink}
                              </a>
                              <a
                                href={item.externalLink}
                                target="_blank"
                                rel="noreferrer"
                                className="block text-xs text-gray-500 hover:text-blue-500 line-clamp-1"
                              >
                                {item.externalLink.length > 80
                                  ? `${item.externalLink.substring(0, 80)}...`
                                  : item.externalLink}
                              </a>
                              <span className="text-xs text-primary">
                                {item.color || ''}, {item.size || ''}
                              </span>
                              <span className="text-xs text-blue-500">{item.weight || ''}g</span>
                              <span className="text-xs text-blue-500">{item.dimension || ''}</span>
                              <div className="flex items-center gap-1">
                                <span className="text-xs text-gray-500">Price: </span>
                                <span className="text-xs text-red-500">{item.productPrice.toFixed(2) || ''}$</span>
                              </div>
                              {[RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics].includes(profile.role.name) && (
                                <>
                                  <div className="flex items-center gap-1">
                                    <span className="text-xs text-gray-500">Base Cost: </span>
                                    <span className="text-xs text-red-500"> {item.baseCost || ''}$</span>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <span className="text-xs text-gray-500">CNY Price: </span>
                                    <span className="text-xs text-red-500"> {item.cnyPrice || ''}$</span>
                                  </div>
                                </>
                              )}
                              <div className="flex items-center gap-1">
                                <span className="text-xs text-gray-500">Ship Fee: </span>
                                <span className="text-xs text-red-500"> {item.shipFee || ''}$</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <span className="text-xs text-gray-500">SKU: </span>
                                <span className="text-xs text-blue-500">{item.sku || 'N/A'}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <span className="text-xs text-gray-500">Local Tracking: </span>
                                <span className="text-xs text-blue-500">{item.localTracking || 'N/A'}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <span className="text-xs text-gray-500">Purchase Account: </span>
                                <span className="text-xs text-blue-500">{item.purchaseAccount || 'N/A'}</span>
                              </div>
                              {item.purchaseOrderIds?.length > 0 && (
                                <div className="mt-2">
                                  <span className="text-xs text-gray-500">Purchase Order ID History:</span>
                                  <div className="mt-1 bg-gray-50 p-2 rounded">
                                    {item.purchaseOrderIds.map((id: string, index: number) => (
                                      <div key={index} className="text-xs text-gray-600 mb-1">
                                        {index + 1}. {id}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                              <div className="flex items-center text-sm text-gray-600">
                                <span className="inline-flex items-center gap-1">
                                  <span>Quantity:</span>
                                  <span className="font-medium">{item.quantity || 0}</span>
                                </span>
                              </div>
                              {item.barcode && (
                                <div>
                                  <div className="bg-white rounded-md p-5 mt-5 hover:shadow-lg transition-shadow">
                                    <div className="flex items-center justify-between mb-4">
                                      <h4 className="text-[16px] font-semibold text-gray-800">Barcode</h4>
                                    </div>
                                    <div
                                      ref={printRef as unknown as React.RefObject<HTMLDivElement>}
                                      className="flex flex-col items-center p-4 bg-gray-50 rounded-lg"
                                    >
                                      <div className="mb-2 text-sm text-gray-600">{item.barcode}</div>
                                      <Barcode
                                        value={item.barcode}
                                        width={1.5}
                                        height={50}
                                        fontSize={14}
                                        margin={10}
                                        background="#f9fafb"
                                      />
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
                <div className="pt-5 flex flex-col gap-3 mt-4 text-[16px] border-t-[1px] border-solid border-gray-300 border-l-0 border-r-0 border-b-0">
                  <p className="flex justify-between">
                    {/* <span>Sub-total ({lineItems?.length || 0} item)</span> */}
                    {/* <span>${subTotal || 0}</span> */}
                  </p>
                  {labelFee && (
                    <p className="flex justify-between">
                      <span>Label Fee</span>
                      <span className="">${labelFee || 0}</span>
                    </p>
                  )}
                  {adjustmentFee ? (
                    <p className="flex justify-between items-center py-1">
                      <span className="text-gray-600 font-medium">Adjustment Fee</span>
                      <span className="text-primary font-medium">${adjustmentFee}</span>
                    </p>
                  ) : null}
                  <p className="flex justify-between">
                    <span className="font-semibold">Total</span>
                    <span className="text-primary font-semibold">${total || 0}</span>
                  </p>
                </div>
              </div>
              <div className="flex gap-5">
                <div className="bg-white rounded-md p-7 mt-5 flex-1" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
                  <h4 className="mb-4 text-[18px]">Information</h4>
                  <Divider />
                  <div className="flex gap-5 flex-col">
                    <div className="flex-1 flex justify-between">
                      <p>Status</p>
                      <p>{renderStatusOrder(status, 'me-0')}</p>
                    </div>
                    <div className="flex-1 flex justify-between">
                      <p>Seller Note</p>
                      <p>{sellerNote}</p>
                    </div>
                    {/* <div className="flex-1 flex justify-between">
                      <p>Shipping Type</p>
                      <p>{shippingType}</p>
                    </div> */}
                    {/* <div className="flex-1 flex justify-between">
                      <p>Shipping method</p>
                      <p>{shippingMethod}</p>
                    </div> */}
                    <div className="flex-1 flex justify-between">
                      <p>Paid</p>
                      <p>
                        {isPaid ? (
                          <Tag className="me-0" color="green">
                            Paid
                          </Tag>
                        ) : (
                          <Tag className="me-0" color="default">
                            No
                          </Tag>
                        )}
                      </p>
                    </div>
                    <div className="flex-1 flex justify-between">
                      <p>Type</p>
                      <p>{type === DROPSHIP_ORDER_TYPE.CUSTOM ? 'External' : 'Direct'}</p>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-md p-7 mt-5 flex-1" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
                  <h4 className="mb-2 text-[18px]">Shipping Info</h4>
                  <Divider />
                  {labelFile && (
                    <>
                      <div className="flex-1 flex justify-between mb-4">
                        <p>Label</p>
                        <p
                          onClick={() => downloadUrl(orderById?.labelFile?.url, orderById?.tracking.trackingNumber)}
                          className="font-normal text-primary"
                        >
                          {`${orderById?.tracking?.trackingNumber}.pdf`}
                        </p>
                      </div>
                    </>
                  )}
                  <div className="flex-1 flex justify-between mb-1">
                    <p>First name</p>
                    <p className="italic">{firstName}</p>
                  </div>
                  <div className="flex-1 flex justify-between mb-1">
                    <p>Last name</p>
                    <p className="italic">{lastName}</p>
                  </div>
                  <div className="flex-1 flex justify-between mb-1">
                    <p>Zip</p>
                    <p className="italic">{zip}</p>
                  </div>
                  <div className="flex-1 flex justify-between mb-1">
                    <p>City</p>
                    <p className="italic">{city}</p>
                  </div>
                  <div className="flex-1 flex justify-between mb-1">
                    <p>Region</p>
                    <p className="italic">{region || ''}</p>
                  </div>
                  <div className="flex-1 flex justify-between mb-1">
                    <p>Country</p>
                    <p className="italic">{country || ''}</p>
                  </div>
                  <div className="flex-1 flex justify-between mb-1">
                    <p>Address Line 1</p>
                    <p>{addressLine1}</p>
                  </div>
                  {addressLine2 && (
                    <div className="flex-1 flex justify-between mb-1">
                      <p>Address Line 2</p>
                      <p className="italic">{addressLine2}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* <div>
              <div className="bg-white rounded-md p-7 mt-5" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
                <p
                  onClick={() => {
                    const printContent = printRef.current as unknown as HTMLDivElement;
                    const printWindow = window.open('', '', 'width=800,height=600');
                    printWindow?.document.write('<html><head><title>Print</title>');
                    printWindow?.document.write(
                      '<style>@media print { body { -webkit-print-color-adjust: exact; } }</style>',
                    );
                    printWindow?.document.write('</head><body >');
                    printWindow?.document.write(printContent?.innerHTML);
                    printWindow?.document.write('</body></html>');
                    printWindow?.document.close();
                    printWindow?.focus();
                    printWindow?.print();

                    setTimeout(() => {
                      printWindow?.close();
                    }, 500);
                  }}
                  className="text-[16px] font-semibold mb-5"
                >
                  Barcode
                </p>

                <div ref={printRef}>
                  <Barcode value={code} />
                </div>
                
                <p className="text-[16px] font-semibold mb-5">QR Code</p>
                <div>
                  <Space direction="vertical" align="center">
                    <QRCode value={code} />
                  </Space>
                </div>
              </div>
            </div> */}

            {enableEditItem && itemSelected && (
              <ChangeDropShipItemFormModal
                modalTitle="Edit Item"
                isOpenModal={[enableEditItem, setEnableEditItem]}
                itemData={itemSelected}
                orderData={orderById}
                reload={fetchDataOrder}
              />
            )}

            <div>
              <div className="bg-white rounded-md p-7 mt-5" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
                <p className="text-[16px] font-semibold mb-5">History</p>
                <Timeline items={[...convertHistory(logs)]} />
              </div>
            </div>
          </div>
        </Spin>
      </div>
    </Drawer>
  );
}

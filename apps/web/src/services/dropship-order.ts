import type {
  CalculateDropShipOrdersPaymentDto,
  CalculateOrdersPaymentDto,
  CancelDropShipOrdersDto,
  CreateDropShipOrderDto,
  IDsDto,
  ImportDropShipOrdersDto,
  ImportOrdersDto,
  PayDropShipOrdersDto,
  PayOrdersDto,
  SendToProviderDto,
  UpdateDropShipOrderInfoDto,
  UpdateShippingAddressDto,
} from 'shared';
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getAllDropShipOrders = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders${query || ''}`, 'get');
};

const getAllDropShipOrdersWithLabelInfo = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/label-info${query || ''}`, 'get');
};

const createDropShipOrder = (data: CreateDropShipOrderDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders`, 'post', data);
};

const getDetailDropShipOrder = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/${id}`, 'get');
};

const importDropShipOrders = (type: string, data: ImportDropShipOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/import/${type}`, 'post', data);
};

const updatePrice = (data: ImportOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/update-price`, 'post', data);
};

const updateItemInfo = (data: ImportDropShipOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/update-item-info`, 'post', data);
};

const importDropShipOrderShipOuts = (data: ImportDropShipOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/import-ship-outs`, 'post', data);
};

const payDropShipOrders = (data: PayDropShipOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/pay-orders`, 'post', data);
};

const calculatePaymentDropShipOrders = (data: CalculateDropShipOrdersPaymentDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/calculate-orders-payment`, 'post', data);
};

const cancelDropShipOrders = (data: CancelDropShipOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/cancel`, 'post', data);
};

const adminCancelDropShipOrders = (data: CancelDropShipOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/admin-cancel`, 'post', data);
};

const getStatisticDropShipOrders = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/statistic${query || ''}`, 'get');
};

const updateSellerNote = (id: string, data: any) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/${id}/update-seller-note`, 'post', data);
};

const updateToShipOut = (iDsDto: IDsDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/ship-out`, 'post', iDsDto);
};

const updateShippingAddress = (data: UpdateShippingAddressDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/update-shipping-address`, 'post', data);
};

const bulkSendToStockProvider = (data: SendToProviderDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/bulk-send-to-stock-provider`, 'post', data);
};

const importTrackings = (data: ImportOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/import-trackings`, 'post', data);
};

const payOrders = (data: PayOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/pay-orders`, 'post', data);
};

const calculatePaymentOrders = (data: CalculateOrdersPaymentDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/calculate-orders-payment`, 'post', data);
};

const refetchTracking = () => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/refetch-trackings`, 'post');
};

const refreshSingleOrderTracking = (orderId: string) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/refresh-single/${orderId}`, 'post');
};

const importOrderStatus = (data: ImportOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/import-status`, 'post', data);
};

const updateDropShipOrderInfo = (itemId: string, data: UpdateDropShipOrderInfoDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/info/${itemId}`, 'post', data);
};

const updateDropShipOrderItemWeight = (data: ImportDropShipOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/update-item-weight`, 'post', data);
}

const updateDropShipOrderTracking = (id: string, data: any) => {
  return callApi(`/${CONFIG.API_VERSION}/dropship-orders/${id}/update-tracking`, 'post', data);
};

export const dropShipOrder = {
  getAllDropShipOrders,
  getAllDropShipOrdersWithLabelInfo,
  getDetailDropShipOrder,
  createDropShipOrder,
  importDropShipOrders,
  importDropShipOrderShipOuts,
  payDropShipOrders,
  calculatePaymentDropShipOrders,
  cancelDropShipOrders,
  adminCancelDropShipOrders,
  getStatisticDropShipOrders,
  updateSellerNote,
  updateToShipOut,
  updateShippingAddress,
  bulkSendToStockProvider,
  updatePrice,
  importTrackings,
  payOrders,
  calculatePaymentOrders,
  refetchTracking,
  refreshSingleOrderTracking,
  importOrderStatus,
  updateDropShipOrderInfo,
  updateItemInfo,
  updateDropShipOrderItemWeight,
  updateDropShipOrderTracking,
};

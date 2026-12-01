import type {
  CalculateStockOrdersPaymentDto,
  CalculateOrdersPaymentDto,
  CancelStockOrdersDto,
  CreateStockOrderDto,
  IDsDto,
  ImportStockOrdersDto,
  ImportOrdersDto,
  PayStockOrdersDto,
  PayOrdersDto,
  SendToProviderDto,
  UpdateStockOrderInfoDto,
  UpdateShippingAddressDto,
} from 'shared';
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getAllStockOrders = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders${query || ''}`, 'get');
};

const getAllStockOrdersWithLabelInfo = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/label-info${query || ''}`, 'get');
};

const createStockOrder = (data: CreateStockOrderDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders`, 'post', data);
};

const getDetailStockOrder = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/${id}`, 'get');
};

const importStockOrders = (data: ImportStockOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/import`, 'post', data);
};

const updatePrice = (data: ImportOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/update-price`, 'post', data);
};

const updateItemInfo = (data: ImportStockOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/update-item-info`, 'post', data);
};

const importStockOrderShipOuts = (data: ImportStockOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/import-ship-outs`, 'post', data);
};

const payStockOrders = (data: PayStockOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/pay-orders`, 'post', data);
};

const calculatePaymentStockOrders = (data: CalculateStockOrdersPaymentDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/calculate-orders-payment`, 'post', data);
};

const cancelStockOrders = (data: CancelStockOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/cancel`, 'post', data);
};

const adminCancelStockOrders = (data: CancelStockOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/admin-cancel`, 'post', data);
};

const getStatisticStockOrders = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/statistic${query || ''}`, 'get');
};

const updateSellerNote = (id: string, data: any) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/${id}/update-seller-note`, 'post', data);
};

const updateToShipOut = (iDsDto: IDsDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/ship-out`, 'post', iDsDto);
};

const updateShippingAddress = (data: UpdateShippingAddressDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/update-shipping-address`, 'post', data);
};

const bulkSendToStockProvider = (data: SendToProviderDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/bulk-send-to-stock-provider`, 'post', data);
};

const importTrackings = (data: ImportOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/import-trackings`, 'post', data);
};

const payOrders = (data: PayOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/pay-orders`, 'post', data);
};

const calculatePaymentOrders = (data: CalculateOrdersPaymentDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/calculate-orders-payment`, 'post', data);
};

const refetchTracking = () => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/refetch-trackings`, 'post');
};

const refreshSingleOrderTracking = (orderId: string) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/refresh-single/${orderId}`, 'post');
};

const importOrderStatus = (data: ImportOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/import-status`, 'post', data);
};

const updateStockOrderInfo = (itemId: string, data: UpdateStockOrderInfoDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/info/${itemId}`, 'post', data);
};

const updateStockOrderItemWeight = (data: ImportStockOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/update-item-weight`, 'post', data);
};

const updateStockOrderTracking = (id: string, data: any) => {
  return callApi(`/${CONFIG.API_VERSION}/stock-orders/${id}/update-tracking`, 'post', data);
};

export const stockOrder = {
  getAllStockOrders,
  getAllStockOrdersWithLabelInfo,
  getDetailStockOrder,
  createStockOrder,
  importStockOrders,
  importStockOrderShipOuts,
  payStockOrders,
  calculatePaymentStockOrders,
  cancelStockOrders,
  adminCancelStockOrders,
  getStatisticStockOrders,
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
  updateStockOrderInfo,
  updateItemInfo,
  updateStockOrderItemWeight,
  updateStockOrderTracking,
};

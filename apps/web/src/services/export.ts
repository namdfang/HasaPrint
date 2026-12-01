import type { ExportOrdersDto } from 'shared';
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const sendExportOrders = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/exports/orders${query || ''}`, 'post');
};

const sendExportDropShipOrders = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/exports/dropship-orders${query || ''}`, 'post');
};

const sendExportStockOrders = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/exports/stock-orders${query || ''}`, 'post');
};

const exportPayments = (data: ExportOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/exports/payments`, 'post', data);
};

const exportTrackings = (data: ExportOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/exports/trackings`, 'post', data);
};

const exportTopups = (data: ExportOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/exports/topups`, 'post', data);
};

const getExports = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/exports${query || ''}`, 'get');
};

export const exports = {
  sendExportOrders,
  sendExportDropShipOrders,
  sendExportStockOrders,
  exportPayments,
  exportTopups,
  exportTrackings,
  getExports,
};

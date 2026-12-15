import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getS2bOrders = (orderIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/s2b/orders?orderIds=${encodeURIComponent(orderIds.join(','))}`, 'get');
};

const pushS2bOrders = (orderIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/s2b/orders/push`, 'post', { orderIds });
};

const payS2bOrders = (orderIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/s2b/orders/pay`, 'post', { orderIds });
};

const cancelS2bOrders = (orderIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/s2b/orders/cancel`, 'post', { orderIds });
};

const syncS2bOrders = (orderIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/s2b/orders/sync`, 'post', { orderIds });
};

export const s2b = {
  getS2bOrders,
  pushS2bOrders,
  payS2bOrders,
  cancelS2bOrders,
  syncS2bOrders,
};

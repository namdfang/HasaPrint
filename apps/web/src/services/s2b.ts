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

// Import đơn dán từ bảng tính (chỉ SuperAdmin): check = chỉ kiểm tra, import = tạo đơn trong tài khoản đang đăng nhập
const checkS2bImport = (text: string) => {
  return callApi(`/${CONFIG.API_VERSION}/s2b/import/check`, 'post', { text });
};

const importS2bOrders = (text: string) => {
  return callApi(`/${CONFIG.API_VERSION}/s2b/import`, 'post', { text });
};

export const s2b = {
  getS2bOrders,
  pushS2bOrders,
  payS2bOrders,
  cancelS2bOrders,
  syncS2bOrders,
  checkS2bImport,
  importS2bOrders,
};

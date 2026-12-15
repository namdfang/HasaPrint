import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getNexusOrders = (orderIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/nexus/orders?orderIds=${encodeURIComponent(orderIds.join(','))}`, 'get');
};

const pushNexusOrders = (orderIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/nexus/orders/push`, 'post', { orderIds });
};

const payNexusOrders = (orderIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/nexus/orders/pay`, 'post', { orderIds });
};

const cancelNexusOrders = (orderIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/nexus/orders/cancel`, 'post', { orderIds });
};

const syncNexusOrders = (orderIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/nexus/orders/sync`, 'post', { orderIds });
};

// Import đơn dán từ bảng tính (chỉ SuperAdmin): check = chỉ kiểm tra, import = tạo đơn trong tài khoản đang đăng nhập
const checkNexusImport = (text: string) => {
  return callApi(`/${CONFIG.API_VERSION}/nexus/import/check`, 'post', { text });
};

const importNexusOrders = (text: string) => {
  return callApi(`/${CONFIG.API_VERSION}/nexus/import`, 'post', { text });
};

export const nexus = {
  getNexusOrders,
  pushNexusOrders,
  payNexusOrders,
  cancelNexusOrders,
  syncNexusOrders,
  checkNexusImport,
  importNexusOrders,
};

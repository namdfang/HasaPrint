import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getAllOrders = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/referrers/orders${query || ''}`, 'get');
};

const getAllDropShipOrders = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/referrers/dropship-orders${query || ''}`, 'get');
};

export const referrer = {
  getAllOrders,
  getAllDropShipOrders,
};

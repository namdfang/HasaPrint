import { CONFIG } from '../constants';
import { callApi } from '../apis';

const getMasterPasswordStatus = () => {
  return callApi(`/${CONFIG.API_VERSION}/system-configs/master-password`, 'get');
};

const toggleMasterPassword = (isEnabled: boolean) => {
  return callApi(`/${CONFIG.API_VERSION}/system-configs/master-password`, 'patch', { isEnabled });
};

const getGuestCatalog = () => {
  return callApi(`/${CONFIG.API_VERSION}/system-configs/guest-catalog`, 'get');
};

const updateGuestCatalog = (productIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/system-configs/guest-catalog`, 'patch', { productIds });
};

const getGuestPricing = () => {
  return callApi(`/${CONFIG.API_VERSION}/system-configs/guest-pricing`, 'get');
};

const updateGuestPricing = (priceGroupId: string) => {
  return callApi(`/${CONFIG.API_VERSION}/system-configs/guest-pricing`, 'patch', { priceGroupId });
};

const getPaidNotifyProducts = () => {
  return callApi(`/${CONFIG.API_VERSION}/system-configs/paid-notify-products`, 'get');
};

const updatePaidNotifyProducts = (productIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/system-configs/paid-notify-products`, 'patch', { productIds });
};

export const systemConfig = {
  getMasterPasswordStatus,
  toggleMasterPassword,
  getGuestCatalog,
  updateGuestCatalog,
  getGuestPricing,
  updateGuestPricing,
  getPaidNotifyProducts,
  updatePaidNotifyProducts,
};

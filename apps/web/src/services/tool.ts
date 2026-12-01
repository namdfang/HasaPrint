import { CONFIG } from '../constants';
import { callApi } from '../apis';

const getMyTools = () => {
  return callApi(`/${CONFIG.API_VERSION}/tools/my`, 'get');
};

const getToolVisibility = () => {
  return callApi(`/${CONFIG.API_VERSION}/tools/visibility`, 'get');
};

const updateToolVisibility = (visibility: Record<string, string[]>) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/visibility`, 'patch', { visibility });
};

const priceCheck = (externalIds: string[], userId?: string) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/price-check`, 'post', { externalIds, ...(userId ? { userId } : {}) });
};

const getPeToHsMap = () => {
  return callApi(`/${CONFIG.API_VERSION}/tools/pe-hs-map`, 'get');
};

const updatePeToHsMap = (items: { peProductId: string; hsProductId: string }[]) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/pe-hs-map`, 'patch', { items });
};

const peToHs = (variantIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/pe-to-hs`, 'post', { variantIds });
};

const cotikToHs = (items: { type: string; color: string; size: string }[]) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/cotik-to-hs`, 'post', { items });
};

const pvToHs = (items: { providerSku: string }[]) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/pv-to-hs`, 'post', { items });
};

const getRiinAccount = () => {
  return callApi(`/${CONFIG.API_VERSION}/tools/riin-account`, 'get');
};

const updateRiinAccount = (active: string) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/riin-account`, 'patch', { active });
};

const hapixProduct = (url: string) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/hapix-product`, 'post', { url });
};

const hapixImportImages = (urls: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/hapix-import-images`, 'post', { urls });
};

export const tool = {
  getMyTools,
  getToolVisibility,
  updateToolVisibility,
  priceCheck,
  getPeToHsMap,
  updatePeToHsMap,
  getRiinAccount,
  updateRiinAccount,
  peToHs,
  cotikToHs,
  pvToHs,
  hapixProduct,
  hapixImportImages,
};

import type { StudioAi, StudioRender } from 'shared';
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

const getOrbitAccount = () => {
  return callApi(`/${CONFIG.API_VERSION}/tools/orbit-account`, 'get');
};

const updateOrbitAccount = (active: string) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/orbit-account`, 'patch', { active });
};

const hapixProduct = (url: string) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/hapix-product`, 'post', { url });
};

const hapixImportImages = (urls: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/hapix-import-images`, 'post', { urls });
};

const nexusProduct = (url: string) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/nexus-product`, 'post', { url });
};

const nexusImportImages = (urls: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/nexus-import-images`, 'post', { urls });
};

// Dựng ảnh chuẩn (Catalog Studio) ở Edit Product — SuperAdmin
const studioMeta = () => {
  return callApi(`/${CONFIG.API_VERSION}/tools/studio/meta`, 'get');
};

const studioRender = (body: StudioRender) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/studio/render`, 'post', body);
};

const studioAi = (body: StudioAi) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/studio/ai`, 'post', body);
};

const studioPush = (images: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/tools/studio/push`, 'post', { images });
};

export const tool = {
  getMyTools,
  getToolVisibility,
  updateToolVisibility,
  priceCheck,
  getPeToHsMap,
  updatePeToHsMap,
  getOrbitAccount,
  updateOrbitAccount,
  peToHs,
  cotikToHs,
  pvToHs,
  hapixProduct,
  hapixImportImages,
  nexusProduct,
  nexusImportImages,
  studioMeta,
  studioRender,
  studioAi,
  studioPush,
};

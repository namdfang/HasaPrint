import { callApi } from '../apis';
import { CONFIG } from '../constants';

const createLabelMerge = (orderIds: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/label-merges`, 'post', { orderIds });
};

const getLabelMerges = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/label-merges${query || ''}`, 'get');
};

export const labelMerge = {
  createLabelMerge,
  getLabelMerges,
};

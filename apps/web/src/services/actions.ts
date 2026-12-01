import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getAllActions = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/actions${query || ''}`, 'get');
};

export const actions = {
  getAllActions,
};

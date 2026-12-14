import type { ApplySupplierCategories, PushManySupplierGroups, PushSupplierGroup, UpdateSupplierGroup } from 'shared';
import { CONFIG } from '../constants';
import { callApi } from '../apis';

const base = `/${CONFIG.API_VERSION}/supplier-catalog`;

const getSyncStatus = () => callApi(`${base}/sync`, 'get');

const startSync = () => callApi(`${base}/sync`, 'post', {});

const getFactories = () => callApi(`${base}/factories`, 'get');

const getGroups = (query: string) => callApi(`${base}/groups${query}`, 'get');

const getGroup = (id: string) => callApi(`${base}/groups/${id}`, 'get');

const updateGroup = (id: string, body: UpdateSupplierGroup) => callApi(`${base}/groups/${id}`, 'patch', body);

const mergeGroups = (groupIds: string[]) => callApi(`${base}/groups/merge`, 'post', { groupIds });

const splitGroup = (id: string, listingIds: string[]) => callApi(`${base}/groups/${id}/split`, 'post', { listingIds });

const refreshPrices = (id: string) => callApi(`${base}/groups/${id}/refresh-prices`, 'post', {});

const pushGroup = (id: string, body: PushSupplierGroup) => callApi(`${base}/groups/${id}/push`, 'post', body);

const applyCategories = (body: ApplySupplierCategories) => callApi(`${base}/groups/apply-categories`, 'post', body);

const pushMany = (body: PushManySupplierGroups) => callApi(`${base}/groups/push-many`, 'post', body);

const getPushStatus = () => callApi(`${base}/push-status`, 'get');

export const supplierCatalog = {
  getSyncStatus,
  startSync,
  getFactories,
  getGroups,
  getGroup,
  updateGroup,
  mergeGroups,
  splitGroup,
  refreshPrices,
  pushGroup,
  applyCategories,
  pushMany,
  getPushStatus,
};

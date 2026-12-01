import type { CreateApiKeyDto, ListAllApiKeysQueryDto, UpdateApiKeyDto } from 'shared';

import { callApi } from '../apis';
import { CONFIG } from '../constants';

const createKey = (data: CreateApiKeyDto) => {
  return callApi(`/${CONFIG.API_VERSION}/api-keys`, 'post', data);
};

const listKeys = () => {
  return callApi(`/${CONFIG.API_VERSION}/api-keys`, 'get');
};

const updateKey = (id: string, data: UpdateApiKeyDto) => {
  return callApi(`/${CONFIG.API_VERSION}/api-keys/${id}`, 'patch', data);
};

const revokeKey = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/api-keys/${id}`, 'delete');
};

const listAll = (params: ListAllApiKeysQueryDto) => {
  const qs = new URLSearchParams(
    Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => [k, String(v)]),
  ).toString();

  return callApi(`/${CONFIG.API_VERSION}/api-keys/admin/all${qs ? `?${qs}` : ''}`, 'get');
};

const adminRevoke = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/api-keys/admin/${id}`, 'delete');
};

export const apiKey = {
  createKey,
  listKeys,
  updateKey,
  revokeKey,
  listAll,
  adminRevoke,
};

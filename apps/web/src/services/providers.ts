import type { CreateProviderDto, UpdateProviderDto } from 'shared';
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getProviders = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/providers${query || ''}`, 'get');
};

const getCountries = () => {
  return callApi(`/${CONFIG.API_VERSION}/providers/countries`, 'get');
};

const createProvider = (data: CreateProviderDto) => {
  return callApi(`/${CONFIG.API_VERSION}/providers`, 'post', data);
};

const updateProvider = (id: string, data: UpdateProviderDto) => {
  return callApi(`/${CONFIG.API_VERSION}/providers/${id}`, 'patch', data);
};

const getDetailProvider = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/providers/${id}`, 'get');
};

const deleteProvider = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/providers/${id}`, 'delete');
};

export const providers = {
  getProviders,
  createProvider,
  updateProvider,
  getDetailProvider,
  deleteProvider,
  getCountries,
};

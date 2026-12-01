import type { CreateStoreDto, UpdateStoreDto } from 'shared';
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getAllStores = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/stores${query || ''}`, 'get');
};

const createStore = (data: CreateStoreDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stores`, 'post', data);
};

const updateStore = (id: string, data: UpdateStoreDto) => {
  return callApi(`/${CONFIG.API_VERSION}/stores/${id}`, 'patch', data);
};

const getDetailStore = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/stores/${id}`, 'get');
};

const deleteStore = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/stores/${id}`, 'delete');
};

export const stores = {
  getAllStores,
  createStore,
  updateStore,
  getDetailStore,
  deleteStore,
};

import type { CreateWebhookDto, UpdateWebhookDto } from 'shared';
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getWebhooks = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/webhooks${query || ''}`, 'get');
};

const createWebhook = (data: CreateWebhookDto) => {
  return callApi(`/${CONFIG.API_VERSION}/webhooks`, 'post', data);
};

const updateWebhook = (id: string, data: UpdateWebhookDto) => {
  return callApi(`/${CONFIG.API_VERSION}/webhooks/${id}`, 'patch', data);
};

const getDetailWebhook = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/webhooks/${id}`, 'get');
};

const deleteWebhook = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/webhooks/${id}`, 'delete');
};

export const webhooks = {
  getWebhooks,
  createWebhook,
  updateWebhook,
  getDetailWebhook,
  deleteWebhook,
};

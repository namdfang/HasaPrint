import type { CreateMailTemplateDto, UpdateMailTemplateDto } from 'shared';
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getMailTemplates = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/mail/templates${query || ''}`, 'get');
};

const createMailTemplate = (data: CreateMailTemplateDto) => {
  return callApi(`/${CONFIG.API_VERSION}/mail/templates`, 'post', data);
};

const updateMailTemplate = (id: string, data: UpdateMailTemplateDto) => {
  return callApi(`/${CONFIG.API_VERSION}/mail/templates/${id}`, 'patch', data);
};

const getDetailMailTemplate = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/mail/templates/${id}`, 'get');
};

const deleteMailTemplate = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/mail/templates/${id}`, 'delete');
};

export const mailTemplates = {
  getMailTemplates,
  createMailTemplate,
  updateMailTemplate,
  getDetailMailTemplate,
  deleteMailTemplate,
};

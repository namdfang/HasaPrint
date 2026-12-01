import type { ScheduleMailDto } from 'shared';
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getMailHistory = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/mail/history${query || ''}`, 'get');
};

const scheduleMail = (body: ScheduleMailDto) => {
  return callApi(`/${CONFIG.API_VERSION}/mail/schedule`, 'post', body);
};

export const mailHistory = {
  getMailHistory,
  scheduleMail,
};

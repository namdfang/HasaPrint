import type { CreateFeedbackDto, ReplyFeedbackDto, UpdateFeedbackStatusDto } from 'shared';

import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getFeedbacks = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/feedbacks${query || ''}`, 'get');
};

const getFeedback = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/feedbacks/${id}`, 'get');
};

const createFeedback = (data: CreateFeedbackDto) => {
  return callApi(`/${CONFIG.API_VERSION}/feedbacks`, 'post', data);
};

const replyFeedback = (id: string, data: ReplyFeedbackDto) => {
  return callApi(`/${CONFIG.API_VERSION}/feedbacks/${id}/reply`, 'patch', data);
};

const updateFeedbackStatus = (id: string, data: UpdateFeedbackStatusDto) => {
  return callApi(`/${CONFIG.API_VERSION}/feedbacks/${id}/status`, 'patch', data);
};

export const feedback = {
  getFeedbacks,
  getFeedback,
  createFeedback,
  replyFeedback,
  updateFeedbackStatus,
};

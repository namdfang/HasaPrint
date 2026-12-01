import type { CreateIssuesDto, GenerateIssueDto, UpdateIssueDto } from 'shared';
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getAllIssues = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/issues${query || ''}`, 'get');
};

const createIssue = (data: CreateIssuesDto) => {
  return callApi(`/${CONFIG.API_VERSION}/issues`, 'post', data);
};

const getIssue = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/issues/${id}`, 'get');
};

const updateIssue = (id: string, data: UpdateIssueDto) => {
  return callApi(`/${CONFIG.API_VERSION}/issues/${id}`, 'patch', data);
};

const generateIssues = (data: GenerateIssueDto) => {
  return callApi(`/${CONFIG.API_VERSION}/issues/generate`, 'post', data);
};

const checkOrderCode = (code: string) => {
  return callApi(`/${CONFIG.API_VERSION}/issues/check/${code}`, 'get');
};

const getStatistic = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/issues/statistic${query || ''}`, 'get');
};

export const issue = {
  getAllIssues,
  createIssue,
  getIssue,
  updateIssue,
  generateIssues,
  checkOrderCode,
  getStatistic,
};

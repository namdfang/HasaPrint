import type { CreateCreditTopupDto, CreateTopupRequestDto } from 'shared';
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const topupRequest = (form: CreateTopupRequestDto) => {
  return callApi(`/${CONFIG.API_VERSION}/transactions/topup-request`, 'post', form);
};

const processTopupRequest = (form: CreateTopupRequestDto) => {
  return callApi(`/${CONFIG.API_VERSION}/transactions/process-topup-request`, 'post', form);
};

const rejectTopupRequest = (form: CreateTopupRequestDto) => {
  return callApi(`/${CONFIG.API_VERSION}/transactions/reject-topup-request`, 'post', form);
};

const getAllTransactions = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/transactions${query}`, 'get');
};

const getStatistics = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/transactions/statistic${query || ''}`, 'get');
};

const createCreditTopup = (data: CreateCreditTopupDto) => {
  return callApi(`/${CONFIG.API_VERSION}/transactions/credit-topup`, 'post', data);
};

const createPaymentLink = (amount: number) => {
  return callApi(`/${CONFIG.API_VERSION}/transactions/create-payment-link?amount=${amount}`, 'get');
};

export const transactions = {
  topupRequest,
  processTopupRequest,
  rejectTopupRequest,
  getAllTransactions,
  getStatistics,
  createCreditTopup,
  createPaymentLink,
};

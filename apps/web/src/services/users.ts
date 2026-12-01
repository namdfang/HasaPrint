import type {
  ChangePasswordDto,
  CreateUserDto,
  GetReferrerUsersDto,
  SetDebtLimitDto,
  UpdateUserDto,
} from 'shared/dtos/user.dto';
import { callApi } from '../apis';
import { CONFIG } from '../constants';
import { parseParams } from '@/utils';

const getUsers = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/users${query}`, 'get');
};

const updateUser = (form: UpdateUserDto) => {
  return callApi(`/${CONFIG.API_VERSION}/users/update`, 'post', form);
};

const createUser = (payload: CreateUserDto) => {
  return callApi(`/${CONFIG.API_VERSION}/users/update`, 'post', payload);
};

const updateUserByAdmin = (form: UpdateUserDto) => {
  return callApi(`/${CONFIG.API_VERSION}/users/update-by-admin`, 'post', form);
};

const resetPassword = (data: any, userid: string) => {
  return callApi(`/${CONFIG.API_VERSION}/users/${userid}/reset-password`, 'post', data);
};

const getActions = (userId: string) => {
  return callApi(`/${CONFIG.API_VERSION}/users/actions/${userId}`, 'get');
};

const getUserActions = (query: string, userId: string) => {
  return callApi(`/${CONFIG.API_VERSION}/users/actions/${userId}${query}`, 'get');
};

const getAllActions = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/users/actions${query}`, 'get');
};

const getLogs = (query: string, userId: string) => {
  return callApi(`/${CONFIG.API_VERSION}/users/logs/${userId}${query}`, 'get');
};

const changePassword = (data: ChangePasswordDto) => {
  return callApi(`/${CONFIG.API_VERSION}/users/change-password`, 'post', data);
};

const forceChangePassword = async (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/users/force-change-password/${id}`, 'get');
};

const setDebtLimit = (data: SetDebtLimitDto) => {
  return callApi(`/${CONFIG.API_VERSION}/users/set-debt-limit`, 'post', data);
};

const getReferrerUsers = (params: GetReferrerUsersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/users/referrer-users?${parseParams(params)}`, 'get');
};

const clearUserCache = async (userId: string) => {
  return callApi(`/${CONFIG.API_VERSION}/users/${userId}/clear-user-cache`, 'post');
};

export const users = {
  getUsers,
  updateUser,
  updateUserByAdmin,
  createUser,
  resetPassword,
  getActions,
  getUserActions,
  getAllActions,
  getLogs,
  changePassword,
  forceChangePassword,
  setDebtLimit,
  getReferrerUsers,
  clearUserCache,
};

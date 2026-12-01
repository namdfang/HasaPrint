import type { CreateRoleDto } from 'shared';
import { callApi } from '../apis';

const getRoles = (query: string) => {
  return callApi(`/v1/roles${query}`, 'get');
};

const createRole = (data: CreateRoleDto) => {
  return callApi(`/v1/roles`, 'post', data);
};

const updateRole = (id: string, data: any) => {
  return callApi(`/v1/roles/${id}`, 'patch', data);
};

export const roles = {
  getRoles,
  createRole,
  updateRole,
};

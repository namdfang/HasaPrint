import type { CreateTrackingDto, ImportTrackingsDto, UpdateTrackingDto } from 'shared';
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getTrackings = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/trackings${query || ''}`, 'get');
};

const getTrackingsWithLabelInfo = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/trackings/label-info${query || ''}`, 'get');
};

const createTracking = (data: CreateTrackingDto) => {
  return callApi(`/${CONFIG.API_VERSION}/trackings`, 'post', data);
};

const updateTracking = (id: string, data: UpdateTrackingDto) => {
  return callApi(`/${CONFIG.API_VERSION}/trackings/${id}`, 'post', data);
};

const updateNoteTracking = (id: string, data: any) => {
  return callApi(`/${CONFIG.API_VERSION}/trackings/${id}/update-tracking-note`, 'post', data);
};

const getDetailTracking = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/trackings/${id}`, 'get');
};

const deleteTracking = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/trackings/${id}`, 'delete');
};

const getTrackingStatistics = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/trackings/statistics${query || ''}`, 'get');
};

const importTrackings = (data: ImportTrackingsDto) => {
  return callApi(`/${CONFIG.API_VERSION}/trackings/import`, 'post', data);
};

const refetchTrackings = () => {
  return callApi(`/${CONFIG.API_VERSION}/trackings/refetch`, 'post');
};

const refetchOverrideTrackings = () => {
  return callApi(`/${CONFIG.API_VERSION}/trackings/refetch-override`, 'post');
};

const refreshSingleTracking = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/trackings/refresh-single/${id}`, 'post');
};

export const trackings = {
  getTrackings,
  getTrackingsWithLabelInfo,
  createTracking,
  updateTracking,
  updateNoteTracking,
  getDetailTracking,
  deleteTracking,
  getTrackingStatistics,
  importTrackings,
  refetchTrackings,
  refetchOverrideTrackings,
  refreshSingleTracking,
};

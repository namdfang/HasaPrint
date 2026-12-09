import type { ImageRecord } from 'shared';
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const uploadImage = (query: string, body: FormData) => {
  return callApi(`/v1/upload/image${query}`, 'post', body, 'upload');
};

const uploadFile = (body: FormData) => {
  return callApi('/v1/upload/file', 'post', body, 'upload');
};

// Copy/Paste sản phẩm giữa 2 môi trường: lấy bản ghi ảnh đầy đủ / tạo ảnh từ bản ghi
const exportImageRecords = (ids: string[]) => {
  return callApi(`/${CONFIG.API_VERSION}/upload/image-records/export`, 'post', { ids });
};

const importImageRecords = (images: ImageRecord[]) => {
  return callApi(`/${CONFIG.API_VERSION}/upload/image-records/import`, 'post', { images });
};

export const upload = {
  uploadImage,
  uploadFile,
  exportImageRecords,
  importImageRecords,
};

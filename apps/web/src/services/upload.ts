import { callApi } from '../apis';

const uploadImage = (query: string, body: FormData) => {
  return callApi(`/v1/upload/image${query}`, 'post', body, 'upload');
};

const uploadFile = (body: FormData) => {
  return callApi('/v1/upload/file', 'post', body, 'upload');
};

export const upload = {
  uploadImage,
  uploadFile,
};

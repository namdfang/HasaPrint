import type { ChangeParentFolderDto, CreateFolderArtworkDto } from 'shared';
import { callApi } from '../apis';

const getArtworks = (query: string) => {
  return callApi(`/v1/artworks?${query || ''}`, 'get');
};

const deleteArtwork = (id: string) => {
  return callApi(`/v1/artworks/${id}`, 'delete');
};

const createFolders = (form: CreateFolderArtworkDto) => {
  return callApi(`/v1/folders`, 'post', form);
};

const getFolders = (query: string) => {
  return callApi(`/v1/folders${query}`, 'get');
};

const getArtworkFolders = (query: string) => {
  return callApi(`/v1/folders/artworks${query || ''}`, 'get');
};

const changeFolderImage = (form: ChangeParentFolderDto) => {
  return callApi(`/v1/folders/changeParent`, 'post', form);
};

export const artworks = {
  getArtworks,
  deleteArtwork,
  createFolders,
  getFolders,
  getArtworkFolders,
  changeFolderImage,
};

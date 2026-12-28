import type { CreateCategoryDto, CreateProductDto, UpdateCategoryDto, UpdateProductDto } from 'shared';
import { callApi } from '../apis';
import { CONFIG } from '../constants';

const getCategories = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/categories${query}`, 'get');
};

const getAllCategories = () => {
  return callApi(`/${CONFIG.API_VERSION}/categories/all`, 'get');
};

const createCategories = (form: CreateCategoryDto) => {
  return callApi(`/${CONFIG.API_VERSION}/categories`, 'post', form);
};

const editCategories = (id: string, form: UpdateCategoryDto) => {
  return callApi(`/${CONFIG.API_VERSION}/categories/${id}`, 'patch', form);
};

const deleteCategories = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/categories/${id}`, 'delete');
};

const getAllProducts = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/products${query}`, 'get');
};

const getProductCategoryCounts = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/products/category-counts${query}`, 'get');
};

const createProduct = (data: CreateProductDto) => {
  return callApi(`/${CONFIG.API_VERSION}/products`, 'post', data);
};

const editProduct = (id: string, data: UpdateProductDto) => {
  return callApi(`/${CONFIG.API_VERSION}/products/${id}`, 'patch', data);
};

const productDetail = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/products/detail/${id}`, 'get');
};

const deleteProduct = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/products/${id}`, 'delete');
};

const hiddenProduct = (id: string, data: { isHidden: boolean }) => {
  return callApi(`/${CONFIG.API_VERSION}/products/hidden/${id}`, 'post', data);
};

const setProductBestseller = (id: string, data: { isBestseller: boolean }) => {
  return callApi(`/${CONFIG.API_VERSION}/products/bestseller/${id}`, 'post', data);
};

export const catalog = {
  getCategories,
  getAllCategories,
  createCategories,
  editCategories,
  deleteCategories,
  getAllProducts,
  getProductCategoryCounts,
  productDetail,
  deleteProduct,
  createProduct,
  editProduct,
  hiddenProduct,
  setProductBestseller,
};

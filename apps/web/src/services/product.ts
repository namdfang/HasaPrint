import type { CreateProductDto, PageQueryDto, UpdateProductVariantDto } from 'shared';
import { CONFIG } from '../constants';
import { callApi } from '../apis';

const getAllProducts = (query: string) => {
  return callApi(`/v1/products${query}`, 'get');
};

const validateProductVariantsByCode = (data: { codes?: string[]; skus?: string[]; targetUserId?: string }) => {
  return callApi('/v1/product-variants/bulk', 'post', data);
};

const createProduct = (data: CreateProductDto) => {
  return callApi(`/${CONFIG.API_VERSION}/products`, 'post', data);
};

const statisticProducts = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/products/statistic${query || ''}`, 'get');
};

const getProductVariants = () => {
  return callApi(`/${CONFIG.API_VERSION}/product-variants`, 'get');
};

const getProductVariantsById = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/product-variants/${id}`, 'get');
};

const updateProductVariant = (id: string, data: UpdateProductVariantDto) => {
  return callApi(`/${CONFIG.API_VERSION}/product-variants/${id}`, 'patch', data);
};

const findVariantsByHash = (data: { hash: string; combinedHash: string; productName: any; providerCode: any }[]) => {
  return callApi('/v1/products/find-variants-by-hash', 'post', data);
};

const getProductVariantLogs = (pageQueryDto: PageQueryDto, variantId: string) => {
  return callApi(`/${CONFIG.API_VERSION}/product-variants/logs/${variantId}`, 'get', pageQueryDto);
};

export const product = {
  getAllProducts,
  validateProductVariantsByCode,
  createProduct,
  statisticProducts,
  getProductVariants,
  getProductVariantsById,
  findVariantsByHash,
  updateProductVariant,
  getProductVariantLogs,
};

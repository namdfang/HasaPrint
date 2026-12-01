import { callApi } from '../apis';
import { CONFIG } from '../constants';

const V = CONFIG.API_VERSION;

// Price Groups
const getPriceGroups = (query: string) => callApi(`/${V}/pricing/groups${query || ''}`, 'get');

const createPriceGroup = (data: { name: string; code: string; description?: string }) =>
  callApi(`/${V}/pricing/groups`, 'post', data);

const updatePriceGroup = (id: string, data: { name?: string; code?: string; description?: string }) =>
  callApi(`/${V}/pricing/groups/${id}`, 'patch', data);

const deletePriceGroup = (id: string) => callApi(`/${V}/pricing/groups/${id}`, 'delete');

// Price Group Items
const getPriceGroupItems = (groupId: string, query: string) =>
  callApi(`/${V}/pricing/groups/${groupId}/items${query || ''}`, 'get');

const bulkUpsertPriceGroupItems = (
  groupId: string,
  data: { items: Array<{ variantId: string; productId: string; providerId?: string; price: number; shippingFee?: number; extraItemFee?: number }> },
) => callApi(`/${V}/pricing/groups/${groupId}/items`, 'post', data);

const deletePriceGroupItem = (groupId: string, itemId: string) =>
  callApi(`/${V}/pricing/groups/${groupId}/items/${itemId}`, 'delete');

// Customer Price Overrides
const getCustomerPrices = (query: string) => callApi(`/${V}/pricing/customer-prices${query || ''}`, 'get');

const upsertCustomerPrice = (data: {
  userId: string;
  variantId: string;
  productId: string;
  providerId?: string;
  price: number;
  shippingFee?: number;
  extraItemFee?: number;
  note?: string;
}) => callApi(`/${V}/pricing/customer-prices`, 'post', data);

const bulkUpsertCustomerPrices = (data: {
  items: Array<{
    userId: string;
    variantId: string;
    productId: string;
    providerId?: string;
    price: number;
    shippingFee?: number;
    extraItemFee?: number;
    note?: string;
  }>;
}) => callApi(`/${V}/pricing/customer-prices/bulk`, 'post', data);

const deleteCustomerPrice = (id: string) => callApi(`/${V}/pricing/customer-prices/${id}`, 'delete');

const bulkDeleteCustomerPrices = (data: { ids: string[] }) =>
  callApi(`/${V}/pricing/customer-prices/bulk-delete`, 'post', data);

// Modifier Price Overrides (per owner × product)
export interface ModifierOverridePayload {
  printSide?: Array<{ name: string; priceDelta: number }>;
  printType?: Array<{ name: string; priceDelta: number }>;
  shippingMethod?: Array<{ name: string; shippingFee: number; extraItemFee?: number }>;
}

const getModifierPrices = (query: string) => callApi(`/${V}/pricing/modifier-prices${query || ''}`, 'get');

const upsertModifierPrice = (data: {
  scope: 'customer' | 'group';
  ownerId: string;
  productId: string;
  modifiers: ModifierOverridePayload;
}) => callApi(`/${V}/pricing/modifier-prices`, 'post', data);

const bulkUpsertModifierPrices = (data: {
  items: Array<{
    scope: 'customer' | 'group';
    ownerId: string;
    productId: string;
    modifiers: ModifierOverridePayload;
  }>;
}) => callApi(`/${V}/pricing/modifier-prices/bulk`, 'post', data);

const deleteModifierPrice = (id: string) => callApi(`/${V}/pricing/modifier-prices/${id}`, 'delete');

// User-Group Assignment
const getUserGroups = (userId: string) => callApi(`/${V}/pricing/users/${userId}/groups`, 'get');

const assignUserToGroups = (userId: string, data: { groupIds: string[] }) =>
  callApi(`/${V}/pricing/users/${userId}/groups`, 'post', data);

// Resolve
const resolvePrices = (data: { variantIds: string[]; userId?: string }) =>
  callApi(`/${V}/pricing/resolve`, 'post', data);

const resolveModifiers = (data: { productIds: string[]; userId?: string }) =>
  callApi(`/${V}/pricing/resolve-modifiers`, 'post', data);

const resolvePriceRanges = (data: { productIds: string[]; userId?: string }) =>
  callApi(`/${V}/pricing/resolve-ranges`, 'post', data);

export const pricing = {
  getPriceGroups,
  createPriceGroup,
  updatePriceGroup,
  deletePriceGroup,
  getPriceGroupItems,
  bulkUpsertPriceGroupItems,
  deletePriceGroupItem,
  getCustomerPrices,
  upsertCustomerPrice,
  bulkUpsertCustomerPrices,
  deleteCustomerPrice,
  bulkDeleteCustomerPrices,
  getModifierPrices,
  upsertModifierPrice,
  bulkUpsertModifierPrices,
  deleteModifierPrice,
  getUserGroups,
  assignUserToGroups,
  resolvePrices,
  resolveModifiers,
  resolvePriceRanges,
};

import type {
  ArchivedOrdersDto,
  CalculateOrdersPaymentDto,
  CancelOrdersDto,
  CreateOrderDto,
  DeleteOrdersDto,
  DuplicateOrderDto,
  IDsDto,
  ImportOrderBaseCostDto,
  ImportOrdersDto,
  MatchOrderDto,
  PayOrdersDto,
  ReviewLineItemDto,
  SendToProviderDto,
  UpdateShippingAddressDto,
} from 'shared';
import { callApi, callBlobPost } from '../apis';
import { CONFIG } from '../constants';

const getAllOrders = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders${query || ''}`, 'get');
};

const getAllOrdersWithLabelInfo = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/label-info${query || ''}`, 'get');
};

const downloadLabels = (orderIds: string[]) => {
  return callBlobPost(`/${CONFIG.API_VERSION}/orders/download-labels`, { orderIds });
};

const createOrder = (data: CreateOrderDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders`, 'post', data);
};

const getDetailOrder = (id: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${id}`, 'get');
};

const importOrders = (data: ImportOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/import`, 'post', data);
};

const importOrderTrackings = (data: ImportOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/import-trackings`, 'post', data);
};

const importOrderShipOuts = (data: ImportOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/import-ship-outs`, 'post', data);
};

const payOrders = (data: PayOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/pay-orders`, 'post', data);
};

const calculatePaymentOrders = (data: CalculateOrdersPaymentDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/calculate-orders-payment`, 'post', data);
};

const sendToProvider = (data: SendToProviderDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/send-to-provider`, 'post', data);
};

const cancelOrders = (data: CancelOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/cancel`, 'post', data);
};

const adminCancelOrders = (data: CancelOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/admin-cancel`, 'post', data);
};

const getStatisticOrders = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/statistic${query || ''}`, 'get');
};

const getProductStatistics = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/statistic-by-product${query || ''}`, 'get');
};

const syncOrbitBaseCost = () => {
  return callApi(`/${CONFIG.API_VERSION}/orders/sync-orbit-base-cost`, 'post');
};

const getStatisticOrdersChart = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/statistic-dashboard${query || ''}`, 'get');
};

const getStatisticDepartments = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/statistic-department${query || ''}`, 'get');
};

const ProductMatch = (data: MatchOrderDto[]) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/match-product`, 'post', data);
};

const duplicateOrders = (data: DuplicateOrderDto[]) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/duplicate-order`, 'post', data);
};

const archivedOrders: any = (data: ArchivedOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/update-archived`, 'post', data);
};

const deleteOrders: any = (data: DeleteOrdersDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders`, 'delete', data);
};

const updateOrderTracking = (id: string, data: any) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${id}/update-tracking`, 'post', data);
};

const uploadMockup = (data: { url: string; orderId: string }) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/upload-mockup`, 'post', data);
};

const updateSellerNote = (id: string, data: any) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${id}/update-seller-note`, 'post', data);
};

const updateSystemNote = (id: string, data: any) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${id}/update-system-note`, 'post', data);
};

const getTopSellingProducts = (query?: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/top-selling-products${query || ''}`, 'get');
};

const getOrderCountByProvider = (query?: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/order-by-provider${query || ''}`, 'get');
};

const getTotalPaidOrdersByDay = (query?: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/total-paid-by-day${query || ''}`, 'get');
};

const refetchTracking = () => {
  return callApi(`/${CONFIG.API_VERSION}/orders/refetch-trackings`, 'post');
};

// TTS
const getTTSOrderDashboardStatistics = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/tts-statistic-dashboard${query || ''}`, 'get');
};

const getTTSDepartmentStatistics = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/tts-statistic-department${query || ''}`, 'get');
};

const getTTSStatisticOrders = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/tts-statistic${query || ''}`, 'get');
};

const refreshSingleOrderTracking = (orderId: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/refresh-single/${orderId}`, 'post');
};
const updateToInProduction = (iDsDto: IDsDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/in-production`, 'post', iDsDto);
};

const updateToShipOut = (iDsDto: IDsDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/ship-out`, 'post', iDsDto);
};

const updateShippingAddress = (data: UpdateShippingAddressDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/update-shipping-address`, 'post', data);
};

const bulkSendToStockProvider = (data: SendToProviderDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/bulk-send-to-stock-provider`, 'post', data);
};

const importOrderBaseCost = (data: ImportOrderBaseCostDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/import-order-base-cost`, 'post', data);
};

const getStatsChartRange = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/stats-chart-range${query || ''}`, 'get');
};

const getOrderStatusSummary = (query: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/status-summary${query || ''}`, 'get');
};

// Soát đơn (proofing)
const getOrderReview = (orderId: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${orderId}/review`, 'get');
};

const reviewLineItem = (orderId: string, lineItemId: string, data: ReviewLineItemDto) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${orderId}/items/${lineItemId}/review`, 'post', data);
};

const resizeDesign = (orderId: string, lineItemId: string, side: string, stretch: boolean, mockupIndex?: number) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${orderId}/items/${lineItemId}/designs/${side}/resize`, 'post', {
    stretch,
    mockupIndex,
  });
};

// Chi tiết đẩy design/mockup của đơn lên hệ thống ngoài (orbit): trạng thái từng file + raw response gốc.
const getDesignPushes = (orderId: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${orderId}/design-pushes`, 'get');
};

// Chạy lại đẩy design (khi Error hoặc kẹt Uploading do API restart) — file đã up tự dùng lại, chỉ up phần thiếu.
// force=true: bỏ qua dedupe, đẩy lại TẤT CẢ file kể cả đã Success (upload + saveUpload lại từ đầu).
const retryDesignPush = (orderId: string, force = false) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${orderId}/design-pushes/retry`, 'post', { force });
};

// Đẩy lại 1 file lẻ theo tên trên orbit (row trong dialog chi tiết). force: như trên, cho 1 file.
const retryDesignPushFile = (orderId: string, name: string, force = false) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${orderId}/design-pushes/retry-file`, 'post', { name, force });
};

// Hủy đẩy 1 file đang Uploading: abort job đang chạy + xóa record -> file quay về "đã có bản in"/chưa đẩy.
const cancelDesignPushFile = (orderId: string, name: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${orderId}/design-pushes/cancel-file`, 'post', { name });
};

// Tải PNG in (đã zip) của candidate temp về máy TRƯỚC khi Thay thế — bytes nguyên gốc từ server, không qua CDN.
const downloadResizeCandidate = (tempId: string) => {
  return callBlobPost(`/${CONFIG.API_VERSION}/orders/designs/resize-temp/${tempId}/download`);
};

// push=true: thay thế xong tự đẩy luôn file lên hệ thống ngoài (upload + save, chạy nền) — lúc đi đơn sẽ bỏ qua.
const replaceDesign = (
  orderId: string,
  lineItemId: string,
  side: string,
  tempId: string,
  mockupIndex?: number,
  push = false,
) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${orderId}/items/${lineItemId}/designs/${side}/replace`, 'post', {
    tempId,
    mockupIndex,
    push,
  });
};

// Sửa design/mockup GỐC của 1 line item bằng URL mới — chỉ khi đơn chưa vào InProduction.
const updateLineItemArtworks = (orderId: string, data: Record<string, string>) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${orderId}/line-items/artworks`, 'patch', data);
};

// Refresh (random mới) hoặc sửa tay base đặt tên hệ thống ngoài của 1 item — cascades mockup + mọi design đã có
// bản in CÙNG đổi theo base mới (dùng khi orbit từ chối/trùng tên).
const updateRemoteNameBase = (orderId: string, lineItemId: string, mode: 'random' | 'manual', value?: string) => {
  return callApi(`/${CONFIG.API_VERSION}/orders/${orderId}/items/${lineItemId}/remote-name-base`, 'patch', {
    mode,
    value,
  });
};

export const order = {
  getAllOrders,
  getAllOrdersWithLabelInfo,
  downloadLabels,
  getDetailOrder,
  getTopSellingProducts,
  getOrderCountByProvider,
  getTotalPaidOrdersByDay,
  createOrder,
  importOrders,
  importOrderTrackings,
  importOrderShipOuts,
  payOrders,
  calculatePaymentOrders,
  sendToProvider,
  cancelOrders,
  adminCancelOrders,
  getStatisticOrders,
  getProductStatistics,
  syncOrbitBaseCost,
  getStatisticOrdersChart,
  ProductMatch,
  duplicateOrders,
  archivedOrders,
  deleteOrders,
  updateOrderTracking,
  uploadMockup,
  getStatisticDepartments,
  updateSellerNote,
  updateSystemNote,
  refetchTracking,
  // TTS
  getTTSOrderDashboardStatistics,
  getTTSDepartmentStatistics,
  getTTSStatisticOrders,
  refreshSingleOrderTracking,
  updateToInProduction,
  updateToShipOut,
  updateShippingAddress,
  bulkSendToStockProvider,
  importOrderBaseCost,
  getStatsChartRange,
  getOrderStatusSummary,
  getOrderReview,
  reviewLineItem,
  resizeDesign,
  downloadResizeCandidate,
  replaceDesign,
  updateLineItemArtworks,
  updateRemoteNameBase,
  getDesignPushes,
  retryDesignPush,
  retryDesignPushFile,
  cancelDesignPushFile,
};

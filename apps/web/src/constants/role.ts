import { canUseApi, RoleType, type User } from 'shared';
import { PATHS } from './paths';

/**
 * Trang phía seller KHÔNG được mở, kể cả gõ URL (quyết định 18/11/2026 — upgrate/hasaprint-redesign-plan.md mục 5.2 nhóm B).
 * `PrivateRoute` (App.tsx) đưa các role trong SELLER_SIDE_ROLES sang trang 404. Chỉ chặn ở giao diện; API không đổi.
 */
export const SELLER_SIDE_ROLES: RoleType[] = [RoleType.Seller, RoleType.SellerManager];
export const SELLER_BLOCKED_PATHS: string[] = [
  PATHS.CREATE_MANUAL_ORDER,
  PATHS.CREATE_LABEL_ORDER,
  PATHS.ORDER_ISSUES,
  PATHS.ORDER_ISSUES_CREATE,
  PATHS.ORDER_EXPORTED,
  PATHS.TRACKING,
  PATHS.IMPORT_TRACKING,
  PATHS.PAYMENTS,
  PATHS.ACCOUNT_API_KEYS,
  PATHS.WEBHOOKS,
  PATHS.FEEDBACK,
  PATHS.EMPLOYEE,
];

/** Chặn cả nhánh (vd tài liệu API `/developers/*` — quyết định 18/11/2026; khách chưa đăng nhập vẫn xem được). */
export const SELLER_BLOCKED_PREFIXES: string[] = ['/developers'];

/** Trang API mở lại cho seller được bật quyền dùng API (`user.apiAccess`, xem `canUseApi`). */
const API_PATHS: string[] = [PATHS.ACCOUNT_API_KEYS];
const API_PREFIXES: string[] = [PATHS.DEVELOPERS];

export function isSellerBlockedPath(profile: Pick<User, 'role' | 'apiAccess'> | null | undefined, pathname: string) {
  const role = profile?.role?.name;
  if (!role || !SELLER_SIDE_ROLES.includes(role as RoleType)) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const isApiPath = API_PATHS.includes(path) || API_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
  if (isApiPath && canUseApi(profile)) return false;
  return (
    SELLER_BLOCKED_PATHS.includes(path) ||
    SELLER_BLOCKED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))
  );
}

type PermissionMap = {
  [key: string]: RoleType[];
};

export const permissionMap: PermissionMap = {
  '/dashboard': [
    RoleType.Admin,
    RoleType.Manager,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Provider,
    RoleType.Support,
    RoleType.Seller,
    RoleType.SellerManager,
    RoleType.Accountant,
    RoleType.ProductManager,
    RoleType.Referrer,
  ],
  '/users': [RoleType.Admin, RoleType.Manager, RoleType.Accountant],
  '/employee': [RoleType.Seller, RoleType.SellerManager],
  '/referrer-manager': [RoleType.Admin, RoleType.Referrer, RoleType.Accountant],
  '/stores': [RoleType.Admin, RoleType.Manager, RoleType.Seller, RoleType.SellerManager],
  '/store-manager': [RoleType.Admin],
  '/providers': [RoleType.Admin, RoleType.Admin],
  '/orders/manager': [RoleType.Admin, RoleType.Manager],
  '/orders': [
    RoleType.Admin,
    RoleType.Manager,
    RoleType.Support,
    RoleType.Shipment,
    RoleType.Logistics,
    RoleType.Provider,
    RoleType.Seller,
    RoleType.SellerManager,
    RoleType.Accountant,
  ],
  '/catalog': [],
  '/feedback': [],
  '/about-us': [],
  '/account/api-keys': [],
  '/developers': [],
  '/catalog/products': [RoleType.Admin, RoleType.ProductManager, RoleType.Logistics],
  '/category-manager': [RoleType.Admin, RoleType.Manager, RoleType.ProductManager],
  '/artworks': [RoleType.Admin, RoleType.Seller, RoleType.SellerManager],
  '/orders/order-issues': [RoleType.Admin, RoleType.Manager, RoleType.Seller, RoleType.SellerManager],
  '/orders/exported': [RoleType.Admin, RoleType.Seller, RoleType.SellerManager],
  '/orders/label-merges': [RoleType.Admin],
  '/activities': [RoleType.Admin, RoleType.Seller, RoleType.SellerManager],
  '/topup': [RoleType.Admin, RoleType.Seller, RoleType.SellerManager, RoleType.Accountant, RoleType.Manager],
  '/topup-manager': [RoleType.Admin, RoleType.Accountant, RoleType.Manager],
  '/payments': [RoleType.Admin, RoleType.Seller, RoleType.SellerManager, RoleType.Accountant],
  '/payment-manager': [RoleType.Admin, RoleType.Accountant],
  '/notifications': [
    RoleType.Admin,
    RoleType.Seller,
    RoleType.SellerManager,
    RoleType.SellerManager,
    RoleType.Accountant,
    RoleType.ProductManager,
    RoleType.Provider,
    RoleType.Referrer,
  ],
  '/pricing': [RoleType.Admin, RoleType.Manager],
  '/webhooks': [RoleType.Admin, RoleType.Seller, RoleType.SellerManager],
  '/settings-user': [RoleType.Admin, RoleType.Seller, RoleType.SellerManager],
  '/tracking': [RoleType.Logistics, RoleType.Seller, RoleType.Manager, RoleType.SellerManager, RoleType.Admin],
  '/commission': [RoleType.Referrer],
  '/dropship-commission': [RoleType.Referrer],
  '/export-customs-file': [RoleType.Admin, RoleType.Logistics],
};

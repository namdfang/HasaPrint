import { RoleType } from 'shared';

import type { UserDocument } from '../modules/user/user.entity';

// Phạm vi quản trị của Admin con (managedUserIds ∩ managedProductIds).
// - SuperAdmin / Admin không gán scope -> null (thấy tất cả, giữ behavior cũ).
// - Admin có gán ít nhất 1 trong 2 danh sách -> trả scope để các query lọc GIAO:
//   đơn phải CỦA seller thuộc userIds VÀ chứa product thuộc productIds (danh sách nào rỗng thì bỏ qua vế đó).
export interface AdminScope {
  userIds?: string[];
  productIds?: string[];
}

export function isSuperAdmin(user: UserDocument): boolean {
  return user.role?.name === RoleType.SuperAdmin;
}

// Role được coi là "admin" khi check quyền xem toàn hệ thống (thay cho so sánh cứng === Admin).
export function isAdminRole(user: UserDocument): boolean {
  return user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin;
}

// Giới hạn catalog cho Seller (visibleProductIds): null = không giới hạn (role khác Seller hoặc danh sách rỗng).
// Có giá trị -> seller chỉ thấy các product này ở catalog VÀ chỉ đặt đơn được với chúng.
export function getVisibleProductScope(user: UserDocument): string[] | null {
  if (user.role?.name !== RoleType.Seller) {
    return null;
  }

  const ids = (user.visibleProductIds ?? []).map(String).filter(Boolean);

  return ids.length ? ids : null;
}

// Product Manager: CHỈ giới hạn theo sản phẩm (managedProductIds) — không có khái niệm "seller quản lý"
// như Admin, nên managedUserIds (nếu có set nhầm) bị bỏ qua, không áp vào query.
export function getAdminScope(user: UserDocument): AdminScope | null {
  const roleName = user.role?.name;

  if (roleName !== RoleType.Admin && roleName !== RoleType.ProductManager) {
    return null;
  }

  const productIds = (user.managedProductIds ?? []).map(String).filter(Boolean);

  if (roleName === RoleType.ProductManager) {
    return productIds.length > 0 ? { productIds } : null;
  }

  const userIds = (user.managedUserIds ?? []).map(String).filter(Boolean);

  if (userIds.length === 0 && productIds.length === 0) {
    return null;
  }

  return {
    userIds: userIds.length ? userIds : undefined,
    productIds: productIds.length ? productIds : undefined,
  };
}

// Dùng để chặn truy cập trực tiếp (theo ID) vào 1 sản phẩm ngoài phạm vi được giao — scope null/không set
// productIds = không giới hạn (role không bị scope, hoặc Admin/ProductManager chưa được gán sản phẩm nào).
export function isProductInScope(scope: AdminScope | null, productId: string): boolean {
  if (!scope?.productIds) {
    return true;
  }

  return scope.productIds.includes(String(productId));
}

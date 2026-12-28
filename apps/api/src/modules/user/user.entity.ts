import { Prop, raw, SchemaFactory } from '@nestjs/mongoose';
import { assertSameType, DatabaseEntity, DatabaseEntityAbstract } from 'core';
import type { CallbackWithoutResultAndOptionalError, HydratedDocument } from 'mongoose';
import type { User } from 'shared';
import { AuthProvider, CODE_LENGTH, Gender, getObjectValues, ID_LENGTH, PASSWORD_MIN_LENGTH, Status, TelegramConfig } from 'shared';

import type { CustomRoleDocument } from '../custom-role/custom-role.entity';
import type { DepartmentDocument } from '../departments/department.entity';
import type { PermissionDocument } from '../permission/permission.entity';
import type { PriceGroupDocument } from '../pricing/price-group.entity';
import type { RoleDocument } from '../role/role.entity';
import type { ImageDocument } from '../upload/image.entity';

@DatabaseEntity({ collection: 'users' })
export class UserEntity extends DatabaseEntityAbstract {
  @Prop({
    ref: 'ImageEntity',
  })
  avatarId?: string;

  @Prop({
    required: true,
  })
  fullName: string;

  @Prop({
    required: true,
    length: CODE_LENGTH,
  })
  userCode: string;

  @Prop({
    required: true,
    trim: true,
    unique: true,
    lowercase: true,
  })
  email: string;

  @Prop({
    // match: /^(0)?\d{9}$/,
    default: '',
  })
  phone?: string;

  @Prop({
    required: true,
    default: 0,
  })
  balance: number;

  // !important
  @Prop()
  debtLimit?: number;

  @Prop({
    required: true,
    default: 0,
  })
  totalTopup: number;

  @Prop({
    required: true,
    default: 0,
  })
  totalSpent: number;

  @Prop({
    required: true,
    trim: true,
    minlength: PASSWORD_MIN_LENGTH,
    select: false,
  })
  password: string;

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(Gender),
    default: Gender.Male,
  })
  gender: Gender;

  @Prop()
  birthday?: Date;

  @Prop()
  address?: string;

  @Prop({
    required: true,
    type: [
      {
        type: String,
        length: ID_LENGTH,
        ref: 'PermissionEntity',
      },
    ],
    default: [],
  })
  otherPermissionIds: string[];

  @Prop({
    required: true,
    type: String,
    enum: getObjectValues(Status),
    default: 1,
  })
  status: Status;

  @Prop({ required: true, type: String, length: ID_LENGTH, ref: 'RoleEntity' })
  roleId: string;

  @Prop({ type: String, length: ID_LENGTH, ref: 'CustomRoleEntity' })
  customRoleId?: string;

  @Prop()
  preset?: string;

  @Prop()
  twoFactorSecret?: string;

  @Prop()
  twoFactorEnabled?: boolean;

  @Prop({
    _id: false,
    type: raw({
      telegramChannelId: String,
      telegramBotToken: String,
      isNotificationEnabled: Boolean,
    }),
  })
  telegramConfig?: TelegramConfig;

  @Prop({
    ref: 'DepartmentEntity',
  })
  departmentId?: string;

  @Prop()
  teleBotToken?: string;

  @Prop()
  teleChannelId?: string;

  // For provider only
  @Prop({
    ref: 'ProviderEntity',
  })
  providerId?: string;

  @Prop({})
  refCode?: string;

  @Prop({
    type: String,
    ref: 'UserEntity',
  })
  referrerId?: string;

  @Prop()
  sellerRemark?: string;

  @Prop({ type: String, enum: getObjectValues(AuthProvider) })
  authProvider?: AuthProvider;

  @Prop({ index: { unique: true, sparse: true } })
  googleId?: string;

  // Ảnh đại diện Google (claim `picture`), cập nhật mỗi lần login Google. Header ưu tiên ảnh tự upload (avatarId).
  @Prop()
  googleAvatarUrl?: string;

  // false = đăng ký email chưa nhập mã xác thực (chặn login). undefined = tài khoản cũ / admin tạo.
  @Prop()
  emailVerified?: boolean;

  // Số đơn còn được giảm giá chào mừng (WELCOME_DISCOUNT_AMOUNT$/đơn), trừ dần khi thanh toán.
  @Prop({ default: 0 })
  welcomeDiscountRemaining?: number;

  // Admin bật ưu đãi chào mừng cho từng user (mặc định tắt). Chỉ khi bật mới trừ lượt welcomeDiscountRemaining.
  @Prop({ type: Boolean, default: false })
  welcomeDiscountEnabled?: boolean;

  @Prop()
  shopName?: string;

  // For some dev users only to bypass rate limit for tools, this is bypass for session rate limit not for user rate limit
  // Only set in db manually
  @Prop({
    type: Number,
  })
  rateLimitBypass?: 2000;

  @Prop()
  forcePassChange?: boolean;

  @Prop({
    type: [String],
    ref: 'PriceGroupEntity',
    default: [],
  })
  priceGroupIds?: string[];

  // Phạm vi quản trị cho Admin con: chỉ thấy đơn/seller thuộc managedUserIds VÀ đơn chứa product thuộc managedProductIds.
  // Không set cả 2 -> Admin toàn quyền như cũ. Chỉ SuperAdmin được gán.
  @Prop({
    type: [String],
    ref: 'UserEntity',
  })
  managedUserIds?: string[];

  @Prop({
    type: [String],
    ref: 'ProductEntity',
  })
  managedProductIds?: string[];

  // Giới hạn catalog cho Seller: chỉ thấy/đặt đơn được các product trong danh sách.
  // Rỗng -> thấy toàn bộ catalog. Admin/SuperAdmin gán. Chỉ áp dụng với role Seller.
  @Prop({
    type: [String],
    ref: 'ProductEntity',
  })
  visibleProductIds?: string[];

  // Quyền dùng Partner API cho Seller/SellerManager (trang API Keys + tài liệu /developers + gọi API bằng key).
  // Admin/SuperAdmin bật ở form sửa user. Role khác không cần cờ này.
  @Prop({ type: Boolean, default: false })
  apiAccess?: boolean;
}

assertSameType<User, UserEntity>();
assertSameType<UserEntity, User>();

export const UserSchema = SchemaFactory.createForClass(UserEntity);
UserSchema.virtual('role', {
  ref: 'RoleEntity',
  localField: 'roleId',
  foreignField: '_id',
  justOne: true,
});

UserSchema.virtual('customRole', {
  ref: 'CustomRoleEntity',
  localField: 'customRoleId',
  foreignField: '_id',
  justOne: true,
});

UserSchema.virtual('otherPermissions', {
  ref: 'RoleEntity',
  localField: 'otherPermissionIds',
  foreignField: '_id',
});

UserSchema.virtual('department', {
  ref: 'DepartmentEntity',
  localField: 'departmentId',
  foreignField: '_id',
  justOne: true,
});

UserSchema.virtual('provider', {
  ref: 'ProviderEntity',
  localField: 'providerId',
  foreignField: '_id',
  justOne: true,
});

UserSchema.virtual('avatar', {
  ref: 'ImageEntity',
  localField: 'avatarId',
  foreignField: '_id',
  justOne: true,
});

UserSchema.virtual('referrer', {
  ref: 'UserEntity',
  localField: 'referrerId',
  foreignField: '_id',
  justOne: true,
});

UserSchema.virtual('priceGroups', {
  ref: 'PriceGroupEntity',
  localField: 'priceGroupIds',
  foreignField: '_id',
});

export type UserDocument = HydratedDocument<UserEntity> & {
  role?: RoleDocument;

  customRole?: CustomRoleDocument;

  otherPermissions?: PermissionDocument[];

  department?: DepartmentDocument;

  avatar?: ImageDocument;

  priceGroups?: PriceGroupDocument[];
};

UserSchema.pre('save', function (next: CallbackWithoutResultAndOptionalError) {
  // eslint-disable-next-line no-invalid-this
  this.email = this.email.toLowerCase();
  next();
});

import { createZodDto } from '@anatine/zod-nestjs';
import { extendApi } from '@anatine/zod-openapi';
import { z } from 'zod';

import { BaseEntityZod, PageQueryZod, PageResZod, ResZod } from '@shared/types';
import {
  ADDRESS_MAX_LENGTH,
  ADDRESS_MIN_LENGTH,
  AuthProvider,
  CodeZod,
  EMAIL_MAX_LENGTH,
  EMAIL_MIN_LENGTH,
  IDZod,
  NameZod,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PHONE_MAX_LENGTH,
  // PHONE_MIN_LENGTH,
} from '@shared/constants';
import { Gender, Status } from '@shared/enums';
import { getObjectValues } from '..';

const TelegramConfigZod = z.object({
  telegramChannelId: z.string(),
  telegramBotToken: z.string(),
  isNotificationEnabled: z.boolean(),
});
export type TelegramConfig = z.infer<typeof TelegramConfigZod>;

//
export const UserZod = BaseEntityZod.extend({
  fullName: NameZod,
  userCode: CodeZod,
  email: z.string().email().toLowerCase().min(EMAIL_MIN_LENGTH).max(EMAIL_MAX_LENGTH).trim(),
  phone: z.string().min(0).max(PHONE_MAX_LENGTH).optional(),
  balance: z.number().default(0),
  debtLimit: z.coerce.number().min(-5000).max(0).optional(),
  totalTopup: z.number().default(0),
  totalSpent: z.number().default(0),
  password: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
  gender: z.enum(getObjectValues(Gender)).default(Gender.Male),
  birthday: z.date().optional(),
  address: z.string().min(ADDRESS_MIN_LENGTH).max(ADDRESS_MAX_LENGTH).optional(),
  otherPermissionIds: z.array(IDZod).default([]),
  status: z.enum(getObjectValues(Status)).default(Status.Active),
  roleId: IDZod,
  customRoleId: z.string().optional(),
  secret: z.string().optional(),
  twoFactorEnabled: z.boolean().optional(),
  telegramConfig: TelegramConfigZod.optional(),
  departmentId: IDZod.optional(),
  teleBotToken: z.string().optional(),
  teleChannelId: z.string().optional(),
  avatarId: z.string().optional(),

  // For provider only
  providerId: IDZod.optional(),
  refCode: z.string().optional(),
  referrerId: z.string().optional(),
  forcePassChange: z.coerce.boolean().optional(),

  // Seller info (phục vụ module tính hoa hồng sau này)
  sellerRemark: z.string().optional(),
  shopName: z.string().optional(),

  // Tự đăng ký (email/Google)
  authProvider: z.enum(getObjectValues(AuthProvider)).optional(),
  googleId: z.string().optional(),
  googleAvatarUrl: z.string().optional(),
  emailVerified: z.boolean().optional(),
  welcomeDiscountRemaining: z.number().optional(),
  // Bật ưu đãi chào mừng cho user này (mặc định tắt). Tắt → thanh toán theo giá thường, không trừ lượt.
  welcomeDiscountEnabled: z.boolean().optional(),

  // Pricing
  priceGroupIds: z.array(IDZod).optional(),

  // Phạm vi quản trị cho Admin con: chỉ thấy đơn của seller thuộc managedUserIds VÀ chứa product thuộc managedProductIds.
  // Rỗng/không set cả 2 -> Admin thấy tất cả (như cũ). Chỉ SuperAdmin được gán.
  managedUserIds: z.array(IDZod).optional(),
  managedProductIds: z.array(IDZod).optional(),

  // Giới hạn catalog cho Seller: chỉ thấy (và chỉ đặt đơn được) các product trong danh sách.
  // Rỗng/không set -> thấy toàn bộ catalog như cũ. Admin/SuperAdmin gán. Chỉ áp dụng với role Seller.
  visibleProductIds: z.array(IDZod).optional(),

  // Quyền dùng Partner API cho Seller/SellerManager (canUseApi). Admin/SuperAdmin bật.
  apiAccess: z.boolean().optional(),
});
export type User = z.infer<typeof UserZod>;

//
export const GetUsersZod = PageQueryZod.extend({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  providerId: IDZod.optional(),
});
export class GetUsersDto extends createZodDto(extendApi(GetUsersZod)) {}
export const GetUsersResZod = PageResZod.extend({
  data: UserZod.array(),
});
export class GetUsersResDto extends createZodDto(extendApi(GetUsersResZod)) {}

//
export const UpdateUserZod = z.object({
  fullName: UserZod.shape.fullName.optional(),
  email: UserZod.shape.email.optional(),
  phone: UserZod.shape.phone.optional(),
  roleId: UserZod.shape.roleId.optional(),
  customRoleId: UserZod.shape.customRoleId.optional(),
  otherPermissionIds: UserZod.shape.otherPermissionIds,
  gender: UserZod.shape.gender.optional(),
  address: UserZod.shape.address.optional(),
  departmentId: UserZod.shape.departmentId.optional(),
  status: UserZod.shape.status.optional(),
  teleBotToken: UserZod.shape.teleBotToken.optional(),
  teleChannelId: UserZod.shape.teleChannelId.optional(),
  providerId: UserZod.shape.providerId.optional(),
  avatarId: UserZod.shape.avatarId.optional(),
  priceGroupIds: UserZod.shape.priceGroupIds,
  referrerId: UserZod.shape.referrerId,
  sellerRemark: UserZod.shape.sellerRemark,
  shopName: UserZod.shape.shopName,
  managedUserIds: UserZod.shape.managedUserIds,
  managedProductIds: UserZod.shape.managedProductIds,
  visibleProductIds: UserZod.shape.visibleProductIds,
  apiAccess: UserZod.shape.apiAccess,
  welcomeDiscountEnabled: UserZod.shape.welcomeDiscountEnabled,
  welcomeDiscountRemaining: z.number().int().min(0).max(1000).optional(),
});
export class UpdateUserDto extends createZodDto(extendApi(UpdateUserZod)) {}
export const UpdateUserResZod = ResZod.extend({
  data: UserZod,
});
export class UpdateUserResDto extends createZodDto(extendApi(UserZod)) {}

//
export const SetDebtLimitZpd = z.object({
  userId: IDZod,
  debtLimit: z.coerce.number().min(-5000).max(0),
});
export class SetDebtLimitDto extends createZodDto(extendApi(SetDebtLimitZpd)) {}

//
export const CreateUserZod = z.object({
  fullName: UserZod.shape.fullName,
  email: UserZod.shape.email,
  phone: UserZod.shape.phone.optional(),
  roleId: UserZod.shape.roleId,
  customRoleId: UserZod.shape.customRoleId.optional(),
  otherPermissionIds: UserZod.shape.otherPermissionIds,
  gender: UserZod.shape.gender.optional(),
  address: UserZod.shape.address.optional(),
  departmentId: UserZod.shape.departmentId.optional(),
  providerId: UserZod.shape.providerId.optional(),
  referrerId: UserZod.shape.referrerId,
  sellerRemark: UserZod.shape.sellerRemark,
  shopName: UserZod.shape.shopName,
  managedUserIds: UserZod.shape.managedUserIds,
  managedProductIds: UserZod.shape.managedProductIds,
  visibleProductIds: UserZod.shape.visibleProductIds,
  password: UserZod.shape.password,
});
export type CreateUser = z.infer<typeof CreateUserZod>;
export class CreateUserDto extends createZodDto(extendApi(CreateUserZod)) {}

export const RegisterZod = z
  .object({
    email: UserZod.shape.email,
    fullName: UserZod.shape.fullName,
    password: UserZod.shape.password,
    passwordConfirm: UserZod.shape.password,
    refCode: z.string().trim().optional(),
    turnstileToken: z.string().optional(),
  })
  .refine((v) => v.password === v.passwordConfirm, { message: 'Passwords do not match', path: ['passwordConfirm'] });
export type Register = z.infer<typeof RegisterZod>;
export class RegisterDto extends createZodDto(extendApi(RegisterZod)) {}
export const RegisterResZod = ResZod.extend({
  data: z.object({ email: z.string(), needVerify: z.boolean() }),
});
export class RegisterResDto extends createZodDto(extendApi(RegisterResZod)) {}

export const VerifyEmailZod = z.object({
  email: UserZod.shape.email,
  code: z.string().trim().regex(/^\d{6}$/, 'Code must be 6 digits'),
});
export class VerifyEmailDto extends createZodDto(extendApi(VerifyEmailZod)) {}

export const ResendVerifyCodeZod = z.object({
  email: UserZod.shape.email,
  turnstileToken: z.string().optional(),
});
export class ResendVerifyCodeDto extends createZodDto(extendApi(ResendVerifyCodeZod)) {}

export const GoogleLoginZod = z.object({
  credential: z.string().min(10),
  refCode: z.string().trim().optional(),
});
export class GoogleLoginDto extends createZodDto(extendApi(GoogleLoginZod)) {}

export const CreateUserResZod = ResZod.extend({
  data: UserZod,
});
export class CreateUserResDto extends createZodDto(extendApi(CreateUserResZod)) {}

//
export const GetMeResZod = ResZod.extend({
  data: UserZod,
});
export class GetMeResDto extends createZodDto(extendApi(GetMeResZod)) {}

//
export const LoginZod = z.object({
  email: UserZod.shape.email,
  password: UserZod.shape.password,
  recaptchaToken: z.string(),
});
export class LoginDto extends createZodDto(extendApi(LoginZod)) {}
export const LoginResZod = z.object({
  userId: IDZod,
  accessToken: z.string(),
  user: UserZod,
  // refreshToken: z.string(),
});
export class LoginResDto extends createZodDto(extendApi(LoginResZod)) {}

// SuperAdmin mạo danh user khác: cấp access token của user đích, response cùng shape login
export const ImpersonateZod = z.object({
  userId: IDZod,
});
export class ImpersonateDto extends createZodDto(extendApi(ImpersonateZod)) {}

// export const TokenPayloadZod = z.object({
//   expiresIn: z.number(),
//   accessToken: z.string(),
// });

export const TeleMessageZod = z.object({
  userId: z.string(),
  message: z.string(),
});
export class TeleMessageDto extends createZodDto(extendApi(TeleMessageZod)) {}

export const ResetPasswordZod = z.object({
  password: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
});
export class ResetPasswordDto extends createZodDto(extendApi(ResetPasswordZod)) {}

export const ActivitiesZod = PageQueryZod.extend({
  email: z.string().optional(),
  action: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});
export class ActivitiesDto extends createZodDto(extendApi(ActivitiesZod)) {}

export const ChangePasswordZod = z
  .object({
    // Mật khẩu cũ chỉ cần có (tài khoản cũ có thể đặt trước khi tăng PASSWORD_MIN_LENGTH)
    oldPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH),
    newPassword: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
    newConfirmPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  })
  .superRefine((data, ctx) => {
    if (data.newPassword !== data.newConfirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Confirm password not match',
        path: ['newConfirmPassword'],
      });
    }

    for (const [key, value] of Object.entries(data)) {
      if (!value) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'All fields are required',
          path: [key],
        });
      }
    }
  });
export class ChangePasswordDto extends createZodDto(extendApi(ChangePasswordZod)) {}

//
export const GetReferrerUsersZod = PageQueryZod.extend({
  refUserId: IDZod.optional(),
  refUserEmail: z.string().email().optional(),
});
export class GetReferrerUsersDto extends createZodDto(extendApi(GetReferrerUsersZod)) {}

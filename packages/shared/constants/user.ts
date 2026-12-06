export const UserLogType = {
  Create: 'Create',
  Update: 'Update',
  ResetPassword: 'Reset Password',
  ChangePassword: 'Change Password',
  Delete: 'Delete',
} as const;
export type UserLogType = (typeof UserLogType)[keyof typeof UserLogType];

export const AuthProvider = {
  Password: 'password',
  Google: 'google',
} as const;
export type AuthProvider = (typeof AuthProvider)[keyof typeof AuthProvider];

// Ưu đãi chào mừng tài khoản tự đăng ký: giảm WELCOME_DISCOUNT_AMOUNT$/đơn cho WELCOME_DISCOUNT_ORDERS đơn đầu.
export const WELCOME_DISCOUNT_ORDERS = 20;
export const WELCOME_DISCOUNT_AMOUNT = 1;
export const EMAIL_VERIFY_CODE_LENGTH = 6;

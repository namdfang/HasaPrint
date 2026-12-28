/* eslint-disable prettier/prettier */
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import axios from 'axios';
import { randomBytes } from 'node:crypto';
import { convertEndDate, convertStartDate, generateHash, UserNotFoundException, validateHash } from 'core';
import type { FilterQuery } from 'mongoose';
import type {
  ActivitiesDto,
  ChangePasswordDto,
  CreateStoreDto,
  CreateUserDto,
  GetReferrerUsersDto,
  GetUsersDto,
  GetUsersResDto,
  PageQueryDto,
  RegisterDto,
  ResetPasswordDto,
  SetDebtLimitDto,
  UpdateUserDto,
  UserLog,
} from 'shared';
import {
  AuthProvider,
  ChangePasswordZod,
  CODE_LENGTH,
  NotificationType,
  RoleType,
  Status,
  StoreType,
  UserLogType,
  WELCOME_DISCOUNT_ORDERS,
} from 'shared';
import { Logger } from 'winston';
import * as XLSX from 'xlsx';

import { ApiConfigService } from '@/shared/services';
import { applyDateFilters, genCode, getAdminScope, isAdminRole, parseUrls, escapeRegExp } from '@/utils';

import { CustomRoleRepository } from '../custom-role/custom-role.repository';
import { DepartmentRepository } from '../departments/department.repository';
import { ElksService } from '../elks/elks.service';
import { NotificationService } from '../notifications/notification.service';
import { ProviderRepository } from '../provider/provider.repository';
import { RedisCacheService } from '../redis-cache/redis-cache.service';
import { RoleRepository } from '../role/role.repository';
import { StoreService } from '../store/store.service';
import type { UserDocument, UserEntity } from './user.entity';
import { UserRepository } from './user.repository';
import { UserLogRepository } from './user-log.repository';

@Injectable()
export class UserService {
  constructor(
    private userRepository: UserRepository,
    private roleRepository: RoleRepository,
    private customRoleRepository: CustomRoleRepository,
    private providerRepository: ProviderRepository,
    private readonly storeService: StoreService,
    private readonly configService: ApiConfigService,
    private readonly redisCacheService: RedisCacheService,
    private readonly notificationService: NotificationService,
    private readonly elkService: ElksService,
    private readonly departmentRepository: DepartmentRepository,
    private readonly userLogRepository: UserLogRepository,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  async getUserById(id: string): Promise<UserDocument> {
    const cachedKey = `user:${id}`;
    const cachedUser = await this.redisCacheService.getHashAll<UserDocument>(cachedKey);

    if (cachedUser) {
      return cachedUser;
    }

    const users = await this.userRepository.raw<UserDocument | undefined>([
      {
        $match: {
          _id: id,
        },
      },
      {
        $lookup: {
          from: 'roles',
          localField: 'roleId',
          foreignField: '_id',
          as: 'role',
        },
      },
      {
        $unwind: {
          path: '$role',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: 'customRoles',
          localField: 'customRoleId',
          foreignField: '_id',
          as: 'customRole',
        },
      },
      {
        $unwind: {
          path: '$customRole',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          _id: 1,
          status: 1,
          email: 1,
          name: 1,
          userCode: 1,
          fullName: 1,
          referrerId: 1,
          providerId: 1,
          departmentId: 1,
          forcePassChange: 1,
          refCode: 1,
          managedUserIds: 1,
          managedProductIds: 1,
          visibleProductIds: 1,
          apiAccess: 1,

          role: {
            name: 1,
          },
          customRole: {
            permissionIds: 1,
          },

          //
          rateLimitBypass: 1,
        },
      },
    ]);

    const user = users[0];
    // console.log('🚀 ~ UserService ~ getUserById ~ user:', user);

    if (user) {
      await this.updateUserCache(user);
    }

    if (!user) {
      throw new UserNotFoundException();
    }

    return user;
  }

  async getMe(id: string, user: UserDocument): Promise<UserDocument> {
    const cacheKey = `user:info:${id}`;
    const cachedUser = await this.redisCacheService.getHashAll<UserDocument>(cacheKey);

    if (cachedUser) {
      return cachedUser;
    }

    const users = await this.userRepository.raw<UserDocument | undefined>([
      {
        $match: {
          _id: id,
        },
      },
      {
        $lookup: {
          from: 'images',
          localField: 'avatarId',
          foreignField: '_id',
          as: 'avatar',
        },
      },
      {
        $unwind: {
          path: '$avatar',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'referrerId',
          foreignField: '_id',
          as: 'referrer',
        },
      },
      {
        $unwind: {
          path: '$referrer',
          preserveNullAndEmptyArrays: true,
        },
      },

      {
        $project: {
          _id: 1,
          email: 1,
          name: 1,
          userCode: 1,
          fullName: 1,
          phone: 1,
          balance: 1,
          debtLimit: 1,
          totalSpent: 1,
          gender: 1,
          birthday: 1,
          address: 1,
          status: 1,
          departmentId: 1,
          teleBotToken: 1,
          teleChannelId: 1,
          providerId: 1,
          forcePassChange: 1,
          refCode: 1,
          googleAvatarUrl: 1,
          apiAccess: 1,

          avatar: {
            url: 1,
            previewUrl: 1,
            thumbUrl: 1,
          },
          referrer: {
            email: 1,
          },
        },
      },
    ]);

    const userInfo = users[0];

    if (!userInfo) {
      throw new UserNotFoundException();
    }

    if (userInfo.avatar) {
      parseUrls(userInfo.avatar);
    }

    userInfo.role = user.role;
    userInfo.customRole = user.customRole;

    const fieldsToCache = Object.entries(userInfo).map(([key, value]) => ({ field: key, value }));

    console.log('\u001B[36m 🚀 INFO: 🔥 getMe 🔥 fieldsToCache 👇\n \u001B[0m', fieldsToCache);

    await this.redisCacheService.setHashFields(
      cacheKey,
      fieldsToCache,
      this.configService.authConfig.jwtExpirationTime,
    );

    return userInfo;
  }

  async updateUserCache(user: UserDocument): Promise<void> {
    const cachedKey = `user:${user._id}`;

    const fieldsToCache = Object.entries(user).map(([key, value]) => ({ field: key, value }));
    await this.redisCacheService.setHashFields(
      cachedKey,
      fieldsToCache,
      this.configService.authConfig.jwtExpirationTime,
    );
  }

  findByUserCode(userCode: string): Promise<UserDocument | null> {
    return this.userRepository.findOne({ userCode });
  }

  async findOne(findData: FilterQuery<UserEntity>): Promise<UserDocument | null> {
    return await this.userRepository.findOne(findData, { populate: { path: 'role', select: 'name' } });
  }

  async findByIdOrUsernameOrEmail(
    options: Partial<{ _id: string; username: string; email: string }>,
  ): Promise<UserDocument | null> {
    return await this.userRepository.findOne(options, {
      populate: [
        { path: 'role', select: 'name' },
        { path: 'department', select: ['name'] },
        { path: 'provider', select: ['name', 'code'] },
        { path: 'customRole', select: ['permissionIds'] },
      ],
      select: ['+password'],
    });
  }

  async createUser(createUserDto: CreateUserDto, user: UserDocument): Promise<UserDocument> {
    const existingUser = await this.userRepository.findOne({
      email: createUserDto.email,
    });

    if (existingUser) {
      throw new BadRequestException('User already exists');
    }

    const password = createUserDto.password; // generateRandomPassword(16);
    const passwordHash = generateHash(password);

    const role = await this.roleRepository.findOneById(`${createUserDto.roleId}`, { select: ['name'] });

    if (!role) {
      throw new BadRequestException('Invalid role');
    }

    if (createUserDto.providerId && role.name !== RoleType.Provider) {
      throw new BadRequestException('Invalid role with provider');
    }

    if (role.name === RoleType.Provider) {
      if (!createUserDto.providerId) {
        throw new BadRequestException('Provider ID is required');
      }

      const provider = await this.providerRepository.findOneById(createUserDto.providerId);

      if (!provider) {
        throw new BadRequestException('Invalid provider');
      }
    }

    const newUserData = {
      ...createUserDto,
      password: passwordHash,
      roleId: createUserDto.roleId,
      userCode: genCode(CODE_LENGTH),
    };

    if (role.name === RoleType.Referrer) {
      let refCode = genCode(8);
      let existRefCode = await this.userRepository.exists({ refCode });

      while (existRefCode) {
        refCode = genCode(8);
        // eslint-disable-next-line no-await-in-loop
        existRefCode = await this.userRepository.exists({ refCode });
      }

      // @ts-expect-error refCode
      newUserData.refCode = refCode;
    }

    const newUser = await this.userRepository.create(newUserData);

    // Only sellers need default store for creating orders
    if (role.name === RoleType.Seller || role.name === RoleType.SellerManager) {
      const newStore: CreateStoreDto = {
        name: `${createUserDto.fullName} Default`,
        description: 'Default',
        type: StoreType.Manual,
        status: Status.Active,
      };

      await this.storeService.createStore(newStore, newUser);
    }

    await this.userLogRepository.create({
      actorId: user._id,
      userId: newUser._id,
      type: UserLogType.Create,
    });

    return newUser;
  }

  /**
   * Đăng ký email + mật khẩu: tạo Seller (không phòng ban), emailVerified=false (phải nhập mã mới login được).
   * Email đã đăng ký nhưng chưa xác thực -> cập nhật lại tên/mật khẩu để người dùng làm lại.
   */
  async register(registerDto: RegisterDto): Promise<UserDocument> {
    const email = registerDto.email.toLowerCase().trim();
    const existingUser = await this.userRepository.findOne({ email });

    if (existingUser && existingUser.emailVerified !== false) {
      throw new BadRequestException('Email already registered');
    }

    const referrerId = await this.resolveReferrerId(registerDto.refCode);
    const passwordHash = generateHash(registerDto.password);

    if (existingUser) {
      await this.userRepository.updateOne(
        { _id: existingUser._id },
        { $set: { fullName: registerDto.fullName, password: passwordHash, ...(referrerId && { referrerId }) } },
      );

      return existingUser;
    }

    return this.createSelfSignupUser({
      email,
      fullName: registerDto.fullName,
      password: passwordHash,
      referrerId,
      authProvider: AuthProvider.Password,
      emailVerified: false,
    });
  }

  /** Đăng nhập Google lần đầu với email chưa có tài khoản -> tạo Seller đã xác thực email. */
  async registerWithGoogle(data: {
    email: string;
    fullName: string;
    googleId: string;
    googleAvatarUrl?: string;
    refCode?: string;
  }): Promise<UserDocument> {
    const referrerId = await this.resolveReferrerId(data.refCode);

    return this.createSelfSignupUser({
      email: data.email.toLowerCase().trim(),
      fullName: data.fullName,
      password: generateHash(randomBytes(24).toString('hex')),
      referrerId,
      googleId: data.googleId,
      googleAvatarUrl: data.googleAvatarUrl,
      authProvider: AuthProvider.Google,
      emailVerified: true,
    });
  }

  async markEmailVerified(userId: string): Promise<void> {
    await this.userRepository.updateOne({ _id: userId }, { $set: { emailVerified: true } });
    await this.deleteUserInfoCache(userId);
  }

  /** Gắn Google vào tài khoản có sẵn cùng email (Google đã xác thực email nên coi như verified). */
  async linkGoogleAccount(userId: string, googleId: string, googleAvatarUrl?: string): Promise<void> {
    await this.userRepository.updateOne({ _id: userId }, { $set: { googleId, emailVerified: true, googleAvatarUrl } });
    await this.deleteUserInfoCache(userId);
  }

  private async resolveReferrerId(refCode?: string): Promise<string | undefined> {
    if (!refCode) {
      return undefined;
    }

    const referrer = await this.userRepository.findOne({ refCode });

    if (!referrer) {
      throw new BadRequestException('Invalid referral code');
    }

    return referrer._id;
  }

  private async createSelfSignupUser(
    data: Pick<UserEntity, 'email' | 'fullName' | 'password' | 'referrerId' | 'googleId' | 'googleAvatarUrl' | 'authProvider' | 'emailVerified'>,
  ): Promise<UserDocument> {
    const role = await this.roleRepository.findOne({ name: RoleType.Seller });

    if (!role) {
      throw new BadRequestException('Seller role not found');
    }

    const newUser = await this.userRepository.create({
      ...data,
      roleId: role._id,
      userCode: genCode(CODE_LENGTH),
      status: Status.Active,
      welcomeDiscountRemaining: WELCOME_DISCOUNT_ORDERS,
    });

    await this.storeService.createStore(
      { name: `${data.fullName} Default`, description: 'Default', type: StoreType.Manual, status: Status.Active },
      newUser,
    );

    await this.userLogRepository.create({ actorId: newUser._id, userId: newUser._id, type: UserLogType.Create });

    return newUser;
  }

  async resetPassword(userId: string, resetPasswordDto: ResetPasswordDto, user: UserDocument): Promise<string> {
    try {
      const password = resetPasswordDto.password.toString();

      if (!password) {
        throw new BadRequestException('Password is required');
      }

      const passwordHash = generateHash(password);
      await this.userLogRepository.create({
        actorId: user._id,
        userId,
        type: UserLogType.ResetPassword,
      });

      await this.userRepository.findOneAndUpdate({ _id: userId }, { password: passwordHash });

      return 'success';
    } catch {
      throw new BadRequestException('Failed to reset password');
    }
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async updateUser(updateUserDto: UpdateUserDto, user: UserDocument): Promise<UserEntity> {
    const {
      fullName,
      phone,
      email,
      gender,
      address,
      teleBotToken,
      teleChannelId,
      roleId,
      customRoleId,
      providerId,
      avatarId,
    } = updateUserDto;
    let updateData: Record<string, string | undefined> = {
      fullName,
      phone,
      email,
      gender,
      address,
      customRoleId,
      roleId,
      providerId,
      avatarId,
    };

    if (user.role && [RoleType.Admin, RoleType.SuperAdmin, RoleType.SellerManager].includes(user.role.name)) {
      updateData = {
        ...updateData,
        teleBotToken,
        teleChannelId,
      };
    }

    if (roleId) {
      const role = await this.roleRepository.findOneById(roleId);

      if (!role) {
        throw new BadRequestException('Invalid role');
      }

      if (providerId && role.name !== RoleType.Provider) {
        throw new BadRequestException('Invalid role with provider');
      }

      if (role.name === RoleType.Provider) {
        if (!providerId) {
          throw new BadRequestException('Provider ID is required');
        }

        const provider = await this.providerRepository.findOneById(providerId);

        if (!provider) {
          throw new BadRequestException('Invalid provider');
        }
      }
    } else {
      delete updateData.providerId;
    }

    if (customRoleId) {
      const customRole = await this.customRoleRepository.findOneById(customRoleId);

      if (!customRole) {
        throw new BadRequestException('Invalid customRole');
      }
    }

    const userLogs: UserLog[] = [];

    for (const [key, value] of Object.entries(user)) {
      if (key in updateData && updateData[key] && updateData[key] !== value) {
        userLogs.push({
          actorId: user._id,
          userId: user._id,
          field: key,
          before: value,
          after: updateData[key],
          type: UserLogType.Update,
        });
      }
    }

    await this.userLogRepository.createMany(userLogs);

    const updatedUser = await this.userRepository.findOneAndUpdate({ _id: user._id }, updateData);

    if (!updatedUser) {
      throw new UserNotFoundException();
    }

    await this.deleteUserInfoCache(user._id);

    return updatedUser;
  }

  async updateUserByAdmin(updateUserDto: UpdateUserDto, user: UserDocument): Promise<boolean> {
    const {
      fullName,
      phone,
      email,
      gender,
      address,
      departmentId,
      providerId,
      status,
      roleId,
      customRoleId,
      referrerId,
      sellerRemark,
      shopName,
    } = updateUserDto;
    // console.log('status', status);
    const update: Record<string, string | undefined> = {
      fullName,
      phone,
      gender,
      address,
      departmentId,
      status,
      roleId,
      customRoleId,
      providerId,
      referrerId,
      sellerRemark,
      shopName,
    };

    const userUpdate = await this.userRepository.findOne({ email });

    if (!userUpdate) {
      throw new UserNotFoundException();
    }

    // Chỉ SuperAdmin được gán/đổi phạm vi quản trị (managedUserIds/managedProductIds) cho Admin con.
    // Xóa cache user:{id} để scope mới có hiệu lực ngay (guard đọc user từ cache).
    if (
      user.role?.name === RoleType.SuperAdmin &&
      (updateUserDto.managedUserIds !== undefined || updateUserDto.managedProductIds !== undefined)
    ) {
      (update as Record<string, unknown>).managedUserIds = updateUserDto.managedUserIds;
      (update as Record<string, unknown>).managedProductIds = updateUserDto.managedProductIds;
      await this.redisCacheService.deleteKey(`user:${userUpdate._id}`);
    }

    // Admin/SuperAdmin gán giới hạn catalog cho Seller (visibleProductIds). Xóa cache để hiệu lực ngay.
    if (isAdminRole(user) && updateUserDto.visibleProductIds !== undefined) {
      (update as Record<string, unknown>).visibleProductIds = updateUserDto.visibleProductIds;
      await this.redisCacheService.deleteKey(`user:${userUpdate._id}`);
    }

    // Admin/SuperAdmin bật/tắt quyền dùng Partner API cho seller. Xóa cache để key bị chặn/mở ngay.
    if (isAdminRole(user) && updateUserDto.apiAccess !== undefined) {
      (update as Record<string, unknown>).apiAccess = updateUserDto.apiAccess;
      await this.redisCacheService.deleteKey(`user:${userUpdate._id}`);
    }

    // Admin/SuperAdmin bật/tắt ưu đãi chào mừng và chỉnh số đơn còn được giảm.
    if (isAdminRole(user) && updateUserDto.welcomeDiscountEnabled !== undefined) {
      (update as Record<string, unknown>).welcomeDiscountEnabled = updateUserDto.welcomeDiscountEnabled;
    }

    if (isAdminRole(user) && updateUserDto.welcomeDiscountRemaining !== undefined) {
      (update as Record<string, unknown>).welcomeDiscountRemaining = updateUserDto.welcomeDiscountRemaining;
    }

    if (status === Status.Inactive) {
      const cachedKey = `user:${userUpdate._id}`;

      await this.redisCacheService.deleteKey(cachedKey);
    }

    await this.deleteUserInfoCache(userUpdate._id);

    const userLogs: UserLog[] = [];

    for (const [key, value] of Object.entries(userUpdate)) {
      if (key in update && update[key] && update[key] !== value) {
        userLogs.push({
          actorId: user._id,
          userId: userUpdate._id,
          field: key,
          before: value,
          after: update[key],
          type: UserLogType.Update,
        });
      }
    }

    await this.userLogRepository.createMany(userLogs);

    await this.userRepository.updateOne({ email }, update);

    return true;
  }

  async getUsers(user: UserDocument, getUsersDto: GetUsersDto): Promise<GetUsersResDto> {
    const { limit, page, startDate, endDate, search, providerId, sort, order } = getUsersDto;

    let query = {};

    if (search) {
      query = {
        $or: [
          { email: { $regex: escapeRegExp(search), $options: 'i' } },
          {
            _id: search,
          },
          { fullName: { $regex: escapeRegExp(search), $options: 'i' } },
        ],
      };
    }

    if (!process.env.IS_PROD && user.role?.name === RoleType.SellerManager) {
      query = {
        ...query,
        departmentId: user.departmentId,
      };
    }

    // Admin con: trang Users chỉ hiện các seller trong phạm vi quản lý (+ chính mình).
    const adminScope = getAdminScope(user);

    if (adminScope?.userIds) {
      query = {
        ...query,
        _id: { $in: [...adminScope.userIds, String(user._id)] },
      };
    }

    if (startDate && endDate) {
      query = {
        createdAt: {
          $gte: convertStartDate(startDate),
          $lte: convertEndDate(endDate),
        },
        ...query,
      };
    }

    if (providerId) {
      query = {
        ...query,
        providerId,
      };
    }

    return await this.userRepository.findAllAndCount(
      {
        ...query,
      },
      {
        paging: {
          limit,
          skip: limit * (page - 1),
        },
        populate: [
          {
            path: 'role',
            select: ['name'],
          },
          {
            path: 'customRole',
            select: ['permissionId'],
          },
          {
            path: 'department',
            select: ['name'],
          },
          {
            path: 'provider',
            select: ['name', 'code'],
          },
          {
            path: 'referrer',
            select: ['fullName', 'email', 'userCode'],
          },
        ],
        sort: {
          [sort || 'createdAt']: order === 'asc' ? 1 : -1,
        },
      },
    );
  }

  // async resetPassword(resetPassDto: ResetPassDto): Promise<boolean> {
  //   const user = await this.userRepository.findOne({ email: resetPassDto.email });

  //   if (!user) {
  //     throw new UserNotFoundException();
  //   }

  //   const password = generateRandomPassword(16);
  //   const passwordHash = generateHash(password);

  //   await this.userRepository.findOneAndUpdate({ email: resetPassDto.email }, { password: passwordHash });

  //   return true;
  // }

  // async changePassword(user: UserDocument, changePassDto: ChangePassDto) {
  //   const myUser = await this.userRepository.findOneById(`${user._id}`, {
  //     select: ['+password'],
  //   });

  //   if (!myUser) {
  //     throw new UserNotFoundException();
  //   }

  //   if (changePassDto.newPassword !== changePassDto.confirmPassword) {
  //     throw new BadRequestException('Confirm password is not the same new password');
  //   }

  //   const isPasswordValid = await validateHash(changePassDto.currentPassword, myUser.password);

  //   if (!isPasswordValid) {
  //     throw new BadRequestException('Password is incorrect');
  //   }

  //   const isNewPasswordValid = await validateHash(changePassDto.newPassword, myUser.password);

  //   if (isNewPasswordValid) {
  //     throw new BadRequestException('New password can not be the same old password ');
  //   }

  //   const passwordHash = generateHash(changePassDto.newPassword);

  //   return await this.userRepository.findOneByIdAndUpdate(`${myUser._id}`, { password: passwordHash });
  // }

  // async updateUserPermissions(userId: string, updateUserPermissionsDto: UpdateUserPermissionsDto): Promise<void> {
  //   const { permissionIds } = updateUserPermissionsDto;
  //   const user = await this.userRepository.findOneByIdAndUpdate(userId, { otherPermissions: permissionIds });

  //   if (!user) {
  //     throw new UserNotFoundException();
  //   }
  // }

  // async getSecret(user: UserDocument): Promise<string> {
  //   if (user.twoFactorEnabled) {
  //     throw new BadRequestException('2FA is already enabled');
  //   }

  //   const secret = authenticator.generateSecret();
  //   await this.userRepository.updateOne({ _idd: user._id }, { secret });

  //   return secret;
  // }

  // async verify2faOtp(user: UserDocument, verify2faOtpDto: Verify2faOtpDto) {
  //   const { _id, secret, twoFactorEnabled } = user;
  //   const myUser = await this.userRepository.findOneById(`${_id}`, {
  //     select: ['+password'],
  //   });

  //   if (twoFactorEnabled) {
  //     throw new BadRequestException('2FA is already enabled');
  //   }

  //   const isValid = authenticator.check(verify2faOtpDto.otp, String(secret));

  //   if (!isValid) {
  //     throw new BadRequestException('OTP is incorrect');
  //   }

  //   const isPasswordValid = await validateHash(verify2faOtpDto.password, myUser?.password);

  //   if (!isPasswordValid) {
  //     throw new BadRequestException('Password is invalid');
  //   }

  //   await this.userRepository.updateOne({ _id }, { twoFactorEnabled: true });
  // }

  // async telegramNotifications(user: UserDocument, telegramNotificationDto: TelegramNotificationDto): Promise<boolean> {
  //   const { channelId, botToken, isEnabled } = telegramNotificationDto;

  //   return await this.userRepository.updateOne(
  //     { _id: user._id },
  //     {
  //       telegramConfig: {
  //         telegramChannelId: channelId,
  //         telegramBotToken: botToken,
  //         isNotificationEnabled: isEnabled,
  //       },
  //     },
  //   );
  // }

  async sendNotification(userId: string, message: string) {
    const user = await this.getUserById(userId);

    const manager =
      (
        await this.userRepository.raw<UserDocument>([
          {
            $match: {
              departmentId: user.departmentId,
            },
          },
          {
            $lookup: {
              from: 'roles',
              localField: 'roleId',
              foreignField: '_id',
              as: 'role',
            },
          },
          {
            $unwind: {
              path: '$role',
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $match: {
              'role.name': RoleType.SellerManager,
            },
          },
        ])
      )
        // eslint-disable-next-line unicorn/no-await-expression-member
        .at(0) || null;

    const channels: Array<{ name: string; url: string; data: Record<string, unknown> }> = [
      {
        name: 'admin',
        url: `https://api.telegram.org/bot${this.configService.adminChannel.botToken}/sendMessage`,
        data: {
          chat_id: this.configService.adminChannel.channelId,
          text: message + `- Seller: ${user.email}\n`,
          parse_mode: 'html',
        },
      },
    ];

    if (user.teleBotToken && user.teleChannelId) {
      channels.push({
        name: 'user',
        url: `https://api.telegram.org/bot${user.teleBotToken}/sendMessage`,
        data: {
          chat_id: user.teleChannelId,
          text: message,
          parse_mode: 'html',
        },
      });
    }

    if (manager?.teleBotToken && manager.teleChannelId) {
      channels.push({
        name: 'manager',
        url: `https://api.telegram.org/bot${manager.teleBotToken}/sendMessage`,
        data: {
          chat_id: manager.teleChannelId,
          text: message,
          parse_mode: 'html',
        },
      });
    }

    await this.notificationService.createNotification({
      title: 'Order Updated',
      description: message,
      userId: user._id,
      type: NotificationType.Order,
    });

    await Promise.all(
      channels.map(async (channel) => {
        try {
          await axios.post(channel.url, channel.data, {
            headers: {
              'Content-Type': 'application/json',
            },
          });
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (error: any) {
          this.logger.error({
            message: JSON.stringify({
              action: 'sendNotification',
              channel: channel.name,
              userId: user._id,
              status: error?.response?.status,
              error: error?.message,
            }),
          });
        }
      }),
    );
  }

  async getActions(activitiesDto: ActivitiesDto, userId: string) {
    const { page, limit, action, from, to } = activitiesDto;

    let searchQuery = {};

    if (userId) {
      searchQuery = {
        ...searchQuery,
        must: [
          {
            match_phrase: {
              message: userId,
            },
          },
        ],
      };
    }

    if (action) {
      searchQuery = {
        ...searchQuery,
        should: [
          {
            match_phrase: {
              message: action,
            },
          },
        ],
        minimum_should_match: 1,
      };
    }

    if (from && to) {
      const fromDate = new Date(from);
      const toDate = new Date(to);

      searchQuery = {
        ...searchQuery,
        filter: {
          range: {
            '@timestamp': {
              gte: fromDate.setUTCHours(0, 0, 0, 0),
              lte: toDate.setUTCHours(23, 59, 59, 999),
            },
          },
        },
      };
    }

    const actionElk = await this.elkService.searchAction({
      query: {
        bool: searchQuery,
      },
      sort: [
        {
          '@timestamp': {
            order: 'desc',
          },
        },
      ],
      from: limit * (page - 1),
      size: limit,
      track_total_hits: true,
    });

    return {
      data: await this.transformActions(actionElk?.data || []),
      total: actionElk?.total.value,
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async transformActions(actions: any[]): Promise<any[]> {
    const actionsFormat = await Promise.resolve(
      actions.map((action) => {
        if (typeof action.message !== 'string') {
          console.warn(`Skipping non-string message: ${action.message}`);
        }

        try {
          return { ...JSON.parse(action?.message as string), timestamp: action['@timestamp'] };
        } catch {
          // Ignore parsing errors
        }
      }),
    );

    const userIds = actionsFormat.map((action) => action?.userId);
    const users = await this.userRepository.findAll({ _id: { $in: userIds } });
    const userEmails = new Map(users.map((user) => [user._id, user.email]));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return actionsFormat.map((action: any) => ({
      ...action,
      email: userEmails.get(action?.userId as string),
    }));
  }

  async getAllActions(activitiesDto: ActivitiesDto) {
    const { email, page, limit, action, from, to } = activitiesDto;

    let searchQuery = {};

    searchQuery = {
      ...searchQuery,
      must_not: [
        {
          match_phrase: {
            message: 'CRON',
          },
        },
      ],
    };

    if (email) {
      const user = await this.userRepository.findOne({ email });

      if (user) {
        searchQuery = {
          ...searchQuery,
          must: [
            {
              match_phrase: {
                message: user._id,
              },
            },
          ],
        };
      }
    }

    if (action) {
      searchQuery = {
        ...searchQuery,
        should: [
          {
            match_phrase: {
              message: action,
            },
          },
        ],
        minimum_should_match: 1,
      };
    }

    if (from && to) {
      const fromDate = new Date(from);
      const toDate = new Date(to);

      searchQuery = {
        ...searchQuery,
        filter: {
          range: {
            '@timestamp': {
              gte: fromDate.setUTCHours(0, 0, 0, 0),
              lte: toDate.setUTCHours(23, 59, 59, 999),
            },
          },
        },
      };
    }

    const actionElk = await this.elkService.searchAction({
      query: {
        bool: searchQuery,
      },
      sort: [
        {
          '@timestamp': {
            order: 'desc',
          },
        },
      ],
      from: limit * (page - 1),
      size: limit,
      track_total_hits: true,
    });

    return {
      data: await this.transformActions(actionElk?.data || []),
      total: actionElk?.total.value,
    };
  }

  async getLogs(pageQueryDto: PageQueryDto, userId: string): Promise<{ data: UserLog[]; total: number }> {
    const { page, limit, sort, order } = pageQueryDto;
    const filterQuery: FilterQuery<UserLog> = {
      $or: [{ userId }, { actorId: userId }],
    };

    return await this.userLogRepository.findAllAndCount(filterQuery, {
      sort: {
        [sort || 'createdAt']: order === 'asc' ? 1 : -1,
      },
      paging: {
        skip: limit * (page - 1),
        limit,
      },
      populate: [
        { path: 'user', select: 'email' },
        { path: 'actor', select: 'email' },
      ],
    });
  }

  async changePassword(changePasswordDto: ChangePasswordDto, user: UserDocument): Promise<string> {
    const { oldPassword, newPassword } = changePasswordDto;

    const validData = ChangePasswordZod.safeParse(changePasswordDto);

    if (!validData.success) {
      throw new BadRequestException(validData.error.errors[0]?.message ?? 'Invalid password');
    }

    const currentUser = await this.findByIdOrUsernameOrEmail({ _id: user._id });

    const isPasswordValid = await validateHash(oldPassword, currentUser!.password);

    if (!isPasswordValid) {
      throw new BadRequestException('Incorrect password');
    }

    const passwordHash = generateHash(newPassword);

    await this.userRepository.findOneAndUpdate({ _id: user._id }, { password: passwordHash, forcePassChange: false });

    await this.userLogRepository.create({
      actorId: user._id,
      userId: user._id,
      field: 'password',
      type: UserLogType.ChangePassword,
    });

    return 'success';
  }

  async setDebtLimit(setDebtLimitDto: SetDebtLimitDto, user: UserDocument): Promise<boolean> {
    const { debtLimit, userId } = setDebtLimitDto;

    const targetUser = await this.userRepository.findOne(
      { _id: userId },
      {
        select: ['debtLimit'],
      },
    );

    if (!targetUser) {
      throw new UserNotFoundException();
    }

    // if (debtLimit > Number(targetUser.debtLimit)) {
    //   throw new BadRequestException('Debt limit must be less than or equal to current debt limit');
    // }

    const updatedUser = await this.userRepository.findOneAndUpdate(
      { _id: userId },
      // { $inc: { debtLimit: new mongoose.Types.Decimal128(String(debtLimit)) } },
      { $set: { debtLimit } },
    );

    await this.userLogRepository.create({
      actorId: user._id,
      userId,
      field: 'debtLimit',
      before: targetUser.debtLimit,
      after: updatedUser?.debtLimit,
      type: UserLogType.Update,
    });

    return true;
  }

  /**
   * ! Delete cache whenever user info change
   * @param userId
   */
  async deleteUserInfoCache(userId: string) {
    await this.redisCacheService.deleteKey(`user:info:${userId}`);
  }

  async getReferrerUsers(user: UserDocument, getReferrerUsersDto: GetReferrerUsersDto): Promise<GetUsersResDto> {
    const { limit, page, search, refUserId, sort, order, refUserEmail } = getReferrerUsersDto;

    let fq: FilterQuery<UserEntity> = {};
    let includeRefUser = false;

    if (search) {
      fq = {
        $or: [{ email: { $regex: escapeRegExp(search), $options: 'i' } }, { fullName: { $regex: escapeRegExp(search), $options: 'i' } }],
      };
    }

    if (refUserEmail) {
      const referrer = await this.userRepository.findOne({
        email: refUserEmail,
      });

      if (!referrer) {
        throw new BadRequestException('Referrer not found');
      }

      fq = {
        ...fq,
        referrerId: referrer._id,
      };
    }

    if ((user.role?.name === RoleType.Admin || user.role?.name === RoleType.SuperAdmin)) {
      includeRefUser = true;
      fq = refUserId
        ? {
            ...fq,
            referrerId: refUserId,
          }
        : {
            ...fq,
            referrerId: {
              $exists: true,
            },
          };
    } else if (user.role?.name === RoleType.Referrer) {
      fq = {
        ...fq,
        referrerId: user._id,
      };
    } else {
      throw new BadRequestException('You are not allowed');
    }

    const users = await this.userRepository.raw<UserDocument>([
      { $match: { ...fq } },
      {
        $project: {
          createdAt: 1,
          updatedAt: 1,
          fullName: 1,
          role: 1,
          email: 1,
          status: 1,
          refCode: 1,
          //
          roleId: 1,
          referrerId: 1,
        },
      },
      {
        $sort: {
          [sort || 'createdAt']: order === 'asc' ? 1 : -1,
        },
      },
      {
        $skip: limit * (page - 1),
      },
      {
        $limit: limit,
      },
      {
        $lookup: {
          from: 'roles',
          localField: 'roleId',
          foreignField: '_id',
          as: 'role',
          pipeline: [
            {
              $project: {
                name: 1,
              },
            },
          ],
        },
      },
      {
        $unwind: {
          path: '$role',
          preserveNullAndEmptyArrays: true,
        },
      },
      //
      ...(includeRefUser
        ? [
            {
              $lookup: {
                from: 'users',
                localField: 'referrerId',
                foreignField: '_id',
                as: 'refUser',
                pipeline: [
                  {
                    $project: {
                      fullName: 1,
                      email: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$refUser',
                preserveNullAndEmptyArrays: true,
              },
            },
          ]
        : []),
      //
      {
        $project: {
          referrerId: 0,
          roleId: 0,
        },
      },
    ]);
    const total = await this.userRepository.getTotal(fq);

    return {
      data: users,
      total,
    };
  }

  getFileBuffer(variants: Array<Record<string, unknown>>, excelFields: string[]) {
    const worksheet = XLSX.utils.json_to_sheet(variants, { header: excelFields });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'All Products');

    const excelBuffer: WithImplicitCoercion<ArrayBuffer | SharedArrayBuffer> = XLSX.write(workbook, {
      type: 'buffer',
      bookType: 'xlsx',
    });

    return Buffer.from(excelBuffer);
  }

  async deleteUserCache(search: string) {
    const user = await this.userRepository.findOne({
      $or: [{ _id: search }, { email: { $regex: escapeRegExp(search), $options: 'i' } }],
    });

    await this.redisCacheService.deleteKey(`user:info:${user?._id}`);
    await this.redisCacheService.deleteKey(`user:${user?._id}`);
  }

  async export(getUsersDto: GetUsersDto): Promise<Buffer> {
    const { search, startDate, endDate, providerId } = getUsersDto;

    let filterQuery: FilterQuery<UserEntity> = {};

    const regexSearch = {
      $regex: escapeRegExp(search),
      $options: 'i',
    };

    if (search) {
      filterQuery = { ...filterQuery, $or: [{ title: regexSearch }] };
    }

    if (providerId) {
      filterQuery = { ...filterQuery, providers: { $elemMatch: { providerId } } };
    }

    if (startDate && endDate) {
      applyDateFilters(filterQuery, new Date(startDate), new Date(endDate));
    }

    const excelFields = [
      'Name',
      'Email',
      'Balance',
      'Debt Limit',
      'Role',
      'Department',
      'Status',
      'Created At',
      'Updated At',
    ] as const;

    type ExcelFields = (typeof excelFields)[number];

    const cachedLastUsersUpdatedAt = await this.redisCacheService.getKey('users:last-updated-at');

    const lastUsersExportedAt = await this.userRepository.findOne(
      {},
      {
        select: ['updatedAt'],
        sort: { updatedAt: -1 },
      },
    );

    const cachedKey: string =
      'users:exported:' +
      Object.entries({ search, startDate, endDate, providerId })
        .filter(([_, v]) => v)
        .map(([k, v]) => `${k}:${v}`)
        .join(':');

    if (lastUsersExportedAt?.updatedAt?.getTime() === Number(cachedLastUsersUpdatedAt)) {
      const cachedExportedUsers = await this.redisCacheService.getKey(cachedKey);

      if (cachedExportedUsers) {
        // @ts-expect-error excelFields
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        return this.getFileBuffer(JSON.parse(cachedExportedUsers), excelFields);
      }
    }

    const allUsers = await this.userRepository.findAll(filterQuery, {
      select: [
        'fullName',
        'email',
        'balance',
        'debtLimit',
        'roleId',
        'departmentId',
        'status',
        'createdAt',
        'updatedAt',
      ],
      populate: [
        { path: 'role', select: ['name'] },
        { path: 'department', select: ['name'] },
      ],
      paging: {
        limit: 1000,
        skip: 0,
      },
    });

    const result: Array<Record<ExcelFields, string | number | undefined | string[]>> = allUsers.map((user) => ({
      Name: user.fullName,
      Email: user.email,
      Balance: user.balance,
      'Debt Limit': user.debtLimit,
      Role: user.role?.name,
      Department: user.department?.name,
      Status: user.status,
      'Created At': user.createdAt ? new Date(user.createdAt).toLocaleDateString() : undefined,
      'Updated At': user.updatedAt ? new Date(user.updatedAt).toLocaleDateString() : undefined,
    }));

    await this.redisCacheService.setKey('users:last-updated-at', String(lastUsersExportedAt?.updatedAt?.getTime()));

    await this.redisCacheService.setKey(cachedKey, JSON.stringify(result));

    // @ts-expect-error excelFields
    return this.getFileBuffer(result, excelFields);
  }

  async clearUserCache(userId: string) {
    await this.redisCacheService.deleteKey(`user:info:${userId}`);
    await this.redisCacheService.deleteKey(`user:${userId}`);
  }
}

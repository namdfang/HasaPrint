/* eslint-disable no-await-in-loop */
/* eslint-disable unicorn/no-array-reduce */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable max-len */
/* eslint-disable sonarjs/cognitive-complexity */
/* eslint-disable quote-props */
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import {
  BadRequestException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import PayOS from '@payos/node';
import axios from 'axios';
import Big from 'big.js';
import type { OAuth2Client } from 'google-auth-library';
import { google } from 'googleapis';
import mongoose, { Model } from 'mongoose';
import process from 'process';
// eslint-disable-next-line import/no-named-as-default
import type {
  CreateCreditTopupDto,
  CreateTopupRequestDto,
  GetTransactionsDto,
  GetTransactionsResDto,
  GetTransactionStatisticsDto,
  OrderLog,
  ProcessTopupRequestDto,
  RejectTopupRequestDto,
} from 'shared';
import {
  DropshipOrderStatus,
  ImageType,
  NotificationType,
  OrderStatus,
  ProductVariantLogTypeZod,
  RoleType,
  Status,
  StockOrderStatus,
  TopupType,
  TransactionMethod,
  TransactionStatus,
  TransactionType,
} from 'shared';

import type { UserDocument } from '@/modules/user/user.entity';
import { UserRepository } from '@/modules/user/user.repository';
import { ApiConfigService } from '@/shared/services';
import { applyDateFilters, genCode, getAdminScope, parseUrls, escapeRegExp } from '@/utils';

import { DropShipOrderRepository } from '../dropship-order/dropship-order.repository';
import { NotificationService } from '../notifications/notification.service';
import { OrderRepository } from '../order/order.repository';
import { ProductVariantRepository } from '../product-variant/product-variant.repository';
import { RedisCacheService } from '../redis-cache/redis-cache.service';
import { StockOrderRepository } from '../stock-order/stock-order.repository';
import { StockLineItemRepository } from '../stock-order-item/stock-order-item.repository';
import { ImageRepository } from '../upload/image.repository';
import { UserService } from '../user/user.service';
import type { TransactionDocument } from './transaction.entity';
import { TransactionEntity } from './transaction.entity';
import { TransactionRepository } from './transaction.repository';
import { ProductVariantLogRepository } from '../product-variant/product-variant-log.repository';

// eslint-disable-next-line @typescript-eslint/naming-convention
interface PingPongTransaction {
  amount: number;
  transactionId: string;
  sender: {
    name: string;
    email: string;
  };
  receivedDate: string;
}

@Injectable()
export class TransactionService {
  private auth: OAuth2Client;

  private payOS: any;

  constructor(
    @InjectModel(TransactionEntity.name)
    private transactionModel: Model<TransactionDocument>,
    private transactionRepository: TransactionRepository,
    private userRepository: UserRepository,
    private orderRepository: OrderRepository,
    private dropShipOrderRepository: DropShipOrderRepository,
    private stockOrderRepository: StockOrderRepository,
    private productVariantRepository: ProductVariantRepository,
    private stockLineItemRepository: StockLineItemRepository,
    private imageRepository: ImageRepository,
    private amqpConnection: AmqpConnection,
    private notificationService: NotificationService,
    @InjectConnection() private readonly connection: mongoose.Connection,
    private readonly userService: UserService,
    private readonly configService: ApiConfigService,
    private readonly redisCacheService: RedisCacheService,
    private readonly productVariantLogRepository: ProductVariantLogRepository,
  ) {
    const oauth2Client = new google.auth.OAuth2(
      configService.GOauth.clientId,
      configService.GOauth.clientSecret,
      configService.GOauth.redirectUri,
    );

    oauth2Client.setCredentials({
      refresh_token: configService.GOauth.refreshToken,
    });

    this.auth = oauth2Client;
    this.payOS = new PayOS(
      this.configService.payOS.clientId,
      this.configService.payOS.apiKey,
      this.configService.payOS.checksumKey,
    );
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async getTransactions(getTransactionsDto: GetTransactionsDto, user: UserDocument): Promise<GetTransactionsResDto> {
    const { limit, page, email, search, types, topupType, method, from, to, sort, order, externalId, status } =
      getTransactionsDto;

    const regexSearchEmail = {
      $regex: escapeRegExp(email),
      $options: 'i',
    };

    let filterQuery = {};

    if (types) {
      filterQuery = {
        ...filterQuery,
        type: { $in: Array.isArray(types) ? types : [types] },
      };
    }

    if (externalId) {
      filterQuery = {
        ...filterQuery,
        _id: externalId,
      };
    }

    if (method) {
      filterQuery = {
        ...filterQuery,
        method: { $in: [method] },
      };
    }

    if (topupType) {
      filterQuery = {
        ...filterQuery,
        topupType: { $in: [topupType] },
      };
    }

    if (status) {
      filterQuery = {
        ...filterQuery,
        status,
      };
    }

    applyDateFilters(filterQuery, from, to);

    if (![RoleType.Admin, RoleType.SuperAdmin, RoleType.Accountant, RoleType.Manager].includes(user.role?.name as RoleType)) {
      if (!process.env.IS_PROD && user.role?.name === RoleType.SellerManager) {
        const sellers = await this.userRepository.findAll(
          {
            departmentId: user.departmentId,
          },
          {
            select: ['_id'],
          },
        );

        filterQuery = {
          ...filterQuery,
          userId: {
            $in: sellers.map((seller) => seller._id),
          },
        };
      } else {
        filterQuery = {
          ...filterQuery,
          userId: user._id,
        };
      }
    }

    // Admin con: chỉ thấy giao dịch của các seller trong phạm vi quản lý.
    const adminScope = getAdminScope(user);

    if (adminScope?.userIds) {
      filterQuery = {
        ...filterQuery,
        userId: { $in: adminScope.userIds },
      };
    }

    const aggregationPipeline = [
      {
        $match: filterQuery,
      },
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      {
        $unwind: '$user',
      },
      {
        $lookup: {
          from: 'images',
          localField: 'imageId',
          foreignField: '_id',
          as: 'image',
        },
      },
      {
        $unwind: {
          path: '$image',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: 'dropShipOrders',
          localField: 'referenceIds',
          foreignField: '_id',
          as: 'dropShipOrders',
          pipeline: [
            {
              $project: {
                orderId: 1,
              },
            },
          ],
        },
      },
      {
        $lookup: {
          from: 'orders',
          localField: 'referenceIds',
          foreignField: '_id',
          as: 'orders',
          pipeline: [
            {
              $project: {
                externalId: 1,
              },
            },
          ],
        },
      },
      {
        $addFields: {
          orders: {
            $concatArrays: ['$dropShipOrders', '$orders'],
          },
        },
      },
      {
        $addFields: {
          orderIds: {
            $map: {
              input: '$orders',
              as: 'order',
              in: {
                $cond: [{ $ifNull: ['$$order.orderId', false] }, '$$order.orderId', '$$order.externalId'],
              },
            },
          },
        },
      },
      {
        $project: {
          _id: 1,
          code: 1,
          externalId: 1,
          type: 1,
          status: 1,
          amount: 1,
          balanceBefore: 1,
          balanceAfter: 1,
          topupType: 1,
          createdAt: 1,
          updatedAt: 1,
          method: 1,
          orderIds: 1,
          imageId: 1,
          processById: 1,
          systemNote: 1,
          sellerNote: 1,
          'user.fullName': 1,
          'user._id': 1,
          'user.email': 1,
          'image.url': 1,
          'image.previewUrl': 1,
          'image.thumbUrl': 1,
        },
      },
    ];

    if (search) {
      aggregationPipeline.push({
        $match: {
          $or: [
            {
              _id: search,
            },
            {
              code: search,
            },
            {
              externalId: search,
            },
            // mã đơn của khách (order.externalId / dropship orderId) gắn với giao dịch
            {
              orderIds: search,
            },
          ],
        },
      });
    }

    if (email) {
      aggregationPipeline.push({
        $match: {
          'user.email': regexSearchEmail,
        },
      });
    }

    const totalPipeline = [
      ...aggregationPipeline,
      {
        $count: 'total',
      },
    ];

    const totalResult: Array<{ total: number }> = await this.transactionRepository.raw(totalPipeline);
    const total = totalResult.length > 0 ? totalResult[0].total : 0;

    const paginationPipeline = [
      ...aggregationPipeline,
      {
        $sort: { [sort || 'createdAt']: order === 'asc' ? 1 : -1 },
      },
      {
        $skip: limit * (page - 1),
      },
      {
        $limit: limit,
      },
    ];

    const transactions: TransactionDocument[] = await this.transactionRepository.raw(paginationPipeline);

    for (const transaction of transactions) {
      if (transaction.image) {
        parseUrls(transaction.image);
      }
    }

    const allChargeTransactionIds = transactions
      .filter((transaction) => transaction.type === TransactionType.Charge)
      .flatMap((transaction) => transaction.referenceIds);

    const allOrders = await this.orderRepository.findAll(
      {
        _id: { $in: allChargeTransactionIds },
      },
      {
        select: ['externalId', '_id'],
      },
    );

    const allDropshipOrders = await this.dropShipOrderRepository.findAll(
      {
        _id: { $in: allChargeTransactionIds },
      },
      {
        select: ['externalId', '_id'],
      },
    );

    const externalIdsMap = new Map<string, string>();

    for (const o of allOrders) {
      externalIdsMap.set(o._id, o.externalId);
    }

    for (const o of allDropshipOrders) {
      externalIdsMap.set(o._id, o.orderId);
    }

    for (const transaction of transactions) {
      if (transaction.referenceIds && transaction.type === TransactionType.Charge) {
        transaction.referenceIds = transaction.referenceIds.map((id) => externalIdsMap.get(id) || id);
      }
    }

    return {
      data: transactions,
      total,
    };
  }

  async getStatistic(
    getTransactionStatisticsDto: GetTransactionStatisticsDto,
    user: UserDocument,
  ): Promise<Record<string, number>> {
    const { status } = getTransactionStatisticsDto;

    let filterQuery = {};

    if (![RoleType.Admin, RoleType.SuperAdmin, RoleType.Accountant].includes(user.role?.name as RoleType)) {
      filterQuery = {
        ...filterQuery,
        userId: user._id,
      };
    }

    if (status) {
      filterQuery = {
        ...filterQuery,
        status,
      };
    }

    const count = await this.transactionModel.count({ ...filterQuery });
    const statistic: Record<string, number> = {};
    statistic.total = count;

    return statistic;
  }

  async getTransaction(transactionId: string): Promise<TransactionDocument> {
    const transaction = await this.transactionRepository.findOneById(transactionId);

    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    return transaction;
  }

  async createTopupRequest(
    createTopupRequestDto: CreateTopupRequestDto,
    user: UserDocument,
  ): Promise<TransactionEntity> {
    const { sellerNote, externalId, imageId, amount, topupType } = createTopupRequestDto;
    const topupImage = imageId
      ? await this.imageRepository.findOneById(imageId, {
          select: ['_id', 'previewUrl', 'type', 'url'],
        })
      : null;

    if (imageId) {
      if (!topupImage) {
        throw new NotFoundException('Image not found');
      }

      if (topupImage.type !== ImageType.TopupImage) {
        throw new BadRequestException('Image type is invalid');
      }

      await this.imageRepository.updateOne({ _id: imageId }, { status: Status.Active });
    }

    const newTransaction: TransactionEntity = {
      code: genCode(),
      amount,
      balanceBefore: null,
      balanceAfter: null,
      sellerNote,
      externalId,
      imageId,
      status: TransactionStatus.Pending,
      type: TransactionType.Topup,
      topupType,
      method: TransactionMethod.Wallet,
      userId: user._id,
      processById: null,
    };

    const transaction = await this.transactionRepository.create(newTransaction);

    if (topupImage) parseUrls(topupImage);

    // Send notification to Lark
    const message = {
      msg_type: 'text',
      content: {
        text: `=== New Topup Request ===
Transaction ID: ${transaction.code}
Amount: $${amount}
User: ${user.email}
Type: ${topupType}
${sellerNote ? `Note: ${sellerNote}\n` : ''}Status: Pending
Time: ${new Date().toLocaleString()}
Attachment: ${topupImage?.previewUrl ?? 'N/A'}`,
      },
    };

    try {
      await axios.post(
        `https://open.larksuite.com/open-apis/bot/v2/hook/${this.configService.lark.hasaprintBotId}`,
        message,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
    } catch (error) {
      console.error('Error sending Lark notification:', error);
    }

    // Telegram topup notification
    const topupMessage =
      `💳 New Topup Request\n` +
      `- Seller: ${user.email}\n` +
      `- Amount: $${amount}\n` +
      `- Type: ${topupType}\n` +
      `- Transaction: ${transaction.code}\n` +
      `${sellerNote ? `- Note: ${sellerNote}\n` : ''}` +
      `- Time: ${new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}\n`;

    try {
      const telegramRes = await axios.post(
        `https://api.telegram.org/bot${this.configService.telegram.botToken}/sendMessage`,
        {
          chat_id: this.configService.telegram.notificationChannelId,
          text: topupMessage,
          // Duyệt/Từ chối ngay trên Telegram — callback_data được transaction-webhook (handleTelegramCallback) parse lại.
          reply_markup: {
            inline_keyboard: [
              [
                { text: '✅ Duyệt', callback_data: `topup_approve:${transaction._id}` },
                { text: '❌ Từ chối', callback_data: `topup_reject:${transaction._id}` },
              ],
            ],
          },
        },
      );

      const messageId = telegramRes.data?.result?.message_id;

      // Lưu message_id để lúc bấm nút sửa lại ĐÚNG tin này (ẩn nút, hiện kết quả duyệt/từ chối).
      if (messageId) {
        await this.transactionRepository.updateOne({ _id: transaction._id }, { telegramMessageId: messageId });
      }
    } catch {
      // Non-critical
    }

    return transaction;
  }

  async processTopupRequest(
    processTopupRequestDto: ProcessTopupRequestDto,
    user: UserDocument,
  ): Promise<TransactionDocument> {
    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      const { transactionId, systemNote } = processTopupRequestDto;
      const transaction = await this.getTransaction(transactionId);

      if (transaction.status !== TransactionStatus.Pending) {
        throw new BadRequestException('Transaction already processed');
      }

      if (transaction.type !== TransactionType.Topup) {
        throw new BadRequestException('Transaction method not supported');
      }

      const targetUser = await this.userRepository.findOne({ _id: transaction.userId }, { session });

      if (!targetUser) {
        throw new BadRequestException('User not found');
      }

      const updatedTransaction = await this.transactionRepository.findOneAndUpdate(
        { _id: transaction._id },
        {
          $set: {
            status: TransactionStatus.Completed,
            processById: user._id,
            balanceAfter: new Big(targetUser.balance).add(transaction.amount).toNumber(),
            balanceBefore: targetUser.balance,
            systemNote,
          },
        },
        { session },
      );

      if (!updatedTransaction) {
        throw new NotFoundException('Transaction not found');
      }

      await this.userRepository.adjustMoney(
        transaction.userId,
        { balance: transaction.amount, totalTopup: transaction.amount },
        { session },
      );

      await session.commitTransaction();

      // !important
      await this.userService.deleteUserInfoCache(targetUser._id);

      // Send notification after successful approval
      await this.sendTransactionApprovalNotification(updatedTransaction);

      return updatedTransaction;
    } catch (error) {
      await session.abortTransaction();

      if (error instanceof HttpException) {
        throw error;
      }

      console.log(error);

      throw new InternalServerErrorException();
    } finally {
      await session.endSession();
    }
  }

  async rejectTopupRequest(
    rejectTopupRequestDto: RejectTopupRequestDto,
    user: UserDocument,
  ): Promise<TransactionDocument> {
    const { transactionId, systemNote } = rejectTopupRequestDto;
    const transaction = await this.getTransaction(transactionId);

    if (transaction.status !== TransactionStatus.Pending) {
      throw new BadRequestException('Transaction already processed');
    }

    if (transaction.type !== TransactionType.Topup) {
      throw new BadRequestException('Transaction method not supported');
    }

    const targetUser = await this.userRepository.findOne({ _id: transaction.userId });

    if (!targetUser) {
      throw new BadRequestException('User not found');
    }

    const updatedTransaction = await this.transactionRepository.findOneAndUpdate(
      { _id: transaction._id },
      {
        $set: {
          status: TransactionStatus.Rejected,
          processById: user._id,
          balanceAfter: targetUser.balance,
          balanceBefore: targetUser.balance,
          systemNote,
        },
      },
    );

    return updatedTransaction!;
  }

  // Actor cố định khi duyệt/từ chối topup bằng nút trên Telegram — không map theo từng admin cụ thể (chấp nhận
  // mất chi tiết "ai bấm", đổi lại không cần admin khai báo Telegram user ID trước).
  private static readonly TELEGRAM_BUTTON_ACTOR = { _id: 'PROCESSED_VIA_TELEGRAM_BUTTON' } as UserDocument;

  private async answerTelegramCallback(callbackQueryId: string, text?: string, showAlert = false): Promise<void> {
    try {
      await axios.post(`https://api.telegram.org/bot${this.configService.telegram.botToken}/answerCallbackQuery`, {
        callback_query_id: callbackQueryId,
        text,
        show_alert: showAlert,
      });
    } catch {
      // Non-critical
    }
  }

  // reply_markup rỗng -> ẩn 2 nút Duyệt/Từ chối, tránh bấm trùng/bấm lại sau khi đã xử lý.
  private async editTelegramMessage(chatId: number | string, messageId: number, text: string): Promise<void> {
    try {
      await axios.post(`https://api.telegram.org/bot${this.configService.telegram.botToken}/editMessageText`, {
        chat_id: chatId,
        message_id: messageId,
        text,
        reply_markup: { inline_keyboard: [] },
      });
    } catch {
      // Non-critical
    }
  }

  // Dựng lại nguyên văn tin "New Topup Request" (format giống lúc tạo, xem createTopupRequest) + thêm dòng kết quả
  // — Telegram editMessageText cần gửi NGUYÊN văn bản mới (không append/patch được từng phần).
  private buildTopupTelegramText(transaction: TransactionDocument, sellerEmail: string, extraLines: string[]): string {
    const createdAt = (transaction as unknown as { createdAt?: Date }).createdAt;
    const lines = [
      `💳 New Topup Request`,
      `- Seller: ${sellerEmail}`,
      `- Amount: $${transaction.amount}`,
      `- Type: ${transaction.topupType}`,
      `- Transaction: ${transaction.code}`,
    ];

    if (transaction.sellerNote) {
      lines.push(`- Note: ${transaction.sellerNote}`);
    }

    lines.push(
      `- Time: ${(createdAt ? new Date(createdAt) : new Date()).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`,
    );

    return [...lines, '', ...extraLines].join('\n');
  }

  // Nhận callback_query khi admin bấm nút Duyệt/Từ chối trên tin Telegram báo topup request mới
  // (controller `telegramWebhook` gọi vào đây sau khi verify secret token). Luôn answer callback_query để
  // Telegram tắt vòng xoay loading trên nút — không throw ra ngoài (webhook phải trả 200 dù xử lý lỗi gì).
  async handleTelegramCallback(callbackQuery: {
    id: string;
    data?: string;
    message?: { message_id: number; chat: { id: number | string } };
  }): Promise<void> {
    const match = /^(topup_approve|topup_reject):(.+)$/.exec(callbackQuery.data || '');

    if (!match) {
      await this.answerTelegramCallback(callbackQuery.id, 'Nút không hợp lệ hoặc đã hết hạn');
      return;
    }

    const [, action, transactionId] = match;
    const chatId = callbackQuery.message?.chat.id;
    const messageId = callbackQuery.message?.message_id;

    let transaction: TransactionDocument;

    try {
      transaction = await this.getTransaction(transactionId);
    } catch {
      await this.answerTelegramCallback(callbackQuery.id, 'Không tìm thấy giao dịch', true);
      return;
    }

    const seller = await this.userRepository.findOneById(transaction.userId);
    const sellerEmail = seller?.email ?? transaction.userId;

    // Đã xử lý trước đó (bấm trùng 2 nút, hoặc admin khác đã duyệt/từ chối trên web) -> không xử lý lại, chỉ
    // đồng bộ lại tin Telegram theo trạng thái THẬT hiện tại + báo admin biết.
    if (transaction.status !== TransactionStatus.Pending) {
      await this.answerTelegramCallback(
        callbackQuery.id,
        `Giao dịch đã được xử lý trước đó (${transaction.status})`,
        true,
      );

      if (chatId && messageId) {
        await this.editTelegramMessage(
          chatId,
          messageId,
          this.buildTopupTelegramText(transaction, sellerEmail, [
            transaction.status === TransactionStatus.Completed
              ? `✅ ĐÃ DUYỆT (trước đó) — Balance: $${transaction.balanceBefore} → $${transaction.balanceAfter}`
              : `❌ ĐÃ TỪ CHỐI (trước đó)`,
          ]),
        );
      }

      return;
    }

    try {
      if (action === 'topup_approve') {
        const updated = await this.processTopupRequest(
          { transactionId, systemNote: 'Duyệt qua Telegram' },
          TransactionService.TELEGRAM_BUTTON_ACTOR,
        );

        await this.answerTelegramCallback(callbackQuery.id, 'Đã duyệt topup');

        if (chatId && messageId) {
          await this.editTelegramMessage(
            chatId,
            messageId,
            this.buildTopupTelegramText(updated, sellerEmail, [
              `✅ ĐÃ DUYỆT qua Telegram — Balance: $${updated.balanceBefore} → $${updated.balanceAfter}`,
            ]),
          );
        }
      } else {
        const updated = await this.rejectTopupRequest(
          { transactionId, systemNote: 'Reject by TL' },
          TransactionService.TELEGRAM_BUTTON_ACTOR,
        );

        await this.answerTelegramCallback(callbackQuery.id, 'Đã từ chối topup');

        if (chatId && messageId) {
          await this.editTelegramMessage(
            chatId,
            messageId,
            this.buildTopupTelegramText(updated, sellerEmail, [`❌ ĐÃ TỪ CHỐI qua Telegram`]),
          );
        }
      }
    } catch (error) {
      await this.answerTelegramCallback(callbackQuery.id, `Lỗi xử lý: ${(error as Error).message || 'unknown'}`, true);
    }
  }

  async createCreditTopup(createCreditTopupDto: CreateCreditTopupDto, user: UserDocument): Promise<TransactionEntity> {
    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      const { systemNote, amount, userEmail, sellerNote, externalId } = createCreditTopupDto;

      const targetUser = await this.userRepository.findOne(
        { email: userEmail },
        {
          populate: {
            path: 'role',
            select: 'name',
          },
          // session,
        },
      );

      if (!targetUser) {
        throw new BadRequestException('User not found');
      }

      if (targetUser.role?.name !== RoleType.SellerManager) {
        throw new BadRequestException('Only topup for a Seller Manager');
      }

      const newTransaction: TransactionEntity = {
        code: genCode(),
        amount,
        balanceBefore: targetUser.balance,
        balanceAfter: new Big(targetUser.balance).add(amount).toNumber(),
        status: TransactionStatus.Completed,
        type: TransactionType.CreditTopup,
        method: TransactionMethod.Wallet,
        userId: targetUser._id,
        processById: user._id,
        systemNote,
        sellerNote,
        externalId,
      };

      const transaction = await this.transactionRepository.create(newTransaction, { session });

      await this.userRepository.adjustMoney(
        targetUser._id,
        { balance: Number(amount), totalTopup: Number(amount) },
        { session },
      );

      await session.commitTransaction();

      // !important
      await this.userService.deleteUserInfoCache(targetUser._id);

      return transaction;
    } catch (error) {
      await session.abortTransaction();

      if (error instanceof HttpException) {
        throw error;
      }

      console.log(error);

      throw new InternalServerErrorException();
    } finally {
      await session.endSession();
    }
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async payOrders(
    orderIds: string[],
    amount: Big,
    user: UserDocument,
    welcomeDiscounts: { orderId: string; amount: number }[] = [],
  ): Promise<TransactionDocument> {
    if (amount.toNumber() <= 0) {
      throw new BadRequestException('Amount must be greater than 0');
    }

    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      const targetUser = await this.userRepository.findOneById(user._id, { session });

      if (!targetUser) {
        throw new BadRequestException('User not found');
      }

      const newBalance = new Big(targetUser.balance).minus(amount);

      if (newBalance.toNumber() < 0) {
        if (targetUser.debtLimit) {
          // eslint-disable-next-line unicorn/prefer-ternary
          if (newBalance.toNumber() < targetUser.debtLimit) {
            throw new BadRequestException('Exceed debt limit');
          }
        } else {
          throw new BadRequestException('Insufficient balance');
        }
      }

      const welcomeTotal = welcomeDiscounts.reduce((sum, d) => sum.add(d.amount), new Big(0)).toNumber();

      if (welcomeDiscounts.length > 0) {
        // Trừ lượt ưu đãi có điều kiện: 2 lần thanh toán song song không thể dùng quá số lượt còn lại
        const consumed = await this.userRepository.updateOne(
          { _id: user._id, welcomeDiscountEnabled: true, welcomeDiscountRemaining: { $gte: welcomeDiscounts.length } },
          { $inc: { welcomeDiscountRemaining: -welcomeDiscounts.length } },
          { session },
        );

        if (!consumed.modifiedCount) {
          throw new BadRequestException('Your welcome offer has changed, please reload the page and try again');
        }

        await Promise.all(
          welcomeDiscounts.map((d) =>
            this.orderRepository.updateOne({ _id: d.orderId }, { $set: { welcomeDiscount: d.amount } }, { session }),
          ),
        );
      }

      const userUpdate = await this.userRepository.adjustMoney(
        user._id,
        { balance: -amount.toNumber(), totalSpent: amount.toNumber() },
        { session },
      );

      const newTransaction: TransactionEntity = {
        code: genCode(),
        amount: amount.toNumber(),
        ...(welcomeDiscounts.length > 0 && {
          systemNote: `Welcome offer: -$${welcomeTotal} on ${welcomeDiscounts.length} order(s)`,
        }),
        referenceIds: orderIds,
        balanceBefore: targetUser.balance,
        balanceAfter: new Big(targetUser.balance).minus(amount).toNumber(),
        status: TransactionStatus.Pending,
        type: TransactionType.Charge,
        method: TransactionMethod.Wallet,
        userId: user._id,
        processById: user._id,
      };

      const createdTransaction = await this.transactionRepository.create(newTransaction, {
        session,
      });

      const newLog: OrderLog = {
        status: OrderStatus.Processing,
        updatedById: user._id,
        date: new Date(),
        statusChanged: true,
      };

      await this.orderRepository.updateMany(
        {
          _id: {
            $in: orderIds,
          },
          status: OrderStatus.Pending,
          isPaid: {
            $ne: true,
          },
        },
        {
          $set: { isPaid: true, status: OrderStatus.Processing },
          $push: { logs: newLog },
        },
        { session },
      );

      await Promise.all(
        orderIds.map((orderId: string) =>
          this.amqpConnection.publish(
            process.env.RABBITMQ_MAIN_EXCHANGE!,
            process.env.RABBITMQ_MAIN_EXCHANGE + '.order.updated',
            {
              orderId,
            },
          ),
        ),
      );

      await session.commitTransaction();

      // !important
      await this.userService.deleteUserInfoCache(user._id);

      if (userUpdate) {
        console.log(
          '\u001B[36m 🚀 INFO: 🔥 file: transaction.service.ts:539 🔥 TransactionService 🔥 payOrders 🔥 userUpdate 👇\n \u001B[0m',
          userUpdate,
        );

        await this.notificationService.createNotification({
          title: 'Order Payment',
          description: `You just made a payment of ${amount}$. Your current account balance is ${userUpdate.balance.toFixed(2)}$.`,
          type: NotificationType.Account,
          userId: userUpdate._id,
        });

        if (newBalance.toNumber() < 0 && userUpdate.debtLimit && newBalance.toNumber() / userUpdate.debtLimit >= 0.9) {
          await this.notificationService.createNotification({
            title: 'Urgent!: Debt Limit Warning',
            // eslint-disable-next-line max-len
            description: `You are exceeding your debt limit. Your current debt limit is ${userUpdate.debtLimit}. Your current balance is ${userUpdate.balance.toFixed(0)}`,
            type: NotificationType.Account,
            userId: userUpdate._id,
          });
        }

        await this.amqpConnection.publish(
          process.env.RABBITMQ_MAIN_EXCHANGE!,
          process.env.RABBITMQ_MAIN_EXCHANGE + '.mail.payment',
          {
            name: userUpdate.fullName,
            email: userUpdate.email,
            title: 'Order Payment',
            subject: 'HasaPrint Order Payment',
            amount: (0 - amount.toNumber()).toFixed(2).toString(),
            balance: userUpdate.balance.toFixed(2).toString(),
            retry: 0,
          },
        );
      }

      return createdTransaction;
    } catch (error) {
      await session.abortTransaction();

      if (error instanceof HttpException) {
        throw error;
      }

      console.log(error);

      throw new InternalServerErrorException();
    } finally {
      await session.endSession();
    }
  }

  async payDropshipOrders(orderIds: string[], amount: Big, user: UserDocument): Promise<TransactionDocument> {
    if (amount.toNumber() <= 0) {
      throw new BadRequestException('Amount must be greater than 0');
    }

    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      const targetUser = await this.userRepository.findOneById(user._id, { session });

      if (!targetUser) {
        throw new BadRequestException('User not found');
      }

      // if (targetUser.balance < amount.toNumber()) {
      //   throw new BadRequestException('Insufficient balance');
      // }

      const newBalance = new Big(targetUser.balance).minus(amount);

      if (newBalance.toNumber() < 0) {
        if (targetUser.debtLimit) {
          // eslint-disable-next-line unicorn/prefer-ternary
          if (newBalance.toNumber() < targetUser.debtLimit) {
            throw new BadRequestException('Exceed debt limit');
          }
        } else {
          throw new BadRequestException('Insufficient balance');
        }
      }

      const userUpdate = await this.userRepository.adjustMoney(
        user._id,
        { balance: -amount.toNumber(), totalSpent: amount.toNumber() },
        { session },
      );

      const newTransaction: TransactionEntity = {
        code: genCode(),
        amount: amount.toNumber(),
        referenceIds: orderIds,
        balanceBefore: targetUser.balance,
        balanceAfter: new Big(targetUser.balance).minus(amount).toNumber(),
        status: TransactionStatus.Pending,
        type: TransactionType.Charge,
        method: TransactionMethod.Wallet,
        userId: user._id,
        processById: user._id,
      };

      const createdTransaction = await this.transactionRepository.create(newTransaction, {
        session,
      });

      await this.dropShipOrderRepository.updateMany(
        { _id: { $in: orderIds }, status: DropshipOrderStatus.Confirmed },
        {
          $set: { isPaid: true, status: OrderStatus.Processing },
          $push: {
            logs: {
              status: DropshipOrderStatus.Processing,
              updatedById: user._id,
              date: new Date(),
              statusChanged: true,
            },
          },
        },
        { session },
      );

      await this.dropShipOrderRepository.updateMany(
        { _id: { $in: orderIds }, status: DropshipOrderStatus.Adjustment },
        {
          $set: { isPaid: true, status: DropshipOrderStatus.AdjustmentCompleted },
          $push: {
            logs: {
              status: DropshipOrderStatus.AdjustmentCompleted,
              updatedById: user._id,
              date: new Date(),
              statusChanged: true,
            },
          },
        },
        { session },
      );

      await Promise.all(
        orderIds.map((orderId: string) =>
          this.amqpConnection.publish(
            process.env.RABBITMQ_MAIN_EXCHANGE!,
            process.env.RABBITMQ_MAIN_EXCHANGE + '.order.updated',
            {
              orderId,
            },
          ),
        ),
      );

      await session.commitTransaction();

      // !important
      await this.userService.deleteUserInfoCache(user._id);

      if (userUpdate) {
        console.log(
          '\u001B[36m 🚀 INFO: 🔥 file: transaction.service.ts:539 🔥 TransactionService 🔥 payOrders 🔥 userUpdate 👇\n \u001B[0m',
          userUpdate,
        );

        await this.notificationService.createNotification({
          title: 'Order Payment',
          description: `You just made a payment of ${amount}$. Your current account balance is ${userUpdate.balance.toFixed(2)}$.`,
          type: NotificationType.Account,
          userId: userUpdate._id,
        });

        await this.amqpConnection.publish(
          process.env.RABBITMQ_MAIN_EXCHANGE!,
          process.env.RABBITMQ_MAIN_EXCHANGE + '.mail.payment',
          {
            name: userUpdate.fullName,
            email: userUpdate.email,
            title: 'Order Payment',
            subject: 'HasaPrint Order Payment',
            amount: (0 - amount.toNumber()).toFixed(2).toString(),
            balance: userUpdate.balance.toFixed(2).toString(),
            retry: 0,
          },
        );
      }

      return createdTransaction;
    } catch (error) {
      await session.abortTransaction();

      if (error instanceof HttpException) {
        throw error;
      }

      console.log(error);

      throw new InternalServerErrorException();
    } finally {
      await session.endSession();
    }
  }

  async payStockOrders(orderIds: string[], amount: Big, user: UserDocument): Promise<TransactionDocument> {
    if (amount.toNumber() <= 0) {
      throw new BadRequestException('Amount must be greater than 0');
    }

    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      const targetUser = await this.userRepository.findOneById(user._id, { session });

      if (!targetUser) {
        throw new BadRequestException('User not found');
      }

      // if (targetUser.balance < amount.toNumber()) {
      //   throw new BadRequestException('Insufficient balance');
      // }

      const newBalance = new Big(targetUser.balance).minus(amount);

      if (newBalance.toNumber() < 0) {
        if (targetUser.debtLimit) {
          // eslint-disable-next-line unicorn/prefer-ternary
          if (newBalance.toNumber() < targetUser.debtLimit) {
            throw new BadRequestException('Exceed debt limit');
          }
        } else {
          throw new BadRequestException('Insufficient balance');
        }
      }

      const userUpdate = await this.userRepository.adjustMoney(
        user._id,
        { balance: -amount.toNumber(), totalSpent: amount.toNumber() },
        { session },
      );

      const newTransaction: TransactionEntity = {
        code: genCode(),
        amount: amount.toNumber(),
        referenceIds: orderIds,
        balanceBefore: targetUser.balance,
        balanceAfter: new Big(targetUser.balance).minus(amount).toNumber(),
        status: TransactionStatus.Pending,
        type: TransactionType.Charge,
        method: TransactionMethod.Wallet,
        userId: user._id,
        processById: user._id,
      };

      const createdTransaction = await this.transactionRepository.create(newTransaction, {
        session,
      });

      await this.stockOrderRepository.updateMany(
        { _id: { $in: orderIds }, status: StockOrderStatus.Pending },
        {
          $set: { isPaid: true, status: StockOrderStatus.ShipmentReceived },
          // $push: {
          //   logs: {
          //     status: StockOrderStatus.Pending,
          //     updatedById: user._id,
          //     date: new Date(),
          //     statusChanged: true,
          //   },
          // },
        },
        { session },
      );

      await this.stockOrderRepository.updateMany(
        { _id: { $in: orderIds }, status: StockOrderStatus.ShipmentReceived },
        {
          $set: { isPaid: true, status: StockOrderStatus.ShipmentReceived },
          $push: {
            logs: {
              status: StockOrderStatus.ShipmentReceived,
              updatedById: user._id,
              date: new Date(),
              statusChanged: true,
            },
          },
        },
        { session },
      );

      const orders = await this.stockOrderRepository.findAll({ _id: { $in: orderIds } }, { session });

      const lineItemIds: string[] = orders.flatMap((order) => order.lineItemIds);

      const lineItems = await this.stockLineItemRepository.findAll({ _id: { $in: lineItemIds } }, { session });

      const quantitySku = lineItems.map((item) => ({ sku: item.sku, quantity: item.quantity }));

      await Promise.all(
        quantitySku.map(async (item) => {
          const variant = await this.productVariantRepository.findOne({ sku: item.sku });

          if (variant && variant.stockQuantity) {
            const newStockQuantity = variant.stockQuantity - item.quantity;

            await this.productVariantRepository.updateOne(
              { sku: item.sku },
              { $set: { stockQuantity: newStockQuantity } },
              { session },
            );

            await this.productVariantLogRepository.create(
              {
                productVariantId: variant._id,
                before: variant.stockQuantity.toString(),
                after: (variant.stockQuantity - item.quantity).toString(),
                userId: user._id,
                field: 'stockQuantity',
                type: ProductVariantLogTypeZod.Enum.Charge,
                note: `Paid ${user.email} : ${item.quantity}`,
              },
              { session },
            );
          }
        }),
      );

      await Promise.all(
        orderIds.map((orderId: string) =>
          this.amqpConnection.publish(
            process.env.RABBITMQ_MAIN_EXCHANGE!,
            process.env.RABBITMQ_MAIN_EXCHANGE + '.order.updated',
            {
              orderId,
            },
          ),
        ),
      );

      await session.commitTransaction();

      // !important
      await this.userService.deleteUserInfoCache(user._id);

      if (userUpdate) {
        console.log(
          '\u001B[36m 🚀 INFO: 🔥 file: transaction.service.ts:539 🔥 TransactionService 🔥 payOrders 🔥 userUpdate 👇\n \u001B[0m',
          userUpdate,
        );

        await this.notificationService.createNotification({
          title: 'Order Payment',
          description: `You just made a payment of ${amount}$. Your current account balance is ${userUpdate.balance.toFixed(2)}$.`,
          type: NotificationType.Account,
          userId: userUpdate._id,
        });

        await this.amqpConnection.publish(
          process.env.RABBITMQ_MAIN_EXCHANGE!,
          process.env.RABBITMQ_MAIN_EXCHANGE + '.mail.payment',
          {
            name: userUpdate.fullName,
            email: userUpdate.email,
            title: 'Order Payment',
            subject: 'HasaPrint Order Payment',
            amount: (0 - amount.toNumber()).toFixed(2).toString(),
            balance: userUpdate.balance.toFixed(2).toString(),
            retry: 0,
          },
        );
      }

      return createdTransaction;
    } catch (error) {
      await session.abortTransaction();

      if (error instanceof HttpException) {
        throw error;
      }

      console.log(error);

      throw new InternalServerErrorException();
    } finally {
      await session.endSession();
    }
  }

  async refundMoney(amount: Big, userId: string, processById: string): Promise<TransactionDocument> {
    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      const targetUser = await this.userRepository.findOneById(userId, { session });

      if (!targetUser) {
        throw new BadRequestException('User not found');
      }

      const newBalance = new Big(targetUser.balance).add(amount);

      await this.userRepository.adjustMoney(userId, { balance: amount.toNumber() }, { session });

      const newTransaction: TransactionEntity = {
        code: genCode(),
        amount: amount.toNumber(),
        balanceBefore: targetUser.balance,
        balanceAfter: newBalance.toNumber(),
        status: TransactionStatus.Pending,
        type: TransactionType.Refund,
        method: TransactionMethod.Wallet,
        userId,
        processById,
      };

      const createdTransaction = await this.transactionRepository.create(newTransaction, {
        session,
      });

      await session.commitTransaction();

      // !important
      await this.userService.deleteUserInfoCache(userId);

      return createdTransaction;
    } catch (error) {
      await session.abortTransaction();

      if (error instanceof HttpException) {
        throw error;
      }

      console.log(error);

      throw new InternalServerErrorException();
    } finally {
      await session.endSession();
    }
  }

  private extractPingPongInfo(body: string): PingPongTransaction | null {
    try {
      // Tìm số tiền
      const amountMatch = body.match(/ USD ([\d.]+)/);
      const amount = amountMatch ? Number.parseFloat(amountMatch[1]) : 0;

      // Tìm transaction ID
      const transactionMatch = body.match(/ID giao dịch: (TR\d+)/);
      const transactionId = transactionMatch ? transactionMatch[1] : '';

      // Tìm thông tin người gửi
      const senderMatch = body.match(/Từ: ([^,]+), ([^\n]+)/);
      const sender = {
        name: senderMatch ? senderMatch[1].trim() : '',
        email: senderMatch ? senderMatch[2].trim() : '',
      };

      // Tìm ngày nhận (từ header email)
      const dateMatch = body.match(/Date: ([^\n]+)/);
      const receivedDate = dateMatch ? dateMatch[1].trim() : '';

      if (!amount || !transactionId) {
        return null;
      }

      return {
        amount,
        transactionId,
        sender,
        receivedDate,
      };
    } catch (error) {
      console.error('Error extracting PingPong info:', error);

      return null;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async refreshTokenIfNeeded(error: any): Promise<boolean> {
    if (error.code === 401 || error.message?.includes('invalid_grant')) {
      try {
        const oauth2Client = new google.auth.OAuth2(
          this.configService.GOauth.clientId,
          this.configService.GOauth.clientSecret,
          this.configService.GOauth.redirectUri,
        );

        oauth2Client.setCredentials({
          refresh_token: this.configService.GOauth.refreshToken,
        });

        const { credentials } = await oauth2Client.refreshAccessToken();

        if (!credentials.access_token) {
          throw new Error('Failed to get access token');
        }

        await this.redisCacheService.setKey('gmail_access_token', credentials.access_token);

        // Update auth client với token mới
        this.auth.setCredentials(credentials);

        return true;
      } catch (refreshError) {
        console.error('Error refreshing token:', refreshError);

        return false;
      }
    }

    return false;
  }

  // Hàm lấy access token từ Redis hoặc refresh nếu cần
  private async getAccessToken(): Promise<string | null> {
    try {
      // Thử lấy từ Redis trước
      const cachedToken = await this.redisCacheService.getKey('gmail_access_token');

      if (cachedToken) {
        return cachedToken;
      }

      // Nếu không có trong Redis, tạo OAuth client mới
      const oauth2Client = new google.auth.OAuth2(
        this.configService.GOauth.clientId,
        this.configService.GOauth.clientSecret,
        this.configService.GOauth.redirectUri,
      );

      oauth2Client.setCredentials({
        refresh_token: this.configService.GOauth.refreshToken,
      });

      const { credentials } = await oauth2Client.refreshAccessToken();

      if (!credentials.access_token) {
        throw new Error('No access token returned');
      }

      // Cache token mới
      await this.redisCacheService.setKey('gmail_access_token', credentials.access_token, 3600); // Cache for 1 hour

      return credentials.access_token;
    } catch (error) {
      console.error('Detailed error:', error);

      return null;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async getEmails(fromEmail?: string): Promise<any> {
    try {
      // Get access token from Redis
      const accessToken = await this.getAccessToken();

      if (!accessToken) {
        throw new Error('Failed to get access token');
      }

      // Set credentials with new token
      this.auth.setCredentials({
        access_token: accessToken,
        refresh_token: this.configService.GOauth.refreshToken,
      });

      const gmail = google.gmail({ version: 'v1', auth: this.auth });

      const queryParts = [];

      if (fromEmail) {
        queryParts.push(`from:${fromEmail}`);
      }

      const query = queryParts.join(' ');

      try {
        const response = await gmail.users.messages.list({
          userId: 'me',
          maxResults: 100,
          q: query,
        });

        const emails = await Promise.all(
          response.data.messages?.map(async (message) => {
            // Check if message ID exists in Redis
            const processedKey = `processed_email:${message.id}`;
            const isProcessed = await this.redisCacheService.getKey(processedKey);

            if (isProcessed) {
              console.log(`Message ${message.id} already processed, skipping...`);

              return null;
            }

            let email;

            try {
              email = await gmail.users.messages.get({
                userId: 'me',
                id: message.id as string,
                format: 'full',
              });
            } catch (error) {
              if (await this.refreshTokenIfNeeded(error)) {
                email = await gmail.users.messages.get({
                  userId: 'me',
                  id: message.id as string,
                  format: 'full',
                });
              } else {
                throw error;
              }
            }

            // Process email metadata
            const headers = email.data.payload?.headers;
            const subject = headers?.find((h) => h.name === 'Subject')?.value;
            const from = headers?.find((h) => h.name === 'From')?.value;
            const to = headers?.find((h) => h.name === 'To')?.value;
            const date = headers?.find((h) => h.name === 'Date')?.value;

            // Extract body from email parts
            let body = '';

            if (email.data.payload?.parts) {
              // Look for text/plain part first
              const textPart = email.data.payload.parts.find((part) => part.mimeType === 'text/plain');

              if (textPart && textPart.body?.data) {
                const buff = Buffer.from(textPart.body.data, 'base64');
                body = buff.toString('utf8');
              }
              // If no text/plain, try text/html
              else {
                const htmlPart = email.data.payload.parts.find((part) => part.mimeType === 'text/html');

                if (htmlPart && htmlPart.body?.data) {
                  const buff = Buffer.from(htmlPart.body.data, 'base64');
                  body = buff.toString('utf8');
                }
              }
            } else if (email.data.payload?.body?.data) {
              // Handle case where body is directly in payload
              const buff = Buffer.from(email.data.payload.body.data, 'base64');
              body = buff.toString('utf8');
            }

            // Store email timestamp
            const emailTimestamp = new Date(date || '').getTime() / 1000;

            return {
              id: message.id,
              threadId: message.threadId,
              subject,
              from,
              to,
              date,
              body,
              snippet: email.data.snippet,
              labelIds: email.data.labelIds,
              timestamp: emailTimestamp,
            };
          }) || [],
        );

        // Sort emails with newest first
        const filteredEmails = emails.filter((email) => email !== null).sort((a, b) => b.timestamp - a.timestamp);

        return {
          messages: filteredEmails,
          nextPageToken: response.data.nextPageToken,
          resultSizeEstimate: response.data.resultSizeEstimate,
        };
      } catch (error) {
        if (await this.refreshTokenIfNeeded(error)) {
          return this.getEmails(fromEmail);
        }

        throw error;
      }
    } catch (error) {
      console.error('Error fetching emails:', error);

      throw error;
    }
  }

  async scanPingPongEmail(): Promise<void> {
    try {
      const emailResponse = await this.getEmails(this.configService.emailScanFrom.pingpong);

      // Process emails to extract PingPong transaction info
      const emailsWithTransactionInfo = emailResponse.messages.map((email: any) => ({
        ...email,
        pingPongTransaction: this.extractPingPongInfo(email.snippet || email.body),
      }));

      const transactionIds = emailsWithTransactionInfo
        .map((email: any) => email.pingPongTransaction?.transactionId)
        .filter(Boolean);

      if (transactionIds.length === 0) {
        return;
      }

      const allTransactions = await this.transactionRepository.findAll({
        externalId: { $in: transactionIds },
        type: TransactionType.Topup,
        topupType: TopupType.Pingpong,
      });

      // Create set of completed transactions
      const completedTransactions = new Set(
        allTransactions.filter((t) => t.status === TransactionStatus.Completed).map((t) => t.externalId),
      );

      // Group and sort pending transactions
      const pendingTransactions: Record<string, TransactionDocument[]> = allTransactions
        .filter((t) => t.status === TransactionStatus.Pending)
        .reduce(
          (acc: any, t: any) => {
            if (!acc[t.externalId]) {
              acc[t.externalId] = [];
            }

            acc[t.externalId].push(t);

            return acc;
          },
          {} as Record<string, TransactionDocument[]>,
        );

      // Sort transactions in each group
      for (const transactions of Object.values(pendingTransactions)) {
        transactions.sort(
          (a: TransactionDocument, b: TransactionDocument) =>
            (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0),
        );
      }

      for (const email of emailsWithTransactionInfo) {
        const pingPongInfo = email.pingPongTransaction;

        if (!pingPongInfo || !pingPongInfo.transactionId) {
          continue;
        }

        if (completedTransactions.has(pingPongInfo.transactionId)) {
          console.log(`Transaction ${pingPongInfo.transactionId} was already approved, skipping...`);
          continue;
        }

        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        const matchingTransactions = pendingTransactions[pingPongInfo.transactionId] || [];
        const matchingTransaction = matchingTransactions.find((t) => t.amount === pingPongInfo.amount);

        if (matchingTransaction) {
          const updatedTransaction = await this.processTopupRequest(
            {
              transactionId: matchingTransaction._id,
              systemNote: `Auto approved from PingPong. Sender: ${pingPongInfo.sender.name} (${pingPongInfo.sender.email})`,
            },
            { _id: 'AUTO_APPROVED_BY_SCAN_PINGPONG_EMAIL' } as UserDocument,
          );

          if (updatedTransaction.status === TransactionStatus.Completed) {
            const processedKey = `processed_email:${email.id}`;
            await this.redisCacheService.setKey(processedKey, 'true', 604_800);
          }

          console.log(`Auto approved transaction ${matchingTransaction._id}`);
        }
      }
    } catch (error) {
      console.error('Error scanning emails:', error);

      throw error;
    }
  }

  async scanLianLianEmail(): Promise<void> {
    try {
      const emailResponse = await this.getEmails(this.configService.emailScanFrom.lianlian);

      // Process emails to extract LianLian transaction info
      const emailsWithTransactionInfo = emailResponse.messages.map((email: any) => ({
        ...email,
        lianLianTransaction: this.extractLianLianInfo(email.snippet || email.body),
      }));

      const transactionIds = emailsWithTransactionInfo
        .map((email: any) => email.lianLianTransaction?.transactionId)
        .filter(Boolean);

      if (transactionIds.length === 0) {
        return;
      }

      const allTransactions = await this.transactionRepository.findAll({
        externalId: { $in: transactionIds },
        type: TransactionType.Topup,
        topupType: TopupType.LianLian,
      });

      // Create set for completed transactions
      const completedTransactions = new Set(
        allTransactions.filter((t) => t.status === TransactionStatus.Completed).map((t) => t.externalId),
      );

      // Group and sort pending transactions
      const pendingTransactions: Record<string, TransactionDocument[]> = allTransactions
        .filter((t) => t.status === TransactionStatus.Pending)
        .reduce(
          (acc: any, t: any) => {
            if (!acc[t.externalId]) {
              acc[t.externalId] = [];
            }

            acc[t.externalId].push(t);

            return acc;
          },
          {} as Record<string, TransactionDocument[]>,
        );

      // Sort transactions in each group
      for (const transactions of Object.values(pendingTransactions)) {
        transactions.sort(
          (a: TransactionDocument, b: TransactionDocument) =>
            (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0),
        );
      }

      for (const email of emailsWithTransactionInfo) {
        const lianLianInfo = email.lianLianTransaction;

        if (!lianLianInfo || !lianLianInfo.transactionId) {
          continue;
        }

        if (completedTransactions.has(lianLianInfo.transactionId)) {
          console.log(`Transaction ${lianLianInfo.transactionId} was already approved, skipping...`);
          continue;
        }

        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        const matchingTransactions = pendingTransactions[lianLianInfo.transactionId] || [];
        const matchingTransaction = matchingTransactions.find((t) => t.amount === lianLianInfo.amount);

        if (matchingTransaction) {
          const updatedTransaction = await this.processTopupRequest(
            {
              transactionId: matchingTransaction._id,
              systemNote: `Auto approved from LianLian. Sender: ${lianLianInfo.sender.name} (${lianLianInfo.sender.email})`,
            },
            { _id: 'AUTO_APPROVED_BY_SCAN_LIANLIAN_EMAIL' } as UserDocument,
          );

          if (updatedTransaction.status === TransactionStatus.Completed) {
            const processedKey = `processed_email:${email.id}`;
            await this.redisCacheService.setKey(processedKey, 'true', 604_800);
          }

          console.log(`Auto approved transaction ${matchingTransaction._id}`);
        }
      }
    } catch (error) {
      console.error('Error scanning LianLian emails:', error);

      throw error;
    }
  }

  private async sendTransactionApprovalNotification(transaction: TransactionDocument): Promise<void> {
    const user = await this.userRepository.findOneById(transaction.userId);

    if (!user) {
      return;
    }

    const message = `=== Topup Approved ===
Transaction ID: ${transaction.code}
Amount: ${transaction.amount}
User: ${user.fullName} (${user.email})
Time: ${new Date().toLocaleString()}
Preview: ${this.configService.webUrl}${process.env.IS_PROD ? '/app' : ''}/topup?trxId=${transaction._id}
Status: Approved`;

    const channels = [
      // Admin channel notification
      {
        url: `https://open.larksuite.com/open-apis/bot/v2/hook/${this.configService.lark.hasaprintBotId}`,
        data: {
          msg_type: 'text',
          content: {
            text: message,
          },
        },
      },
    ];

    // Send notifications
    try {
      await Promise.all(
        channels.map(async (channel) => {
          try {
            await axios.post(channel.url, channel.data, {
              headers: {
                'Content-Type': 'application/json',
              },
            });
          } catch (error) {
            console.error('Error sending Lark notification:', error);
          }
        }),
      );
    } catch (error) {
      console.error('Error sending notifications:', error);
    }
  }

  async createTransactionPayOS(amount: number, description: string, returnUrl: string, cancelUrl: string) {
    return await this.payOS.createPaymentLink({
      orderCode: Date.now(),
      amount,
      description,
      returnUrl,
      cancelUrl,
    });
  }

  async getExchangeRate(): Promise<number> {
    const today = new Date().toISOString().split('T')[0];

    try {
      const exchangeRateResponse = await axios.get(`https://www.vietcombank.com.vn/api/exchangerates?date=${today}`);
      const exchangeRate = exchangeRateResponse.data?.Data[0].sell;

      if (!exchangeRate) {
        throw new Error('Exchange rate not found');
      }

      return exchangeRate;
    } catch {
      throw new Error('Unable to get exchange rate');
    }
  }

  async createPaymentWithUSD(
    amountUSD: number,
    description: string,
    returnUrl: string,
    cancelUrl: string,
    user: UserDocument,
  ) {
    // Get exchange rate
    const exchangeRate = await this.getExchangeRate();

    // Convert to VND
    const amountInVND = Math.round(amountUSD * exchangeRate);

    // Validate amount
    if (amountInVND < 1000) {
      throw new Error('Amount is too small');
    }

    // Create payment
    const transaction = await this.createTransactionPayOS(amountInVND, description, returnUrl, cancelUrl);

    // Push to queue
    await this.amqpConnection.publish(
      process.env.RABBITMQ_MAIN_EXCHANGE!,
      process.env.RABBITMQ_MAIN_EXCHANGE + '.transaction.process',
      {
        transactionId: transaction.paymentLinkId,
        userId: user._id,
        createdAt: new Date(),
      },
    );

    return {
      ...transaction,
      amountUSD,
      amountVND: amountInVND,
      exchangeRate,
    };
  }

  async processPaymentLink(userId: string, id: string) {
    console.log('🚀 ~ TransactionService ~ processPaymentLink ~ userId:', userId);
    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      // Get payment info
      const paymentInfo = await this.payOS.getPaymentLinkInformation(id);
      console.log('🚀 ~ TransactionService ~ processPaymentLink ~ paymentInfo:', paymentInfo);

      // Get exchange rate
      const exchangeRate = await this.getExchangeRate();

      // Convert VND to USD
      const amountUSD = Math.round((paymentInfo.amountPaid / exchangeRate) * 100) / 100;

      if (paymentInfo.status === 'PAID') {
        const user = await this.userRepository.findOne({ _id: userId }, { session });

        const existTransaction = await this.transactionRepository.findOne({
          externalId: paymentInfo.id.toString(),
        });

        if (existTransaction) {
          return {
            success: true,
            data: {
              ...existTransaction,
              originalAmount: paymentInfo.amountPaid,
              exchangeRate,
            },
          };
        }

        if (!user) {
          throw new Error('User not found');
        }

        const newTransaction: TransactionEntity = {
          code: genCode(),
          amount: amountUSD,
          balanceBefore: user.balance,
          balanceAfter: user.balance + amountUSD,
          sellerNote: `${paymentInfo.transactions[0]?.description || 'Auto Bank Transfer Payment'} (Exchange rate: ${exchangeRate} VND/USD)`,
          externalId: paymentInfo.id.toString(),
          status: TransactionStatus.Completed,
          type: TransactionType.Topup,
          topupType: TopupType.AutoBankTransfer,
          method: TransactionMethod.Wallet,
          userId,
          processById: null,
        };

        const transaction = await this.transactionRepository.create(newTransaction, { session });

        // Update user balance
        await this.userRepository.adjustMoney(userId, { balance: amountUSD }, { session });

        // Send notification to Lark
        const message = {
          msg_type: 'text',
          content: {
            text: `=== New Auto Bank Transfer Payment ===
Transaction ID: ${transaction.code}
Amount: $${amountUSD} (${paymentInfo.amountPaid} VND)
Exchange Rate: ${exchangeRate}
User ID: ${userId}
Type: AutoBankTransfer
Status: Completed
Time: ${new Date().toLocaleString()}
PayOS Reference: ${paymentInfo.transactions[0]?.reference || 'N/A'}`,
          },
        };

        try {
          await axios.post(
            `https://open.larksuite.com/open-apis/bot/v2/hook/${this.configService.lark.hasaprintBotId}`,
            message,
            {
              headers: {
                'Content-Type': 'application/json',
              },
            },
          );
        } catch (error) {
          console.error('Error sending Lark notification:', error);
          // Don't rollback for notification error
        }

        await session.commitTransaction();

        return {
          success: true,
          data: {
            ...transaction,
            originalAmount: paymentInfo.amountPaid,
            exchangeRate,
          },
        };
      }

      throw new Error('Payment not completed');
    } catch (error) {
      await session.abortTransaction();
      console.error('Error processing payment link:', error);

      throw error;
    } finally {
      await session.endSession();
    }
  }

  private extractLianLianInfo(body: string): PingPongTransaction | null {
    try {
      // Extract amount
      const amountMatch = body.match(/(\d+\.\d+)\s+USD/);
      const amount = amountMatch ? Number.parseFloat(amountMatch[1]) : 0;

      // Extract transaction ID
      const transactionMatch = body.match(/transaction id\D*(\d+)/i) || body.match(/mã giao dịch\D*(\d+)/i);
      const transactionId = transactionMatch ? transactionMatch[1] : '';

      // Extract sender information
      const senderMatch = body.match(/from the User ([^(]+)/) || body.match(/từ Người dùng ([^(]+)/);
      const sender = {
        name: senderMatch ? senderMatch[1].trim() : '',
        email: '', // Email may not be available in this format
      };

      // Extract received date (from email header)
      const dateMatch = body.match(/Date: ([^\n]+)/);
      const receivedDate = dateMatch ? dateMatch[1].trim() : '';

      if (!amount || !transactionId) {
        return null;
      }

      return {
        amount,
        transactionId,
        sender,
        receivedDate,
      };
    } catch (error) {
      console.error('Error extracting LianLian info:', error);

      return null;
    }
  }
}

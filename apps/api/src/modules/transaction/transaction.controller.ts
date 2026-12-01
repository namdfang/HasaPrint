/* eslint-disable @typescript-eslint/no-unsafe-argument */
import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Inject, Param, Post, Query, Res } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'core';
import { FastifyReply } from 'fastify';
import { google } from 'googleapis';
import {
  CreateCreditTopupDto,
  CreateCreditTopupResDto,
  CreateTopupRequestDto,
  CreateTopupRequestResDto,
  GetTransactionResDto,
  GetTransactionsDto,
  GetTransactionsResDto,
  GetTransactionStatisticsDto,
  GetTransactionStatisticsResDto,
  ProcessTopupRequestDto,
  ProcessTopupRequestResDto,
  RejectTopupRequestDto,
  RejectTopupRequestResDto,
  ResDto,
  RoleType,
} from 'shared';
import { Logger } from 'winston';

import { Auth } from '@/decorators';
import { UserDocument } from '@/modules/user/user.entity';
import { ApiConfigService } from '@/shared/services';

import { TransactionService } from './transaction.service';

@Controller('transactions')
@ApiTags('transactions')
export class TransactionController {
  constructor(
    private readonly transactionService: TransactionService,
    @Inject('winston') private readonly logger: Logger,
    private configService: ApiConfigService,
  ) {}

  @Get()
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Accountant, RoleType.Seller])
  @ApiOperation({
    summary: 'Get transactions',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetTransactionsResDto,
  })
  async getTransactions(
    @Query()
    getTransactionsDto: GetTransactionsDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetTransactionsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getTransactions',
        method: 'GET',
        url: '/transactions',
        message: 'Get transactions',
        userId: user._id,
        query: getTransactionsDto,
      }),
    });

    return { success: true, ...(await this.transactionService.getTransactions(getTransactionsDto, user)) };
  }

  @Get(':transactionId')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Seller])
  @ApiOperation({
    summary: 'Get transaction',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetTransactionResDto,
  })
  async getTransaction(
    @Param('transactionId') transactionId: string,
    @AuthUser() user: UserDocument,
  ): Promise<GetTransactionResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getTransaction',
        method: 'GET',
        url: `/transactions/${transactionId}`,
        message: 'Get transaction',
        userId: user._id,
        param: {
          transactionId,
        },
      }),
    });

    return { success: true, data: await this.transactionService.getTransaction(transactionId) };
  }

  @Get('/statistic')
  @Auth([RoleType.Admin, RoleType.Manager, RoleType.Accountant, RoleType.Seller])
  @ApiOperation({
    summary: 'Get transaction statistic',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: GetTransactionStatisticsResDto,
  })
  async getStatistic(
    @Query() getTransactionStatisticsDto: GetTransactionStatisticsDto,
    @AuthUser() user: UserDocument,
  ): Promise<GetTransactionStatisticsResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'getStatistics',
        method: 'GET',
        url: '/transaction/statistic',
        message: 'Get transaction statistics',
        userId: user._id,
        query: getTransactionStatisticsDto,
      }),
    });

    return { success: true, data: await this.transactionService.getStatistic(getTransactionStatisticsDto, user) };
  }

  @Post('topup-request')
  @Auth([RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Create topup request',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CreateTopupRequestResDto,
  })
  async createTopupRequest(
    @Body() createTopupRequestDto: CreateTopupRequestDto,
    @AuthUser() user: UserDocument,
  ): Promise<CreateTopupRequestResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'createTopupRequest',
        method: 'POST',
        url: '/transactions/topup-request',
        message: 'Create topup request',
        userId: user._id,
        body: createTopupRequestDto,
      }),
    });

    return { success: true, data: await this.transactionService.createTopupRequest(createTopupRequestDto, user) };
  }

  @Post('process-topup-request')
  @Auth([RoleType.Admin, RoleType.Accountant])
  @ApiOperation({
    summary: 'Process topup request',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: ProcessTopupRequestResDto,
  })
  async processTopupRequest(
    @Body() processTopupRequestDto: ProcessTopupRequestDto,
    @AuthUser() user: UserDocument,
  ): Promise<ProcessTopupRequestResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'processTopupRequest',
        method: 'POST',
        url: '/transactions/process-topup-request',
        message: 'Process topup request',
        userId: user._id,
        body: processTopupRequestDto,
      }),
    });

    return { success: true, data: await this.transactionService.processTopupRequest(processTopupRequestDto, user) };
  }

  @Post('reject-topup-request')
  @Auth([RoleType.Admin, RoleType.Accountant])
  @ApiOperation({
    summary: 'Reject topup request',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: RejectTopupRequestResDto,
  })
  async rejectTopupRequest(
    @Body() rejectTopupRequestDto: RejectTopupRequestDto,
    @AuthUser() user: UserDocument,
  ): Promise<RejectTopupRequestResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'rejectTopupRequest',
        method: 'POST',
        url: '/transactions/reject-topup-request',
        message: 'Reject topup request',
        userId: user._id,
        body: rejectTopupRequestDto,
      }),
    });

    return { success: true, data: await this.transactionService.rejectTopupRequest(rejectTopupRequestDto, user) };
  }

  // Telegram gọi vào đây khi admin bấm nút Duyệt/Từ chối trên tin báo topup request mới (xem createTopupRequest).
  // Public (không JWT — Telegram không gửi được) nên PHẢI tự verify secret token thay cho @Auth; secret lấy trực
  // tiếp process.env (không qua ApiConfigService.getString vì getString throw cứng nếu env chưa set — ở đây muốn
  // "chưa set env thì tự chặn hết request" thay vì sập cả app lúc boot). Thiếu/sai secret -> coi như không xử lý,
  // vẫn trả 200 (không để lộ thông tin qua status code, và tránh Telegram retry vô ích).
  @Post('telegram-webhook')
  @Auth([], [], { public: true })
  @ApiOperation({ summary: 'Telegram webhook — nhận callback_query khi admin bấm nút Duyệt/Từ chối topup' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ResDto })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async telegramWebhook(
    @Body() body: any,
    @Headers('x-telegram-bot-api-secret-token') secretToken?: string,
  ): Promise<ResDto> {
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
    const secretOk = !!expectedSecret && secretToken === expectedSecret;

    // Log TRƯỚC khi check secret — request không tới được (chưa setWebhook/sai URL) sẽ KHÔNG có log nào cả
    // (phân biệt với "tới được nhưng sai secret"), dễ debug lúc setup lần đầu.
    this.logger.info({
      message: JSON.stringify({
        action: 'telegramWebhook',
        method: 'POST',
        url: '/transactions/telegram-webhook',
        secretOk,
        hasCallbackQuery: !!body?.callback_query,
        data: body?.callback_query?.data,
      }),
    });

    if (!secretOk) {
      return { success: false };
    }

    if (body?.callback_query) {
      await this.transactionService.handleTelegramCallback(body.callback_query);
    }

    return { success: true };
  }

  @Post('credit-topup')
  @Auth([RoleType.Admin, RoleType.Accountant])
  @ApiOperation({
    summary: 'Create credit topup',
    description: 'Only create credit topup for Seller Manager',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: CreateCreditTopupResDto,
  })
  async createCreditTopup(
    @Body() createCreditTopupDto: CreateCreditTopupDto,
    @AuthUser() user: UserDocument,
  ): Promise<CreateCreditTopupResDto> {
    this.logger.info({
      message: JSON.stringify({
        action: 'createCreditTopup',
        method: 'POST',
        url: '/transactions/credit-topup',
        message: 'Create credit topup',
        userId: user._id,
        body: createCreditTopupDto,
      }),
    });

    return { success: true, data: await this.transactionService.createCreditTopup(createCreditTopupDto, user) };
  }

  @Get('auth/google')
  googleAuth() {
    const oauth2Client = new google.auth.OAuth2(
      this.configService.GOauth.clientId,
      this.configService.GOauth.clientSecret,
      this.configService.GOauth.redirectUri,
    );

    const url = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: ['https://www.googleapis.com/auth/gmail.readonly'],
      prompt: 'consent',
    });

    return { url };
  }

  @Get('auth/google/callback')
  async googleCallback(@Query('code') code: string) {
    const oauth2Client = new google.auth.OAuth2(
      this.configService.GOauth.clientId,
      this.configService.GOauth.clientSecret,
      this.configService.GOauth.redirectUri,
    );

    const { tokens } = await oauth2Client.getToken(code);
    console.log('Tokens:', tokens);

    return tokens;
  }

  @Get('create-payment-link')
  @Auth([RoleType.Admin, RoleType.Seller])
  @ApiOperation({
    summary: 'Create payment Link',
  })
  @HttpCode(HttpStatus.OK)
  async createPaymentLink(@Query('amount') amount: number, @AuthUser() user: UserDocument) {
    this.logger.info({
      message: JSON.stringify({
        action: 'createPaymentLink',
        method: 'GET',
        url: '/transactions/create-payment-link',
        message: 'Create payment link',
        userId: user._id,
        amount,
      }),
    });

    const returnUrl = `${this.configService.topup.urlCallback}/${user._id}`;
    const cancelUrl = `${this.configService.topup.urlCallback}/${user._id}`;

    const paymentData = await this.transactionService.createPaymentWithUSD(
      amount,
      'Top up wallet',
      returnUrl,
      cancelUrl,
      user,
    );

    return {
      success: true,
      data: paymentData,
    };
  }

  // SECURITY: Commented out - this endpoint has no authentication and can be abused.
  // If re-enabling, implement HMAC signature verification from payment provider first.
  // @Get('payment-webhook/:userId')
  // @ApiOperation({ summary: 'Payment webhook handler' })
  // @HttpCode(HttpStatus.OK)
  // async handlePaymentWebhook(@Param('userId') userId: string, @Query('id') id: string, @Res() res: FastifyReply) {
  //   await this.transactionService.processPaymentLink(userId, id);
  //   return res.redirect(301, `${this.configService.webUrl}${process.env.IS_PROD ? '/app' : ''}/topup`);
  // }
}

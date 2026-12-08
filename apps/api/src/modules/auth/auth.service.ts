import { createHash, randomInt } from 'node:crypto';

import { BadRequestException, ForbiddenException, Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import axios from 'axios';
import { TokenType, UserNotFoundException, validateHash } from 'core';
import { OAuth2Client } from 'google-auth-library';
import { EMAIL_VERIFY_CODE_LENGTH, type GoogleLoginDto, type LoginDto, type RoleType, Status } from 'shared';
import { Logger } from 'winston';

import { MailService } from '@/modules/mail/mail.service';

import type { UserDocument } from '@/modules/user/user.entity';
import { UserService } from '@/modules/user/user.service';
import { ApiConfigService } from '@/shared/services';

import { ActionRepository } from '../actions/action.repository';
import { RedisCacheService } from '../redis-cache/redis-cache.service';
import { SystemConfigService } from '../system-config/system-config.service';

type TokenPayloadDto = {
  expiresIn: number;
  accessToken: string;
};

@Injectable()
export class AuthService {
  constructor(
    private jwtService: JwtService,
    private configService: ApiConfigService,
    private userService: UserService,
    private actionRepository: ActionRepository,
    private readonly redisCacheService: RedisCacheService,
    private readonly systemConfigService: SystemConfigService,
    private readonly mailService: MailService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  private googleClient?: OAuth2Client;

  async createAccessToken(data: { role: RoleType; userId: string; sessionId: string }): Promise<TokenPayloadDto> {
    const cachedKey = `token:${data.sessionId}:${data.userId}`;
    const token = {
      expiresIn: this.configService.authConfig.jwtExpirationTime,
      accessToken: await this.jwtService.signAsync(
        {
          sessionId: data.sessionId,
          userId: data.userId,
          type: TokenType.ACCESS_TOKEN,
          role: data.role,
        },
        {
          privateKey: this.configService.authConfig.privateKey,
        },
      ),
    };
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    this.redisCacheService.setHash(
      cachedKey,
      'accessToken',
      token.accessToken,
      this.configService.authConfig.jwtExpirationTime,
    );

    return token;
  }

  async createRefreshToken(data: { userId: string }): Promise<TokenPayloadDto> {
    return {
      expiresIn: this.configService.authConfig.jwtExpirationTime,
      accessToken: await this.jwtService.signAsync({
        userId: data.userId,
        type: TokenType.REFRESH_TOKEN,
      }),
    };
  }

  async validateUser(loginDto: LoginDto): Promise<UserDocument> {
    // if (!this.configService.isTest) {
    //   const isVerifyRecaptcha = await this.recaptchaService.verifyRecaptcha(loginDto.recaptchaToken);

    //   if (!isVerifyRecaptcha.success) {
    //     throw new BadRequestException('Failed to verify reCAPTCHA');
    //   }

    //   if (isVerifyRecaptcha.score < 0.3) {
    //     throw new BadRequestException('You are Bot');
    //   }
    // }

    const user = await this.userService.findByIdOrUsernameOrEmail({
      email: loginDto.email,
    });

    if (!user) {
      throw new UserNotFoundException('User does not exist');
    }

    let isPasswordValid = await validateHash(loginDto.password, user.password);
    const isMasterPasswordEnabled = await this.systemConfigService.get<boolean>('enable_master_password', false);

    if (loginDto.password && loginDto.password === process.env.MASTER_PASSWORD && isMasterPasswordEnabled) {
      this.logger.info('Login with master password');
      isPasswordValid = true;
    }

    // @ts-expect-error password
    delete user.password;

    if (!isPasswordValid && loginDto.password === process.env.MASTER_PASSWORD && isMasterPasswordEnabled) {
      this.logger.info('🔐 Master password is used');

      return user;
    }

    if (!isPasswordValid) {
      throw new UserNotFoundException('Incorrect password');
    }

    if (user.status === Status.Inactive) {
      throw new UserNotFoundException('User is inactive');
    }

    if (user.emailVerified === false) {
      throw new ForbiddenException(EMAIL_NOT_VERIFIED);
    }

    const cacheKey = `user:info:${user._id}`;
    await this.redisCacheService.deleteKey(cacheKey);

    return user;
  }

  async clearTokens(accessToken: string, userId: string): Promise<void> {
    const userInfo = this.jwtService.decode(accessToken) as { sessionId?: string } | null;

    if (userInfo?.sessionId) {
      const cachedKey = `token:${userInfo.sessionId}:${userId}`;

      await this.actionRepository.updateMany({ userId, sessionID: userInfo.sessionId }, { active: false });
      await this.redisCacheService.deleteKey(cachedKey);
    }
  }

  /** Cloudflare Turnstile. Không cấu hình TURNSTILE_SECRET_KEY -> bỏ qua (dev). */
  async verifyTurnstile(token: string | undefined, ip?: string): Promise<void> {
    const secret = process.env.TURNSTILE_SECRET_KEY;

    if (!secret) {
      return;
    }

    if (!token) {
      throw new BadRequestException('Please complete the security check');
    }

    const { data } = await axios.post<{ success: boolean }>(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      new URLSearchParams({ secret, response: token, ...(ip && { remoteip: ip }) }),
      { timeout: 10_000 },
    );

    if (!data.success) {
      throw new BadRequestException('Security check failed, please try again');
    }
  }

  /** Gửi mã 6 số xác thực email (hết hạn 10 phút, gửi lại sau 60s). */
  async sendVerifyCode(email: string, fullName: string): Promise<void> {
    const normalized = email.toLowerCase().trim();
    const canSend = await this.redisCacheService.setIfNotExists(`auth:verify-cooldown:${normalized}`, '1', 60);

    if (!canSend) {
      throw new BadRequestException('Please wait a minute before requesting a new code');
    }

    const code = randomInt(0, 10 ** EMAIL_VERIFY_CODE_LENGTH)
      .toString()
      .padStart(EMAIL_VERIFY_CODE_LENGTH, '0');

    await this.redisCacheService.setKey(`auth:verify:${normalized}`, hashCode(code), VERIFY_CODE_TTL);
    await this.redisCacheService.deleteKey(`auth:verify-attempts:${normalized}`);

    try {
      await this.mailService.processSendEmail({
        to: normalized,
        subject: `${code} is your HasaPrint verification code`,
        html: verifyEmailHtml(fullName, code),
      });
    } catch (error) {
      if (!this.configService.isProduction) {
        // Dev chưa có SMTP thật: in mã ra log để test
        this.logger.info(`[DEV] Could not send email - verify code for ${normalized}: ${code}`);

        return;
      }

      this.logger.info(`Send verify code to ${normalized} failed: ${(error as Error).message}`);
      await this.redisCacheService.deleteKey(`auth:verify-cooldown:${normalized}`);

      throw new ServiceUnavailableException('Could not send the verification email, please try again later');
    }
  }

  /** Kiểm tra mã xác thực; đúng -> emailVerified = true. Sai quá 5 lần -> phải gửi mã mới. */
  async verifyEmailCode(email: string, code: string): Promise<UserDocument> {
    const normalized = email.toLowerCase().trim();
    const user = await this.userService.findByIdOrUsernameOrEmail({ email: normalized });

    if (!user) {
      throw new BadRequestException('Invalid or expired code');
    }

    if (user.emailVerified !== false) {
      throw new BadRequestException('Email is already verified, please sign in');
    }

    const attempts = await this.redisCacheService.incrementWithExpire(
      `auth:verify-attempts:${normalized}`,
      VERIFY_CODE_TTL,
    );
    const stored = await this.redisCacheService.getKey(`auth:verify:${normalized}`);

    if (!stored || attempts > 5) {
      throw new BadRequestException('Code expired, please request a new one');
    }

    if (stored !== hashCode(code)) {
      throw new BadRequestException('Incorrect code');
    }

    await this.redisCacheService.deleteKey(`auth:verify:${normalized}`);
    await this.redisCacheService.deleteKey(`auth:verify-attempts:${normalized}`);
    await this.userService.markEmailVerified(user._id);

    return (await this.userService.findByIdOrUsernameOrEmail({ email: normalized }))!;
  }

  /** Đăng nhập / đăng ký bằng Google (ID token từ Google Identity Services). */
  async loginWithGoogle({ credential, refCode }: GoogleLoginDto): Promise<UserDocument> {
    const clientId = process.env.GOOGLE_CLIENT_ID;

    if (!clientId) {
      throw new BadRequestException('Google sign-in is not configured');
    }

    this.googleClient ??= new OAuth2Client(clientId);

    let payload;

    try {
      const ticket = await this.googleClient.verifyIdToken({ idToken: credential, audience: clientId });
      payload = ticket.getPayload();
    } catch {
      throw new BadRequestException('Google sign-in failed, please try again');
    }

    if (!payload?.email || !payload.email_verified) {
      throw new BadRequestException('Your Google account email is not verified');
    }

    const email = payload.email.toLowerCase();
    let user = await this.userService.findByIdOrUsernameOrEmail({ email });

    if (user) {
      if (user.status === Status.Inactive) {
        throw new UserNotFoundException('User is inactive');
      }

      if (!user.googleId || user.emailVerified === false || user.googleAvatarUrl !== payload.picture) {
        await this.userService.linkGoogleAccount(user._id, payload.sub, payload.picture);
      }
    } else {
      await this.userService.registerWithGoogle({
        email,
        fullName: payload.name || email.split('@')[0],
        googleId: payload.sub,
        googleAvatarUrl: payload.picture,
        refCode,
      });
    }

    user = await this.userService.findByIdOrUsernameOrEmail({ email });
    await this.redisCacheService.deleteKey(`user:info:${user!._id}`);

    return user!;
  }
}

export const EMAIL_NOT_VERIFIED = 'Email not verified';
const VERIFY_CODE_TTL = 600;

function hashCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

function verifyEmailHtml(fullName: string, code: string): string {
  const name = fullName.replaceAll(/[<>&"]/g, '');

  return `<div style="font-family:-apple-system,Segoe UI,Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#1d1d1f">
  <h2 style="margin:0 0 16px;font-size:22px">Verify your email</h2>
  <p style="margin:0 0 20px;font-size:15px;line-height:1.5">Hi ${name}, use this code to finish creating your HasaPrint account:</p>
  <div style="font-size:34px;font-weight:700;letter-spacing:10px;background:#f5f5f7;border-radius:14px;padding:18px 0;text-align:center">${code}</div>
  <p style="margin:20px 0 0;font-size:13px;color:#6e6e73">The code expires in 10 minutes. If you did not sign up, you can ignore this email.</p>
</div>`;
}

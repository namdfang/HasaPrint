import crypto from 'node:crypto';

import { ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { FilterQuery } from 'mongoose';
import type { ApiKey, ApiKeyWithUser, CreateApiKeyDto, ListAllApiKeysQueryDto, UpdateApiKeyDto } from 'shared';
import { ApiKeyEnv, ApiKeyStatus } from 'shared';
import { Logger } from 'winston';

import { ApiConfigService } from '@/shared/services';

import type { ApiKeyDocument, ApiKeyEntity } from './api-key.entity';
import { ApiKeyRepository } from './api-key.repository';
import { decryptSecret, encryptSecret, loadMasterKey } from './helpers/secret-encryption';

@Injectable()
export class ApiKeyService {
  private readonly masterKey: Buffer;

  constructor(
    private readonly apiKeyRepository: ApiKeyRepository,
    private readonly configService: ApiConfigService,
    @Inject('winston') private readonly logger: Logger,
  ) {
    this.masterKey = loadMasterKey(this.configService.partnerApi.masterKey);
  }

  async createKey(userId: string, dto: CreateApiKeyDto): Promise<{ key: ApiKey; secretKey: string }> {
    // Một user chỉ được giữ 1 active key cho mỗi env (test/live).
    // Muốn tạo key mới cùng env → revoke key cũ trước.
    const existing = await this.apiKeyRepository.findOne({
      userId,
      env: dto.env,
      status: ApiKeyStatus.Active,
    });

    if (existing) {
      throw new ConflictException(
        `You already have an active ${dto.env} key. Revoke it first before creating a new one.`,
      );
    }

    const { publicKey, secretKey } = this.generateKeyPair(dto.env);
    const enc = encryptSecret(secretKey, this.masterKey);
    const secretLast4 = secretKey.slice(-4);

    const created = await this.apiKeyRepository.create({
      userId,
      publicKey,
      encryptedSecret: enc.ciphertext,
      iv: enc.iv,
      authTag: enc.authTag,
      secretLast4,
      env: dto.env,
      name: dto.name,
      scopes: dto.scopes,
      status: ApiKeyStatus.Active,
      expiresAt: dto.expiresAt,
    });

    const plain: any = (created as any).toObject ? (created as any).toObject() : created;

    return {
      key: this.sanitize(plain),
      secretKey,
    };
  }

  async listKeysByUser(userId: string): Promise<ApiKey[]> {
    const { data } = await this.apiKeyRepository.findAllAndCount(
      { userId },
      { sort: { createdAt: -1 } },
    );

    return data.map((k) => this.sanitize(k));
  }

  async updateKey(userId: string, keyId: string, dto: UpdateApiKeyDto): Promise<ApiKey> {
    const key = await this.apiKeyRepository.findOneById(keyId);

    if (!key) {
      throw new NotFoundException('API key not found');
    }

    if (key.userId !== userId) {
      throw new ForbiddenException('You can only update your own keys');
    }

    if (key.status === ApiKeyStatus.Revoked) {
      throw new ForbiddenException('Cannot update a revoked key');
    }

    const updates: Partial<Pick<ApiKey, 'name' | 'scopes'>> = {};

    if (dto.name !== undefined) updates.name = dto.name;
    if (dto.scopes !== undefined) updates.scopes = dto.scopes;

    const updated = await this.apiKeyRepository.findOneByIdAndUpdate(keyId, updates);

    return this.sanitize(updated!);
  }

  // ============ ADMIN ============

  async listAllKeys(query: ListAllApiKeysQueryDto): Promise<{
    items: ApiKeyWithUser[];
    total: number;
    page: number;
    limit: number;
  }> {
    const { page = 1, limit = 50, env, status, search } = query;
    const filter: FilterQuery<ApiKeyEntity> = {};

    if (env) filter.env = env;
    if (status) filter.status = status;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { publicKey: { $regex: search, $options: 'i' } },
      ];
    }

    const { data, total } = await this.apiKeyRepository.findAllAndCount(filter, {
      paging: { skip: (page - 1) * limit, limit },
      sort: { createdAt: -1 },
      populate: [{ path: 'user', select: '_id email fullName' }],
    });

    const items = data.map((k: any) => {
      const sanitized = this.sanitize(k);
      const obj = k.toObject ? k.toObject() : k;
      const user = obj.user
        ? { _id: obj.user._id, email: obj.user.email, fullName: obj.user.fullName }
        : undefined;

      return { ...sanitized, user };
    });

    return { items, total, page, limit };
  }

  async adminRevokeKey(keyId: string): Promise<ApiKey> {
    const key = await this.apiKeyRepository.findOneById(keyId);

    if (!key) {
      throw new NotFoundException('API key not found');
    }

    if (key.status === ApiKeyStatus.Revoked) {
      return this.sanitize(key);
    }

    const updated = await this.apiKeyRepository.findOneByIdAndUpdate(keyId, {
      status: ApiKeyStatus.Revoked,
      revokedAt: new Date(),
    });

    return this.sanitize(updated!);
  }

  async revokeKey(userId: string, keyId: string): Promise<ApiKey> {
    const key = await this.apiKeyRepository.findOneById(keyId);

    if (!key) {
      throw new NotFoundException('API key not found');
    }

    if (key.userId !== userId) {
      throw new ForbiddenException('You can only revoke your own keys');
    }

    if (key.status === ApiKeyStatus.Revoked) {
      return this.sanitize(key);
    }

    const updated = await this.apiKeyRepository.findOneByIdAndUpdate(keyId, {
      status: ApiKeyStatus.Revoked,
      revokedAt: new Date(),
    });

    return this.sanitize(updated!);
  }

  async findActiveByPublicKey(publicKey: string): Promise<ApiKeyDocument | null> {
    const key = await this.apiKeyRepository.findOne({
      publicKey,
      status: ApiKeyStatus.Active,
    });

    if (!key) return null;

    if (key.expiresAt && key.expiresAt.getTime() < Date.now()) {
      return null;
    }

    return key as ApiKeyDocument;
  }

  decryptKeySecret(key: ApiKeyEntity): string {
    return decryptSecret(
      { ciphertext: key.encryptedSecret, iv: key.iv, authTag: key.authTag },
      this.masterKey,
    );
  }

  async recordUsage(keyId: string, ip: string): Promise<void> {
    try {
      await this.apiKeyRepository.findOneByIdAndUpdate(keyId, {
        lastUsedAt: new Date(),
        lastUsedIp: ip,
      });
    } catch (error) {
      this.logger.warn({ message: `Failed to record api key usage: ${(error as Error).message}` });
    }
  }

  private generateKeyPair(env: ApiKeyEnv): { publicKey: string; secretKey: string } {
    const envPrefix = env === ApiKeyEnv.Live ? 'live' : 'test';
    const publicKey = `pk_${envPrefix}_${crypto.randomBytes(18).toString('base64url')}`;
    const secretKey = `sk_${envPrefix}_${crypto.randomBytes(36).toString('base64url')}`;

    return { publicKey, secretKey };
  }

  private sanitize(key: any): ApiKey {
    const obj = key.toObject ? key.toObject() : key;

    return {
      _id: obj._id,
      userId: obj.userId,
      publicKey: obj.publicKey,
      secretLast4: obj.secretLast4,
      env: obj.env,
      name: obj.name,
      scopes: obj.scopes || [],
      status: obj.status,
      lastUsedAt: obj.lastUsedAt,
      lastUsedIp: obj.lastUsedIp,
      revokedAt: obj.revokedAt,
      expiresAt: obj.expiresAt,
      createdAt: obj.createdAt,
      updatedAt: obj.updatedAt,
    };
  }
}
